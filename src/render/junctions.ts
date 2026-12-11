import { getPartBBox, type BBox } from "../geometry/bbox";
import { routeOrthogonalWire } from "../geometry/router";
import { getPartPinsWorld, resolveEndpointWorld } from "../geometry/transform";
import {
  isPinRef,
  type CircuitDoc,
  type Part,
  type Point,
  type Wire,
} from "../model/types";
import type { SymbolDef } from "../symbols/registry";

export interface RoutedWire {
  wire: Wire;
  points: Point[];
}

export interface OrthogonalSegment {
  wireId: string;
  a: Point;
  b: Point;
  horizontal: boolean;
}

function pointKey(pt: Point): string {
  return `${pt.x},${pt.y}`;
}

export function routeAllWires(
  doc: CircuitDoc,
  partsById: ReadonlyMap<string, Part>,
  getDef: (type: string) => SymbolDef | undefined,
): RoutedWire[] {
  const result: RoutedWire[] = [];
  const bboxById = new Map<string, BBox>();
  for (const part of doc.parts) {
    bboxById.set(part.id, getPartBBox(part, getDef(part.type)));
  }

  for (const wire of doc.wires) {
    const from = resolveEndpointWorld(wire.from, partsById, getDef);
    const to = resolveEndpointWorld(wire.to, partsById, getDef);
    if (!from || !to) continue;
    const fromBBox = isPinRef(wire.from)
      ? bboxById.get(wire.from.part)
      : undefined;
    const toBBox = isPinRef(wire.to) ? bboxById.get(wire.to.part) : undefined;

    const points = routeOrthogonalWire(from.point, to.point, {
      fromDir: from.dir,
      toDir: to.dir,
      fromBBox,
      toBBox,
      via: wire.via,
    });
    result.push({ wire, points });
  }
  return result;
}

export function extractSegments(
  routedWires: ReadonlyArray<RoutedWire>,
): OrthogonalSegment[] {
  const segs: OrthogonalSegment[] = [];
  for (const { wire, points } of routedWires) {
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i]!;
      const b = points[i + 1]!;
      if (a.x === b.x && a.y === b.y) continue;
      segs.push({
        wireId: wire.id,
        a,
        b,
        horizontal: a.y === b.y,
      });
    }
  }
  return segs;
}

function isStrictlyInsideSegment(pt: Point, seg: OrthogonalSegment): boolean {
  if (seg.horizontal) {
    const minX = Math.min(seg.a.x, seg.b.x);
    const maxX = Math.max(seg.a.x, seg.b.x);
    return pt.y === seg.a.y && pt.x > minX && pt.x < maxX;
  }
  if (seg.a.x === seg.b.x) {
    const minY = Math.min(seg.a.y, seg.b.y);
    const maxY = Math.max(seg.a.y, seg.b.y);
    return pt.x === seg.a.x && pt.y > minY && pt.y < maxY;
  }
  return false;
}

/**
 * Derives junction dots where 3+ wire endpoints/segments/pins meet.
 * Plain perpendicular crossings without terminating endpoints do not produce dots.
 */
export function computeJunctions(
  doc: CircuitDoc,
  routedWires: ReadonlyArray<RoutedWire>,
  getDef: (type: string) => SymbolDef | undefined,
): Point[] {
  const endpointCounts = new Map<string, number>();
  const coordsByKey = new Map<string, Point>();
  const pinCounts = new Map<string, number>();

  for (const part of doc.parts) {
    const def = getDef(part.type);
    if (!def) continue;
    for (const pin of getPartPinsWorld(part, def)) {
      const key = pointKey(pin);
      coordsByKey.set(key, { x: pin.x, y: pin.y });
      pinCounts.set(key, (pinCounts.get(key) ?? 0) + 1);
    }
  }

  for (const { points } of routedWires) {
    if (points.length < 2) continue;
    const first = points[0]!;
    const last = points[points.length - 1]!;
    for (const pt of [first, last]) {
      const key = pointKey(pt);
      coordsByKey.set(key, pt);
      endpointCounts.set(key, (endpointCounts.get(key) ?? 0) + 1);
    }
  }

  const segments = extractSegments(routedWires);
  const junctions: Point[] = [];

  for (const [key, pt] of coordsByKey.entries()) {
    const epCount = endpointCounts.get(key) ?? 0;
    const pinCount = pinCounts.get(key) ?? 0;
    if (epCount + pinCount === 0) continue;

    let passingCount = 0;
    for (const seg of segments) {
      if (isStrictlyInsideSegment(pt, seg)) {
        passingCount++;
      }
    }

    const totalConnections = epCount + pinCount + 2 * passingCount;
    if (totalConnections >= 3) {
      junctions.push(pt);
    }
  }

  return junctions;
}

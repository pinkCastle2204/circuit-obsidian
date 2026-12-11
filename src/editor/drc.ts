import { getPartBBox, type BBox } from "../geometry/bbox";
import { bboxesIntersect } from "../geometry/hit-test";
import { getPartPinsWorld, type WorldPin } from "../geometry/transform";
import { isPinRef, type CircuitDoc, type Point } from "../model/types";
import { extractSegments, type RoutedWire } from "../render/junctions";
import type { SymbolDef } from "../symbols/registry";

export interface DrcReport {
  unconnectedPins: Array<{ partId: string; pin: WorldPin }>;
  overlappingPartIds: Set<string>;
}

function shrinkBox(box: BBox, margin = 0.25): BBox {
  return {
    minX: box.minX + margin,
    minY: box.minY + margin,
    maxX: box.maxX - margin,
    maxY: box.maxY - margin,
  };
}

function pointOnSegment(pt: Point, a: Point, b: Point): boolean {
  if (a.y === b.y && pt.y === a.y) {
    return pt.x >= Math.min(a.x, b.x) && pt.x <= Math.max(a.x, b.x);
  }
  if (a.x === b.x && pt.x === a.x) {
    return pt.y >= Math.min(a.y, b.y) && pt.y <= Math.max(a.y, b.y);
  }
  return false;
}

/**
 * Computes subtle live DRC hints: unconnected component pins and overlapping parts.
 */
export function computeDrcReport(
  doc: CircuitDoc,
  routedWires: ReadonlyArray<RoutedWire>,
  getDef: (type: string) => SymbolDef | undefined,
): DrcReport {
  const connectedPinKeys = new Set<string>();
  const wirePointsByCoord = new Map<string, number>();

  for (const wire of doc.wires) {
    if (isPinRef(wire.from)) {
      connectedPinKeys.add(`${wire.from.part}:${wire.from.pin}`);
    } else {
      const k = `${wire.from.x},${wire.from.y}`;
      wirePointsByCoord.set(k, (wirePointsByCoord.get(k) ?? 0) + 1);
    }
    if (isPinRef(wire.to)) {
      connectedPinKeys.add(`${wire.to.part}:${wire.to.pin}`);
    } else {
      const k = `${wire.to.x},${wire.to.y}`;
      wirePointsByCoord.set(k, (wirePointsByCoord.get(k) ?? 0) + 1);
    }
  }

  const segments = extractSegments(routedWires);

  // Track pins at the same world position (pin-to-pin direct connection)
  const pinsAtCoord = new Map<
    string,
    Array<{ partId: string; pin: WorldPin }>
  >();
  const partBoxes: Array<{ id: string; box: BBox }> = [];

  for (const part of doc.parts) {
    const def = getDef(part.type);
    if (!def) continue;
    partBoxes.push({
      id: part.id,
      box: shrinkBox(getPartBBox(part, def), 0.35),
    });
    for (const pin of getPartPinsWorld(part, def)) {
      const coordKey = `${pin.x},${pin.y}`;
      const list = pinsAtCoord.get(coordKey) ?? [];
      list.push({ partId: part.id, pin });
      pinsAtCoord.set(coordKey, list);
    }
  }

  const unconnectedPins: Array<{ partId: string; pin: WorldPin }> = [];

  for (const list of pinsAtCoord.values()) {
    const sharedByMultiplePins = list.length >= 2;
    for (const entry of list) {
      const refKey = `${entry.partId}:${entry.pin.id}`;
      if (connectedPinKeys.has(refKey) || sharedByMultiplePins) continue;

      const coordKey = `${entry.pin.x},${entry.pin.y}`;
      if ((wirePointsByCoord.get(coordKey) ?? 0) > 0) continue;

      const touchedBySegment = segments.some((seg) =>
        pointOnSegment(entry.pin, seg.a, seg.b),
      );
      if (touchedBySegment) continue;

      unconnectedPins.push(entry);
    }
  }

  const overlappingPartIds = new Set<string>();
  for (let i = 0; i < partBoxes.length; i++) {
    for (let j = i + 1; j < partBoxes.length; j++) {
      const a = partBoxes[i]!;
      const b = partBoxes[j]!;
      if (
        a.box.minX < a.box.maxX &&
        a.box.minY < a.box.maxY &&
        b.box.minX < b.box.maxX &&
        b.box.minY < b.box.maxY &&
        bboxesIntersect(a.box, b.box)
      ) {
        overlappingPartIds.add(a.id);
        overlappingPartIds.add(b.id);
      }
    }
  }

  return { unconnectedPins, overlappingPartIds };
}

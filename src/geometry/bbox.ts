import type { CircuitDoc, Part, Point, Wire } from "../model/types";
import type { SymbolDef } from "../symbols/registry";
import { getResolvedPins, getResolvedSize } from "../symbols/registry";
import { localToWorld, resolveEndpointWorld } from "./transform";

export interface BBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export function mergeBBoxes(boxes: ReadonlyArray<BBox>): BBox | null {
  if (boxes.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const b of boxes) {
    if (b.minX < minX) minX = b.minX;
    if (b.minY < minY) minY = b.minY;
    if (b.maxX > maxX) maxX = b.maxX;
    if (b.maxY > maxY) maxY = b.maxY;
  }
  return { minX, minY, maxX, maxY };
}

export function getPartBBox(part: Part, def?: SymbolDef): BBox {
  const size = def ? getResolvedSize(def, part) : { w: 2, h: 2 };
  const hw = size.w / 2;
  const hh = size.h / 2;
  const corners: Point[] = [
    localToWorld({ x: -hw, y: -hh }, part),
    localToWorld({ x: hw, y: -hh }, part),
    localToWorld({ x: hw, y: hh }, part),
    localToWorld({ x: -hw, y: hh }, part),
  ];

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const c of corners) {
    if (c.x < minX) minX = c.x;
    if (c.y < minY) minY = c.y;
    if (c.x > maxX) maxX = c.x;
    if (c.y > maxY) maxY = c.y;
  }

  if (def) {
    for (const pin of getResolvedPins(def, part)) {
      const w = localToWorld({ x: pin.x, y: pin.y }, part);
      if (w.x < minX) minX = w.x;
      if (w.y < minY) minY = w.y;
      if (w.x > maxX) maxX = w.x;
      if (w.y > maxY) maxY = w.y;
    }
  }

  return { minX, minY, maxX, maxY };
}

export function getWirePoints(
  wire: Wire,
  partsById: ReadonlyMap<string, Part>,
  getDef: (type: string) => SymbolDef | undefined,
): Point[] | null {
  const from = resolveEndpointWorld(wire.from, partsById, getDef);
  const to = resolveEndpointWorld(wire.to, partsById, getDef);
  if (!from || !to) return null;
  const pts: Point[] = [from.point];
  if (wire.via) {
    for (const v of wire.via) {
      pts.push({ x: v.x, y: v.y });
    }
  }
  pts.push(to.point);
  return pts;
}

export function getDocBBox(
  doc: CircuitDoc,
  getDef: (type: string) => SymbolDef | undefined,
  extraLabelPadding = 1.4,
): BBox {
  const boxes: BBox[] = [];
  const partsById = new Map<string, Part>();
  for (const part of doc.parts) {
    partsById.set(part.id, part);
    const def = getDef(part.type);
    const b = getPartBBox(part, def);
    // Reserve space for ref/value annotations around parts
    const pad = part.ref || part.value ? extraLabelPadding : 0.5;
    boxes.push({
      minX: b.minX - pad * 0.5,
      minY: b.minY - pad,
      maxX: b.maxX + pad * 0.5,
      maxY: b.maxY + pad,
    });
  }

  for (const wire of doc.wires) {
    const from = resolveEndpointWorld(wire.from, partsById, getDef);
    const to = resolveEndpointWorld(wire.to, partsById, getDef);
    if (!from || !to) continue;
    const pts = [from.point, ...(wire.via ?? []), to.point];
    for (const p of pts) {
      boxes.push({ minX: p.x, minY: p.y, maxX: p.x, maxY: p.y });
    }
  }

  if (doc.labels) {
    for (const label of doc.labels) {
      const approxWidth = Math.max(1, label.text.length * 0.45);
      boxes.push({
        minX: label.x - approxWidth / 2,
        minY: label.y - 0.8,
        maxX: label.x + approxWidth / 2,
        maxY: label.y + 0.8,
      });
    }
  }

  const merged = mergeBBoxes(boxes);
  if (!merged) {
    return { minX: -4, minY: -3, maxX: 4, maxY: 3 };
  }
  return merged;
}

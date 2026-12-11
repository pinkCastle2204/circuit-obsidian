import { getPartBBox, type BBox } from "./bbox";
import { getPartPinsWorld, type WorldPin } from "./transform";
import type { CircuitDoc, Part, Point, TextLabel, Wire } from "../model/types";
import type { RoutedWire } from "../render/junctions";
import type { SymbolDef } from "../symbols/registry";

export function pointInBBox(pt: Point, box: BBox, pad = 0): boolean {
  return (
    pt.x >= box.minX - pad &&
    pt.x <= box.maxX + pad &&
    pt.y >= box.minY - pad &&
    pt.y <= box.maxY + pad
  );
}

export function bboxesIntersect(a: BBox, b: BBox): boolean {
  return (
    a.minX <= b.maxX && a.maxX >= b.minX && a.minY <= b.maxY && a.maxY >= b.minY
  );
}

export function hitTestPin(
  pt: Point,
  doc: CircuitDoc,
  getDef: (type: string) => SymbolDef | undefined,
  radius = 0.55,
): { part: Part; pin: WorldPin } | null {
  let best: { part: Part; pin: WorldPin; dist: number } | null = null;
  for (let i = doc.parts.length - 1; i >= 0; i--) {
    const part = doc.parts[i]!;
    const def = getDef(part.type);
    if (!def) continue;
    for (const pin of getPartPinsWorld(part, def)) {
      const dist = Math.hypot(pt.x - pin.x, pt.y - pin.y);
      if (dist <= radius && (!best || dist < best.dist)) {
        best = { part, pin, dist };
      }
    }
  }
  return best ? { part: best.part, pin: best.pin } : null;
}

export function hitTestPart(
  pt: Point,
  doc: CircuitDoc,
  getDef: (type: string) => SymbolDef | undefined,
  pad = 0.25,
): Part | null {
  for (let i = doc.parts.length - 1; i >= 0; i--) {
    const part = doc.parts[i]!;
    const def = getDef(part.type);
    const box = getPartBBox(part, def);
    if (pointInBBox(pt, box, pad)) {
      return part;
    }
  }
  return null;
}

export function distanceToSegment(
  pt: Point,
  a: Point,
  b: Point,
): { dist: number; closest: Point } {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) {
    return {
      dist: Math.hypot(pt.x - a.x, pt.y - a.y),
      closest: { x: a.x, y: a.y },
    };
  }
  const t = Math.max(
    0,
    Math.min(1, ((pt.x - a.x) * dx + (pt.y - a.y) * dy) / lenSq),
  );
  const cx = a.x + t * dx;
  const cy = a.y + t * dy;
  return {
    dist: Math.hypot(pt.x - cx, pt.y - cy),
    closest: { x: cx, y: cy },
  };
}

export function hitTestWire(
  pt: Point,
  routedWires: ReadonlyArray<RoutedWire>,
  tolerance = 0.4,
): { wire: Wire; segmentIndex: number; closest: Point } | null {
  let best: {
    wire: Wire;
    segmentIndex: number;
    closest: Point;
    dist: number;
  } | null = null;

  for (let wIdx = routedWires.length - 1; wIdx >= 0; wIdx--) {
    const { wire, points } = routedWires[wIdx]!;
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i]!;
      const b = points[i + 1]!;
      const res = distanceToSegment(pt, a, b);
      if (res.dist <= tolerance && (!best || res.dist < best.dist)) {
        best = { wire, segmentIndex: i, closest: res.closest, dist: res.dist };
      }
    }
  }

  return best
    ? {
        wire: best.wire,
        segmentIndex: best.segmentIndex,
        closest: best.closest,
      }
    : null;
}

export function getLabelBBox(label: TextLabel): BBox {
  const lines = label.text.split("\n");
  const maxLen = Math.max(1, ...lines.map((l) => l.length));
  const width = Math.max(1.2, maxLen * 0.45);
  const height = Math.max(0.9, lines.length * 0.9);
  const align = label.align ?? "center";
  const minX =
    align === "left"
      ? label.x
      : align === "right"
        ? label.x - width
        : label.x - width / 2;
  const maxX =
    align === "left"
      ? label.x + width
      : align === "right"
        ? label.x
        : label.x + width / 2;
  return {
    minX,
    minY: label.y - height / 2,
    maxX,
    maxY: label.y + height / 2,
  };
}

export function hitTestLabel(
  pt: Point,
  doc: CircuitDoc,
  pad = 0.25,
): TextLabel | null {
  const labels = doc.labels ?? [];
  for (let i = labels.length - 1; i >= 0; i--) {
    const label = labels[i]!;
    if (pointInBBox(pt, getLabelBBox(label), pad)) {
      return label;
    }
  }
  return null;
}

export function partsInRect(
  rect: BBox,
  doc: CircuitDoc,
  getDef: (type: string) => SymbolDef | undefined,
): Part[] {
  return doc.parts.filter((part) => {
    const box = getPartBBox(part, getDef(part.type));
    return bboxesIntersect(rect, box);
  });
}

export function wiresInRect(
  rect: BBox,
  routedWires: ReadonlyArray<RoutedWire>,
): Wire[] {
  const out: Wire[] = [];
  for (const { wire, points } of routedWires) {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const p of points) {
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    }
    if (bboxesIntersect(rect, { minX, minY, maxX, maxY })) {
      out.push(wire);
    }
  }
  return out;
}

export function labelsInRect(rect: BBox, doc: CircuitDoc): TextLabel[] {
  return (doc.labels ?? []).filter((label) =>
    bboxesIntersect(rect, getLabelBBox(label)),
  );
}

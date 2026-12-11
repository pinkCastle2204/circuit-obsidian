import type { BBox } from "./bbox";
import type { Point } from "../model/types";
import type { PinDir } from "../symbols/registry";

export interface RouteOptions {
  fromDir?: PinDir;
  toDir?: PinDir;
  fromBBox?: BBox;
  toBBox?: BBox;
  obstacles?: ReadonlyArray<BBox>;
  via?: Point[];
}

const DIR_UNIT: Record<PinDir, Point> = {
  l: { x: -1, y: 0 },
  r: { x: 1, y: 0 },
  u: { x: 0, y: -1 },
  d: { x: 0, y: 1 },
};

/**
 * Removes duplicate consecutive points and simplifies collinear orthogonal segments.
 */
export function simplifyOrthogonalPath(points: ReadonlyArray<Point>): Point[] {
  if (points.length === 0) return [];
  const deduped: Point[] = [];
  for (const pt of points) {
    const prev = deduped[deduped.length - 1];
    if (!prev || prev.x !== pt.x || prev.y !== pt.y) {
      deduped.push({ x: pt.x, y: pt.y });
    }
  }
  if (deduped.length <= 2) return deduped;

  const out: Point[] = [deduped[0]!];
  for (let i = 1; i < deduped.length - 1; i++) {
    const a = out[out.length - 1]!;
    const b = deduped[i]!;
    const c = deduped[i + 1]!;
    const collinearX = a.x === b.x && b.x === c.x;
    const collinearY = a.y === b.y && b.y === c.y;
    if (!collinearX && !collinearY) {
      out.push(b);
    }
  }
  out.push(deduped[deduped.length - 1]!);
  return out;
}

function segmentIntersectsInterior(a: Point, b: Point, box: BBox): boolean {
  // Shrink box slightly so pin leads on the exact bbox boundary don't count as interior collisions
  const eps = 0.15;
  const minX = box.minX + eps;
  const maxX = box.maxX - eps;
  const minY = box.minY + eps;
  const maxY = box.maxY - eps;
  if (minX >= maxX || minY >= maxY) return false;

  if (a.y === b.y) {
    const y = a.y;
    if (y <= minY || y >= maxY) return false;
    const segMinX = Math.min(a.x, b.x);
    const segMaxX = Math.max(a.x, b.x);
    return segMaxX > minX && segMinX < maxX;
  }

  if (a.x === b.x) {
    const x = a.x;
    if (x <= minX || x >= maxX) return false;
    const segMinY = Math.min(a.y, b.y);
    const segMaxY = Math.max(a.y, b.y);
    return segMaxY > minY && segMinY < maxY;
  }

  return false;
}

function directionAlignmentPenalty(
  p0: Point,
  p1: Point,
  dir: PinDir | undefined,
  outgoing: boolean,
): number {
  if (!dir) return 0;
  const dx = p1.x - p0.x;
  const dy = p1.y - p0.y;
  if (dx === 0 && dy === 0) return 0;
  const len = Math.hypot(dx, dy);
  const ux = dx / len;
  const uy = dy / len;
  const ideal = DIR_UNIT[dir];
  const expectedX = outgoing ? ideal.x : -ideal.x;
  const expectedY = outgoing ? ideal.y : -ideal.y;
  const dot = ux * expectedX + uy * expectedY;
  if (dot > 0.5) return 0; // Leaving/entering along pin direction
  if (dot < -0.5) return 300; // Reversing straight back into component body
  return 40; // Perpendicular turn directly at pin
}

function scoreCandidate(
  rawPts: ReadonlyArray<Point>,
  opts: RouteOptions,
  obstacles: ReadonlyArray<BBox>,
): number {
  const pts = simplifyOrthogonalPath(rawPts);
  if (pts.length < 2) return 0;

  let score = 0;
  const bends = Math.max(0, pts.length - 2);
  score += bends * 20;

  let length = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i]!;
    const b = pts[i + 1]!;
    length += Math.abs(b.x - a.x) + Math.abs(b.y - a.y);
    for (const box of obstacles) {
      if (segmentIntersectsInterior(a, b, box)) {
        score += 1000;
      }
    }
  }
  score += length;

  score += directionAlignmentPenalty(pts[0]!, pts[1]!, opts.fromDir, true);
  score += directionAlignmentPenalty(
    pts[pts.length - 2]!,
    pts[pts.length - 1]!,
    opts.toDir,
    false,
  );

  return score;
}

function generateCandidates(
  a: Point,
  b: Point,
  opts: RouteOptions,
  obstacles: ReadonlyArray<BBox>,
): Point[][] {
  if (a.x === b.x && a.y === b.y) {
    return [[a]];
  }

  const candidates: Point[][] = [];

  if (a.x === b.x || a.y === b.y) {
    candidates.push([a, b]);
  } else {
    // 1-bend L routes
    candidates.push([a, { x: b.x, y: a.y }, b]);
    candidates.push([a, { x: a.x, y: b.y }, b]);
  }

  // 2-bend Z routes using midpoint and obstacle clearance planes
  const midX = Math.round((a.x + b.x) / 2);
  const midY = Math.round((a.y + b.y) / 2);
  const xSplits = new Set<number>([midX]);
  const ySplits = new Set<number>([midY]);

  if (opts.fromDir === "l") xSplits.add(a.x - 1);
  if (opts.fromDir === "r") xSplits.add(a.x + 1);
  if (opts.fromDir === "u") ySplits.add(a.y - 1);
  if (opts.fromDir === "d") ySplits.add(a.y + 1);

  if (opts.toDir === "l") xSplits.add(b.x - 1);
  if (opts.toDir === "r") xSplits.add(b.x + 1);
  if (opts.toDir === "u") ySplits.add(b.y - 1);
  if (opts.toDir === "d") ySplits.add(b.y + 1);

  for (const box of obstacles) {
    xSplits.add(Math.floor(box.minX) - 1);
    xSplits.add(Math.ceil(box.maxX) + 1);
    ySplits.add(Math.floor(box.minY) - 1);
    ySplits.add(Math.ceil(box.maxY) + 1);
  }

  for (const x of xSplits) {
    candidates.push([a, { x, y: a.y }, { x, y: b.y }, b]);
  }
  for (const y of ySplits) {
    candidates.push([a, { x: a.x, y }, { x: b.x, y }, b]);
  }

  // 3-bend U-routes around obstacles when pins step out first
  const outA: Point = opts.fromDir
    ? { x: a.x + DIR_UNIT[opts.fromDir].x, y: a.y + DIR_UNIT[opts.fromDir].y }
    : a;
  const outB: Point = opts.toDir
    ? { x: b.x + DIR_UNIT[opts.toDir].x, y: b.y + DIR_UNIT[opts.toDir].y }
    : b;

  for (const y of ySplits) {
    candidates.push([a, outA, { x: outA.x, y }, { x: outB.x, y }, outB, b]);
  }
  for (const x of xSplits) {
    candidates.push([a, outA, { x, y: outA.y }, { x, y: outB.y }, outB, b]);
  }

  return candidates;
}

function routePair(a: Point, b: Point, opts: RouteOptions): Point[] {
  const obstacles: BBox[] = [];
  if (opts.fromBBox) obstacles.push(opts.fromBBox);
  if (opts.toBBox) obstacles.push(opts.toBBox);
  if (opts.obstacles) {
    for (const o of opts.obstacles) obstacles.push(o);
  }

  const candidates = generateCandidates(a, b, opts, obstacles);
  let best = candidates[0] ?? [a, b];
  let bestScore = Infinity;

  for (const cand of candidates) {
    const score = scoreCandidate(cand, opts, obstacles);
    if (score < bestScore) {
      bestScore = score;
      best = cand;
    }
  }
  return simplifyOrthogonalPath(best);
}

/**
 * Computes an orthogonal polyline connecting `from` to `to`, optionally via user waypoints.
 */
export function routeOrthogonalWire(
  from: Point,
  to: Point,
  opts: RouteOptions = {},
): Point[] {
  if (!opts.via || opts.via.length === 0) {
    return routePair(from, to, opts);
  }

  const anchors: Point[] = [from, ...opts.via, to];
  const raw: Point[] = [];
  for (let i = 0; i < anchors.length - 1; i++) {
    const a = anchors[i]!;
    const b = anchors[i + 1]!;
    const seg = routePair(a, b, {
      fromDir: i === 0 ? opts.fromDir : undefined,
      toDir: i === anchors.length - 2 ? opts.toDir : undefined,
      fromBBox: i === 0 ? opts.fromBBox : undefined,
      toBBox: i === anchors.length - 2 ? opts.toBBox : undefined,
      obstacles: opts.obstacles,
    });
    for (const p of seg) {
      raw.push(p);
    }
  }
  return simplifyOrthogonalPath(raw);
}

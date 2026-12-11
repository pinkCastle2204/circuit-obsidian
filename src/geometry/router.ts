import type { Point } from "../model/types";
import type { PinDir } from "../symbols/registry";

export interface RouteOptions {
  fromDir?: PinDir;
  toDir?: PinDir;
  via?: Point[];
}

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

function connectOrthogonalPair(
  a: Point,
  b: Point,
  fromDir?: PinDir,
  toDir?: PinDir,
): Point[] {
  if (a.x === b.x || a.y === b.y) {
    return [a, b];
  }

  // Prefer leaving along fromDir when it moves monotonically toward target
  const preferHorizontalFirst = (() => {
    if (fromDir === "l" || fromDir === "r") {
      const dx = b.x - a.x;
      if ((fromDir === "r" && dx > 0) || (fromDir === "l" && dx < 0)) {
        return true;
      }
    }
    if (fromDir === "u" || fromDir === "d") {
      const dy = b.y - a.y;
      if ((fromDir === "d" && dy > 0) || (fromDir === "u" && dy < 0)) {
        return false;
      }
    }
    if (toDir === "u" || toDir === "d") {
      return true;
    }
    if (toDir === "l" || toDir === "r") {
      return false;
    }
    return Math.abs(b.x - a.x) >= Math.abs(b.y - a.y);
  })();

  const corner: Point = preferHorizontalFirst
    ? { x: b.x, y: a.y }
    : { x: a.x, y: b.y };
  return [a, corner, b];
}

/**
 * Computes an orthogonal polyline connecting `from` to `to`, optionally via waypoints.
 */
export function routeOrthogonalWire(
  from: Point,
  to: Point,
  opts: RouteOptions = {},
): Point[] {
  const anchors: Point[] = [from, ...(opts.via ?? []), to];
  const raw: Point[] = [];
  for (let i = 0; i < anchors.length - 1; i++) {
    const a = anchors[i]!;
    const b = anchors[i + 1]!;
    const seg = connectOrthogonalPair(
      a,
      b,
      i === 0 ? opts.fromDir : undefined,
      i === anchors.length - 2 ? opts.toDir : undefined,
    );
    for (const p of seg) {
      raw.push(p);
    }
  }
  return simplifyOrthogonalPath(raw);
}

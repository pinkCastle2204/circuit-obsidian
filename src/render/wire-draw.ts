import type { Point } from "../model/types";
import type { OrthogonalSegment, RoutedWire } from "./junctions";
import { createSvgEl } from "./symbol-draw";

export function wirePointsToPathD(
  points: ReadonlyArray<Point>,
  grid: number,
  crossingsBySegment?: ReadonlyMap<string, number[]>,
  wireId?: string,
): string {
  if (points.length === 0) return "";
  const cmds: string[] = [`M ${points[0]!.x * grid} ${points[0]!.y * grid}`];
  const hopR = 0.28;

  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i]!;
    const b = points[i + 1]!;

    if (wireId && crossingsBySegment && a.y === b.y) {
      const xs = crossingsBySegment.get(`${wireId}:${i}`);
      if (xs && xs.length > 0) {
        const dir = b.x > a.x ? 1 : -1;
        const sorted = [...xs].sort((u, v) => (dir > 0 ? u - v : v - u));
        const sweep = dir > 0 ? 1 : 0;
        const rPx = hopR * grid;
        const yPx = a.y * grid;
        let curX = a.x;

        for (const cx of sorted) {
          const enterX = cx - dir * hopR;
          const exitX = cx + dir * hopR;
          if (
            (dir > 0 && enterX > curX && exitX < b.x) ||
            (dir < 0 && enterX < curX && exitX > b.x)
          ) {
            cmds.push(`L ${enterX * grid} ${yPx}`);
            cmds.push(`A ${rPx} ${rPx} 0 0 ${sweep} ${exitX * grid} ${yPx}`);
            curX = exitX;
          }
        }
        cmds.push(`L ${b.x * grid} ${b.y * grid}`);
        continue;
      }
    }

    cmds.push(`L ${b.x * grid} ${b.y * grid}`);
  }

  return cmds.join(" ");
}

export function computeWireCrossings(
  routedWires: ReadonlyArray<RoutedWire>,
  junctions: ReadonlyArray<Point>,
): Map<string, number[]> {
  const junctionKeys = new Set(junctions.map((j) => `${j.x},${j.y}`));
  const verticalSegs: OrthogonalSegment[] = [];

  for (const rw of routedWires) {
    for (let i = 0; i < rw.points.length - 1; i++) {
      const a = rw.points[i]!;
      const b = rw.points[i + 1]!;
      if (a.x === b.x && a.y !== b.y) {
        verticalSegs.push({ wireId: rw.wire.id, a, b, horizontal: false });
      }
    }
  }

  const map = new Map<string, number[]>();
  for (const rw of routedWires) {
    for (let i = 0; i < rw.points.length - 1; i++) {
      const a = rw.points[i]!;
      const b = rw.points[i + 1]!;
      if (a.y !== b.y || a.x === b.x) continue;

      const minX = Math.min(a.x, b.x);
      const maxX = Math.max(a.x, b.x);
      const y = a.y;

      for (const v of verticalSegs) {
        if (v.wireId === rw.wire.id) continue;
        const vx = v.a.x;
        const minY = Math.min(v.a.y, v.b.y);
        const maxY = Math.max(v.a.y, v.b.y);
        if (
          vx > minX &&
          vx < maxX &&
          y > minY &&
          y < maxY &&
          !junctionKeys.has(`${vx},${y}`)
        ) {
          const key = `${rw.wire.id}:${i}`;
          const list = map.get(key) ?? [];
          list.push(vx);
          map.set(key, list);
        }
      }
    }
  }
  return map;
}

export function drawWireElement(
  routed: RoutedWire,
  grid: number,
  crossingsBySegment?: ReadonlyMap<string, number[]>,
): SVGGElement {
  const group = createSvgEl("g", {
    class: "cs-wire",
    "data-wire-id": routed.wire.id,
  });

  const path = createSvgEl("path", {
    d: wirePointsToPathD(
      routed.points,
      grid,
      crossingsBySegment,
      routed.wire.id,
    ),
    fill: "none",
    stroke: "currentColor",
    "stroke-width": 2,
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
  });

  group.appendChild(path);
  return group;
}

export function drawJunctionElement(pt: Point, grid: number): SVGCircleElement {
  return createSvgEl("circle", {
    class: "cs-junction",
    cx: pt.x * grid,
    cy: pt.y * grid,
    r: Math.max(3, grid * 0.18),
    fill: "currentColor",
  });
}

import type { Point } from "../model/types";
import type { RoutedWire } from "./junctions";
import { createSvgEl } from "./symbol-draw";

export function wirePointsToPathD(
  points: ReadonlyArray<Point>,
  grid: number,
): string {
  if (points.length === 0) return "";
  return points
    .map((pt, idx) => `${idx === 0 ? "M" : "L"} ${pt.x * grid} ${pt.y * grid}`)
    .join(" ");
}

export function drawWireElement(routed: RoutedWire, grid: number): SVGGElement {
  const group = createSvgEl("g", {
    class: "cs-wire",
    "data-wire-id": routed.wire.id,
  });

  const path = createSvgEl("path", {
    d: wirePointsToPathD(routed.points, grid),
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

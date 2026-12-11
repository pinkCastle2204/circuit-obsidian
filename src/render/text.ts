import type { TextLabel } from "../model/types";
import { createSvgEl } from "./symbol-draw";

export function drawLabelElement(label: TextLabel, grid: number): SVGGElement {
  const group = createSvgEl("g", {
    class: "cs-label",
    "data-label-id": label.id,
  });

  const px = label.x * grid;
  const py = label.y * grid;
  const fontSize = label.size ?? Math.max(12, Math.round(grid * 0.7));
  const anchor =
    label.align === "left"
      ? "start"
      : label.align === "right"
        ? "end"
        : "middle";

  const textEl = createSvgEl("text", {
    x: px,
    y: py,
    "text-anchor": anchor,
    "dominant-baseline": "central",
    "font-size": fontSize,
    fill: "currentColor",
    class: "cs-label-text",
  });

  if (label.rot) {
    textEl.setAttribute("transform", `rotate(${label.rot} ${px} ${py})`);
  }

  const lines = label.text.split("\n");
  if (lines.length === 1) {
    textEl.textContent = label.text;
  } else {
    const lineHeight = fontSize * 1.25;
    const startDy = -((lines.length - 1) * lineHeight) / 2;
    for (let i = 0; i < lines.length; i++) {
      const tspan = createSvgEl("tspan", {
        x: px,
        dy: i === 0 ? startDy : lineHeight,
      });
      tspan.textContent = lines[i] ?? "";
      textEl.appendChild(tspan);
    }
  }

  group.appendChild(textEl);
  return group;
}

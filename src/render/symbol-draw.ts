import { getPartBBox } from "../geometry/bbox";
import { getPartPinsWorld } from "../geometry/transform";
import { strings } from "../i18n/en";
import type { Part } from "../model/types";
import type {
  DrawOpts,
  SymbolCtx,
  SymbolDef,
  SymbolStyleOptions,
  TextOpts,
} from "../symbols/registry";
import { SVG_NS } from "./theme";

export function createSvgEl<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs?: Record<string, string | number>,
): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG_NS, tag);
  if (attrs) {
    for (const [key, value] of Object.entries(attrs)) {
      el.setAttribute(key, String(value));
    }
  }
  return el;
}

const PATH_TOKEN_RE =
  /[MmLlHhVvCcSsQqTtAaZz]|[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/g;

/**
 * Scales SVG path commands in local grid units by `scale` px,
 * keeping arc rotation and boolean flags unscaled.
 */
export function scaleSvgPath(d: string, scale: number): string {
  const tokens = d.match(PATH_TOKEN_RE);
  if (!tokens) return d;

  const out: string[] = [];
  let cmd = "";
  let argIdx = 0;

  for (const token of tokens) {
    if (/^[A-Za-z]$/.test(token)) {
      cmd = token;
      argIdx = 0;
      out.push(token);
      continue;
    }

    const num = Number.parseFloat(token);
    if (!Number.isFinite(num)) {
      out.push(token);
      continue;
    }

    const upper = cmd.toUpperCase();
    let shouldScale = true;
    if (upper === "A") {
      const mod = argIdx % 7;
      // A rx ry xAxisRotation largeArcFlag sweepFlag x y
      if (mod === 2 || mod === 3 || mod === 4) {
        shouldScale = false;
      }
    }

    const finalVal = shouldScale ? Math.round(num * scale * 1000) / 1000 : num;
    out.push(String(finalVal));
    argIdx++;
  }

  return out.join(" ");
}

function applyStrokeOpts(el: SVGElement, opts?: DrawOpts): void {
  el.setAttribute(
    "fill",
    opts?.fill === "currentColor" ? "currentColor" : "none",
  );
  el.setAttribute("stroke", "currentColor");
  el.setAttribute("stroke-width", String(opts?.strokeWidth ?? 2));
  el.setAttribute("stroke-linecap", "round");
  el.setAttribute("stroke-linejoin", "round");
  if (opts?.dashed) {
    el.setAttribute("stroke-dasharray", "4 3");
  }
}

export function createSymbolCtx(
  parent: SVGGElement,
  grid: number,
  partTransform: { rot: number; flip?: boolean },
): SymbolCtx {
  const s = (v: number): number => Math.round(v * grid * 1000) / 1000;

  return {
    line(x1, y1, x2, y2, opts) {
      const el = createSvgEl("line", {
        x1: s(x1),
        y1: s(y1),
        x2: s(x2),
        y2: s(y2),
      });
      applyStrokeOpts(el, opts);
      parent.appendChild(el);
    },
    rect(x, y, w, h, opts) {
      const el = createSvgEl("rect", {
        x: s(x),
        y: s(y),
        width: s(w),
        height: s(h),
      });
      applyStrokeOpts(el, opts);
      parent.appendChild(el);
    },
    circle(cx, cy, r, opts) {
      const el = createSvgEl("circle", {
        cx: s(cx),
        cy: s(cy),
        r: s(r),
      });
      applyStrokeOpts(el, opts);
      parent.appendChild(el);
    },
    polyline(points, opts) {
      const pts = points.map(([x, y]) => `${s(x)},${s(y)}`).join(" ");
      const el = createSvgEl("polyline", { points: pts });
      applyStrokeOpts(el, opts);
      parent.appendChild(el);
    },
    polygon(points, opts) {
      const pts = points.map(([x, y]) => `${s(x)},${s(y)}`).join(" ");
      const el = createSvgEl("polygon", { points: pts });
      applyStrokeOpts(el, opts);
      parent.appendChild(el);
    },
    path(d, opts) {
      const el = createSvgEl("path", { d: scaleSvgPath(d, grid) });
      applyStrokeOpts(el, opts);
      parent.appendChild(el);
    },
    text(x, y, content, opts?: TextOpts) {
      const px = s(x);
      const py = s(y);
      const fontSize = Math.max(8, Math.round((opts?.size ?? 0.55) * grid));
      const anchor =
        opts?.align === "left"
          ? "start"
          : opts?.align === "right"
            ? "end"
            : "middle";
      const el = createSvgEl("text", {
        x: px,
        y: py,
        "text-anchor": anchor,
        "dominant-baseline": "central",
        "font-size": fontSize,
        fill: "currentColor",
        stroke: "none",
        class: opts?.mono ? "cs-sym-text cs-mono" : "cs-sym-text",
      });
      if (opts?.bold) {
        el.setAttribute("font-weight", "600");
      }
      // Keep internal symbol text upright & un-mirrored under part rot/flip
      if (partTransform.flip || partTransform.rot !== 0) {
        const sx = partTransform.flip ? -1 : 1;
        el.setAttribute(
          "transform",
          `translate(${px} ${py}) scale(${sx} 1) rotate(${-partTransform.rot}) translate(${-px} ${-py})`,
        );
      }
      el.textContent = content;
      parent.appendChild(el);
    },
  };
}

export function getPartSymbolTransform(part: Part, grid: number): string {
  const px = part.x * grid;
  const py = part.y * grid;
  const sx = part.flip ? -1 : 1;
  return `translate(${px} ${py}) rotate(${part.rot}) scale(${sx} 1)`;
}

function drawPartLabels(
  group: SVGGElement,
  part: Part,
  def: SymbolDef | undefined,
  grid: number,
): void {
  if (!part.ref && !part.value) return;

  const bbox = getPartBBox(part, def);
  const pins = def ? getPartPinsWorld(part, def) : [];
  const hasVertPins = pins.some((p) => p.dir === "u" || p.dir === "d");
  const hasHorizPins = pins.some((p) => p.dir === "l" || p.dir === "r");
  const isVerticalLayout =
    (hasVertPins && !hasHorizPins) ||
    bbox.maxY - bbox.minY > bbox.maxX - bbox.minX;

  const labelsEl = createSvgEl("g", { class: "cs-part-labels" });

  if (pins.length === 1 && pins[0]?.dir === "u") {
    // Ground-like downward terminals: place label underneath
    const cx = ((bbox.minX + bbox.maxX) / 2) * grid;
    let y = (bbox.maxY + 0.45) * grid;
    if (part.ref) {
      const refEl = createSvgEl("text", {
        x: cx,
        y,
        "text-anchor": "middle",
        class: "cs-ref-text",
      });
      refEl.textContent = part.ref;
      labelsEl.appendChild(refEl);
      y += 0.65 * grid;
    }
    if (part.value) {
      const valEl = createSvgEl("text", {
        x: cx,
        y,
        "text-anchor": "middle",
        class: "cs-val-text",
      });
      valEl.textContent = part.value;
      labelsEl.appendChild(valEl);
    }
  } else if (isVerticalLayout) {
    const lx = (bbox.maxX + 0.25) * grid;
    const cy = ((bbox.minY + bbox.maxY) / 2) * grid;
    if (part.ref && part.value) {
      const refEl = createSvgEl("text", {
        x: lx,
        y: cy - 0.2 * grid,
        "text-anchor": "start",
        class: "cs-ref-text",
      });
      refEl.textContent = part.ref;
      labelsEl.appendChild(refEl);

      const valEl = createSvgEl("text", {
        x: lx,
        y: cy + 0.55 * grid,
        "text-anchor": "start",
        class: "cs-val-text",
      });
      valEl.textContent = part.value;
      labelsEl.appendChild(valEl);
    } else {
      const single = createSvgEl("text", {
        x: lx,
        y: cy + 0.18 * grid,
        "text-anchor": "start",
        class: part.ref ? "cs-ref-text" : "cs-val-text",
      });
      single.textContent = part.ref ?? part.value ?? "";
      labelsEl.appendChild(single);
    }
  } else {
    const cx = ((bbox.minX + bbox.maxX) / 2) * grid;
    if (part.ref) {
      const refEl = createSvgEl("text", {
        x: cx,
        y: (bbox.minY - 0.15) * grid,
        "text-anchor": "middle",
        class: "cs-ref-text",
      });
      refEl.textContent = part.ref;
      labelsEl.appendChild(refEl);
    }
    if (part.value) {
      const valEl = createSvgEl("text", {
        x: cx,
        y: (bbox.maxY + 0.6) * grid,
        "text-anchor": "middle",
        class: "cs-val-text",
      });
      valEl.textContent = part.value;
      labelsEl.appendChild(valEl);
    }
  }

  group.appendChild(labelsEl);
}

export function drawPartElement(
  part: Part,
  def: SymbolDef | undefined,
  grid: number,
  style: SymbolStyleOptions,
): SVGGElement {
  const root = createSvgEl("g", {
    class: "cs-part",
    "data-part-id": part.id,
    "data-part-type": part.type,
  });

  const symGroup = createSvgEl("g", {
    class: "cs-part-symbol",
    transform: getPartSymbolTransform(part, grid),
  });

  if (!def) {
    symGroup.classList.add("cs-unknown-symbol");
    const ctx = createSymbolCtx(symGroup, grid, {
      rot: part.rot,
      flip: part.flip,
    });
    ctx.rect(-1, -1, 2, 2, { dashed: true });
    ctx.text(0, 0, "?", { size: 0.9, bold: true });
    const title = createSvgEl("title");
    title.textContent = strings.codeblock.unknownSymbol(part.type);
    symGroup.appendChild(title);
  } else {
    const ctx = createSymbolCtx(symGroup, grid, {
      rot: part.rot,
      flip: part.flip,
    });
    def.draw(ctx, { part, style });
  }

  root.appendChild(symGroup);
  drawPartLabels(root, part, def, grid);
  return root;
}

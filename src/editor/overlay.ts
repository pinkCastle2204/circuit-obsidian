import { getPartBBox } from "../geometry/bbox";
import { getLabelBBox } from "../geometry/hit-test";
import { routeOrthogonalWire } from "../geometry/router";
import { getPartPinsWorld, resolveEndpointWorld } from "../geometry/transform";
import { isPinRef, type Part } from "../model/types";
import { routeAllWires } from "../render/junctions";
import { createSvgEl, drawPartElement } from "../render/symbol-draw";
import type { CircuitSvgScene } from "../render/svg-renderer";
import { wirePointsToPathD } from "../render/wire-draw";
import { getSymbol } from "../symbols";
import { computeDrcReport } from "./drc";
import type { EditorState } from "./state";

const GRID_PATTERN_ID = "cs-editor-grid-pattern";

export function ensureGridPattern(scene: CircuitSvgScene, grid: number): void {
  let defs = scene.svg.querySelector("defs");
  if (!defs) {
    defs = createSvgEl("defs");
    scene.svg.insertBefore(defs, scene.viewportEl);
  }

  let pattern = defs.querySelector(
    `#${GRID_PATTERN_ID}`,
  ) as SVGPatternElement | null;
  if (!pattern) {
    pattern = createSvgEl("pattern", {
      id: GRID_PATTERN_ID,
      patternUnits: "userSpaceOnUse",
    });
    const dot = createSvgEl("circle", {
      class: "cs-grid-dot",
      r: 1.3,
    });
    pattern.appendChild(dot);
    defs.appendChild(pattern);
  }

  pattern.setAttribute("width", String(grid));
  pattern.setAttribute("height", String(grid));
  pattern.setAttribute(
    "patternTransform",
    `translate(${-grid / 2} ${-grid / 2})`,
  );
  const dot = pattern.querySelector("circle");
  if (dot) {
    dot.setAttribute("cx", String(grid / 2));
    dot.setAttribute("cy", String(grid / 2));
  }
}

export function updateEditorGridLayer(
  scene: CircuitSvgScene,
  state: EditorState,
  canvasWidth: number,
  canvasHeight: number,
): void {
  const doc = state.doc.value;
  const vp = state.viewport.value;
  const grid = doc.grid;
  const step = vp.zoom < 0.45 ? grid * 2 : grid;

  ensureGridPattern(scene, step);

  const minX = -vp.x / vp.zoom - step * 2;
  const minY = -vp.y / vp.zoom - step * 2;
  const w = canvasWidth / vp.zoom + step * 4;
  const h = canvasHeight / vp.zoom + step * 4;

  let bgRect = scene.gridLayer.querySelector(
    "rect.cs-grid-bg",
  ) as SVGRectElement | null;
  if (!bgRect) {
    bgRect = createSvgEl("rect", {
      class: "cs-grid-bg",
      fill: `url(#${GRID_PATTERN_ID})`,
    });
    scene.gridLayer.appendChild(bgRect);
  }
  bgRect.setAttribute("x", String(minX));
  bgRect.setAttribute("y", String(minY));
  bgRect.setAttribute("width", String(Math.max(100, w)));
  bgRect.setAttribute("height", String(Math.max(100, h)));

  let originGroup = scene.gridLayer.querySelector(
    "g.cs-origin",
  ) as SVGGElement | null;
  if (!originGroup) {
    originGroup = createSvgEl("g", { class: "cs-origin" });
    originGroup.appendChild(
      createSvgEl("line", { x1: -10, y1: 0, x2: 10, y2: 0 }),
    );
    originGroup.appendChild(
      createSvgEl("line", { x1: 0, y1: -10, x2: 0, y2: 10 }),
    );
    scene.gridLayer.appendChild(originGroup);
  }
}

export function renderEditorOverlay(
  scene: CircuitSvgScene,
  state: EditorState,
): void {
  const overlay = scene.overlayLayer;
  overlay.replaceChildren();

  const doc = state.doc.value;
  const grid = doc.grid;
  const sel = state.selection.value;
  const partsById = new Map<string, Part>(doc.parts.map((p) => [p.id, p]));
  const routedWires = routeAllWires(doc, partsById, getSymbol);

  // 0. Live DRC hints (unconnected pin markers & overlapping parts warning)
  if (state.showDrc.value) {
    const drc = computeDrcReport(doc, routedWires, getSymbol);
    for (const { pin } of drc.unconnectedPins) {
      overlay.appendChild(
        createSvgEl("circle", {
          class: "cs-drc-pin",
          cx: pin.x * grid,
          cy: pin.y * grid,
          r: Math.max(3, grid * 0.17),
        }),
      );
    }
    for (const partId of drc.overlappingPartIds) {
      const part = partsById.get(partId);
      if (!part) continue;
      const box = getPartBBox(part, getSymbol(part.type));
      overlay.appendChild(
        createSvgEl("rect", {
          class: "cs-drc-overlap",
          x: (box.minX - 0.1) * grid,
          y: (box.minY - 0.1) * grid,
          width: (box.maxX - box.minX + 0.2) * grid,
          height: (box.maxY - box.minY + 0.2) * grid,
          rx: 4,
        }),
      );
    }
  }

  // 1. Selected wires highlight + via handles
  if (sel.wires.size > 0) {
    for (const rw of routedWires) {
      if (!sel.wires.has(rw.wire.id)) continue;
      const highlight = createSvgEl("path", {
        class: "cs-wire-selected",
        d: wirePointsToPathD(rw.points, grid),
        fill: "none",
      });
      overlay.appendChild(highlight);

      if (sel.wires.size === 1 && rw.wire.via) {
        for (const v of rw.wire.via) {
          overlay.appendChild(
            createSvgEl("rect", {
              class: "cs-via-handle",
              x: v.x * grid - 4,
              y: v.y * grid - 4,
              width: 8,
              height: 8,
              rx: 1,
            }),
          );
        }
      }
    }
  }

  // 2. Selected parts bounding boxes
  for (const part of doc.parts) {
    if (!sel.parts.has(part.id)) continue;
    const def = getSymbol(part.type);
    const box = getPartBBox(part, def);
    const pad = 0.25;
    overlay.appendChild(
      createSvgEl("rect", {
        class: "cs-selection-box",
        x: (box.minX - pad) * grid,
        y: (box.minY - pad) * grid,
        width: (box.maxX - box.minX + pad * 2) * grid,
        height: (box.maxY - box.minY + pad * 2) * grid,
        rx: 4,
      }),
    );
  }

  // 3. Selected labels bounding boxes
  for (const label of doc.labels ?? []) {
    if (!sel.labels.has(label.id)) continue;
    const box = getLabelBBox(label);
    overlay.appendChild(
      createSvgEl("rect", {
        class: "cs-selection-box",
        x: (box.minX - 0.15) * grid,
        y: (box.minY - 0.15) * grid,
        width: (box.maxX - box.minX + 0.3) * grid,
        height: (box.maxY - box.minY + 0.3) * grid,
        rx: 4,
      }),
    );
  }

  // 4. Pin highlight & wire-tap snap highlight
  const hoverPin = state.hoverPin.value;
  if (hoverPin) {
    overlay.appendChild(
      createSvgEl("circle", {
        class: "cs-pin-highlight",
        cx: hoverPin.x * grid,
        cy: hoverPin.y * grid,
        r: Math.max(6, grid * 0.32),
      }),
    );
  }

  const hoverWirePt = state.hoverWirePt.value;
  if (hoverWirePt) {
    overlay.appendChild(
      createSvgEl("circle", {
        class: "cs-wire-snap",
        cx: hoverWirePt.x * grid,
        cy: hoverWirePt.y * grid,
        r: Math.max(4, grid * 0.22),
      }),
    );
  }

  // 5. Ghost placement preview
  const tool = state.tool.value;
  const armed = state.armedSymbol.value;
  const ghostPos = state.ghostPos.value;
  if (tool === "place" && armed && ghostPos) {
    const def = getSymbol(armed);
    const ghostPart: Part = {
      id: "__ghost__",
      type: armed,
      x: ghostPos.x,
      y: ghostPos.y,
      rot: state.placeRotation.value,
    };
    const gEl = drawPartElement(ghostPart, def, grid, state.styleOptions.value);
    gEl.classList.add("cs-ghost-part");
    overlay.appendChild(gEl);

    if (def) {
      for (const pin of getPartPinsWorld(ghostPart, def)) {
        overlay.appendChild(
          createSvgEl("circle", {
            class: "cs-ghost-pin",
            cx: pin.x * grid,
            cy: pin.y * grid,
            r: 3,
          }),
        );
      }
    }
  }

  // 6. Wire draft rubber-band preview
  const draft = state.wireDraft.value;
  if (draft && draft.previewEnd) {
    const fromResolved = resolveEndpointWorld(draft.from, partsById, getSymbol);
    if (fromResolved) {
      const fromPart = isPinRef(draft.from)
        ? partsById.get(draft.from.part)
        : undefined;
      const fromBBox = fromPart
        ? getPartBBox(fromPart, getSymbol(fromPart.type))
        : undefined;
      const toPart = draft.hoverPin
        ? partsById.get(draft.hoverPin.partId)
        : undefined;
      const toBBox = toPart
        ? getPartBBox(toPart, getSymbol(toPart.type))
        : undefined;

      const pts = routeOrthogonalWire(fromResolved.point, draft.previewEnd, {
        fromDir: fromResolved.dir,
        fromBBox,
        toBBox,
        via: draft.via,
      });
      overlay.appendChild(
        createSvgEl("path", {
          class: "cs-wire-draft",
          d: wirePointsToPathD(pts, grid),
          fill: "none",
        }),
      );

      for (const v of draft.via) {
        overlay.appendChild(
          createSvgEl("circle", {
            class: "cs-via-handle",
            cx: v.x * grid,
            cy: v.y * grid,
            r: 3.5,
          }),
        );
      }
    }
  }

  // 7. Marquee selection box
  const marquee = state.marqueeRect.value;
  if (marquee) {
    overlay.appendChild(
      createSvgEl("rect", {
        class: "cs-marquee-rect",
        x: marquee.minX * grid,
        y: marquee.minY * grid,
        width: Math.max(0.01, marquee.maxX - marquee.minX) * grid,
        height: Math.max(0.01, marquee.maxY - marquee.minY) * grid,
      }),
    );
  }
}

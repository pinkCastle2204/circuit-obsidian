import { computeDrcReport } from "../editor/drc";
import { getDocBBox } from "../geometry/bbox";
import { strings } from "../i18n/en";
import type { CircuitDoc, Part, Point, TextLabel } from "../model/types";
import { getSymbol, type SymbolDef } from "../symbols/registry";
import { computeJunctions, routeAllWires, type RoutedWire } from "./junctions";
import {
  createSvgEl,
  drawPartElement,
  getPartSymbolTransform,
} from "./symbol-draw";
import { drawLabelElement } from "./text";
import { DEFAULT_RENDER_STYLE, SVG_NS, type RenderStyleOptions } from "./theme";
import {
  computeWireCrossings,
  drawJunctionElement,
  drawWireElement,
  wirePointsToPathD,
} from "./wire-draw";

export interface SceneUpdateOptions {
  style?: Partial<RenderStyleOptions>;
  getSymbolDef?: (type: string) => SymbolDef | undefined;
}

interface PartCacheEntry {
  el: SVGGElement;
  contentSig: string;
  transformSig: string;
}

interface ElementCacheEntry<T extends SVGElement> {
  el: T;
  sig: string;
}

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map(stableStringify).join(",")}]`;
  }
  const rec = value as Record<string, unknown>;
  const keys = Object.keys(rec).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(rec[k])}`).join(",")}}`;
}

function partContentSignature(
  part: Part,
  grid: number,
  style: RenderStyleOptions,
): string {
  return `${grid}|${part.type}|${part.ref ?? ""}|${part.value ?? ""}|${style.gateStandard}|${style.resistorStyle}|${stableStringify(part.props ?? {})}`;
}

function partTransformSignature(part: Part, grid: number): string {
  return `${grid}|${part.x}|${part.y}|${part.rot}|${part.flip ? 1 : 0}`;
}

function routedWireSignature(
  routed: RoutedWire,
  grid: number,
  crossings?: ReadonlyMap<string, number[]>,
): string {
  const ptsSig = routed.points.map((p) => `${p.x},${p.y}`).join(";");
  if (!crossings) return `${grid}|${ptsSig}`;
  const hops: string[] = [];
  for (let i = 0; i < routed.points.length - 1; i++) {
    const xs = crossings.get(`${routed.wire.id}:${i}`);
    if (xs && xs.length > 0) {
      hops.push(`${i}:${[...xs].sort((a, b) => a - b).join(",")}`);
    }
  }
  return `${grid}|${ptsSig}|${hops.join(";")}`;
}

function labelSignature(label: TextLabel, grid: number): string {
  return `${grid}|${label.x}|${label.y}|${label.text}|${label.size ?? ""}|${label.align ?? ""}|${label.rot ?? 0}`;
}

function junctionSignature(pt: Point, grid: number): string {
  return `${grid}|${pt.x},${pt.y}`;
}

/**
 * Shared SVG scene manager used by both static codeblocks and the interactive editor.
 * Performs incremental keyed DOM updates so dragging/editing stays smooth.
 */
export class CircuitSvgScene {
  readonly svg: SVGSVGElement;
  readonly titleEl: SVGTitleElement;
  readonly descEl: SVGDescElement;
  readonly viewportEl: SVGGElement;
  readonly gridLayer: SVGGElement;
  readonly wiresLayer: SVGGElement;
  readonly junctionsLayer: SVGGElement;
  readonly partsLayer: SVGGElement;
  readonly labelsLayer: SVGGElement;
  readonly overlayLayer: SVGGElement;

  private partMap = new Map<string, PartCacheEntry>();
  private wireMap = new Map<string, ElementCacheEntry<SVGGElement>>();
  private junctionMap = new Map<string, ElementCacheEntry<SVGCircleElement>>();
  private labelMap = new Map<string, ElementCacheEntry<SVGGElement>>();
  lastRoutedWires: RoutedWire[] = [];

  constructor(svg?: SVGSVGElement) {
    this.svg = svg ?? document.createElementNS(SVG_NS, "svg");
    this.svg.setAttribute("xmlns", SVG_NS);
    this.svg.classList.add("cs-svg");
    this.svg.setAttribute("role", "img");

    this.titleEl = createSvgEl("title");
    this.descEl = createSvgEl("desc");
    this.viewportEl = createSvgEl("g", { class: "cs-viewport" });
    this.gridLayer = createSvgEl("g", { class: "cs-grid-layer" });
    this.wiresLayer = createSvgEl("g", { class: "cs-wires-layer" });
    this.junctionsLayer = createSvgEl("g", { class: "cs-junctions-layer" });
    this.partsLayer = createSvgEl("g", { class: "cs-parts-layer" });
    this.labelsLayer = createSvgEl("g", { class: "cs-labels-layer" });
    this.overlayLayer = createSvgEl("g", { class: "cs-overlay-layer" });

    this.viewportEl.append(
      this.gridLayer,
      this.wiresLayer,
      this.junctionsLayer,
      this.partsLayer,
      this.labelsLayer,
      this.overlayLayer,
    );
    this.svg.append(this.titleEl, this.descEl, this.viewportEl);
  }

  update(doc: CircuitDoc, opts: SceneUpdateOptions = {}): void {
    const style: RenderStyleOptions = {
      ...DEFAULT_RENDER_STYLE,
      ...opts.style,
    };
    const lookupSymbol = opts.getSymbolDef ?? getSymbol;
    const grid = doc.grid;

    const summary = strings.codeblock.svgTitle(
      doc.parts.length,
      doc.wires.length,
    );
    this.titleEl.textContent = summary;
    this.descEl.textContent = summary;

    const partsById = new Map<string, Part>();
    for (const part of doc.parts) {
      partsById.set(part.id, part);
    }

    // 1. Update parts incrementally
    const activePartIds = new Set<string>();
    for (const part of doc.parts) {
      activePartIds.add(part.id);
      const cSig = partContentSignature(part, grid, style);
      const tSig = partTransformSignature(part, grid);
      const cached = this.partMap.get(part.id);

      if (!cached || cached.contentSig !== cSig) {
        const def = lookupSymbol(part.type);
        const el = drawPartElement(part, def, grid, style);
        if (cached) {
          this.partsLayer.replaceChild(el, cached.el);
        } else {
          this.partsLayer.appendChild(el);
        }
        this.partMap.set(part.id, { el, contentSig: cSig, transformSig: tSig });
      } else if (cached.transformSig !== tSig) {
        const symEl = cached.el.querySelector(".cs-part-symbol");
        if (symEl) {
          symEl.setAttribute("transform", getPartSymbolTransform(part, grid));
        }
        // Re-render only labels if needed, or redraw whole part if rotated/flipped since label anchor moves
        if (part.ref || part.value) {
          const def = lookupSymbol(part.type);
          const el = drawPartElement(part, def, grid, style);
          this.partsLayer.replaceChild(el, cached.el);
          this.partMap.set(part.id, {
            el,
            contentSig: cSig,
            transformSig: tSig,
          });
        } else {
          cached.transformSig = tSig;
        }
      }
    }
    for (const [id, entry] of this.partMap.entries()) {
      if (!activePartIds.has(id)) {
        entry.el.remove();
        this.partMap.delete(id);
      }
    }

    // 2. Route & compute junctions/crossings
    const routedWires = routeAllWires(doc, partsById, lookupSymbol);
    this.lastRoutedWires = routedWires;
    const junctions = computeJunctions(doc, routedWires, lookupSymbol);
    const crossings =
      style.wireCrossingStyle === "hop"
        ? computeWireCrossings(routedWires, junctions)
        : undefined;

    const activeWireIds = new Set<string>();
    for (const routed of routedWires) {
      const id = routed.wire.id;
      activeWireIds.add(id);
      const sig = routedWireSignature(routed, grid, crossings);
      const cached = this.wireMap.get(id);
      if (!cached) {
        const el = drawWireElement(routed, grid, crossings);
        this.wiresLayer.appendChild(el);
        this.wireMap.set(id, { el, sig });
      } else if (cached.sig !== sig) {
        const pathEl = cached.el.querySelector("path");
        if (pathEl) {
          pathEl.setAttribute(
            "d",
            wirePointsToPathD(routed.points, grid, crossings, id),
          );
          cached.sig = sig;
        } else {
          const el = drawWireElement(routed, grid, crossings);
          this.wiresLayer.replaceChild(el, cached.el);
          this.wireMap.set(id, { el, sig });
        }
      }
    }
    for (const [id, entry] of this.wireMap.entries()) {
      if (!activeWireIds.has(id)) {
        entry.el.remove();
        this.wireMap.delete(id);
      }
    }

    // 3. Update derived junctions incrementally
    const activeJunctionKeys = new Set<string>();
    for (const pt of junctions) {
      const key = `${pt.x},${pt.y}`;
      activeJunctionKeys.add(key);
      const sig = junctionSignature(pt, grid);
      const cached = this.junctionMap.get(key);
      if (!cached || cached.sig !== sig) {
        const el = drawJunctionElement(pt, grid);
        if (cached) {
          this.junctionsLayer.replaceChild(el, cached.el);
        } else {
          this.junctionsLayer.appendChild(el);
        }
        this.junctionMap.set(key, { el, sig });
      }
    }
    for (const [key, entry] of this.junctionMap.entries()) {
      if (!activeJunctionKeys.has(key)) {
        entry.el.remove();
        this.junctionMap.delete(key);
      }
    }

    // 4. Update labels incrementally
    const activeLabelIds = new Set<string>();
    for (const label of doc.labels ?? []) {
      activeLabelIds.add(label.id);
      const sig = labelSignature(label, grid);
      const cached = this.labelMap.get(label.id);
      if (!cached || cached.sig !== sig) {
        const el = drawLabelElement(label, grid);
        if (cached) {
          this.labelsLayer.replaceChild(el, cached.el);
        } else {
          this.labelsLayer.appendChild(el);
        }
        this.labelMap.set(label.id, { el, sig });
      }
    }
    for (const [id, entry] of this.labelMap.entries()) {
      if (!activeLabelIds.has(id)) {
        entry.el.remove();
        this.labelMap.delete(id);
      }
    }

    // 5. Optional unconnected-pin markers in static view
    this.overlayLayer.replaceChildren();
    if (style.showUnconnectedPins) {
      const drc = computeDrcReport(doc, routedWires, lookupSymbol);
      for (const { pin } of drc.unconnectedPins) {
        this.overlayLayer.appendChild(
          createSvgEl("circle", {
            class: "cs-drc-pin",
            cx: pin.x * grid,
            cy: pin.y * grid,
            r: Math.max(3, grid * 0.17),
          }),
        );
      }
    }
  }

  fitViewBox(
    doc: CircuitDoc,
    opts: SceneUpdateOptions = {},
    padGrid = 1,
  ): void {
    const lookupSymbol = opts.getSymbolDef ?? getSymbol;
    const bbox = getDocBBox(doc, lookupSymbol);
    const grid = doc.grid;
    const minX = (bbox.minX - padGrid) * grid;
    const minY = (bbox.minY - padGrid) * grid;
    const width = Math.max(
      grid * 4,
      (bbox.maxX - bbox.minX + padGrid * 2) * grid,
    );
    const height = Math.max(
      grid * 3,
      (bbox.maxY - bbox.minY + padGrid * 2) * grid,
    );

    this.svg.setAttribute("viewBox", `${minX} ${minY} ${width} ${height}`);
    this.svg.setAttribute("width", String(Math.round(width)));
    this.svg.setAttribute("height", String(Math.round(height)));
  }
}

export function renderCircuitSvg(
  doc: CircuitDoc,
  opts: SceneUpdateOptions = {},
): SVGSVGElement {
  const scene = new CircuitSvgScene();
  scene.update(doc, opts);
  scene.fitViewBox(doc, opts);
  return scene.svg;
}

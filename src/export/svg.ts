import type { CircuitDoc } from "../model/types";
import { renderCircuitSvg } from "../render/svg-renderer";
import { createSvgEl } from "../render/symbol-draw";
import {
  LIGHT_EXPORT_PALETTE,
  type ExportColorPalette,
  type RenderStyleOptions,
} from "../render/theme";

export interface SvgExportOptions {
  style: RenderStyleOptions;
  transparent?: boolean;
  palette?: ExportColorPalette;
}

export function buildStandaloneSvgString(
  doc: CircuitDoc,
  opts: SvgExportOptions,
): { svgString: string; width: number; height: number } {
  const palette = opts.palette ?? LIGHT_EXPORT_PALETTE;
  const svg = renderCircuitSvg(doc, { style: opts.style });

  const width = Number.parseFloat(svg.getAttribute("width") ?? "320") || 320;
  const height = Number.parseFloat(svg.getAttribute("height") ?? "240") || 240;
  const viewBox = svg.getAttribute("viewBox") ?? `0 0 ${width} ${height}`;
  const [vbX = "0", vbY = "0", vbW = String(width), vbH = String(height)] =
    viewBox.split(/\s+/);

  svg.setAttribute("color", palette.foreground);

  // Inject self-contained styles so exported SVGs do not rely on Obsidian CSS variables
  const styleEl = createSvgEl("style");
  styleEl.textContent = [
    `.cs-svg { color: ${palette.foreground}; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }`,
    `.cs-part-labels text, .cs-label-text { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; fill: ${palette.foreground}; }`,
    `.cs-ref-text { font-size: 12px; font-weight: 600; fill: ${palette.foreground}; }`,
    `.cs-val-text { font-size: 11px; fill: ${palette.muted}; }`,
    `.cs-sym-text { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; fill: currentColor; }`,
    `.cs-sym-text.cs-mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }`,
    `.cs-wire, .cs-junction { color: ${palette.junction}; }`,
    `.cs-unknown-symbol { color: #d97706; }`,
    `.cs-drc-pin { fill: none; stroke: ${palette.muted}; stroke-width: 1.5; opacity: 0.7; }`,
  ].join("\n");

  const firstChild = svg.firstChild;
  if (firstChild) {
    svg.insertBefore(styleEl, firstChild);
  } else {
    svg.appendChild(styleEl);
  }

  if (!opts.transparent && palette.background) {
    const bgRect = createSvgEl("rect", {
      x: vbX,
      y: vbY,
      width: vbW,
      height: vbH,
      fill: palette.background,
    });
    svg.insertBefore(bgRect, svg.querySelector("g.cs-viewport"));
  }

  const serialized = new XMLSerializer().serializeToString(svg);
  const svgString = `<?xml version="1.0" encoding="UTF-8"?>\n${serialized}\n`;
  return { svgString, width, height };
}

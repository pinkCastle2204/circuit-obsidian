import { useEffect, useRef } from "preact/hooks";
import { createSymbolCtx } from "../../render/symbol-draw";
import { SVG_NS } from "../../render/theme";
import type { SymbolDef, SymbolStyleOptions } from "../../symbols/registry";

interface SymbolThumbnailProps {
  def: SymbolDef;
  style: SymbolStyleOptions;
}

export function SymbolThumbnail({ def, style }: SymbolThumbnailProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    svg.replaceChildren();

    const g = document.createElementNS(SVG_NS, "g");
    const grid = 14;
    const ctx = createSymbolCtx(g, grid, { rot: 0, flip: false });
    def.draw(ctx, { style });
    svg.appendChild(g);

    const w = Math.max(2.6, def.size.w + 0.8) * grid;
    const h = Math.max(2.4, def.size.h + 0.8) * grid;
    svg.setAttribute("viewBox", `${-w / 2} ${-h / 2} ${w} ${h}`);
  }, [def, style.gateStandard, style.resistorStyle]);

  return <svg ref={svgRef} class="cs-thumb-svg" aria-hidden="true" />;
}

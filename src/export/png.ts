import type { CircuitDoc } from "../model/types";
import type { RenderStyleOptions } from "../render/theme";
import { buildStandaloneSvgString } from "./svg";

export interface PngExportOptions {
  style: RenderStyleOptions;
  scale: number;
  transparent?: boolean;
}

export async function renderCircuitPngBytes(
  doc: CircuitDoc,
  opts: PngExportOptions,
): Promise<ArrayBuffer> {
  const { svgString, width, height } = buildStandaloneSvgString(doc, {
    style: opts.style,
    transparent: opts.transparent,
  });

  const scale = Math.max(1, Math.min(6, opts.scale));
  const pixelW = Math.max(1, Math.round(width * scale));
  const pixelH = Math.max(1, Math.round(height * scale));

  const blob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("Failed to rasterize SVG to PNG"));
      image.src = url;
    });

    const canvas = document.createElement("canvas");
    canvas.width = pixelW;
    canvas.height = pixelH;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Could not acquire 2D canvas context");
    }

    if (!opts.transparent) {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, pixelW, pixelH);
    }

    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0, width, height);

    const pngBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((b) => {
        if (b) resolve(b);
        else reject(new Error("PNG encoding returned empty blob"));
      }, "image/png");
    });

    return await pngBlob.arrayBuffer();
  } finally {
    URL.revokeObjectURL(url);
  }
}

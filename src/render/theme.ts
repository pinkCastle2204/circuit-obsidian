export const SVG_NS = "http://www.w3.org/2000/svg";

export interface RenderStyleOptions {
  gateStandard: "ansi" | "iec";
  resistorStyle: "ieee" | "iec";
  wireCrossingStyle: "plain" | "hop";
  showUnconnectedPins: boolean;
}

export const DEFAULT_RENDER_STYLE: RenderStyleOptions = {
  gateStandard: "ansi",
  resistorStyle: "ieee",
  wireCrossingStyle: "plain",
  showUnconnectedPins: false,
};

export interface ExportColorPalette {
  background: string | null;
  foreground: string;
  muted: string;
  accent: string;
  junction: string;
}

export const LIGHT_EXPORT_PALETTE: ExportColorPalette = {
  background: "#ffffff",
  foreground: "#1e1e1e",
  muted: "#5c5c5c",
  accent: "#3b82f6",
  junction: "#1e1e1e",
};

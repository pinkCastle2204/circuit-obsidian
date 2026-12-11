import type { Part } from "../model/types";

export type SymbolCategory =
  "passive" | "semiconductor" | "source" | "gate" | "ic" | "misc";

export type PinDir = "l" | "r" | "u" | "d";

export interface SymbolPin {
  id: string;
  x: number;
  y: number;
  name?: string;
  dir: PinDir;
  inverted?: boolean;
}

export interface DrawOpts {
  strokeWidth?: number;
  fill?: "none" | "currentColor";
  dashed?: boolean;
}

export interface TextOpts {
  size?: number;
  align?: "left" | "center" | "right";
  baseline?: "middle" | "top" | "bottom";
  bold?: boolean;
  mono?: boolean;
}

export interface SymbolCtx {
  line(x1: number, y1: number, x2: number, y2: number, opts?: DrawOpts): void;
  rect(x: number, y: number, w: number, h: number, opts?: DrawOpts): void;
  circle(cx: number, cy: number, r: number, opts?: DrawOpts): void;
  polyline(
    points: ReadonlyArray<readonly [number, number]>,
    opts?: DrawOpts,
  ): void;
  polygon(
    points: ReadonlyArray<readonly [number, number]>,
    opts?: DrawOpts,
  ): void;
  path(d: string, opts?: DrawOpts): void;
  text(x: number, y: number, content: string, opts?: TextOpts): void;
}

export type GateStandard = "ansi" | "iec";
export type ResistorStyle = "ieee" | "iec";

export interface SymbolStyleOptions {
  gateStandard: GateStandard;
  resistorStyle: ResistorStyle;
}

export interface SymbolDrawContext {
  part?: Part;
  style: SymbolStyleOptions;
}

export interface SymbolPropSchema {
  key: string;
  label: string;
  kind: "number" | "string" | "boolean" | "select";
  min?: number;
  max?: number;
  options?: string[];
  defaultValue: string | number | boolean;
}

export interface SymbolDef {
  type: string;
  category: SymbolCategory;
  name: string;
  size: { w: number; h: number };
  pins: SymbolPin[];
  draw: (g: SymbolCtx, ctx?: SymbolDrawContext) => void;
  defaultRef: string;
  defaultValue?: string;
  netlist?: { spice?: string };
  resolvePins?: (part: Part) => SymbolPin[];
  resolveSize?: (part: Part) => { w: number; h: number };
  propSchema?: SymbolPropSchema[];
}

const registry = new Map<string, SymbolDef>();

export function registerSymbol(def: SymbolDef): void {
  registry.set(def.type, def);
}

export function getSymbol(type: string): SymbolDef | undefined {
  return registry.get(type);
}

export function getAllSymbols(): SymbolDef[] {
  return Array.from(registry.values());
}

export function getSymbolsByCategory(category: SymbolCategory): SymbolDef[] {
  return getAllSymbols().filter((s) => s.category === category);
}

export function getResolvedPins(def: SymbolDef, part?: Part): SymbolPin[] {
  if (part && def.resolvePins) {
    return def.resolvePins(part);
  }
  return def.pins;
}

export function getResolvedSize(
  def: SymbolDef,
  part?: Part,
): { w: number; h: number } {
  if (part && def.resolveSize) {
    return def.resolveSize(part);
  }
  return def.size;
}

export const DEFAULT_SYMBOL_STYLE: SymbolStyleOptions = {
  gateStandard: "ansi",
  resistorStyle: "ieee",
};

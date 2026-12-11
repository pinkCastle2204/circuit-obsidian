export const CURRENT_DOC_VERSION = 1;
export const DEFAULT_GRID_SIZE = 20;

export type Rotation = 0 | 90 | 180 | 270;

export interface Point {
  x: number;
  y: number;
}

export interface PinRef {
  part: string;
  pin: string;
}

export type WireEndpoint = PinRef | Point;

export interface Wire {
  id: string;
  from: WireEndpoint;
  to: WireEndpoint;
  via?: Point[];
}

export type PartPropValue = string | number | boolean;

export interface Part {
  id: string;
  type: string;
  x: number;
  y: number;
  rot: Rotation;
  flip?: boolean;
  ref?: string;
  value?: string;
  props?: Record<string, PartPropValue>;
}

export type TextAlign = "left" | "center" | "right";

export interface TextLabel {
  id: string;
  x: number;
  y: number;
  text: string;
  size?: number;
  align?: TextAlign;
  rot?: Rotation;
}

export interface ViewState {
  x: number;
  y: number;
  zoom: number;
}

export interface CircuitDoc {
  v: 1;
  grid: number;
  parts: Part[];
  wires: Wire[];
  labels?: TextLabel[];
  view?: ViewState;
}

export function isPinRef(ep: WireEndpoint): ep is PinRef {
  return (
    typeof ep === "object" &&
    ep !== null &&
    "part" in ep &&
    typeof ep.part === "string"
  );
}

export function createEmptyDoc(grid = DEFAULT_GRID_SIZE): CircuitDoc {
  return {
    v: CURRENT_DOC_VERSION,
    grid,
    parts: [],
    wires: [],
  };
}

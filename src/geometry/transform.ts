import type {
  Part,
  PinRef,
  Point,
  Rotation,
  WireEndpoint,
} from "../model/types";
import { isPinRef } from "../model/types";
import type { PinDir, SymbolDef, SymbolPin } from "../symbols/registry";
import { getResolvedPins } from "../symbols/registry";

export interface WorldPin {
  id: string;
  name?: string;
  x: number;
  y: number;
  dir: PinDir;
  inverted?: boolean;
}

const DIR_VECTORS: Record<PinDir, Point> = {
  l: { x: -1, y: 0 },
  r: { x: 1, y: 0 },
  u: { x: 0, y: -1 },
  d: { x: 0, y: 1 },
};

function vectorToDir(x: number, y: number): PinDir {
  if (x < 0) return "l";
  if (x > 0) return "r";
  if (y < 0) return "u";
  return "d";
}

function normZero(n: number): number {
  return n === 0 ? 0 : n;
}

export function rotateVector(pt: Point, rot: Rotation): Point {
  switch (rot) {
    case 0:
      return { x: normZero(pt.x), y: normZero(pt.y) };
    case 90:
      return { x: normZero(-pt.y), y: normZero(pt.x) };
    case 180:
      return { x: normZero(-pt.x), y: normZero(-pt.y) };
    case 270:
      return { x: normZero(pt.y), y: normZero(-pt.x) };
  }
}

export function localToWorld(
  local: Point,
  part: Pick<Part, "x" | "y" | "rot" | "flip">,
): Point {
  const fx = part.flip ? -local.x : local.x;
  const fy = local.y;
  const rotated = rotateVector({ x: fx, y: fy }, part.rot);
  return {
    x: normZero(part.x + rotated.x),
    y: normZero(part.y + rotated.y),
  };
}

export function worldToLocal(
  world: Point,
  part: Pick<Part, "x" | "y" | "rot" | "flip">,
): Point {
  const dx = world.x - part.x;
  const dy = world.y - part.y;
  const invRot = ((360 - part.rot) % 360) as Rotation;
  const unrotated = rotateVector({ x: dx, y: dy }, invRot);
  return {
    x: normZero(part.flip ? -unrotated.x : unrotated.x),
    y: normZero(unrotated.y),
  };
}

export function transformDir(
  dir: PinDir,
  rot: Rotation,
  flip?: boolean,
): PinDir {
  const v = DIR_VECTORS[dir];
  const fx = flip ? -v.x : v.x;
  const rotated = rotateVector({ x: fx, y: v.y }, rot);
  return vectorToDir(rotated.x, rotated.y);
}

export function snapValue(value: number, step = 1): number {
  if (step <= 0) return value;
  const snapped = Math.round(value / step) * step;
  return Object.is(snapped, -0) ? 0 : snapped;
}

export function snapPoint(pt: Point, snap = true): Point {
  if (!snap) return { x: pt.x, y: pt.y };
  return {
    x: snapValue(pt.x, 1),
    y: snapValue(pt.y, 1),
  };
}

export function getPartPinsWorld(part: Part, def: SymbolDef): WorldPin[] {
  const localPins: SymbolPin[] = getResolvedPins(def, part);
  return localPins.map((pin) => {
    const world = localToWorld({ x: pin.x, y: pin.y }, part);
    return {
      id: pin.id,
      ...(pin.name !== undefined ? { name: pin.name } : {}),
      x: world.x,
      y: world.y,
      dir: transformDir(pin.dir, part.rot, part.flip),
      ...(pin.inverted !== undefined ? { inverted: pin.inverted } : {}),
    };
  });
}

export function resolvePinWorld(
  ref: PinRef,
  partsById: ReadonlyMap<string, Part>,
  getDef: (type: string) => SymbolDef | undefined,
): WorldPin | undefined {
  const part = partsById.get(ref.part);
  if (!part) return undefined;
  const def = getDef(part.type);
  if (!def) return undefined;
  const pins = getPartPinsWorld(part, def);
  return pins.find((p) => p.id === ref.pin);
}

export function resolveEndpointWorld(
  ep: WireEndpoint,
  partsById: ReadonlyMap<string, Part>,
  getDef: (type: string) => SymbolDef | undefined,
): { point: Point; dir?: PinDir } | undefined {
  if (isPinRef(ep)) {
    const pin = resolvePinWorld(ep, partsById, getDef);
    if (!pin) return undefined;
    return { point: { x: pin.x, y: pin.y }, dir: pin.dir };
  }
  return { point: { x: ep.x, y: ep.y } };
}

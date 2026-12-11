import type { Part } from "../../model/types";
import { registerSymbol, type SymbolDef, type SymbolPin } from "../registry";

const INPUT_IDS = ["a", "b", "c", "d"] as const;

export function getGateInputCount(part?: Part): number {
  const raw = part?.props?.inputs;
  if (typeof raw === "number" && Number.isInteger(raw)) {
    return Math.max(2, Math.min(4, raw));
  }
  return 2;
}

export function getGateInputYs(count: number): number[] {
  switch (count) {
    case 3:
      return [-1, 0, 1];
    case 4:
      return [-2, -1, 1, 2];
    default:
      return [-1, 1];
  }
}

function makeGatePins(count: number): SymbolPin[] {
  const ys = getGateInputYs(count);
  const pins: SymbolPin[] = ys.map((y, idx) => ({
    id: INPUT_IDS[idx] ?? `in${idx + 1}`,
    name: String.fromCharCode(65 + idx),
    x: -2,
    y,
    dir: "l",
  }));
  pins.push({ id: "y", name: "Y", x: 2, y: 0, dir: "r" });
  return pins;
}

function getGateBodyHalfHeight(count: number): number {
  return count >= 4 ? 2.3 : 1.35;
}

function makeGateSize(part?: Part): { w: number; h: number } {
  const count = getGateInputCount(part);
  return { w: 4, h: count >= 4 ? 5 : 3 };
}

export const andGateSymbol: SymbolDef = {
  type: "and",
  category: "gate",
  name: "AND Gate",
  size: { w: 4, h: 3 },
  pins: makeGatePins(2),
  defaultRef: "U",
  netlist: { spice: "X{ref} {a} {b} {y} AND" },
  propSchema: [
    {
      key: "inputs",
      label: "Inputs",
      kind: "select",
      options: ["2", "3", "4"],
      defaultValue: 2,
    },
  ],
  resolvePins: (part) => makeGatePins(getGateInputCount(part)),
  resolveSize: makeGateSize,
  draw(g, ctx) {
    const count = getGateInputCount(ctx?.part);
    const ys = getGateInputYs(count);
    const hh = getGateBodyHalfHeight(count);

    for (const y of ys) {
      g.line(-2, y, -1.1, y);
    }

    if (ctx?.style.gateStandard === "iec") {
      g.rect(-1.1, -hh, 2.2, hh * 2);
      g.text(0, -hh + 0.65, "&", { size: 0.7, bold: true });
      g.line(1.1, 0, 2, 0);
      return;
    }

    g.path(
      `M -1.1 ${-hh} L 0 ${-hh} A 1.15 ${hh} 0 0 1 0 ${hh} L -1.1 ${hh} Z`,
    );
    g.line(1.15, 0, 2, 0);
  },
};

export const orGateSymbol: SymbolDef = {
  type: "or",
  category: "gate",
  name: "OR Gate",
  size: { w: 4, h: 3 },
  pins: makeGatePins(2),
  defaultRef: "U",
  netlist: { spice: "X{ref} {a} {b} {y} OR" },
  propSchema: [
    {
      key: "inputs",
      label: "Inputs",
      kind: "select",
      options: ["2", "3", "4"],
      defaultValue: 2,
    },
  ],
  resolvePins: (part) => makeGatePins(getGateInputCount(part)),
  resolveSize: makeGateSize,
  draw(g, ctx) {
    const count = getGateInputCount(ctx?.part);
    const ys = getGateInputYs(count);
    const hh = getGateBodyHalfHeight(count);

    if (ctx?.style.gateStandard === "iec") {
      for (const y of ys) {
        g.line(-2, y, -1.1, y);
      }
      g.rect(-1.1, -hh, 2.2, hh * 2);
      g.text(0, -hh + 0.65, "≥1", { size: 0.65, bold: true });
      g.line(1.1, 0, 2, 0);
      return;
    }

    for (const y of ys) {
      // Meet the concave back curve smoothly
      const t = (y / hh + 1) / 2;
      const curveX = -1.3 + 2 * t * (1 - t) * 0.7;
      g.line(-2, y, curveX + 0.04, y);
    }

    g.path(
      `M -1.3 ${-hh} Q -0.6 0 -1.3 ${hh} C -0.1 ${hh} 0.7 ${hh * 0.6} 1.2 0 C 0.7 ${-hh * 0.6} -0.1 ${-hh} -1.3 ${-hh} Z`,
    );
    g.line(1.2, 0, 2, 0);
  },
};

export const notGateSymbol: SymbolDef = {
  type: "not",
  category: "gate",
  name: "NOT Gate (Inverter)",
  size: { w: 4, h: 2 },
  pins: [
    { id: "a", name: "A", x: -2, y: 0, dir: "l" },
    { id: "y", name: "Y", x: 2, y: 0, dir: "r", inverted: true },
  ],
  defaultRef: "U",
  netlist: { spice: "X{ref} {a} {y} NOT" },
  draw(g, ctx) {
    if (ctx?.style.gateStandard === "iec") {
      g.line(-2, 0, -1, 0);
      g.rect(-1, -0.85, 1.8, 1.7);
      g.text(-0.1, -0.25, "1", { size: 0.65, bold: true });
      g.circle(1.02, 0, 0.22);
      g.line(1.24, 0, 2, 0);
      return;
    }
    g.line(-2, 0, -1, 0);
    g.polygon([
      [-1, -0.75],
      [0.72, 0],
      [-1, 0.75],
    ]);
    g.circle(0.96, 0, 0.24);
    g.line(1.2, 0, 2, 0);
  },
};

export function registerGateSymbols(): void {
  registerSymbol(andGateSymbol);
  registerSymbol(orGateSymbol);
  registerSymbol(notGateSymbol);
}

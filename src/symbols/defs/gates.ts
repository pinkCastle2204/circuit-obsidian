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

function makeGatePins(count: number, invertedOut = false): SymbolPin[] {
  const ys = getGateInputYs(count);
  const pins: SymbolPin[] = ys.map((y, idx) => ({
    id: INPUT_IDS[idx] ?? `in${idx + 1}`,
    name: String.fromCharCode(65 + idx),
    x: -2,
    y,
    dir: "l",
  }));
  pins.push({
    id: "y",
    name: "Y",
    x: 2,
    y: 0,
    dir: "r",
    ...(invertedOut ? { inverted: true } : {}),
  });
  return pins;
}

function getGateBodyHalfHeight(count: number): number {
  return count >= 4 ? 2.3 : 1.35;
}

function makeGateSize(part?: Part): { w: number; h: number } {
  const count = getGateInputCount(part);
  return { w: 4, h: count >= 4 ? 5 : 3 };
}

const INPUT_PROP_SCHEMA = [
  {
    key: "inputs",
    label: "Inputs",
    kind: "select" as const,
    options: ["2", "3", "4"],
    defaultValue: 2,
  },
];

export const andGateSymbol: SymbolDef = {
  type: "and",
  category: "gate",
  name: "AND Gate",
  size: { w: 4, h: 3 },
  pins: makeGatePins(2),
  defaultRef: "U",
  netlist: { spice: "X{ref} {a} {b} {y} AND" },
  propSchema: INPUT_PROP_SCHEMA,
  resolvePins: (part) => makeGatePins(getGateInputCount(part)),
  resolveSize: makeGateSize,
  draw(g, ctx) {
    const count = getGateInputCount(ctx?.part);
    const ys = getGateInputYs(count);
    const hh = getGateBodyHalfHeight(count);

    for (const y of ys) g.line(-2, y, -1.1, y);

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

export const nandGateSymbol: SymbolDef = {
  type: "nand",
  category: "gate",
  name: "NAND Gate",
  size: { w: 4, h: 3 },
  pins: makeGatePins(2, true),
  defaultRef: "U",
  netlist: { spice: "X{ref} {a} {b} {y} NAND" },
  propSchema: INPUT_PROP_SCHEMA,
  resolvePins: (part) => makeGatePins(getGateInputCount(part), true),
  resolveSize: makeGateSize,
  draw(g, ctx) {
    const count = getGateInputCount(ctx?.part);
    const ys = getGateInputYs(count);
    const hh = getGateBodyHalfHeight(count);

    for (const y of ys) g.line(-2, y, -1.15, y);

    if (ctx?.style.gateStandard === "iec") {
      g.rect(-1.15, -hh, 2.0, hh * 2);
      g.text(-0.15, -hh + 0.65, "&", { size: 0.7, bold: true });
      g.circle(1.09, 0, 0.24);
      g.line(1.33, 0, 2, 0);
      return;
    }

    g.path(
      `M -1.15 ${-hh} L -0.15 ${-hh} A 1.05 ${hh} 0 0 1 -0.15 ${hh} L -1.15 ${hh} Z`,
    );
    g.circle(1.14, 0, 0.24);
    g.line(1.38, 0, 2, 0);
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
  propSchema: INPUT_PROP_SCHEMA,
  resolvePins: (part) => makeGatePins(getGateInputCount(part)),
  resolveSize: makeGateSize,
  draw(g, ctx) {
    const count = getGateInputCount(ctx?.part);
    const ys = getGateInputYs(count);
    const hh = getGateBodyHalfHeight(count);

    if (ctx?.style.gateStandard === "iec") {
      for (const y of ys) g.line(-2, y, -1.1, y);
      g.rect(-1.1, -hh, 2.2, hh * 2);
      g.text(0, -hh + 0.65, "≥1", { size: 0.65, bold: true });
      g.line(1.1, 0, 2, 0);
      return;
    }

    for (const y of ys) {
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

export const norGateSymbol: SymbolDef = {
  type: "nor",
  category: "gate",
  name: "NOR Gate",
  size: { w: 4, h: 3 },
  pins: makeGatePins(2, true),
  defaultRef: "U",
  netlist: { spice: "X{ref} {a} {b} {y} NOR" },
  propSchema: INPUT_PROP_SCHEMA,
  resolvePins: (part) => makeGatePins(getGateInputCount(part), true),
  resolveSize: makeGateSize,
  draw(g, ctx) {
    const count = getGateInputCount(ctx?.part);
    const ys = getGateInputYs(count);
    const hh = getGateBodyHalfHeight(count);

    if (ctx?.style.gateStandard === "iec") {
      for (const y of ys) g.line(-2, y, -1.15, y);
      g.rect(-1.15, -hh, 2.0, hh * 2);
      g.text(-0.15, -hh + 0.65, "≥1", { size: 0.65, bold: true });
      g.circle(1.09, 0, 0.24);
      g.line(1.33, 0, 2, 0);
      return;
    }

    for (const y of ys) {
      const t = (y / hh + 1) / 2;
      const curveX = -1.3 + 2 * t * (1 - t) * 0.7;
      g.line(-2, y, curveX + 0.04, y);
    }

    g.path(
      `M -1.3 ${-hh} Q -0.6 0 -1.3 ${hh} C -0.25 ${hh} 0.5 ${hh * 0.6} 0.95 0 C 0.5 ${-hh * 0.6} -0.25 ${-hh} -1.3 ${-hh} Z`,
    );
    g.circle(1.19, 0, 0.24);
    g.line(1.43, 0, 2, 0);
  },
};

export const xorGateSymbol: SymbolDef = {
  type: "xor",
  category: "gate",
  name: "XOR Gate",
  size: { w: 4, h: 3 },
  pins: makeGatePins(2),
  defaultRef: "U",
  netlist: { spice: "X{ref} {a} {b} {y} XOR" },
  propSchema: INPUT_PROP_SCHEMA,
  resolvePins: (part) => makeGatePins(getGateInputCount(part)),
  resolveSize: makeGateSize,
  draw(g, ctx) {
    const count = getGateInputCount(ctx?.part);
    const ys = getGateInputYs(count);
    const hh = getGateBodyHalfHeight(count);

    if (ctx?.style.gateStandard === "iec") {
      for (const y of ys) g.line(-2, y, -1.1, y);
      g.rect(-1.1, -hh, 2.2, hh * 2);
      g.text(0, -hh + 0.65, "=1", { size: 0.65, bold: true });
      g.line(1.1, 0, 2, 0);
      return;
    }

    for (const y of ys) {
      const t = (y / hh + 1) / 2;
      const curveX = -1.45 + 2 * t * (1 - t) * 0.7;
      g.line(-2, y, curveX + 0.02, y);
    }

    g.path(`M -1.45 ${-hh} Q -0.75 0 -1.45 ${hh}`);
    g.path(
      `M -1.05 ${-hh} Q -0.35 0 -1.05 ${hh} C 0.05 ${hh} 0.75 ${hh * 0.6} 1.25 0 C 0.75 ${-hh * 0.6} 0.05 ${-hh} -1.05 ${-hh} Z`,
    );
    g.line(1.25, 0, 2, 0);
  },
};

export const xnorGateSymbol: SymbolDef = {
  type: "xnor",
  category: "gate",
  name: "XNOR Gate",
  size: { w: 4, h: 3 },
  pins: makeGatePins(2, true),
  defaultRef: "U",
  netlist: { spice: "X{ref} {a} {b} {y} XNOR" },
  propSchema: INPUT_PROP_SCHEMA,
  resolvePins: (part) => makeGatePins(getGateInputCount(part), true),
  resolveSize: makeGateSize,
  draw(g, ctx) {
    const count = getGateInputCount(ctx?.part);
    const ys = getGateInputYs(count);
    const hh = getGateBodyHalfHeight(count);

    if (ctx?.style.gateStandard === "iec") {
      for (const y of ys) g.line(-2, y, -1.15, y);
      g.rect(-1.15, -hh, 2.0, hh * 2);
      g.text(-0.15, -hh + 0.65, "=1", { size: 0.65, bold: true });
      g.circle(1.09, 0, 0.24);
      g.line(1.33, 0, 2, 0);
      return;
    }

    for (const y of ys) {
      const t = (y / hh + 1) / 2;
      const curveX = -1.45 + 2 * t * (1 - t) * 0.7;
      g.line(-2, y, curveX + 0.02, y);
    }

    g.path(`M -1.45 ${-hh} Q -0.75 0 -1.45 ${hh}`);
    g.path(
      `M -1.05 ${-hh} Q -0.35 0 -1.05 ${hh} C -0.05 ${hh} 0.55 ${hh * 0.6} 0.96 0 C 0.55 ${-hh * 0.6} -0.05 ${-hh} -1.05 ${-hh} Z`,
    );
    g.circle(1.2, 0, 0.24);
    g.line(1.44, 0, 2, 0);
  },
};

export const bufferGateSymbol: SymbolDef = {
  type: "buffer",
  category: "gate",
  name: "Buffer",
  size: { w: 4, h: 2 },
  pins: [
    { id: "a", name: "A", x: -2, y: 0, dir: "l" },
    { id: "y", name: "Y", x: 2, y: 0, dir: "r" },
  ],
  defaultRef: "U",
  netlist: { spice: "X{ref} {a} {y} BUF" },
  draw(g, ctx) {
    if (ctx?.style.gateStandard === "iec") {
      g.line(-2, 0, -0.9, 0);
      g.rect(-0.9, -0.85, 1.8, 1.7);
      g.text(0, -0.25, "1", { size: 0.65, bold: true });
      g.line(0.9, 0, 2, 0);
      return;
    }
    g.line(-2, 0, -1, 0);
    g.polygon([
      [-1, -0.75],
      [0.95, 0],
      [-1, 0.75],
    ]);
    g.line(0.95, 0, 2, 0);
  },
};

export const notGateSymbol: SymbolDef = {
  type: "not",
  category: "gate",
  name: "NOT Gate",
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

export const muxSymbol: SymbolDef = {
  type: "mux",
  category: "gate",
  name: "MUX (2:1)",
  size: { w: 4, h: 4 },
  pins: [
    { id: "d0", name: "0", x: -2, y: -1, dir: "l" },
    { id: "d1", name: "1", x: -2, y: 1, dir: "l" },
    { id: "sel", name: "SEL", x: 0, y: 2, dir: "d" },
    { id: "y", name: "Y", x: 2, y: 0, dir: "r" },
  ],
  defaultRef: "U",
  netlist: { spice: "X{ref} {d0} {d1} {sel} {y} MUX2" },
  draw(g) {
    g.line(-2, -1, -1, -1);
    g.line(-2, 1, -1, 1);
    g.polygon([
      [-1, -1.7],
      [1, -0.9],
      [1, 0.9],
      [-1, 1.7],
    ]);
    g.line(0, 1.3, 0, 2);
    g.line(1, 0, 2, 0);
    g.text(-0.55, -1, "0", { size: 0.45 });
    g.text(-0.55, 1, "1", { size: 0.45 });
    g.text(0.15, 0, "MUX", { size: 0.42, bold: true });
  },
};

export const dffSymbol: SymbolDef = {
  type: "dff",
  category: "gate",
  name: "D Flip-Flop",
  size: { w: 4, h: 4 },
  pins: [
    { id: "d", name: "D", x: -2, y: -1, dir: "l" },
    { id: "clk", name: "CLK", x: -2, y: 1, dir: "l" },
    { id: "q", name: "Q", x: 2, y: -1, dir: "r" },
    { id: "qn", name: "Q̅", x: 2, y: 1, dir: "r", inverted: true },
  ],
  defaultRef: "U",
  netlist: { spice: "X{ref} {d} {clk} {q} {qn} DFF" },
  draw(g) {
    g.rect(-1.2, -1.7, 2.4, 3.4);
    g.line(-2, -1, -1.2, -1);
    g.line(-2, 1, -1.2, 1);
    g.polyline([
      [-1.2, 0.72],
      [-0.78, 1],
      [-1.2, 1.28],
    ]);
    g.line(1.2, -1, 2, -1);
    g.circle(1.42, 1, 0.22);
    g.line(1.64, 1, 2, 1);
    g.text(-0.75, -1, "D", { size: 0.5, bold: true });
    g.text(0.75, -1, "Q", { size: 0.5, bold: true });
    g.text(0.68, 1, "Q̅", { size: 0.5, bold: true });
  },
};

export const jkffSymbol: SymbolDef = {
  type: "jkff",
  category: "gate",
  name: "JK Flip-Flop",
  size: { w: 4, h: 5 },
  pins: [
    { id: "j", name: "J", x: -2, y: -2, dir: "l" },
    { id: "clk", name: "CLK", x: -2, y: 0, dir: "l" },
    { id: "k", name: "K", x: -2, y: 2, dir: "l" },
    { id: "q", name: "Q", x: 2, y: -1, dir: "r" },
    { id: "qn", name: "Q̅", x: 2, y: 1, dir: "r", inverted: true },
  ],
  defaultRef: "U",
  netlist: { spice: "X{ref} {j} {clk} {k} {q} {qn} JKFF" },
  draw(g) {
    g.rect(-1.2, -2.5, 2.4, 5.0);
    g.line(-2, -2, -1.2, -2);
    g.line(-2, 0, -1.2, 0);
    g.line(-2, 2, -1.2, 2);
    g.polyline([
      [-1.2, -0.28],
      [-0.78, 0],
      [-1.2, 0.28],
    ]);
    g.line(1.2, -1, 2, -1);
    g.circle(1.42, 1, 0.22);
    g.line(1.64, 1, 2, 1);
    g.text(-0.75, -2, "J", { size: 0.5, bold: true });
    g.text(-0.75, 2, "K", { size: 0.5, bold: true });
    g.text(0.75, -1, "Q", { size: 0.5, bold: true });
    g.text(0.68, 1, "Q̅", { size: 0.5, bold: true });
  },
};

export function registerGateSymbols(): void {
  registerSymbol(andGateSymbol);
  registerSymbol(orGateSymbol);
  registerSymbol(notGateSymbol);
  registerSymbol(nandGateSymbol);
  registerSymbol(norGateSymbol);
  registerSymbol(xorGateSymbol);
  registerSymbol(xnorGateSymbol);
  registerSymbol(bufferGateSymbol);
  registerSymbol(muxSymbol);
  registerSymbol(dffSymbol);
  registerSymbol(jkffSymbol);
}

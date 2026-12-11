import { registerSymbol, type SymbolCtx, type SymbolDef } from "../registry";

function drawDiodeBody(g: SymbolCtx): void {
  g.line(-1, 0, -0.35, 0);
  g.polygon([
    [-0.35, -0.42],
    [0.35, 0],
    [-0.35, 0.42],
  ]);
  g.line(0.35, -0.45, 0.35, 0.45);
  g.line(0.35, 0, 1, 0);
}

function drawArrow(
  g: SymbolCtx,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): void {
  g.line(x1, y1, x2, y2, { strokeWidth: 1.5 });
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const head = 0.22;
  const wing = 0.12;
  const bx = x2 - ux * head;
  const by = y2 - uy * head;
  g.polygon(
    [
      [x2, y2],
      [bx - uy * wing, by + ux * wing],
      [bx + uy * wing, by - ux * wing],
    ],
    { fill: "currentColor", strokeWidth: 1 },
  );
}

export const diodeSymbol: SymbolDef = {
  type: "diode",
  category: "semiconductor",
  name: "Diode",
  size: { w: 2, h: 2 },
  pins: [
    { id: "1", name: "A", x: -1, y: 0, dir: "l" },
    { id: "2", name: "K", x: 1, y: 0, dir: "r" },
  ],
  defaultRef: "D",
  defaultValue: "1N4148",
  netlist: { spice: "D{ref} {1} {2} {value}" },
  draw(g) {
    drawDiodeBody(g);
  },
};

export const zenerSymbol: SymbolDef = {
  type: "zener",
  category: "semiconductor",
  name: "Zener Diode",
  size: { w: 2, h: 2 },
  pins: [
    { id: "1", name: "A", x: -1, y: 0, dir: "l" },
    { id: "2", name: "K", x: 1, y: 0, dir: "r" },
  ],
  defaultRef: "D",
  defaultValue: "1N4733",
  netlist: { spice: "D{ref} {1} {2} {value}" },
  draw(g) {
    g.line(-1, 0, -0.35, 0);
    g.polygon([
      [-0.35, -0.42],
      [0.35, 0],
      [-0.35, 0.42],
    ]);
    g.polyline([
      [0.18, -0.52],
      [0.35, -0.42],
      [0.35, 0.42],
      [0.52, 0.52],
    ]);
    g.line(0.35, 0, 1, 0);
  },
};

export const schottkySymbol: SymbolDef = {
  type: "schottky",
  category: "semiconductor",
  name: "Schottky Diode",
  size: { w: 2, h: 2 },
  pins: [
    { id: "1", name: "A", x: -1, y: 0, dir: "l" },
    { id: "2", name: "K", x: 1, y: 0, dir: "r" },
  ],
  defaultRef: "D",
  defaultValue: "1N5819",
  netlist: { spice: "D{ref} {1} {2} {value}" },
  draw(g) {
    g.line(-1, 0, -0.35, 0);
    g.polygon([
      [-0.35, -0.42],
      [0.35, 0],
      [-0.35, 0.42],
    ]);
    g.polyline([
      [0.55, -0.34],
      [0.55, -0.48],
      [0.35, -0.48],
      [0.35, 0.48],
      [0.15, 0.48],
      [0.15, 0.34],
    ]);
    g.line(0.35, 0, 1, 0);
  },
};

export const ledSymbol: SymbolDef = {
  type: "led",
  category: "semiconductor",
  name: "LED",
  size: { w: 2, h: 2 },
  pins: [
    { id: "1", name: "A", x: -1, y: 0, dir: "l" },
    { id: "2", name: "K", x: 1, y: 0, dir: "r" },
  ],
  defaultRef: "D",
  defaultValue: "LED",
  netlist: { spice: "D{ref} {1} {2} {value}" },
  draw(g) {
    drawDiodeBody(g);
    drawArrow(g, 0.02, -0.52, 0.44, -0.94);
    drawArrow(g, 0.34, -0.42, 0.76, -0.84);
  },
};

export const photodiodeSymbol: SymbolDef = {
  type: "photodiode",
  category: "semiconductor",
  name: "Photodiode",
  size: { w: 2, h: 2 },
  pins: [
    { id: "1", name: "A", x: -1, y: 0, dir: "l" },
    { id: "2", name: "K", x: 1, y: 0, dir: "r" },
  ],
  defaultRef: "D",
  defaultValue: "PD",
  netlist: { spice: "D{ref} {1} {2} {value}" },
  draw(g) {
    drawDiodeBody(g);
    drawArrow(g, 0.44, -0.96, 0.02, -0.54);
    drawArrow(g, 0.76, -0.86, 0.34, -0.44);
  },
};

export const npnSymbol: SymbolDef = {
  type: "npn",
  category: "semiconductor",
  name: "NPN BJT",
  size: { w: 3, h: 4 },
  pins: [
    { id: "b", name: "B", x: -2, y: 0, dir: "l" },
    { id: "c", name: "C", x: 1, y: -2, dir: "u" },
    { id: "e", name: "E", x: 1, y: 2, dir: "d" },
  ],
  defaultRef: "Q",
  defaultValue: "2N2222",
  netlist: { spice: "Q{ref} {c} {b} {e} {value}" },
  draw(g) {
    g.circle(0, 0, 1.12);
    g.line(-2, 0, -0.35, 0);
    g.line(-0.35, -0.65, -0.35, 0.65, { strokeWidth: 2.6 });
    g.line(-0.35, -0.3, 1, -1.25);
    g.line(1, -1.25, 1, -2);
    g.line(-0.35, 0.3, 1, 1.25);
    g.line(1, 1.25, 1, 2);
    drawArrow(g, 0.25, 0.72, 0.85, 1.14);
  },
};

export const pnpSymbol: SymbolDef = {
  type: "pnp",
  category: "semiconductor",
  name: "PNP BJT",
  size: { w: 3, h: 4 },
  pins: [
    { id: "b", name: "B", x: -2, y: 0, dir: "l" },
    { id: "e", name: "E", x: 1, y: -2, dir: "u" },
    { id: "c", name: "C", x: 1, y: 2, dir: "d" },
  ],
  defaultRef: "Q",
  defaultValue: "2N3906",
  netlist: { spice: "Q{ref} {c} {b} {e} {value}" },
  draw(g) {
    g.circle(0, 0, 1.12);
    g.line(-2, 0, -0.35, 0);
    g.line(-0.35, -0.65, -0.35, 0.65, { strokeWidth: 2.6 });
    g.line(-0.35, -0.3, 1, -1.25);
    g.line(1, -1.25, 1, -2);
    g.line(-0.35, 0.3, 1, 1.25);
    g.line(1, 1.25, 1, 2);
    drawArrow(g, 0.85, -1.14, 0.18, -0.66);
  },
};

export const nmosSymbol: SymbolDef = {
  type: "nmos",
  category: "semiconductor",
  name: "N-MOSFET",
  size: { w: 3, h: 4 },
  pins: [
    { id: "g", name: "G", x: -2, y: 0, dir: "l" },
    { id: "d", name: "D", x: 1, y: -2, dir: "u" },
    { id: "s", name: "S", x: 1, y: 2, dir: "d" },
  ],
  defaultRef: "M",
  defaultValue: "NMOS",
  netlist: { spice: "M{ref} {d} {g} {s} {s} {value}" },
  draw(g) {
    g.circle(0, 0, 1.15);
    g.line(-2, 0, -0.45, 0);
    g.line(-0.45, -0.6, -0.45, 0.6);
    // Dashed channel segments
    g.line(-0.1, -0.72, -0.1, -0.32, { strokeWidth: 2.2 });
    g.line(-0.1, -0.18, -0.1, 0.18, { strokeWidth: 2.2 });
    g.line(-0.1, 0.32, -0.1, 0.72, { strokeWidth: 2.2 });
    // Drain & source leads + substrate arrow
    g.polyline([
      [-0.1, -0.52],
      [1, -0.52],
      [1, -2],
    ]);
    g.polyline([
      [-0.1, 0.52],
      [1, 0.52],
      [1, 2],
    ]);
    g.line(1, 0, 1, 0.52);
    drawArrow(g, 1.0, 0, -0.02, 0);
  },
};

export const pmosSymbol: SymbolDef = {
  type: "pmos",
  category: "semiconductor",
  name: "P-MOSFET",
  size: { w: 3, h: 4 },
  pins: [
    { id: "g", name: "G", x: -2, y: 0, dir: "l" },
    { id: "s", name: "S", x: 1, y: -2, dir: "u" },
    { id: "d", name: "D", x: 1, y: 2, dir: "d" },
  ],
  defaultRef: "M",
  defaultValue: "PMOS",
  netlist: { spice: "M{ref} {d} {g} {s} {s} {value}" },
  draw(g) {
    g.circle(0, 0, 1.15);
    g.line(-2, 0, -0.65, 0);
    g.circle(-0.55, 0, 0.14);
    g.line(-0.35, -0.6, -0.35, 0.6);
    g.line(-0.05, -0.72, -0.05, -0.32, { strokeWidth: 2.2 });
    g.line(-0.05, -0.18, -0.05, 0.18, { strokeWidth: 2.2 });
    g.line(-0.05, 0.32, -0.05, 0.72, { strokeWidth: 2.2 });
    g.polyline([
      [-0.05, -0.52],
      [1, -0.52],
      [1, -2],
    ]);
    g.polyline([
      [-0.05, 0.52],
      [1, 0.52],
      [1, 2],
    ]);
    g.line(1, 0, 1, -0.52);
    drawArrow(g, -0.02, 0, 0.95, 0);
  },
};

export const opampSymbol: SymbolDef = {
  type: "opamp",
  category: "semiconductor",
  name: "Op-Amp",
  size: { w: 4, h: 4 },
  pins: [
    { id: "inp", name: "+", x: -2, y: -1, dir: "l" },
    { id: "inn", name: "-", x: -2, y: 1, dir: "l" },
    { id: "out", name: "OUT", x: 2, y: 0, dir: "r" },
  ],
  defaultRef: "U",
  defaultValue: "LM358",
  netlist: { spice: "X{ref} {inp} {inn} {out} {value}" },
  draw(g) {
    g.line(-2, -1, -1.2, -1);
    g.line(-2, 1, -1.2, 1);
    g.polygon([
      [-1.2, -1.7],
      [1.3, 0],
      [-1.2, 1.7],
    ]);
    g.line(1.3, 0, 2, 0);
    g.text(-0.75, -1, "+", { size: 0.6, bold: true });
    g.text(-0.75, 1, "−", { size: 0.6, bold: true });
  },
};

export function registerSemiconductorSymbols(): void {
  registerSymbol(diodeSymbol);
  registerSymbol(zenerSymbol);
  registerSymbol(schottkySymbol);
  registerSymbol(ledSymbol);
  registerSymbol(photodiodeSymbol);
  registerSymbol(npnSymbol);
  registerSymbol(pnpSymbol);
  registerSymbol(nmosSymbol);
  registerSymbol(pmosSymbol);
  registerSymbol(opampSymbol);
}

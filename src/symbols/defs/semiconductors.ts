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

export function registerSemiconductorSymbols(): void {
  registerSymbol(diodeSymbol);
  registerSymbol(ledSymbol);
}

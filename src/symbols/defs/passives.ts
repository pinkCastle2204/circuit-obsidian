import { registerSymbol, type SymbolDef } from "../registry";

export const resistorSymbol: SymbolDef = {
  type: "resistor",
  category: "passive",
  name: "Resistor",
  size: { w: 4, h: 2 },
  pins: [
    { id: "1", x: -2, y: 0, dir: "l" },
    { id: "2", x: 2, y: 0, dir: "r" },
  ],
  defaultRef: "R",
  defaultValue: "10k",
  netlist: { spice: "R{ref} {1} {2} {value}" },
  draw(g, ctx) {
    if (ctx?.style.resistorStyle === "iec") {
      g.line(-2, 0, -1, 0);
      g.rect(-1, -0.35, 2, 0.7);
      g.line(1, 0, 2, 0);
      return;
    }
    g.polyline([
      [-2, 0],
      [-1.2, 0],
      [-1.0, -0.38],
      [-0.6, 0.38],
      [-0.2, -0.38],
      [0.2, 0.38],
      [0.6, -0.38],
      [1.0, 0.38],
      [1.2, 0],
      [2, 0],
    ]);
  },
};

export const capacitorSymbol: SymbolDef = {
  type: "capacitor",
  category: "passive",
  name: "Capacitor",
  size: { w: 2, h: 2 },
  pins: [
    { id: "1", x: -1, y: 0, dir: "l" },
    { id: "2", x: 1, y: 0, dir: "r" },
  ],
  defaultRef: "C",
  defaultValue: "100nF",
  netlist: { spice: "C{ref} {1} {2} {value}" },
  draw(g) {
    g.line(-1, 0, -0.18, 0);
    g.line(-0.18, -0.55, -0.18, 0.55);
    g.line(0.18, -0.55, 0.18, 0.55);
    g.line(0.18, 0, 1, 0);
  },
};

export const inductorSymbol: SymbolDef = {
  type: "inductor",
  category: "passive",
  name: "Inductor",
  size: { w: 4, h: 2 },
  pins: [
    { id: "1", x: -2, y: 0, dir: "l" },
    { id: "2", x: 2, y: 0, dir: "r" },
  ],
  defaultRef: "L",
  defaultValue: "10uH",
  netlist: { spice: "L{ref} {1} {2} {value}" },
  draw(g) {
    g.line(-2, 0, -1.2, 0);
    g.path(
      "M -1.2 0 A 0.3 0.38 0 0 1 -0.6 0 A 0.3 0.38 0 0 1 0 0 A 0.3 0.38 0 0 1 0.6 0 A 0.3 0.38 0 0 1 1.2 0",
    );
    g.line(1.2, 0, 2, 0);
  },
};

export function registerPassiveSymbols(): void {
  registerSymbol(resistorSymbol);
  registerSymbol(capacitorSymbol);
  registerSymbol(inductorSymbol);
}

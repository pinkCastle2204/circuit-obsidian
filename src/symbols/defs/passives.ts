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

export const polarizedCapacitorSymbol: SymbolDef = {
  type: "cap_pol",
  category: "passive",
  name: "Polarized Cap",
  size: { w: 2, h: 2 },
  pins: [
    { id: "1", name: "+", x: -1, y: 0, dir: "l" },
    { id: "2", name: "-", x: 1, y: 0, dir: "r" },
  ],
  defaultRef: "C",
  defaultValue: "10uF",
  netlist: { spice: "C{ref} {1} {2} {value}" },
  draw(g) {
    g.line(-1, 0, -0.18, 0);
    g.line(-0.18, -0.55, -0.18, 0.55);
    g.path("M 0.25 -0.55 Q -0.02 0 0.25 0.55");
    g.line(0.12, 0, 1, 0);
    g.text(-0.55, -0.55, "+", { size: 0.45 });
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

export const potentiometerSymbol: SymbolDef = {
  type: "potentiometer",
  category: "passive",
  name: "Potentiometer",
  size: { w: 4, h: 3 },
  pins: [
    { id: "1", x: -2, y: 0, dir: "l" },
    { id: "2", x: 2, y: 0, dir: "r" },
    { id: "3", name: "W", x: 0, y: -1, dir: "u" },
  ],
  defaultRef: "RV",
  defaultValue: "10k",
  netlist: { spice: "* Potentiometer {ref} ({1}, {3}, {2}) {value}" },
  draw(g, ctx) {
    if (ctx?.style.resistorStyle === "iec") {
      g.line(-2, 0, -1, 0);
      g.rect(-1, -0.35, 2, 0.7);
      g.line(1, 0, 2, 0);
      g.line(0, -1, 0, -0.45);
      g.polygon(
        [
          [0, -0.36],
          [-0.18, -0.64],
          [0.18, -0.64],
        ],
        { fill: "currentColor", strokeWidth: 1 },
      );
      return;
    }
    g.polyline([
      [-2, 0],
      [-1.2, 0],
      [-1.0, -0.36],
      [-0.6, 0.36],
      [-0.2, -0.36],
      [0.2, 0.36],
      [0.6, -0.36],
      [1.0, 0.36],
      [1.2, 0],
      [2, 0],
    ]);
    g.line(0, -1, 0, -0.45);
    g.polygon(
      [
        [0, -0.35],
        [-0.18, -0.63],
        [0.18, -0.63],
      ],
      { fill: "currentColor", strokeWidth: 1 },
    );
  },
};

export const fuseSymbol: SymbolDef = {
  type: "fuse",
  category: "passive",
  name: "Fuse",
  size: { w: 4, h: 2 },
  pins: [
    { id: "1", x: -2, y: 0, dir: "l" },
    { id: "2", x: 2, y: 0, dir: "r" },
  ],
  defaultRef: "F",
  defaultValue: "1A",
  netlist: { spice: "R{ref} {1} {2} 0.01" },
  draw(g) {
    g.line(-2, 0, -1.0, 0);
    g.rect(-1.0, -0.35, 2.0, 0.7);
    g.line(-1.0, 0, 1.0, 0, { strokeWidth: 1.5 });
    g.line(1.0, 0, 2, 0);
  },
};

export const switchSymbol: SymbolDef = {
  type: "switch",
  category: "passive",
  name: "Switch (SPST)",
  size: { w: 2, h: 2 },
  pins: [
    { id: "1", x: -1, y: 0, dir: "l" },
    { id: "2", x: 1, y: 0, dir: "r" },
  ],
  defaultRef: "SW",
  netlist: { spice: "* Switch {ref} {1} {2}" },
  draw(g) {
    g.line(-1, 0, -0.5, 0);
    g.circle(-0.42, 0, 0.12);
    g.line(-0.34, -0.06, 0.45, -0.5);
    g.circle(0.42, 0, 0.12);
    g.line(0.5, 0, 1, 0);
  },
};

export const pushButtonSymbol: SymbolDef = {
  type: "pushbutton",
  category: "passive",
  name: "Push Button",
  size: { w: 2, h: 2 },
  pins: [
    { id: "1", x: -1, y: 0, dir: "l" },
    { id: "2", x: 1, y: 0, dir: "r" },
  ],
  defaultRef: "SW",
  netlist: { spice: "* PushButton {ref} {1} {2}" },
  draw(g) {
    g.line(-1, 0, -0.5, 0);
    g.circle(-0.42, 0, 0.12);
    g.circle(0.42, 0, 0.12);
    g.line(0.5, 0, 1, 0);
    g.line(-0.5, -0.42, 0.5, -0.42);
    g.line(0, -0.42, 0, -0.78);
    g.line(-0.25, -0.78, 0.25, -0.78);
  },
};

export function registerPassiveSymbols(): void {
  registerSymbol(resistorSymbol);
  registerSymbol(capacitorSymbol);
  registerSymbol(polarizedCapacitorSymbol);
  registerSymbol(inductorSymbol);
  registerSymbol(potentiometerSymbol);
  registerSymbol(fuseSymbol);
  registerSymbol(switchSymbol);
  registerSymbol(pushButtonSymbol);
}

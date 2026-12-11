import { registerSymbol, type SymbolDef } from "../registry";

export const transformerSymbol: SymbolDef = {
  type: "transformer",
  category: "misc",
  name: "Transformer",
  size: { w: 4, h: 4 },
  pins: [
    { id: "p1", x: -2, y: -1, dir: "l" },
    { id: "p2", x: -2, y: 1, dir: "l" },
    { id: "s1", x: 2, y: -1, dir: "r" },
    { id: "s2", x: 2, y: 1, dir: "r" },
  ],
  defaultRef: "T",
  netlist: { spice: "* Transformer {ref} {p1} {p2} {s1} {s2}" },
  draw(g) {
    // Primary winding (left)
    g.line(-2, -1, -0.7, -1);
    g.path(
      "M -0.7 -1 A 0.34 0.33 0 0 1 -0.7 -0.34 A 0.34 0.33 0 0 1 -0.7 0.33 A 0.34 0.33 0 0 1 -0.7 1",
    );
    g.line(-0.7, 1, -2, 1);

    // Iron core bars
    g.line(-0.14, -1.1, -0.14, 1.1);
    g.line(0.14, -1.1, 0.14, 1.1);

    // Secondary winding (right)
    g.line(2, -1, 0.7, -1);
    g.path(
      "M 0.7 -1 A 0.34 0.33 0 0 0 0.7 -0.34 A 0.34 0.33 0 0 0 0.7 0.33 A 0.34 0.33 0 0 0 0.7 1",
    );
    g.line(0.7, 1, 2, 1);
  },
};

export const motorSymbol: SymbolDef = {
  type: "motor",
  category: "misc",
  name: "Motor",
  size: { w: 4, h: 2 },
  pins: [
    { id: "1", x: -2, y: 0, dir: "l" },
    { id: "2", x: 2, y: 0, dir: "r" },
  ],
  defaultRef: "M",
  netlist: { spice: "* Motor {ref} {1} {2}" },
  draw(g) {
    g.line(-2, 0, -0.9, 0);
    g.circle(0, 0, 0.9);
    g.text(0, 0, "M", { size: 0.75, bold: true });
    g.line(0.9, 0, 2, 0);
  },
};

export const lampSymbol: SymbolDef = {
  type: "lamp",
  category: "misc",
  name: "Lamp",
  size: { w: 4, h: 2 },
  pins: [
    { id: "1", x: -2, y: 0, dir: "l" },
    { id: "2", x: 2, y: 0, dir: "r" },
  ],
  defaultRef: "LMP",
  netlist: { spice: "R{ref} {1} {2} 100" },
  draw(g) {
    g.line(-2, 0, -0.85, 0);
    g.circle(0, 0, 0.85);
    g.line(-0.58, -0.58, 0.58, 0.58);
    g.line(-0.58, 0.58, 0.58, -0.58);
    g.line(0.85, 0, 2, 0);
  },
};

export const speakerSymbol: SymbolDef = {
  type: "speaker",
  category: "misc",
  name: "Speaker",
  size: { w: 3, h: 4 },
  pins: [
    { id: "1", x: -1, y: -1, dir: "l" },
    { id: "2", x: -1, y: 1, dir: "l" },
  ],
  defaultRef: "LS",
  defaultValue: "8Ω",
  netlist: { spice: "R{ref} {1} {2} 8" },
  draw(g) {
    g.line(-1, -1, -0.4, -1);
    g.line(-1, 1, -0.4, 1);
    g.rect(-0.4, -0.75, 0.65, 1.5);
    g.polygon([
      [0.25, -0.75],
      [1.05, -1.35],
      [1.05, 1.35],
      [0.25, 0.75],
    ]);
  },
};

export const crystalSymbol: SymbolDef = {
  type: "crystal",
  category: "misc",
  name: "Crystal",
  size: { w: 4, h: 2 },
  pins: [
    { id: "1", x: -2, y: 0, dir: "l" },
    { id: "2", x: 2, y: 0, dir: "r" },
  ],
  defaultRef: "Y",
  defaultValue: "16MHz",
  netlist: { spice: "* Crystal {ref} {1} {2} {value}" },
  draw(g) {
    g.line(-2, 0, -0.55, 0);
    g.line(-0.55, -0.55, -0.55, 0.55);
    g.rect(-0.28, -0.68, 0.56, 1.36);
    g.line(0.55, -0.55, 0.55, 0.55);
    g.line(0.55, 0, 2, 0);
  },
};

export const voltmeterSymbol: SymbolDef = {
  type: "voltmeter",
  category: "misc",
  name: "Voltmeter",
  size: { w: 4, h: 2 },
  pins: [
    { id: "1", name: "+", x: -2, y: 0, dir: "l" },
    { id: "2", name: "-", x: 2, y: 0, dir: "r" },
  ],
  defaultRef: "VM",
  netlist: { spice: "* Voltmeter {ref} {1} {2}" },
  draw(g) {
    g.line(-2, 0, -0.85, 0);
    g.circle(0, 0, 0.85);
    g.text(0, 0, "V", { size: 0.72, bold: true });
    g.line(0.85, 0, 2, 0);
  },
};

export const ammeterSymbol: SymbolDef = {
  type: "ammeter",
  category: "misc",
  name: "Ammeter",
  size: { w: 4, h: 2 },
  pins: [
    { id: "1", name: "+", x: -2, y: 0, dir: "l" },
    { id: "2", name: "-", x: 2, y: 0, dir: "r" },
  ],
  defaultRef: "AM",
  netlist: { spice: "V{ref} {1} {2} 0" },
  draw(g) {
    g.line(-2, 0, -0.85, 0);
    g.circle(0, 0, 0.85);
    g.text(0, 0, "A", { size: 0.72, bold: true });
    g.line(0.85, 0, 2, 0);
  },
};

export const netLabelSymbol: SymbolDef = {
  type: "net_label",
  category: "misc",
  name: "Net Label",
  size: { w: 2, h: 2 },
  pins: [{ id: "1", name: "NET", x: -1, y: 0, dir: "l" }],
  defaultRef: "NET",
  netlist: { spice: "* NET {ref} {1}" },
  draw(g) {
    g.line(-1, 0, -0.25, 0);
    g.circle(0, 0, 0.25);
  },
};

export function registerMiscSymbols(): void {
  registerSymbol(transformerSymbol);
  registerSymbol(motorSymbol);
  registerSymbol(lampSymbol);
  registerSymbol(speakerSymbol);
  registerSymbol(crystalSymbol);
  registerSymbol(voltmeterSymbol);
  registerSymbol(ammeterSymbol);
  registerSymbol(netLabelSymbol);
}

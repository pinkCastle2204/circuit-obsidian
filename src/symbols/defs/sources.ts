import { registerSymbol, type SymbolDef } from "../registry";

export const batterySymbol: SymbolDef = {
  type: "battery",
  category: "source",
  name: "Battery",
  size: { w: 2, h: 2 },
  pins: [
    { id: "1", name: "+", x: 0, y: -1, dir: "u" },
    { id: "2", name: "-", x: 0, y: 1, dir: "d" },
  ],
  defaultRef: "V",
  defaultValue: "5V",
  netlist: { spice: "V{ref} {1} {2} DC {value}" },
  draw(g) {
    g.line(0, -1, 0, -0.3);
    g.line(-0.55, -0.3, 0.55, -0.3);
    g.line(-0.28, -0.08, 0.28, -0.08, { strokeWidth: 2.5 });
    g.line(-0.55, 0.14, 0.55, 0.14);
    g.line(-0.28, 0.36, 0.28, 0.36, { strokeWidth: 2.5 });
    g.line(0, 0.36, 0, 1);
    g.text(-0.55, -0.62, "+", { size: 0.55, align: "center" });
  },
};

export const dcSourceSymbol: SymbolDef = {
  type: "dc_source",
  category: "source",
  name: "DC Source",
  size: { w: 2, h: 4 },
  pins: [
    { id: "1", name: "+", x: 0, y: -2, dir: "u" },
    { id: "2", name: "-", x: 0, y: 2, dir: "d" },
  ],
  defaultRef: "V",
  defaultValue: "5V",
  netlist: { spice: "V{ref} {1} {2} DC {value}" },
  draw(g) {
    g.line(0, -2, 0, -0.85);
    g.circle(0, 0, 0.85);
    g.line(0, 0.85, 0, 2);
    g.text(0, -0.36, "+", { size: 0.55 });
    g.text(0, 0.36, "−", { size: 0.55 });
  },
};

export const acSourceSymbol: SymbolDef = {
  type: "ac_source",
  category: "source",
  name: "AC Source",
  size: { w: 2, h: 4 },
  pins: [
    { id: "1", x: 0, y: -2, dir: "u" },
    { id: "2", x: 0, y: 2, dir: "d" },
  ],
  defaultRef: "V",
  defaultValue: "SIN(0 5 1k)",
  netlist: { spice: "V{ref} {1} {2} {value}" },
  draw(g) {
    g.line(0, -2, 0, -0.85);
    g.circle(0, 0, 0.85);
    g.path("M -0.48 0 Q -0.24 -0.45 0 0 T 0.48 0");
    g.line(0, 0.85, 0, 2);
  },
};

export const currentSourceSymbol: SymbolDef = {
  type: "current_source",
  category: "source",
  name: "Current Source",
  size: { w: 2, h: 4 },
  pins: [
    { id: "1", name: "+", x: 0, y: -2, dir: "u" },
    { id: "2", name: "-", x: 0, y: 2, dir: "d" },
  ],
  defaultRef: "I",
  defaultValue: "10mA",
  netlist: { spice: "I{ref} {1} {2} DC {value}" },
  draw(g) {
    g.line(0, -2, 0, -0.85);
    g.circle(0, 0, 0.85);
    g.line(0, 0.48, 0, -0.32, { strokeWidth: 1.8 });
    g.polygon(
      [
        [0, -0.52],
        [-0.2, -0.18],
        [0.2, -0.18],
      ],
      { fill: "currentColor", strokeWidth: 1 },
    );
    g.line(0, 0.85, 0, 2);
  },
};

export const groundSymbol: SymbolDef = {
  type: "ground",
  category: "source",
  name: "Ground",
  size: { w: 2, h: 2 },
  pins: [{ id: "1", name: "GND", x: 0, y: -1, dir: "u" }],
  defaultRef: "",
  netlist: { spice: "* GND {1}" },
  draw(g) {
    g.line(0, -1, 0, 0);
    g.line(-0.62, 0, 0.62, 0);
    g.line(-0.38, 0.28, 0.38, 0.28);
    g.line(-0.15, 0.56, 0.15, 0.56);
  },
};

export const gndRailSymbol: SymbolDef = {
  type: "gnd_rail",
  category: "source",
  name: "GND Rail",
  size: { w: 2, h: 2 },
  pins: [{ id: "1", name: "GND", x: 0, y: -1, dir: "u" }],
  defaultRef: "",
  defaultValue: "GND",
  netlist: { spice: "* GND_RAIL {1}" },
  draw(g) {
    g.line(0, -1, 0, 0);
    g.polygon([
      [-0.55, 0],
      [0.55, 0],
      [0, 0.65],
    ]);
  },
};

export const vccRailSymbol: SymbolDef = {
  type: "vcc",
  category: "source",
  name: "VCC / VDD",
  size: { w: 2, h: 2 },
  pins: [{ id: "1", name: "VCC", x: 0, y: 1, dir: "d" }],
  defaultRef: "",
  defaultValue: "VCC",
  netlist: { spice: "* PWR {value} {1}" },
  draw(g) {
    g.line(0, 1, 0, 0);
    g.line(-0.55, 0, 0.55, 0);
    g.polygon([
      [0, -0.5],
      [-0.3, -0.05],
      [0.3, -0.05],
    ]);
  },
};

export const portInSymbol: SymbolDef = {
  type: "port_in",
  category: "source",
  name: "Input Port",
  size: { w: 2, h: 2 },
  pins: [{ id: "1", name: "IN", x: 1, y: 0, dir: "r" }],
  defaultRef: "IN",
  netlist: { spice: "* PORT_IN {ref} {1}" },
  draw(g) {
    g.polygon([
      [-0.9, -0.38],
      [0.15, -0.38],
      [0.55, 0],
      [0.15, 0.38],
      [-0.9, 0.38],
    ]);
    g.line(0.55, 0, 1, 0);
  },
};

export const portOutSymbol: SymbolDef = {
  type: "port_out",
  category: "source",
  name: "Output Port",
  size: { w: 2, h: 2 },
  pins: [{ id: "1", name: "OUT", x: -1, y: 0, dir: "l" }],
  defaultRef: "OUT",
  netlist: { spice: "* PORT_OUT {ref} {1}" },
  draw(g) {
    g.line(-1, 0, -0.55, 0);
    g.polygon([
      [-0.55, -0.38],
      [0.45, -0.38],
      [0.9, 0],
      [0.45, 0.38],
      [-0.55, 0.38],
    ]);
  },
};

export function registerSourceSymbols(): void {
  registerSymbol(batterySymbol);
  registerSymbol(dcSourceSymbol);
  registerSymbol(acSourceSymbol);
  registerSymbol(currentSourceSymbol);
  registerSymbol(groundSymbol);
  registerSymbol(gndRailSymbol);
  registerSymbol(vccRailSymbol);
  registerSymbol(portInSymbol);
  registerSymbol(portOutSymbol);
}

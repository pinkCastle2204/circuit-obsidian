import { registerSymbol, type SymbolDef } from "../registry";

export const batterySymbol: SymbolDef = {
  type: "battery",
  category: "source",
  name: "Battery / DC Source",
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

export function registerSourceSymbols(): void {
  registerSymbol(batterySymbol);
  registerSymbol(groundSymbol);
}

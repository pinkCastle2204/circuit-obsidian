import { describe, expect, it } from "vitest";
import { getPartPinsWorld } from "../src/geometry/transform";
import type { Part, Rotation } from "../src/model/types";
import {
  getAllSymbols,
  getResolvedPins,
  getSymbol,
  initSymbols,
  type SymbolCtx,
} from "../src/symbols";

initSymbols();

const ALL_SECTION_5_TYPES = [
  // Passives
  "resistor",
  "capacitor",
  "cap_pol",
  "inductor",
  "potentiometer",
  "fuse",
  "switch",
  "pushbutton",
  // Sources
  "battery",
  "dc_source",
  "ac_source",
  "current_source",
  "ground",
  "gnd_rail",
  "vcc",
  "port_in",
  "port_out",
  // Semiconductors
  "diode",
  "zener",
  "schottky",
  "led",
  "photodiode",
  "npn",
  "pnp",
  "nmos",
  "pmos",
  "opamp",
  // Gates & sequential
  "and",
  "or",
  "not",
  "nand",
  "nor",
  "xor",
  "xnor",
  "buffer",
  "mux",
  "dff",
  "jkff",
  // IC & Misc
  "ic",
  "transformer",
  "motor",
  "lamp",
  "speaker",
  "crystal",
  "voltmeter",
  "ammeter",
  "net_label",
];

function createSpyCtx(): { ctx: SymbolCtx; count: () => number } {
  let ops = 0;
  const ctx: SymbolCtx = {
    line: () => {
      ops++;
    },
    rect: () => {
      ops++;
    },
    circle: () => {
      ops++;
    },
    polyline: () => {
      ops++;
    },
    polygon: () => {
      ops++;
    },
    path: () => {
      ops++;
    },
    text: () => {
      ops++;
    },
  };
  return { ctx, count: () => ops };
}

describe("symbols/registry (M4 full set)", () => {
  it("registers every Section 5 symbol", () => {
    for (const type of ALL_SECTION_5_TYPES) {
      const def = getSymbol(type);
      expect(def, `Missing symbol ${type}`).toBeDefined();
    }
    expect(getAllSymbols().length).toBeGreaterThanOrEqual(
      ALL_SECTION_5_TYPES.length,
    );
  });

  it("draws every symbol cleanly in IEEE/ANSI and IEC styles with grid-aligned pins", () => {
    const rotations: Rotation[] = [0, 90, 180, 270];
    for (const def of getAllSymbols()) {
      for (const pin of def.pins) {
        expect(Number.isInteger(pin.x)).toBe(true);
        expect(Number.isInteger(pin.y)).toBe(true);
      }
      for (const rot of rotations) {
        const part: Part = { id: "p_test", type: def.type, x: 0, y: 0, rot };
        const pins = getPartPinsWorld(part, def);
        for (const wp of pins) {
          expect(Number.isInteger(wp.x)).toBe(true);
          expect(Number.isInteger(wp.y)).toBe(true);
        }
      }

      const spyAnsi = createSpyCtx();
      def.draw(spyAnsi.ctx, {
        style: { gateStandard: "ansi", resistorStyle: "ieee" },
      });
      expect(spyAnsi.count()).toBeGreaterThan(0);

      const spyIec = createSpyCtx();
      def.draw(spyIec.ctx, {
        style: { gateStandard: "iec", resistorStyle: "iec" },
      });
      expect(spyIec.count()).toBeGreaterThan(0);
    }
  });

  it("supports N-input gate variants (2..4) and configurable IC pin lists on grid", () => {
    const nand = getSymbol("nand")!;
    for (const n of [2, 3, 4]) {
      const part: Part = {
        id: "u1",
        type: "nand",
        x: 5,
        y: 5,
        rot: 0,
        props: { inputs: n },
      };
      const pins = getResolvedPins(nand, part);
      expect(pins).toHaveLength(n + 1);
      for (const p of pins) {
        expect(Number.isInteger(p.x)).toBe(true);
        expect(Number.isInteger(p.y)).toBe(true);
      }
    }

    const ic = getSymbol("ic")!;
    const icPart: Part = {
      id: "u2",
      type: "ic",
      x: 0,
      y: 0,
      rot: 0,
      props: { leftPins: "VCC,RST,CLK,DIN,GND", rightPins: "Q0,Q1,Q2" },
    };
    const icPins = getResolvedPins(ic, icPart);
    expect(icPins).toHaveLength(8);
    for (const p of icPins) {
      expect(Number.isInteger(p.x)).toBe(true);
      expect(Number.isInteger(p.y)).toBe(true);
    }
  });
});

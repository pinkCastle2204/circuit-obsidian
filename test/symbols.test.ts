import { describe, expect, it } from "vitest";
import type { Part, Rotation } from "../src/model/types";
import { getPartPinsWorld } from "../src/geometry/transform";
import {
  getAllSymbols,
  getSymbol,
  initSymbols,
  type SymbolCtx,
} from "../src/symbols";

initSymbols();

const M1_REQUIRED_TYPES = [
  "resistor",
  "capacitor",
  "inductor",
  "diode",
  "led",
  "battery",
  "ground",
  "and",
  "or",
  "not",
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

describe("symbols/registry (M1)", () => {
  it("registers all 10 M1 required symbols", () => {
    for (const type of M1_REQUIRED_TYPES) {
      const def = getSymbol(type);
      expect(def, `Missing symbol ${type}`).toBeDefined();
    }
    expect(getAllSymbols().length).toBeGreaterThanOrEqual(10);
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
});

import { describe, expect, it } from "vitest";
import { generateSpiceNetlist } from "../src/export/netlist";
import type { CircuitDoc } from "../src/model/types";
import { initSymbols } from "../src/symbols";

initSymbols();

describe("export/netlist (SPICE)", () => {
  it("builds union-find nets and emits a valid SPICE netlist for a simple RC filter", () => {
    const rcDoc: CircuitDoc = {
      v: 1,
      grid: 20,
      parts: [
        {
          id: "v1",
          type: "battery",
          x: 2,
          y: 4,
          rot: 0,
          ref: "V1",
          value: "5V",
        },
        {
          id: "r1",
          type: "resistor",
          x: 6,
          y: 2,
          rot: 0,
          ref: "R1",
          value: "10k",
        },
        {
          id: "c1",
          type: "capacitor",
          x: 10,
          y: 4,
          rot: 90,
          ref: "C1",
          value: "100nF",
        },
        { id: "g1", type: "ground", x: 6, y: 8, rot: 0 },
      ],
      wires: [
        // V1(+) at (2,3) -> R1(1) at (4,2)
        {
          id: "w1",
          from: { part: "v1", pin: "1" },
          to: { part: "r1", pin: "1" },
        },
        // R1(2) at (8,2) -> C1(1) at (10,3)
        {
          id: "w2",
          from: { part: "r1", pin: "2" },
          to: { part: "c1", pin: "1" },
        },
        // Bottom ground rail: V1(-) at (2,5) -> C1(2) at (10,5) routes via y=6
        {
          id: "w3",
          from: { part: "v1", pin: "2" },
          to: { part: "c1", pin: "2" },
        },
        // Ground g1(1) at (6,7) taps onto bottom ground wire (y=6) at (6,6) -> T-junction!
        { id: "w4", from: { part: "g1", pin: "1" }, to: { x: 6, y: 6 } },
      ],
    };

    const result = generateSpiceNetlist(rcDoc);
    expect(result.warnings).toHaveLength(0);
    expect(result.netCount).toBe(3); // Ground (0), Vin (N001), Vout (N002)

    const lines = result.spice.split("\n");
    expect(lines[0]).toBe("* Circuit Sketch SPICE Netlist");
    expect(lines[lines.length - 1]).toBe(".end");

    const vLine = lines.find((l) => l.startsWith("V1 "))!;
    const rLine = lines.find((l) => l.startsWith("R1 "))!;
    const cLine = lines.find((l) => l.startsWith("C1 "))!;

    expect(vLine).toBeDefined();
    expect(rLine).toBeDefined();
    expect(cLine).toBeDefined();

    // Verify V1(-) and C1(2) share node 0 via T-junction to ground!
    const vTokens = vLine.split(/\s+/);
    const rTokens = rLine.split(/\s+/);
    const cTokens = cLine.split(/\s+/);

    expect(vTokens[2]).toBe("0");
    expect(cTokens[2]).toBe("0");
    // V1(+) == R1(1)
    expect(vTokens[1]).toBe(rTokens[1]);
    // R1(2) == C1(1)
    expect(rTokens[2]).toBe(cTokens[1]);
    // Distinct input & output nodes
    expect(vTokens[1]).not.toBe(cTokens[1]);
    expect(rTokens[3]).toBe("10k");
    expect(cTokens[3]).toBe("100nF");
  });

  it("handles named VCC/port rails and pin-to-pin direct abutment", () => {
    const doc: CircuitDoc = {
      v: 1,
      grid: 20,
      parts: [
        { id: "vcc1", type: "vcc", x: 2, y: 1, rot: 0, value: "VDD_3V3" }, // pin at (2, 2)
        {
          id: "r1",
          type: "resistor",
          x: 4,
          y: 2,
          rot: 0,
          ref: "R1",
          value: "1k",
        }, // pin 1 at (2, 2), pin 2 at (6, 2)
        { id: "g1", type: "ground", x: 6, y: 3, rot: 0 }, // pin at (6, 2)
      ],
      wires: [],
    };

    const result = generateSpiceNetlist(doc);
    expect(result.spice).toContain("R1 VDD_3V3 0 1k");
  });
});

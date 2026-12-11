import { describe, expect, it } from "vitest";
import {
  nextLabelId,
  nextPartId,
  nextRefDesignator,
  nextWireId,
} from "../src/model/ids";
import { migrate } from "../src/model/migrate";
import { cloneCircuitDoc, serializeCircuitDoc } from "../src/model/serialize";
import { createEmptyDoc, type CircuitDoc } from "../src/model/types";
import { parseCircuitJson } from "../src/model/validate";

describe("model/migrate", () => {
  it("accepts version 1 objects", () => {
    const res = migrate({ v: 1, parts: [], wires: [] });
    expect(res.ok).toBe(true);
  });

  it("rejects missing or unsupported versions", () => {
    expect(migrate({ parts: [], wires: [] }).ok).toBe(false);
    expect(migrate({ v: 0, parts: [], wires: [] }).ok).toBe(false);
    const future = migrate({ v: 2, parts: [], wires: [] });
    expect(future.ok).toBe(false);
    if (!future.ok) {
      expect(future.error).toContain("v=2");
    }
  });
});

describe("model/validate", () => {
  it("parses a valid circuit doc and defaults missing grid to 20", () => {
    const json = JSON.stringify({
      v: 1,
      parts: [
        {
          id: "p_1",
          type: "resistor",
          x: 4,
          y: 2,
          rot: 0,
          ref: "R1",
          value: "10k",
        },
      ],
      wires: [],
    });
    const res = parseCircuitJson(json);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.doc.grid).toBe(20);
      expect(res.doc.parts).toHaveLength(1);
      expect(res.warnings).toHaveLength(0);
    }
  });

  it("reports line and column on syntax errors", () => {
    const bad = '{\n  "v": 1,\n  "parts": [\n    { bad }\n  ]\n}';
    const res = parseCircuitJson(bad);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.line).toBeGreaterThanOrEqual(4);
      expect(res.error.column).toBeGreaterThanOrEqual(1);
    }
  });

  it("rejects empty input, duplicate ids, invalid rot, and invalid endpoints", () => {
    expect(parseCircuitJson("   ").ok).toBe(false);

    const dupIds = JSON.stringify({
      v: 1,
      grid: 20,
      parts: [
        { id: "p_1", type: "resistor", x: 0, y: 0, rot: 0 },
        { id: "p_1", type: "capacitor", x: 2, y: 0, rot: 0 },
      ],
      wires: [],
    });
    const dupRes = parseCircuitJson(dupIds);
    expect(dupRes.ok).toBe(false);

    const badRot = JSON.stringify({
      v: 1,
      grid: 20,
      parts: [{ id: "p_1", type: "resistor", x: 0, y: 0, rot: 45 }],
      wires: [],
    });
    expect(parseCircuitJson(badRot).ok).toBe(false);

    const badWire = JSON.stringify({
      v: 1,
      grid: 20,
      parts: [],
      wires: [{ id: "w_1", from: { part: "p_1" }, to: { x: 1, y: 2 } }],
    });
    expect(parseCircuitJson(badWire).ok).toBe(false);
  });

  it("warns on dangling pin references instead of failing", () => {
    const json = JSON.stringify({
      v: 1,
      grid: 20,
      parts: [],
      wires: [
        {
          id: "w_1",
          from: { part: "missing_p", pin: "1" },
          to: { x: 2, y: 3 },
        },
      ],
    });
    const res = parseCircuitJson(json);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.warnings).toHaveLength(1);
    }
  });

  it("preserves unknown fields across validate -> serialize for forward compatibility", () => {
    const input = {
      v: 1,
      grid: 20,
      customRootMeta: { author: "ada", tags: ["rc"] },
      parts: [
        {
          id: "p_1",
          type: "resistor",
          x: 2,
          y: 3,
          rot: 90,
          futurePartFlag: true,
          props: { z: 1, a: "alpha" },
        },
      ],
      wires: [
        {
          id: "w_1",
          from: { part: "p_1", pin: "1", futurePinTag: 42 },
          to: { x: 5, y: 6, extraCoordNote: "nodeA" },
          via: [{ x: 2, y: 6, smooth: false }],
          netName: "VCC",
        },
      ],
      labels: [{ id: "t_1", x: 1, y: 1, text: "5V", customFont: "mono" }],
      view: { x: 10, y: 20, zoom: 1.5, locked: true },
    };

    const res = parseCircuitJson(JSON.stringify(input));
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    const out = JSON.parse(serializeCircuitDoc(res.doc));
    expect(out.customRootMeta).toEqual({ author: "ada", tags: ["rc"] });
    expect(out.parts[0].futurePartFlag).toBe(true);
    expect(out.wires[0].netName).toBe("VCC");
    expect(out.wires[0].from.futurePinTag).toBe(42);
    expect(out.wires[0].to.extraCoordNote).toBe("nodeA");
    expect(out.wires[0].via[0].smooth).toBe(false);
    expect(out.labels[0].customFont).toBe("mono");
    expect(out.view.locked).toBe(true);
  });
});

describe("model/serialize", () => {
  it("produces deterministic output with canonical key ordering and 2-space indent", () => {
    const docA: CircuitDoc = {
      view: { zoom: 1, y: 0, x: 0 },
      wires: [
        {
          to: { y: 4, x: 2 },
          from: { pin: "1", part: "p_1" },
          id: "w_1",
        },
      ],
      parts: [
        {
          value: "10k",
          ref: "R1",
          rot: 0,
          y: -0,
          x: 2,
          type: "resistor",
          id: "p_1",
          props: { b: 2, a: 1 },
        },
      ],
      grid: 20,
      v: 1,
    };

    const docB = cloneCircuitDoc(docA);
    const s1 = serializeCircuitDoc(docA);
    const s2 = serializeCircuitDoc(docB);
    expect(s1).toBe(s2);
    expect(s1).not.toContain("-0");
    // Check canonical key order
    expect(s1.indexOf('"v":')).toBeLessThan(s1.indexOf('"grid":'));
    expect(s1.indexOf('"grid":')).toBeLessThan(s1.indexOf('"parts":'));
    expect(s1.indexOf('"parts":')).toBeLessThan(s1.indexOf('"wires":'));
    expect(s1.indexOf('"a": 1')).toBeLessThan(s1.indexOf('"b": 2'));
  });
});

describe("model/ids", () => {
  it("generates unique ids and increments ref designators", () => {
    const doc = createEmptyDoc();
    doc.parts.push(
      { id: "p_0000", type: "resistor", x: 0, y: 0, rot: 0, ref: "R1" },
      { id: "p_0001", type: "resistor", x: 4, y: 0, rot: 0, ref: "R3" },
    );
    expect(nextRefDesignator(doc, "R")).toBe("R4");
    expect(nextRefDesignator(doc, "C")).toBe("C1");

    const id = nextPartId(doc, () => 0);
    expect(id).not.toBe("p_0000");
    expect(id).toMatch(/^p_/);

    const wId = nextWireId(doc, () => 0.5);
    expect(wId).toMatch(/^w_/);

    const lId = nextLabelId(doc, () => 0.25);
    expect(lId).toMatch(/^t_/);
  });
});

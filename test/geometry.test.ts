import { describe, expect, it } from "vitest";
import { getDocBBox, getPartBBox } from "../src/geometry/bbox";
import {
  hitTestLabel,
  hitTestPart,
  hitTestPin,
  hitTestWire,
  partsInRect,
} from "../src/geometry/hit-test";
import {
  routeOrthogonalWire,
  simplifyOrthogonalPath,
} from "../src/geometry/router";
import {
  getPartPinsWorld,
  localToWorld,
  snapPoint,
  transformDir,
  worldToLocal,
} from "../src/geometry/transform";
import type { CircuitDoc, Part, Rotation } from "../src/model/types";
import { computeJunctions, routeAllWires } from "../src/render/junctions";
import { computeDrcReport } from "../src/editor/drc";
import {
  computeWireCrossings,
  wirePointsToPathD,
} from "../src/render/wire-draw";
import { scaleSvgPath } from "../src/render/symbol-draw";
import { getSymbol, initSymbols } from "../src/symbols";

initSymbols();

describe("geometry/transform", () => {
  it("round-trips localToWorld and worldToLocal across all rotations and flips", () => {
    const rotations: Rotation[] = [0, 90, 180, 270];
    const flips = [false, true];
    const localPts = [
      { x: -2, y: -1 },
      { x: 2, y: 0 },
      { x: 0, y: 3 },
    ];

    for (const rot of rotations) {
      for (const flip of flips) {
        const part = { x: 10, y: -4, rot, flip };
        for (const pt of localPts) {
          const w = localToWorld(pt, part);
          const back = worldToLocal(w, part);
          expect(back.x).toBe(pt.x);
          expect(back.y).toBe(pt.y);
        }
      }
    }
  });

  it("transforms pin directions accurately with flip and rotate", () => {
    expect(transformDir("l", 0, false)).toBe("l");
    expect(transformDir("l", 0, true)).toBe("r");
    expect(transformDir("r", 90, false)).toBe("d");
    expect(transformDir("r", 90, true)).toBe("u");
    expect(transformDir("u", 180, false)).toBe("d");
    expect(transformDir("u", 270, false)).toBe("l");
  });

  it("snaps points cleanly without -0", () => {
    const snapped = snapPoint({ x: -0.2, y: 2.6 }, true);
    expect(Object.is(snapped.x, -0)).toBe(false);
    expect(snapped).toEqual({ x: 0, y: 3 });
  });
});

describe("geometry/router", () => {
  it("simplifies collinear points", () => {
    const simplified = simplifyOrthogonalPath([
      { x: 0, y: 0 },
      { x: 2, y: 0 },
      { x: 5, y: 0 },
      { x: 5, y: 0 },
      { x: 5, y: 3 },
      { x: 5, y: 6 },
    ]);
    expect(simplified).toEqual([
      { x: 0, y: 0 },
      { x: 5, y: 0 },
      { x: 5, y: 6 },
    ]);
  });

  it("routes orthogonal L-bends preferring pin direction and honoring via points", () => {
    const pts = routeOrthogonalWire(
      { x: 0, y: 0 },
      { x: 4, y: 3 },
      { fromDir: "r", toDir: "u" },
    );
    expect(pts).toEqual([
      { x: 0, y: 0 },
      { x: 4, y: 0 },
      { x: 4, y: 3 },
    ]);

    const viaPts = routeOrthogonalWire(
      { x: 0, y: 0 },
      { x: 4, y: 4 },
      { via: [{ x: 2, y: 2 }] },
    );
    expect(viaPts.length).toBeGreaterThanOrEqual(4);
    for (let i = 0; i < viaPts.length - 1; i++) {
      const a = viaPts[i]!;
      const b = viaPts[i + 1]!;
      expect(a.x === b.x || a.y === b.y).toBe(true);
    }
  });
});

describe("render/junctions", () => {
  it("derives junctions for 3+ connections and T-junctions, ignoring plain crossings", () => {
    const doc: CircuitDoc = {
      v: 1,
      grid: 20,
      parts: [
        { id: "r1", type: "resistor", x: 2, y: 2, rot: 0 }, // pins (0,2) and (4,2)
      ],
      wires: [
        // Two wires to pin (4,2) -> 2 wire endpoints + 1 pin = 3 -> junction at (4,2)
        { id: "w1", from: { part: "r1", pin: "2" }, to: { x: 8, y: 2 } },
        { id: "w2", from: { part: "r1", pin: "2" }, to: { x: 4, y: 6 } },
        // T-junction on w1 interior at (6,2)
        { id: "w3", from: { x: 6, y: 2 }, to: { x: 6, y: 5 } },
        // Plain crossing of (5,0)-(5,8) over w1 at (5,2): NOT a junction
        { id: "w4", from: { x: 5, y: 0 }, to: { x: 5, y: 8 } },
        // 2-wire corner at (8,2) -> (8,2) has 2 endpoints -> NOT a junction
        { id: "w5", from: { x: 8, y: 2 }, to: { x: 8, y: 6 } },
      ],
    };

    const partsById = new Map(doc.parts.map((p) => [p.id, p]));
    const routed = routeAllWires(doc, partsById, getSymbol);
    const junctions = computeJunctions(doc, routed, getSymbol);
    const keys = junctions.map((p) => `${p.x},${p.y}`).sort();

    expect(keys).toEqual(["4,2", "6,2"]);
  });
});

describe("geometry/bbox & path scaling", () => {
  it("computes rotated part bounding box and document bbox", () => {
    const part: Part = { id: "r1", type: "resistor", x: 5, y: 5, rot: 90 };
    const def = getSymbol("resistor");
    const bbox = getPartBBox(part, def);
    expect(bbox).toEqual({ minX: 4, minY: 3, maxX: 6, maxY: 7 });

    const doc: CircuitDoc = {
      v: 1,
      grid: 20,
      parts: [part],
      wires: [],
    };
    const docBox = getDocBBox(doc, getSymbol);
    expect(docBox.minX).toBeLessThan(4);
    expect(docBox.maxX).toBeGreaterThan(6);
  });

  it("scales SVG path numbers while keeping arc flags unscaled", () => {
    const scaled = scaleSvgPath("M -1.2 0 A 0.3 0.38 0 0 1 -0.6 0", 20);
    expect(scaled).toBe("M -24 0 A 6 7.6 0 0 1 -12 0");
  });

  it("keeps all pins on integer grid points under rotation", () => {
    const r = getSymbol("and")!;
    const p: Part = { id: "u1", type: "and", x: 3, y: 4, rot: 270, flip: true };
    const pins = getPartPinsWorld(p, r);
    for (const pin of pins) {
      expect(Number.isInteger(pin.x)).toBe(true);
      expect(Number.isInteger(pin.y)).toBe(true);
    }
  });
});

describe("geometry/hit-test", () => {
  it("hits parts, pins, wires, labels, and marquee rects accurately", () => {
    const doc: CircuitDoc = {
      v: 1,
      grid: 20,
      parts: [
        { id: "r1", type: "resistor", x: 4, y: 2, rot: 0 },
        { id: "c1", type: "capacitor", x: 10, y: 2, rot: 0 },
      ],
      wires: [
        {
          id: "w1",
          from: { part: "r1", pin: "2" },
          to: { part: "c1", pin: "1" },
        },
      ],
      labels: [{ id: "t1", x: 4, y: 6, text: "VCC" }],
    };
    const partsById = new Map(doc.parts.map((p) => [p.id, p]));
    const routed = routeAllWires(doc, partsById, getSymbol);

    expect(hitTestPart({ x: 4, y: 2 }, doc, getSymbol)?.id).toBe("r1");
    expect(hitTestPart({ x: 20, y: 20 }, doc, getSymbol)).toBeNull();

    const pinHit = hitTestPin({ x: 6.1, y: 2.1 }, doc, getSymbol);
    expect(pinHit?.part.id).toBe("r1");
    expect(pinHit?.pin.id).toBe("2");

    const wireHit = hitTestWire({ x: 7.5, y: 2.1 }, routed);
    expect(wireHit?.wire.id).toBe("w1");

    expect(hitTestLabel({ x: 4, y: 6 }, doc)?.id).toBe("t1");
    expect(
      partsInRect({ minX: 0, minY: 0, maxX: 6, maxY: 4 }, doc, getSymbol).map(
        (p) => p.id,
      ),
    ).toEqual(["r1"]);
  });
});

describe("geometry/router v1 & DRC (M3)", () => {
  it("routes around part bounding box and prefers pin exit direction", () => {
    // Resistor centered at (4, 4), bbox x:[2..6], y:[3..5], pin 1 at (2,4) dir 'l', pin 2 at (6,4) dir 'r'
    const bbox = { minX: 2, minY: 3, maxX: 6, maxY: 5 };
    const pts = routeOrthogonalWire(
      { x: 2, y: 4 },
      { x: 6, y: 4 },
      { fromDir: "l", toDir: "r", fromBBox: bbox, toBBox: bbox },
    );

    // Must not cut straight across the resistor body [(2,4)->(6,4)]
    expect(pts.length).toBeGreaterThan(2);
    // First step leaves left along fromDir 'l'
    expect(pts[1]!.x).toBeLessThan(pts[0]!.x);
    // Last step enters from right along toDir 'r'
    expect(pts[pts.length - 2]!.x).toBeGreaterThan(pts[pts.length - 1]!.x);
    // Every segment strictly orthogonal
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i]!;
      const b = pts[i + 1]!;
      expect(a.x === b.x || a.y === b.y).toBe(true);
    }
  });

  it("re-routes wires automatically when a connected part moves", () => {
    const doc: CircuitDoc = {
      v: 1,
      grid: 20,
      parts: [
        { id: "r1", type: "resistor", x: 2, y: 2, rot: 0 },
        { id: "d1", type: "led", x: 8, y: 2, rot: 0 },
      ],
      wires: [
        {
          id: "w1",
          from: { part: "r1", pin: "2" },
          to: { part: "d1", pin: "1" },
        },
      ],
    };
    const rBefore = routeAllWires(
      doc,
      new Map(doc.parts.map((p) => [p.id, p])),
      getSymbol,
    );
    expect(rBefore[0]!.points).toEqual([
      { x: 4, y: 2 },
      { x: 7, y: 2 },
    ]);

    // Move LED down by 3 grid units
    const moved: CircuitDoc = {
      ...doc,
      parts: [doc.parts[0]!, { ...doc.parts[1]!, y: 5 }],
    };
    const rAfter = routeAllWires(
      moved,
      new Map(moved.parts.map((p) => [p.id, p])),
      getSymbol,
    );
    expect(rAfter[0]!.points[0]).toEqual({ x: 4, y: 2 });
    expect(rAfter[0]!.points[rAfter[0]!.points.length - 1]).toEqual({
      x: 7,
      y: 5,
    });
    expect(rAfter[0]!.points.length).toBeGreaterThanOrEqual(3);
  });

  it("computes crossing hops excluding junctions", () => {
    const doc: CircuitDoc = {
      v: 1,
      grid: 20,
      parts: [],
      wires: [
        { id: "w_h", from: { x: 0, y: 4 }, to: { x: 8, y: 4 } },
        { id: "w_v_cross", from: { x: 4, y: 0 }, to: { x: 4, y: 8 } },
        { id: "w_v_junc", from: { x: 6, y: 4 }, to: { x: 6, y: 8 } },
      ],
    };
    const routed = routeAllWires(doc, new Map(), getSymbol);
    const junctions = computeJunctions(doc, routed, getSymbol);
    const crossings = computeWireCrossings(routed, junctions);

    expect(crossings.get("w_h:0")).toEqual([4]);
    const pathD = wirePointsToPathD(routed[0]!.points, 20, crossings, "w_h");
    expect(pathD).toContain(" A ");
  });

  it("reports unconnected pins and overlapping parts via live DRC", () => {
    const doc: CircuitDoc = {
      v: 1,
      grid: 20,
      parts: [
        { id: "r1", type: "resistor", x: 4, y: 4, rot: 0 },
        { id: "c1", type: "capacitor", x: 4, y: 4, rot: 0 },
      ],
      wires: [{ id: "w1", from: { part: "r1", pin: "1" }, to: { x: 0, y: 4 } }],
    };
    const routed = routeAllWires(
      doc,
      new Map(doc.parts.map((p) => [p.id, p])),
      getSymbol,
    );
    const report = computeDrcReport(doc, routed, getSymbol);

    expect(report.overlappingPartIds.has("r1")).toBe(true);
    expect(report.overlappingPartIds.has("c1")).toBe(true);
    // r1.pin1 is connected; r1.pin2, c1.pin1, c1.pin2 remain unconnected
    expect(report.unconnectedPins).toHaveLength(3);
  });
});

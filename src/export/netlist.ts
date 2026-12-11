import { getPartPinsWorld } from "../geometry/transform";
import {
  isPinRef,
  type CircuitDoc,
  type Part,
  type Point,
} from "../model/types";
import { extractSegments, routeAllWires } from "../render/junctions";
import { getSymbol, type SymbolDef } from "../symbols";

class DisjointSet {
  private parent = new Map<string, string>();

  add(x: string): void {
    if (!this.parent.has(x)) {
      this.parent.set(x, x);
    }
  }

  find(x: string): string {
    this.add(x);
    let root = x;
    while (this.parent.get(root) !== root) {
      root = this.parent.get(root)!;
    }
    let cur = x;
    while (cur !== root) {
      const next = this.parent.get(cur)!;
      this.parent.set(cur, root);
      cur = next;
    }
    return root;
  }

  union(a: string, b: string): void {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra !== rb) {
      this.parent.set(rb, ra);
    }
  }
}

function ptKey(pt: Point): string {
  return `pt:${pt.x},${pt.y}`;
}

function pinKey(partId: string, pinId: string): string {
  return `pin:${partId}:${pinId}`;
}

function pointOnSegment(pt: Point, a: Point, b: Point): boolean {
  if (a.y === b.y && pt.y === a.y) {
    return pt.x >= Math.min(a.x, b.x) && pt.x <= Math.max(a.x, b.x);
  }
  if (a.x === b.x && pt.x === a.x) {
    return pt.y >= Math.min(a.y, b.y) && pt.y <= Math.max(a.y, b.y);
  }
  return false;
}

function sanitizeSpiceIdent(raw: string): string {
  return raw.replace(/[^A-Za-z0-9_]/g, "_");
}

function formatSpiceLine(
  template: string,
  part: Part,
  def: SymbolDef,
  pinToNet: Map<string, string>,
): string {
  const rawRef = (part.ref ?? "").trim();
  const baseRef = rawRef || part.id;
  const val = (part.value ?? def.defaultValue ?? "").trim();

  // Avoid doubling component prefix letter when template begins with e.g. R{ref} and ref="R1"
  let out = template.replace(/^([A-Za-z])\{ref\}/, (_m, prefix: string) => {
    if (rawRef && rawRef.toUpperCase().startsWith(prefix.toUpperCase())) {
      return sanitizeSpiceIdent(rawRef);
    }
    return `${prefix}${sanitizeSpiceIdent(baseRef)}`;
  });

  out = out.replace(/\{ref\}/g, sanitizeSpiceIdent(baseRef));
  out = out.replace(/\{value\}/g, val);
  out = out.replace(/\{([A-Za-z0-9_]+)\}/g, (_m, pId: string) => {
    return pinToNet.get(pinKey(part.id, pId)) ?? `NC_${part.id}_${pId}`;
  });
  return out.trim();
}

export interface NetlistResult {
  spice: string;
  netCount: number;
  warnings: string[];
}

/**
 * Generates a basic SPICE netlist using union-find connectivity over wires,
 * junctions, and pin world coordinates.
 */
export function generateSpiceNetlist(
  doc: CircuitDoc,
  getDef: (type: string) => SymbolDef | undefined = getSymbol,
): NetlistResult {
  const ds = new DisjointSet();
  const warnings: string[] = [];
  const partsById = new Map<string, Part>(doc.parts.map((p) => [p.id, p]));
  const routed = routeAllWires(doc, partsById, getDef);
  const segments = extractSegments(routed);

  // 1. Register all pins and tie pins to their world coordinate node
  const pinKeys: string[] = [];
  const coordNodes: Array<{ key: string; pt: Point }> = [];
  const coordSeen = new Set<string>();

  const registerCoord = (pt: Point): string => {
    const k = ptKey(pt);
    ds.add(k);
    if (!coordSeen.has(k)) {
      coordSeen.add(k);
      coordNodes.push({ key: k, pt });
    }
    return k;
  };

  for (const part of doc.parts) {
    const def = getDef(part.type);
    if (!def) {
      warnings.push(
        `Unknown symbol "${part.type}" (${part.id}) skipped in netlist.`,
      );
      continue;
    }
    for (const pin of getPartPinsWorld(part, def)) {
      const pk = pinKey(part.id, pin.id);
      ds.add(pk);
      pinKeys.push(pk);
      const ck = registerCoord({ x: pin.x, y: pin.y });
      ds.union(pk, ck);
    }
  }

  // 2. Union wire endpoints across each routed wire
  for (const rw of routed) {
    if (rw.points.length === 0) continue;
    const wireAnchor = registerCoord(rw.points[0]!);

    if (isPinRef(rw.wire.from)) {
      const pk = pinKey(rw.wire.from.part, rw.wire.from.pin);
      ds.union(pk, wireAnchor);
    }

    for (const pt of rw.points) {
      const ck = registerCoord(pt);
      ds.union(wireAnchor, ck);
    }

    const endPt = rw.points[rw.points.length - 1]!;
    const endCk = registerCoord(endPt);
    ds.union(wireAnchor, endCk);
    if (isPinRef(rw.wire.to)) {
      const pk = pinKey(rw.wire.to.part, rw.wire.to.pin);
      ds.union(pk, endCk);
    }
  }

  // 3. Union T-junctions and pin-on-wire touches (segment interior intersections with endpoints/pins)
  for (const { key, pt } of coordNodes) {
    for (const seg of segments) {
      if (pointOnSegment(pt, seg.a, seg.b)) {
        ds.union(key, ptKey(seg.a));
      }
    }
  }

  // 4. Assign semantic SPICE net names (0 for GND, named rails/labels, then N001...)
  const rootToName = new Map<string, string>();

  for (const part of doc.parts) {
    if (part.type === "ground" || part.type === "gnd_rail") {
      const root = ds.find(pinKey(part.id, "1"));
      rootToName.set(root, "0");
    }
  }

  for (const part of doc.parts) {
    if (
      part.type === "vcc" ||
      part.type === "port_in" ||
      part.type === "port_out" ||
      part.type === "net_label"
    ) {
      const label = (part.value ?? part.ref ?? "").trim();
      if (!label) continue;
      const pinId = "1";
      const root = ds.find(pinKey(part.id, pinId));
      if (!rootToName.has(root)) {
        const sanitized = sanitizeSpiceIdent(label);
        rootToName.set(root, sanitized === "GND" ? "0" : sanitized);
      }
    }
  }

  let netCounter = 1;
  const pinToNet = new Map<string, string>();
  for (const pk of pinKeys) {
    const root = ds.find(pk);
    let netName = rootToName.get(root);
    if (!netName) {
      netName = `N${String(netCounter++).padStart(3, "0")}`;
      rootToName.set(root, netName);
    }
    pinToNet.set(pk, netName);
  }

  // 5. Emit SPICE statements
  const lines: string[] = ["* Circuit Sketch SPICE Netlist"];
  for (const part of doc.parts) {
    const def = getDef(part.type);
    if (!def?.netlist?.spice) continue;
    lines.push(formatSpiceLine(def.netlist.spice, part, def, pinToNet));
  }
  lines.push(".end");

  return {
    spice: lines.join("\n"),
    netCount: rootToName.size,
    warnings,
  };
}

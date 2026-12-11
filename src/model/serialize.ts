import {
  isPinRef,
  type CircuitDoc,
  type Part,
  type PartPropValue,
  type Point,
  type TextLabel,
  type ViewState,
  type Wire,
  type WireEndpoint,
} from "./types";

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function normNum(n: number): number {
  return Object.is(n, -0) ? 0 : n;
}

function normalizeUnknownValue(value: unknown): unknown {
  if (typeof value === "number") return normNum(value);
  if (Array.isArray(value)) return value.map(normalizeUnknownValue);
  if (typeof value === "object" && value !== null) {
    const src = value as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(src).sort()) {
      if (FORBIDDEN_KEYS.has(key)) continue;
      const v = src[key];
      if (v !== undefined) {
        out[key] = normalizeUnknownValue(v);
      }
    }
    return out;
  }
  return value;
}

function appendUnknownKeys(
  src: object,
  dst: Record<string, unknown>,
  knownKeys: ReadonlySet<string>,
): void {
  const rec = src as Record<string, unknown>;
  const extraKeys = Object.keys(rec)
    .filter((k) => !knownKeys.has(k) && !FORBIDDEN_KEYS.has(k))
    .sort();
  for (const key of extraKeys) {
    const v = rec[key];
    if (v !== undefined) {
      dst[key] = normalizeUnknownValue(v);
    }
  }
}

const DOC_ORDER = ["v", "grid", "parts", "wires", "labels", "view"] as const;
const PART_ORDER = [
  "id",
  "type",
  "x",
  "y",
  "rot",
  "flip",
  "ref",
  "value",
  "props",
] as const;
const WIRE_ORDER = ["id", "from", "to", "via"] as const;
const PINREF_ORDER = ["part", "pin"] as const;
const POINT_ORDER = ["x", "y"] as const;
const LABEL_ORDER = ["id", "x", "y", "text", "size", "align", "rot"] as const;
const VIEW_ORDER = ["x", "y", "zoom"] as const;

const DOC_KNOWN = new Set<string>(DOC_ORDER);
const PART_KNOWN = new Set<string>(PART_ORDER);
const WIRE_KNOWN = new Set<string>(WIRE_ORDER);
const PINREF_KNOWN = new Set<string>(PINREF_ORDER);
const POINT_KNOWN = new Set<string>(POINT_ORDER);
const LABEL_KNOWN = new Set<string>(LABEL_ORDER);
const VIEW_KNOWN = new Set<string>(VIEW_ORDER);

function canonicalizePoint(pt: Point): Record<string, unknown> {
  const out: Record<string, unknown> = {
    x: normNum(pt.x),
    y: normNum(pt.y),
  };
  appendUnknownKeys(pt, out, POINT_KNOWN);
  return out;
}

function canonicalizeEndpoint(ep: WireEndpoint): Record<string, unknown> {
  if (isPinRef(ep)) {
    const out: Record<string, unknown> = {
      part: ep.part,
      pin: ep.pin,
    };
    appendUnknownKeys(ep, out, PINREF_KNOWN);
    return out;
  }
  return canonicalizePoint(ep);
}

function canonicalizeProps(
  props: Record<string, PartPropValue>,
): Record<string, PartPropValue> {
  const out: Record<string, PartPropValue> = {};
  for (const key of Object.keys(props).sort()) {
    if (FORBIDDEN_KEYS.has(key)) continue;
    const val = props[key];
    if (val !== undefined) {
      out[key] = typeof val === "number" ? normNum(val) : val;
    }
  }
  return out;
}

function canonicalizePart(part: Part): Record<string, unknown> {
  const out: Record<string, unknown> = {
    id: part.id,
    type: part.type,
    x: normNum(part.x),
    y: normNum(part.y),
    rot: part.rot,
  };
  if (part.flip !== undefined) out.flip = part.flip;
  if (part.ref !== undefined) out.ref = part.ref;
  if (part.value !== undefined) out.value = part.value;
  if (part.props !== undefined) out.props = canonicalizeProps(part.props);
  appendUnknownKeys(part, out, PART_KNOWN);
  return out;
}

function canonicalizeWire(wire: Wire): Record<string, unknown> {
  const out: Record<string, unknown> = {
    id: wire.id,
    from: canonicalizeEndpoint(wire.from),
    to: canonicalizeEndpoint(wire.to),
  };
  if (wire.via !== undefined && wire.via.length > 0) {
    out.via = wire.via.map(canonicalizePoint);
  }
  appendUnknownKeys(wire, out, WIRE_KNOWN);
  return out;
}

function canonicalizeLabel(label: TextLabel): Record<string, unknown> {
  const out: Record<string, unknown> = {
    id: label.id,
    x: normNum(label.x),
    y: normNum(label.y),
    text: label.text,
  };
  if (label.size !== undefined) out.size = normNum(label.size);
  if (label.align !== undefined) out.align = label.align;
  if (label.rot !== undefined) out.rot = label.rot;
  appendUnknownKeys(label, out, LABEL_KNOWN);
  return out;
}

function canonicalizeView(view: ViewState): Record<string, unknown> {
  const out: Record<string, unknown> = {
    x: normNum(view.x),
    y: normNum(view.y),
    zoom: normNum(view.zoom),
  };
  appendUnknownKeys(view, out, VIEW_KNOWN);
  return out;
}

export function canonicalizeCircuitDoc(
  doc: CircuitDoc,
): Record<string, unknown> {
  const out: Record<string, unknown> = {
    v: doc.v,
    grid: normNum(doc.grid),
    parts: doc.parts.map(canonicalizePart),
    wires: doc.wires.map(canonicalizeWire),
  };
  if (doc.labels !== undefined && doc.labels.length > 0) {
    out.labels = doc.labels.map(canonicalizeLabel);
  }
  if (doc.view !== undefined) {
    out.view = canonicalizeView(doc.view);
  }
  appendUnknownKeys(doc, out, DOC_KNOWN);
  return out;
}

/**
 * Deterministic JSON serializer with stable key order and 2-space indent.
 */
export function serializeCircuitDoc(doc: CircuitDoc): string {
  return JSON.stringify(canonicalizeCircuitDoc(doc), null, 2);
}

export function cloneCircuitDoc(doc: CircuitDoc): CircuitDoc {
  return canonicalizeCircuitDoc(doc) as unknown as CircuitDoc;
}

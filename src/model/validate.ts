import { strings } from "../i18n/en";
import { migrate } from "./migrate";
import {
  CURRENT_DOC_VERSION,
  DEFAULT_GRID_SIZE,
  type CircuitDoc,
  type Part,
  type PartPropValue,
  type PinRef,
  type Point,
  type Rotation,
  type TextAlign,
  type TextLabel,
  type ViewState,
  type Wire,
  type WireEndpoint,
} from "./types";

export interface ParseError {
  message: string;
  line?: number;
  column?: number;
  path?: string;
}

export type ParseResult =
  | { ok: true; doc: CircuitDoc; warnings: string[] }
  | { ok: false; error: ParseError };

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isRotation(value: unknown): value is Rotation {
  return value === 0 || value === 90 || value === 180 || value === 270;
}

function copyUnknownKeys(
  src: Record<string, unknown>,
  target: object,
  knownKeys: ReadonlySet<string>,
): void {
  const dst = target as Record<string, unknown>;
  for (const key of Object.keys(src)) {
    if (knownKeys.has(key) || FORBIDDEN_KEYS.has(key)) continue;
    dst[key] = structuredCloneSafe(src[key]);
  }
}

function structuredCloneSafe(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(structuredCloneSafe);
  }
  if (isPlainRecord(value)) {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value)) {
      if (FORBIDDEN_KEYS.has(key)) continue;
      out[key] = structuredCloneSafe(value[key]);
    }
    return out;
  }
  return value;
}

function offsetToLineCol(
  source: string,
  offset: number,
): { line: number; column: number } {
  const clamped = Math.max(0, Math.min(offset, source.length));
  let line = 1;
  let lastNewline = -1;
  for (let i = 0; i < clamped; i++) {
    if (source.charCodeAt(i) === 10) {
      line++;
      lastNewline = i;
    }
  }
  return { line, column: clamped - lastNewline };
}

function extractSyntaxErrorLocation(
  source: string,
  err: SyntaxError,
): { line?: number; column?: number } {
  const msg = err.message;
  const lineColMatch = /line\s+(\d+)\s+column\s+(\d+)/i.exec(msg);
  if (lineColMatch && lineColMatch[1] && lineColMatch[2]) {
    return {
      line: Number.parseInt(lineColMatch[1], 10),
      column: Number.parseInt(lineColMatch[2], 10),
    };
  }
  const posMatch = /position\s+(\d+)/i.exec(msg);
  if (posMatch && posMatch[1]) {
    const pos = Number.parseInt(posMatch[1], 10);
    return offsetToLineCol(source, pos);
  }
  // Fallback: point to end of input when EOF error occurs
  if (/unexpected end/i.test(msg) || /unterminated/i.test(msg)) {
    return offsetToLineCol(source, source.length);
  }
  return {};
}

function locatePathLineCol(
  source: string,
  path: string,
): { line?: number; column?: number } {
  // Best-effort token search so schema errors also surface line/column
  const parts = path.split(".");
  let searchFrom = 0;
  for (const segment of parts) {
    const arrMatch = /^([a-zA-Z_]+)\[(\d+)\]$/.exec(segment);
    if (arrMatch && arrMatch[1] && arrMatch[2]) {
      const keyToken = `"${arrMatch[1]}"`;
      const keyIdx = source.indexOf(keyToken, searchFrom);
      if (keyIdx === -1) break;
      const idxNum = Number.parseInt(arrMatch[2], 10);
      const braceIdx = source.indexOf("[", keyIdx);
      if (braceIdx === -1) break;
      let count = -1;
      let depth = 0;
      let inStr = false;
      let escaped = false;
      for (let i = braceIdx + 1; i < source.length; i++) {
        const ch = source[i];
        if (inStr) {
          if (escaped) {
            escaped = false;
          } else if (ch === "\\") {
            escaped = true;
          } else if (ch === '"') {
            inStr = false;
          }
          continue;
        }
        if (ch === '"') {
          inStr = true;
          continue;
        }
        if (ch === "{" || ch === "[") {
          if (depth === 0) {
            count++;
            if (count === idxNum) {
              searchFrom = i;
              break;
            }
          }
          depth++;
        } else if (ch === "}" || ch === "]") {
          if (depth === 0) break;
          depth--;
        }
      }
    } else {
      const keyToken = `"${segment}"`;
      const idx = source.indexOf(keyToken, searchFrom);
      if (idx !== -1) {
        searchFrom = idx;
      }
    }
  }
  if (searchFrom > 0) {
    return offsetToLineCol(source, searchFrom);
  }
  return { line: 1, column: 1 };
}

function fail(
  source: string | undefined,
  message: string,
  path?: string,
): ParseResult {
  const loc =
    source && path
      ? locatePathLineCol(source, path)
      : source
        ? { line: 1, column: 1 }
        : {};
  return {
    ok: false,
    error: {
      message,
      ...(loc.line !== undefined ? { line: loc.line } : {}),
      ...(loc.column !== undefined ? { column: loc.column } : {}),
      ...(path ? { path } : {}),
    },
  };
}

const DOC_KNOWN_KEYS = new Set([
  "v",
  "grid",
  "parts",
  "wires",
  "labels",
  "view",
]);
const PART_KNOWN_KEYS = new Set([
  "id",
  "type",
  "x",
  "y",
  "rot",
  "flip",
  "ref",
  "value",
  "props",
]);
const WIRE_KNOWN_KEYS = new Set(["id", "from", "to", "via"]);
const POINT_KNOWN_KEYS = new Set(["x", "y"]);
const PINREF_KNOWN_KEYS = new Set(["part", "pin"]);
const LABEL_KNOWN_KEYS = new Set([
  "id",
  "x",
  "y",
  "text",
  "size",
  "align",
  "rot",
]);
const VIEW_KNOWN_KEYS = new Set(["x", "y", "zoom"]);

function validatePoint(
  raw: unknown,
): { ok: true; point: Point } | { ok: false } {
  if (!isPlainRecord(raw)) return { ok: false };
  if (!isFiniteNumber(raw.x) || !isFiniteNumber(raw.y)) return { ok: false };
  const pt: Point = { x: raw.x, y: raw.y };
  copyUnknownKeys(raw, pt, POINT_KNOWN_KEYS);
  return { ok: true, point: pt };
}

function validateEndpoint(
  raw: unknown,
): { ok: true; endpoint: WireEndpoint } | { ok: false } {
  if (!isPlainRecord(raw)) return { ok: false };
  if ("part" in raw || "pin" in raw) {
    if (
      typeof raw.part === "string" &&
      raw.part.length > 0 &&
      typeof raw.pin === "string" &&
      raw.pin.length > 0
    ) {
      const ref: PinRef = { part: raw.part, pin: raw.pin };
      copyUnknownKeys(raw, ref, PINREF_KNOWN_KEYS);
      return { ok: true, endpoint: ref };
    }
    return { ok: false };
  }
  const ptRes = validatePoint(raw);
  if (ptRes.ok) {
    return { ok: true, endpoint: ptRes.point };
  }
  return { ok: false };
}

export function validateCircuitObject(
  raw: unknown,
  sourceText?: string,
): ParseResult {
  const migrated = migrate(raw);
  if (!migrated.ok) {
    return fail(sourceText, migrated.error, "v");
  }

  const obj = migrated.value;
  const warnings: string[] = [];

  let grid = DEFAULT_GRID_SIZE;
  if (obj.grid !== undefined) {
    if (!isFiniteNumber(obj.grid) || obj.grid < 4 || obj.grid > 200) {
      return fail(sourceText, strings.errors.invalidGrid, "grid");
    }
    grid = obj.grid;
  }

  if (!Array.isArray(obj.parts)) {
    return fail(sourceText, strings.errors.missingParts, "parts");
  }
  if (!Array.isArray(obj.wires)) {
    return fail(sourceText, strings.errors.missingWires, "wires");
  }

  const partIds = new Set<string>();
  const parts: Part[] = [];
  for (let i = 0; i < obj.parts.length; i++) {
    const rawPart = obj.parts[i];
    const pPath = `parts[${i}]`;
    if (!isPlainRecord(rawPart)) {
      return fail(sourceText, strings.errors.invalidPart(i), pPath);
    }
    if (typeof rawPart.id !== "string" || rawPart.id.trim().length === 0) {
      return fail(sourceText, strings.errors.invalidPartId(i), `${pPath}.id`);
    }
    if (partIds.has(rawPart.id)) {
      return fail(
        sourceText,
        strings.errors.duplicatePartId(rawPart.id),
        `${pPath}.id`,
      );
    }
    partIds.add(rawPart.id);

    if (typeof rawPart.type !== "string" || rawPart.type.trim().length === 0) {
      return fail(
        sourceText,
        strings.errors.invalidPartType(i),
        `${pPath}.type`,
      );
    }
    if (!isFiniteNumber(rawPart.x)) {
      return fail(
        sourceText,
        strings.errors.invalidPartCoord(i, "x"),
        `${pPath}.x`,
      );
    }
    if (!isFiniteNumber(rawPart.y)) {
      return fail(
        sourceText,
        strings.errors.invalidPartCoord(i, "y"),
        `${pPath}.y`,
      );
    }
    if (!isRotation(rawPart.rot)) {
      return fail(sourceText, strings.errors.invalidPartRot(i), `${pPath}.rot`);
    }
    if (rawPart.flip !== undefined && typeof rawPart.flip !== "boolean") {
      return fail(
        sourceText,
        strings.errors.invalidPartFlip(i),
        `${pPath}.flip`,
      );
    }
    if (rawPart.ref !== undefined && typeof rawPart.ref !== "string") {
      return fail(
        sourceText,
        strings.errors.invalidPartString(i, "ref"),
        `${pPath}.ref`,
      );
    }
    if (rawPart.value !== undefined && typeof rawPart.value !== "string") {
      return fail(
        sourceText,
        strings.errors.invalidPartString(i, "value"),
        `${pPath}.value`,
      );
    }

    let props: Record<string, PartPropValue> | undefined;
    if (rawPart.props !== undefined) {
      if (!isPlainRecord(rawPart.props)) {
        return fail(
          sourceText,
          strings.errors.invalidPartProps(i),
          `${pPath}.props`,
        );
      }
      props = {};
      for (const key of Object.keys(rawPart.props)) {
        if (FORBIDDEN_KEYS.has(key)) continue;
        const val = rawPart.props[key];
        if (
          typeof val !== "string" &&
          typeof val !== "boolean" &&
          !isFiniteNumber(val)
        ) {
          return fail(
            sourceText,
            strings.errors.invalidPartProps(i),
            `${pPath}.props`,
          );
        }
        props[key] = val;
      }
    }

    const part: Part = {
      id: rawPart.id,
      type: rawPart.type,
      x: rawPart.x,
      y: rawPart.y,
      rot: rawPart.rot,
      ...(rawPart.flip !== undefined ? { flip: rawPart.flip } : {}),
      ...(rawPart.ref !== undefined ? { ref: rawPart.ref } : {}),
      ...(rawPart.value !== undefined ? { value: rawPart.value } : {}),
      ...(props !== undefined ? { props } : {}),
    };
    copyUnknownKeys(rawPart, part, PART_KNOWN_KEYS);
    parts.push(part);
  }

  const wireIds = new Set<string>();
  const wires: Wire[] = [];
  for (let i = 0; i < obj.wires.length; i++) {
    const rawWire = obj.wires[i];
    const wPath = `wires[${i}]`;
    if (!isPlainRecord(rawWire)) {
      return fail(sourceText, strings.errors.invalidWire(i), wPath);
    }
    if (typeof rawWire.id !== "string" || rawWire.id.trim().length === 0) {
      return fail(sourceText, strings.errors.invalidWireId(i), `${wPath}.id`);
    }
    if (wireIds.has(rawWire.id)) {
      return fail(
        sourceText,
        strings.errors.duplicateWireId(rawWire.id),
        `${wPath}.id`,
      );
    }
    wireIds.add(rawWire.id);

    const fromRes = validateEndpoint(rawWire.from);
    if (!fromRes.ok) {
      return fail(
        sourceText,
        strings.errors.invalidEndpoint(`${wPath}.from`),
        `${wPath}.from`,
      );
    }
    const toRes = validateEndpoint(rawWire.to);
    if (!toRes.ok) {
      return fail(
        sourceText,
        strings.errors.invalidEndpoint(`${wPath}.to`),
        `${wPath}.to`,
      );
    }

    if ("part" in fromRes.endpoint && !partIds.has(fromRes.endpoint.part)) {
      warnings.push(
        strings.errors.danglingWireRef(rawWire.id, fromRes.endpoint.part),
      );
    }
    if ("part" in toRes.endpoint && !partIds.has(toRes.endpoint.part)) {
      warnings.push(
        strings.errors.danglingWireRef(rawWire.id, toRes.endpoint.part),
      );
    }

    let via: Point[] | undefined;
    if (rawWire.via !== undefined) {
      if (!Array.isArray(rawWire.via)) {
        return fail(sourceText, strings.errors.invalidVia(i), `${wPath}.via`);
      }
      via = [];
      for (const v of rawWire.via) {
        const ptRes = validatePoint(v);
        if (!ptRes.ok) {
          return fail(sourceText, strings.errors.invalidVia(i), `${wPath}.via`);
        }
        via.push(ptRes.point);
      }
    }

    const wire: Wire = {
      id: rawWire.id,
      from: fromRes.endpoint,
      to: toRes.endpoint,
      ...(via !== undefined ? { via } : {}),
    };
    copyUnknownKeys(rawWire, wire, WIRE_KNOWN_KEYS);
    wires.push(wire);
  }

  let labels: TextLabel[] | undefined;
  if (obj.labels !== undefined) {
    if (!Array.isArray(obj.labels)) {
      return fail(sourceText, strings.errors.invalidLabels, "labels");
    }
    const labelIds = new Set<string>();
    labels = [];
    for (let i = 0; i < obj.labels.length; i++) {
      const rawLabel = obj.labels[i];
      const lPath = `labels[${i}]`;
      if (!isPlainRecord(rawLabel)) {
        return fail(sourceText, strings.errors.invalidLabel(i), lPath);
      }
      if (typeof rawLabel.id !== "string" || rawLabel.id.trim().length === 0) {
        return fail(
          sourceText,
          strings.errors.invalidLabelId(i),
          `${lPath}.id`,
        );
      }
      if (labelIds.has(rawLabel.id)) {
        return fail(
          sourceText,
          strings.errors.duplicateLabelId(rawLabel.id),
          `${lPath}.id`,
        );
      }
      labelIds.add(rawLabel.id);

      if (!isFiniteNumber(rawLabel.x) || !isFiniteNumber(rawLabel.y)) {
        return fail(sourceText, strings.errors.invalidLabel(i), lPath);
      }
      if (typeof rawLabel.text !== "string") {
        return fail(
          sourceText,
          strings.errors.invalidLabelText(i),
          `${lPath}.text`,
        );
      }
      if (
        rawLabel.size !== undefined &&
        (!isFiniteNumber(rawLabel.size) || rawLabel.size <= 0)
      ) {
        return fail(
          sourceText,
          strings.errors.invalidLabel(i),
          `${lPath}.size`,
        );
      }
      if (
        rawLabel.align !== undefined &&
        rawLabel.align !== "left" &&
        rawLabel.align !== "center" &&
        rawLabel.align !== "right"
      ) {
        return fail(
          sourceText,
          strings.errors.invalidLabelAlign(i),
          `${lPath}.align`,
        );
      }
      if (rawLabel.rot !== undefined && !isRotation(rawLabel.rot)) {
        return fail(sourceText, strings.errors.invalidLabel(i), `${lPath}.rot`);
      }

      const label: TextLabel = {
        id: rawLabel.id,
        x: rawLabel.x,
        y: rawLabel.y,
        text: rawLabel.text,
        ...(rawLabel.size !== undefined ? { size: rawLabel.size } : {}),
        ...(rawLabel.align !== undefined
          ? { align: rawLabel.align as TextAlign }
          : {}),
        ...(rawLabel.rot !== undefined ? { rot: rawLabel.rot } : {}),
      };
      copyUnknownKeys(rawLabel, label, LABEL_KNOWN_KEYS);
      labels.push(label);
    }
  }

  let view: ViewState | undefined;
  if (obj.view !== undefined) {
    if (
      !isPlainRecord(obj.view) ||
      !isFiniteNumber(obj.view.x) ||
      !isFiniteNumber(obj.view.y) ||
      !isFiniteNumber(obj.view.zoom) ||
      obj.view.zoom <= 0
    ) {
      return fail(sourceText, strings.errors.invalidView, "view");
    }
    view = {
      x: obj.view.x,
      y: obj.view.y,
      zoom: obj.view.zoom,
    };
    copyUnknownKeys(obj.view, view, VIEW_KNOWN_KEYS);
  }

  const doc: CircuitDoc = {
    v: CURRENT_DOC_VERSION,
    grid,
    parts,
    wires,
    ...(labels !== undefined ? { labels } : {}),
    ...(view !== undefined ? { view } : {}),
  };
  copyUnknownKeys(obj, doc, DOC_KNOWN_KEYS);

  return { ok: true, doc, warnings };
}

export function parseCircuitJson(source: string): ParseResult {
  if (source.trim().length === 0) {
    return {
      ok: false,
      error: { message: strings.errors.emptyJson, line: 1, column: 1 },
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(source);
  } catch (err) {
    if (err instanceof SyntaxError) {
      const loc = extractSyntaxErrorLocation(source, err);
      return {
        ok: false,
        error: {
          message: `${strings.errors.invalidJson}: ${err.message}`,
          ...(loc.line !== undefined ? { line: loc.line } : {}),
          ...(loc.column !== undefined ? { column: loc.column } : {}),
        },
      };
    }
    return {
      ok: false,
      error: { message: strings.errors.invalidJson, line: 1, column: 1 },
    };
  }

  return validateCircuitObject(parsed, source);
}

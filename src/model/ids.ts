import type { CircuitDoc } from "./types";

export function collectIds(doc: CircuitDoc): Set<string> {
  const ids = new Set<string>();
  for (const part of doc.parts) {
    ids.add(part.id);
  }
  for (const wire of doc.wires) {
    ids.add(wire.id);
  }
  if (doc.labels) {
    for (const label of doc.labels) {
      ids.add(label.id);
    }
  }
  return ids;
}

export function generateShortId(
  prefix: string,
  existingIds: ReadonlySet<string>,
  randomFn: () => number = Math.random,
): string {
  for (let attempt = 0; attempt < 1000; attempt++) {
    const hex = Math.floor(randomFn() * 0xffff)
      .toString(16)
      .padStart(4, "0");
    const candidate = `${prefix}_${hex}`;
    if (!existingIds.has(candidate)) {
      return candidate;
    }
  }
  let counter = 1;
  while (existingIds.has(`${prefix}_${counter}`)) {
    counter++;
  }
  return `${prefix}_${counter}`;
}

export function nextPartId(doc: CircuitDoc, randomFn?: () => number): string {
  return generateShortId("p", collectIds(doc), randomFn);
}

export function nextWireId(doc: CircuitDoc, randomFn?: () => number): string {
  return generateShortId("w", collectIds(doc), randomFn);
}

export function nextLabelId(doc: CircuitDoc, randomFn?: () => number): string {
  return generateShortId("t", collectIds(doc), randomFn);
}

export function nextRefDesignator(doc: CircuitDoc, prefix: string): string {
  if (!prefix) return "";
  let maxNum = 0;
  const escaped = prefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(`^${escaped}(\\d+)$`);
  for (const part of doc.parts) {
    if (!part.ref) continue;
    const match = pattern.exec(part.ref);
    if (match && match[1]) {
      const n = Number.parseInt(match[1], 10);
      if (Number.isFinite(n) && n > maxNum) {
        maxNum = n;
      }
    }
  }
  return `${prefix}${maxNum + 1}`;
}

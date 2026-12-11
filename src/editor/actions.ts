import { getDocBBox, getPartBBox } from "../geometry/bbox";
import { collectIds, generateShortId, nextRefDesignator } from "../model/ids";
import {
  isPinRef,
  type Part,
  type Point,
  type TextLabel,
  type Wire,
} from "../model/types";
import { getSymbol } from "../symbols";
import {
  DeleteSelectionCommand,
  FlipSelectionCommand,
  MoveSelectionCommand,
  PasteItemsCommand,
  RotateSelectionCommand,
} from "./history";
import {
  applyEditorCommand,
  emptySelection,
  selectionCount,
  type ClipboardData,
  type EditorState,
} from "./state";

function computeSelectionCenter(state: EditorState): Point {
  const doc = state.doc.value;
  const sel = state.selection.value;

  const selectedParts = doc.parts.filter((p) => sel.parts.has(p.id));
  const selectedLabels = (doc.labels ?? []).filter((l) => sel.labels.has(l.id));

  if (
    selectedParts.length === 1 &&
    selectedLabels.length === 0 &&
    sel.wires.size === 0
  ) {
    const p = selectedParts[0]!;
    return { x: p.x, y: p.y };
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const p of selectedParts) {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }
  for (const l of selectedLabels) {
    minX = Math.min(minX, l.x);
    minY = Math.min(minY, l.y);
    maxX = Math.max(maxX, l.x);
    maxY = Math.max(maxY, l.y);
  }
  for (const w of doc.wires) {
    if (!sel.wires.has(w.id)) continue;
    if (!("part" in w.from)) {
      minX = Math.min(minX, w.from.x);
      minY = Math.min(minY, w.from.y);
      maxX = Math.max(maxX, w.from.x);
      maxY = Math.max(maxY, w.from.y);
    }
    if (!("part" in w.to)) {
      minX = Math.min(minX, w.to.x);
      minY = Math.min(minY, w.to.y);
      maxX = Math.max(maxX, w.to.x);
      maxY = Math.max(maxY, w.to.y);
    }
  }

  if (!Number.isFinite(minX)) {
    return { x: 0, y: 0 };
  }

  return {
    x: Math.round((minX + maxX) / 2),
    y: Math.round((minY + maxY) / 2),
  };
}

export function rotateSelectionAction(
  state: EditorState,
  ccw = false,
): boolean {
  if (state.tool.value === "place" && state.armedSymbol.value) {
    const step = ccw ? 270 : 90;
    state.placeRotation.value = ((state.placeRotation.value + step) % 360) as
      0 | 90 | 180 | 270;
    return true;
  }

  const sel = state.selection.value;
  if (selectionCount(sel) === 0) return false;

  const center = computeSelectionCenter(state);
  applyEditorCommand(
    state,
    new RotateSelectionCommand(
      [...sel.parts],
      [...sel.wires],
      [...sel.labels],
      ccw ? 270 : 90,
      center,
    ),
  );
  return true;
}

export function flipSelectionAction(state: EditorState): boolean {
  const sel = state.selection.value;
  if (selectionCount(sel) === 0) return false;
  const center = computeSelectionCenter(state);
  applyEditorCommand(
    state,
    new FlipSelectionCommand(
      [...sel.parts],
      [...sel.wires],
      [...sel.labels],
      center.x,
    ),
  );
  return true;
}

export function deleteSelectionAction(state: EditorState): boolean {
  const sel = state.selection.value;
  if (selectionCount(sel) === 0) return false;
  applyEditorCommand(
    state,
    new DeleteSelectionCommand([...sel.parts], [...sel.wires], [...sel.labels]),
  );
  state.selection.value = emptySelection();
  return true;
}

export function nudgeSelectionAction(
  state: EditorState,
  dx: number,
  dy: number,
): boolean {
  const sel = state.selection.value;
  if (selectionCount(sel) === 0) return false;
  applyEditorCommand(
    state,
    new MoveSelectionCommand(
      [...sel.parts],
      [...sel.wires],
      [...sel.labels],
      dx,
      dy,
      "nudge",
    ),
  );
  return true;
}

export function selectAllAction(state: EditorState): void {
  const doc = state.doc.value;
  state.selection.value = {
    parts: new Set(doc.parts.map((p) => p.id)),
    wires: new Set(doc.wires.map((w) => w.id)),
    labels: new Set((doc.labels ?? []).map((l) => l.id)),
  };
}

let pasteGeneration = 0;

export function buildClipboardFromSelection(
  state: EditorState,
): ClipboardData | null {
  const doc = state.doc.value;
  const sel = state.selection.value;
  if (selectionCount(sel) === 0) return null;

  const parts = doc.parts
    .filter((p) => sel.parts.has(p.id))
    .map((p) => ({ ...p }));
  const wires = doc.wires
    .filter((w) => sel.wires.has(w.id))
    .map((w) => ({ ...w }));
  const labels = (doc.labels ?? [])
    .filter((l) => sel.labels.has(l.id))
    .map((l) => ({ ...l }));

  let minX = Infinity;
  let minY = Infinity;
  for (const p of parts) {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
  }
  for (const l of labels) {
    minX = Math.min(minX, l.x);
    minY = Math.min(minY, l.y);
  }
  const anchor = Number.isFinite(minX) ? { x: minX, y: minY } : { x: 0, y: 0 };

  return { parts, wires, labels, anchor };
}

export function copySelectionAction(state: EditorState): boolean {
  const clip = buildClipboardFromSelection(state);
  if (!clip) return false;
  state.clipboard.value = clip;
  pasteGeneration = 0;
  return true;
}

export function pasteClipboardPayload(
  state: EditorState,
  clip: ClipboardData,
  offset: Point,
): void {
  const doc = state.doc.value;
  const existingIds = collectIds(doc);
  const partIdMap = new Map<string, string>();
  const workingDoc = {
    ...doc,
    parts: [...doc.parts],
  };

  const newParts: Part[] = clip.parts.map((p) => {
    const newId = generateShortId("p", existingIds);
    existingIds.add(newId);
    partIdMap.set(p.id, newId);

    const def = getSymbol(p.type);
    const nextRef =
      p.ref && def?.defaultRef
        ? nextRefDesignator(workingDoc, def.defaultRef)
        : p.ref;

    const cloned: Part = {
      ...p,
      id: newId,
      x: p.x + offset.x,
      y: p.y + offset.y,
      ...(nextRef !== undefined ? { ref: nextRef } : {}),
    };
    workingDoc.parts.push(cloned);
    return cloned;
  });

  const newWires: Wire[] = clip.wires.map((w) => {
    const newId = generateShortId("w", existingIds);
    existingIds.add(newId);

    const remapEp = (ep: Wire["from"]): Wire["from"] => {
      if (isPinRef(ep)) {
        const mapped = partIdMap.get(ep.part);
        return mapped ? { ...ep, part: mapped } : { ...ep };
      }
      return { ...ep, x: ep.x + offset.x, y: ep.y + offset.y };
    };

    return {
      ...w,
      id: newId,
      from: remapEp(w.from),
      to: remapEp(w.to),
      ...(w.via
        ? {
            via: w.via.map((v) => ({
              ...v,
              x: v.x + offset.x,
              y: v.y + offset.y,
            })),
          }
        : {}),
    };
  });

  const newLabels: TextLabel[] = clip.labels.map((l) => {
    const newId = generateShortId("t", existingIds);
    existingIds.add(newId);
    return {
      ...l,
      id: newId,
      x: l.x + offset.x,
      y: l.y + offset.y,
    };
  });

  applyEditorCommand(
    state,
    new PasteItemsCommand(newParts, newWires, newLabels),
  );
  state.selection.value = {
    parts: new Set(newParts.map((p) => p.id)),
    wires: new Set(newWires.map((w) => w.id)),
    labels: new Set(newLabels.map((l) => l.id)),
  };
}

export function pasteClipboardAction(state: EditorState): boolean {
  const clip = state.clipboard.value;
  if (!clip) return false;
  pasteGeneration++;
  const step = 2 * pasteGeneration;
  pasteClipboardPayload(state, clip, { x: step, y: step });
  return true;
}

export function duplicateSelectionAction(state: EditorState): boolean {
  const clip = buildClipboardFromSelection(state);
  if (!clip) return false;
  pasteClipboardPayload(state, clip, { x: 2, y: 2 });
  return true;
}

export function clampZoom(zoom: number): number {
  return Math.max(0.2, Math.min(5, zoom));
}

export function zoomAtScreenPoint(
  state: EditorState,
  factor: number,
  anchorX: number,
  anchorY: number,
): void {
  const prev = state.viewport.value;
  const nextZoom = clampZoom(prev.zoom * factor);
  const scale = nextZoom / prev.zoom;
  state.viewport.value = {
    x: anchorX - (anchorX - prev.x) * scale,
    y: anchorY - (anchorY - prev.y) * scale,
    zoom: nextZoom,
  };
}

export function resetZoom100(
  state: EditorState,
  width: number,
  height: number,
): void {
  const prev = state.viewport.value;
  const cx = width / 2;
  const cy = height / 2;
  const scale = 1 / prev.zoom;
  state.viewport.value = {
    x: cx - (cx - prev.x) * scale,
    y: cy - (cy - prev.y) * scale,
    zoom: 1,
  };
}

export function fitDiagramToViewport(
  state: EditorState,
  width: number,
  height: number,
): void {
  if (width <= 0 || height <= 0) return;
  const doc = state.doc.value;
  const grid = doc.grid;

  if (
    doc.parts.length === 0 &&
    doc.wires.length === 0 &&
    (doc.labels ?? []).length === 0
  ) {
    state.viewport.value = {
      x: width / 2,
      y: height / 2,
      zoom: 1,
    };
    return;
  }

  const bbox = getDocBBox(doc, getSymbol, 1.5);
  const contentW = Math.max(4, bbox.maxX - bbox.minX + 2) * grid;
  const contentH = Math.max(4, bbox.maxY - bbox.minY + 2) * grid;
  const pad = 40;
  const availW = Math.max(80, width - pad * 2);
  const availH = Math.max(80, height - pad * 2);
  const zoom = clampZoom(Math.min(availW / contentW, availH / contentH, 2));

  const centerWorldX = ((bbox.minX + bbox.maxX) / 2) * grid;
  const centerWorldY = ((bbox.minY + bbox.maxY) / 2) * grid;

  state.viewport.value = {
    x: width / 2 - centerWorldX * zoom,
    y: height / 2 - centerWorldY * zoom,
    zoom,
  };
}

export function getPartHighlightBox(
  partId: string,
  state: EditorState,
): { minX: number; minY: number; maxX: number; maxY: number } | null {
  const part = state.doc.value.parts.find((p) => p.id === partId);
  if (!part) return null;
  return getPartBBox(part, getSymbol(part.type));
}

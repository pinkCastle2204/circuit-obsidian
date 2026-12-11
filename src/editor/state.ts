import { signal, type Signal } from "@preact/signals";
import type { CircuitDoc, Part, Point, TextLabel, Wire } from "../model/types";
import type { RenderStyleOptions } from "../render/theme";
import { HistoryManager, type EditorCommand } from "./history";

export type EditorTool = "select" | "place" | "wire" | "pan" | "text";

export interface SelectionState {
  parts: Set<string>;
  wires: Set<string>;
  labels: Set<string>;
}

export interface EditorViewport {
  x: number;
  y: number;
  zoom: number;
}

export interface ClipboardData {
  parts: Part[];
  wires: Wire[];
  labels: TextLabel[];
  anchor: Point;
}

export interface WireDraftState {
  from: { part: string; pin: string } | Point;
  via: Point[];
  previewEnd: Point | null;
  hoverPin: { partId: string; pinId: string; x: number; y: number } | null;
  hoverWirePt: Point | null;
}

export interface EditorState {
  doc: Signal<CircuitDoc>;
  selection: Signal<SelectionState>;
  tool: Signal<EditorTool>;
  armedSymbol: Signal<string | null>;
  placeRotation: Signal<0 | 90 | 180 | 270>;
  viewport: Signal<EditorViewport>;
  cursorGrid: Signal<Point | null>;
  snapEnabled: Signal<boolean>;
  showDrc: Signal<boolean>;
  paletteSearch: Signal<string>;
  paletteOpen: Signal<boolean>;
  propertiesOpen: Signal<boolean>;
  helpOpen: Signal<boolean>;
  inlineEditPartId: Signal<string | null>;
  inlineEditLabelId: Signal<string | null>;
  marqueeRect: Signal<{
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
  } | null>;
  ghostPos: Signal<Point | null>;
  wireDraft: Signal<WireDraftState | null>;
  hoverPin: Signal<{
    partId: string;
    pinId: string;
    x: number;
    y: number;
  } | null>;
  hoverWirePt: Signal<Point | null>;
  dirty: Signal<boolean>;
  canUndo: Signal<boolean>;
  canRedo: Signal<boolean>;
  clipboard: Signal<ClipboardData | null>;
  styleOptions: Signal<RenderStyleOptions>;
  history: HistoryManager;
}

export function emptySelection(): SelectionState {
  return {
    parts: new Set(),
    wires: new Set(),
    labels: new Set(),
  };
}

export function selectionCount(sel: SelectionState): number {
  return sel.parts.size + sel.wires.size + sel.labels.size;
}

export function createEditorState(
  initialDoc: CircuitDoc,
  opts: {
    snapEnabled: boolean;
    showDrc: boolean;
    styleOptions: RenderStyleOptions;
    isMobile: boolean;
  },
): EditorState {
  return {
    doc: signal(initialDoc),
    selection: signal(emptySelection()),
    tool: signal<EditorTool>("select"),
    armedSymbol: signal<string | null>(null),
    placeRotation: signal<0 | 90 | 180 | 270>(0),
    viewport: signal<EditorViewport>(
      initialDoc.view ? { ...initialDoc.view } : { x: 0, y: 0, zoom: 1 },
    ),
    cursorGrid: signal<Point | null>(null),
    snapEnabled: signal<boolean>(opts.snapEnabled),
    showDrc: signal<boolean>(opts.showDrc),
    paletteSearch: signal<string>(""),
    paletteOpen: signal<boolean>(!opts.isMobile),
    propertiesOpen: signal<boolean>(!opts.isMobile),
    helpOpen: signal<boolean>(false),
    inlineEditPartId: signal<string | null>(null),
    inlineEditLabelId: signal<string | null>(null),
    marqueeRect: signal(null),
    ghostPos: signal<Point | null>(null),
    wireDraft: signal<WireDraftState | null>(null),
    hoverPin: signal(null),
    hoverWirePt: signal<Point | null>(null),
    dirty: signal<boolean>(false),
    canUndo: signal<boolean>(false),
    canRedo: signal<boolean>(false),
    clipboard: signal<ClipboardData | null>(null),
    styleOptions: signal<RenderStyleOptions>(opts.styleOptions),
    history: new HistoryManager(),
  };
}

export function applyEditorCommand(
  state: EditorState,
  command: EditorCommand,
): void {
  state.doc.value = state.history.execute(state.doc.value, command);
  state.dirty.value = true;
  state.canUndo.value = state.history.canUndo;
  state.canRedo.value = state.history.canRedo;
}

export function undoEditor(state: EditorState): boolean {
  const res = state.history.undo(state.doc.value);
  if (!res.changed) return false;
  state.doc.value = res.doc;
  state.dirty.value = true;
  state.canUndo.value = state.history.canUndo;
  state.canRedo.value = state.history.canRedo;
  pruneSelection(state);
  return true;
}

export function redoEditor(state: EditorState): boolean {
  const res = state.history.redo(state.doc.value);
  if (!res.changed) return false;
  state.doc.value = res.doc;
  state.dirty.value = true;
  state.canUndo.value = state.history.canUndo;
  state.canRedo.value = state.history.canRedo;
  pruneSelection(state);
  return true;
}

function pruneSelection(state: EditorState): void {
  const doc = state.doc.value;
  const pIds = new Set(doc.parts.map((p) => p.id));
  const wIds = new Set(doc.wires.map((w) => w.id));
  const lIds = new Set((doc.labels ?? []).map((l) => l.id));
  const cur = state.selection.value;
  state.selection.value = {
    parts: new Set([...cur.parts].filter((id) => pIds.has(id))),
    wires: new Set([...cur.wires].filter((id) => wIds.has(id))),
    labels: new Set([...cur.labels].filter((id) => lIds.has(id))),
  };
}

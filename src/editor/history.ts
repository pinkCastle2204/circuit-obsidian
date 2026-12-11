import { resolvePinWorld } from "../geometry/transform";
import { cloneCircuitDoc } from "../model/serialize";
import {
  isPinRef,
  type CircuitDoc,
  type Part,
  type Point,
  type Rotation,
  type TextLabel,
  type Wire,
  type WireEndpoint,
} from "../model/types";
import { getSymbol } from "../symbols";

export interface EditorCommand {
  readonly label: string;
  readonly mergeKey?: string;
  execute(doc: CircuitDoc): CircuitDoc;
  undo(doc: CircuitDoc): CircuitDoc;
  merge?(next: EditorCommand): EditorCommand | null;
}

export interface SelectionSnapshot {
  parts: string[];
  wires: string[];
  labels: string[];
}

function normZero(n: number): number {
  return n === 0 ? 0 : n;
}

function rotatePointAround(
  pt: Point,
  center: Point,
  deltaRot: 90 | 270,
): Point {
  const dx = pt.x - center.x;
  const dy = pt.y - center.y;
  if (deltaRot === 90) {
    return { x: normZero(center.x - dy), y: normZero(center.y + dx) };
  }
  return { x: normZero(center.x + dy), y: normZero(center.y - dx) };
}

function shiftEndpoint(ep: WireEndpoint, dx: number, dy: number): WireEndpoint {
  if (isPinRef(ep)) return ep;
  return { ...ep, x: normZero(ep.x + dx), y: normZero(ep.y + dy) };
}

export class AddPartCommand implements EditorCommand {
  readonly label = "Add part";
  constructor(private readonly part: Part) {}

  execute(doc: CircuitDoc): CircuitDoc {
    return {
      ...doc,
      parts: [...doc.parts, { ...this.part }],
    };
  }

  undo(doc: CircuitDoc): CircuitDoc {
    return {
      ...doc,
      parts: doc.parts.filter((p) => p.id !== this.part.id),
    };
  }
}

export class MoveSelectionCommand implements EditorCommand {
  readonly label = "Move selection";
  readonly mergeKey?: string;

  constructor(
    private readonly partIds: ReadonlyArray<string>,
    private readonly wireIds: ReadonlyArray<string>,
    private readonly labelIds: ReadonlyArray<string>,
    readonly dx: number,
    readonly dy: number,
    dragId?: string,
  ) {
    this.mergeKey = dragId ? `move:${dragId}` : undefined;
  }

  private applyShift(doc: CircuitDoc, dx: number, dy: number): CircuitDoc {
    const pSet = new Set(this.partIds);
    const wSet = new Set(this.wireIds);
    const lSet = new Set(this.labelIds);

    const parts = doc.parts.map((p) =>
      pSet.has(p.id)
        ? { ...p, x: normZero(p.x + dx), y: normZero(p.y + dy) }
        : p,
    );

    const wires = doc.wires.map((w) => {
      const fromAttached = isPinRef(w.from) && pSet.has(w.from.part);
      const toAttached = isPinRef(w.to) && pSet.has(w.to.part);
      const selected = wSet.has(w.id);

      if (!selected && !fromAttached && !toAttached) return w;

      const nextFrom =
        selected && !isPinRef(w.from) ? shiftEndpoint(w.from, dx, dy) : w.from;
      const nextTo =
        selected && !isPinRef(w.to) ? shiftEndpoint(w.to, dx, dy) : w.to;

      const shouldShiftVia =
        selected ||
        (fromAttached && toAttached) ||
        (fromAttached && !isPinRef(w.to) && selected);
      const nextVia =
        w.via && shouldShiftVia
          ? w.via.map((v) => ({
              ...v,
              x: normZero(v.x + dx),
              y: normZero(v.y + dy),
            }))
          : w.via;

      return {
        ...w,
        from: nextFrom,
        to: nextTo,
        ...(nextVia !== undefined ? { via: nextVia } : {}),
      };
    });

    const labels = doc.labels?.map((l) =>
      lSet.has(l.id)
        ? { ...l, x: normZero(l.x + dx), y: normZero(l.y + dy) }
        : l,
    );

    return {
      ...doc,
      parts,
      wires,
      ...(labels !== undefined ? { labels } : {}),
    };
  }

  execute(doc: CircuitDoc): CircuitDoc {
    return this.applyShift(doc, this.dx, this.dy);
  }

  undo(doc: CircuitDoc): CircuitDoc {
    return this.applyShift(doc, -this.dx, -this.dy);
  }

  merge(next: EditorCommand): EditorCommand | null {
    if (
      next instanceof MoveSelectionCommand &&
      this.mergeKey &&
      next.mergeKey === this.mergeKey
    ) {
      return new MoveSelectionCommand(
        this.partIds,
        this.wireIds,
        this.labelIds,
        this.dx + next.dx,
        this.dy + next.dy,
        this.mergeKey.slice("move:".length),
      );
    }
    return null;
  }
}

export class RotateSelectionCommand implements EditorCommand {
  readonly label = "Rotate selection";
  private readonly center: Point;

  constructor(
    private readonly partIds: ReadonlyArray<string>,
    private readonly wireIds: ReadonlyArray<string>,
    private readonly labelIds: ReadonlyArray<string>,
    private readonly deltaRot: 90 | 270,
    center: Point,
  ) {
    this.center = { x: center.x, y: center.y };
  }

  private applyRotation(doc: CircuitDoc, step: 90 | 270): CircuitDoc {
    const pSet = new Set(this.partIds);
    const wSet = new Set(this.wireIds);
    const lSet = new Set(this.labelIds);

    const parts = doc.parts.map((p) => {
      if (!pSet.has(p.id)) return p;
      const pos = rotatePointAround({ x: p.x, y: p.y }, this.center, step);
      return {
        ...p,
        x: pos.x,
        y: pos.y,
        rot: ((p.rot + step) % 360) as Rotation,
      };
    });

    const wires = doc.wires.map((w) => {
      if (!wSet.has(w.id)) return w;
      return {
        ...w,
        from: isPinRef(w.from)
          ? w.from
          : { ...w.from, ...rotatePointAround(w.from, this.center, step) },
        to: isPinRef(w.to)
          ? w.to
          : { ...w.to, ...rotatePointAround(w.to, this.center, step) },
        ...(w.via
          ? {
              via: w.via.map((v) => ({
                ...v,
                ...rotatePointAround(v, this.center, step),
              })),
            }
          : {}),
      };
    });

    const labels = doc.labels?.map((l) => {
      if (!lSet.has(l.id)) return l;
      const pos = rotatePointAround({ x: l.x, y: l.y }, this.center, step);
      return {
        ...l,
        x: pos.x,
        y: pos.y,
      };
    });

    return {
      ...doc,
      parts,
      wires,
      ...(labels !== undefined ? { labels } : {}),
    };
  }

  execute(doc: CircuitDoc): CircuitDoc {
    return this.applyRotation(doc, this.deltaRot);
  }

  undo(doc: CircuitDoc): CircuitDoc {
    return this.applyRotation(doc, this.deltaRot === 90 ? 270 : 90);
  }
}

export class FlipSelectionCommand implements EditorCommand {
  readonly label = "Flip selection";

  constructor(
    private readonly partIds: ReadonlyArray<string>,
    private readonly wireIds: ReadonlyArray<string>,
    private readonly labelIds: ReadonlyArray<string>,
    private readonly centerX: number,
  ) {}

  private applyFlip(doc: CircuitDoc): CircuitDoc {
    const pSet = new Set(this.partIds);
    const wSet = new Set(this.wireIds);
    const lSet = new Set(this.labelIds);

    const mirrorX = (x: number) => normZero(2 * this.centerX - x);

    const parts = doc.parts.map((p) => {
      if (!pSet.has(p.id)) return p;
      const newRot = ((360 - p.rot) % 360) as Rotation;
      const newFlip = !p.flip;
      const updated: Part = {
        ...p,
        x: mirrorX(p.x),
        rot: newRot,
      };
      if (newFlip) {
        updated.flip = true;
      } else {
        delete updated.flip;
      }
      return updated;
    });

    const wires = doc.wires.map((w) => {
      if (!wSet.has(w.id)) return w;
      return {
        ...w,
        from: isPinRef(w.from) ? w.from : { ...w.from, x: mirrorX(w.from.x) },
        to: isPinRef(w.to) ? w.to : { ...w.to, x: mirrorX(w.to.x) },
        ...(w.via
          ? { via: w.via.map((v) => ({ ...v, x: mirrorX(v.x) })) }
          : {}),
      };
    });

    const labels = doc.labels?.map((l) =>
      lSet.has(l.id) ? { ...l, x: mirrorX(l.x) } : l,
    );

    return {
      ...doc,
      parts,
      wires,
      ...(labels !== undefined ? { labels } : {}),
    };
  }

  execute(doc: CircuitDoc): CircuitDoc {
    return this.applyFlip(doc);
  }

  undo(doc: CircuitDoc): CircuitDoc {
    return this.applyFlip(doc);
  }
}

export class EditPartCommand implements EditorCommand {
  readonly label = "Edit component";
  readonly mergeKey?: string;

  constructor(
    private readonly before: Part,
    private readonly after: Part,
    mergeField?: string,
  ) {
    this.mergeKey = mergeField
      ? `editPart:${before.id}:${mergeField}`
      : undefined;
  }

  execute(doc: CircuitDoc): CircuitDoc {
    return {
      ...doc,
      parts: doc.parts.map((p) =>
        p.id === this.after.id ? { ...this.after } : p,
      ),
    };
  }

  undo(doc: CircuitDoc): CircuitDoc {
    return {
      ...doc,
      parts: doc.parts.map((p) =>
        p.id === this.before.id ? { ...this.before } : p,
      ),
    };
  }

  merge(next: EditorCommand): EditorCommand | null {
    if (
      next instanceof EditPartCommand &&
      this.mergeKey &&
      next.mergeKey === this.mergeKey
    ) {
      return new EditPartCommand(
        this.before,
        next.after,
        this.mergeKey.split(":")[2],
      );
    }
    return null;
  }
}

export class DeleteSelectionCommand implements EditorCommand {
  readonly label = "Delete selection";
  private snapshotBefore: CircuitDoc | null = null;

  constructor(
    private readonly partIds: ReadonlyArray<string>,
    private readonly wireIds: ReadonlyArray<string>,
    private readonly labelIds: ReadonlyArray<string>,
  ) {}

  execute(doc: CircuitDoc): CircuitDoc {
    this.snapshotBefore = cloneCircuitDoc(doc);
    const pSet = new Set(this.partIds);
    const wSet = new Set(this.wireIds);
    const lSet = new Set(this.labelIds);
    const partsById = new Map(doc.parts.map((p) => [p.id, p]));

    const parts = doc.parts.filter((p) => !pSet.has(p.id));
    const wires: Wire[] = [];
    for (const w of doc.wires) {
      if (wSet.has(w.id)) continue;
      let from = w.from;
      let to = w.to;
      // Detach pin refs of deleted parts into static world points so no dangling refs remain
      if (isPinRef(from) && pSet.has(from.part)) {
        const pin = resolvePinWorld(from, partsById, getSymbol);
        if (!pin) continue;
        from = { x: pin.x, y: pin.y };
      }
      if (isPinRef(to) && pSet.has(to.part)) {
        const pin = resolvePinWorld(to, partsById, getSymbol);
        if (!pin) continue;
        to = { x: pin.x, y: pin.y };
      }
      wires.push({ ...w, from, to });
    }

    const labels = doc.labels?.filter((l) => !lSet.has(l.id));
    const next: CircuitDoc = {
      ...doc,
      parts,
      wires,
    };
    if (labels && labels.length > 0) {
      next.labels = labels;
    } else {
      delete next.labels;
    }
    return next;
  }

  undo(doc: CircuitDoc): CircuitDoc {
    if (this.snapshotBefore) {
      return cloneCircuitDoc(this.snapshotBefore);
    }
    return doc;
  }
}

export class AddWireCommand implements EditorCommand {
  readonly label = "Add wire";
  constructor(private readonly wire: Wire) {}

  execute(doc: CircuitDoc): CircuitDoc {
    return {
      ...doc,
      wires: [...doc.wires, { ...this.wire }],
    };
  }

  undo(doc: CircuitDoc): CircuitDoc {
    return {
      ...doc,
      wires: doc.wires.filter((w) => w.id !== this.wire.id),
    };
  }
}

export class UpdateWireCommand implements EditorCommand {
  readonly label = "Update wire";
  readonly mergeKey?: string;

  constructor(
    private readonly before: Wire,
    private readonly after: Wire,
    mergeKey?: string,
  ) {
    this.mergeKey = mergeKey;
  }

  execute(doc: CircuitDoc): CircuitDoc {
    return {
      ...doc,
      wires: doc.wires.map((w) =>
        w.id === this.after.id ? { ...this.after } : w,
      ),
    };
  }

  undo(doc: CircuitDoc): CircuitDoc {
    return {
      ...doc,
      wires: doc.wires.map((w) =>
        w.id === this.before.id ? { ...this.before } : w,
      ),
    };
  }

  merge(next: EditorCommand): EditorCommand | null {
    if (
      next instanceof UpdateWireCommand &&
      this.mergeKey &&
      next.mergeKey === this.mergeKey
    ) {
      return new UpdateWireCommand(this.before, next.after, this.mergeKey);
    }
    return null;
  }
}

export class AddLabelCommand implements EditorCommand {
  readonly label = "Add label";
  constructor(private readonly textLabel: TextLabel) {}

  execute(doc: CircuitDoc): CircuitDoc {
    return {
      ...doc,
      labels: [...(doc.labels ?? []), { ...this.textLabel }],
    };
  }

  undo(doc: CircuitDoc): CircuitDoc {
    const remaining = (doc.labels ?? []).filter(
      (l) => l.id !== this.textLabel.id,
    );
    const out: CircuitDoc = { ...doc };
    if (remaining.length > 0) {
      out.labels = remaining;
    } else {
      delete out.labels;
    }
    return out;
  }
}

export class EditLabelCommand implements EditorCommand {
  readonly label = "Edit label";
  readonly mergeKey?: string;

  constructor(
    private readonly before: TextLabel,
    private readonly after: TextLabel,
    mergeField?: string,
  ) {
    this.mergeKey = mergeField
      ? `editLabel:${before.id}:${mergeField}`
      : undefined;
  }

  execute(doc: CircuitDoc): CircuitDoc {
    return {
      ...doc,
      labels: (doc.labels ?? []).map((l) =>
        l.id === this.after.id ? { ...this.after } : l,
      ),
    };
  }

  undo(doc: CircuitDoc): CircuitDoc {
    return {
      ...doc,
      labels: (doc.labels ?? []).map((l) =>
        l.id === this.before.id ? { ...this.before } : l,
      ),
    };
  }

  merge(next: EditorCommand): EditorCommand | null {
    if (
      next instanceof EditLabelCommand &&
      this.mergeKey &&
      next.mergeKey === this.mergeKey
    ) {
      return new EditLabelCommand(
        this.before,
        next.after,
        this.mergeKey.split(":")[2],
      );
    }
    return null;
  }
}

export class UpdateDocGridCommand implements EditorCommand {
  readonly label = "Change grid size";
  constructor(
    private readonly beforeGrid: number,
    private readonly afterGrid: number,
  ) {}

  execute(doc: CircuitDoc): CircuitDoc {
    return { ...doc, grid: this.afterGrid };
  }

  undo(doc: CircuitDoc): CircuitDoc {
    return { ...doc, grid: this.beforeGrid };
  }
}

export class PasteItemsCommand implements EditorCommand {
  readonly label = "Paste";

  constructor(
    private readonly parts: ReadonlyArray<Part>,
    private readonly wires: ReadonlyArray<Wire>,
    private readonly labels: ReadonlyArray<TextLabel>,
  ) {}

  execute(doc: CircuitDoc): CircuitDoc {
    const out: CircuitDoc = {
      ...doc,
      parts: [...doc.parts, ...this.parts.map((p) => ({ ...p }))],
      wires: [...doc.wires, ...this.wires.map((w) => ({ ...w }))],
    };
    const mergedLabels = [
      ...(doc.labels ?? []),
      ...this.labels.map((l) => ({ ...l })),
    ];
    if (mergedLabels.length > 0) {
      out.labels = mergedLabels;
    }
    return out;
  }

  undo(doc: CircuitDoc): CircuitDoc {
    const pSet = new Set(this.parts.map((p) => p.id));
    const wSet = new Set(this.wires.map((w) => w.id));
    const lSet = new Set(this.labels.map((l) => l.id));
    const remainingLabels = (doc.labels ?? []).filter((l) => !lSet.has(l.id));
    const out: CircuitDoc = {
      ...doc,
      parts: doc.parts.filter((p) => !pSet.has(p.id)),
      wires: doc.wires.filter((w) => !wSet.has(w.id)),
    };
    if (remainingLabels.length > 0) {
      out.labels = remainingLabels;
    } else {
      delete out.labels;
    }
    return out;
  }
}

export class HistoryManager {
  private undoStack: EditorCommand[] = [];
  private redoStack: EditorCommand[] = [];
  private lastTimestamp = 0;

  constructor(
    private readonly maxDepth = 200,
    private readonly coalesceWindowMs = 600,
  ) {}

  get canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  get canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  execute(
    doc: CircuitDoc,
    command: EditorCommand,
    now = Date.now(),
  ): CircuitDoc {
    const nextDoc = command.execute(doc);
    const prev = this.undoStack[this.undoStack.length - 1];

    if (
      prev &&
      prev.mergeKey &&
      command.mergeKey === prev.mergeKey &&
      now - this.lastTimestamp <= this.coalesceWindowMs &&
      prev.merge
    ) {
      const merged = prev.merge(command);
      if (merged) {
        this.undoStack[this.undoStack.length - 1] = merged;
        this.redoStack = [];
        this.lastTimestamp = now;
        return nextDoc;
      }
    }

    this.undoStack.push(command);
    if (this.undoStack.length > this.maxDepth) {
      this.undoStack.shift();
    }
    this.redoStack = [];
    this.lastTimestamp = now;
    return nextDoc;
  }

  undo(doc: CircuitDoc): { doc: CircuitDoc; changed: boolean } {
    const cmd = this.undoStack.pop();
    if (!cmd) return { doc, changed: false };
    const nextDoc = cmd.undo(doc);
    this.redoStack.push(cmd);
    this.lastTimestamp = 0;
    return { doc: nextDoc, changed: true };
  }

  redo(doc: CircuitDoc): { doc: CircuitDoc; changed: boolean } {
    const cmd = this.redoStack.pop();
    if (!cmd) return { doc, changed: false };
    const nextDoc = cmd.execute(doc);
    this.undoStack.push(cmd);
    this.lastTimestamp = 0;
    return { doc: nextDoc, changed: true };
  }

  clear(): void {
    this.undoStack = [];
    this.redoStack = [];
    this.lastTimestamp = 0;
  }
}

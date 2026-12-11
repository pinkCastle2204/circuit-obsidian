import {
  hitTestLabel,
  hitTestPart,
  hitTestPin,
  hitTestWire,
  labelsInRect,
  partsInRect,
  wiresInRect,
} from "../../geometry/hit-test";
import { snapPoint } from "../../geometry/transform";
import type { Point, Wire } from "../../model/types";
import { routeAllWires } from "../../render/junctions";
import { getSymbol } from "../../symbols";
import { MoveSelectionCommand, UpdateWireCommand } from "../history";
import {
  applyEditorCommand,
  emptySelection,
  selectionCount,
  type EditorState,
  type SelectionState,
} from "../state";
import type { EditorToolHandler, ToolPointerEvent } from "./types";

interface DragSession {
  mode: "move" | "marquee" | "via";
  startWorld: Point;
  startSnapped: Point;
  appliedDx: number;
  appliedDy: number;
  dragId: string;
  baseSelection: SelectionState;
  viaTarget?: { wire: Wire; viaIndex: number };
}

let dragSession: DragSession | null = null;
let dragSeq = 0;

function cloneSelection(sel: SelectionState): SelectionState {
  return {
    parts: new Set(sel.parts),
    wires: new Set(sel.wires),
    labels: new Set(sel.labels),
  };
}

export const selectToolHandler: EditorToolHandler = {
  onPointerDown(state: EditorState, evt: ToolPointerEvent) {
    if (evt.button !== 0) return;

    const doc = state.doc.value;
    const partsById = new Map(doc.parts.map((p) => [p.id, p]));
    const routed = routeAllWires(doc, partsById, getSymbol);

    const curSel = state.selection.value;

    // Check if grabbing a via handle on a single selected wire
    if (curSel.wires.size === 1) {
      const selWireId = Array.from(curSel.wires)[0];
      const selWire = doc.wires.find((w) => w.id === selWireId);
      if (selWire?.via) {
        const viaIdx = selWire.via.findIndex(
          (v) => Math.hypot(evt.worldPt.x - v.x, evt.worldPt.y - v.y) <= 0.45,
        );
        if (viaIdx !== -1) {
          dragSession = {
            mode: "via",
            startWorld: evt.worldPt,
            startSnapped: evt.snappedPt,
            appliedDx: 0,
            appliedDy: 0,
            dragId: `via_${++dragSeq}`,
            baseSelection: curSel,
            viaTarget: { wire: selWire, viaIndex: viaIdx },
          };
          return;
        }
      }
    }

    const hitPart = hitTestPart(evt.worldPt, doc, getSymbol);
    const hitLabel = hitPart ? null : hitTestLabel(evt.worldPt, doc);
    const hitWire =
      hitPart || hitLabel ? null : hitTestWire(evt.worldPt, routed);

    if (hitPart || hitLabel || hitWire) {
      let nextSel = cloneSelection(curSel);

      if (hitPart) {
        if (evt.shiftKey) {
          if (nextSel.parts.has(hitPart.id)) nextSel.parts.delete(hitPart.id);
          else nextSel.parts.add(hitPart.id);
        } else if (!nextSel.parts.has(hitPart.id)) {
          nextSel = emptySelection();
          nextSel.parts.add(hitPart.id);
        }
      } else if (hitLabel) {
        if (evt.shiftKey) {
          if (nextSel.labels.has(hitLabel.id))
            nextSel.labels.delete(hitLabel.id);
          else nextSel.labels.add(hitLabel.id);
        } else if (!nextSel.labels.has(hitLabel.id)) {
          nextSel = emptySelection();
          nextSel.labels.add(hitLabel.id);
        }
      } else if (hitWire) {
        if (evt.shiftKey) {
          if (nextSel.wires.has(hitWire.wire.id))
            nextSel.wires.delete(hitWire.wire.id);
          else nextSel.wires.add(hitWire.wire.id);
        } else if (!nextSel.wires.has(hitWire.wire.id)) {
          nextSel = emptySelection();
          nextSel.wires.add(hitWire.wire.id);
        }
      }

      state.selection.value = nextSel;

      if (selectionCount(nextSel) > 0) {
        dragSession = {
          mode: "move",
          startWorld: evt.worldPt,
          startSnapped: evt.snappedPt,
          appliedDx: 0,
          appliedDy: 0,
          dragId: `drag_${++dragSeq}`,
          baseSelection: nextSel,
        };
      }
      return;
    }

    // Clicked empty canvas -> marquee rubber-band select
    const base = evt.shiftKey ? cloneSelection(curSel) : emptySelection();
    if (!evt.shiftKey) {
      state.selection.value = emptySelection();
    }
    dragSession = {
      mode: "marquee",
      startWorld: evt.worldPt,
      startSnapped: evt.snappedPt,
      appliedDx: 0,
      appliedDy: 0,
      dragId: `marquee_${++dragSeq}`,
      baseSelection: base,
    };
    state.marqueeRect.value = {
      minX: evt.worldPt.x,
      minY: evt.worldPt.y,
      maxX: evt.worldPt.x,
      maxY: evt.worldPt.y,
    };
  },

  onPointerMove(state: EditorState, evt: ToolPointerEvent) {
    if (!dragSession) {
      const pinHit = hitTestPin(evt.worldPt, state.doc.value, getSymbol, 0.55);
      state.hoverPin.value = pinHit
        ? {
            partId: pinHit.part.id,
            pinId: pinHit.pin.id,
            x: pinHit.pin.x,
            y: pinHit.pin.y,
          }
        : null;
      return;
    }

    if (dragSession.mode === "via" && dragSession.viaTarget) {
      const { wire, viaIndex } = dragSession.viaTarget;
      const latest = state.doc.value.wires.find((w) => w.id === wire.id);
      if (!latest?.via) return;
      const targetPt = evt.snappedPt;
      const curPt = latest.via[viaIndex];
      if (curPt && curPt.x === targetPt.x && curPt.y === targetPt.y) return;
      const nextVia = latest.via.map((v, i) =>
        i === viaIndex ? { x: targetPt.x, y: targetPt.y } : v,
      );
      applyEditorCommand(
        state,
        new UpdateWireCommand(
          latest,
          { ...latest, via: nextVia },
          dragSession.dragId,
        ),
      );
      return;
    }

    if (dragSession.mode === "move") {
      const targetPt = state.snapEnabled.value
        ? snapPoint(evt.worldPt, true)
        : evt.worldPt;
      const basePt = state.snapEnabled.value
        ? dragSession.startSnapped
        : dragSession.startWorld;
      const totalDx = targetPt.x - basePt.x;
      const totalDy = targetPt.y - basePt.y;
      const stepDx = totalDx - dragSession.appliedDx;
      const stepDy = totalDy - dragSession.appliedDy;

      if (stepDx === 0 && stepDy === 0) return;

      const sel = state.selection.value;
      applyEditorCommand(
        state,
        new MoveSelectionCommand(
          [...sel.parts],
          [...sel.wires],
          [...sel.labels],
          stepDx,
          stepDy,
          dragSession.dragId,
        ),
      );
      dragSession.appliedDx = totalDx;
      dragSession.appliedDy = totalDy;
      return;
    }

    if (dragSession.mode === "marquee") {
      const rect = {
        minX: Math.min(dragSession.startWorld.x, evt.worldPt.x),
        minY: Math.min(dragSession.startWorld.y, evt.worldPt.y),
        maxX: Math.max(dragSession.startWorld.x, evt.worldPt.x),
        maxY: Math.max(dragSession.startWorld.y, evt.worldPt.y),
      };
      state.marqueeRect.value = rect;

      const doc = state.doc.value;
      const partsById = new Map(doc.parts.map((p) => [p.id, p]));
      const routed = routeAllWires(doc, partsById, getSymbol);

      const nextSel = cloneSelection(dragSession.baseSelection);
      for (const p of partsInRect(rect, doc, getSymbol))
        nextSel.parts.add(p.id);
      for (const w of wiresInRect(rect, routed)) nextSel.wires.add(w.id);
      for (const l of labelsInRect(rect, doc)) nextSel.labels.add(l.id);
      state.selection.value = nextSel;
    }
  },

  onPointerUp(state: EditorState) {
    if (!dragSession) return;
    if (dragSession.mode === "marquee") {
      state.marqueeRect.value = null;
    }
    dragSession = null;
  },

  onDoubleClick(state: EditorState, evt: ToolPointerEvent) {
    const doc = state.doc.value;
    const hitPart = hitTestPart(evt.worldPt, doc, getSymbol);
    if (hitPart) {
      state.inlineEditPartId.value = hitPart.id;
      return;
    }
    const hitLabel = hitTestLabel(evt.worldPt, doc);
    if (hitLabel) {
      state.inlineEditLabelId.value = hitLabel.id;
    }
  },

  onCancel(state: EditorState) {
    dragSession = null;
    state.marqueeRect.value = null;
    state.inlineEditPartId.value = null;
    state.inlineEditLabelId.value = null;
  },
};

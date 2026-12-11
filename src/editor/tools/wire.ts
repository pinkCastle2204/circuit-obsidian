import { hitTestPin, hitTestWire } from "../../geometry/hit-test";
import { snapValue } from "../../geometry/transform";
import { nextWireId } from "../../model/ids";
import {
  isPinRef,
  type Point,
  type Wire,
  type WireEndpoint,
} from "../../model/types";
import { routeAllWires, type RoutedWire } from "../../render/junctions";
import { getSymbol } from "../../symbols";
import { AddWireCommand } from "../history";
import { applyEditorCommand, type EditorState } from "../state";
import type { EditorToolHandler, ToolPointerEvent } from "./types";

interface SnapTarget {
  endpoint: WireEndpoint;
  point: Point;
  kind: "pin" | "wire" | "grid";
  hoverPin: { partId: string; pinId: string; x: number; y: number } | null;
  hoverWirePt: Point | null;
}

let dragPressOrigin: Point | null = null;
let dragDidMove = false;

function snapPointToWireSegment(
  closest: Point,
  routed: RoutedWire,
  segmentIndex: number,
): Point {
  const a = routed.points[segmentIndex];
  const b = routed.points[segmentIndex + 1];
  if (!a || !b) {
    return { x: snapValue(closest.x, 1), y: snapValue(closest.y, 1) };
  }
  if (a.y === b.y) {
    const minX = Math.min(a.x, b.x);
    const maxX = Math.max(a.x, b.x);
    const x = Math.max(minX, Math.min(maxX, snapValue(closest.x, 1)));
    return { x, y: a.y };
  }
  const minY = Math.min(a.y, b.y);
  const maxY = Math.max(a.y, b.y);
  const y = Math.max(minY, Math.min(maxY, snapValue(closest.y, 1)));
  return { x: a.x, y };
}

function resolveSnapTarget(
  state: EditorState,
  evt: ToolPointerEvent,
): SnapTarget {
  const doc = state.doc.value;
  const pinHit = hitTestPin(evt.worldPt, doc, getSymbol, 0.65);
  if (pinHit) {
    const point = { x: pinHit.pin.x, y: pinHit.pin.y };
    return {
      endpoint: { part: pinHit.part.id, pin: pinHit.pin.id },
      point,
      kind: "pin",
      hoverPin: {
        partId: pinHit.part.id,
        pinId: pinHit.pin.id,
        x: pinHit.pin.x,
        y: pinHit.pin.y,
      },
      hoverWirePt: null,
    };
  }

  const partsById = new Map(doc.parts.map((p) => [p.id, p]));
  const routed = routeAllWires(doc, partsById, getSymbol);
  const wireHit = hitTestWire(evt.worldPt, routed, 0.45);
  if (wireHit) {
    const matchedRouted = routed.find((r) => r.wire.id === wireHit.wire.id);
    const snappedOnWire = matchedRouted
      ? snapPointToWireSegment(
          wireHit.closest,
          matchedRouted,
          wireHit.segmentIndex,
        )
      : evt.snappedPt;
    return {
      endpoint: snappedOnWire,
      point: snappedOnWire,
      kind: "wire",
      hoverPin: null,
      hoverWirePt: snappedOnWire,
    };
  }

  return {
    endpoint: evt.snappedPt,
    point: evt.snappedPt,
    kind: "grid",
    hoverPin: null,
    hoverWirePt: null,
  };
}

function sameEndpoint(a: WireEndpoint, b: WireEndpoint): boolean {
  if (isPinRef(a) && isPinRef(b)) {
    return a.part === b.part && a.pin === b.pin;
  }
  if (!isPinRef(a) && !isPinRef(b)) {
    return a.x === b.x && a.y === b.y;
  }
  return false;
}

function commitDraftWire(
  state: EditorState,
  from: WireEndpoint,
  to: WireEndpoint,
  via: Point[],
): void {
  if (sameEndpoint(from, to) && via.length === 0) {
    state.wireDraft.value = null;
    return;
  }
  const doc = state.doc.value;
  const wire: Wire = {
    id: nextWireId(doc),
    from,
    to,
    ...(via.length > 0 ? { via: via.map((p) => ({ x: p.x, y: p.y })) } : {}),
  };
  applyEditorCommand(state, new AddWireCommand(wire));
  state.wireDraft.value = null;
  dragPressOrigin = null;
  dragDidMove = false;
}

export const wireToolHandler: EditorToolHandler = {
  onPointerMove(state: EditorState, evt: ToolPointerEvent) {
    const target = resolveSnapTarget(state, evt);
    state.hoverPin.value = target.hoverPin;
    state.hoverWirePt.value = target.hoverWirePt;

    if (dragPressOrigin) {
      const dist = Math.hypot(
        target.point.x - dragPressOrigin.x,
        target.point.y - dragPressOrigin.y,
      );
      if (dist >= 1) {
        dragDidMove = true;
      }
    }

    const draft = state.wireDraft.value;
    if (draft) {
      state.wireDraft.value = {
        ...draft,
        previewEnd: target.point,
        hoverPin: target.hoverPin,
        hoverWirePt: target.hoverWirePt,
      };
    }
  },

  onPointerDown(state: EditorState, evt: ToolPointerEvent) {
    if (evt.button === 2) {
      if (state.wireDraft.value) {
        state.wireDraft.value = null;
        dragPressOrigin = null;
        dragDidMove = false;
      } else {
        this.onCancel?.(state);
      }
      return;
    }
    if (evt.button !== 0) return;

    const target = resolveSnapTarget(state, evt);
    state.hoverPin.value = target.hoverPin;
    state.hoverWirePt.value = target.hoverWirePt;

    const draft = state.wireDraft.value;
    if (!draft) {
      dragPressOrigin = target.point;
      dragDidMove = false;
      state.wireDraft.value = {
        from: target.endpoint,
        via: [],
        previewEnd: target.point,
        hoverPin: target.hoverPin,
        hoverWirePt: target.hoverWirePt,
      };
      return;
    }

    // Active draft: pin or existing wire completes immediately
    if (target.kind === "pin" || target.kind === "wire") {
      commitDraftWire(state, draft.from, target.endpoint, draft.via);
      return;
    }

    // Clicking the same last bend point twice finishes wire on empty grid point
    const lastVia = draft.via[draft.via.length - 1];
    if (
      lastVia &&
      lastVia.x === target.point.x &&
      lastVia.y === target.point.y
    ) {
      commitDraftWire(state, draft.from, target.point, draft.via.slice(0, -1));
      return;
    }

    // If clicking back on start point with no bends, cancel draft
    if (
      !isPinRef(draft.from) &&
      draft.via.length === 0 &&
      draft.from.x === target.point.x &&
      draft.from.y === target.point.y
    ) {
      state.wireDraft.value = null;
      return;
    }

    // Add orthogonal bend waypoint midway
    state.wireDraft.value = {
      ...draft,
      via: [...draft.via, target.point],
      previewEnd: target.point,
    };
  },

  onPointerUp(state: EditorState, evt: ToolPointerEvent) {
    const draft = state.wireDraft.value;
    if (!draft || !dragPressOrigin) return;

    if (dragDidMove) {
      const target = resolveSnapTarget(state, evt);
      if (
        target.point.x !== dragPressOrigin.x ||
        target.point.y !== dragPressOrigin.y
      ) {
        commitDraftWire(state, draft.from, target.endpoint, draft.via);
        return;
      }
    }
    dragPressOrigin = null;
    dragDidMove = false;
  },

  onDoubleClick(state: EditorState, evt: ToolPointerEvent) {
    const draft = state.wireDraft.value;
    if (!draft) return;
    const target = resolveSnapTarget(state, evt);
    commitDraftWire(state, draft.from, target.endpoint, draft.via);
  },

  onCancel(state: EditorState) {
    state.wireDraft.value = null;
    state.hoverPin.value = null;
    state.hoverWirePt.value = null;
    dragPressOrigin = null;
    dragDidMove = false;
    state.tool.value = "select";
  },
};

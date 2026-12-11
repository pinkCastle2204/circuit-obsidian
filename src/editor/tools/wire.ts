import { hitTestPin } from "../../geometry/hit-test";
import { nextWireId } from "../../model/ids";
import type { Wire, WireEndpoint } from "../../model/types";
import { getSymbol } from "../../symbols";
import { AddWireCommand } from "../history";
import { applyEditorCommand, type EditorState } from "../state";
import type { EditorToolHandler, ToolPointerEvent } from "./types";

export const wireToolHandler: EditorToolHandler = {
  onPointerMove(state: EditorState, evt: ToolPointerEvent) {
    const doc = state.doc.value;
    const pinHit = hitTestPin(evt.worldPt, doc, getSymbol);
    state.hoverPin.value = pinHit
      ? {
          partId: pinHit.part.id,
          pinId: pinHit.pin.id,
          x: pinHit.pin.x,
          y: pinHit.pin.y,
        }
      : null;

    const draft = state.wireDraft.value;
    if (draft) {
      state.wireDraft.value = {
        ...draft,
        previewEnd: pinHit
          ? { x: pinHit.pin.x, y: pinHit.pin.y }
          : evt.snappedPt,
        hoverPin: state.hoverPin.value,
      };
    }
  },

  onPointerDown(state: EditorState, evt: ToolPointerEvent) {
    if (evt.button === 2) {
      this.onCancel?.(state);
      return;
    }
    if (evt.button !== 0) return;

    const doc = state.doc.value;
    const pinHit = hitTestPin(evt.worldPt, doc, getSymbol);
    const endpoint: WireEndpoint = pinHit
      ? { part: pinHit.part.id, pin: pinHit.pin.id }
      : evt.snappedPt;

    const draft = state.wireDraft.value;
    if (!draft) {
      state.wireDraft.value = {
        from: endpoint,
        via: [],
        previewEnd: pinHit
          ? { x: pinHit.pin.x, y: pinHit.pin.y }
          : evt.snappedPt,
        hoverPin: pinHit
          ? {
              partId: pinHit.part.id,
              pinId: pinHit.pin.id,
              x: pinHit.pin.x,
              y: pinHit.pin.y,
            }
          : null,
      };
      return;
    }

    const wire: Wire = {
      id: nextWireId(doc),
      from: draft.from,
      to: endpoint,
      ...(draft.via.length > 0 ? { via: draft.via } : {}),
    };
    applyEditorCommand(state, new AddWireCommand(wire));
    state.wireDraft.value = null;
  },

  onCancel(state: EditorState) {
    state.wireDraft.value = null;
    state.hoverPin.value = null;
    state.tool.value = "select";
  },
};

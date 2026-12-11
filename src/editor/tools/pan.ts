import type { EditorState } from "../state";
import type { EditorToolHandler, ToolPointerEvent } from "./types";

let panAnchor: {
  clientX: number;
  clientY: number;
  vpX: number;
  vpY: number;
} | null = null;

export const panToolHandler: EditorToolHandler = {
  onPointerDown(state: EditorState, evt: ToolPointerEvent) {
    panAnchor = {
      clientX: evt.clientX,
      clientY: evt.clientY,
      vpX: state.viewport.value.x,
      vpY: state.viewport.value.y,
    };
  },

  onPointerMove(state: EditorState, evt: ToolPointerEvent) {
    if (!panAnchor) return;
    const dx = evt.clientX - panAnchor.clientX;
    const dy = evt.clientY - panAnchor.clientY;
    state.viewport.value = {
      ...state.viewport.value,
      x: panAnchor.vpX + dx,
      y: panAnchor.vpY + dy,
    };
  },

  onPointerUp() {
    panAnchor = null;
  },

  onCancel() {
    panAnchor = null;
  },
};

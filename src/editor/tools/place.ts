import { nextPartId, nextRefDesignator } from "../../model/ids";
import type { Part } from "../../model/types";
import { getSymbol } from "../../symbols";
import { AddPartCommand } from "../history";
import { applyEditorCommand, type EditorState } from "../state";
import type { EditorToolHandler, ToolPointerEvent } from "./types";

export function placeSymbolAt(
  state: EditorState,
  type: string,
  x: number,
  y: number,
): void {
  const doc = state.doc.value;
  const def = getSymbol(type);
  const id = nextPartId(doc);
  const ref = def?.defaultRef
    ? nextRefDesignator(doc, def.defaultRef)
    : undefined;

  const part: Part = {
    id,
    type,
    x,
    y,
    rot: state.placeRotation.value,
    ...(ref ? { ref } : {}),
    ...(def?.defaultValue ? { value: def.defaultValue } : {}),
  };

  applyEditorCommand(state, new AddPartCommand(part));
  state.selection.value = {
    parts: new Set([part.id]),
    wires: new Set(),
    labels: new Set(),
  };
}

export const placeToolHandler: EditorToolHandler = {
  onPointerMove(state: EditorState, evt: ToolPointerEvent) {
    state.ghostPos.value = evt.snappedPt;
  },

  onPointerDown(state: EditorState, evt: ToolPointerEvent) {
    if (evt.button === 2) {
      this.onCancel?.(state);
      return;
    }
    if (evt.button !== 0) return;
    const type = state.armedSymbol.value;
    if (!type) return;

    placeSymbolAt(state, type, evt.snappedPt.x, evt.snappedPt.y);
  },

  onCancel(state: EditorState) {
    state.armedSymbol.value = null;
    state.ghostPos.value = null;
    state.tool.value = "select";
  },
};

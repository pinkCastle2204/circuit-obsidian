import { nextLabelId } from "../../model/ids";
import type { TextLabel } from "../../model/types";
import { AddLabelCommand } from "../history";
import { applyEditorCommand, type EditorState } from "../state";
import type { EditorToolHandler, ToolPointerEvent } from "./types";

export const textToolHandler: EditorToolHandler = {
  onPointerDown(state: EditorState, evt: ToolPointerEvent) {
    if (evt.button === 2) {
      this.onCancel?.(state);
      return;
    }
    if (evt.button !== 0) return;

    const doc = state.doc.value;
    const label: TextLabel = {
      id: nextLabelId(doc),
      x: evt.snappedPt.x,
      y: evt.snappedPt.y,
      text: "Label",
      align: "center",
    };
    applyEditorCommand(state, new AddLabelCommand(label));
    state.selection.value = {
      parts: new Set(),
      wires: new Set(),
      labels: new Set([label.id]),
    };
    state.inlineEditLabelId.value = label.id;
    state.tool.value = "select";
  },

  onCancel(state: EditorState) {
    state.tool.value = "select";
  },
};

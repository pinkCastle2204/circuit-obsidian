import type { Point } from "../../model/types";
import type { EditorState } from "../state";

export interface ToolPointerEvent {
  worldPt: Point;
  snappedPt: Point;
  clientX: number;
  clientY: number;
  shiftKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  button: number;
  pointerType: string;
}

export interface EditorToolHandler {
  onPointerDown?(state: EditorState, evt: ToolPointerEvent): void;
  onPointerMove?(state: EditorState, evt: ToolPointerEvent): void;
  onPointerUp?(state: EditorState, evt: ToolPointerEvent): void;
  onDoubleClick?(state: EditorState, evt: ToolPointerEvent): void;
  onCancel?(state: EditorState): void;
}

import { snapPoint } from "../geometry/transform";
import type { Point } from "../model/types";
import {
  copySelectionAction,
  deleteSelectionAction,
  duplicateSelectionAction,
  fitDiagramToViewport,
  flipSelectionAction,
  nudgeSelectionAction,
  pasteClipboardAction,
  resetZoom100,
  rotateSelectionAction,
  selectAllAction,
  zoomAtScreenPoint,
} from "./actions";
import {
  redoEditor,
  undoEditor,
  type EditorState,
  type EditorTool,
} from "./state";
import { panToolHandler } from "./tools/pan";
import { placeToolHandler } from "./tools/place";
import { selectToolHandler } from "./tools/select";
import { textToolHandler } from "./tools/text";
import type { EditorToolHandler, ToolPointerEvent } from "./tools/types";
import { wireToolHandler } from "./tools/wire";

const TOOL_HANDLERS: Record<EditorTool, EditorToolHandler> = {
  select: selectToolHandler,
  place: placeToolHandler,
  wire: wireToolHandler,
  pan: panToolHandler,
  text: textToolHandler,
};

interface PointerSample {
  clientX: number;
  clientY: number;
}

export interface InputControllerOptions {
  state: EditorState;
  canvasHost: HTMLElement;
  keyTarget: HTMLElement;
  onSaveRequested?: () => void;
  onCloseRequested?: () => void;
}

export function attachEditorInput(opts: InputControllerOptions): () => void {
  const { state, canvasHost, keyTarget } = opts;

  const activePointers = new Map<number, PointerSample>();
  let spaceHeld = false;
  let middlePanning = false;
  let twoFingerGesture = false;
  let lastTwoFingerMid: Point | null = null;
  let lastTwoFingerDist: number | null = null;

  function toLocalCoords(
    clientX: number,
    clientY: number,
  ): {
    sx: number;
    sy: number;
    worldPt: Point;
    snappedPt: Point;
  } {
    const rect = canvasHost.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const vp = state.viewport.value;
    const grid = state.doc.value.grid;
    const wx = (sx - vp.x) / (grid * vp.zoom);
    const wy = (sy - vp.y) / (grid * vp.zoom);
    const worldPt = { x: wx, y: wy };
    const snappedPt = snapPoint(worldPt, state.snapEnabled.value);
    return { sx, sy, worldPt, snappedPt };
  }

  function makeToolEvent(e: PointerEvent): ToolPointerEvent {
    const { worldPt, snappedPt } = toLocalCoords(e.clientX, e.clientY);
    return {
      worldPt,
      snappedPt,
      clientX: e.clientX,
      clientY: e.clientY,
      shiftKey: e.shiftKey,
      ctrlKey: e.ctrlKey,
      metaKey: e.metaKey,
      altKey: e.altKey,
      button: e.button,
      pointerType: e.pointerType,
    };
  }

  function activeHandler(): EditorToolHandler {
    if (spaceHeld || middlePanning) {
      return panToolHandler;
    }
    return TOOL_HANDLERS[state.tool.value];
  }

  function computeTwoFingerMetrics(): { mid: Point; dist: number } | null {
    const pts = Array.from(activePointers.values());
    if (pts.length !== 2) return null;
    const a = pts[0]!;
    const b = pts[1]!;
    return {
      mid: { x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 },
      dist: Math.hypot(b.clientX - a.clientX, b.clientY - a.clientY),
    };
  }

  function onPointerDown(e: PointerEvent): void {
    // Allow focus into canvas for keyboard shortcuts
    if (
      document.activeElement instanceof HTMLElement &&
      !canvasHost.contains(document.activeElement) &&
      ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName)
    ) {
      document.activeElement.blur();
    }
    keyTarget.focus({ preventScroll: true });

    try {
      canvasHost.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events where pointer capture isn't supported
    }

    activePointers.set(e.pointerId, { clientX: e.clientX, clientY: e.clientY });

    if (activePointers.size === 2) {
      twoFingerGesture = true;
      TOOL_HANDLERS[state.tool.value].onCancel?.(state);
      const metrics = computeTwoFingerMetrics();
      if (metrics) {
        lastTwoFingerMid = metrics.mid;
        lastTwoFingerDist = metrics.dist;
      }
      return;
    }

    if (activePointers.size > 2) return;

    if (e.button === 1) {
      middlePanning = true;
      panToolHandler.onPointerDown?.(state, makeToolEvent(e));
      return;
    }

    activeHandler().onPointerDown?.(state, makeToolEvent(e));
  }

  function onPointerMove(e: PointerEvent): void {
    if (activePointers.has(e.pointerId)) {
      activePointers.set(e.pointerId, {
        clientX: e.clientX,
        clientY: e.clientY,
      });
    }

    if (twoFingerGesture && activePointers.size === 2) {
      const metrics = computeTwoFingerMetrics();
      if (metrics && lastTwoFingerMid && lastTwoFingerDist) {
        const dx = metrics.mid.x - lastTwoFingerMid.x;
        const dy = metrics.mid.y - lastTwoFingerMid.y;
        const vp = state.viewport.value;
        state.viewport.value = {
          ...vp,
          x: vp.x + dx,
          y: vp.y + dy,
        };

        if (lastTwoFingerDist > 10 && metrics.dist > 10) {
          const rect = canvasHost.getBoundingClientRect();
          const factor = metrics.dist / lastTwoFingerDist;
          zoomAtScreenPoint(
            state,
            factor,
            metrics.mid.x - rect.left,
            metrics.mid.y - rect.top,
          );
        }
        lastTwoFingerMid = metrics.mid;
        lastTwoFingerDist = metrics.dist;
      }
      return;
    }

    const { snappedPt } = toLocalCoords(e.clientX, e.clientY);
    state.cursorGrid.value = snappedPt;
    activeHandler().onPointerMove?.(state, makeToolEvent(e));
  }

  function onPointerUp(e: PointerEvent): void {
    activePointers.delete(e.pointerId);
    try {
      if (canvasHost.hasPointerCapture(e.pointerId)) {
        canvasHost.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }

    if (twoFingerGesture) {
      if (activePointers.size < 2) {
        twoFingerGesture = false;
        lastTwoFingerMid = null;
        lastTwoFingerDist = null;
      }
      return;
    }

    if (middlePanning) {
      panToolHandler.onPointerUp?.(state, makeToolEvent(e));
      middlePanning = false;
      return;
    }

    activeHandler().onPointerUp?.(state, makeToolEvent(e));
  }

  function onDoubleClick(e: MouseEvent): void {
    const { worldPt, snappedPt } = toLocalCoords(e.clientX, e.clientY);
    activeHandler().onDoubleClick?.(state, {
      worldPt,
      snappedPt,
      clientX: e.clientX,
      clientY: e.clientY,
      shiftKey: e.shiftKey,
      ctrlKey: e.ctrlKey,
      metaKey: e.metaKey,
      altKey: e.altKey,
      button: e.button,
      pointerType: "mouse",
    });
  }

  function onWheel(e: WheelEvent): void {
    e.preventDefault();
    const rect = canvasHost.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;

    if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) >= Math.abs(e.deltaX)) {
      const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
      zoomAtScreenPoint(state, factor, sx, sy);
    } else {
      const vp = state.viewport.value;
      state.viewport.value = {
        ...vp,
        x: vp.x - e.deltaX,
        y: vp.y - e.deltaY,
      };
    }
  }

  function onContextMenu(e: MouseEvent): void {
    e.preventDefault();
  }

  function isTextInputFocused(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    const tag = target.tagName;
    return (
      tag === "INPUT" ||
      tag === "TEXTAREA" ||
      tag === "SELECT" ||
      target.isContentEditable
    );
  }

  function onKeyDown(e: KeyboardEvent): void {
    const mod = e.ctrlKey || e.metaKey;

    if (e.key === "Escape") {
      if (state.helpOpen.value) {
        state.helpOpen.value = false;
        e.preventDefault();
        return;
      }
      if (state.inlineEditPartId.value || state.inlineEditLabelId.value) {
        state.inlineEditPartId.value = null;
        state.inlineEditLabelId.value = null;
        e.preventDefault();
        return;
      }
      if (state.tool.value !== "select" || state.armedSymbol.value) {
        TOOL_HANDLERS[state.tool.value].onCancel?.(state);
        state.tool.value = "select";
        state.armedSymbol.value = null;
        state.ghostPos.value = null;
        e.preventDefault();
        return;
      }
      return;
    }

    if (mod && e.key.toLowerCase() === "s") {
      e.preventDefault();
      opts.onSaveRequested?.();
      return;
    }

    if (isTextInputFocused(e.target)) {
      return;
    }

    if (e.code === "Space" && !e.repeat) {
      spaceHeld = true;
      canvasHost.classList.add("cs-panning");
      e.preventDefault();
      return;
    }

    if (mod) {
      const lower = e.key.toLowerCase();
      if (lower === "z") {
        e.preventDefault();
        if (e.shiftKey) redoEditor(state);
        else undoEditor(state);
        return;
      }
      if (lower === "y") {
        e.preventDefault();
        redoEditor(state);
        return;
      }
      if (lower === "a") {
        e.preventDefault();
        selectAllAction(state);
        return;
      }
      if (lower === "c") {
        e.preventDefault();
        copySelectionAction(state);
        return;
      }
      if (lower === "v") {
        e.preventDefault();
        pasteClipboardAction(state);
        return;
      }
      if (lower === "d") {
        e.preventDefault();
        duplicateSelectionAction(state);
        return;
      }
      if (e.key === "0") {
        e.preventDefault();
        const rect = canvasHost.getBoundingClientRect();
        fitDiagramToViewport(state, rect.width, rect.height);
        return;
      }
      if (e.key === "1") {
        e.preventDefault();
        const rect = canvasHost.getBoundingClientRect();
        resetZoom100(state, rect.width, rect.height);
        return;
      }
      return;
    }

    const key = e.key.toLowerCase();
    switch (key) {
      case "v":
        state.armedSymbol.value = null;
        state.ghostPos.value = null;
        state.tool.value = "select";
        e.preventDefault();
        break;
      case "w":
        state.armedSymbol.value = null;
        state.ghostPos.value = null;
        state.tool.value = "wire";
        e.preventDefault();
        break;
      case "t":
        state.armedSymbol.value = null;
        state.ghostPos.value = null;
        state.tool.value = "text";
        e.preventDefault();
        break;
      case "h":
        state.armedSymbol.value = null;
        state.ghostPos.value = null;
        state.tool.value = "pan";
        e.preventDefault();
        break;
      case "r":
        rotateSelectionAction(state, e.shiftKey);
        e.preventDefault();
        break;
      case "f":
        flipSelectionAction(state);
        e.preventDefault();
        break;
      case "?":
        state.helpOpen.value = !state.helpOpen.value;
        e.preventDefault();
        break;
      case "delete":
      case "backspace":
        deleteSelectionAction(state);
        e.preventDefault();
        break;
      case "arrowleft":
        nudgeSelectionAction(state, -1, 0);
        e.preventDefault();
        break;
      case "arrowright":
        nudgeSelectionAction(state, 1, 0);
        e.preventDefault();
        break;
      case "arrowup":
        nudgeSelectionAction(state, 0, -1);
        e.preventDefault();
        break;
      case "arrowdown":
        nudgeSelectionAction(state, 0, 1);
        e.preventDefault();
        break;
    }
  }

  function onKeyUp(e: KeyboardEvent): void {
    if (e.code === "Space") {
      spaceHeld = false;
      canvasHost.classList.remove("cs-panning");
    }
  }

  canvasHost.addEventListener("pointerdown", onPointerDown);
  canvasHost.addEventListener("pointermove", onPointerMove);
  canvasHost.addEventListener("pointerup", onPointerUp);
  canvasHost.addEventListener("pointercancel", onPointerUp);
  canvasHost.addEventListener("dblclick", onDoubleClick);
  canvasHost.addEventListener("wheel", onWheel, { passive: false });
  canvasHost.addEventListener("contextmenu", onContextMenu);
  keyTarget.addEventListener("keydown", onKeyDown);
  keyTarget.addEventListener("keyup", onKeyUp);

  return () => {
    canvasHost.removeEventListener("pointerdown", onPointerDown);
    canvasHost.removeEventListener("pointermove", onPointerMove);
    canvasHost.removeEventListener("pointerup", onPointerUp);
    canvasHost.removeEventListener("pointercancel", onPointerUp);
    canvasHost.removeEventListener("dblclick", onDoubleClick);
    canvasHost.removeEventListener("wheel", onWheel);
    canvasHost.removeEventListener("contextmenu", onContextMenu);
    keyTarget.removeEventListener("keydown", onKeyDown);
    keyTarget.removeEventListener("keyup", onKeyUp);
  };
}

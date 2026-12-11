import { strings } from "../../i18n/en";
import {
  deleteSelectionAction,
  fitDiagramToViewport,
  flipSelectionAction,
  resetZoom100,
  rotateSelectionAction,
  zoomAtScreenPoint,
} from "../actions";
import {
  redoEditor,
  selectionCount,
  undoEditor,
  type EditorState,
  type EditorTool,
} from "../state";

interface ToolbarProps {
  state: EditorState;
  getCanvasEl: () => HTMLElement | null;
  onSave: () => void;
  onCancel: () => void;
}

export function Toolbar({
  state,
  getCanvasEl,
  onSave,
  onCancel,
}: ToolbarProps) {
  const tool = state.tool.value;
  const hasSelection = selectionCount(state.selection.value) > 0;
  const canRotate =
    hasSelection || (tool === "place" && !!state.armedSymbol.value);

  function setTool(next: EditorTool): void {
    if (next !== "place") {
      state.armedSymbol.value = null;
      state.ghostPos.value = null;
    }
    state.wireDraft.value = null;
    state.tool.value = next;
  }

  function withCanvasCenter(fn: (w: number, h: number) => void): void {
    const el = getCanvasEl();
    if (!el) return;
    const rect = el.getBoundingClientRect();
    fn(rect.width, rect.height);
  }

  return (
    <div class="cs-toolbar" role="toolbar" aria-label="Editor tools">
      <div class="cs-toolbar-group">
        <button
          type="button"
          class={`cs-tool-btn ${state.paletteOpen.value ? "is-active" : ""}`}
          aria-label={strings.editor.togglePalette}
          aria-pressed={state.paletteOpen.value}
          onClick={() => {
            state.paletteOpen.value = !state.paletteOpen.value;
          }}
        >
          Parts
        </button>

        <button
          type="button"
          class={`cs-tool-btn ${tool === "select" ? "is-active" : ""}`}
          aria-label={strings.editor.tools.select}
          aria-pressed={tool === "select"}
          title={strings.editor.tools.select}
          onClick={() => setTool("select")}
        >
          Select
        </button>

        <button
          type="button"
          class={`cs-tool-btn ${tool === "wire" ? "is-active" : ""}`}
          aria-label={strings.editor.tools.wire}
          aria-pressed={tool === "wire"}
          title={strings.editor.tools.wire}
          onClick={() => setTool("wire")}
        >
          Wire
        </button>

        <button
          type="button"
          class={`cs-tool-btn ${tool === "text" ? "is-active" : ""}`}
          aria-label={strings.editor.tools.text}
          aria-pressed={tool === "text"}
          title={strings.editor.tools.text}
          onClick={() => setTool("text")}
        >
          Text
        </button>

        <button
          type="button"
          class={`cs-tool-btn ${tool === "pan" ? "is-active" : ""}`}
          aria-label={strings.editor.tools.pan}
          aria-pressed={tool === "pan"}
          title={strings.editor.tools.pan}
          onClick={() => setTool("pan")}
        >
          Pan
        </button>
      </div>

      <div class="cs-toolbar-group">
        <button
          type="button"
          class="cs-tool-btn"
          aria-label={strings.editor.undoLabel}
          disabled={!state.canUndo.value}
          title="Undo (Ctrl+Z)"
          onClick={() => undoEditor(state)}
        >
          Undo
        </button>
        <button
          type="button"
          class="cs-tool-btn"
          aria-label={strings.editor.redoLabel}
          disabled={!state.canRedo.value}
          title="Redo (Ctrl+Shift+Z)"
          onClick={() => redoEditor(state)}
        >
          Redo
        </button>
      </div>

      <div class="cs-toolbar-group">
        <button
          type="button"
          class="cs-tool-btn"
          aria-label={strings.editor.rotateLabel}
          disabled={!canRotate}
          title="Rotate 90° (R)"
          onClick={() => rotateSelectionAction(state, false)}
        >
          Rotate
        </button>
        <button
          type="button"
          class="cs-tool-btn"
          aria-label={strings.editor.flipBtnLabel}
          disabled={!hasSelection}
          title="Flip horizontal (F)"
          onClick={() => flipSelectionAction(state)}
        >
          Flip
        </button>
        <button
          type="button"
          class="cs-tool-btn cs-danger-btn"
          aria-label={strings.editor.deleteLabel}
          disabled={!hasSelection}
          title="Delete (Del)"
          onClick={() => deleteSelectionAction(state)}
        >
          Delete
        </button>
      </div>

      <div class="cs-toolbar-group">
        <button
          type="button"
          class={`cs-tool-btn ${state.snapEnabled.value ? "is-active" : ""}`}
          aria-label={strings.editor.snapLabel}
          aria-pressed={state.snapEnabled.value}
          onClick={() => {
            state.snapEnabled.value = !state.snapEnabled.value;
          }}
        >
          Snap
        </button>
        <button
          type="button"
          class={`cs-tool-btn ${state.showDrc.value ? "is-active" : ""}`}
          aria-label="Toggle DRC hints"
          aria-pressed={state.showDrc.value}
          title="Toggle unconnected pin and overlap markers"
          onClick={() => {
            state.showDrc.value = !state.showDrc.value;
          }}
        >
          DRC
        </button>
        <button
          type="button"
          class="cs-tool-btn"
          aria-label="Zoom out"
          onClick={() =>
            withCanvasCenter((w, h) =>
              zoomAtScreenPoint(state, 1 / 1.2, w / 2, h / 2),
            )
          }
        >
          −
        </button>
        <button
          type="button"
          class="cs-tool-btn"
          aria-label="Reset zoom to 100%"
          onClick={() => withCanvasCenter((w, h) => resetZoom100(state, w, h))}
        >
          100%
        </button>
        <button
          type="button"
          class="cs-tool-btn"
          aria-label="Zoom in"
          onClick={() =>
            withCanvasCenter((w, h) =>
              zoomAtScreenPoint(state, 1.2, w / 2, h / 2),
            )
          }
        >
          +
        </button>
        <button
          type="button"
          class="cs-tool-btn"
          aria-label="Fit diagram to viewport"
          onClick={() =>
            withCanvasCenter((w, h) => fitDiagramToViewport(state, w, h))
          }
        >
          {strings.editor.fitLabel}
        </button>
      </div>

      <div class="cs-toolbar-spacer" />

      <div class="cs-toolbar-group">
        <button
          type="button"
          class={`cs-tool-btn ${state.helpOpen.value ? "is-active" : ""}`}
          aria-label="Keyboard shortcuts help"
          title="Keyboard shortcuts (?)"
          onClick={() => {
            state.helpOpen.value = !state.helpOpen.value;
          }}
        >
          ?
        </button>
        <button
          type="button"
          class={`cs-tool-btn ${state.propertiesOpen.value ? "is-active" : ""}`}
          aria-label={strings.editor.toggleProperties}
          aria-pressed={state.propertiesOpen.value}
          onClick={() => {
            state.propertiesOpen.value = !state.propertiesOpen.value;
          }}
        >
          Props
        </button>
        <button
          type="button"
          class="cs-tool-btn"
          aria-label={strings.editor.cancel}
          onClick={onCancel}
        >
          {strings.editor.cancel}
        </button>
        <button
          type="button"
          class="cs-tool-btn cs-primary-btn"
          aria-label={strings.editor.save}
          onClick={onSave}
        >
          {strings.editor.save}
        </button>
      </div>
    </div>
  );
}

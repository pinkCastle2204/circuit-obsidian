import { strings } from "../../i18n/en";
import { selectionCount, type EditorState } from "../state";

interface StatusBarProps {
  state: EditorState;
}

export function StatusBar({ state }: StatusBarProps) {
  const vp = state.viewport.value;
  const zoomPct = Math.round(vp.zoom * 100);
  const cursor = state.cursorGrid.value;
  const tool = state.tool.value;
  const count = selectionCount(state.selection.value);

  return (
    <footer class="cs-statusbar" aria-label="Editor status">
      <span class="cs-status-item cs-status-hint">
        {strings.editor.hints[tool]}
      </span>
      <div class="cs-status-right">
        {count > 0 && <span class="cs-status-item">{count} selected</span>}
        <span class="cs-status-item cs-mono">
          {cursor ? `(${cursor.x}, ${cursor.y})` : "(—, —)"}
        </span>
        <span class="cs-status-item cs-mono">{zoomPct}%</span>
      </div>
    </footer>
  );
}

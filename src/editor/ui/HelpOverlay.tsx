import type { EditorState } from "../state";

interface HelpOverlayProps {
  state: EditorState;
}

const SHORTCUT_GROUPS: Array<{
  title: string;
  items: Array<[string, string]>;
}> = [
  {
    title: "Tools",
    items: [
      ["V", "Select & move tool"],
      ["W", "Wire tool (click/drag pins & wires)"],
      ["T", "Text label tool"],
      ["H / Space+Drag", "Pan canvas"],
      ["Esc", "Exit active tool / close popover"],
    ],
  },
  {
    title: "Editing",
    items: [
      ["R / Shift+R", "Rotate 90° CW / CCW"],
      ["F", "Flip horizontal"],
      ["Arrows", "Nudge selection by 1 grid unit"],
      ["Del / Backspace", "Delete selection"],
      ["Double-click", "Edit ref, value, or text label"],
      ["Ctrl/Cmd + C / V / D", "Copy / Paste / Duplicate"],
      ["Ctrl/Cmd + Z / Shift+Z", "Undo / Redo"],
      ["Ctrl/Cmd + A", "Select all"],
      ["Ctrl/Cmd + S", "Save diagram to note"],
    ],
  },
  {
    title: "Navigation & Touch",
    items: [
      ["Wheel / Pinch", "Zoom around cursor"],
      ["Middle-drag / Two-finger", "Pan & pinch-zoom"],
      ["Ctrl/Cmd + 0", "Fit diagram to viewport"],
      ["Ctrl/Cmd + 1", "Reset zoom to 100%"],
      ["?", "Toggle this shortcuts help"],
    ],
  },
];

export function HelpOverlay({ state }: HelpOverlayProps) {
  if (!state.helpOpen.value) return null;

  return (
    <div
      class="cs-inline-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          state.helpOpen.value = false;
        }
      }}
    >
      <div
        class="cs-help-card"
        role="dialog"
        aria-modal="true"
        aria-label="Keyboard and gesture shortcuts"
      >
        <div class="cs-panel-header">
          <span class="cs-panel-title">Shortcuts & Controls</span>
          <button
            type="button"
            class="cs-icon-btn"
            aria-label="Close help"
            onClick={() => {
              state.helpOpen.value = false;
            }}
          >
            ✕
          </button>
        </div>

        <div class="cs-help-body">
          {SHORTCUT_GROUPS.map((group) => (
            <div key={group.title} class="cs-help-group">
              <div class="cs-help-group-title">{group.title}</div>
              <div class="cs-help-list">
                {group.items.map(([key, desc]) => (
                  <div key={key} class="cs-help-row">
                    <kbd class="cs-kbd">{key}</kbd>
                    <span>{desc}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

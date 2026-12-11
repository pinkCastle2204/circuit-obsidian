import { useRef } from "preact/hooks";
import type { EditorState } from "../state";
import { HelpOverlay } from "./HelpOverlay";
import { InlineEditPopover } from "./InlineEditPopover";
import { Palette } from "./Palette";
import { Properties } from "./Properties";
import { StatusBar } from "./StatusBar";
import { Toolbar } from "./Toolbar";

interface EditorAppProps {
  state: EditorState;
  isMobile: boolean;
  onCanvasMount: (el: HTMLDivElement | null) => void;
  onSave: () => void;
  onCancel: () => void;
}

export function EditorApp({
  state,
  isMobile,
  onCanvasMount,
  onSave,
  onCancel,
}: EditorAppProps) {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);

  return (
    <div
      class={`cs-editor-root ${isMobile ? "is-mobile-layout" : "is-desktop-layout"}`}
      tabIndex={-1}
    >
      <Toolbar
        state={state}
        getCanvasEl={() => canvasHostRef.current}
        onSave={onSave}
        onCancel={onCancel}
      />
      <div class="cs-editor-workspace">
        <Palette
          state={state}
          getCanvasEl={() => canvasHostRef.current}
          isMobile={isMobile}
        />
        <div
          class="cs-canvas-host"
          ref={(el) => {
            canvasHostRef.current = el;
            onCanvasMount(el);
          }}
        />
        <Properties state={state} isMobile={isMobile} />
      </div>
      <StatusBar state={state} />
      <InlineEditPopover state={state} />
      <HelpOverlay state={state} />
    </div>
  );
}

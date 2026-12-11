import { useEffect, useRef, useState } from "preact/hooks";
import { strings } from "../../i18n/en";
import { EditLabelCommand, EditPartCommand } from "../history";
import { applyEditorCommand, type EditorState } from "../state";

interface InlineEditPopoverProps {
  state: EditorState;
}

export function InlineEditPopover({ state }: InlineEditPopoverProps) {
  const partId = state.inlineEditPartId.value;
  const labelId = state.inlineEditLabelId.value;
  const doc = state.doc.value;
  const part = partId ? doc.parts.find((p) => p.id === partId) : undefined;
  const label = labelId
    ? (doc.labels ?? []).find((l) => l.id === labelId)
    : undefined;

  const [refVal, setRefVal] = useState("");
  const [valVal, setValVal] = useState("");
  const [textVal, setTextVal] = useState("");
  const inputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (part) {
      setRefVal(part.ref ?? "");
      setValVal(part.value ?? "");
      requestAnimationFrame(() => inputRef.current?.select());
    } else if (label) {
      setTextVal(label.text);
      requestAnimationFrame(() => textareaRef.current?.select());
    }
  }, [partId, labelId]);

  if (!part && !label) return null;

  function close(): void {
    state.inlineEditPartId.value = null;
    state.inlineEditLabelId.value = null;
  }

  function submitPart(e: Event): void {
    e.preventDefault();
    if (!part) return;
    const next = { ...part };
    if (refVal.trim()) next.ref = refVal.trim();
    else delete next.ref;
    if (valVal.trim()) next.value = valVal.trim();
    else delete next.value;
    applyEditorCommand(state, new EditPartCommand(part, next));
    close();
  }

  function submitLabel(e: Event): void {
    e.preventDefault();
    if (!label) return;
    const next = { ...label, text: textVal || "Label" };
    applyEditorCommand(state, new EditLabelCommand(label, next));
    close();
  }

  return (
    <div
      class="cs-inline-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      {part && (
        <form class="cs-inline-card" onSubmit={submitPart}>
          <div class="cs-inline-title">{strings.editor.inlineEditTitle}</div>
          <label class="cs-field">
            <span>{strings.editor.refLabel}</span>
            <input
              ref={inputRef}
              type="text"
              class="cs-input"
              value={refVal}
              onInput={(e) => setRefVal((e.target as HTMLInputElement).value)}
            />
          </label>
          <label class="cs-field">
            <span>{strings.editor.valueLabel}</span>
            <input
              type="text"
              class="cs-input"
              value={valVal}
              onInput={(e) => setValVal((e.target as HTMLInputElement).value)}
            />
          </label>
          <div class="cs-inline-actions">
            <button type="button" class="cs-tool-btn" onClick={close}>
              {strings.editor.cancel}
            </button>
            <button type="submit" class="cs-tool-btn cs-primary-btn">
              {strings.editor.apply}
            </button>
          </div>
        </form>
      )}

      {label && (
        <form class="cs-inline-card" onSubmit={submitLabel}>
          <div class="cs-inline-title">Edit Text Label</div>
          <label class="cs-field">
            <span>{strings.editor.textLabel}</span>
            <textarea
              ref={textareaRef}
              class="cs-input cs-textarea"
              rows={3}
              value={textVal}
              onInput={(e) =>
                setTextVal((e.target as HTMLTextAreaElement).value)
              }
            />
          </label>
          <div class="cs-inline-actions">
            <button type="button" class="cs-tool-btn" onClick={close}>
              {strings.editor.cancel}
            </button>
            <button type="submit" class="cs-tool-btn cs-primary-btn">
              {strings.editor.apply}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

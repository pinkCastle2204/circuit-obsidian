import { strings } from "../../i18n/en";
import type {
  Part,
  PartPropValue,
  Rotation,
  TextAlign,
  TextLabel,
} from "../../model/types";
import { getSymbol } from "../../symbols";
import {
  EditLabelCommand,
  EditPartCommand,
  UpdateDocGridCommand,
} from "../history";
import { applyEditorCommand, type EditorState } from "../state";

interface PropertiesProps {
  state: EditorState;
  isMobile: boolean;
}

export function Properties({ state, isMobile }: PropertiesProps) {
  if (!state.propertiesOpen.value) {
    return null;
  }

  const doc = state.doc.value;
  const sel = state.selection.value;

  const selectedParts = doc.parts.filter((p) => sel.parts.has(p.id));
  const selectedLabels = (doc.labels ?? []).filter((l) => sel.labels.has(l.id));

  const singlePart: Part | undefined =
    selectedParts.length === 1 &&
    sel.wires.size === 0 &&
    selectedLabels.length === 0
      ? selectedParts[0]
      : undefined;

  const singleLabel: TextLabel | undefined =
    selectedLabels.length === 1 && sel.parts.size === 0 && sel.wires.size === 0
      ? selectedLabels[0]
      : undefined;

  function updatePart(
    part: Part,
    patch: Partial<Part>,
    mergeField?: string,
  ): void {
    const after: Part = { ...part, ...patch };
    if (patch.ref === "") delete after.ref;
    if (patch.value === "") delete after.value;
    if (patch.flip === false) delete after.flip;
    applyEditorCommand(state, new EditPartCommand(part, after, mergeField));
  }

  function updatePartProp(part: Part, key: string, val: PartPropValue): void {
    const nextProps = { ...(part.props ?? {}), [key]: val };
    updatePart(part, { props: nextProps }, `prop_${key}`);
  }

  function updateLabel(
    label: TextLabel,
    patch: Partial<TextLabel>,
    mergeField?: string,
  ): void {
    const after: TextLabel = { ...label, ...patch };
    applyEditorCommand(state, new EditLabelCommand(label, after, mergeField));
  }

  const def = singlePart ? getSymbol(singlePart.type) : undefined;

  return (
    <aside class="cs-properties" aria-label={strings.editor.propertiesTitle}>
      <div class="cs-panel-header">
        <span class="cs-panel-title">{strings.editor.propertiesTitle}</span>
        {isMobile && (
          <button
            type="button"
            class="cs-icon-btn"
            aria-label="Close properties"
            onClick={() => {
              state.propertiesOpen.value = false;
            }}
          >
            ✕
          </button>
        )}
      </div>

      <div class="cs-properties-body">
        {singlePart && (
          <div class="cs-prop-section">
            <div class="cs-prop-badge">
              {def?.name ?? singlePart.type} ({singlePart.id})
            </div>

            <label class="cs-field">
              <span>{strings.editor.refLabel}</span>
              <input
                type="text"
                class="cs-input"
                value={singlePart.ref ?? ""}
                onInput={(e) =>
                  updatePart(
                    singlePart,
                    { ref: (e.target as HTMLInputElement).value },
                    "ref",
                  )
                }
              />
            </label>

            <label class="cs-field">
              <span>{strings.editor.valueLabel}</span>
              <input
                type="text"
                class="cs-input"
                value={singlePart.value ?? ""}
                onInput={(e) =>
                  updatePart(
                    singlePart,
                    { value: (e.target as HTMLInputElement).value },
                    "value",
                  )
                }
              />
            </label>

            <div class="cs-field-row">
              <label class="cs-field">
                <span>X</span>
                <input
                  type="number"
                  class="cs-input"
                  value={singlePart.x}
                  onChange={(e) => {
                    const n = Number.parseFloat(
                      (e.target as HTMLInputElement).value,
                    );
                    if (Number.isFinite(n)) updatePart(singlePart, { x: n });
                  }}
                />
              </label>
              <label class="cs-field">
                <span>Y</span>
                <input
                  type="number"
                  class="cs-input"
                  value={singlePart.y}
                  onChange={(e) => {
                    const n = Number.parseFloat(
                      (e.target as HTMLInputElement).value,
                    );
                    if (Number.isFinite(n)) updatePart(singlePart, { y: n });
                  }}
                />
              </label>
            </div>

            <label class="cs-field">
              <span>{strings.editor.rotationLabel}</span>
              <select
                class="cs-input"
                value={singlePart.rot}
                onChange={(e) => {
                  const rot = Number.parseInt(
                    (e.target as HTMLSelectElement).value,
                    10,
                  ) as Rotation;
                  updatePart(singlePart, { rot });
                }}
              >
                <option value={0}>0°</option>
                <option value={90}>90°</option>
                <option value={180}>180°</option>
                <option value={270}>270°</option>
              </select>
            </label>

            <label class="cs-checkbox-field">
              <input
                type="checkbox"
                checked={!!singlePart.flip}
                onChange={(e) =>
                  updatePart(singlePart, {
                    flip: (e.target as HTMLInputElement).checked,
                  })
                }
              />
              <span>{strings.editor.flipLabel}</span>
            </label>

            {def?.propSchema &&
              def.propSchema.map((schema) => {
                const curVal =
                  singlePart.props?.[schema.key] ?? schema.defaultValue;
                if (schema.kind === "select" && schema.options) {
                  return (
                    <label key={schema.key} class="cs-field">
                      <span>{schema.label}</span>
                      <select
                        class="cs-input"
                        value={String(curVal)}
                        onChange={(e) => {
                          const raw = (e.target as HTMLSelectElement).value;
                          const parsed =
                            typeof schema.defaultValue === "number"
                              ? Number(raw)
                              : raw;
                          updatePartProp(singlePart, schema.key, parsed);
                        }}
                      >
                        {schema.options.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </label>
                  );
                }
                if (schema.kind === "boolean") {
                  return (
                    <label key={schema.key} class="cs-checkbox-field">
                      <input
                        type="checkbox"
                        checked={Boolean(curVal)}
                        onChange={(e) =>
                          updatePartProp(
                            singlePart,
                            schema.key,
                            (e.target as HTMLInputElement).checked,
                          )
                        }
                      />
                      <span>{schema.label}</span>
                    </label>
                  );
                }
                return (
                  <label key={schema.key} class="cs-field">
                    <span>{schema.label}</span>
                    {schema.kind === "number" ? (
                      <input
                        type="number"
                        class="cs-input"
                        value={String(curVal)}
                        onInput={(e) => {
                          const raw = (e.target as HTMLInputElement).value;
                          const val = Number(raw);
                          if (Number.isFinite(val)) {
                            updatePartProp(singlePart, schema.key, val);
                          }
                        }}
                      />
                    ) : (
                      <input
                        type="text"
                        class="cs-input"
                        value={String(curVal)}
                        onInput={(e) => {
                          const raw = (e.target as HTMLInputElement).value;
                          updatePartProp(singlePart, schema.key, raw);
                        }}
                      />
                    )}
                  </label>
                );
              })}
          </div>
        )}

        {singleLabel && (
          <div class="cs-prop-section">
            <div class="cs-prop-badge">Text Label ({singleLabel.id})</div>
            <label class="cs-field">
              <span>{strings.editor.textLabel}</span>
              <textarea
                class="cs-input cs-textarea"
                rows={3}
                value={singleLabel.text}
                onInput={(e) =>
                  updateLabel(
                    singleLabel,
                    { text: (e.target as HTMLTextAreaElement).value },
                    "text",
                  )
                }
              />
            </label>
            <label class="cs-field">
              <span>{strings.editor.textAlignLabel}</span>
              <select
                class="cs-input"
                value={singleLabel.align ?? "center"}
                onChange={(e) =>
                  updateLabel(singleLabel, {
                    align: (e.target as HTMLSelectElement).value as TextAlign,
                  })
                }
              >
                <option value="left">Left</option>
                <option value="center">Center</option>
                <option value="right">Right</option>
              </select>
            </label>
          </div>
        )}

        {!singlePart && !singleLabel && (
          <div class="cs-prop-section">
            <div class="cs-prop-badge">{strings.editor.noSelection}</div>
            <label class="cs-field">
              <span>{strings.editor.gridLabel}</span>
              <input
                type="number"
                min={8}
                max={60}
                step={2}
                class="cs-input"
                value={doc.grid}
                onChange={(e) => {
                  const val = Number.parseInt(
                    (e.target as HTMLInputElement).value,
                    10,
                  );
                  if (
                    Number.isFinite(val) &&
                    val >= 8 &&
                    val <= 60 &&
                    val !== doc.grid
                  ) {
                    applyEditorCommand(
                      state,
                      new UpdateDocGridCommand(doc.grid, val),
                    );
                  }
                }}
              />
            </label>
            <div class="cs-prop-summary">
              Parts: {doc.parts.length} • Wires: {doc.wires.length}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}

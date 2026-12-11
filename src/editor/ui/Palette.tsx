import { strings } from "../../i18n/en";
import {
  getAllSymbols,
  type SymbolCategory,
  type SymbolDef,
} from "../../symbols/registry";
import { snapPoint } from "../../geometry/transform";
import type { EditorState } from "../state";
import { placeSymbolAt } from "../tools/place";
import { SymbolThumbnail } from "./SymbolThumbnail";

const CATEGORY_ORDER: SymbolCategory[] = [
  "passive",
  "semiconductor",
  "source",
  "gate",
  "ic",
  "misc",
];

interface PaletteProps {
  state: EditorState;
  getCanvasEl: () => HTMLElement | null;
  isMobile: boolean;
}

export function Palette({ state, getCanvasEl, isMobile }: PaletteProps) {
  if (!state.paletteOpen.value) {
    return null;
  }

  const query = state.paletteSearch.value.trim().toLowerCase();
  const armed = state.armedSymbol.value;
  const style = state.styleOptions.value;
  const all = getAllSymbols();

  const grouped = new Map<SymbolCategory, SymbolDef[]>();
  for (const cat of CATEGORY_ORDER) grouped.set(cat, []);

  for (const sym of all) {
    if (
      query &&
      !sym.name.toLowerCase().includes(query) &&
      !sym.type.toLowerCase().includes(query)
    ) {
      continue;
    }
    const list = grouped.get(sym.category) ?? [];
    list.push(sym);
    grouped.set(sym.category, list);
  }

  const anyResults = Array.from(grouped.values()).some((l) => l.length > 0);

  function startPointerDragOrArm(sym: SymbolDef, downEvt: PointerEvent): void {
    if (downEvt.button !== 0) return;
    const startX = downEvt.clientX;
    const startY = downEvt.clientY;
    let dragging = false;

    const onMove = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - startX, e.clientY - startY);
      if (!dragging && dist > 8) {
        dragging = true;
        state.armedSymbol.value = sym.type;
        state.tool.value = "place";
      }
      if (!dragging) return;

      const canvas = getCanvasEl();
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      if (
        e.clientX >= rect.left &&
        e.clientX <= rect.right &&
        e.clientY >= rect.top &&
        e.clientY <= rect.bottom
      ) {
        const vp = state.viewport.value;
        const grid = state.doc.value.grid;
        const wx = (e.clientX - rect.left - vp.x) / (grid * vp.zoom);
        const wy = (e.clientY - rect.top - vp.y) / (grid * vp.zoom);
        const snapped = snapPoint({ x: wx, y: wy }, state.snapEnabled.value);
        state.ghostPos.value = snapped;
        state.cursorGrid.value = snapped;
      } else {
        state.ghostPos.value = null;
      }
    };

    const onUp = (e: PointerEvent) => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);

      if (dragging) {
        const canvas = getCanvasEl();
        if (canvas) {
          const rect = canvas.getBoundingClientRect();
          if (
            e.clientX >= rect.left &&
            e.clientX <= rect.right &&
            e.clientY >= rect.top &&
            e.clientY <= rect.bottom
          ) {
            const vp = state.viewport.value;
            const grid = state.doc.value.grid;
            const wx = (e.clientX - rect.left - vp.x) / (grid * vp.zoom);
            const wy = (e.clientY - rect.top - vp.y) / (grid * vp.zoom);
            const snapped = snapPoint(
              { x: wx, y: wy },
              state.snapEnabled.value,
            );
            placeSymbolAt(state, sym.type, snapped.x, snapped.y);
            state.armedSymbol.value = null;
            state.ghostPos.value = null;
            state.tool.value = "select";
            return;
          }
        }
        state.ghostPos.value = null;
        return;
      }

      // Click / tap: arm symbol for placement
      if (
        state.tool.value === "place" &&
        state.armedSymbol.value === sym.type
      ) {
        state.armedSymbol.value = null;
        state.ghostPos.value = null;
        state.tool.value = "select";
      } else {
        state.armedSymbol.value = sym.type;
        state.tool.value = "place";
        if (isMobile) {
          state.paletteOpen.value = false;
        }
      }
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  }

  return (
    <aside class="cs-palette" aria-label={strings.editor.paletteTitle}>
      <div class="cs-panel-header">
        <span class="cs-panel-title">{strings.editor.paletteTitle}</span>
        {isMobile && (
          <button
            type="button"
            class="cs-icon-btn"
            aria-label="Close palette"
            onClick={() => {
              state.paletteOpen.value = false;
            }}
          >
            ✕
          </button>
        )}
      </div>

      <div class="cs-palette-search">
        <input
          type="search"
          class="cs-input"
          placeholder={strings.editor.paletteSearchPlaceholder}
          aria-label={strings.editor.paletteSearchPlaceholder}
          value={state.paletteSearch.value}
          onInput={(e) => {
            state.paletteSearch.value = (e.target as HTMLInputElement).value;
          }}
        />
      </div>

      <div class="cs-palette-list">
        {!anyResults && (
          <div class="cs-empty-note">{strings.editor.paletteEmpty}</div>
        )}
        {CATEGORY_ORDER.map((cat) => {
          const items = grouped.get(cat) ?? [];
          if (items.length === 0) return null;
          return (
            <div key={cat} class="cs-palette-group">
              <div class="cs-palette-group-title">
                {strings.categories[cat]}
              </div>
              <div class="cs-palette-grid">
                {items.map((sym) => {
                  const isActive =
                    state.tool.value === "place" && armed === sym.type;
                  return (
                    <button
                      key={sym.type}
                      type="button"
                      class={`cs-palette-item ${isActive ? "is-active" : ""}`}
                      aria-label={sym.name}
                      aria-pressed={isActive}
                      onPointerDown={(e) => startPointerDragOrArm(sym, e)}
                    >
                      <SymbolThumbnail def={sym} style={style} />
                      <span class="cs-palette-item-name">{sym.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
}

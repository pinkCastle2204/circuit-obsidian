# Task: Build "Circuit Sketch", an Obsidian plugin with a WYSIWYG circuit diagram editor

Build a production-quality Obsidian community plugin that lets users draw circuit diagrams (electronic components, logic gates, wires) visually, store them inside markdown notes, and render them inline.

Work in milestones (see "Milestones"). After each milestone, make sure the plugin builds, loads in Obsidian, and meets the acceptance criteria before moving on. Ask me only if something is truly blocking; otherwise make reasonable decisions and document them in `DECISIONS.md`.

---

## 1. Product behavior

1. In a note, the user inserts a diagram with the command "Circuit Sketch: Insert new circuit" (also a slash-style entry via command palette). This inserts a fenced block:

   ```circuit
   {"v":1, ... }
   ```

2. In Reading view and Live Preview, the block renders as an inline SVG diagram.
3. Hovering the diagram shows an "Edit" button. Clicking it opens the visual editor in a large modal (full-screen on mobile).
4. On "Save", the JSON in the code block is rewritten in place. On "Cancel", nothing changes.
5. The diagram follows the Obsidian theme (light/dark, accent color) and never uses hard-coded colors.
6. Everything works offline, desktop and mobile (iOS/Android). `isDesktopOnly: false`.

---

## 2. Tech stack (fixed, do not substitute)

- Language: TypeScript (strict mode)
- Bundler: esbuild (use the official `obsidian-sample-plugin` structure and build scripts)
- Plugin API: `obsidian` (latest typings)
- Canvas/rendering: **plain SVG DOM**, managed imperatively by a small custom scene layer (no canvas, no WebGL)
- UI chrome (palette, properties panel, toolbar): **Preact** (+ `@preact/signals` for state). Keep bundle small.
- Styling: a single `styles.css` using Obsidian CSS variables (`--background-primary`, `--text-normal`, `--interactive-accent`, etc.)
- Tests: Vitest for pure logic (model, geometry, routing, serialization). No DOM tests required beyond the model layer.
- Lint/format: ESLint + Prettier
- No runtime network access, no telemetry, no external CDN assets.

---

## 3. Data model (the source of truth)

Store diagrams as versioned JSON. Define in `src/model/types.ts` and validate with a hand-written validator (no heavy schema libs).

```ts
interface CircuitDoc {
  v: 1;
  grid: number;              // grid size in px, default 20
  parts: Part[];
  wires: Wire[];
  labels?: TextLabel[];      // free text annotations
  view?: { x: number; y: number; zoom: number }; // last editor viewport
}

interface Part {
  id: string;                // short unique id, e.g. "p_3f2a"
  type: string;              // key into the symbol registry, e.g. "resistor", "and"
  x: number; y: number;      // grid-snapped position (in grid units)
  rot: 0 | 90 | 180 | 270;
  flip?: boolean;            // horizontal mirror
  ref?: string;              // reference designator, e.g. "R1"
  value?: string;            // e.g. "10k", "100nF"
  props?: Record<string, string | number | boolean>;
}

interface Wire {
  id: string;
  from: PinRef | Point;      // PinRef = { part: string; pin: string }
  to: PinRef | Point;
  via?: Point[];             // user-adjusted bend points (grid units)
}
```

Rules:
- Positions are in grid units, not pixels, so zooming and re-gridding stay lossless.
- Junctions are **derived**, not stored: a dot is drawn where 3+ wire endpoints/segments meet.
- Serialization must be deterministic (stable key order, 2-space indent) so notes diff cleanly under git/sync.
- Unknown fields must be preserved on load/save (forward compatibility). Include a `migrate(doc)` function keyed on `v`.
- Invalid JSON in a block: render a clear inline error with the line/column and an "Open in editor / fix" affordance. Never throw or blank the note.

---

## 4. Architecture

```
src/
  main.ts                    // Plugin entry: registers processor, commands, settings
  settings.ts                // Settings tab (grid default, wire style, snap, symbol standard)
  obsidian/
    codeblock.ts             // registerMarkdownCodeBlockProcessor("circuit")
    writeback.ts             // ctx.getSectionInfo + editor.replaceRange to save JSON back
    editor-modal.ts          // Modal (fullscreen on mobile) hosting the editor
  model/
    types.ts  validate.ts  migrate.ts  serialize.ts  ids.ts
  symbols/
    registry.ts              // SymbolDef registry + lookup
    defs/passives.ts  defs/semiconductors.ts  defs/sources.ts  defs/gates.ts  defs/ic.ts  defs/misc.ts
  render/
    svg-renderer.ts          // doc -> SVG (shared by static view AND editor)
    symbol-draw.ts           // SymbolDef -> SVG <g>
    wire-draw.ts  junctions.ts  text.ts  theme.ts
  geometry/
    transform.ts             // rotate/flip/snap, pin world positions
    router.ts                // orthogonal wire routing
    hit-test.ts  bbox.ts
  editor/
    editor.ts                // Editor controller (mounts Preact UI + SVG canvas)
    state.ts                 // signals: doc, selection, tool, viewport, clipboard
    history.ts               // command pattern undo/redo (coalesce drags)
    tools/select.ts  tools/place.ts  tools/wire.ts  tools/pan.ts  tools/text.ts
    input.ts                 // pointer events, keyboard shortcuts, gestures
    ui/Palette.tsx  ui/Toolbar.tsx  ui/Properties.tsx  ui/StatusBar.tsx
  export/
    svg.ts  png.ts  netlist.ts
styles.css
```

Principles:
- **One renderer.** `svg-renderer.ts` is used for the static inline view and as the base layer of the editor. The editor adds only an overlay layer (selection boxes, handles, pin highlights, ghost placement, rubber-band wire).
- **Model-view separation.** The editor mutates the doc only through history commands (`AddPart`, `MovePart`, `DeleteSelection`, `AddWire`, `EditProps`, ...). The renderer is a pure function of the doc.
- **Incremental DOM updates.** Keep a map `id -> SVGElement`; diff on change instead of re-creating the whole SVG (needed for smooth dragging with 500+ parts).
- **Pointer Events only** (`pointerdown/move/up`, `setPointerCapture`). No mouse/touch event split. Support pinch-zoom and two-finger pan on touch.

---

## 5. Symbol system

Each symbol is data, not hand-written SVG per use:

```ts
interface SymbolDef {
  type: string;                  // "resistor"
  category: "passive" | "semiconductor" | "source" | "gate" | "ic" | "misc";
  name: string;                  // palette label
  size: { w: number; h: number }; // grid units, unrotated
  pins: { id: string; x: number; y: number; name?: string; dir: "l"|"r"|"u"|"d"; inverted?: boolean }[];
  draw: (g: SymbolCtx) => void;  // draws with line/arc/path/text helpers in local coords
  defaultRef: string;            // prefix: "R", "C", "U", "Q"...
  defaultValue?: string;
  netlist?: { spice?: string };  // e.g. "R{ref} {1} {2} {value}"
}
```

Initial symbol set (draw in clean IEEE/ANSI style; strokes use `currentColor`, no fills except filled dots/arrows):

- Passives: resistor (zigzag, plus IEC box option), capacitor, polarized capacitor, inductor, potentiometer, fuse, switch (SPST), push button
- Sources: DC voltage source/battery, AC source, current source, ground, VCC/VDD, GND rail, signal ports (in/out)
- Semiconductors: diode, Zener, Schottky, LED, photodiode, NPN, PNP, N-MOSFET, P-MOSFET, op-amp
- Logic gates (ANSI distinctive shape, plus option for IEC rectangular): AND, OR, NOT, NAND, NOR, XOR, XNOR, BUFFER; N-input variants (2 to 4); inversion bubbles; MUX; D flip-flop; JK flip-flop
- Misc: generic IC/box with configurable pin count and pin names, transformer, motor, lamp, speaker, crystal, voltmeter/ammeter, text/net label

Design rules: all pins lie exactly on grid points; symbols are centered so rotation is predictable; stroke width 2px (scales with zoom via `vector-effect: non-scaling-stroke` where appropriate); text uses `var(--font-text)` or a monospace token.

Provide a `registerSymbol()` API so new symbols can be added from one file.

---

## 6. Editor UX specification

Layout (desktop): left palette (collapsible, searchable, grouped by category), top toolbar, central canvas with dotted grid, right properties panel, bottom status bar (zoom %, cursor grid coords, tool hint).
Layout (mobile): canvas full-bleed, palette and properties as bottom sheets, large touch targets (min 44px), floating tool buttons.

Tools and interactions:
- **Select (V):** click, shift-click, rubber-band select; drag to move (snaps to grid); arrow keys nudge; `Delete`/`Backspace` remove.
- **Place:** click palette item to arm; ghost preview follows cursor snapped to grid; click to place; `Esc` to exit; drag from palette also works.
- **Wire (W):** hover pin shows highlight + snap; click/drag from a pin to a pin, a wire, or empty grid point; orthogonal routing with live preview; clicking midway adds a bend; ending on an existing wire creates a junction.
- **Rotate (R) / Flip (F)** on selection, rotating around the selection center; wires attached to pins re-route automatically.
- **Text (T):** add free text/labels, double-click to edit.
- **Pan:** space+drag, middle mouse, or two-finger drag. **Zoom:** wheel/pinch, `Ctrl+0` fit, `Ctrl+1` 100%.
- Double-click a part: edit ref/value inline. Properties panel edits type-specific props (e.g. gate input count, IC pin names).
- Undo/redo (`Ctrl+Z`, `Ctrl+Shift+Z`), copy/paste/duplicate (`Ctrl+C/V/D`) with new ids and offset, select all.
- Moving a part drags its connected wire endpoints and re-routes them.
- Show subtle live DRC hints: unconnected pin markers (small hollow circles), overlapping parts warning. Can be toggled off.

---

## 7. Wire routing

- Orthogonal (Manhattan) segments only; implement in `geometry/router.ts` as pure, tested functions.
- v1 algorithm: L/Z-shaped routes with a simple heuristic that prefers leaving pins along their `dir`, avoids passing through the source/target part bbox, and minimizes bends. Allow user `via` points to override.
- v2 (stretch, after v1 is solid): A* on the grid with part bboxes as obstacles and a bend penalty.
- Merge collinear segments; derive junction dots when 3+ connections meet; wires crossing without a junction render a small hop or plain crossing (setting).

---

## 8. Obsidian integration details

- `registerMarkdownCodeBlockProcessor("circuit", handler)` renders SVG; wrap in a container with class `circuit-sketch` and an Edit button (visible on hover, always visible on touch).
- **Write-back:** use `ctx.getSectionInfo(el)` to find the block's line range; replace only the JSON body between fences using the editor (`app.workspace.activeEditor`) when available, otherwise `app.vault.process` on the file. Preserve the user's other content byte-for-byte. Handle the case where the note changed since opening (re-locate the block by index, compare, warn on mismatch).
- Commands: "Insert new circuit", "Edit circuit at cursor", "Export circuit as SVG", "Export circuit as PNG", "Copy SPICE netlist".
- Settings: default grid size, snap on/off, wire style, gate symbol standard (ANSI/IEC), resistor style, show unconnected-pin markers, default export scale.
- Register and clean up everything via `this.register*` helpers so unloading the plugin leaves no leaks.
- Respect Live Preview: the processor must handle re-renders without flicker; debounce re-render on source change.

---

## 9. Export

- SVG: standalone with inlined resolved colors (theme-independent, light background by default, option for transparent).
- PNG: render the SVG to canvas at a user-selected scale, saved into the vault (e.g. `attachments/`) and optionally embedded as `![[...]]`.
- SPICE netlist (basic): build nets from pin connectivity (union-find over wires/junctions), emit via each symbol's `netlist.spice` template. Copy to clipboard. Include unit tests with a simple RC example.

---

## 10. Non-functional requirements

- Smooth at 60fps while dragging with 300 parts and 600 wires on a mid-range phone; target initial render under 50ms for typical diagrams (<50 parts).
- Bundle: `main.js` under 250 KB minified (excluding nothing; Preact keeps this feasible).
- Accessibility: keyboard-operable editor, ARIA labels on toolbar and palette, `<title>`/`<desc>` on rendered SVG (summary like "Circuit with 5 components").
- Security: never use `innerHTML` with user data (labels/values are untrusted text); build the DOM with `createElementNS` and `textContent`.
- Robustness: malformed docs, missing symbol types (render a "?" placeholder box), and huge docs must degrade gracefully.
- i18n-ready strings in one file (English only for now).

---

## 11. Milestones and acceptance criteria

**M1: Foundation and static render.**
Project scaffold, model + validator + serializer + tests, symbol registry with 10 symbols (resistor, capacitor, inductor, diode, LED, battery, ground, AND, OR, NOT), SVG renderer, code block processor.
*Accept:* a hand-written ```circuit block renders correctly in light and dark themes on desktop and mobile; bad JSON shows a friendly error.

**M2: Editor core.**
Modal editor, pan/zoom, grid, palette, place/select/move/delete/rotate/flip, undo/redo, properties panel (ref/value), save/cancel write-back.
*Accept:* create a diagram from scratch, save, close note, reopen, still identical; undo/redo is reliable; the note's other text is untouched.

**M3: Wiring.**
Pin snapping, wire tool, orthogonal router v1, junctions, auto re-route on move, unconnected-pin markers.
*Accept:* build a LED + resistor + battery loop and a 2-gate logic circuit using only the mouse; moving parts keeps wires attached and tidy.

**M4: Full symbol set and polish.**
All symbols from section 5, text labels, copy/paste, multi-select, keyboard shortcuts, touch gestures, settings tab, ANSI/IEC option.
*Accept:* usable comfortably on iPad/phone; all shortcuts documented in a help overlay.

**M5: Export and netlist.**
SVG/PNG export, SPICE netlist, README with GIFs/screenshots, `manifest.json`, `versions.json`, release GitHub Action producing `main.js`, `manifest.json`, `styles.css`.
*Accept:* installable via BRAT; passes Obsidian's community plugin guidelines checklist.

**Stretch:** A* router, subcircuit/grouping, standalone `.circuit` file type with `![[x.circuit]]` embeds, simulation hooks.

---

## 12. Working rules for you (the agent)

- Keep modules small and pure where possible; unit-test geometry, routing, validation, serialization, netlist.
- Don't add dependencies beyond: `obsidian`, `preact`, `@preact/signals`, `esbuild`, `typescript`, `vitest`, `eslint`, `prettier` (+ typings). Justify anything else in `DECISIONS.md`.
- Commit at the end of every milestone with a clear message. Provide a short test plan (manual steps) per milestone in `TESTING.md`.
- At the end of each milestone, report: what was built, how to run it (`npm run dev`, how to symlink into a vault's `.obsidian/plugins/circuit-sketch`), known issues, and the next step.

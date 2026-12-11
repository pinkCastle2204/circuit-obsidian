# Architecture & Implementation Decisions

## Dependencies
- **`typescript-eslint` and `@types/node` (devDependencies):** Added alongside `eslint` and `prettier` so ESLint v10 flat config can lint TypeScript (`src/` and `test/`) cleanly without custom parser glue, and `esbuild.config.mjs` / `version-bump.mjs` resolve Node built-ins cleanly.
- **No `builtin-modules` package:** `esbuild.config.mjs` derives Node external built-ins from `node:module`'s `builtinModules` directly to keep the dependency list minimal.
- **No `jsdom`:** Pure logic modules (model, validation, migration, serialization, geometry, routing, netlist) are kept DOM-free so Vitest runs fast without needing a DOM simulation dependency.

## Data Model & Coordinate System
- **Grid-relative symbol origins:** Every `SymbolDef` places its pins at integer local grid coordinates around `(0, 0)`. This guarantees that all pins remain strictly on integer grid points under any combination of `rot` (`0 | 90 | 180 | 270`) and horizontal `flip`.
- **Transform order:** Part transforms apply horizontal mirror (`flip`) before clockwise rotation (`rot`) and translation (`x, y`). Both `geometry/transform.ts` (`localToWorld`) and SVG `transform="translate(...) rotate(...) scale(...)"` use this identical right-to-left order.
- **Forward-compatible unknown fields:** `validateCircuitObject` preserves unknown own keys across `CircuitDoc`, `Part`, `Wire`, `PinRef`, `Point`, `TextLabel`, and `ViewState` (filtering prototype-pollution keys `__proto__`, `constructor`, `prototype`). `serializeCircuitDoc` writes canonical keys first, then unknown keys sorted lexicographically, with `-0` normalized to `0`.
- **Derived junctions:** Junctions are never stored in JSON; `render/junctions.ts` computes them from wire endpoints, pins, and T-intersections while leaving perpendicular wire crossings without terminating endpoints unmarked.

## Rendering & Theme Integration
- **Shared incremental SVG scene:** `CircuitSvgScene` (`src/render/svg-renderer.ts`) maintains `id -> SVGElement` maps and structural signatures so both static Markdown code blocks and the interactive editor share one renderer. `lastRoutedWires` is reused by `renderEditorOverlay` to avoid double-routing wires on drag frames.
- **Zero hard-coded colors:** All inline diagram strokes, text, error cards, and buttons style via `styles.css` using Obsidian CSS variables (`--text-normal`, `--text-muted`, `--interactive-accent`, `--background-*`, `--text-error`). Standalone SVG export injects a concrete `<style>` block with `LIGHT_EXPORT_PALETTE`.
- **Upright internal symbol text:** `SymbolCtx.text` applies local counter-rotation/un-mirroring around the text anchor so `+`, `&`, `≥1`, and pin labels stay readable regardless of symbol orientation.

## Editor Interactions & Write-Back
- **Pointer Events only:** All canvas gestures (select, marquee, drag, wire draw, palette drag-and-drop, and two-finger pan/pinch-zoom) use unified Pointer Events (`pointerdown/move/up/cancel`, `setPointerCapture`).
- **World mirror algebra:** Flipping a selection horizontally transforms each part via `rot' = (360 - rot) % 360` and `flip' = !flip`, which preserves exact world reflection across all 4 rotations (`0`, `90`, `180`, `270`).
- **Safe write-back:** `writeCircuitBlockBack` prefers the open `MarkdownView` editor (`editor.replaceRange`) and falls back to `app.vault.process`, relocating shifted blocks by index and aborting if external edits conflict with `originalSource`.

## SPICE Netlist Generation
- **Union-Find connectivity:** `generateSpiceNetlist` builds nets across pin coordinates, routed wire segments, and T-junction intersections, assigning node `0` to `ground`/`gnd_rail` and semantic names to `vcc`/port/net-label nodes.
- **Prefix deduplication:** Templates like `R{ref}` emit `R1` (not `RR1`) when `part.ref` already starts with the component prefix letter.

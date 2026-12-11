# Circuit Sketch for Obsidian

Draw clean electronic schematics and digital logic diagrams visually inside Obsidian, store them as diff-friendly JSON inside ```` ```circuit ```` code blocks, and render them inline as theme-aware SVGs on desktop and mobile.

![RC Filter Example](docs/rc-filter.svg)

![Logic Circuit Example](docs/logic-circuit.svg)

---

## Features

- **Inline Theme-Aware SVG Rendering:** Automatically adapts strokes, labels, backgrounds, and highlights to Obsidian's Light/Dark themes and accent color in both Live Preview and Reading view.
- **WYSIWYG Visual Editor:** Large modal editor on desktop, full-screen touch-friendly editor with bottom-sheet panels on mobile (`isDesktopOnly: false`).
- **45+ IEEE / ANSI / IEC Symbols:**
  - **Passives:** Resistor (IEEE zigzag / IEC box), Capacitor, Polarized Capacitor, Inductor, Potentiometer, Fuse, Switch (SPST), Push Button
  - **Sources & Rails:** Battery, DC Source, AC Source, Current Source, Ground, GND Rail, VCC/VDD, Input/Output Signal Ports
  - **Semiconductors:** Diode, Zener, Schottky, LED, Photodiode, NPN, PNP, N-MOSFET, P-MOSFET, Op-Amp
  - **Logic Gates & Sequential:** AND, OR, NOT, NAND, NOR, XOR, XNOR, Buffer (2–4 inputs, ANSI distinctive or IEC rectangular), 2:1 MUX, D Flip-Flop, JK Flip-Flop
  - **ICs & Misc:** Generic IC with configurable left/right pin names, Transformer, Motor, Lamp, Speaker, Crystal, Voltmeter, Ammeter, Net Label
- **Orthogonal Wire Routing & Junctions:** Pin snapping, click-or-drag wiring, bend waypoints, automatic obstacle-aware L/Z routing on component moves, optional crossing bridge hops, and derived junction dots.
- **Live DRC Hints:** Subtle unconnected-pin markers and overlapping-component warnings (toggleable).
- **Safe In-Place Write-Back:** Deterministic JSON serialization (2-space indent, canonical key ordering, unknown fields preserved) that rewrites only the code block body without modifying surrounding note content.
- **Export & Netlist:** Standalone light/transparent SVG export, high-DPI PNG export into your vault with optional `![[...]]` embed, and SPICE netlist generation via union-find connectivity.

---

## Installation

### Via BRAT (Beta Reviewers Auto-update Tool)

1. Install **BRAT** from Obsidian Community Plugins.
2. Open **Settings → BRAT → Add Beta plugin**.
3. Enter `https://github.com/pinkCastle2204/circuit-obsidian` and click **Add Plugin**.
4. Enable **Circuit Sketch** under **Settings → Community plugins**.

### Manual Installation

1. Download `main.js`, `manifest.json`, and `styles.css` from the latest GitHub Release (or build locally with `npm ci && npm run build`).
2. Copy those three files into `<vault>/.obsidian/plugins/circuit-sketch/`.
3. Reload Obsidian and enable **Circuit Sketch** in **Settings → Community plugins**.

---

## Quick Start

1. Open any Markdown note in Live Preview or Source mode.
2. Run **Circuit Sketch: Insert new circuit** from the Command Palette.
3. Place components from the palette (click to place or drag onto the canvas), connect pins using the **Wire (`W`)** tool, and click **Save**.
4. Hover any rendered diagram (or tap on mobile) and click **Edit** to reopen the visual editor.

### Commands

| Command | Description |
| --- | --- |
| `Circuit Sketch: Insert new circuit` | Insert a new ```` ```circuit ```` code block and open the editor |
| `Circuit Sketch: Edit circuit at cursor` | Open the visual editor for the circuit block under the cursor |
| `Circuit Sketch: Export circuit as SVG` | Export a standalone theme-independent `.svg` into the vault |
| `Circuit Sketch: Export circuit as PNG` | Rasterize at 1x–4x scale and save `.png` into the vault |
| `Circuit Sketch: Copy SPICE netlist` | Build union-find nets and copy SPICE netlist to clipboard |

---

## Editor Keyboard & Touch Shortcuts

| Shortcut / Gesture | Action |
| --- | --- |
| `V` / `W` / `T` / `H` | Select / Wire / Text label / Pan tool |
| `R` / `Shift+R` | Rotate selection 90° CW / CCW |
| `F` | Flip selection horizontally |
| `Arrow keys` | Nudge selection by 1 grid unit |
| `Delete` / `Backspace` | Delete selected items |
| `Double-click` | Edit component ref/value or text label inline |
| `Ctrl/Cmd + C / V / D` | Copy / Paste / Duplicate selection |
| `Ctrl/Cmd + Z` / `Ctrl+Shift+Z` | Undo / Redo |
| `Ctrl/Cmd + A` | Select all |
| `Ctrl/Cmd + 0` / `Ctrl/Cmd + 1` | Fit diagram / Reset zoom to 100% |
| `Space + Drag` / `Middle-drag` | Temporary pan |
| `Two-finger drag / Pinch` | Touch pan and zoom |
| `?` | Toggle in-editor shortcuts overlay |

---

## Data Format

Diagrams are stored as versioned JSON inside fenced ```` ```circuit ```` blocks:

```json
{
  "v": 1,
  "grid": 20,
  "parts": [
    { "id": "p_v1", "type": "battery", "x": 2, "y": 4, "rot": 0, "ref": "V1", "value": "5V" },
    { "id": "p_r1", "type": "resistor", "x": 6, "y": 2, "rot": 0, "ref": "R1", "value": "10k" }
  ],
  "wires": [
    { "id": "w_1", "from": { "part": "p_v1", "pin": "1" }, "to": { "part": "p_r1", "pin": "1" } }
  ]
}
```

- Coordinates are stored in grid units so zooming and changing grid size remain lossless.
- Junctions are derived automatically where 3+ wire endpoints/segments/pins meet.
- Unknown JSON fields are preserved across edits for forward compatibility.

---

## Development

```bash
npm install
npm run dev          # Watch mode (esbuild)
npm run build        # Typecheck + production minified bundle
npm test             # Run Vitest unit tests
npm run lint         # ESLint check
npm run format:check # Prettier check
```

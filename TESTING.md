# Circuit Sketch — Manual Test Plan

## Setup
1. Build the plugin (`npm run build`) or run watch mode (`npm run dev`).
2. In your Obsidian vault, symlink this repository into `<vault>/.obsidian/plugins/circuit-sketch`:
   ```bash
   ln -s /home/odvx/circuit-obsidian /path/to/vault/.obsidian/plugins/circuit-sketch
   ```
3. Reload Obsidian (or disable/re-enable **Circuit Sketch** under **Settings → Community plugins**).

---

## Milestone 1: Foundation and Static Render
1. **Insert new block via command:**
   - Open a note in Live Preview.
   - Run command palette → `Circuit Sketch: Insert new circuit`.
   - Verify a fenced ```` ```circuit ```` block with `"v": 1` JSON is inserted at the cursor.
2. **Render sample circuit with all 10 M1 symbols:**
   - Paste the following into a note:
     ````markdown
     ```circuit
     {
       "v": 1,
       "grid": 20,
       "parts": [
         { "id": "p_bat", "type": "battery", "x": 2, "y": 4, "rot": 0, "ref": "V1", "value": "5V" },
         { "id": "p_res", "type": "resistor", "x": 6, "y": 2, "rot": 0, "ref": "R1", "value": "330" },
         { "id": "p_led", "type": "led", "x": 10, "y": 2, "rot": 0, "ref": "D1", "value": "Red" },
         { "id": "p_gnd", "type": "ground", "x": 12, "y": 6, "rot": 0 },
         { "id": "p_cap", "type": "capacitor", "x": 6, "y": 6, "rot": 0, "ref": "C1", "value": "100nF" },
         { "id": "p_ind", "type": "inductor", "x": 16, "y": 2, "rot": 0, "ref": "L1", "value": "10uH" },
         { "id": "p_dio", "type": "diode", "x": 16, "y": 5, "rot": 0, "ref": "D2", "value": "1N4148" },
         { "id": "p_and", "type": "and", "x": 6, "y": 11, "rot": 0, "ref": "U1" },
         { "id": "p_or", "type": "or", "x": 12, "y": 11, "rot": 0, "ref": "U2" },
         { "id": "p_not", "type": "not", "x": 18, "y": 11, "rot": 0, "ref": "U3" }
       ],
       "wires": [
         { "id": "w_1", "from": { "part": "p_bat", "pin": "1" }, "to": { "part": "p_res", "pin": "1" } },
         { "id": "w_2", "from": { "part": "p_res", "pin": "2" }, "to": { "part": "p_led", "pin": "1" } },
         { "id": "w_3", "from": { "part": "p_led", "pin": "2" }, "to": { "part": "p_gnd", "pin": "1" } },
         { "id": "w_4", "from": { "part": "p_bat", "pin": "2" }, "to": { "x": 12, "y": 5 } }
       ]
     }
     ```
     ````
   - Switch between **Live Preview** and **Reading view**: confirm crisp inline SVG rendering with zero clipping.
   - Switch Obsidian appearance between **Light** and **Dark** themes and change the accent color: verify strokes, labels, and button colors adapt automatically.
   - Hover over the diagram on desktop: confirm the **Edit** button appears in the top-right corner; on mobile/narrow viewport, confirm the diagram fits cleanly without overflowing and the **Edit** button stays accessible.
3. **Invalid JSON handling:**
   - Break a comma or set `"rot": 45` inside a ```` ```circuit ```` block.
   - Confirm a clear inline error card appears showing the error message and line/column, without blanking the note.
   - Click **Open JSON / Fix** and verify the cursor jumps to the broken block line in the editor.

---

## Milestone 2: Editor Core
1. **Create from scratch & round-trip:**
   - Run `Circuit Sketch: Insert new circuit` in a note containing surrounding prose, callouts, and frontmatter.
   - In the editor modal, search the palette (`resistor`, `capacitor`, `battery`, `led`) and place several parts (both by click-to-place and drag-from-palette).
   - Pan with `Space+drag` or middle mouse; zoom with wheel, `Ctrl+1` (100%), and `Ctrl+0` (Fit).
   - Select parts, drag to move (grid-snapped), press `R` to rotate, `F` to flip, `Arrow` keys to nudge, double-click to edit ref/value inline, and edit properties in the right panel.
   - Test `Ctrl+Z` (undo) and `Ctrl+Shift+Z` (redo) across drags, rotations, deletes, and property edits.
   - Click **Save**. Close and reopen the note; verify the diagram looks identical and all surrounding note content is byte-for-byte untouched.
2. **Cancel safety:**
   - Reopen the diagram, move/delete parts, click **Cancel**. Verify the note's JSON block is completely unchanged.
3. **Mobile layout:**
   - Test in Obsidian mobile or narrow viewport (<= 768px): confirm full-screen modal, collapsible bottom-sheet palette and properties, touch targets >= 44px, and two-finger pan/pinch-zoom.

---

## Milestone 3: Wiring
1. **LED + resistor + battery loop (mouse only):**
   - Place `battery`, `resistor`, `led`, and `ground` (rotate resistor/LED as desired).
   - Switch to **Wire (`W`)**: hover pins and confirm accent snap ring highlights.
   - Draw wires by **drag-and-release** between `battery (+)` and `resistor (1)`, and by **click-click** (with an intermediate bend click) from `resistor (2)` to `led (A)` and `led (K)` to `ground`.
   - Tap from `battery (-)` onto the existing ground wire: verify a junction snap ring appears and saving/rendering shows a filled junction dot.
2. **2-gate logic circuit & auto re-route:**
   - Place `and`, `or`, `not`, wire `and (Y)` to `or (A)` and `not (Y)` to `or (B)`.
   - Switch to **Select (`V`)** and drag the `or` gate around: confirm connected wires stay attached to pins and re-route cleanly around component bounding boxes without cutting through symbol bodies.
3. **DRC hints:**
   - Verify unconnected pins show subtle hollow circles and overlapping parts show a red dashed warning outline; toggle **DRC** button in toolbar off and on.

---

## Milestone 4: Full Symbol Set & Polish
1. **Full symbol palette & configurable components:**
   - Search and place symbols across all categories (`Passives`, `Semiconductors`, `Sources & Rails`, `Logic Gates`, `ICs`, `Misc`).
   - Place a `nand` gate and change **Inputs** in Properties from `2` to `4`; verify 4 input pins render on grid.
   - Place a `Generic IC` (`ic`) and edit `Left pins` / `Right pins` comma-separated names; verify pins resize dynamically.
2. **Text labels, copy/paste, multi-select:**
   - Use **Text (`T`)** to add a label, double-click to edit multiline text.
   - Drag marquee over a subcircuit, press `Ctrl+C`, `Ctrl+V`, `Ctrl+D`; verify pasted parts get fresh IDs, incremented refs, and preserve internal wires.
3. **Settings & ANSI/IEC switching:**
   - Open **Settings → Circuit Sketch**, toggle **Logic gate standard** (`IEC`), **Resistor style** (`IEC`), and **Wire crossing style** (`Bridge hop`).
   - Re-open or refresh the note/editor and verify symbols and wire bridges reflect the selected standard.
4. **Shortcuts overlay & mobile ergonomics:**
   - Press `?` (or click `?` in toolbar) to verify all shortcuts are documented.
   - Test on iPad/phone or responsive mobile emulation (`<= 768px`): verify bottom sheets, >= 44px controls, and two-finger pan/pinch.

---

## Milestone 5: Export, Netlist & Release Readiness
1. **SVG Export:**
   - Place cursor in a ```` ```circuit ```` block and run `Circuit Sketch: Export circuit as SVG`.
   - Choose light background (and separately test transparent background), export to `attachments/`, and inspect the `.svg` outside Obsidian (browser/image viewer) to verify colors are self-contained and theme-independent.
2. **PNG Export:**
   - Run `Circuit Sketch: Export circuit as PNG` with `2x` scale and "Embed in note" enabled.
   - Verify crisp high-DPI `.png` is saved in `attachments/` and `![[...]]` renders cleanly below the block.
3. **SPICE Netlist:**
   - Build a simple RC circuit (`battery`, `resistor`, `capacitor`, `ground`) and run `Circuit Sketch: Copy SPICE netlist`.
   - Paste clipboard contents and verify valid SPICE node mapping (`0` for ground, matching nodes for connected pins, `.end` terminator).
4. **Bundle & Guidelines Check:**
   - Run `npm run build && npm test && npm run lint && npm run format:check`.
   - Confirm `main.js` < 250 KB, `manifest.json` + `versions.json` + `styles.css` + `LICENSE` + `.github/workflows/release.yml` exist cleanly.

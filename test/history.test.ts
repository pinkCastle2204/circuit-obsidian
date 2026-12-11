import { describe, expect, it } from "vitest";
import {
  copySelectionAction,
  duplicateSelectionAction,
  pasteClipboardAction,
} from "../src/editor/actions";
import {
  AddLabelCommand,
  AddPartCommand,
  DeleteSelectionCommand,
  EditLabelCommand,
  EditPartCommand,
  FlipSelectionCommand,
  HistoryManager,
  MoveSelectionCommand,
  RotateSelectionCommand,
} from "../src/editor/history";
import { createEditorState } from "../src/editor/state";
import { DEFAULT_RENDER_STYLE } from "../src/render/theme";
import { localToWorld } from "../src/geometry/transform";
import {
  createEmptyDoc,
  type CircuitDoc,
  type Part,
  type Rotation,
} from "../src/model/types";
import { initSymbols } from "../src/symbols";

initSymbols();

describe("editor/history", () => {
  it("adds, undoes, and redoes a part cleanly", () => {
    const history = new HistoryManager();
    let doc = createEmptyDoc(20);
    const part: Part = {
      id: "p_1",
      type: "resistor",
      x: 4,
      y: 2,
      rot: 0,
      ref: "R1",
      value: "10k",
    };

    doc = history.execute(doc, new AddPartCommand(part));
    expect(doc.parts).toHaveLength(1);
    expect(history.canUndo).toBe(true);

    const undone = history.undo(doc);
    expect(undone.changed).toBe(true);
    expect(undone.doc.parts).toHaveLength(0);
    expect(history.canRedo).toBe(true);

    const redone = history.redo(undone.doc);
    expect(redone.changed).toBe(true);
    expect(redone.doc.parts).toHaveLength(1);
    expect(redone.doc.parts[0]).toEqual(part);
  });

  it("coalesces continuous drag moves into a single undo entry", () => {
    const history = new HistoryManager(200, 1000);
    let doc: CircuitDoc = {
      v: 1,
      grid: 20,
      parts: [{ id: "p_1", type: "resistor", x: 0, y: 0, rot: 0 }],
      wires: [],
    };

    doc = history.execute(
      doc,
      new MoveSelectionCommand(["p_1"], [], [], 1, 0, "drag_1"),
      100,
    );
    doc = history.execute(
      doc,
      new MoveSelectionCommand(["p_1"], [], [], 2, 1, "drag_1"),
      200,
    );
    doc = history.execute(
      doc,
      new MoveSelectionCommand(["p_1"], [], [], 0, 2, "drag_1"),
      300,
    );

    expect(doc.parts[0]).toMatchObject({ x: 3, y: 3 });

    const undone = history.undo(doc);
    expect(undone.doc.parts[0]).toMatchObject({ x: 0, y: 0 });
    expect(history.canUndo).toBe(false);
  });

  it("rotates multi-part selection around center and undoes losslessly", () => {
    const history = new HistoryManager();
    let doc: CircuitDoc = {
      v: 1,
      grid: 20,
      parts: [
        { id: "p_1", type: "resistor", x: 2, y: 2, rot: 0 },
        { id: "p_2", type: "capacitor", x: 6, y: 2, rot: 0 },
      ],
      wires: [],
    };

    doc = history.execute(
      doc,
      new RotateSelectionCommand(["p_1", "p_2"], [], [], 90, { x: 4, y: 2 }),
    );
    expect(doc.parts[0]).toMatchObject({ x: 4, y: 0, rot: 90 });
    expect(doc.parts[1]).toMatchObject({ x: 4, y: 4, rot: 90 });

    const undone = history.undo(doc);
    expect(undone.doc.parts[0]).toMatchObject({ x: 2, y: 2, rot: 0 });
    expect(undone.doc.parts[1]).toMatchObject({ x: 6, y: 2, rot: 0 });
  });

  it("mirrors parts horizontally across all rotations and flips accurately", () => {
    const rotations: Rotation[] = [0, 90, 180, 270];
    const flips = [false, true];
    const localPin = { x: -2, y: -1 };

    for (const rot of rotations) {
      for (const flip of flips) {
        const part: Part = {
          id: "p_test",
          type: "and",
          x: 3,
          y: 2,
          rot,
          ...(flip ? { flip: true } : {}),
        };
        const beforeWorld = localToWorld(localPin, part);
        const doc: CircuitDoc = { v: 1, grid: 20, parts: [part], wires: [] };

        const cmd = new FlipSelectionCommand(["p_test"], [], [], 0);
        const flippedDoc = cmd.execute(doc);
        const flippedPart = flippedDoc.parts[0]!;
        const afterWorld = localToWorld(localPin, flippedPart);

        expect(afterWorld.x).toBe(-beforeWorld.x);
        expect(afterWorld.y).toBe(beforeWorld.y);

        const roundTrip = cmd.undo(flippedDoc);
        expect(roundTrip.parts[0]).toEqual(part);
      }
    }
  });

  it("deletes selected part cleanly and restores attached wire pin refs on undo", () => {
    const history = new HistoryManager();
    let doc: CircuitDoc = {
      v: 1,
      grid: 20,
      parts: [
        { id: "p_1", type: "resistor", x: 2, y: 0, rot: 0 },
        { id: "p_2", type: "led", x: 6, y: 0, rot: 0 },
      ],
      wires: [
        {
          id: "w_1",
          from: { part: "p_1", pin: "2" },
          to: { part: "p_2", pin: "1" },
        },
      ],
    };

    doc = history.execute(doc, new DeleteSelectionCommand(["p_1"], [], []));
    expect(doc.parts).toHaveLength(1);
    expect(doc.wires).toHaveLength(1);
    // Detached pin endpoint converted to world coordinates (2 + 2, 0) = (4, 0)
    expect(doc.wires[0]!.from).toEqual({ x: 4, y: 0 });

    const undone = history.undo(doc);
    expect(undone.doc.parts).toHaveLength(2);
    expect(undone.doc.wires[0]!.from).toEqual({ part: "p_1", pin: "2" });
  });

  it("coalesces sequential edits to the same part field", () => {
    const history = new HistoryManager(200, 1000);
    const basePart: Part = {
      id: "p_1",
      type: "resistor",
      x: 0,
      y: 0,
      rot: 0,
      value: "1",
    };
    let doc: CircuitDoc = { v: 1, grid: 20, parts: [basePart], wires: [] };

    const p2 = { ...basePart, value: "10" };
    const p3 = { ...basePart, value: "10k" };
    doc = history.execute(doc, new EditPartCommand(basePart, p2, "value"), 100);
    doc = history.execute(doc, new EditPartCommand(p2, p3, "value"), 200);

    expect(doc.parts[0]!.value).toBe("10k");
    const undone = history.undo(doc);
    expect(undone.doc.parts[0]!.value).toBe("1");
  });

  it("copies, pastes, and duplicates subcircuits with fresh ids and remapped pin refs", () => {
    const initialDoc: CircuitDoc = {
      v: 1,
      grid: 20,
      parts: [
        { id: "p_r1", type: "resistor", x: 2, y: 2, rot: 0, ref: "R1" },
        { id: "p_c1", type: "capacitor", x: 8, y: 2, rot: 0, ref: "C1" },
      ],
      wires: [
        {
          id: "w_1",
          from: { part: "p_r1", pin: "2" },
          to: { part: "p_c1", pin: "1" },
        },
      ],
    };

    const state = createEditorState(initialDoc, {
      snapEnabled: true,
      showDrc: true,
      styleOptions: DEFAULT_RENDER_STYLE,
      isMobile: false,
    });
    state.selection.value = {
      parts: new Set(["p_r1", "p_c1"]),
      wires: new Set(["w_1"]),
      labels: new Set(),
    };

    expect(copySelectionAction(state)).toBe(true);
    expect(pasteClipboardAction(state)).toBe(true);

    const docAfterPaste = state.doc.value;
    expect(docAfterPaste.parts).toHaveLength(4);
    expect(docAfterPaste.wires).toHaveLength(2);
    const pastedWire = docAfterPaste.wires[1]!;
    expect("part" in pastedWire.from && pastedWire.from.part).not.toBe("p_r1");
    expect("part" in pastedWire.to && pastedWire.to.part).not.toBe("p_c1");

    expect(duplicateSelectionAction(state)).toBe(true);
    expect(state.doc.value.parts).toHaveLength(6);
  });

  it("adds and edits text labels cleanly with undo", () => {
    const history = new HistoryManager();
    let doc = createEmptyDoc(20);
    doc = history.execute(
      doc,
      new AddLabelCommand({ id: "t_1", x: 3, y: 4, text: "CLK" }),
    );
    expect(doc.labels).toHaveLength(1);
    doc = history.execute(
      doc,
      new EditLabelCommand(
        { id: "t_1", x: 3, y: 4, text: "CLK" },
        { id: "t_1", x: 3, y: 4, text: "CLK_10MHz" },
      ),
    );
    expect(doc.labels?.[0]?.text).toBe("CLK_10MHz");
    doc = history.undo(doc).doc;
    expect(doc.labels?.[0]?.text).toBe("CLK");
    doc = history.undo(doc).doc;
    expect(doc.labels).toBeUndefined();
  });
});

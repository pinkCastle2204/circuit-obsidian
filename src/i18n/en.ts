export const strings = {
  pluginName: "Circuit Sketch",
  commands: {
    insertCircuit: "Insert new circuit",
    editCircuitAtCursor: "Edit circuit at cursor",
    exportSvg: "Export circuit as SVG",
    exportPng: "Export circuit as PNG",
    copySpiceNetlist: "Copy SPICE netlist",
  },
  codeblock: {
    editButton: "Edit",
    editAriaLabel: "Edit circuit diagram",
    errorTitle: "Invalid circuit diagram",
    fixButton: "Open JSON / Fix",
    fixHint: "Edit the circuit code block to fix the JSON syntax or schema.",
    lineCol: (line: number, col: number) => `Line ${line}, column ${col}`,
    unknownSymbol: (type: string) => `Unknown symbol: ${type}`,
    svgTitle: (partCount: number, wireCount: number) =>
      `Circuit diagram with ${partCount} ${partCount === 1 ? "component" : "components"} and ${wireCount} ${wireCount === 1 ? "wire" : "wires"}`,
  },
  errors: {
    emptyJson: 'Circuit block is empty. Expected a JSON object with "v": 1.',
    invalidJson: "Invalid JSON syntax",
    notAnObject: "Circuit diagram must be a JSON object.",
    missingVersion: 'Missing schema version "v". Expected "v": 1.',
    invalidVersion: 'Schema version "v" must be a positive integer.',
    unsupportedVersion: (v: number) =>
      `Unsupported circuit version v=${v}. Please update Circuit Sketch.`,
    invalidGrid: '"grid" must be a finite positive number (between 4 and 200).',
    missingParts: '"parts" must be an array.',
    missingWires: '"wires" must be an array.',
    invalidPart: (i: number) => `parts[${i}] must be an object.`,
    invalidPartId: (i: number) => `parts[${i}].id must be a non-empty string.`,
    duplicatePartId: (id: string) => `Duplicate part id "${id}".`,
    invalidPartType: (i: number) =>
      `parts[${i}].type must be a non-empty string.`,
    invalidPartCoord: (i: number, field: string) =>
      `parts[${i}].${field} must be a finite number.`,
    invalidPartRot: (i: number) =>
      `parts[${i}].rot must be 0, 90, 180, or 270.`,
    invalidPartFlip: (i: number) => `parts[${i}].flip must be a boolean.`,
    invalidPartString: (i: number, field: string) =>
      `parts[${i}].${field} must be a string.`,
    invalidPartProps: (i: number) =>
      `parts[${i}].props must be an object of strings, numbers, or booleans.`,
    invalidWire: (i: number) => `wires[${i}] must be an object.`,
    invalidWireId: (i: number) => `wires[${i}].id must be a non-empty string.`,
    duplicateWireId: (id: string) => `Duplicate wire id "${id}".`,
    invalidEndpoint: (path: string) =>
      `${path} must be a point {x, y} or a pin reference {part, pin}.`,
    invalidVia: (i: number) =>
      `wires[${i}].via must be an array of points {x, y}.`,
    invalidLabels: '"labels" must be an array.',
    invalidLabel: (i: number) => `labels[${i}] must be an object.`,
    invalidLabelId: (i: number) =>
      `labels[${i}].id must be a non-empty string.`,
    duplicateLabelId: (id: string) => `Duplicate label id "${id}".`,
    invalidLabelText: (i: number) => `labels[${i}].text must be a string.`,
    invalidLabelAlign: (i: number) =>
      `labels[${i}].align must be "left", "center", or "right".`,
    invalidView: '"view" must be an object with finite x, y, and zoom > 0.',
    danglingWireRef: (wireId: string, partId: string) =>
      `Wire "${wireId}" references missing part "${partId}".`,
  },
  categories: {
    passive: "Passives",
    semiconductor: "Semiconductors",
    source: "Sources & Rails",
    gate: "Logic Gates",
    ic: "ICs",
    misc: "Misc",
  },
  writeback: {
    missingBlock:
      "Could not find the circuit block in the note. Copy JSON or save aborted to avoid overwriting data.",
    changedBlock:
      "The circuit block changed in the note since you opened the editor. Save canceled to prevent overwriting external edits.",
    fileNotFound: "Could not locate the note file for write-back.",
    saved: "Circuit diagram saved.",
    noBlockAtCursor: "Place the cursor inside a ```circuit code block first.",
  },
  editor: {
    title: "Circuit Sketch Editor",
    save: "Save",
    cancel: "Cancel",
    paletteTitle: "Components",
    paletteSearchPlaceholder: "Search symbols…",
    paletteEmpty: "No matching symbols",
    propertiesTitle: "Properties",
    noSelection: "Document settings",
    gridLabel: "Grid size (px)",
    snapLabel: "Snap to grid",
    refLabel: "Reference",
    valueLabel: "Value",
    positionLabel: "Position",
    rotationLabel: "Rotation",
    flipLabel: "Flip horizontal",
    textLabel: "Text",
    textSizeLabel: "Font size",
    textAlignLabel: "Align",
    zoomLabel: "Zoom",
    fitLabel: "Fit",
    undoLabel: "Undo",
    redoLabel: "Redo",
    rotateLabel: "Rotate",
    flipBtnLabel: "Flip",
    deleteLabel: "Delete",
    togglePalette: "Toggle palette",
    toggleProperties: "Toggle properties",
    tools: {
      select: "Select (V)",
      wire: "Wire (W)",
      text: "Text (T)",
      pan: "Pan (H / Space)",
      place: "Place",
    },
    hints: {
      select:
        "Click or drag to select • Drag parts to move • Double-click to edit",
      place: "Click canvas to place • R to rotate • Esc to cancel",
      wire: "Click a pin or grid point to start wire • Esc to cancel",
      text: "Click canvas to add label • Double-click label to edit",
      pan: "Drag to pan • Scroll or pinch to zoom",
    },
    inlineEditTitle: "Edit Component",
    apply: "Apply",
  },
} as const;

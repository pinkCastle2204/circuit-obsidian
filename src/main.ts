import {
  Notice,
  Plugin,
  type Editor,
  type MarkdownFileInfo,
  type MarkdownView,
} from "obsidian";
import { generateSpiceNetlist } from "./export/netlist";
import { strings } from "./i18n/en";
import { serializeCircuitDoc } from "./model/serialize";
import { createEmptyDoc, type CircuitDoc } from "./model/types";
import { parseCircuitJson } from "./model/validate";
import { createCircuitCodeblockProcessor } from "./obsidian/codeblock";
import { CircuitEditorModal } from "./obsidian/editor-modal";
import { CircuitExportModal } from "./obsidian/export-modal";
import {
  findCircuitBlockAtLine,
  findCircuitBlocksInMarkdown,
  type CircuitBlockSpan,
} from "./obsidian/markdown-blocks";
import type { BlockWriteTarget } from "./obsidian/writeback";
import type { RenderStyleOptions } from "./render/theme";
import {
  CircuitSketchSettingTab,
  DEFAULT_SETTINGS,
  type CircuitSketchSettings,
} from "./settings";
import { initSymbols } from "./symbols";

function resolveTargetCircuitBlock(
  editor: Editor,
): { block: CircuitBlockSpan; doc: CircuitDoc } | null {
  const text = editor.getValue();
  const cursor = editor.getCursor();
  let block = findCircuitBlockAtLine(text, cursor.line);
  if (!block) {
    const all = findCircuitBlocksInMarkdown(text);
    if (all.length === 1 && all[0]) {
      block = all[0];
    }
  }
  if (!block) {
    new Notice(strings.writeback.noBlockAtCursor);
    return null;
  }
  const parsed = parseCircuitJson(block.rawBody);
  if (!parsed.ok) {
    new Notice(`${strings.codeblock.errorTitle}: ${parsed.error.message}`);
    return null;
  }
  return { block, doc: parsed.doc };
}

export default class CircuitSketchPlugin extends Plugin {
  settings: CircuitSketchSettings = { ...DEFAULT_SETTINGS };

  async loadSettings(): Promise<void> {
    const loaded =
      (await this.loadData()) as Partial<CircuitSketchSettings> | null;
    this.settings = { ...DEFAULT_SETTINGS, ...(loaded ?? {}) };
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
  }

  getStyleOptions(): RenderStyleOptions {
    return {
      gateStandard: this.settings.gateStandard,
      resistorStyle: this.settings.resistorStyle,
      wireCrossingStyle: this.settings.wireCrossingStyle,
      showUnconnectedPins: this.settings.showUnconnectedPins,
    };
  }

  private openEditorModal(doc: CircuitDoc, target: BlockWriteTarget): void {
    new CircuitEditorModal({
      app: this.app,
      initialDoc: doc,
      writeTarget: target,
      snapEnabled: this.settings.snapToGrid,
      showDrc: this.settings.showLiveDrcInEditor,
      styleOptions: this.getStyleOptions(),
    }).open();
  }

  override async onload(): Promise<void> {
    initSymbols();
    await this.loadSettings();

    this.addSettingTab(new CircuitSketchSettingTab(this.app, this));

    this.registerMarkdownCodeBlockProcessor(
      "circuit",
      createCircuitCodeblockProcessor({
        app: this.app,
        getStyleOptions: () => this.getStyleOptions(),
        onEditBlock: (doc, target) => this.openEditorModal(doc, target),
      }),
    );

    this.addCommand({
      id: "insert-circuit",
      name: strings.commands.insertCircuit,
      editorCallback: (
        editor: Editor,
        ctx: MarkdownView | MarkdownFileInfo,
      ) => {
        const emptyDoc = createEmptyDoc(this.settings.defaultGridSize);
        const emptyJson = serializeCircuitDoc(emptyDoc);
        const cursor = editor.getCursor();
        const block = `\`\`\`circuit\n${emptyJson}\n\`\`\`\n`;
        editor.replaceSelection(block);

        if (ctx.file) {
          const insertedBlock = findCircuitBlockAtLine(
            editor.getValue(),
            cursor.line,
          );
          if (insertedBlock) {
            this.openEditorModal(emptyDoc, {
              sourcePath: ctx.file.path,
              originalSource: insertedBlock.rawBody,
              lineStart: insertedBlock.fenceStartLine,
              lineEnd: insertedBlock.fenceEndLine,
              blockIndex: insertedBlock.index,
            });
          }
        }
      },
    });

    this.addCommand({
      id: "edit-circuit-at-cursor",
      name: strings.commands.editCircuitAtCursor,
      editorCallback: (
        editor: Editor,
        ctx: MarkdownView | MarkdownFileInfo,
      ) => {
        const resolved = resolveTargetCircuitBlock(editor);
        if (!resolved || !ctx.file) return;
        this.openEditorModal(resolved.doc, {
          sourcePath: ctx.file.path,
          originalSource: resolved.block.rawBody,
          lineStart: resolved.block.fenceStartLine,
          lineEnd: resolved.block.fenceEndLine,
          blockIndex: resolved.block.index,
        });
      },
    });

    this.addCommand({
      id: "export-circuit-svg",
      name: strings.commands.exportSvg,
      editorCallback: (
        editor: Editor,
        ctx: MarkdownView | MarkdownFileInfo,
      ) => {
        const resolved = resolveTargetCircuitBlock(editor);
        if (!resolved) return;
        new CircuitExportModal({
          app: this.app,
          doc: resolved.doc,
          format: "svg",
          defaultScale: this.settings.defaultExportScale,
          defaultFolder: this.settings.exportFolder,
          style: this.getStyleOptions(),
          noteFile: ctx.file ?? null,
          editor,
          insertAfterLine: resolved.block.fenceEndLine,
        }).open();
      },
    });

    this.addCommand({
      id: "export-circuit-png",
      name: strings.commands.exportPng,
      editorCallback: (
        editor: Editor,
        ctx: MarkdownView | MarkdownFileInfo,
      ) => {
        const resolved = resolveTargetCircuitBlock(editor);
        if (!resolved) return;
        new CircuitExportModal({
          app: this.app,
          doc: resolved.doc,
          format: "png",
          defaultScale: this.settings.defaultExportScale,
          defaultFolder: this.settings.exportFolder,
          style: this.getStyleOptions(),
          noteFile: ctx.file ?? null,
          editor,
          insertAfterLine: resolved.block.fenceEndLine,
        }).open();
      },
    });

    this.addCommand({
      id: "copy-spice-netlist",
      name: strings.commands.copySpiceNetlist,
      editorCallback: async (editor: Editor) => {
        const resolved = resolveTargetCircuitBlock(editor);
        if (!resolved) return;
        const result = generateSpiceNetlist(resolved.doc);
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(result.spice);
          new Notice(
            `Copied SPICE netlist (${result.netCount} nets) to clipboard.`,
          );
        } else {
          new Notice("Clipboard API unavailable.");
        }
      },
    });
  }

  override onunload(): void {
    // Cleanup handled by Obsidian Plugin registration lifecycle.
  }
}

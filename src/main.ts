import {
  Notice,
  Plugin,
  type Editor,
  type MarkdownFileInfo,
  type MarkdownView,
} from "obsidian";
import { strings } from "./i18n/en";
import { serializeCircuitDoc } from "./model/serialize";
import { createEmptyDoc, type CircuitDoc } from "./model/types";
import { parseCircuitJson } from "./model/validate";
import { createCircuitCodeblockProcessor } from "./obsidian/codeblock";
import { CircuitEditorModal } from "./obsidian/editor-modal";
import { findCircuitBlockAtLine } from "./obsidian/markdown-blocks";
import type { BlockWriteTarget } from "./obsidian/writeback";
import type { RenderStyleOptions } from "./render/theme";
import {
  CircuitSketchSettingTab,
  DEFAULT_SETTINGS,
  type CircuitSketchSettings,
} from "./settings";
import { initSymbols } from "./symbols";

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
        const cursor = editor.getCursor();
        const block = findCircuitBlockAtLine(editor.getValue(), cursor.line);
        if (!block || !ctx.file) {
          new Notice(strings.writeback.noBlockAtCursor);
          return;
        }
        const parsed = parseCircuitJson(block.rawBody);
        if (!parsed.ok) {
          new Notice(
            `${strings.codeblock.errorTitle}: ${parsed.error.message}`,
          );
          return;
        }
        this.openEditorModal(parsed.doc, {
          sourcePath: ctx.file.path,
          originalSource: block.rawBody,
          lineStart: block.fenceStartLine,
          lineEnd: block.fenceEndLine,
          blockIndex: block.index,
        });
      },
    });
  }

  override onunload(): void {
    // Cleanup handled by Obsidian Plugin registration lifecycle.
  }
}

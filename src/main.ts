import {
  Notice,
  Plugin,
  type Editor,
  type MarkdownView,
  type MarkdownFileInfo,
} from "obsidian";
import { strings } from "./i18n/en";
import { serializeCircuitDoc } from "./model/serialize";
import {
  createEmptyDoc,
  DEFAULT_GRID_SIZE,
  type CircuitDoc,
} from "./model/types";
import { parseCircuitJson } from "./model/validate";
import { createCircuitCodeblockProcessor } from "./obsidian/codeblock";
import { CircuitEditorModal } from "./obsidian/editor-modal";
import { findCircuitBlockAtLine } from "./obsidian/markdown-blocks";
import type { BlockWriteTarget } from "./obsidian/writeback";
import { DEFAULT_RENDER_STYLE, type RenderStyleOptions } from "./render/theme";
import { initSymbols } from "./symbols";

export default class CircuitSketchPlugin extends Plugin {
  private getStyleOptions(): RenderStyleOptions {
    return { ...DEFAULT_RENDER_STYLE };
  }

  private openEditorModal(doc: CircuitDoc, target: BlockWriteTarget): void {
    new CircuitEditorModal({
      app: this.app,
      initialDoc: doc,
      writeTarget: target,
      snapEnabled: true,
      showDrc: true,
      styleOptions: this.getStyleOptions(),
    }).open();
  }

  override async onload(): Promise<void> {
    initSymbols();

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
        const emptyDoc = createEmptyDoc(DEFAULT_GRID_SIZE);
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

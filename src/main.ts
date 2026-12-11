import { Notice, Plugin, type Editor } from "obsidian";
import { strings } from "./i18n/en";
import { serializeCircuitDoc } from "./model/serialize";
import { createEmptyDoc, DEFAULT_GRID_SIZE } from "./model/types";
import { createCircuitCodeblockProcessor } from "./obsidian/codeblock";
import { initSymbols } from "./symbols";

export default class CircuitSketchPlugin extends Plugin {
  override async onload(): Promise<void> {
    initSymbols();

    this.registerMarkdownCodeBlockProcessor(
      "circuit",
      createCircuitCodeblockProcessor({
        app: this.app,
        getStyleOptions: () => ({
          gateStandard: "ansi",
          resistorStyle: "ieee",
          wireCrossingStyle: "plain",
          showUnconnectedPins: false,
        }),
      }),
    );

    this.addCommand({
      id: "insert-circuit",
      name: strings.commands.insertCircuit,
      editorCallback: (editor: Editor) => {
        const emptyJson = serializeCircuitDoc(
          createEmptyDoc(DEFAULT_GRID_SIZE),
        );
        const block = `\`\`\`circuit\n${emptyJson}\n\`\`\`\n`;
        editor.replaceSelection(block);
        new Notice("Inserted circuit block");
      },
    });
  }

  override onunload(): void {
    // All processors and commands registered via Plugin.register* / addCommand are cleaned up by Obsidian.
  }
}

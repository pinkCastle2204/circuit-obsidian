import { Modal, Notice, Platform, type App } from "obsidian";
import { CircuitEditorController } from "../editor/editor";
import { strings } from "../i18n/en";
import type { CircuitDoc } from "../model/types";
import type { RenderStyleOptions } from "../render/theme";
import { writeCircuitBlockBack, type BlockWriteTarget } from "./writeback";

export interface EditorModalOptions {
  app: App;
  initialDoc: CircuitDoc;
  writeTarget: BlockWriteTarget;
  snapEnabled: boolean;
  showDrc: boolean;
  styleOptions: RenderStyleOptions;
  onSaved?: (doc: CircuitDoc, json: string) => void;
}

export class CircuitEditorModal extends Modal {
  private controller: CircuitEditorController | null = null;
  private isMobileLayout: boolean;

  constructor(private readonly opts: EditorModalOptions) {
    super(opts.app);
    this.isMobileLayout = Platform.isMobile || window.innerWidth <= 768;
  }

  override onOpen(): void {
    this.setTitle(strings.editor.title);
    this.modalEl.addClass("circuit-sketch-modal");
    if (this.isMobileLayout) {
      this.modalEl.addClass("is-mobile-modal");
    }

    this.contentEl.empty();
    this.contentEl.addClass("circuit-sketch-modal-content");

    this.controller = new CircuitEditorController({
      host: this.contentEl,
      initialDoc: this.opts.initialDoc,
      isMobile: this.isMobileLayout,
      snapEnabled: this.opts.snapEnabled,
      showDrc: this.opts.showDrc,
      styleOptions: this.opts.styleOptions,
      onSave: async (doc, json) => {
        const res = await writeCircuitBlockBack(
          this.app,
          this.opts.writeTarget,
          json,
        );
        if (res.ok) {
          new Notice(strings.writeback.saved);
          this.opts.onSaved?.(doc, json);
          this.close();
        }
      },
      onCancel: () => {
        this.close();
      },
    });
  }

  override onClose(): void {
    this.controller?.destroy();
    this.controller = null;
    this.contentEl.empty();
  }
}

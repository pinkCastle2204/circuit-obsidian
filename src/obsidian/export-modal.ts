import {
  Modal,
  Notice,
  Setting,
  TFile,
  normalizePath,
  type App,
  type Editor,
} from "obsidian";
import { renderCircuitPngBytes } from "../export/png";
import { buildStandaloneSvgString } from "../export/svg";
import type { CircuitDoc } from "../model/types";
import type { RenderStyleOptions } from "../render/theme";

export interface ExportDialogOptions {
  app: App;
  doc: CircuitDoc;
  format: "svg" | "png";
  defaultScale: number;
  defaultFolder: string;
  style: RenderStyleOptions;
  noteFile: TFile | null;
  editor?: Editor;
  insertAfterLine?: number;
}

async function ensureFolderExists(app: App, folderPath: string): Promise<void> {
  const clean = normalizePath(folderPath);
  if (!clean || clean === ".") return;
  const parts = clean.split("/");
  let current = "";
  for (const part of parts) {
    current = current ? `${current}/${part}` : part;
    if (!app.vault.getAbstractFileByPath(current)) {
      await app.vault.createFolder(current);
    }
  }
}

export class CircuitExportModal extends Modal {
  private fileName: string;
  private folder: string;
  private transparent = false;
  private scale: number;
  private embedInNote = true;

  constructor(private readonly opts: ExportDialogOptions) {
    super(opts.app);
    const stem = opts.noteFile?.basename ?? "circuit";
    const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
    this.fileName = `${stem}-${stamp}.${opts.format}`;
    this.folder = opts.defaultFolder;
    this.scale = opts.defaultScale;
  }

  override onOpen(): void {
    this.setTitle(`Export circuit as ${this.opts.format.toUpperCase()}`);
    const { contentEl } = this;
    contentEl.empty();

    new Setting(contentEl).setName("File name").addText((text) =>
      text.setValue(this.fileName).onChange((val) => {
        this.fileName = val.trim() || this.fileName;
      }),
    );

    new Setting(contentEl).setName("Destination folder").addText((text) =>
      text.setValue(this.folder).onChange((val) => {
        this.folder = val.trim();
      }),
    );

    new Setting(contentEl)
      .setName("Transparent background")
      .setDesc("Omit the default light background fill.")
      .addToggle((toggle) =>
        toggle.setValue(this.transparent).onChange((val) => {
          this.transparent = val;
        }),
      );

    if (this.opts.format === "png") {
      new Setting(contentEl).setName("Scale").addDropdown((dd) =>
        dd
          .addOption("1", "1x")
          .addOption("2", "2x")
          .addOption("3", "3x")
          .addOption("4", "4x")
          .setValue(String(this.scale))
          .onChange((val) => {
            this.scale = Number(val) || 2;
          }),
      );
    }

    if (this.opts.editor) {
      new Setting(contentEl)
        .setName("Embed in note")
        .setDesc("Insert ![[...]] link below the circuit block.")
        .addToggle((toggle) =>
          toggle.setValue(this.embedInNote).onChange((val) => {
            this.embedInNote = val;
          }),
        );
    }

    new Setting(contentEl)
      .addButton((btn) =>
        btn.setButtonText("Cancel").onClick(() => this.close()),
      )
      .addButton((btn) =>
        btn
          .setButtonText("Export")
          .setCta()
          .onClick(async () => {
            await this.performExport();
          }),
      );
  }

  private async performExport(): Promise<void> {
    try {
      const ext = `.${this.opts.format}`;
      const safeName = this.fileName.endsWith(ext)
        ? this.fileName
        : `${this.fileName}${ext}`;
      const folder = this.folder ? normalizePath(this.folder) : "";
      if (folder) {
        await ensureFolderExists(this.app, folder);
      }
      const targetPath = normalizePath(
        folder ? `${folder}/${safeName}` : safeName,
      );

      if (this.opts.format === "svg") {
        const { svgString } = buildStandaloneSvgString(this.opts.doc, {
          style: this.opts.style,
          transparent: this.transparent,
        });
        const existing = this.app.vault.getAbstractFileByPath(targetPath);
        if (existing instanceof TFile) {
          await this.app.vault.process(existing, () => svgString);
        } else if (!existing) {
          await this.app.vault.create(targetPath, svgString);
        } else {
          throw new Error(`Target path "${targetPath}" is a folder.`);
        }
      } else {
        const bytes = await renderCircuitPngBytes(this.opts.doc, {
          style: this.opts.style,
          scale: this.scale,
          transparent: this.transparent,
        });
        const existing = this.app.vault.getAbstractFileByPath(targetPath);
        if (existing instanceof TFile) {
          await this.app.vault.modifyBinary(existing, bytes);
        } else if (!existing) {
          await this.app.vault.createBinary(targetPath, bytes);
        } else {
          throw new Error(`Target path "${targetPath}" is a folder.`);
        }
      }

      if (this.embedInNote && this.opts.editor) {
        const line =
          this.opts.insertAfterLine !== undefined
            ? this.opts.insertAfterLine + 1
            : this.opts.editor.getCursor().line;
        const clampedLine = Math.min(line, this.opts.editor.lineCount());
        this.opts.editor.replaceRange(`\n![[${targetPath}]]\n`, {
          line: clampedLine,
          ch: 0,
        });
      }

      new Notice(`Exported ${targetPath}`);
      this.close();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      new Notice(`Export failed: ${msg}`);
    }
  }
}

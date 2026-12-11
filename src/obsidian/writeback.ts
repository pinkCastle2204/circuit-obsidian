import {
  MarkdownView,
  Notice,
  TFile,
  type App,
  type MarkdownPostProcessorContext,
} from "obsidian";
import { strings } from "../i18n/en";
import {
  findTargetBlock,
  normalizeNewlines,
  replaceCircuitBlockBody,
  type CircuitBlockSpan,
} from "./markdown-blocks";

export interface BlockWriteTarget {
  sourcePath: string;
  originalSource: string;
  lineStart?: number;
  lineEnd?: number;
  blockIndex?: number;
}

export function captureBlockWriteTarget(
  app: App,
  source: string,
  el: HTMLElement,
  ctx: MarkdownPostProcessorContext,
): BlockWriteTarget {
  const section = ctx.getSectionInfo(el);
  let blockIndex: number | undefined;

  if (section) {
    const view = app.workspace.getActiveViewOfType(MarkdownView);
    if (view && view.file?.path === ctx.sourcePath) {
      const target = findTargetBlock(
        view.editor.getValue(),
        source,
        section.lineStart,
      );
      if (target.status === "matched") {
        blockIndex = target.block.index;
      }
    }
  }

  return {
    sourcePath: ctx.sourcePath,
    originalSource: source,
    lineStart: section?.lineStart,
    lineEnd: section?.lineEnd,
    blockIndex,
  };
}

function findActiveEditorForPath(
  app: App,
  sourcePath: string,
): MarkdownView | null {
  const activeView = app.workspace.getActiveViewOfType(MarkdownView);
  if (activeView && activeView.file?.path === sourcePath) {
    return activeView;
  }
  const leaves = app.workspace.getLeavesOfType("markdown");
  for (const leaf of leaves) {
    const view = leaf.view;
    if (view instanceof MarkdownView && view.file?.path === sourcePath) {
      return view;
    }
  }
  return null;
}

function applyBlockReplaceInEditor(
  view: MarkdownView,
  block: CircuitBlockSpan,
  newJson: string,
): void {
  const editor = view.editor;
  const cleanJson = normalizeNewlines(newJson).replace(/\n+$/, "");
  const replacement = cleanJson.length > 0 ? `${cleanJson}\n` : "";
  editor.replaceRange(
    replacement,
    { line: block.bodyStartLine, ch: 0 },
    { line: block.bodyEndLine, ch: 0 },
  );
}

export async function writeCircuitBlockBack(
  app: App,
  target: BlockWriteTarget,
  newJson: string,
  forceOverwrite = false,
): Promise<{ ok: boolean; mismatch?: boolean }> {
  const view = findActiveEditorForPath(app, target.sourcePath);
  if (view) {
    const currentText = view.editor.getValue();
    const located = findTargetBlock(
      currentText,
      target.originalSource,
      target.lineStart,
      target.blockIndex,
    );

    if (located.status === "missing") {
      new Notice(strings.writeback.missingBlock);
      return { ok: false };
    }
    if (located.status === "mismatch" && (!forceOverwrite || !located.block)) {
      new Notice(strings.writeback.changedBlock);
      return { ok: false, mismatch: true };
    }

    const block = located.block;
    if (!block) {
      new Notice(strings.writeback.missingBlock);
      return { ok: false };
    }
    applyBlockReplaceInEditor(view, block, newJson);
    target.originalSource = newJson;
    target.lineStart = block.fenceStartLine;
    target.blockIndex = block.index;
    return { ok: true };
  }

  const abstractFile = app.vault.getAbstractFileByPath(target.sourcePath);
  if (!(abstractFile instanceof TFile)) {
    new Notice(strings.writeback.fileNotFound);
    return { ok: false };
  }

  let outcome: { ok: boolean; mismatch?: boolean } = { ok: false };
  await app.vault.process(abstractFile, (content) => {
    const located = findTargetBlock(
      content,
      target.originalSource,
      target.lineStart,
      target.blockIndex,
    );
    if (located.status === "missing") {
      outcome = { ok: false };
      return content;
    }
    if (located.status === "mismatch" && (!forceOverwrite || !located.block)) {
      outcome = { ok: false, mismatch: true };
      return content;
    }
    const block = located.block;
    if (!block) {
      outcome = { ok: false };
      return content;
    }
    target.originalSource = newJson;
    target.lineStart = block.fenceStartLine;
    target.blockIndex = block.index;
    outcome = { ok: true };
    return replaceCircuitBlockBody(content, block, newJson);
  });

  if (!outcome.ok) {
    new Notice(
      outcome.mismatch
        ? strings.writeback.changedBlock
        : strings.writeback.missingBlock,
    );
  }
  return outcome;
}

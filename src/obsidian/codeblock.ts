import {
  MarkdownRenderChild,
  MarkdownView,
  Notice,
  type App,
  type MarkdownPostProcessorContext,
} from "obsidian";
import { strings } from "../i18n/en";
import { parseCircuitJson, type ParseError } from "../model/validate";
import { renderCircuitSvg } from "../render/svg-renderer";
import type { RenderStyleOptions } from "../render/theme";

export interface CodeblockHandlerDeps {
  app: App;
  getStyleOptions: () => Partial<RenderStyleOptions>;
  onEditBlock?: (
    source: string,
    el: HTMLElement,
    ctx: MarkdownPostProcessorContext,
  ) => void;
}

function jumpToBlockLine(
  app: App,
  el: HTMLElement,
  ctx: MarkdownPostProcessorContext,
  errorLineOffset?: number,
): void {
  const section = ctx.getSectionInfo(el);
  const view = app.workspace.getActiveViewOfType(MarkdownView);
  if (!view || !section) {
    new Notice(strings.codeblock.fixHint);
    return;
  }
  // lineStart points to opening ```circuit fence; JSON body starts on lineStart + 1
  const targetLine =
    section.lineStart + (errorLineOffset ? Math.max(1, errorLineOffset) : 1);
  const clampedLine = Math.min(targetLine, Math.max(0, section.lineEnd - 1));
  view.editor.setCursor({ line: clampedLine, ch: 0 });
  view.editor.focus();
}

function renderParseError(
  container: HTMLElement,
  error: ParseError,
  onFix: () => void,
): void {
  const box = container.createDiv({ cls: "circuit-sketch-error" });

  const header = box.createDiv({ cls: "circuit-sketch-error-header" });
  const titleEl = header.createSpan({ cls: "circuit-sketch-error-title" });
  titleEl.textContent = strings.codeblock.errorTitle;

  if (error.line !== undefined && error.column !== undefined) {
    const locEl = header.createSpan({ cls: "circuit-sketch-error-loc" });
    locEl.textContent = strings.codeblock.lineCol(error.line, error.column);
  }

  const msgEl = box.createDiv({ cls: "circuit-sketch-error-message" });
  msgEl.textContent = error.message;

  const actions = box.createDiv({ cls: "circuit-sketch-error-actions" });
  const fixBtn = actions.createEl("button", {
    cls: "circuit-sketch-fix-btn",
    type: "button",
  });
  fixBtn.textContent = strings.codeblock.fixButton;
  fixBtn.addEventListener("click", (evt) => {
    evt.preventDefault();
    evt.stopPropagation();
    onFix();
  });
}

export function createCircuitCodeblockProcessor(deps: CodeblockHandlerDeps) {
  return (
    source: string,
    el: HTMLElement,
    ctx: MarkdownPostProcessorContext,
  ): void => {
    const container = el.createDiv({ cls: "circuit-sketch" });
    const child = new MarkdownRenderChild(container);
    ctx.addChild(child);

    const parsed = parseCircuitJson(source);
    if (!parsed.ok) {
      renderParseError(container, parsed.error, () => {
        jumpToBlockLine(deps.app, el, ctx, parsed.error.line);
      });
      return;
    }

    const svgWrap = container.createDiv({ cls: "circuit-sketch-svg-wrap" });
    const svg = renderCircuitSvg(parsed.doc, {
      style: deps.getStyleOptions(),
    });
    svgWrap.appendChild(svg);

    const editBtn = container.createEl("button", {
      cls: "circuit-sketch-edit-btn",
      type: "button",
      attr: {
        "aria-label": strings.codeblock.editAriaLabel,
      },
    });
    editBtn.textContent = strings.codeblock.editButton;
    editBtn.addEventListener("click", (evt) => {
      evt.preventDefault();
      evt.stopPropagation();
      if (deps.onEditBlock) {
        deps.onEditBlock(source, el, ctx);
      } else {
        jumpToBlockLine(deps.app, el, ctx);
      }
    });
  };
}

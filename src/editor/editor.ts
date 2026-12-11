import { effect } from "@preact/signals";
import { h, render } from "preact";
import { serializeCircuitDoc } from "../model/serialize";
import type { CircuitDoc } from "../model/types";
import { CircuitSvgScene } from "../render/svg-renderer";
import type { RenderStyleOptions } from "../render/theme";
import { fitDiagramToViewport } from "./actions";
import { attachEditorInput } from "./input";
import { renderEditorOverlay, updateEditorGridLayer } from "./overlay";
import { createEditorState, type EditorState } from "./state";
import { EditorApp } from "./ui/EditorApp";

export interface EditorMountOptions {
  host: HTMLElement;
  initialDoc: CircuitDoc;
  isMobile: boolean;
  snapEnabled: boolean;
  showDrc: boolean;
  styleOptions: RenderStyleOptions;
  onSave: (doc: CircuitDoc, serializedJson: string) => void;
  onCancel: () => void;
}

export class CircuitEditorController {
  readonly state: EditorState;
  private readonly host: HTMLElement;
  private readonly scene: CircuitSvgScene;
  private canvasEl: HTMLDivElement | null = null;
  private cleanupInput: (() => void) | null = null;
  private cleanupEffects: (() => void) | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private initialFitDone = false;

  constructor(private readonly opts: EditorMountOptions) {
    this.host = opts.host;
    this.state = createEditorState(opts.initialDoc, {
      snapEnabled: opts.snapEnabled,
      showDrc: opts.showDrc,
      styleOptions: opts.styleOptions,
      isMobile: opts.isMobile,
    });
    this.scene = new CircuitSvgScene();
    this.scene.svg.classList.add("cs-editor-svg");

    render(
      h(EditorApp, {
        state: this.state,
        isMobile: opts.isMobile,
        onCanvasMount: (el: HTMLDivElement | null) =>
          this.handleCanvasMount(el),
        onSave: () => this.handleSave(),
        onCancel: () => this.opts.onCancel(),
      }),
      this.host,
    );
  }

  private handleCanvasMount(el: HTMLDivElement | null): void {
    if (el === this.canvasEl) return;
    this.cleanupCanvas();
    this.canvasEl = el;
    if (!el) return;

    el.appendChild(this.scene.svg);

    const keyTarget =
      (this.host.querySelector(".cs-editor-root") as HTMLElement | null) ?? el;

    this.cleanupInput = attachEditorInput({
      state: this.state,
      canvasHost: el,
      keyTarget,
      onSaveRequested: () => this.handleSave(),
      onCloseRequested: () => this.opts.onCancel(),
    });

    this.resizeObserver = new ResizeObserver(() => {
      this.syncGridAndFit();
    });
    this.resizeObserver.observe(el);

    this.cleanupEffects = effect(() => {
      const doc = this.state.doc.value;
      const vp = this.state.viewport.value;
      const style = this.state.styleOptions.value;
      // Read overlay signals so effect tracks them reactively
      void this.state.selection.value;
      void this.state.tool.value;
      void this.state.armedSymbol.value;
      void this.state.placeRotation.value;
      void this.state.ghostPos.value;
      void this.state.wireDraft.value;
      void this.state.hoverPin.value;
      void this.state.hoverWirePt.value;
      void this.state.marqueeRect.value;
      void this.state.showDrc.value;

      this.scene.viewportEl.setAttribute(
        "transform",
        `translate(${vp.x} ${vp.y}) scale(${vp.zoom})`,
      );
      this.scene.update(doc, { style });
      renderEditorOverlay(this.scene, this.state);

      if (this.canvasEl) {
        const rect = this.canvasEl.getBoundingClientRect();
        updateEditorGridLayer(
          this.scene,
          this.state,
          Math.max(400, rect.width),
          Math.max(300, rect.height),
        );
      }
    });

    requestAnimationFrame(() => {
      this.syncGridAndFit();
      keyTarget.focus({ preventScroll: true });
    });
  }

  private syncGridAndFit(): void {
    if (!this.canvasEl) return;
    const rect = this.canvasEl.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    if (!this.initialFitDone) {
      this.initialFitDone = true;
      if (!this.opts.initialDoc.view) {
        fitDiagramToViewport(this.state, rect.width, rect.height);
      }
    }

    updateEditorGridLayer(this.scene, this.state, rect.width, rect.height);
  }

  private handleSave(): void {
    const vp = this.state.viewport.value;
    const finalDoc: CircuitDoc = {
      ...this.state.doc.value,
      view: {
        x: Math.round(vp.x * 100) / 100,
        y: Math.round(vp.y * 100) / 100,
        zoom: Math.round(vp.zoom * 1000) / 1000,
      },
    };
    const json = serializeCircuitDoc(finalDoc);
    this.opts.onSave(finalDoc, json);
  }

  private cleanupCanvas(): void {
    this.cleanupInput?.();
    this.cleanupInput = null;
    this.cleanupEffects?.();
    this.cleanupEffects = null;
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
  }

  destroy(): void {
    this.cleanupCanvas();
    render(null, this.host);
  }
}

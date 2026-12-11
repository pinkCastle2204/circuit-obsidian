import { afterEach, describe, expect, it } from "vitest";
import { buildStandaloneSvgString } from "../src/export/svg";
import type { CircuitDoc } from "../src/model/types";
import { CircuitSvgScene } from "../src/render/svg-renderer";
import { DEFAULT_RENDER_STYLE } from "../src/render/theme";
import { initSymbols } from "../src/symbols";

initSymbols();

class MiniSvgNode {
  readonly tagName: string;
  readonly attrs = new Map<string, string>();
  readonly children: MiniSvgNode[] = [];
  parentNode: MiniSvgNode | null = null;
  private _text = "";
  private readonly classes = new Set<string>();

  constructor(tagName: string) {
    this.tagName = tagName;
  }

  get firstChild(): MiniSvgNode | null {
    return this.children[0] ?? null;
  }

  get textContent(): string {
    return this._text;
  }

  set textContent(v: string) {
    this._text = v;
  }

  readonly classList = {
    add: (...tokens: string[]) => {
      for (const t of tokens) this.classes.add(t);
      this.attrs.set("class", Array.from(this.classes).join(" "));
    },
    contains: (token: string) => this.classes.has(token),
  };

  setAttribute(k: string, v: string): void {
    this.attrs.set(k, v);
    if (k === "class") {
      this.classes.clear();
      for (const t of v.split(/\s+/).filter(Boolean)) {
        this.classes.add(t);
      }
    }
  }

  getAttribute(k: string): string | null {
    return this.attrs.get(k) ?? null;
  }

  appendChild(node: MiniSvgNode): MiniSvgNode {
    node.parentNode = this;
    this.children.push(node);
    return node;
  }

  append(...nodes: MiniSvgNode[]): void {
    for (const n of nodes) this.appendChild(n);
  }

  insertBefore(newNode: MiniSvgNode, refNode: MiniSvgNode | null): MiniSvgNode {
    newNode.parentNode = this;
    if (!refNode) {
      this.children.push(newNode);
      return newNode;
    }
    const idx = this.children.indexOf(refNode);
    if (idx === -1) {
      this.children.push(newNode);
    } else {
      this.children.splice(idx, 0, newNode);
    }
    return newNode;
  }

  replaceChild(newNode: MiniSvgNode, oldNode: MiniSvgNode): MiniSvgNode {
    const idx = this.children.indexOf(oldNode);
    if (idx !== -1) {
      newNode.parentNode = this;
      oldNode.parentNode = null;
      this.children[idx] = newNode;
    }
    return oldNode;
  }

  replaceChildren(...nodes: MiniSvgNode[]): void {
    for (const c of this.children) c.parentNode = null;
    this.children.length = 0;
    this.append(...nodes);
  }

  remove(): void {
    if (!this.parentNode) return;
    const idx = this.parentNode.children.indexOf(this);
    if (idx !== -1) {
      this.parentNode.children.splice(idx, 1);
    }
    this.parentNode = null;
  }

  querySelector(selector: string): MiniSvgNode | null {
    const [tagPart, clsPart] = selector.split(".");
    const match = (n: MiniSvgNode): boolean => {
      if (tagPart && n.tagName !== tagPart) return false;
      if (clsPart && !n.classes.has(clsPart)) return false;
      return true;
    };
    for (const c of this.children) {
      if (match(c)) return c;
      const deep = c.querySelector(selector);
      if (deep) return deep;
    }
    return null;
  }

  toXml(): string {
    const attrStr = Array.from(this.attrs.entries())
      .map(
        ([k, v]) =>
          ` ${k}="${v
            .replace(/&/g, "&amp;")
            .replace(/"/g, "&quot;")
            .replace(/</g, "&lt;")}"`,
      )
      .join("");
    if (this.children.length === 0 && !this._text) {
      return `<${this.tagName}${attrStr}/>`;
    }
    const escapedText = this._text
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
    const inner = this.children.map((c) => c.toXml()).join("") + escapedText;
    return `<${this.tagName}${attrStr}>${inner}</${this.tagName}>`;
  }
}

function installSvgDomShim(): void {
  (globalThis as unknown as { document: unknown }).document = {
    createElementNS: (_ns: string, tag: string) => new MiniSvgNode(tag),
  };
  (globalThis as unknown as { XMLSerializer: unknown }).XMLSerializer = class {
    serializeToString(node: MiniSvgNode): string {
      return node.toXml();
    }
  };
}

describe("render & export/svg", () => {
  const origDoc = (globalThis as unknown as { document?: unknown }).document;
  const origSer = (globalThis as unknown as { XMLSerializer?: unknown })
    .XMLSerializer;

  afterEach(() => {
    (globalThis as unknown as { document?: unknown }).document = origDoc;
    (globalThis as unknown as { XMLSerializer?: unknown }).XMLSerializer =
      origSer;
  });

  it("performs incremental DOM updates preserving unchanged part nodes", () => {
    installSvgDomShim();
    const scene = new CircuitSvgScene();
    const doc1: CircuitDoc = {
      v: 1,
      grid: 20,
      parts: [
        { id: "r1", type: "resistor", x: 2, y: 2, rot: 0, ref: "R1" },
        { id: "c1", type: "capacitor", x: 6, y: 2, rot: 0, ref: "C1" },
      ],
      wires: [],
    };
    scene.update(doc1, { style: DEFAULT_RENDER_STYLE });
    const r1Before = (scene.partsLayer as unknown as MiniSvgNode).children[0];
    const c1Before = (scene.partsLayer as unknown as MiniSvgNode).children[1];

    // Move c1 only; r1 DOM element must be reused untouched
    const doc2: CircuitDoc = {
      ...doc1,
      parts: [doc1.parts[0]!, { ...doc1.parts[1]!, x: 8 }],
    };
    scene.update(doc2, { style: DEFAULT_RENDER_STYLE });
    const r1After = (scene.partsLayer as unknown as MiniSvgNode).children[0];
    expect(r1After).toBe(r1Before);
    expect(c1Before).toBeDefined();
  });

  it("renders standalone SVG with resolved colors, title, and XSS-safe text escaping", () => {
    installSvgDomShim();
    const doc: CircuitDoc = {
      v: 1,
      grid: 20,
      parts: [
        {
          id: "r1",
          type: "resistor",
          x: 4,
          y: 2,
          rot: 0,
          ref: "R1",
          value: "<script>alert(1)</script>",
        },
        { id: "u_bad", type: "nonexistent_chip", x: 10, y: 2, rot: 0 },
      ],
      wires: [{ id: "w1", from: { part: "r1", pin: "2" }, to: { x: 8, y: 2 } }],
    };

    const { svgString, width, height } = buildStandaloneSvgString(doc, {
      style: DEFAULT_RENDER_STYLE,
      transparent: false,
    });

    expect(width).toBeGreaterThan(0);
    expect(height).toBeGreaterThan(0);
    expect(svgString).toContain(
      "<title>Circuit diagram with 2 components and 1 wire</title>",
    );
    expect(svgString).toContain('fill="#ffffff"');
    expect(svgString).not.toContain("<script>");
    expect(svgString).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(svgString).toContain("cs-unknown-symbol");
  });
});

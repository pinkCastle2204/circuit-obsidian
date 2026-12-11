import { describe, expect, it } from "vitest";
import {
  findCircuitBlockAtLine,
  findCircuitBlocksInMarkdown,
  findTargetBlock,
  replaceCircuitBlockBody,
} from "../src/obsidian/markdown-blocks";

describe("obsidian/markdown-blocks write-back", () => {
  it("finds multiple circuit blocks and locates block at cursor line", () => {
    const md = [
      "# Heading",
      "",
      "```ts",
      "const x = 1;",
      "```",
      "",
      "```circuit",
      '{"v":1,"grid":20,"parts":[],"wires":[]}',
      "```",
      "",
      "~~~circuit",
      '{"v":1,"grid":24,"parts":[],"wires":[]}',
      "~~~",
    ].join("\n");

    const blocks = findCircuitBlocksInMarkdown(md);
    expect(blocks).toHaveLength(2);
    expect(blocks[0]!.index).toBe(0);
    expect(blocks[1]!.index).toBe(1);
    expect(blocks[1]!.fenceChar).toBe("~");

    expect(findCircuitBlockAtLine(md, 7)?.index).toBe(0);
    expect(findCircuitBlockAtLine(md, 11)?.index).toBe(1);
    expect(findCircuitBlockAtLine(md, 3)).toBeNull();
  });

  it("replaces only the JSON body while preserving CRLF and all other text byte-for-byte", () => {
    const originalBody =
      '{\r\n  "v": 1,\r\n  "grid": 20,\r\n  "parts": [],\r\n  "wires": []\r\n}';
    const prefix =
      "# Title\r\n\r\nSome unicode text: café Ω µF.\r\n\r\n```circuit\r\n";
    const suffix = "\r\n```\r\n\r\nTrailing paragraph.\r\n";
    const fullDoc = prefix + originalBody + suffix;

    const blocks = findCircuitBlocksInMarkdown(fullDoc);
    expect(blocks).toHaveLength(1);

    const newBody =
      '{\n  "v": 1,\n  "grid": 20,\n  "parts": [\n    {"id":"p_1","type":"resistor","x":2,"y":2,"rot":0}\n  ],\n  "wires": []\n}';
    const updated = replaceCircuitBlockBody(fullDoc, blocks[0]!, newBody);

    expect(updated.startsWith(prefix)).toBe(true);
    expect(updated.endsWith(suffix)).toBe(true);
    expect(updated).toContain('"p_1"');
    expect(updated).toContain("\r\n");
  });

  it("relocates shifted blocks by index and flags external mismatches", () => {
    const body = '{"v":1,"grid":20,"parts":[],"wires":[]}';
    const md = [
      "Inserted paragraph 1",
      "Inserted paragraph 2",
      "```circuit",
      body,
      "```",
    ].join("\n");

    const shifted = findTargetBlock(md, body, 0, 0);
    expect(shifted.status).toBe("matched");
    if (shifted.status === "matched") {
      expect(shifted.block.fenceStartLine).toBe(2);
    }

    const modifiedMd = md.replace('"grid":20', '"grid":25');
    const mismatch = findTargetBlock(modifiedMd, body, 2, 0);
    expect(mismatch.status).toBe("mismatch");
  });
});

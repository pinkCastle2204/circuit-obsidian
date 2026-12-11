export interface CircuitBlockSpan {
  index: number;
  fenceStartLine: number;
  fenceEndLine: number;
  bodyStartLine: number;
  bodyEndLine: number;
  fenceChar: "`" | "~";
  fenceLength: number;
  rawBody: string;
}

export function detectLineEnding(text: string): "\r\n" | "\n" {
  return text.includes("\r\n") ? "\r\n" : "\n";
}

export function normalizeNewlines(text: string): string {
  return text.replace(/\r\n/g, "\n");
}

/**
 * Finds all fenced ```circuit (or ~~~circuit) code blocks in markdown text.
 */
export function findCircuitBlocksInMarkdown(text: string): CircuitBlockSpan[] {
  const lines = normalizeNewlines(text).split("\n");
  const blocks: CircuitBlockSpan[] = [];

  let openFence: {
    startLine: number;
    fenceChar: "`" | "~";
    fenceLength: number;
    isCircuit: boolean;
  } | null = null;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? "";
    const trimmed = line.trimStart();

    if (!openFence) {
      const openMatch = /^(`{3,}|~{3,})\s*([^\s`]*)/.exec(trimmed);
      if (openMatch && openMatch[1]) {
        const marker = openMatch[1];
        const lang = (openMatch[2] ?? "").toLowerCase();
        openFence = {
          startLine: i,
          fenceChar: marker[0] as "`" | "~",
          fenceLength: marker.length,
          isCircuit: lang === "circuit",
        };
      }
      continue;
    }

    const closeMatch = /^(`{3,}|~{3,})\s*$/.exec(trimmed);
    if (
      closeMatch &&
      closeMatch[1] &&
      closeMatch[1][0] === openFence.fenceChar &&
      closeMatch[1].length >= openFence.fenceLength
    ) {
      if (openFence.isCircuit) {
        const bodyLines = lines.slice(openFence.startLine + 1, i);
        blocks.push({
          index: blocks.length,
          fenceStartLine: openFence.startLine,
          fenceEndLine: i,
          bodyStartLine: openFence.startLine + 1,
          bodyEndLine: i,
          fenceChar: openFence.fenceChar,
          fenceLength: openFence.fenceLength,
          rawBody: bodyLines.join("\n"),
        });
      }
      openFence = null;
    }
  }

  return blocks;
}

export function findCircuitBlockAtLine(
  text: string,
  cursorLine: number,
): CircuitBlockSpan | null {
  const blocks = findCircuitBlocksInMarkdown(text);
  for (const block of blocks) {
    if (
      cursorLine >= block.fenceStartLine &&
      cursorLine <= block.fenceEndLine
    ) {
      return block;
    }
  }
  return null;
}

export function findTargetBlock(
  text: string,
  expectedOriginalBody: string,
  preferredLineStart?: number,
  preferredIndex?: number,
):
  | { status: "matched"; block: CircuitBlockSpan }
  | { status: "mismatch"; block: CircuitBlockSpan | null }
  | { status: "missing" } {
  const blocks = findCircuitBlocksInMarkdown(text);
  if (blocks.length === 0) {
    return { status: "missing" };
  }

  const normalizedExpected = normalizeNewlines(expectedOriginalBody).trim();

  if (preferredLineStart !== undefined) {
    const byLine = blocks.find((b) => b.fenceStartLine === preferredLineStart);
    if (
      byLine &&
      normalizeNewlines(byLine.rawBody).trim() === normalizedExpected
    ) {
      return { status: "matched", block: byLine };
    }
  }

  if (preferredIndex !== undefined && blocks[preferredIndex]) {
    const byIdx = blocks[preferredIndex]!;
    if (normalizeNewlines(byIdx.rawBody).trim() === normalizedExpected) {
      return { status: "matched", block: byIdx };
    }
  }

  const exactMatches = blocks.filter(
    (b) => normalizeNewlines(b.rawBody).trim() === normalizedExpected,
  );
  if (exactMatches.length === 1 && exactMatches[0]) {
    return { status: "matched", block: exactMatches[0] };
  }

  const fallback =
    (preferredIndex !== undefined ? blocks[preferredIndex] : undefined) ??
    (preferredLineStart !== undefined
      ? blocks.find((b) => b.fenceStartLine === preferredLineStart)
      : undefined) ??
    null;

  return { status: "mismatch", block: fallback };
}

/**
 * Replaces ONLY the JSON body lines inside `block`, preserving every other byte
 * (fences, line endings, surrounding markdown) intact.
 */
export function replaceCircuitBlockBody(
  fullMarkdown: string,
  block: CircuitBlockSpan,
  newBody: string,
): string {
  const eol = detectLineEnding(fullMarkdown);
  const lines = fullMarkdown.split(/\r\n|\n/);
  const cleanBody = normalizeNewlines(newBody).replace(/\n+$/, "");
  const bodyLines = cleanBody.length > 0 ? cleanBody.split("\n") : [];

  const updated = [
    ...lines.slice(0, block.bodyStartLine),
    ...bodyLines,
    ...lines.slice(block.bodyEndLine),
  ];
  return updated.join(eol);
}

import type { ExcalidrawHyperlink } from "./types";

export type TextSegment =
  | { type: "plain"; text: string }
  | { type: "link"; text: string; url: string; hyperlinkIndex: number };

const ALLOWED_SCHEMES = ["https:", "http:", "mailto:"];
const MAX_URL_LENGTH = 2048;

/**
 * Parses GFM inline link syntax [label](url) from text.
 * Returns an array of ExcalidrawHyperlink with character offsets into the original text.
 * Fault-tolerant: returns [] on any error, never throws.
 * Spec: GFM inline links only — no reference links, no autolinks, no bare URLs.
 */
export function parseMarkdownLinks(text: string): ExcalidrawHyperlink[] {
  if (!text || typeof text !== "string") {
    return [];
  }

  const results: ExcalidrawHyperlink[] = [];
  // Matches [label](url) where:
  //   - label may contain \] as an escaped bracket
  //   - url may contain one level of balanced parentheses, e.g. /wiki/C_(lang)
  //   - url must not contain ASCII whitespace (GFM spec)
  const LINK_RE = /\[(?:\\.|[^\]])*\]\((?:[^()\s]|\([^()]*\))*\)/g;

  let match: RegExpExecArray | null;
  while ((match = LINK_RE.exec(text)) !== null) {
    const fullMatch = match[0];
    const start = match.index;
    const end = start + fullMatch.length;

    // Extract label: content between [ and ] (first unescaped ])
    const labelEnd = indexOfClosingBracket(fullMatch, 1);
    if (labelEnd === -1) {
      continue;
    }
    const rawLabel = fullMatch.slice(1, labelEnd);
    // Unescape \] → ]
    const label = rawLabel.replace(/\\\]/g, "]");

    // AC7: skip empty labels
    if (!label) {
      continue;
    }

    // Extract url: content between ( and last )
    const urlStart = labelEnd + 2; // skip ](
    const url = fullMatch.slice(urlStart, fullMatch.length - 1);

    results.push({ label, url, start, end });
  }

  return results;
}

/**
 * Validates a URL against the allowlist of safe schemes.
 * Returns true only for https:, http:, and mailto: schemes.
 * Enforces max URL length of 2048 chars.
 * Never throws.
 */
export function validateHyperlinkUrl(url: string): boolean {
  try {
    if (!url || typeof url !== "string") {
      return false;
    }
    if (url.length > MAX_URL_LENGTH) {
      return false;
    }
    const parsed = new URL(url);
    return ALLOWED_SCHEMES.includes(parsed.protocol);
  } catch {
    return false;
  }
}

/**
 * Splits a single line of text into rendering segments (plain and link).
 * Link segments contain the label text only — the raw `[label](url)` syntax
 * is consumed but not included in the rendered output.
 *
 * @param lineText  - The text of this line (no newlines).
 * @param lineCharOffset - The char offset where this line starts in element.text.
 * @param hyperlinks - The full element.hyperlinks array (or []).
 */
export function buildLineSegments(
  lineText: string,
  lineCharOffset: number,
  hyperlinks: readonly ExcalidrawHyperlink[],
): TextSegment[] {
  if (!lineText) {
    return [];
  }

  const lineEnd = lineCharOffset + lineText.length;
  const segments: TextSegment[] = [];

  // Collect links that overlap this line, clamped to line bounds.
  const lineLinks = hyperlinks
    .map((h, index) => ({
      clampedStart: Math.max(h.start, lineCharOffset),
      clampedEnd: Math.min(h.end, lineEnd),
      label: h.label,
      url: h.url,
      hyperlinkIndex: index,
      // rawEnd is the end of the full markdown token in element.text
      rawEnd: h.end,
    }))
    .filter((l) => l.clampedStart < l.clampedEnd)
    .sort((a, b) => a.clampedStart - b.clampedStart);

  // Walk the line, emitting segments.
  // rawCursor tracks position in element.text (absolute).
  let rawCursor = lineCharOffset;

  for (const link of lineLinks) {
    // Plain text before this link
    if (rawCursor < link.clampedStart) {
      const plainText = lineText.slice(
        rawCursor - lineCharOffset,
        link.clampedStart - lineCharOffset,
      );
      if (plainText) {
        segments.push({ type: "plain", text: plainText });
      }
    }

    // Link label segment — visual text is the label, raw chars consumed = [start..end)
    segments.push({
      type: "link",
      text: link.label,
      url: link.url,
      hyperlinkIndex: link.hyperlinkIndex,
    });

    // Jump cursor past the full markdown token (rawEnd = h.end)
    rawCursor = Math.min(link.rawEnd, lineEnd);
  }

  // Remaining plain text after all links
  if (rawCursor < lineEnd) {
    const tail = lineText.slice(rawCursor - lineCharOffset);
    if (tail) {
      segments.push({ type: "plain", text: tail });
    }
  }

  return segments;
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

/**
 * Finds the index of the first unescaped ] in str starting at fromIndex.
 * Returns -1 if not found.
 */
function indexOfClosingBracket(str: string, fromIndex: number): number {
  for (let i = fromIndex; i < str.length; i++) {
    if (str[i] === "\\") {
      i++; // skip escaped char
      continue;
    }
    if (str[i] === "]") {
      return i;
    }
  }
  return -1;
}

export type TextToken =
  | { type: "plain"; text: string }
  | { type: "link"; text: string; url: string };

// Allows one level of balanced parentheses inside the URL (e.g. foo(bar))
const MARKDOWN_LINK_RE = /\[([^\]]+)\]\(((?:[^)(]|\([^)]*\))*)\)/g;

/**
 * Returns null for non-http/https URLs (blocks javascript:, data:, etc.).
 */
export const sanitizeHyperlinkUrl = (url: string): string | null => {
  const trimmed = url.trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : null;
};

/**
 * Splits a string into plain-text and hyperlink tokens by parsing
 * [label](url) markdown syntax. Non-http/https URLs are emitted as plain text.
 */
export const parseTextTokens = (text: string): TextToken[] => {
  const tokens: TextToken[] = [];
  let lastIndex = 0;

  for (const match of text.matchAll(MARKDOWN_LINK_RE)) {
    const [full, label, rawUrl] = match;
    const matchStart = match.index!;

    if (matchStart > lastIndex) {
      tokens.push({ type: "plain", text: text.slice(lastIndex, matchStart) });
    }

    const url = sanitizeHyperlinkUrl(rawUrl);
    if (url) {
      tokens.push({ type: "link", text: label, url });
    } else {
      tokens.push({ type: "plain", text: full });
    }

    lastIndex = matchStart + full.length;
  }

  if (lastIndex < text.length) {
    tokens.push({ type: "plain", text: text.slice(lastIndex) });
  }

  if (tokens.length === 0) {
    tokens.push({ type: "plain", text });
  }

  return tokens;
};

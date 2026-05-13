const MARKDOWN_LINK_RE = /^\[([^\]]+)\]\(([^)]+)\)$/;
const BLOCKED_PROTOCOLS = /^(javascript|data):/i;

export function parseMarkdownLink(
  text: string,
): { label: string; url: string } | null {
  const match = text.trim().match(MARKDOWN_LINK_RE);
  if (!match) {
    return null;
  }
  return { label: match[1], url: match[2] };
}

export function isSafeUrl(url: string): boolean {
  return !BLOCKED_PROTOCOLS.test(url.trim());
}
const MARKDOWN_LINK_RE = /^\[([^\]]+)\]\(([^)\s]+)\)$/;
const UNSAFE_PROTOCOLS = /^(javascript|data|vbscript):/i;

export const parseMarkdownLink = (
  text: string,
): { label: string; url: string } | null => {
  const match = text.trim().match(MARKDOWN_LINK_RE);
  if (!match) {
    return null;
  }
  const [, label, url] = match;
  if (UNSAFE_PROTOCOLS.test(url)) {
    return null;
  }
  return { label: label.trim(), url };
};

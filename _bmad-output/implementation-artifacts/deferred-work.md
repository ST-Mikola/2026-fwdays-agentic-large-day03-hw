# Deferred Work

## Deferred from: code review of 1-1-markdown-link-detection (2026-05-14)

- **Code-unit vs code-point offsets** — `start`/`end` in `ExcalidrawHyperlink` are JS code-unit indices. Astral-plane characters before a link shift grapheme-cluster-aware renderers. Pre-existing JS platform constraint; acceptable for MVP.
- **`MAX_URL_LENGTH` in code units not bytes** — `url.length` counts UTF-16 code units, not bytes per RFC 3986. Acceptable simplification for MVP.

## Deferred from: code review of 1-2-canvas-link-rendering (2026-05-14)

- **`\r\n` line offset mismatch** — `parseMarkdownLinks` computes offsets on raw text; rendering normalizes `\r\n` → `\n`. Offset drift of 1 per `\r\n` line ending. Practically impossible: Excalidraw WYSIWYG normalizes newlines before storing.
- **Multi-line link (label with `\n`)** — A link whose label contains a literal `\n` would render its full label on each touched line. Impossible via `parseMarkdownLinks` regex (which produces only single-line label matches in practice).
- **RTL text: segment rendering breaks BiDi** — Segment-based rendering places each glyph at an explicit LTR x position, breaking right-to-left layout. RTL hyperlink support requires a separate design; deferred as future epic.
- **`LinkSpanBoundsCache` unbounded growth** — No LRU or max-size eviction. Acceptable until cache is wired to App.tsx lifecycle (next story); add eviction policy when integrating.
- **`lineCharOffset` phantom `+1` on last line** — After the final line, `lineCharOffset` is incremented by `line.length + 1` (phantom newline). Value is never read after the loop ends. No practical impact.

## ADDED Requirements

### Requirement: Parse inline markdown hyperlinks from text content
The system SHALL parse `[label](url)` patterns within `ExcalidrawTextElement.text` into a sequence of plain-text and hyperlink tokens at render time. The raw text stored in the element SHALL remain unchanged.

#### Scenario: Single hyperlink in text
- **WHEN** an element's text contains `Visit [docs](https://example.com) for details`
- **THEN** the renderer produces three tokens: plain `Visit `, link `docs → https://example.com`, plain ` for details`

#### Scenario: Multiple hyperlinks on one line
- **WHEN** a line contains `[A](https://a.com) and [B](https://b.com)`
- **THEN** the renderer produces five tokens: link, plain, link, and no tokens are dropped

#### Scenario: Text with no hyperlink syntax
- **WHEN** element text contains no `[…](…)` pattern
- **THEN** the renderer treats the entire text as a single plain-text token with no behavioral change

#### Scenario: Unsafe URL scheme is rejected
- **WHEN** text contains `[click](javascript:alert(1))`
- **THEN** the token is treated as plain text and no clickable region is registered; the full raw markdown syntax is rendered as-is

#### Scenario: Malformed syntax is not parsed
- **WHEN** text contains `[label]` (no parenthesized URL) or `(url)` (no bracketed label)
- **THEN** no link token is produced; text is rendered verbatim

---

### Requirement: Render hyperlink tokens with visual distinction on canvas
The system SHALL render link token labels with an underline and a distinct accent color so they are visually identifiable as interactive.

#### Scenario: Link label styled on canvas
- **WHEN** a text element containing a valid hyperlink is rendered to the canvas
- **THEN** the link label is drawn in the configured accent color and a single underline stroke is applied beneath the label text at the correct pixel position

#### Scenario: Plain text retains original style
- **WHEN** a text element contains a mix of plain text and hyperlink tokens
- **THEN** plain-text tokens render with the element's `strokeColor` and no underline; only link tokens receive the accent treatment

---

### Requirement: Register hit rectangles for clickable hyperlink spans
The system SHALL maintain a per-element table of pixel-space bounding boxes (`LinkHitRect[]`) for all rendered hyperlink spans, refreshed on every render pass.

#### Scenario: Hit rect computed after render
- **WHEN** a text element with inline hyperlinks is rendered
- **THEN** a `LinkHitRect` entry is recorded for each link token, containing the token's `url`, and the `x, y, width, height` in canvas pixel coordinates

#### Scenario: Hit rect invalidated on text change
- **WHEN** a text element's content is modified
- **THEN** the stale hit rects are discarded and recomputed on the next render pass

---

### Requirement: Open hyperlink in new tab on click in non-edit mode
The system SHALL open the sanitized URL in a new browser tab when the user clicks a registered hyperlink hit rect while not in element-edit mode.

#### Scenario: Click on hyperlink in view mode
- **WHEN** the user clicks a canvas position that falls within a `LinkHitRect` while the app is in view or present mode
- **THEN** `window.open(url, '_blank', 'noopener,noreferrer')` is called with the token's URL

#### Scenario: Click on hyperlink in edit mode is ignored
- **WHEN** a text element is actively being edited and the user clicks within a link span area
- **THEN** the click places a cursor in the text editor and does NOT navigate to the URL

#### Scenario: Click outside any hit rect on a text element
- **WHEN** the user clicks a text element but not within any `LinkHitRect`
- **THEN** normal element selection or interaction behavior is preserved; no navigation occurs

---

### Requirement: Show pointer cursor when hovering over hyperlink span
The system SHALL change the canvas cursor to `pointer` when the pointer position is within a registered `LinkHitRect`.

#### Scenario: Hover enters a link rect
- **WHEN** the pointer moves into a `LinkHitRect` in non-edit mode
- **THEN** the canvas cursor is set to `pointer`

#### Scenario: Hover leaves all link rects
- **WHEN** the pointer moves out of all `LinkHitRect` regions on a text element
- **THEN** the canvas cursor reverts to its default value for the current tool/state

---

### Requirement: Export hyperlinks as anchor elements in SVG
The system SHALL emit valid `<a href="…" target="_blank">` elements wrapping `<tspan>` nodes for hyperlink tokens when exporting to SVG.

#### Scenario: SVG export contains anchor for inline link
- **WHEN** a text element with `[label](https://example.com)` is exported to SVG
- **THEN** the exported SVG contains an `<a href="https://example.com" target="_blank" rel="noopener noreferrer">` element wrapping a `<tspan>` with the label text

#### Scenario: SVG export plain text is unchanged
- **WHEN** text contains no hyperlinks
- **THEN** the SVG export is identical to the current output with no `<a>` elements introduced

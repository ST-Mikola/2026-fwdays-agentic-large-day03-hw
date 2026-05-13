## Context

Excalidraw already has an element-level `link` field (`ExcalidrawElement.link: string | null`) that attaches a single URL to a whole element. What it does **not** support is inline hyperlinks embedded in text content — markdown-style `[label](url)` spans that render as styled, clickable anchors within the text.

Text is currently rendered by iterating over newline-split lines and calling `context.fillText(line, ...)` on a Canvas 2D context (`renderElement.ts:586`). Canvas 2D has no concept of inline spans, colors per character, or click targets within a drawn string. The SVG export path (`staticSvgScene.ts`) writes `<text>` elements and could support `<a>` wrapping with less friction.

## Goals / Non-Goals

**Goals:**
- Parse `[label](url)` tokens within text element content at render time (non-destructive; raw text is unchanged)
- Render label text with a visual distinction (underline stroke + accent color) on the canvas
- Track bounding boxes of rendered hyperlink spans so pointer events can hit-test them
- On click (view/present mode only), open the sanitized URL in a new tab
- Emit correct `<a href>` elements in SVG export
- Reject non-http/https URL schemes (block `javascript:`, `data:`, etc.)

**Non-Goals:**
- Editing UI for links (no link-picker; users type the markdown syntax directly)
- Nesting or complex markdown (only `[label](url)`, no bold/italic within the label)
- Interaction in edit mode (click in text editor still places cursor, not nav)
- Animating or hovering effects beyond cursor change

## Decisions

### 1. Parse at render time, not at data model time

**Decision:** Store raw text (`[label](url)`) in `ExcalidrawTextElement.text`; parse and split into `TextToken[]` only inside the renderer.

**Why over parse-on-save:** Element schema stays unchanged — no migration, no compatibility risk with existing files or the collaboration protocol. Parsing is cheap (regex split) and already happens per-frame for line splitting.

**Alternatives:** A `spans` field in the element data model would allow richer future formatting but requires schema migration and breaks existing clients.

### 2. Canvas: draw underlined colored spans manually, track hit rects

**Decision:** Replace `context.fillText(line, ...)` with a token loop that calls `fillText` per token, drawing a manual underline (`context.strokeStyle` + `context.fillRect`) for link tokens, then records pixel bounding boxes in a per-element side table.

**Why:** Canvas 2D has no span model. Manual measurement with `context.measureText` gives accurate widths; underlines via rect strokes are standard in canvas text libs.

**Hit-rect side table:** `Map<element.id, LinkHitRect[]>` stored in renderer state (not in the element). Refreshed on each render pass. Click handler in the main event loop walks this map when the pointer hits a text element.

### 3. SVG export: wrap label in `<a href>`

**Decision:** In `staticSvgScene.ts`, when a line contains link tokens, emit `<tspan>` elements with appropriate style attributes and wrap label spans in `<a href="…" target="_blank">`.

**Why:** SVG natively supports `<a>` within `<text>`. This gives correct export without extra canvas machinery.

### 4. URL sanitization: allowlist http/https only

**Decision:** Before storing a hit-rect or rendering the anchor, validate the URL against `/^https?:\/\//i`. Any other scheme renders as plain text.

**Why:** XSS via `javascript:` is a well-known attack vector. An allowlist (rather than a denylist) is robust against new schemes.

## Risks / Trade-offs

- **Render-time parsing cost** → Mitigation: cache the parsed token array alongside the existing element canvas cache (`elementWithCanvasCache`); invalidate when `element.text` changes.
- **Hit-rect staleness on zoom/scroll** → Mitigation: the hit-rect table must be recomputed every render frame (it already is, as part of the render loop); ensure the click handler reads the latest table, not a stale snapshot.
- **Cursor feedback** → The canvas cursor must change to `pointer` on hover over a link rect. This requires a `pointermove` listener that walks the hit-rect table — same logic as the click handler.
- **Multiline links** → A single `[label](url)` that wraps across two canvas lines after word-wrap is an edge case. For v1, treat wrapped segments as separate hit rects on each line; label still reads as one clickable unit visually.
- **Existing `element.link` conflicts** → No conflict: element-level links continue to work on click of the whole element; inline links are a separate handler for text-element tokens only.

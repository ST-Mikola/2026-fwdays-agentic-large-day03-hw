## Why

Excalidraw diagrams are often shared as living documents for knowledge sharing and presentations, but links to external references must be added out-of-band. Supporting markdown-style hyperlinks (`[label](url)`) directly in text elements makes diagrams actionable by letting users embed clickable references to tickets, docs, and design URLs without leaving the canvas.

## What Changes

- Text elements now parse `[label](url)` syntax and render the label as a styled, clickable hyperlink
- Clicking a recognized hyperlink in view/present mode opens the URL in a new browser tab
- Hyperlinks are visually distinguished (underline + accent color) to signal interactivity
- Malformed or unsafe URLs (non-http/https schemes) are rendered as plain text
- The raw markdown syntax is preserved in the element's text value so it round-trips cleanly through export/import

## Capabilities

### New Capabilities
- `markdown-hyperlink-rendering`: Parse `[label](url)` patterns inside text element content and render matching spans as styled, clickable anchors on the canvas

### Modified Capabilities
- (none — no existing spec-level requirements change)

## Impact

- **`packages/excalidraw/`**: Text rendering pipeline (`renderElement`, inline text drawing) needs to detect and split hyperlink tokens
- **`packages/element/`**: Possibly `getContainerElement` / bounding-box helpers if clickable hit areas must be tracked separately
- **Canvas event handling**: Click/pointer handlers must route clicks on hyperlink spans to `window.open`
- **No API surface changes** — element schema (text content) is unchanged; the feature is purely a rendering interpretation
- **Security**: URL sanitization needed — allow only `http:` and `https:` schemes; strip `javascript:` and others

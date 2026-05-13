## 1. Token Parser

- [x] 1.1 Create `packages/excalidraw/utils/parseTextTokens.ts` exporting `parseTextTokens(text: string): TextToken[]` that splits a string into `{ type: 'plain' | 'link', text: string, url?: string }` tokens using a `[label](url)` regex
- [x] 1.2 Add URL sanitization helper that returns `null` for non-`http/https` schemes and the validated URL otherwise
- [x] 1.3 Write unit tests for `parseTextTokens`: plain text passthrough, single link, multiple links, malformed syntax, and unsafe scheme rejection

## 2. Canvas Renderer — Styled Token Drawing

- [x] 2.1 In `packages/element/src/renderElement.ts`, replace the `context.fillText(line, …)` call with a token-loop that draws each `TextToken` sequentially, advancing the x-offset via `context.measureText`
- [x] 2.2 For `link` tokens, set `context.fillStyle` to the accent color before `fillText`, then draw an underline rect beneath the text using `context.fillRect`; restore the original fill style after
- [x] 2.3 After drawing each link token, compute and store its pixel bounding box `{ x, y, width, height, url }` into a module-level `Map<elementId, LinkHitRect[]>` (export a `getLinkHitRects(elementId)` accessor)
- [x] 2.4 Clear the hit-rect entries for an element at the start of each render pass for that element (prevent stale rects on text changes)

## 3. Pointer Event Handling

- [x] 3.1 In the canvas `pointermove` handler (`packages/excalidraw/`), after resolving the hovered element, check `getLinkHitRects(element.id)` and set cursor to `pointer` if the pointer falls inside any rect; otherwise use the default cursor
- [x] 3.2 In the canvas `pointerup` / `click` handler, resolve the clicked text element, walk its hit rects, and call `window.open(url, '_blank', 'noopener,noreferrer')` for the matching rect — only when not in element-edit mode
- [x] 3.3 Guard the click navigation so it does not fire during active text editing (check `appState.editingElement`)

## 4. SVG Export

- [x] 4.1 In `packages/excalidraw/renderer/staticSvgScene.ts`, when writing `<text>` nodes for a text element, call `parseTextTokens` per line and emit `<a href="…" target="_blank" rel="noopener noreferrer"><tspan …>label</tspan></a>` for link tokens and bare `<tspan>` for plain tokens
- [x] 4.2 Apply underline and accent color via SVG attributes (`text-decoration="underline"`, `fill="<accent>"`) on the `<tspan>` inside the anchor

## 5. Render Cache Integration

- [x] 5.1 Ensure the parsed token array is recomputed whenever `element.text` changes by tying invalidation to the existing `elementWithCanvasCache` key (same conditions that bust the canvas cache should also clear hit rects)

## 6. Tests & Verification

- [x] 6.1 Add integration tests for canvas rendering: verify that a text element with `[label](https://x.com)` produces a non-empty hit-rect entry after render
- [x] 6.2 Add SVG export snapshot test: assert the exported SVG contains `<a href="https://x.com"` for a text element with an inline link
- [x] 6.3 Run `yarn test:update` and `yarn test:typecheck` with all tests green

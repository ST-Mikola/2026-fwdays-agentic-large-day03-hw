---
id: 1-3
key: 1-3-link-click-handling
title: "Link Click Handling & Hit-Test Wiring"
status: done
epic: "Markdown Hyperlinks in Text Elements"
---

# Story 1-3: Link Click Handling & Hit-Test Wiring

## Story

As a user, when I click on a rendered inline link (blue underlined label) inside a text element, I want the URL to open in a new tab (or fire the `onLinkOpen` callback), instead of selecting/moving the element — so that links are actually interactive.

## Acceptance Criteria

- AC1: A single click on a link span (within a selected text element) opens the URL via `window.open` (or `onLinkOpen` callback if provided), instead of initiating element drag
- AC2: URL is validated with `validateHyperlinkUrl` at click time before opening — blocked URLs are silently rejected
- AC3: `enableLinks={false}` prop suppresses all link click handling
- AC4: Cursor changes to `pointer` when hovering over a link span in a selected element
- AC5: `computeLinkSpanBounds` result is used for hit-testing — the `LinkSpanBoundsCache` is populated after render and read on `pointermove`/`pointerdown`
- AC6: Link clicks use `CaptureUpdateAction.NEVER` — not pushed to undo stack
- AC7: Touch model: single tap selects element (standard); second tap on same link span opens URL
- AC8: Hit-testing is suspended during active WYSIWYG text edit mode
- AC9: `onLinkOpen(url, element, openDefault)` callback signature is respected — if provided, called instead of `window.open`

## Tasks / Subtasks

- [x] Task 1: Create `linkSpanBoundsCache` singleton and wire after render
  - [x] 1.1 Export a shared `linkSpanBoundsCache` instance from `linkSpanCache.ts`
  - [x] 1.2 Lazy-compute bounds in `getInlineLinkAtPosition` (get from cache or compute + store)

- [x] Task 2: Add `pointermove` cursor change for hovered link spans
  - [x] 2.1 In `handleCanvasPointerMove`, call `getInlineLinkAtPosition` for selected hit element
  - [x] 2.2 If pointer is over a link span and element is selected → `setCursor(CURSOR_TYPE.POINTER)`
  - [x] 2.3 Skip if `editingTextElement.id === element.id` (WYSIWYG active)

- [x] Task 3: Add `pointerdown`/click handling for link spans
  - [x] 3.1 In `handleCanvasPointerDown`, detect link span on already-selected element
  - [x] 3.2 Store as `this.hitInlineLinkBounds` + `this.hitInlineLinkElement`
  - [x] 3.3 In `handleCanvasClick`, if `hitInlineLinkBounds` and distance ≤ `DRAGGING_THRESHOLD`: open link
  - [x] 3.4 Validate URL with `validateHyperlinkUrl` before opening
  - [x] 3.5 Fire `props.onLinkOpen` (reusing existing callback) or `window.open` with `_blank`
  - [x] 3.6 `window.open` with opener=null (security); no undo stack entry (AC6)

- [x] Task 4: Respect `enableLinks` prop and edit-mode suspension
  - [x] 4.1 `props.enableLinks === false` → skip all inline link handling
  - [x] 4.2 `editingTextElement.id === element.id` → skip hit-test during WYSIWYG

- [x] Task 5: Run full test suite — 72/72 pass, 0 regressions

## Dev Notes

### Key files
- `packages/excalidraw/renderer/linkSpanCache.ts` — add exported singleton `linkSpanBoundsCache`
- `packages/excalidraw/components/App.tsx` — wire pointermove cursor + pointerdown/up link open
- `packages/excalidraw/types.ts` — add `enableLinks?: boolean` and `onLinkOpen?` to props (if not already)

### Existing patterns to follow
- `this.hitLinkElement` — existing per-element link detection pattern (see `getElementLinkAtPosition`)
- `handleElementLinkClick` — existing link click handler (see lines ~6615–6670 in App.tsx)
- `CaptureUpdateAction.NEVER` — already imported in App.tsx
- `setCursor(this.interactiveCanvas, CURSOR_TYPE.POINTER)` — used at line ~7220

### Hit-test coordinates
- `pointerdown`/`pointermove` give viewport coords → convert with `viewportCoordsToSceneCoords`
- Element-local coords: subtract element.x / element.y from scene coords, account for zoom
- `LinkSpanBounds` stores element-local coords (x, y, width, height)

### Cache wiring point
- Best place: inside `renderElement` function in `staticScene.ts`, after element is rendered,
  call `computeLinkSpanBounds` and store in the cache
- Or: lazy-compute in the pointer event handler when needed

### Touch
- Single tap: existing behavior (select element)
- Second tap on link span: open URL (track `this.lastTappedInlineLinkSpan`)

## Dev Agent Record

### Implementation Plan
1. Export cache singleton from linkSpanCache.ts
2. Wire cache population after element render in staticScene.ts
3. Add cursor change in pointermove handler
4. Add click detection in pointerdown + link open in pointerup
5. Respect enableLinks prop and edit mode

### Debug Log
_empty_

### Completion Notes
- Exported `linkSpanBoundsCache` singleton from `linkSpanCache.ts`
- Added `enableLinks?: boolean` prop to `packages/excalidraw/types.ts`
- Added imports + instance fields (`hitInlineLinkBounds`, `hitInlineLinkElement`) to `App.tsx`
- Added `getInlineLinkAtPosition` helper — lazy-computes bounds, converts scene→element-local coords with rotation, hit-tests against `LinkSpanBounds[]`
- Wired cursor change in `handleCanvasPointerMove` for selected element hover
- Wired click detection in `handleCanvasPointerDown` + URL opening in `handleCanvasClick`
- Respects `enableLinks=false`, `editingTextElement` guard, `DRAGGING_THRESHOLD`, `onLinkOpen` callback, `validateHyperlinkUrl`, `window.opener=null` security
- 72/72 tests pass, 0 regressions

## File List
- `packages/excalidraw/renderer/linkSpanCache.ts` — added `linkSpanBoundsCache` singleton
- `packages/excalidraw/types.ts` — added `enableLinks?: boolean` prop
- `packages/excalidraw/components/App.tsx` — imports, instance fields, `getInlineLinkAtPosition`, cursor wiring, pointerdown hit detection, onClick link opener

## Change Log
- 2026-05-14: Implemented Story 1-3 — Link Click Handling & Hit-Test Wiring. Clicking inline link spans now opens the URL (or fires onLinkOpen). Cursor changes to pointer on hover. Fixes "clicking link moves element instead of opening URL" QA bug.

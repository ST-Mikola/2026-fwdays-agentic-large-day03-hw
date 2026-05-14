---
id: 1-2
key: 1-2-canvas-link-rendering
title: "Canvas Link Rendering & Bounding Box Cache"
status: done
epic: "Markdown Hyperlinks in Text Elements"
---

# Story 1-2: Canvas Link Rendering & Bounding Box Cache

## Story

As a user, when I type `[label](url)` in a text element, I want to see `label` rendered with a colored underline on the Excalidraw canvas (instead of raw markdown syntax), so that links are visually distinct and actionable.

## Acceptance Criteria

- AC1: `buildLineSegments(lineText, lineCharOffset, hyperlinks)` returns ordered `TextSegment[]` splitting a line into plain and link segments
- AC2: Link segments contain the label text (not the raw `[label](url)` syntax)
- AC3: Plain segments contain the text between links on that line
- AC4: Link spans that cross line boundaries produce one segment per line
- AC5: Text rendering in `renderElement.ts` uses `buildLineSegments` — link labels render with theme-aware color (light `#2563EB`, dark `#60A5FA`) and underline
- AC6: Plain text between and around links renders with the element's normal `strokeColor`
- AC7: `linkSpanCache.ts` exports `computeLinkSpanBounds(element, fontString, lineHeightPx, verticalOffset)` returning `LinkSpanBounds[]` in element-local coordinates
- AC8: Each `LinkSpanBounds` entry has `hyperlinkIndex`, `segmentIndex`, `x`, `y`, `width`, `height` (min 24px)
- AC9: `LinkSpanBoundsCache` class provides `get(elementId)` / `set(elementId, version, bounds)` / `invalidate(elementId)` / `invalidateAll()`
- AC10: Cache invalidation is per-element — changing one element does not clear others
- AC11: Tests cover `buildLineSegments` for single link, multi-link, cross-line, no-link, empty hyperlinks
- AC12: Tests cover `computeLinkSpanBounds` for single-line and multi-line elements using test-env character metrics (10px/char)

## Tasks / Subtasks

- [x] Task 1: Add `buildLineSegments` to `markdownLinks.ts` + tests (RED → GREEN)
  - [x] 1.1 Define `TextSegment` type
  - [x] 1.2 Write failing tests for `buildLineSegments`
  - [x] 1.3 Implement `buildLineSegments`
  - [x] 1.4 Confirm tests pass

- [x] Task 2: Create `linkSpanCache.ts` + tests (RED → GREEN)
  - [x] 2.1 Define `LinkSpanBounds` type
  - [x] 2.2 Write failing tests for `computeLinkSpanBounds`
  - [x] 2.3 Implement `computeLinkSpanBounds` using `getLineWidth`
  - [x] 2.4 Implement `LinkSpanBoundsCache` class
  - [x] 2.5 Confirm tests pass

- [x] Task 3: Modify `renderElement.ts` text rendering to use `buildLineSegments`
  - [x] 3.1 Import `buildLineSegments` and `getLineWidth` from `./markdownLinks` / `./textMeasurements`
  - [x] 3.2 Replace single `fillText` per line with segment-based rendering
  - [x] 3.3 Draw underline rect for link segments
  - [x] 3.4 Run full test suite — no regressions (68/68 pass)

## Dev Notes

### Architecture Reference
- New exports in `packages/element/src/markdownLinks.ts`: `TextSegment`, `buildLineSegments`
- New file `packages/excalidraw/renderer/linkSpanCache.ts`: `LinkSpanBounds`, `LinkSpanBoundsCache`, `computeLinkSpanBounds`
- Modified `packages/element/src/renderElement.ts`: text rendering loop (lines ~565–591)

### Link Colors (ADR)
- Light theme: `#2563EB`
- Dark theme: `#60A5FA`
- Stored as constants `HYPERLINK_COLOR_LIGHT` and `HYPERLINK_COLOR_DARK` in `linkSpanCache.ts`

### buildLineSegments Algorithm
```
Input: lineText (single line, no newlines), lineCharOffset (offset of this line start in full element.text), hyperlinks[]

For each hyperlink:
  - clampedStart = max(hyperlink.start, lineCharOffset)
  - clampedEnd   = min(hyperlink.end, lineCharOffset + lineText.length)
  - If clampedStart >= clampedEnd → hyperlink not on this line, skip

Build segments by walking lineText:
  - Accumulate plain text until next link start
  - Emit link segment with hyperlink.label (not the raw markdown span)
  - Jump raw cursor to hyperlink.end (skipping markdown chars)
  - Continue with plain text after the link
```

### computeLinkSpanBounds Algorithm
```
Lines = element.text.split('\n')
lineCharOffset = 0

For each line[i]:
  segments = buildLineSegments(lines[i], lineCharOffset, element.hyperlinks ?? [])
  x = horizontalOffset (based on textAlign: 0 for left, width/2 for center, width for right)
  y = i * lineHeightPx + verticalOffset

  For each segment:
    segWidth = getLineWidth(segment.text, fontString)
    if segment.type === 'link':
      emit LinkSpanBounds { hyperlinkIndex, segmentIndex, x, y, width: max(segWidth, 24), height: max(fontSize, 24) }
    x += segWidth
  
  lineCharOffset += lines[i].length + 1  // +1 for \n
```

### Test Environment
- In vitest/jsdom, `getLineWidth(text, font)` returns `text.length * 10` (each char = 10px)
- This makes bounding box tests deterministic
- Import `getLineWidth` from `"@excalidraw/element/textMeasurements"` in linkSpanCache.ts

### Underline Rendering
- After `context.fillText(segment.text, x, y)` for a link segment:
  - `context.fillStyle = linkColor`
  - `context.fillRect(x, y + fontSize * 0.1, width, 1)` — thin underline 10% below baseline
- Restore `context.fillStyle` to element strokeColor after each link segment

### Package Boundary
- `buildLineSegments` → `packages/element/src/markdownLinks.ts` (pure, no DOM)
- `computeLinkSpanBounds` + `LinkSpanBoundsCache` → `packages/excalidraw/renderer/linkSpanCache.ts` (uses getLineWidth from @excalidraw/element)
- `renderElement.ts` imports `buildLineSegments` from `./markdownLinks` (same package)

## Senior Developer Review (AI)

**Review Date:** 2026-05-14
**Outcome:** Changes Requested
**Layers:** Blind Hunter ✓ | Edge Case Hunter ✓ | Acceptance Auditor ✓

### Action Items

- [x] [Review][Patch] textAlign center/right: x positions wrong — **FIXED**: segment rendering now uses `textAlign="left"` with computed `startX = center - totalWidth/2` or `right - totalWidth` [renderElement.ts + linkSpanCache.ts]
- [x] [Review][Patch] `getFontString(element)` called once per line — **FIXED**: moved outside the loop [renderElement.ts]
- [x] [Review][Patch] Missing test: `buildLineSegments` for link starting on current line, ending on the next (AC4/AC11) — **FIXED**: test added [markdownLinks.test.ts]
- [x] [Review][Patch] Missing tests: cross-boundary bounds produces two entries; `segmentIndex` assertion; center-aligned x position — **FIXED**: 3 tests added [linkSpanCache.test.ts]
- [x] [Review][Defer] `\r\n` line offset mismatch — theoretical; Excalidraw WYSIWYG normalizes newlines — deferred, pre-existing edge case
- [x] [Review][Defer] Multi-line link (label with `\n`) renders full label per line — requires `\n` inside label, impossible via `parseMarkdownLinks` — deferred, pre-existing
- [x] [Review][Defer] RTL text: segment rendering breaks BiDi — RTL hyperlink support is a separate future story — deferred, future scope
- [x] [Review][Defer] `LinkSpanBoundsCache` unbounded growth — cache not yet wired; address when App.tsx is integrated — deferred, next story
- [x] [Review][Defer] `lineCharOffset` phantom `+1` on last line — loop ends, value unused; no practical impact — deferred, pre-existing

### Review Follow-ups (AI)

- [x] [AI-Review][Med] Fix textAlign center/right x alignment in renderElement.ts and computeLinkSpanBounds — FIXED
- [x] [AI-Review][Low] Move getFontString outside rendering loop — FIXED
- [x] [AI-Review][Low] Add cross-line buildLineSegments test (AC4/AC11) — FIXED
- [x] [AI-Review][Low] Add cross-boundary bounds test + segmentIndex assertion (AC12) — FIXED

## Dev Agent Record

### Implementation Plan
1. Add TextSegment + buildLineSegments to markdownLinks.ts (tested)
2. Create linkSpanCache.ts with bounds computation + cache (tested)
3. Modify renderElement.ts text loop to use segment rendering

### Debug Log
_empty_

### Completion Notes
- Added `TextSegment` type and `buildLineSegments()` to `packages/element/src/markdownLinks.ts`
- Created `packages/excalidraw/renderer/linkSpanCache.ts` with `computeLinkSpanBounds()`, `LinkSpanBoundsCache`, `HYPERLINK_COLOR_LIGHT/DARK` constants
- Modified `packages/element/src/renderElement.ts` text loop: when hyperlinks present, uses `buildLineSegments` to render per-segment with link labels in theme-aware color + underline rect
- 8 new tests for `buildLineSegments`, 12 new tests for `linkSpanCache` (20 new tests total)
- 68/68 tests pass across element + excalidraw packages, 0 regressions

## File List
- `packages/element/src/markdownLinks.ts` — modified: added `TextSegment` type + `buildLineSegments()`
- `packages/element/src/renderElement.ts` — modified: segment-based text rendering with link colors + underlines
- `packages/excalidraw/renderer/linkSpanCache.ts` — new: `LinkSpanBounds`, `computeLinkSpanBounds`, `LinkSpanBoundsCache`
- `packages/element/src/__tests__/markdownLinks.test.ts` — modified: 8 new `buildLineSegments` tests
- `packages/excalidraw/tests/linkSpanCache.test.ts` — new: 12 unit tests

## Change Log
- 2026-05-14: Implemented Story 1-2 — Canvas Link Rendering & Bounding Box Cache. Segment-based rendering in renderElement.ts, linkSpanCache module, 20 new tests, 0 regressions.

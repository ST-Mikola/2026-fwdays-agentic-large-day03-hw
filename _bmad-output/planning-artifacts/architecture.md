---
stepsCompleted: [1, 2, 3, 4, 5, 6, 7, 8]
lastStep: 8
status: 'complete'
completedAt: '2026-05-14'
inputDocuments: ['_bmad-output/planning-artifacts/prd.md']
workflowType: 'architecture'
project_name: 'Markdown Hyperlinks in Text Elements'
user_name: 'Nik'
date: '2026-05-13'
---

# Architecture Decision Document

_This document builds collaboratively through step-by-step discovery. Sections are appended as we work through each architectural decision together._

## Project Context Analysis

### Requirements Overview

**Functional Requirements:**
25 FRs across 8 subsystems: GFM parsing, canvas rendering, click/touch handling,
keyboard nav, schema, export (PNG/SVG/PDF), hit-test caching, collaboration safety.
Applies to all ExcalidrawTextElement instances including bound text on arrows/shapes.

**Non-Functional Requirements:**
- Security: URL allowlist (https?:/mailto:), tooltip phishing mitigation
- Accessibility: WCAG 2.1 AA (criteria 2.1.1, 1.4.1, 1.4.3, 2.5.5)
- Performance: <2ms hit-test per element; per-element cache invalidation
- Backwards compatibility: hyperlinks[] additive; schema v3 ignored by older clients
- Public API: onLinkOpen callback, enableLinks prop, exported TypeScript types

**Scale & Complexity:**
- Primary domain: canvas web app (React + HTML5 Canvas + TypeScript)
- Complexity level: medium (brownfield, no new infrastructure)
- Architectural components touched: 8 subsystems

### Technical Constraints & Dependencies

- Existing per-element `link` field (elementLink.ts) is distinct — must not conflict
- Schema change must be additive (no migration, no breaking change)
- GFM inline link syntax is the parsing reference spec
- Link clicks: CaptureUpdateAction.NEVER (non-undoable by design)
- Rotation matrix applies to all bounding box calculations
- Hit-testing suspended during active WYSIWYG edit mode
- onLinkOpen overrides window.open for embedders (VS Code, Electron, iframes)

### Cross-Cutting Concerns Identified

1. Schema versioning — hyperlinks[] touches types, clone, delta, serialization
2. Canvas rendering pipeline — text renderer + interactive scene + bbox cache
3. Event handling — pointer, touch, keyboard, undo stack exclusion
4. Export pipeline — PNG/SVG/PDF/print each with distinct behavior
5. Collaboration/CRDT — span offset validity after concurrent text mutations
6. Public API surface — props, callbacks, TypeScript type exports
7. Accessibility — keyboard nav, ARIA, contrast, hit area across multiple files

## Starter Template Evaluation

**Context:** Brownfield feature addition to the Excalidraw monorepo. No starter template selected — the existing codebase is the foundation.

### Established Technology Foundation

**Language & Runtime:**
- TypeScript (strict) throughout — `packages/excalidraw/`, `packages/element/`, `packages/common/`
- React 18 for UI components
- HTML5 Canvas API for rendering (no WebGL)

**Build Tooling:**
- Vite for `excalidraw-app/` web application
- esbuild for `packages/excalidraw/` library build
- Yarn workspaces for monorepo management
- Path aliases via `vitest.config.mts` for internal package imports

**Testing:**
- Vitest for unit and integration tests
- `yarn test:update` — runs all tests with snapshot updates
- `yarn test:typecheck` — TypeScript type checking

**Code Organization:**
- `packages/element/src/` — pure element logic (types, rendering, math, mutations)
- `packages/excalidraw/` — React components, actions, event handling, App.tsx
- `packages/excalidraw/renderer/` — canvas and SVG rendering pipeline
- `packages/excalidraw/actions/` — ActionManager + all editor actions
- `packages/excalidraw/wysiwyg/` — inline text editor

**Architectural Patterns (established):**
- `Scene.mutateElement()` — all element mutations go through this; bumps version/versionNonce
- `ActionManager` — all user actions registered here with `perform()` + `CaptureUpdateAction`
- `Store` + `HistoryDelta` — undo/redo stack; `CaptureUpdateAction.NEVER` = non-undoable
- `StoreDelta.calculate()` — CRDT reconciliation for collaboration

## Core Architectural Decisions

### Decision Priority Analysis

**Critical Decisions (Block Implementation):**
1. Schema design — `hyperlinks[]` array shape determines all downstream work
2. Parser spec — GFM inline only; fault-tolerant; no bare URL autolinks
3. URL security model — allowlist at parse + click time
4. Hit-test strategy — per-element cache; determines rendering architecture
5. CRDT safety — post-merge span validation strategy

**Important Decisions (Shape Architecture):**
6. Rendering timing — on-exit (not live preview) for MVP
7. SVG export — `<a><tspan>` segmentation
8. Touch model — tap=select, second-tap=open
9. Keyboard nav — Tab/Arrow cycles, Enter activates, canvas focus ring
10. Public API — `onLinkOpen(url, element, openDefault)` + `enableLinks` prop

**Deferred Decisions (Post-MVP):**
- Live preview during typing
- Ctrl+K link insertion dialog
- Link editor popover (edit URL without retyping)
- Links panel (list all links in diagram)
- URL deduplication
- DOM overlay anchors (accessibility enhancement)
- Rich text spans (bold/italic) — `hyperlinks[]` schema constrains this

---

### Data Architecture

**Schema — `hyperlinks[]` field on `ExcalidrawTextElement`:**
```typescript
type ExcalidrawHyperlink = {
  label: string;    // the [label] portion
  url: string;      // the (url) portion — stored verbatim, no HTML encoding
  start: number;    // char offset in text field (inclusive)
  end: number;      // char offset in text field (exclusive)
};

// Added to ExcalidrawTextElement:
hyperlinks?: ExcalidrawHyperlink[];
```
- Field is optional/additive — older clients ignore it (backwards compat)
- Schema version bump: v2 → v3
- Deep-clone required on `duplicateElement()` and `deepCopyElement()`
- `start`/`end` offsets validated post-CRDT merge; out-of-bounds spans dropped

**Parser:**
- Spec: GFM inline link syntax — `[label](url)` only (no reference links, no autolinks)
- Library: custom lightweight regex — no external markdown parser dependency
- Fault-tolerant: malformed/incomplete patterns render as plain text
- Escaping: `\]` for literal bracket inside label
- Empty label → plain text; URL max 2,048 chars
- Query params stored verbatim (no HTML entity encoding)
- Parsing runs at render time (not stored pre-parsed)

---

### Authentication & Security

**URL Security Model:**
- Allowlist: `https:`, `http:`, `mailto:` schemes only
- Validation via `new URL()` constructor + scheme check
- Applied at: parse time (reject invalid schemes) AND click time (double-check before `window.open`)
- Hover tooltip shows full URL before click (phishing mitigation)
- `javascript:`, `data:`, `vbscript:` explicitly blocked

No authentication changes — this feature carries no new auth surface.

---

### API & Communication Patterns

**Public Library API additions:**
```typescript
// New prop on <Excalidraw> component
enableLinks?: boolean; // default: true

// New callback
onLinkOpen?: (
  url: string,
  element: ExcalidrawElement,
  openDefault: () => void
) => void;
```
- `onLinkOpen` allows embedders (VS Code, Electron, Notion iframes) to intercept navigation
- `enableLinks={false}` suppresses all link interaction (enterprise kiosk deployments)
- Both exported in TypeScript types from `@excalidraw/excalidraw`
- `hyperlinks[]` exported in `ExcalidrawElement` type definition

**Undo/History:**
- Link clicks use `CaptureUpdateAction.NEVER` — non-undoable by design
- No undo stack entry for `window.open` side effect

---

### Frontend Architecture

**Rendering Pipeline:**
- Parse `hyperlinks[]` from element at render time in `renderElement.ts`
- Draw underline + theme-aware color (`#2563EB` light / `#60A5FA` dark) per link span
- Render only on exit from WYSIWYG edit mode (not live during typing)
- Adjacent links: minimum 2px visual gap; leftmost span wins at boundary

**Hit-Test Cache:**
- Precompute bounding boxes after each element render
- Store as `Map<elementId, LinkSpanBounds[]>` in renderer state
- Each `hyperlinks[]` entry produces N bounding boxes (line wraps, rotation)
- Rotation matrix applied to transform element-local → screen coordinates
- Cache invalidated per-element on: text change, position, size, font, zoom, pan
- Hit-testing suspended during active WYSIWYG edit mode
- Minimum hit area: 24×24px (WCAG 2.5.5)
- Performance budget: <2ms per element on mid-range device

**Touch Interaction:**
- Tap → select element (standard Excalidraw behavior)
- Second tap on same link span → show URL preview tooltip → open URL

**Keyboard Navigation:**
- Tab/Arrow cycles link focus on selected element; Enter activates; Escape clears
- Focus ring drawn as canvas overlay on active span (WCAG 2.1.1)

**Discoverability:**
- Toolbar "Insert Link" button → injects `[label](url)` template at cursor
- Placeholder tooltip in empty text elements
- Registered as `Action` in `ActionManager`

**SVG Export:**
- Segment text into `<tspan>` runs; wrap link spans: `<a xlink:href="url"><tspan>label</tspan></a>`
- PNG export: visual only (underline/color rendered, no interactivity)

---

### Infrastructure & Deployment

No new infrastructure required. Deliverables:
1. Code changes across 8 subsystems
2. Schema version bump (additive, no migration script)
3. TypeScript type exports updated
4. Documentation update (required)
5. Accessibility test suite additions
6. Performance benchmark for hit-test cache

---

### Decision Impact Analysis

**Implementation Sequence (dependency order):**
1. Schema types — `packages/element/src/types.ts`
2. GFM parser + URL validator — new `packages/element/src/markdownLinks.ts`
3. Canvas renderer — `renderElement.ts` + `interactiveScene.ts`
4. Hit-test cache + pointer events — `App.tsx`
5. Touch + keyboard nav handlers
6. SVG export — `staticSvgScene.ts`
7. Clone/duplicate safety — `duplicate.ts`, `deepCopyElement`
8. CRDT post-merge validation — `delta.ts`
9. Public API props + callbacks
10. Toolbar action + discoverability
11. Documentation + tests

**Cross-Component Dependencies:**
- Parser output → renderer, hit-test cache, SVG export, CRDT validation
- Hit-test cache → pointer events, keyboard nav, tooltip, touch handling
- Schema types → clone logic, delta reconciliation, TypeScript exports
- `onLinkOpen` prop → pointer event handler, touch handler

## Implementation Patterns & Consistency Rules

**Critical Conflict Points Identified: 6 areas** where agents could make incompatible choices if not specified.

### Naming Patterns

**Canonical names — no variations permitted:**

| Concept | Canonical Name | Rejected Alternatives |
|---------|---------------|----------------------|
| Hyperlink span type | `ExcalidrawHyperlink` | `HyperlinkSpan`, `MarkdownLink`, `InlineLink` |
| Field on element | `hyperlinks` | `markdownLinks`, `inlineLinks`, `links` |
| Parser module | `markdownLinks.ts` | `hyperlinkParser.ts`, `linkParser.ts` |
| Bounding box cache type | `LinkSpanBounds` | `HyperlinkBounds`, `LinkBoundingBox` |
| Cache map | `linkSpanBoundsCache` | `hyperlinkCache`, `linkCache` |
| Toolbar action | `actionInsertMarkdownLink` | `actionAddLink`, `insertLink` |
| Validation function | `validateHyperlinkUrl` | `checkUrl`, `isValidUrl`, `sanitizeUrl` |

**Follow existing Excalidraw conventions:**
- Public types: `PascalCase` with `Excalidraw` prefix
- Internal functions: `camelCase`
- Files: `camelCase.ts` (matching `elementLink.ts`, `textElement.ts`)
- Actions: `action` prefix + `PascalCase` description

### Structure Patterns

**New files and locations:**

```
packages/element/src/
  markdownLinks.ts                   ← GFM parser + URL validator (pure functions)
  __tests__/
    markdownLinks.test.ts            ← unit tests

packages/excalidraw/
  components/
    HyperlinkTooltip.tsx             ← URL hover/touch preview tooltip
  actions/
    actionInsertMarkdownLink.ts      ← toolbar "Insert Link" action
  renderer/
    linkSpanCache.ts                 ← bounding box cache logic
```

No new packages — all changes within existing `packages/element` and `packages/excalidraw`.

### Format Patterns

**`ExcalidrawHyperlink` — exact shape:**
```typescript
type ExcalidrawHyperlink = {
  label: string;   // empty string = malformed, render as plain text
  url: string;     // stored verbatim, no encoding
  start: number;   // inclusive char offset into element.text
  end: number;     // exclusive char offset into element.text
};
```

**`LinkSpanBounds` — exact shape:**
```typescript
type LinkSpanBounds = {
  hyperlinkIndex: number;  // index into element.hyperlinks[]
  segmentIndex: number;    // line-wrap segment (0-based)
  x: number;               // screen coordinates (post-rotation)
  y: number;
  width: number;
  height: number;          // minimum 24px enforced
};
```

**Parser contract:** Returns `ExcalidrawHyperlink[]` — always array, never null. Returns `[]` on any error. Never throws.

**URL validator contract:** Returns `boolean`. Never throws. Called at parse time AND click time.

### Communication Patterns

**Element mutations — always via Scene:**
```typescript
// ✅ CORRECT
Scene.mutateElement(element, { hyperlinks: newHyperlinks });
// ❌ WRONG — bypasses versioning
element.hyperlinks = newHyperlinks;
```

**Link clicks — CaptureUpdateAction.NEVER:**
```typescript
// ✅ CORRECT
return { elements, appState, captureUpdate: CaptureUpdateAction.NEVER };
// ❌ WRONG — pushes to undo stack
captureUpdate: CaptureUpdateAction.IMMEDIATELY
```

**Cache ownership:** Renderer (`renderElement.ts`) is sole writer. `App.tsx` pointer handlers are sole readers.

**Parser invocation:** At render time only. Never during WYSIWYG edit. Never on element mutation.

### Process Patterns

**Error handling:**
- Parser errors → silent fallback to plain text (no throw, no console.error)
- URL validation failure → block click silently
- Invalid CRDT span → drop + `console.warn` (dev only)
- Bounding box failure → skip element silently

**Backwards compatibility — mandatory pattern:**
```typescript
element.hyperlinks ?? []  // always, never assume field exists
```

**Cache invalidation triggers (complete list — do not add others):**
- `element.text`, `element.x/y`, `element.width/height`
- `element.fontSize/fontFamily`, `element.angle`
- `appState.zoom`, `appState.scrollX/scrollY`

### Enforcement Guidelines

**All AI Agents MUST:**
1. Use `Scene.mutateElement()` — never mutate elements directly
2. Use `CaptureUpdateAction.NEVER` for link-click actions
3. Use `element.hyperlinks ?? []` — never assume field exists
4. Validate URL at both parse time AND click time
5. Return `[]` from parser on any error — never throw, never return null
6. Invalidate cache per-element, not globally
7. Apply rotation matrix for screen-space bounding boxes
8. Enforce 24×24px minimum hit area

**Anti-Patterns:**
```typescript
element.hyperlinks = [];                    // ❌ direct mutation
if (!match) throw new Error(...);          // ❌ parser throwing
linkSpanBoundsCache.clear();               // ❌ global cache clear
element.hyperlinks.forEach(...);           // ❌ assumes field exists
```

## Project Structure & Boundaries

### Affected File Tree

New files `[NEW]`, modified files `[MOD]`:

```
packages/
├── element/
│   └── src/
│       ├── types.ts                        [MOD] — ExcalidrawHyperlink type + hyperlinks field
│       ├── markdownLinks.ts                [NEW] — GFM parser + URL validator
│       ├── duplicate.ts                    [MOD] — deep-clone hyperlinks[] on duplicate
│       ├── delta.ts                        [MOD] — post-merge span validation
│       └── __tests__/
│           └── markdownLinks.test.ts       [NEW] — parser + validator unit tests
│
└── excalidraw/
    ├── components/
    │   ├── App.tsx                         [MOD] — pointer/touch/keyboard link handlers
    │   ├── canvases/
    │   │   └── InteractiveCanvas.tsx       [MOD] — cursor change on link hover
    │   └── HyperlinkTooltip.tsx            [NEW] — URL hover + touch preview tooltip
    ├── renderer/
    │   ├── renderElement.ts                [MOD] — draw underline/color for link spans
    │   ├── interactiveScene.ts             [MOD] — focus ring for keyboard nav
    │   ├── staticSvgScene.ts               [MOD] — <a><tspan> SVG export
    │   └── linkSpanCache.ts                [NEW] — bounding box cache logic
    ├── wysiwyg/
    │   └── textWysiwyg.tsx                 [MOD] — suspend link hit-testing during edit
    ├── actions/
    │   └── actionInsertMarkdownLink.ts     [NEW] — "Insert Link" toolbar action
    └── types.ts                            [MOD] — onLinkOpen + enableLinks prop types
```

No changes to `excalidraw-app/`, `packages/common`, `packages/math`, or `packages/utils`.

### Package Boundary

| Concern | Package | Rationale |
|---------|---------|-----------|
| `ExcalidrawHyperlink` type | `element` | Pure data — no React, no DOM |
| GFM parser + URL validator | `element` | Pure functions — no side effects |
| Clone + CRDT validation | `element` | Element mutation logic always here |
| Bounding box cache | `excalidraw` | Renderer-coupled, requires DOM metrics |
| Canvas rendering | `excalidraw` | Canvas context is a DOM concern |
| Pointer/touch/keyboard | `excalidraw` | React event handlers in App.tsx |
| SVG export, tooltip, public API | `excalidraw` | Library surface |

### Requirements to Structure Mapping

| FR / ADR | File(s) |
|----------|---------|
| Schema + types (ADR-3) | `element/src/types.ts` |
| GFM parser + URL allowlist (ADR-1, ADR-11) | `element/src/markdownLinks.ts` |
| Canvas rendering + colors | `excalidraw/renderer/renderElement.ts` |
| Hit-test cache (ADR-5) | `excalidraw/renderer/linkSpanCache.ts` |
| Focus ring (ADR-12) | `excalidraw/renderer/interactiveScene.ts` |
| Pointer click, touch (ADR-6), keyboard (ADR-12) | `excalidraw/components/App.tsx` |
| URL tooltip (ADR-8) | `excalidraw/components/HyperlinkTooltip.tsx` |
| WYSIWYG suspension | `excalidraw/wysiwyg/textWysiwyg.tsx` |
| SVG export (ADR-13) | `excalidraw/renderer/staticSvgScene.ts` |
| Clone safety | `element/src/duplicate.ts` |
| CRDT post-merge (ADR-4) | `element/src/delta.ts` |
| Public API (ADR-7), enableLinks | `excalidraw/types.ts` + `App.tsx` |
| Toolbar action (ADR-10) | `excalidraw/actions/actionInsertMarkdownLink.ts` |

### Data Flow

```
User types [label](url) → WYSIWYG editor (no parsing during edit)
  ↓ [on exit]
Scene.mutateElement() — text updated, version bumped
  ↓
renderElement.ts — parseMarkdownLinks(element.text) → ExcalidrawHyperlink[]
  ↓
linkSpanCache.ts — compute LinkSpanBounds[], apply rotation, enforce 24px min
  ↓
Canvas draw — underline + theme color per span

Pointer hover → hit-test cache → cursor:pointer + HyperlinkTooltip (full URL)
Click/tap    → validateHyperlinkUrl → onLinkOpen || window.open (NEVER undoable)
SVG export   → segment text → wrap link spans: <a xlink:href><tspan>
Collab merge → delta.ts validates start/end bounds → drop out-of-bounds spans
```

### Integration Points

**Internal:** `markdownLinks.ts` ← `renderElement.ts` + `delta.ts`; `linkSpanCache.ts` ← written by renderer, read by `App.tsx`; `actionInsertMarkdownLink` registered in `actions/index.ts`.

**External (library consumers):** `onLinkOpen` callback, `enableLinks` prop, `ExcalidrawHyperlink` type exported; `.excalidraw` JSON files — `hyperlinks[]` ignored by older clients.

## Architecture Validation Results

### Coherence Validation ✅

**Decision Compatibility:**
- `hyperlinks[]` schema → parser → renderer → hit-test cache → CRDT validator: clean linear dependency, no cycles ✓
- URL validator at parse + click time — consistent with ADR-1 security policy ✓
- `CaptureUpdateAction.NEVER` for link clicks — consistent with `Store` undo architecture ✓
- Rotation matrix in `linkSpanCache.ts` — consistent with Excalidraw element transform model ✓
- `element.hyperlinks ?? []` — consistent with backwards compat requirement ✓
- Parser in `packages/element` (no DOM), cache in `packages/excalidraw` (DOM-coupled) — respects package boundary ✓

**Pattern Consistency:** All naming follows Excalidraw conventions. All mutations route through `Scene.mutateElement()`. New `Action` registered via `ActionManager`. ✓

**Structure Alignment:** 4 new + 9 modified files. No new packages. All files adjacent to conceptual neighbours. ✓

### Requirements Coverage Validation ✅

**Functional Requirements (25 FRs — all covered):**

| FR Group | Covered By |
|----------|-----------|
| GFM parsing + URL security | `markdownLinks.ts` |
| Canvas rendering (underline/color/dark mode) | `renderElement.ts` |
| Hit-test cache + rotation | `linkSpanCache.ts` |
| Click + `onLinkOpen` + touch | `App.tsx` + `types.ts` |
| Keyboard nav + focus ring | `App.tsx` + `interactiveScene.ts` |
| URL tooltip | `HyperlinkTooltip.tsx` |
| WYSIWYG suspension | `textWysiwyg.tsx` |
| SVG `<a><tspan>` + PNG visual | `staticSvgScene.ts` + `renderElement.ts` |
| Clone safety + CRDT validation | `duplicate.ts` + `delta.ts` |
| `enableLinks` prop + discoverability | `types.ts` + `App.tsx` + `actionInsertMarkdownLink.ts` |

**Non-Functional Requirements — all covered:** Security (allowlist + tooltip), WCAG 2.1.1/1.4.1/1.4.3/2.5.5, <2ms performance budget, backwards compat, TypeScript exports. ✓

### Gap Analysis Results

**Critical Gaps: None.**

**Minor Gaps (non-blocking, intentional):**
- PDF export annotations — "best effort" per PRD, no file mapped, implementation discretion
- Print stylesheet footnote list — low priority, deferred per PRD

**Post-MVP (documented):** Live preview, Ctrl+K dialog, link editor popover, links panel, DOM overlay anchors, rich text spans.

### Architecture Completeness Checklist

**Requirements Analysis**
- [x] Project context thoroughly analyzed (6 elicitation rounds, 25 FRs)
- [x] Scale and complexity assessed (medium, 8 subsystems)
- [x] Technical constraints identified
- [x] Cross-cutting concerns mapped (7 concerns)

**Architectural Decisions**
- [x] Critical decisions documented (13 ADRs)
- [x] Technology stack fully specified
- [x] Integration patterns defined
- [x] Performance considerations addressed

**Implementation Patterns**
- [x] Naming conventions established
- [x] Structure patterns defined
- [x] Communication patterns specified
- [x] Process patterns documented

**Project Structure**
- [x] Complete directory structure defined
- [x] Component boundaries established
- [x] Integration points mapped
- [x] Requirements to structure mapping complete

### Architecture Readiness Assessment

**Overall Status: READY FOR IMPLEMENTATION**

**Confidence Level: High** — 13 ADRs, all 25 FRs covered, zero critical gaps, concrete file-level mapping.

**Key Strengths:**
- Deep elicitation surfaced non-obvious requirements (rotation, CRDT, adjacent links, dark mode, touch disambiguation)
- Clean package boundary — pure functions in `element`, DOM-coupled in `excalidraw`
- Dependency order specified — unblocks parallel story development
- Anti-patterns enumerated — reduces agent divergence risk

**Areas for Future Enhancement:** Rich text spans (schema constrains path), live preview, link editor popover, links panel.

### Implementation Handoff

**AI Agent Guidelines:**
1. Follow all 13 ADRs exactly — no re-interpretation
2. Start with `types.ts` — everything downstream depends on schema shape
3. Keep `markdownLinks.ts` pure — no React, no DOM imports
4. Run `yarn test:typecheck` after every schema change
5. Run `yarn test:update` before every commit

**First Implementation Story:** Add `ExcalidrawHyperlink` type to `packages/element/src/types.ts` and implement GFM parser in `packages/element/src/markdownLinks.ts` with full unit tests — all other stories depend on these.

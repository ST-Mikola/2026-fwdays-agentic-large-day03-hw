---
id: 1-1
key: 1-1-markdown-link-detection
title: "Markdown Link Detection"
status: done
epic: "Markdown Hyperlinks in Text Elements"
---

# Story 1-1: Markdown Link Detection

## Story

As a developer, I need a pure TypeScript module that parses GFM inline link syntax `[label](url)` from text element content and validates URLs against an allowlist, so that all downstream subsystems (renderer, hit-test cache, SVG export, CRDT validation) have a single, testable, fault-tolerant source of truth for link data.

## Acceptance Criteria

- AC1: `ExcalidrawHyperlink` type is exported from `packages/element/src/types.ts` with fields: `label: string`, `url: string`, `start: number`, `end: number`
- AC2: `ExcalidrawTextElement` type includes optional `hyperlinks?: readonly ExcalidrawHyperlink[]` field
- AC3: `parseMarkdownLinks(text: string): ExcalidrawHyperlink[]` correctly parses one or more `[label](url)` patterns from a string
- AC4: Parser returns `[]` for plain text, empty string, and malformed/incomplete patterns — never throws
- AC5: Parser correctly computes `start`/`end` character offsets into the original text string
- AC6: Parser handles `\]` escape for literal bracket inside label
- AC7: Parser rejects empty labels (renders as plain text — not included in output)
- AC8: `validateHyperlinkUrl(url: string): boolean` returns `true` only for `https:`, `http:`, and `mailto:` schemes
- AC9: URL validator returns `false` for `javascript:`, `data:`, `vbscript:`, and any other schemes — never throws
- AC10: URL max length enforced — URLs longer than 2048 chars return `false` from validator
- AC11: URL query params with `&` are stored verbatim (no HTML entity encoding)
- AC12: All functions are exported from `packages/element/src/markdownLinks.ts`
- AC13: Comprehensive unit tests cover all ACs in `packages/element/src/__tests__/markdownLinks.test.ts`

## Tasks / Subtasks

- [x] Task 1: Add `ExcalidrawHyperlink` type and update `ExcalidrawTextElement` in types.ts
  - [x] 1.1 Define `ExcalidrawHyperlink` type with `label`, `url`, `start`, `end` fields
  - [x] 1.2 Add optional `hyperlinks?: readonly ExcalidrawHyperlink[]` to `ExcalidrawTextElement`

- [x] Task 2: Write failing tests for parser (RED phase)
  - [x] 2.1 Test: plain text returns []
  - [x] 2.2 Test: single valid link parsed with correct offsets
  - [x] 2.3 Test: multiple links parsed correctly
  - [x] 2.4 Test: malformed/incomplete patterns return []
  - [x] 2.5 Test: empty label returns []
  - [x] 2.6 Test: `\]` escape in label handled
  - [x] 2.7 Test: URL with query params stored verbatim

- [x] Task 3: Implement `parseMarkdownLinks` (GREEN phase)
  - [x] 3.1 Implement GFM inline link regex parser
  - [x] 3.2 Compute correct start/end offsets
  - [x] 3.3 Handle escape sequences
  - [x] 3.4 Return [] on any error — never throw

- [x] Task 4: Write failing tests for URL validator (RED phase)
  - [x] 4.1 Test: https:// returns true
  - [x] 4.2 Test: http:// returns true
  - [x] 4.3 Test: mailto: returns true
  - [x] 4.4 Test: javascript: returns false
  - [x] 4.5 Test: data: returns false
  - [x] 4.6 Test: URL > 2048 chars returns false
  - [x] 4.7 Test: malformed URL returns false without throwing

- [x] Task 5: Implement `validateHyperlinkUrl` (GREEN phase)
  - [x] 5.1 Validate via `new URL()` + scheme allowlist
  - [x] 5.2 Enforce max length 2048
  - [x] 5.3 Return false on any error — never throw

- [x] Task 6: Run full test suite — verify no regressions

## Dev Notes

### Architecture Reference
- New file: `packages/element/src/markdownLinks.ts` — pure functions only, no React, no DOM imports
- Modified file: `packages/element/src/types.ts` — add `ExcalidrawHyperlink` type + `hyperlinks` field on `ExcalidrawTextElement`
- Test file: `packages/element/src/__tests__/markdownLinks.test.ts`

### Parsing Spec
- GFM inline link syntax only: `[label](url)`
- No reference links, no autolinks, no bare URL detection
- Fault-tolerant: malformed/incomplete → return `[]`, never throw
- `\]` escapes literal bracket inside label
- Empty label `[](url)` → excluded from output (plain text)
- URL stored verbatim — no HTML entity encoding
- `start`/`end` = character offsets into the full text string (inclusive/exclusive)

### URL Validator Spec
- Allowlist schemes: `https:`, `http:`, `mailto:` only
- Validate via `new URL()` constructor
- Max URL length: 2048 chars
- Returns `boolean` — never throws
- Called at parse time AND at click time (both, not either — but this story covers parse-time only)

### Type Constraints
- `hyperlinks` field is optional (backwards compat — old elements won't have it)
- Consumers must use `element.hyperlinks ?? []` pattern
- Field is `readonly` array of `readonly` objects

### Test Framework
- Vitest (used throughout `packages/element/src/__tests__/`)
- Run: `yarn test:update` from repo root
- Import pattern: `import { ... } from "../markdownLinks"`

## Senior Developer Review (AI)

**Review Date:** 2026-05-14
**Outcome:** Changes Requested
**Layers:** Blind Hunter ✓ | Edge Case Hunter ✓ | Acceptance Auditor ✓

### Action Items

- [x] [Review][Decision] Parse-time URL scheme filtering — **Decision: Option B chosen** — parser stores all URLs verbatim; callers must validate at click/render time. No parser change. [markdownLinks.ts]
- [x] [Review][Patch] URLs containing `)` are truncated — **FIXED**: regex updated to `(?:[^()\s]|\([^()]*\))*` supporting balanced parens and rejecting whitespace [markdownLinks.ts:20]
- [x] [Review][Patch] `indexOfClosingBracket` / regex inconsistency — **DISMISSED**: verified via Node.js trace that `indexOfClosingBracket` correctly returns labelEnd=6 for `[foo\]](url)`; false positive from Edge Case Hunter
- [x] [Review][Patch] URL whitespace not rejected — **FIXED**: `\s` in regex `(?:[^()\s]|\([^()]*\))*` rejects URLs with spaces/tabs at parse time [markdownLinks.ts:20]
- [x] [Review][Patch] `validateHyperlinkUrl` accepts `https:///path` — **DISMISSED**: `new URL("https:///path")` returns `hostname="path"` in Node.js (not empty); for special schemes https/http, URL parser either throws or normalizes; no empty-hostname vulnerability exists
- [x] [Review][Defer] Code-unit vs code-point offsets — `start`/`end` are JS code-unit indices; astral-plane chars before a link shift grapheme-cluster positions. Pre-existing JS platform constraint. [markdownLinks.ts:25-26] — deferred, pre-existing
- [x] [Review][Defer] `MAX_URL_LENGTH` in code units not bytes — `url.length` counts UTF-16 code units, not bytes per RFC 3986. Acceptable simplification. [markdownLinks.ts:3] — deferred, pre-existing

### Review Follow-ups (AI)

- [x] [AI-Review][Decision] Resolve parse-time URL filtering design question — Option B: store all, validate at use
- [x] [AI-Review][High] Fix URL `)` truncation bug in regex — FIXED
- [x] [AI-Review][High] Fix `indexOfClosingBracket` / regex boundary inconsistency — DISMISSED (false positive)
- [x] [AI-Review][Med] Reject URLs with embedded whitespace — FIXED via `\s` in regex
- [x] [AI-Review][Med] Reject `https:///path` (empty hostname) in validator — DISMISSED (false positive)

## Dev Agent Record

### Implementation Plan
1. Update types.ts with ExcalidrawHyperlink + hyperlinks field
2. Write failing tests
3. Implement parser + validator
4. Make tests pass
5. Run full regression suite

### Debug Log
_empty_

### Completion Notes
- Added `ExcalidrawHyperlink` type to `packages/element/src/types.ts` with `label`, `url`, `start`, `end` fields
- Added optional `hyperlinks?: readonly ExcalidrawHyperlink[]` field to `ExcalidrawTextElement` (backwards compatible — optional)
- Created `packages/element/src/markdownLinks.ts` with:
  - `parseMarkdownLinks(text)` — GFM inline link parser using regex + escape-aware bracket scanning, returns `ExcalidrawHyperlink[]`, never throws
  - `validateHyperlinkUrl(url)` — scheme allowlist (`https:`, `http:`, `mailto:`), max 2048 chars, never throws
- 27 unit tests in `packages/element/src/__tests__/markdownLinks.test.ts` — all pass
- 0 regressions in full `packages/element` suite (45/45 tests pass)
- RED→GREEN cycle followed: tests written first, confirmed failing, then implementation added

## File List
- `packages/element/src/types.ts` — modified: added `ExcalidrawHyperlink` type, `hyperlinks` field on `ExcalidrawTextElement`
- `packages/element/src/markdownLinks.ts` — new: GFM parser + URL validator
- `packages/element/src/__tests__/markdownLinks.test.ts` — new: 27 unit tests
- `_bmad-output/implementation-artifacts/1-1-markdown-link-detection.md` — new: story file
- `_bmad-output/implementation-artifacts/sprint-status.yaml` — new: sprint tracking

## Change Log
- 2026-05-14: Implemented Story 1-1 — Markdown Link Detection. Added ExcalidrawHyperlink type, parseMarkdownLinks parser, validateHyperlinkUrl validator, 27 unit tests. All ACs satisfied, 0 regressions.

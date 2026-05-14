---
stepsCompleted: ['step-01-init', 'step-02-discovery']
inputDocuments: []
workflowType: 'prd'
classification:
  projectType: web_app
  domain: general (productivity/diagramming)
  complexity: medium
  projectContext: brownfield
security:
  urlAllowlist: ['https:', 'http:', 'mailto:']
  hoverTooltip: full URL on hover + touch preview
  urlMaxLength: 2048
accessibility:
  mvp: keyboard nav (Tab/Arrow cycles, Enter activates) + ARIA live region
  focusRing: canvas overlay on active link span
  wcag: 2.1.1 (keyboard), 1.4.1 (color), 1.4.3 (contrast), 2.5.5 (hit area)
  minHitArea: 24x24px
  deferred: DOM overlay anchors
schema:
  field: 'hyperlinks: [{label, url, start, end}]'
  version: v3 (additive, backwards compatible)
  deepClone: required on copy/paste/duplicate
collaboration:
  strategy: post-merge span validation, drop out-of-bounds spans
  activeEdit: suspend click-handling during concurrent edit
export:
  png: visual only (underline/color rendered)
  svg: '<a><tspan> segmentation'
  pdf: annotations (best effort)
  print: footnote link list (low priority)
api:
  callback: 'onLinkOpen(url: string, element: ExcalidrawElement, openDefault: () => void) => void'
  prop: 'enableLinks: boolean (default true)'
  types: hyperlinks[] exported in ExcalidrawElement TypeScript types
hitTest:
  strategy: precompute + cache per element, invalidate on zoom/pan/resize/font
  suspended: during active text edit mode
  multiSegment: one hyperlinks[] entry may produce N bounding boxes (line wraps, rotation)
  performanceBudget: <2ms per element on mid-range device
touch:
  model: tap=select element, second-tap on link=open with URL preview
rendering:
  livePreview: render on exit (MVP); live preview = future enhancement
  adjacentLinks: min 2px visual gap, leftmost wins at boundary
discoverability:
  mvp: toolbar "Insert Link" button + placeholder tooltip
  future: Ctrl+K link insertion dialog
parsing:
  spec: GFM inline link syntax (inline links only)
  faultTolerant: malformed/incomplete = plain text
  emptyLabel: rejected (renders as plain text)
  escaping: '\]' for literal bracket in label
  bareUrls: out of scope for MVP
  queryParams: URL stored verbatim, no HTML entity encoding
darkMode:
  linkColor: theme-aware (light:#2563EB, dark:#60A5FA)
  contrastValidated: both themes
performance:
  cacheInvalidation: per-element (not global)
  softCap: warn at 10+ links per element
  duplicateUrls: known limitation, deduplication deferred
knownLimitations:
  - Rich text (bold/italic) flagged as future epic
  - Link editor popover (edit URL without retyping) = future enhancement
  - Links panel (list all links in diagram) = future enhancement
  - URL deduplication = future performance epic
  - CJK/Arabic/Devanagari rendering edge cases flagged for v1
  - Dead link validation = out of scope
  - Live preview during typing = future enhancement
  - Ctrl+K shortcut = future enhancement
scope:
  allTextElements: true (including arrow labels)
  readOnly: links remain clickable
  lockedElements: links remain clickable
  presentationMode: links active, cursor restoration required
  cspConstraint: documented known constraint, onLinkOpen is mitigation
  iframeSandbox: allow-popups required, documented
  enterpriseDisable: enableLinks prop
  undoStack: link clicks are non-undoable
  rotationSupport: required test case
  iframeEmbed: onLinkOpen handles VS Code/Electron/Notion divergence
deliverables:
  - Code implementation
  - Schema migration (v2 -> v3)
  - TypeScript type updates
  - Documentation update (required, not optional)
  - Accessibility test suite
  - Performance benchmark
---

# Product Requirements Document - Markdown Hyperlinks in Text Elements

**Author:** Nik
**Date:** 2026-05-13

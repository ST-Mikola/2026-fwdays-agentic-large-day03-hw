import { describe, expect, it, beforeEach } from "vitest";

import {
  computeLinkSpanBounds,
  LinkSpanBoundsCache,
} from "../renderer/linkSpanCache";

import type { ExcalidrawTextElement, FontString } from "@excalidraw/element/types";

// In vitest/jsdom, getLineWidth returns text.length * 10 (10px per char).
// This makes bounding box tests deterministic.

const FONT = "20px sans-serif" as FontString;
const LINE_HEIGHT_PX = 24;
const VERTICAL_OFFSET = 4;
// For textAlign "left", horizontal offset = 0

function makeTextElement(
  text: string,
  hyperlinks: ExcalidrawTextElement["hyperlinks"],
  opts: Partial<ExcalidrawTextElement> = {},
): ExcalidrawTextElement {
  return {
    id: "test-id",
    type: "text",
    text,
    originalText: text,
    hyperlinks,
    fontSize: 20,
    fontFamily: 1,
    textAlign: "left",
    verticalAlign: "top",
    containerId: null,
    autoResize: true,
    lineHeight: 1.2 as ExcalidrawTextElement["lineHeight"],
    x: 0,
    y: 0,
    width: 400,
    height: 100,
    angle: 0 as ExcalidrawTextElement["angle"],
    strokeColor: "#000000",
    backgroundColor: "transparent",
    fillStyle: "solid",
    strokeWidth: 1,
    strokeStyle: "solid",
    roundness: null,
    roughness: 0,
    opacity: 100,
    seed: 1,
    version: 1,
    versionNonce: 1,
    index: null,
    isDeleted: false,
    groupIds: [],
    frameId: null,
    boundElements: null,
    updated: 0,
    link: null,
    locked: false,
    ...opts,
  };
}

// ---------------------------------------------------------------------------
// computeLinkSpanBounds
// ---------------------------------------------------------------------------

describe("computeLinkSpanBounds", () => {
  // AC8: structure of returned bounds
  it("returns empty array when element has no hyperlinks", () => {
    const el = makeTextElement("hello world", undefined);
    const bounds = computeLinkSpanBounds(el, FONT, LINE_HEIGHT_PX, VERTICAL_OFFSET);
    expect(bounds).toEqual([]);
  });

  it("returns empty array when hyperlinks is empty array", () => {
    const el = makeTextElement("hello world", []);
    const bounds = computeLinkSpanBounds(el, FONT, LINE_HEIGHT_PX, VERTICAL_OFFSET);
    expect(bounds).toEqual([]);
  });

  // AC7 + AC8: single link on single line
  it("computes correct bounds for single link on a single line", () => {
    // text: "[Go](https://go.com)" — 20 chars
    // hyperlinks: label="Go", start=0, end=20
    // In test env: each char = 10px
    // "Go" = 2 chars = 20px wide
    // x = 0 (no preceding plain text)
    // y = VERTICAL_OFFSET = 4
    const el = makeTextElement("[Go](https://go.com)", [
      { label: "Go", url: "https://go.com", start: 0, end: 20 },
    ]);
    const bounds = computeLinkSpanBounds(el, FONT, LINE_HEIGHT_PX, VERTICAL_OFFSET);
    expect(bounds).toHaveLength(1);
    expect(bounds[0].hyperlinkIndex).toBe(0);
    expect(bounds[0].segmentIndex).toBe(0);
    expect(bounds[0].x).toBe(0);
    expect(bounds[0].y).toBe(VERTICAL_OFFSET);
    expect(bounds[0].width).toBeGreaterThanOrEqual(24); // min 24px
    expect(bounds[0].height).toBeGreaterThanOrEqual(24); // min 24px
  });

  // AC8: x offset accounts for preceding plain text
  it("x offset accounts for plain text before the link", () => {
    // text: "hi [Go](https://go.com)" — "hi " = 3 chars = 30px before the link
    const el = makeTextElement("hi [Go](https://go.com)", [
      { label: "Go", url: "https://go.com", start: 3, end: 23 },
    ]);
    const bounds = computeLinkSpanBounds(el, FONT, LINE_HEIGHT_PX, VERTICAL_OFFSET);
    expect(bounds).toHaveLength(1);
    // "hi " = 3 chars × 10px = 30px
    expect(bounds[0].x).toBe(30);
  });

  // AC8: width is at least 24px (WCAG 2.5.5)
  it("enforces minimum width of 24px for very short labels", () => {
    // "A" = 1 char = 10px → should be padded to 24px
    const el = makeTextElement("[A](https://a.com)", [
      { label: "A", url: "https://a.com", start: 0, end: 18 },
    ]);
    const bounds = computeLinkSpanBounds(el, FONT, LINE_HEIGHT_PX, VERTICAL_OFFSET);
    expect(bounds[0].width).toBe(24);
  });

  // P1 fix: center-aligned element — x should be left edge of label, not center anchor
  it("computes correct x for center-aligned element", () => {
    // text: "[Go](https://go.com)" — visual line = "Go" (2 chars = 20px)
    // element.width = 400, center anchor = 200
    // totalLineWidth = 20px (label only), startX = 200 - 20/2 = 190
    const el = makeTextElement(
      "[Go](https://go.com)",
      [{ label: "Go", url: "https://go.com", start: 0, end: 20 }],
      { textAlign: "center", width: 400 },
    );
    const bounds = computeLinkSpanBounds(el, FONT, LINE_HEIGHT_PX, VERTICAL_OFFSET);
    expect(bounds).toHaveLength(1);
    // startX = 400/2 - 20/2 = 190; link starts at x=190
    expect(bounds[0].x).toBe(190);
  });

  // AC10: multi-line — second line y offset
  it("computes correct y offset for link on second line", () => {
    // "first\n[Go](https://go.com)"
    // Second line starts at index 6
    const text = "first\n[Go](https://go.com)";
    const el = makeTextElement(text, [
      { label: "Go", url: "https://go.com", start: 6, end: 26 },
    ]);
    const bounds = computeLinkSpanBounds(el, FONT, LINE_HEIGHT_PX, VERTICAL_OFFSET);
    expect(bounds).toHaveLength(1);
    // y = 1 * LINE_HEIGHT_PX + VERTICAL_OFFSET = 24 + 4 = 28
    expect(bounds[0].y).toBe(LINE_HEIGHT_PX + VERTICAL_OFFSET);
    // x = 0 (no plain text on second line before link)
    expect(bounds[0].x).toBe(0);
  });

  // P4 fix (AC12): segmentIndex reflects the line index
  it("segmentIndex equals the line index of each bounds entry", () => {
    const text = "first\n[Go](https://go.com)";
    const el = makeTextElement(text, [
      { label: "Go", url: "https://go.com", start: 6, end: 26 },
    ]);
    const bounds = computeLinkSpanBounds(el, FONT, LINE_HEIGHT_PX, VERTICAL_OFFSET);
    expect(bounds).toHaveLength(1);
    expect(bounds[0].segmentIndex).toBe(1); // link is on line index 1
  });

  // P4 fix (AC12): cross-boundary link (label contains \n) produces one entry per line
  it("produces two bounds entries for a link spanning two lines", () => {
    // A link whose label text contains \n — start=0, end covers both lines
    // text: "[la\nbe](url)" — label "la\nbe", lines: ["[la", "be](url)"]
    // line 0 offset: 0..3, line 1 offset: 4..12
    // hyperlinks: start=0, end=13 (full token length)
    const text = "[la\nbe](https://a.com)";
    // parse actual offsets: "[la\nbe](https://a.com)" = 22 chars
    const el = makeTextElement(text, [
      { label: "la\nbe", url: "https://a.com", start: 0, end: 22 },
    ]);
    const bounds = computeLinkSpanBounds(el, FONT, LINE_HEIGHT_PX, VERTICAL_OFFSET);
    // Link spans both lines → two bounds entries
    expect(bounds).toHaveLength(2);
    expect(bounds[0].segmentIndex).toBe(0); // line 0
    expect(bounds[1].segmentIndex).toBe(1); // line 1
  });

  // AC9 (via cache): multiple hyperlinks produce multiple bounds entries
  it("produces one bounds entry per link per line", () => {
    // "[A](https://a.com) and [B](https://b.com)"
    // A: 0..18, B: 23..41
    const text = "[A](https://a.com) and [B](https://b.com)";
    const el = makeTextElement(text, [
      { label: "A", url: "https://a.com", start: 0, end: 18 },
      { label: "B", url: "https://b.com", start: 23, end: 41 },
    ]);
    const bounds = computeLinkSpanBounds(el, FONT, LINE_HEIGHT_PX, VERTICAL_OFFSET);
    expect(bounds).toHaveLength(2);
    expect(bounds[0].hyperlinkIndex).toBe(0);
    expect(bounds[1].hyperlinkIndex).toBe(1);
    // B starts after "A" (label) + " and " = 1 + 5 = 6 chars = 60px
    expect(bounds[1].x).toBe(60);
  });
});

// ---------------------------------------------------------------------------
// LinkSpanBoundsCache
// ---------------------------------------------------------------------------

describe("LinkSpanBoundsCache", () => {
  let cache: LinkSpanBoundsCache;

  beforeEach(() => {
    cache = new LinkSpanBoundsCache();
  });

  // AC9: get/set/invalidate
  it("returns undefined for unknown element", () => {
    expect(cache.get("unknown", 1)).toBeUndefined();
  });

  it("returns stored bounds for matching id+version", () => {
    const bounds = [{ hyperlinkIndex: 0, segmentIndex: 0, x: 0, y: 0, width: 24, height: 24 }];
    cache.set("el-1", 1, bounds);
    expect(cache.get("el-1", 1)).toEqual(bounds);
  });

  it("returns undefined when version changed (cache miss)", () => {
    cache.set("el-1", 1, []);
    expect(cache.get("el-1", 2)).toBeUndefined();
  });

  // AC10: per-element invalidation
  it("invalidate removes only the specified element", () => {
    cache.set("el-1", 1, []);
    cache.set("el-2", 1, []);
    cache.invalidate("el-1");
    expect(cache.get("el-1", 1)).toBeUndefined();
    expect(cache.get("el-2", 1)).toEqual([]);
  });

  it("invalidateAll clears all entries", () => {
    cache.set("el-1", 1, []);
    cache.set("el-2", 1, []);
    cache.invalidateAll();
    expect(cache.get("el-1", 1)).toBeUndefined();
    expect(cache.get("el-2", 1)).toBeUndefined();
  });
});

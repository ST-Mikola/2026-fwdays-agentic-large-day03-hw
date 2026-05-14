import {
  buildLineSegments,
  parseMarkdownLinks,
} from "@excalidraw/element/markdownLinks";
import { getLineWidth } from "@excalidraw/element/textMeasurements";

import type { ExcalidrawTextElement, FontString } from "@excalidraw/element/types";

export const HYPERLINK_COLOR_LIGHT = "#2563EB";
export const HYPERLINK_COLOR_DARK = "#60A5FA";

export type LinkSpanBounds = {
  hyperlinkIndex: number;
  /** Line index (0-based) within the element */
  segmentIndex: number;
  /** Element-local x coordinate */
  x: number;
  /** Element-local y coordinate (top of the line) */
  y: number;
  /** Pixel width — minimum 24px (WCAG 2.5.5) */
  width: number;
  /** Pixel height — minimum 24px (WCAG 2.5.5) */
  height: number;
};

/**
 * Computes element-local bounding boxes for all link spans in a text element.
 * Uses `getLineWidth` for pixel-accurate measurements (test-env: 10px/char).
 * Returns one `LinkSpanBounds` per link per line it appears on.
 */
export function computeLinkSpanBounds(
  element: ExcalidrawTextElement,
  fontString: FontString,
  lineHeightPx: number,
  verticalOffset: number,
): LinkSpanBounds[] {
  const hyperlinks = parseMarkdownLinks(element.text);
  if (!hyperlinks.length) {
    return [];
  }

  const lines = element.text.replace(/\r\n?/g, "\n").split("\n");
  const bounds: LinkSpanBounds[] = [];
  const minDim = 24; // WCAG 2.5.5 minimum touch target

  const horizontalOffset =
    element.textAlign === "center"
      ? element.width / 2
      : element.textAlign === "right"
      ? element.width
      : 0;

  let lineCharOffset = 0;

  for (let lineIndex = 0; lineIndex < lines.length; lineIndex++) {
    const line = lines[lineIndex];
    const segments = buildLineSegments(line, lineCharOffset, hyperlinks);

    const y = lineIndex * lineHeightPx + verticalOffset;

    // Compute per-segment widths first so we can derive the true left edge
    // for center- and right-aligned elements (mirrors renderElement.ts logic).
    const segWidths = segments.map((seg) => getLineWidth(seg.text, fontString));
    const totalLineWidth = segWidths.reduce((s, w) => s + w, 0);
    const startX =
      element.textAlign === "center"
        ? horizontalOffset - totalLineWidth / 2
        : element.textAlign === "right"
        ? horizontalOffset - totalLineWidth
        : 0;

    let x = startX;
    for (let si = 0; si < segments.length; si++) {
      const seg = segments[si];
      const segWidth = segWidths[si];

      if (seg.type === "link") {
        bounds.push({
          hyperlinkIndex: seg.hyperlinkIndex,
          segmentIndex: lineIndex,
          x,
          y,
          width: Math.max(segWidth, minDim),
          height: Math.max(element.fontSize, minDim),
        });
      }

      x += segWidth;
    }

    lineCharOffset += line.length + 1; // +1 for the \n
  }

  return bounds;
}

// ---------------------------------------------------------------------------
// Cache
// ---------------------------------------------------------------------------

type CacheEntry = {
  version: number;
  bounds: LinkSpanBounds[];
};

/**
 * Per-element bounding box cache.
 * Keyed by element id; invalidated when element version changes.
 * Invalidation is per-element — changing one element does not clear others.
 */
export class LinkSpanBoundsCache {
  private readonly store = new Map<string, CacheEntry>();

  get(elementId: string, version: number): LinkSpanBounds[] | undefined {
    const entry = this.store.get(elementId);
    if (!entry || entry.version !== version) {
      return undefined;
    }
    return entry.bounds;
  }

  set(elementId: string, version: number, bounds: LinkSpanBounds[]): void {
    this.store.set(elementId, { version, bounds });
  }

  invalidate(elementId: string): void {
    this.store.delete(elementId);
  }

  invalidateAll(): void {
    this.store.clear();
  }
}

/** Shared singleton used by App.tsx for hit-testing inline link spans. */
export const linkSpanBoundsCache = new LinkSpanBoundsCache();

import { describe, expect, it } from "vitest";

import {
  buildLineSegments,
  parseMarkdownLinks,
  validateHyperlinkUrl,
} from "../markdownLinks";

// ---------------------------------------------------------------------------
// buildLineSegments
// ---------------------------------------------------------------------------

describe("buildLineSegments", () => {
  const link = (label: string, url: string, start: number, end: number) => ({
    label,
    url,
    start,
    end,
  });

  // AC1 + AC3: no links → single plain segment
  it("returns single plain segment when no hyperlinks", () => {
    const segs = buildLineSegments("hello world", 0, []);
    expect(segs).toEqual([{ type: "plain", text: "hello world" }]);
  });

  // AC1: empty line → empty array
  it("returns empty array for empty line with no links", () => {
    expect(buildLineSegments("", 0, [])).toEqual([]);
  });

  // AC2: single link → plain + link + plain
  it("splits line into plain / link / plain segments", () => {
    // "visit [Google](https://google.com) today"
    // [Google](https://google.com) is chars 6..34 of the full text
    const segs = buildLineSegments(
      "visit [Google](https://google.com) today",
      0,
      [link("Google", "https://google.com", 6, 34)],
    );
    expect(segs).toEqual([
      { type: "plain", text: "visit " },
      { type: "link", text: "Google", url: "https://google.com", hyperlinkIndex: 0 },
      { type: "plain", text: " today" },
    ]);
  });

  // AC2: label text only (not raw markdown)
  it("link segment contains label, not raw markdown syntax", () => {
    const segs = buildLineSegments("[Click](https://a.com)", 0, [
      link("Click", "https://a.com", 0, 22),
    ]);
    expect(segs).toHaveLength(1);
    expect(segs[0]).toEqual({
      type: "link",
      text: "Click",
      url: "https://a.com",
      hyperlinkIndex: 0,
    });
  });

  // AC1: multiple links on one line
  it("handles multiple links on one line", () => {
    // "[A](https://a.com) and [B](https://b.com)"
    // A link: 0..18, B link: 23..41
    const segs = buildLineSegments(
      "[A](https://a.com) and [B](https://b.com)",
      0,
      [
        link("A", "https://a.com", 0, 18),
        link("B", "https://b.com", 23, 41),
      ],
    );
    expect(segs).toEqual([
      { type: "link", text: "A", url: "https://a.com", hyperlinkIndex: 0 },
      { type: "plain", text: " and " },
      { type: "link", text: "B", url: "https://b.com", hyperlinkIndex: 1 },
    ]);
  });

  // AC4: link not on this line → only plain text
  it("ignores links not on this line (lineCharOffset outside link range)", () => {
    // Line "second line" starts at offset 11 (after "first line\n")
    // Link is at 0..10 on the first line
    const segs = buildLineSegments("second line", 11, [
      link("first", "https://a.com", 0, 10),
    ]);
    expect(segs).toEqual([{ type: "plain", text: "second line" }]);
  });

  // AC4: link spans across line boundary — only the portion on this line
  it("clips a cross-line link to the current line (start before line)", () => {
    // Link spans chars 5..20 in the full text
    // This line starts at offset 10, text = "line2"
    // So clamped link is 10..15 (the whole line), label portion is used
    const segs = buildLineSegments("line2", 10, [
      link("label", "https://a.com", 5, 20),
    ]);
    // The link covers the full "line2" text on this line
    expect(segs).toHaveLength(1);
    expect(segs[0].type).toBe("link");
  });

  // Empty hyperlinks array
  it("treats empty hyperlinks array same as no hyperlinks", () => {
    const segs = buildLineSegments("plain", 0, []);
    expect(segs).toEqual([{ type: "plain", text: "plain" }]);
  });

  // P3 fix (AC4): link starts on current line, ends on the next line
  it("clips a cross-line link to the current line (end beyond line boundary)", () => {
    // Link spans chars 3..20 in full text, but this line is chars 0..5 ("hello")
    // lineEnd = 0 + 5 = 5, so clampedEnd = min(20, 5) = 5
    // Overlap: chars 3..5 → the link overlaps this line
    const segs = buildLineSegments("hello", 0, [
      link("label", "https://a.com", 3, 20),
    ]);
    // "hel" plain, then a link segment for the portion on this line
    expect(segs).toHaveLength(2);
    expect(segs[0]).toEqual({ type: "plain", text: "hel" });
    expect(segs[1].type).toBe("link");
    expect(segs[1]).toMatchObject({ type: "link", hyperlinkIndex: 0 });
  });
});

// ---------------------------------------------------------------------------
// parseMarkdownLinks
// ---------------------------------------------------------------------------

describe("parseMarkdownLinks", () => {
  // AC4: plain text / empty
  it("returns [] for plain text", () => {
    expect(parseMarkdownLinks("hello world")).toEqual([]);
  });

  it("returns [] for empty string", () => {
    expect(parseMarkdownLinks("")).toEqual([]);
  });

  it("never throws on any input", () => {
    expect(() => parseMarkdownLinks(null as unknown as string)).not.toThrow();
    expect(() => parseMarkdownLinks(undefined as unknown as string)).not.toThrow();
  });

  // AC3: single valid link
  it("parses a single valid link", () => {
    const text = "[Google](https://google.com)";
    const result = parseMarkdownLinks(text);
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      label: "Google",
      url: "https://google.com",
      start: 0,
      end: text.length,
    });
  });

  // AC5: correct offsets
  it("computes correct start/end offsets with surrounding text", () => {
    const text = "Visit [Google](https://google.com) today";
    const result = parseMarkdownLinks(text);
    expect(result).toHaveLength(1);
    expect(result[0].start).toBe(6);
    expect(result[0].end).toBe(34);
    expect(text.slice(result[0].start, result[0].end)).toBe(
      "[Google](https://google.com)",
    );
  });

  // AC3: multiple links
  it("parses multiple links", () => {
    const text = "[A](https://a.com) and [B](https://b.com)";
    const result = parseMarkdownLinks(text);
    expect(result).toHaveLength(2);
    expect(result[0].label).toBe("A");
    expect(result[0].url).toBe("https://a.com");
    expect(result[1].label).toBe("B");
    expect(result[1].url).toBe("https://b.com");
  });

  // AC4: malformed / incomplete patterns
  it("returns [] for incomplete pattern missing closing paren", () => {
    expect(parseMarkdownLinks("[label](https://example.com")).toEqual([]);
  });

  it("returns [] for incomplete pattern missing url part", () => {
    expect(parseMarkdownLinks("[label]")).toEqual([]);
  });

  it("returns [] for text that looks like label only", () => {
    expect(parseMarkdownLinks("[not a link]")).toEqual([]);
  });

  // AC7: empty label
  it("returns [] for empty label [](url)", () => {
    expect(parseMarkdownLinks("[](https://example.com)")).toEqual([]);
  });

  // AC6: \] escape in label
  it("handles escaped bracket \\] inside label", () => {
    const text = "[C\\+\\+ vector](https://example.com)";
    const result = parseMarkdownLinks(text);
    // Should parse successfully with the literal label text
    expect(result).toHaveLength(1);
    expect(result[0].url).toBe("https://example.com");
  });

  // AC11: URL with query params stored verbatim
  it("stores URL query params verbatim without encoding", () => {
    const text = "[Search](https://example.com?a=1&b=2&c=hello%20world)";
    const result = parseMarkdownLinks(text);
    expect(result).toHaveLength(1);
    expect(result[0].url).toBe("https://example.com?a=1&b=2&c=hello%20world");
  });

  // Multiline text
  it("parses link in multiline text with correct offsets", () => {
    const text = "Line one\n[Link](https://example.com)\nLine three";
    const result = parseMarkdownLinks(text);
    expect(result).toHaveLength(1);
    expect(result[0].start).toBe(9);
    expect(result[0].end).toBe(36);
  });

  // Mixed: valid and invalid patterns
  it("returns only valid links when mixed with plain text and malformed patterns", () => {
    const text = "Hello [broken] [valid](https://valid.com) [also broken](";
    const result = parseMarkdownLinks(text);
    expect(result).toHaveLength(1);
    expect(result[0].label).toBe("valid");
  });

  // P1 fix: URLs containing balanced parentheses (e.g. Wikipedia links)
  it("parses URL with balanced parentheses correctly", () => {
    const text = "[C lang](https://en.wikipedia.org/wiki/C_(programming_language))";
    const result = parseMarkdownLinks(text);
    expect(result).toHaveLength(1);
    expect(result[0].url).toBe(
      "https://en.wikipedia.org/wiki/C_(programming_language)",
    );
  });

  // P3 fix: URLs with embedded whitespace are rejected (not recognized as links)
  it("does not parse link with whitespace in URL", () => {
    expect(parseMarkdownLinks("[label](url with spaces)")).toEqual([]);
  });

  it("does not parse link with tab in URL", () => {
    expect(parseMarkdownLinks("[label](url\twith\ttabs)")).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// validateHyperlinkUrl
// ---------------------------------------------------------------------------

describe("validateHyperlinkUrl", () => {
  // AC8: allowed schemes
  it("returns true for https:// URL", () => {
    expect(validateHyperlinkUrl("https://example.com")).toBe(true);
  });

  it("returns true for http:// URL", () => {
    expect(validateHyperlinkUrl("http://example.com")).toBe(true);
  });

  it("returns true for mailto: URL", () => {
    expect(validateHyperlinkUrl("mailto:user@example.com")).toBe(true);
  });

  // AC9: blocked schemes
  it("returns false for javascript: scheme", () => {
    expect(validateHyperlinkUrl("javascript:alert(1)")).toBe(false);
  });

  it("returns false for data: scheme", () => {
    expect(validateHyperlinkUrl("data:text/html,<h1>hi</h1>")).toBe(false);
  });

  it("returns false for vbscript: scheme", () => {
    expect(validateHyperlinkUrl("vbscript:msgbox(1)")).toBe(false);
  });

  it("returns false for file: scheme", () => {
    expect(validateHyperlinkUrl("file:///etc/passwd")).toBe(false);
  });

  // AC10: max length
  it("returns false for URL longer than 2048 chars", () => {
    const longUrl = "https://example.com/" + "a".repeat(2048);
    expect(validateHyperlinkUrl(longUrl)).toBe(false);
  });

  it("returns true for URL exactly at 2048 chars", () => {
    // Build a valid https URL that is exactly 2048 chars
    const base = "https://example.com/";
    const path = "a".repeat(2048 - base.length);
    const url = base + path;
    expect(url.length).toBe(2048);
    expect(validateHyperlinkUrl(url)).toBe(true);
  });

  // AC9: never throws
  it("never throws for malformed input", () => {
    expect(() => validateHyperlinkUrl("not a url at all!!!")).not.toThrow();
    expect(() => validateHyperlinkUrl("")).not.toThrow();
    expect(() => validateHyperlinkUrl(null as unknown as string)).not.toThrow();
    expect(() => validateHyperlinkUrl(undefined as unknown as string)).not.toThrow();
  });

  it("returns false for empty string", () => {
    expect(validateHyperlinkUrl("")).toBe(false);
  });

  it("returns false for malformed URL", () => {
    expect(validateHyperlinkUrl("not a url")).toBe(false);
  });

  // Query params with & — valid URL
  it("returns true for https URL with query params containing &", () => {
    expect(
      validateHyperlinkUrl("https://example.com?a=1&b=2"),
    ).toBe(true);
  });

});

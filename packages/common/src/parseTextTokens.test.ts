import { describe, expect, it } from "vitest";

import { parseTextTokens, sanitizeHyperlinkUrl } from "./parseTextTokens";

describe("sanitizeHyperlinkUrl", () => {
  it("allows http URLs", () => {
    expect(sanitizeHyperlinkUrl("http://example.com")).toBe(
      "http://example.com",
    );
  });

  it("allows https URLs", () => {
    expect(sanitizeHyperlinkUrl("https://example.com/path?q=1")).toBe(
      "https://example.com/path?q=1",
    );
  });

  it("rejects javascript: scheme", () => {
    expect(sanitizeHyperlinkUrl("javascript:alert(1)")).toBeNull();
  });

  it("rejects data: scheme", () => {
    expect(sanitizeHyperlinkUrl("data:text/html,<h1>x</h1>")).toBeNull();
  });

  it("rejects bare paths", () => {
    expect(sanitizeHyperlinkUrl("/relative/path")).toBeNull();
  });

  it("trims whitespace before checking", () => {
    expect(sanitizeHyperlinkUrl("  https://trimmed.com  ")).toBe(
      "https://trimmed.com",
    );
  });
});

describe("parseTextTokens", () => {
  it("passthrough: plain text with no hyperlink syntax", () => {
    expect(parseTextTokens("Hello world")).toEqual([
      { type: "plain", text: "Hello world" },
    ]);
  });

  it("empty string yields one plain token", () => {
    expect(parseTextTokens("")).toEqual([{ type: "plain", text: "" }]);
  });

  it("single hyperlink in text", () => {
    expect(
      parseTextTokens("Visit [docs](https://example.com) for details"),
    ).toEqual([
      { type: "plain", text: "Visit " },
      { type: "link", text: "docs", url: "https://example.com" },
      { type: "plain", text: " for details" },
    ]);
  });

  it("multiple hyperlinks on one line", () => {
    expect(
      parseTextTokens("[A](https://a.com) and [B](https://b.com)"),
    ).toEqual([
      { type: "link", text: "A", url: "https://a.com" },
      { type: "plain", text: " and " },
      { type: "link", text: "B", url: "https://b.com" },
    ]);
  });

  it("malformed: bracket label only, no url parentheses", () => {
    expect(parseTextTokens("[label]")).toEqual([
      { type: "plain", text: "[label]" },
    ]);
  });

  it("malformed: parenthesized url only, no bracket label", () => {
    expect(parseTextTokens("(https://example.com)")).toEqual([
      { type: "plain", text: "(https://example.com)" },
    ]);
  });

  it("unsafe scheme is rendered as plain text", () => {
    const raw = "[click](javascript:alert(1))";
    expect(parseTextTokens(raw)).toEqual([{ type: "plain", text: raw }]);
  });

  it("data: scheme rendered as plain text", () => {
    const raw = "[x](data:text/html,<b>)";
    expect(parseTextTokens(raw)).toEqual([{ type: "plain", text: raw }]);
  });

  it("standalone link text (no surrounding text)", () => {
    expect(parseTextTokens("[Go](https://go.dev)")).toEqual([
      { type: "link", text: "Go", url: "https://go.dev" },
    ]);
  });
});

import { describe, it, expect } from "vitest";
import { parseMarkdownLink, isSafeUrl } from "../markdownLink";

describe("parseMarkdownLink", () => {
  it("parses a full markdown link", () => {
    expect(parseMarkdownLink("[Google](https://google.com)")).toEqual({
      label: "Google",
      url: "https://google.com",
    });
  });

  it("returns null for partial inline link", () => {
    expect(parseMarkdownLink("See [here](https://example.com) for details")).toBeNull();
  });

  it("returns null for plain text", () => {
    expect(parseMarkdownLink("hello world")).toBeNull();
  });

  it("returns null for empty string", () => {
    expect(parseMarkdownLink("")).toBeNull();
  });

  it("trims leading/trailing whitespace before matching", () => {
    expect(parseMarkdownLink("  [Label](https://example.com)  ")).toEqual({
      label: "Label",
      url: "https://example.com",
    });
  });

  it("returns null when label is empty", () => {
    expect(parseMarkdownLink("[](https://example.com)")).toBeNull();
  });

  it("returns null when url is empty", () => {
    expect(parseMarkdownLink("[label]()")).toBeNull();
  });

  it("returns null for malformed syntax missing closing paren", () => {
    expect(parseMarkdownLink("[label](https://example.com")).toBeNull();
  });
});

describe("isSafeUrl", () => {
  it("allows https urls", () => {
    expect(isSafeUrl("https://example.com")).toBe(true);
  });

  it("allows http urls", () => {
    expect(isSafeUrl("http://example.com")).toBe(true);
  });

  it("blocks javascript: protocol", () => {
    expect(isSafeUrl("javascript:alert(1)")).toBe(false);
  });

  it("blocks javascript: protocol case-insensitively", () => {
    expect(isSafeUrl("JAVASCRIPT:alert(1)")).toBe(false);
  });

  it("blocks data: protocol", () => {
    expect(isSafeUrl("data:text/html,<script>alert(1)</script>")).toBe(false);
  });

  it("blocks data: protocol case-insensitively", () => {
    expect(isSafeUrl("DATA:text/html,<script>")).toBe(false);
  });

  it("allows url with leading whitespace after trimming", () => {
    expect(isSafeUrl("  https://example.com")).toBe(true);
  });
});
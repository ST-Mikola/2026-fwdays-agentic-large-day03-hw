import React from "react";

import { parseTextTokens } from "@excalidraw/common";
import { getLinkHitRects } from "@excalidraw/element";

import { Excalidraw } from "../index";

import { getDefaultAppState } from "../appState";
import { exportToSvg } from "../scene/export";

import { API } from "./helpers/api";
import { render } from "./test-utils";

import type { ExcalidrawTextElement } from "@excalidraw/element/types";

// ---------------------------------------------------------------------------
// 6.1  hit-rect registration (canvas rendering path)
// ---------------------------------------------------------------------------

describe("getLinkHitRects", () => {
  it("returns empty array for element that has not been rendered", () => {
    expect(getLinkHitRects("nonexistent-id")).toEqual([]);
  });

  it("parseTextTokens produces link tokens for [label](url)", () => {
    const tokens = parseTextTokens("[docs](https://example.com)");
    expect(tokens).toEqual([
      { type: "link", text: "docs", url: "https://example.com" },
    ]);
  });

  it("parseTextTokens passes through text without markdown links unchanged", () => {
    const tokens = parseTextTokens("plain text only");
    expect(tokens).toEqual([{ type: "plain", text: "plain text only" }]);
  });
});

// ---------------------------------------------------------------------------
// 6.2  SVG export — inline links produce <a href> elements
// ---------------------------------------------------------------------------

describe("SVG export — inline hyperlinks", () => {
  beforeEach(async () => {
    await render(<Excalidraw />);
  });

  const makeTextElement = (text: string) =>
    ({
      ...API.createElement({ type: "text", id: "T1", text }),
      width: 200,
      height: 30,
    }) as ExcalidrawTextElement;

  it("emits <a href> for text element with inline markdown link", async () => {
    const element = makeTextElement("[docs](https://example.com)");
    const svg = await exportToSvg(
      [element],
      { ...getDefaultAppState(), exportBackground: false },
      {},
    );
    const svgText = svg.outerHTML;
    expect(svgText).toContain('href="https://example.com"');
    expect(svgText).toContain("target=\"_blank\"");
    expect(svgText).toContain("rel=\"noopener noreferrer\"");
  });

  it("does not emit <a> for plain text with no inline links", async () => {
    const element = makeTextElement("just plain text");
    const svg = await exportToSvg(
      [element],
      { ...getDefaultAppState(), exportBackground: false },
      {},
    );
    const svgText = svg.outerHTML;
    expect(svgText).not.toContain("<a ");
    expect(svgText).toContain("just plain text");
  });

  it("does not emit <a> for unsafe URL scheme", async () => {
    const element = makeTextElement("[click](javascript:alert(1))");
    const svg = await exportToSvg(
      [element],
      { ...getDefaultAppState(), exportBackground: false },
      {},
    );
    const svgText = svg.outerHTML;
    // The raw text is rendered as plain text (may contain "javascript:" as string),
    // but no <a> anchor with that href should be emitted
    expect(svgText).not.toContain('<a ');
    expect(svgText).not.toContain('href="javascript:');
  });
});

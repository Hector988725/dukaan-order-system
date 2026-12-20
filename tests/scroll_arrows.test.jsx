import React from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import ScrollArrows from "../src/components/ScrollArrows";

afterEach(() => { vi.unstubAllGlobals(); });

describe("ScrollArrows", () => {
  it("renders its children inside a horizontally scrollable strip", () => {
    vi.stubGlobal("window", { matchMedia: () => ({ matches: true, addEventListener() {}, removeEventListener() {} }), addEventListener() {}, removeEventListener() {} });
    const html = renderToStaticMarkup(<ScrollArrows style={{ gap: "2px" }}><button>One</button><button>Two</button></ScrollArrows>);
    expect(html).toContain("One");
    expect(html).toContain("Two");
    expect(html).toContain("overflow-x:auto");
    expect(html).toContain("gap:2px");
  });
});

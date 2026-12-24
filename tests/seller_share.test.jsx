import { describe, it, expect } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
globalThis.window = { location: { origin: "https://x.pages.dev" } };
const { default: MarketplaceShare } = await import("../src/components/MarketplaceShare");

describe("seller share tab", () => {
  it("shows only the customer link/QR with the store link", () => {
    const html = renderToStaticMarkup(<MarketplaceShare store={{ slug: "saubhagya", name: "Saubhagya" }} only="customer" sellerName="Ram Kirana" />);
    expect(html).toContain("https://x.pages.dev/saubhagya");
    expect(html).toContain("Customer link");
    expect(html).not.toContain("Seller link");
    expect(html).toContain("Download QR");
  });
});

describe("seller share tab never uses a seller-specific link", () => {
  it("shares the Saubhagya link and name, not the seller's", () => {
    const html = renderToStaticMarkup(<MarketplaceShare store={{ slug: "saubhagya", name: "Saubhagya" }} only="customer" sellerName="Ram Kirana" />);
    expect(html).not.toContain("?seller=");
    expect(html).toContain("https://x.pages.dev/saubhagya");
  });
});

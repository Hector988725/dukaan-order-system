import { describe, it, expect } from "vitest";
import { buildSellerManifest, injectSellerPage, sellerAppName } from "../functions/_seller.js";
import { readFileSync } from "node:fs";

const html = readFileSync("index.html", "utf8");
const store = { name: "Saubhagya", logo_url: "https://x.supabase.co/storage/v1/object/public/product-images/s/logo.png" };

describe("seller app per store (PWA)", () => {
  it("manifest uses store name + logo and its own id/scope", () => {
    const m = buildSellerManifest(store, "saubhagya");
    expect(m.name).toBe("Saubhagya Seller");
    expect(m.short_name).toBe("Saubhagya Seller");
    expect(m.id).toBe("/seller/saubhagya");
    expect(m.start_url).toBe("/seller/saubhagya");
    expect(m.scope).toBe("/seller/saubhagya");
    expect(m.icons[0].src).toMatch(/^\/shop-icon\/saubhagya\?app=seller&v=\w+$/);
  });
  it("falls back to seller icons without logo, and shortens long names", () => {
    const m = buildSellerManifest({ name: "Bahut Lamba Naam Store" }, "lamba");
    expect(m.icons[0].src).toBe("/icon-seller-192.png");
    expect(m.short_name.length).toBeLessThanOrEqual(12);
  });
  it("html gets manifest, title, icon of the store", () => {
    const out = injectSellerPage(html, store, "saubhagya");
    expect(out).toContain('href="/seller-manifest/saubhagya"');
    expect(out).not.toContain('href="/manifest.json"');
    expect(out).toContain("<title>Saubhagya Seller</title>");
    expect(out).toMatch(/rel="apple-touch-icon" href="\/shop-icon\/saubhagya\?app=seller&v=\w+"/);
    expect(out).toContain('content="Saubhagya Seller"');
  });
  it("name helper", () => { expect(sellerAppName(store)).toBe("Saubhagya Seller"); });
});

import { iconSrc } from "../functions/_manifest.js";
describe("icon cache-bust", () => {
  it("changes when the logo changes, stable otherwise", () => {
    const a = iconSrc("s", "https://x/a.png"), b = iconSrc("s", "https://x/b.png");
    expect(a).not.toBe(b);
    expect(a).toBe(iconSrc("s", "https://x/a.png"));
  });
});

describe("seller logo", () => {
  it("seller icon url is marked app=seller", () => {
    expect(iconSrc("s", "https://x/a.png", "seller")).toMatch(/^\/shop-icon\/s\?app=seller&v=\w+$/);
    const m = buildSellerManifest({ name: "Saubhagya", logo_url: "https://x/g.png" }, "saubhagya");
    expect(m.icons[0].src).toContain("app=seller");
  });
});

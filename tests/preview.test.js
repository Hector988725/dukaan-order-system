import { describe, it, expect } from "vitest";
import { buildPreview, injectPreview } from "../functions/_preview.js";

describe("link preview", () => {
  const store = { name: 'Rich "Mart"', logo_url: "https://x.supabase.co/l.png", tagline: "Sasta", city: "Anuppur" };
  it("uses shop logo and name, escaped", () => {
    const p = buildPreview({ store, pageUrl: "https://a/b", origin: "https://a" });
    expect(p.tags).toContain('og:image" content="https://x.supabase.co/l.png"');
    expect(p.tags).toContain("Rich &quot;Mart&quot;");
  });
  it("falls back to app icon when no/insecure logo", () => {
    const p = buildPreview({ store: { name: "A", logo_url: "http://bad" }, pageUrl: "u", origin: "https://a" });
    expect(p.image).toBe("https://a/icon-512.png");
  });
  it("product image wins", () => {
    const p = buildPreview({ store, product: { name: "Atta", image_url: "https://i/p.jpg" }, pageUrl: "u", origin: "o" });
    expect(p.image).toBe("https://i/p.jpg"); expect(p.title).toContain("Atta");
  });
  it("injects into html", () => {
    const out = injectPreview("<head><title>Dukaan Order System</title></head>", buildPreview({ store, pageUrl: "u", origin: "o" }));
    expect(out).toContain("<title>Rich &quot;Mart&quot;</title>"); expect(out).toContain("og:title");
  });
});

import { buildManifest } from "../functions/_manifest.js";
describe("shop manifest + inject", () => {
  it("manifest uses shop name, logo, own start_url", () => {
    const m = buildManifest({ name: "Rich Mart Anuppur", logo_url: "https://x/l.png" }, "rich-mart");
    expect(m.start_url).toBe("/rich-mart?source=app"); expect(m.short_name).toBe("Rich Mart An");
    expect(m.icons[0].src).toMatch(/^\/shop-icon\/rich-mart\?v=\w+$/);
  });
  it("owner app scope is only /<slug>/owner so the customer link opens in the browser", () => {
    const o = buildManifest({ name: "A" }, "a", true);
    expect(o.scope).toBe("/a/owner"); expect(o.start_url.startsWith(o.scope)).toBe(true);
    expect(buildManifest({ name: "A" }, "a").scope).toBe("/a");
  });
  it("falls back to app icons without logo", () => {
    expect(buildManifest({ name: "A" }, "a").icons[0].src).toBe("/icon-192.png");
  });
  it("swaps manifest link in html", () => {
    const html = '<head><link rel="manifest" href="/manifest.json" /><meta name="apple-mobile-web-app-title" content="Dukaan" /><link rel="apple-touch-icon" href="/apple-touch-icon.png" /><title>x</title></head>';
    const out = injectPreview(html, buildPreview({ store: { name: "Rich" }, pageUrl: "u", origin: "o" }), { slug: "rich", name: "Rich", icon: "https://i/l.png" });
    expect(out).toContain('href="/shop-manifest/rich"'); expect(out).toContain('content="Rich"'); expect(out).toContain("https://i/l.png");
    expect(out).not.toContain("/manifest.json");
  });
});

describe("owner app manifest", () => {
  it("owner manifest starts at /<slug>/owner with own id", () => {
    const m = buildManifest({ name: "Rich Mart", logo_url: "https://x/l.png" }, "rich-mart", true);
    expect(m.id).toBe("/rich-mart/owner"); expect(m.start_url).toBe("/rich-mart/owner");
  });
  it("owner html points to role=owner manifest", () => {
    const out = injectPreview('<head><link rel="manifest" href="/manifest.json" /></head>', buildPreview({ store: { name: "R" }, pageUrl: "u", origin: "o" }), { slug: "r", owner: true, name: "R" });
    expect(out).toContain("/shop-manifest/r?role=owner");
  });
});

describe("splash shop data", () => {
  it("injects safe window.__SHOP__", () => {
    const out = injectPreview("<head></head>", buildPreview({ store: { name: "A" }, pageUrl: "u", origin: "o" }), { slug: "a", name: "</script><b>X", icon: "https://i/l.png" });
    expect(out).toContain("window.__SHOP__=");
    expect(out).not.toContain("</script><b>");
    expect(out).toContain("\\u003c/script>");
  });
});

describe("favicon swap", () => {
  it("replaces favicon and apple icon with shop icon", () => {
    const html = '<head><link rel="icon" href="/icon-192.png" type="image/png" /><link rel="apple-touch-icon" href="/apple-touch-icon.png" /></head>';
    const out = injectPreview(html, buildPreview({ store: { name: "R" }, pageUrl: "u", origin: "o" }), { slug: "r", name: "R", appleIcon: "/shop-icon/r" });
    expect(out).not.toContain("/icon-192.png"); expect(out.match(/\/shop-icon\/r/g).length).toBe(2);
  });
});

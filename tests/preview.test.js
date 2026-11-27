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

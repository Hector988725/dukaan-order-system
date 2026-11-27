import { describe, it, expect } from "vitest";
import { shopLink, productLink, readProductParam, findLinkedProduct, qrImageUrl, productShareText } from "../src/lib/shareLinks";

describe("shareLinks", () => {
  it("builds links", () => {
    expect(shopLink("https://x.pages.dev/", "rich-mart")).toBe("https://x.pages.dev/rich-mart");
    expect(productLink("https://x.pages.dev", "rich-mart", "abc-123")).toBe("https://x.pages.dev/rich-mart?product=abc-123");
  });
  it("reads product param safely", () => {
    expect(readProductParam("?product=abc-123")).toBe("abc-123");
    expect(readProductParam("?table=4")).toBe("");
    expect(readProductParam("?product=<script>")).toBe("script");
  });
  it("finds only available products with variants", () => {
    const ps = [{ id: 1, variants: [{}] }, { id: 2, is_available: false, variants: [{}] }, { id: 3, variants: [] }];
    expect(findLinkedProduct(ps, "1").id).toBe(1);
    expect(findLinkedProduct(ps, "2")).toBe(null);
    expect(findLinkedProduct(ps, "3")).toBe(null);
    expect(findLinkedProduct(ps, "9")).toBe(null);
    expect(findLinkedProduct(ps, "")).toBe(null);
  });
  it("qr url encodes data", () => {
    expect(qrImageUrl("https://a.b/c?d=1", 300)).toContain("data=https%3A%2F%2Fa.b%2Fc%3Fd%3D1");
  });
  it("share text has name and url", () => {
    const t = productShareText("Rich Mart", { name: "Atta", emoji: "🌾" }, "https://u");
    expect(t).toContain("Atta"); expect(t).toContain("https://u"); expect(t).toContain("Rich Mart");
  });
});

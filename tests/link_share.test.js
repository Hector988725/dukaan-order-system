import { describe, it, expect, vi, afterEach } from "vitest";
import { qrUrl, posterHtml, customerShareText, shareLinkWithQr } from "../src/lib/linkShare";

afterEach(() => { vi.unstubAllGlobals(); });

describe("link share helpers", () => {
  it("qr url encodes the link", () => {
    expect(qrUrl("https://x.com/seller/saubhagya", 300)).toBe("https://api.qrserver.com/v1/create-qr-code/?size=300x300&margin=10&data=https%3A%2F%2Fx.com%2Fseller%2Fsaubhagya");
  });
  it("poster escapes store name", () => {
    const h = posterHtml({ storeName: '<b>"Hack"</b>', heading: "Scan to order", line: "x", url: "https://a/b", img: "https://i/q.png" });
    expect(h).not.toContain('<b>"Hack"');
    expect(h).toContain("&lt;b&gt;");
    expect(h).toContain("Scan to order");
  });
  it("customer text has the link", () => {
    expect(customerShareText("Saubhagya", "https://a/saubhagya")).toContain("https://a/saubhagya");
  });
});

describe("shareLinkWithQr", () => {
  const stubFetch = () => vi.stubGlobal("fetch", vi.fn(async () => ({ blob: async () => new Blob(["x"], { type: "image/png" }) })));
  it("shares QR image file when the phone supports it", async () => {
    stubFetch();
    const nav = { canShare: () => true, share: vi.fn(async () => {}) };
    const r = await shareLinkWithQr({ title: "t", text: "hello", url: "https://a/b", nav, open: vi.fn() });
    expect(r).toBe("file");
    expect(nav.share.mock.calls[0][0].files[0].name).toBe("qr.png");
  });
  it("falls back to link share, then WhatsApp", async () => {
    stubFetch();
    const nav1 = { canShare: () => false, share: vi.fn(async () => {}) };
    expect(await shareLinkWithQr({ title: "t", text: "hello", url: "https://a/b", nav: nav1, open: vi.fn() })).toBe("link");
    const open = vi.fn();
    expect(await shareLinkWithQr({ title: "t", text: "hello there", url: "https://a/b", nav: {}, open })).toBe("whatsapp");
    expect(open.mock.calls[0][0]).toContain("wa.me/?text=hello%20there");
  });
  it("user cancelling the share sheet is not an error", async () => {
    stubFetch();
    const nav = { canShare: () => true, share: vi.fn(async () => { const e = new Error("x"); e.name = "AbortError"; throw e; }) };
    const open = vi.fn();
    expect(await shareLinkWithQr({ title: "t", text: "t", url: "u", nav, open })).toBe("cancelled");
    expect(open).not.toHaveBeenCalled();
  });
});

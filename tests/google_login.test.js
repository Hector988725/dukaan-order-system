import { describe, it, expect, afterEach, vi } from "vitest";
import { isEmbeddedBrowser } from "../src/lib/api.js";

function ua(s) { vi.stubGlobal("navigator", { userAgent: s }); }
afterEach(() => { vi.unstubAllGlobals(); });

describe("isEmbeddedBrowser (Google login in-app browser check)", () => {
  it("normal Chrome is fine", () => {
    ua("Mozilla/5.0 (Linux; Android 13; SM-A137F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36");
    expect(isEmbeddedBrowser()).toBe(false);
  });
  it("Facebook / Instagram / WebView are detected", () => {
    ua("Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36 [FBAN/FB4A;FBAV/400.0]");
    expect(isEmbeddedBrowser()).toBe(true);
    ua("Mozilla/5.0 (Linux; Android 13; SM-A137F; wv) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36");
    expect(isEmbeddedBrowser()).toBe(true);
  });
});

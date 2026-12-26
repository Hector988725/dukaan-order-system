import { describe, it, expect } from "vitest";
import { adHref, indiaNumber } from "../src/lib/adsUtil";

describe("adsUtil", () => {
  it("builds safe links", () => {
    expect(adHref({ link_type: "link", link_value: "https://verilo.officialhector365.workers.dev" })).toBe("https://verilo.officialhector365.workers.dev");
    expect(adHref({ link_type: "link", link_value: "javascript:alert(1)" })).toBe("");
    expect(adHref({ link_type: "whatsapp", link_value: "98765 43210" })).toBe("https://wa.me/919876543210");
    expect(adHref({ link_type: "call", link_value: "09876543210" })).toBe("tel:+919876543210");
    expect(adHref({ link_type: "none" })).toBe("");
    expect(indiaNumber("123")).toBe("");
  });
});

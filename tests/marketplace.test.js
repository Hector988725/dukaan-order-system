import { describe, it, expect } from "vitest";
import { sellerSignupLink, sellerSlugFromPath, validateSellerForm, sellerInviteText, sellerStatusText } from "../src/lib/marketplace";

describe("marketplace helpers", () => {
  it("builds signup link", () => {
    expect(sellerSignupLink("https://x.pages.dev/", "saubhagya")).toBe("https://x.pages.dev/seller/saubhagya");
  });
  it("reads slug from path", () => {
    expect(sellerSlugFromPath("/seller")).toBe("");
    expect(sellerSlugFromPath("/seller/")).toBe("");
    expect(sellerSlugFromPath("/seller/Saubhagya")).toBe("saubhagya");
    expect(sellerSlugFromPath("/other/x")).toBe("");
  });
  it("validates form", () => {
    expect(validateSellerForm({ shopName: "A Store", ownerName: "Ram", phone: "9876543210" })).toBe("");
    expect(validateSellerForm({ shopName: "", ownerName: "Ram", phone: "9876543210" })).toMatch(/shop name/);
    expect(validateSellerForm({ shopName: "AB", ownerName: "R", phone: "9876543210" })).toMatch(/name/);
    expect(validateSellerForm({ shopName: "AB", ownerName: "Ram", phone: "98765" })).toMatch(/10-digit/);
  });
  it("invite text has link and store", () => {
    const t = sellerInviteText("Saubhagya", "https://a/seller/s");
    expect(t).toContain("Saubhagya"); expect(t).toContain("https://a/seller/s");
  });
  it("status text", () => { expect(sellerStatusText("suspended")).toBe("Paused"); });
});

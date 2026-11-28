import { describe, it, expect } from "vitest";
const re = /^\/?[^/]+\/owner\/?$/;
describe("owner path", () => {
  it("matches real pathname with leading slash", () => {
    expect(re.test("/demo-shop/owner")).toBe(true);
    expect(re.test("/demo-shop/owner/")).toBe(true);
    expect(re.test("/demo-shop")).toBe(false);
    expect(re.test("/")).toBe(false);
  });
});

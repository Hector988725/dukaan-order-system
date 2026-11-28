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

import { roleFromPath } from "../src/lib/installApp";
describe("roleFromPath", () => {
  const at = (p) => { globalThis.window = { location: { pathname: p }, addEventListener() {} }; return roleFromPath(); };
  it("separates shop owner app from generic owner app", () => {
    expect(at("/demo-shop/owner")).toBe("shop-owner");
    expect(at("/")).toBe("owner");
    expect(at("/demo-shop")).toBe("customer");
    expect(at("/staff")).toBe("staff");
    delete globalThis.window;
  });
});

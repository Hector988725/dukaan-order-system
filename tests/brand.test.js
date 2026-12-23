import { describe, it, expect } from "vitest";
import { brand, setBrand, isHexColor, darken, lighten } from "../src/lib/brand";
import { getStoreTheme } from "../src/lib/theme";
describe("store brand colour", () => {
  it("uses the store colour, falls back to DOS green", () => {
    setBrand({ brand_color: "#7A1F2B" });
    expect(brand.primary).toBe("#7A1F2B");
    expect(brand.dark).toBe(darken("#7A1F2B"));
    expect(lighten("#7A1F2B")).toMatch(/^#f/);
    setBrand({});
    expect(brand.primary).toBe("#1B4332");
    setBrand({ brand_color: "red; background:url(x)" });
    expect(brand.primary).toBe("#1B4332");
  });
  it("getStoreTheme overrides primary only when valid", () => {
    expect(getStoreTheme({ business_type: "kirana", brand_color: "#7A1F2B" }).primary).toBe("#7A1F2B");
    expect(getStoreTheme({ business_type: "kirana" }).primary).toBe("#1B4332");
    expect(isHexColor("#12345")).toBe(false);
  });
});

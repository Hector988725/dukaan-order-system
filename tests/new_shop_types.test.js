import { describe, it, expect } from "vitest";
import { BUSINESS_THEMES, BUSINESS_TYPE_LIST, getTheme, getUnitPresets, getShoppingMode, isBookingCategory } from "../src/lib/theme";
import { DEPARTMENTS, DEPARTMENT_NAMES } from "../src/lib/marketplace";

describe("new shop types: vegetables + petfood", () => {
  it("appear in the signup list, before 'general'", () => {
    const ids = BUSINESS_TYPE_LIST.map((b) => b.id);
    expect(ids).toContain("vegetables");
    expect(ids).toContain("petfood");
    expect(ids[ids.length - 1]).toBe("general");
  });
  it("have their own theme, units and normal shop flow", () => {
    expect(getTheme("vegetables").label).toMatch(/Vegetables/);
    expect(getTheme("petfood").label).toMatch(/Pet/);
    expect(getTheme("vegetables")).not.toBe(BUSINESS_THEMES.general);
    expect(getUnitPresets("vegetables")).toEqual(expect.arrayContaining(["kg", "gram", "dozen", "bunch"]));
    expect(getUnitPresets("petfood")).toEqual(expect.arrayContaining(["kg", "packet", "pouch"]));
    expect(getShoppingMode("vegetables")).toBe("quick");
    expect(isBookingCategory("petfood")).toBe(false);
  });
  it("every department has a matching theme", () => {
    for (const d of DEPARTMENTS) expect(BUSINESS_THEMES[d.bt], d.name).toBeTruthy();
    expect(DEPARTMENT_NAMES).toEqual(expect.arrayContaining(["Vegetables & Fruits", "Pet Food"]));
  });
});

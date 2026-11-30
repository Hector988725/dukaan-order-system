import { describe, it, expect } from "vitest";
import { orderSavings, thankYouText } from "../src/lib/shareLinks.js";
describe("thank you message", () => {
  it("computes savings from mrp", () => {
    expect(orderSavings([{ qty: 1, price: 80, mrp: 100 }])).toEqual({ saved: 20, percent: 20 });
    expect(orderSavings([{ qty: 2, price: 80, mrp: 100 }, { qty: 1, price: 50 }])).toEqual({ saved: 40, percent: 20 });
  });
  it("no savings when no mrp", () => { expect(orderSavings([{ qty: 1, price: 80 }])).toBeNull(); });
  it("message has name, savings, link", () => {
    const t = thankYouText({ storeName: "Demo", order: { order_number: "OD-1", total: 80, items: [{ qty: 1, unit: "kg", name: "Tea", price: 80, mrp: 100 }] }, shopUrl: "https://x.dev/demo" });
    expect(t).toContain("Thank you for shopping with Demo");
    expect(t).toContain("saved ₹20 (20%");
    expect(t).toContain("https://x.dev/demo");
  });
});

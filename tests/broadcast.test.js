import { describe, it, expect } from "vitest";
import { buildCustomers, composeBroadcast, greeting, priceLines } from "../src/lib/broadcast.js";
const products = [{ name: "Tea", variants: [{ label: "Standard", price: 80, mrp: 100, stock: 5 }, { label: "Big", price: 50, stock: 0 }] }, { name: "Salt", variants: [{ label: "1kg", price: 20, stock: 9 }] }];
describe("broadcast", () => {
  it("groups customers by phone", () => {
    const c = buildCustomers([
      { customer_name: "Ravi", customer_phone: "+91 98765 43210", total: 100, status: "Delivered", created_at: "2026-12-02" },
      { customer_name: "ravi old", customer_phone: "9876543210", total: 50, status: "Cancelled", created_at: "2026-11-01" },
      { customer_name: "X", customer_phone: "123", total: 1, status: "New" },
    ]);
    expect(c).toHaveLength(1);
    expect(c[0]).toMatchObject({ phone: "9876543210", name: "Ravi", orders: 1, spent: 100 });
  });
  it("greets by first name", () => { expect(greeting("rahul kumar")).toBe("Hello Rahul,"); expect(greeting("")).toBe("Hello,"); });
  it("price list has mrp, price, saving; skips out of stock", () => {
    const { lines } = priceLines(products);
    expect(lines[0]).toContain("MRP ₹100");
    expect(lines[0]).toContain("you save ₹20 (20%)");
    expect(lines.join("\n")).not.toContain("Big");
  });
  it("auto = prices when no offers, offers when combo", () => {
    const m1 = composeBroadcast({ storeName: "Demo", customerName: "Ravi", shopUrl: "https://x/demo", products, combos: [] });
    expect(m1).toContain("Hello Ravi,"); expect(m1).toContain("rates"); expect(m1).toContain("https://x/demo");
    const combos = [{ name: "Combo1", combo_price: 90, combo_items: [{ qty: 1, variants: { price: 80, products: { name: "Tea" } } }, { qty: 1, variants: { price: 20, products: { name: "Salt" } } }] }];
    const m2 = composeBroadcast({ storeName: "Demo", customerName: "Ravi", products, combos });
    expect(m2).toContain("special offers"); expect(m2).toContain("you save ₹10");
  });
});
import { offerEntries } from "../src/lib/broadcast.js";
describe("offerEntries", () => {
  it("lists live deal and combo with savings", () => {
    const e = offerEntries(
      [{ id: "p1", name: "Tea", variants: [{ id: "v1", label: "Standard", price: 100, mrp: 120, offer_enabled: true, offer_price: 80 }] }],
      [{ id: "c1", name: "Combo", combo_price: 90, combo_items: [{ qty: 1, variants: { price: 100, products: { name: "Tea" } } }] }]);
    expect(e).toHaveLength(2);
    expect(e[0]).toMatchObject({ kind: "deal", price: 80, mrp: 120, save: 40 });
    expect(e[1]).toMatchObject({ kind: "combo", save: 10 });
  });
  it("no offers -> empty", () => { expect(offerEntries([{ id: "p", name: "A", variants: [{ id: "v", price: 5 }] }], [])).toEqual([]); });
});

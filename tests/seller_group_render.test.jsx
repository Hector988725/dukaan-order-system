import { describe, it, expect } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
const mem = {};
globalThis.localStorage = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => { delete mem[k]; } };
globalThis.window = { location: { pathname: "/saubhagya", search: "", origin: "https://x", href: "https://x/saubhagya", hash: "" }, addEventListener() {}, removeEventListener() {}, localStorage: globalThis.localStorage, matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) };
globalThis.document = globalThis.document || { addEventListener() {}, removeEventListener() {}, getElementById: () => null, visibilityState: "visible" };
const { default: CustomerView } = await import("../src/components/CustomerView");

const store = { id: "s1", name: "Saubhagya", slug: "saubhagya", business_type: "kirana", is_open: true, whatsapp_number: "9999999999" };
const prod = (id, name, seller, sname, price) => ({
  id, name, brand: "Colgate", category: "Kirana", seller_id: seller, seller_name: sname, is_available: true, emoji: "🪥",
  variants: [{ id: id + "v", label: "Standard", unit: "piece", price, mrp: 100, stock: 5 }],
});

describe("CustomerView marketplace grid", () => {
  it("shows one grouped card with seller count, and Sold by on single products", () => {
    const products = [prod("a", "Colgate Strong", "1", "Rich Mart", 80), prod("b", "Colgate Strong", "2", "Ram Store", 78), prod("c", "Tata Salt", "1", "Rich Mart", 20)];
    const html = renderToStaticMarkup(<CustomerView store={store} products={products} onOrderPlaced={() => {}} />);
    expect(html).toContain("2 sellers");
    expect(html).toContain("Choose seller");
    expect((html.match(/Colgate Strong/g) || []).length).toBe(1);   // ek hi card
    expect(html).toContain("Sold by");
    expect(html).toContain("Rich Mart");
  });
  it("normal store: no grouping, no Sold by", () => {
    const products = [prod("a", "Colgate Strong", null, null, 80), prod("b", "Colgate Strong", null, null, 78)];
    const html = renderToStaticMarkup(<CustomerView store={store} products={products} onOrderPlaced={() => {}} />);
    expect(html).not.toContain("sellers");
    expect(html).not.toContain("Sold by");
  });
  it("marketplace with 2+ departments: All shows department tiles, not mixed products", () => {
    const products = [prod("a", "Colgate Strong", "1", "Rich Mart", 80), { ...prod("t", "Cotton T-Shirt", "2", "Ram Store", 300), category: "Clothing" }];
    const html = renderToStaticMarkup(<CustomerView store={store} products={products} onOrderPlaced={() => {}} />);
    expect(html).toContain("Shop by department");
    expect(html).toContain("Clothing");
    expect(html).not.toContain("Cotton T-Shirt");
    expect(html).not.toContain("Colgate Strong");
  });
});

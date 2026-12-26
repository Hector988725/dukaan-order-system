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

import { emptyVariant, checkVariantRow, validateSellerProduct, variantsPayload, variantToForm, savingsText, productStatus } from "../src/lib/marketplace";

describe("seller product form", () => {
  const ok = { ...emptyVariant(), mrp: "100", price: "80", stock: "5" };
  it("accepts a valid single variant", () => {
    expect(validateSellerProduct({ name: "Colgate", category: "Toothpaste", variants: [ok] })).toBe("");
  });
  it("rejects price above MRP, missing stock, bad offer", () => {
    expect(checkVariantRow({ ...ok, price: "120" }, false)).toMatch(/more than MRP/);
    expect(checkVariantRow({ ...ok, stock: "" }, false)).toMatch(/stock/i);
    expect(checkVariantRow({ ...ok, offer_enabled: true, offer_price: "90" }, false)).toMatch(/Offer price/);
    expect(checkVariantRow({ ...ok, offer_enabled: true, offer_price: "70", offer_starts_at: "2026-12-20T10:00", offer_ends_at: "2026-12-19T10:00" }, false)).toMatch(/end time/);
  });
  it("needs size name when several sizes", () => {
    expect(validateSellerProduct({ name: "Colgate", category: "Paste", variants: [ok, { ...ok }] })).toMatch(/size/i);
  });
  it("payload uses defaults and null MRP", () => {
    const p = variantsPayload([{ ...emptyVariant(), price: "50", stock: "2" }])[0];
    expect(p).toMatchObject({ label: "Standard", unit: "piece", mrp: null, price: 50, stock: 2, offer_enabled: false, offer_price: null });
  });
  it("round-trips a db variant to form", () => {
    const f = variantToForm({ id: "x", label: "Standard", unit: "piece", price: 50, mrp: 60, stock: 3, offer_enabled: false });
    expect(f).toMatchObject({ id: "x", label: "", mrp: "60", price: "50", stock: "3" });
  });
  it("savings and status", () => {
    expect(savingsText(100, 80)).toBe("Save ₹20 (20%)");
    expect(savingsText(80, 80)).toBe("");
    expect(productStatus({ approval_status: "pending" }).key).toBe("pending");
    expect(productStatus({ approval_status: "approved", is_available: false }).key).toBe("hidden");
    expect(productStatus({ approval_status: "approved", is_available: true }).key).toBe("live");
  });
});

import { readFileSync } from "node:fs";
describe("seller forgot password wiring", () => {
  const src = readFileSync("src/components/SellerApp.jsx", "utf8");
  it("has forgot link and recovery screen", () => {
    expect(src).toContain("Forgot password?");
    expect(src).toContain("PASSWORD_RECOVERY");
    expect(src).toContain("resetPasswordForEmail(email.trim()");
  });
});

describe("seller record lookup does not depend on stores table", () => {
  const src = readFileSync("src/components/SellerApp.jsx", "utf8");
  it("matches by store_id too", () => { expect(src).toContain("r.store_id === store.id"); });
});

import { DEPARTMENTS, DEPARTMENT_NAMES, orderCategories } from "../src/lib/marketplace";
describe("departments", () => {
  it("has 13 departments (14 shop types minus salon) and none is Salon", () => {
    expect(DEPARTMENTS).toHaveLength(13);
    expect(DEPARTMENT_NAMES.join(" ").toLowerCase()).not.toContain("salon");
  });
  it("orders marketplace chips by department order, leaves other stores alone", () => {
    expect(orderCategories(["Atta", "Clothing", "Kirana"], true)).toEqual(["Kirana", "Clothing", "Atta"]);
    expect(orderCategories(["Atta", "Clothing"], false)).toEqual(["Atta", "Clothing"]);
  });
  it("SQL department list matches JS list", () => {
    // Part D ne pehle 11 diye, Part M ne Vegetables & Pet Food jode
    const sql = readFileSync("migrations/migration_marketplace_d.sql", "utf8") + readFileSync("migrations/migration_marketplace_m_new_shop_types.sql", "utf8");
    for (const n of DEPARTMENT_NAMES) expect(sql).toContain(`'${n}'`);
  });
});

import { groupSellerProducts, productGroupKey, sellerLabel, groupMinPrice } from "../src/lib/marketplace";
describe("customer seller grouping", () => {
  const mk = (id, name, seller, price, stock = 5, extra = {}) => ({ id, name, brand: "Colgate", category: "Kirana", seller_id: seller, seller_name: seller ? `S${seller}` : null, variants: [{ id: id + "v", price, stock }], ...extra });
  it("groups same name+brand+category from different sellers, keeps order", () => {
    const list = [mk("a", "Colgate Strong", 1, 80), mk("z", "Tata Salt", 2, 20, 5, { brand: "Tata" }), mk("b", "colgate  strong!", 2, 78), mk("c", "Colgate Strong", null, 85)];
    const out = groupSellerProducts(list, true);
    expect(out).toHaveLength(2);
    expect(out[0].type).toBe("group");
    expect(out[0].products.map((p) => p.id)).toEqual(["a", "b", "c"]);
    expect(out[1].type).toBe("single");
  });
  it("does nothing for normal stores", () => {
    const list = [mk("a", "X", null, 1), mk("b", "X", null, 1)];
    expect(groupSellerProducts(list, false).every((e) => e.type === "single")).toBe(true);
  });
  it("different category is not grouped", () => {
    expect(productGroupKey({ name: "A", brand: "B", category: "Kirana" })).not.toBe(productGroupKey({ name: "A", brand: "B", category: "Medical" }));
  });
  it("label and min price (ignores out of stock)", () => {
    expect(sellerLabel({ seller_name: "Rich Mart" }, "Saubhagya")).toBe("Rich Mart");
    expect(sellerLabel({}, "Saubhagya")).toBe("Saubhagya");
    expect(groupMinPrice([mk("a", "n", 1, 80, 0), mk("b", "n", 2, 90, 3)])).toBe(90);
    expect(groupMinPrice([mk("a", "n", 1, 80, 0)])).toBe(null);
  });
});

import { money, orderBucket, canPayAmount, sellerStatusLabel } from "../src/lib/marketplace";
describe("seller orders / ledger helpers", () => {
  it("money", () => { expect(money(240)).toBe("₹240"); expect(money(80.5)).toBe("₹80.50"); expect(money(null)).toBe("₹0"); });
  it("buckets", () => {
    expect(orderBucket("Delivered")).toBe("delivered"); expect(orderBucket("Cancelled")).toBe("cancelled");
    for (const s of ["New", "Accepted", "Preparing", "Ready", "Out for Delivery"]) expect(orderBucket(s)).toBe("active");
    expect(sellerStatusLabel("Preparing")).toBe("Packing");
  });
  it("payout checks", () => {
    expect(canPayAmount("", 100)).toMatch(/more than 0/);
    expect(canPayAmount("150", 100)).toMatch(/more than the balance/);
    expect(canPayAmount("100", 100)).toBe("");
  });
});

import { sellerEmailFromPhone, isSellerMobileEmail } from "../src/lib/api";
describe("seller mobile login", () => {
  it("phone -> hidden email and back", () => {
    expect(sellerEmailFromPhone("98765 43210")).toBe("m9876543210@seller.dukaan.local");
    expect(isSellerMobileEmail("m9876543210@seller.dukaan.local")).toBe(true);
    expect(isSellerMobileEmail("a@b.com")).toBe(false);
    expect(isSellerMobileEmail("s9876543210@staff.dukaan.local")).toBe(false);
  });
});

import { comboRegularTotal, validateSellerCombo } from "../src/lib/marketplace";
describe("seller combo validation", () => {
  const V = { a: { price: 200 }, b: { price: 100 }, c: { price: 30 } };
  const ok = { name: "Ration pack", price: "250", rows: [{ variant_id: "a", qty: "1" }, { variant_id: "b", qty: "1" }] };
  it("total", () => { expect(comboRegularTotal(ok.rows, V)).toBe(300); });
  it("valid combo passes", () => { expect(validateSellerCombo(ok, V)).toBe(""); });
  it("rejects bad input", () => {
    expect(validateSellerCombo({ ...ok, name: " " }, V)).toMatch(/name/);
    expect(validateSellerCombo({ ...ok, rows: [ok.rows[0]] }, V)).toMatch(/at least 2/);
    expect(validateSellerCombo({ ...ok, rows: [ok.rows[0], { variant_id: "", qty: "1" }] }, V)).toMatch(/Choose a product/);
    expect(validateSellerCombo({ ...ok, rows: [ok.rows[0], { variant_id: "a", qty: "1" }] }, V)).toMatch(/twice/);
    expect(validateSellerCombo({ ...ok, rows: [ok.rows[0], { variant_id: "b", qty: "0" }] }, V)).toMatch(/Quantity/);
    expect(validateSellerCombo({ ...ok, price: "" }, V)).toMatch(/price/);
    expect(validateSellerCombo({ ...ok, price: "300" }, V)).toMatch(/less than/);
  });
});

import { SUB_CATEGORIES, DEPARTMENT_NAMES as DN, subCategoriesFor } from "../src/lib/marketplace";
describe("sub-categories", () => {
  it("every department has a list, no duplicates, no unknown department", () => {
    for (const d of DN) { expect(subCategoriesFor(d).length).toBeGreaterThan(2); expect(new Set(subCategoriesFor(d)).size).toBe(subCategoriesFor(d).length); }
    for (const k of Object.keys(SUB_CATEGORIES)) expect(DN).toContain(k);
    expect(subCategoriesFor("Nope")).toEqual([]);
  });
});

import { groupLinkError, cleanGroupLink } from "../src/lib/marketplace";
describe("whatsapp group link", () => {
  it("accepts only chat.whatsapp.com invite links", () => {
    expect(groupLinkError("")).toBe("");
    expect(groupLinkError("https://chat.whatsapp.com/AbCdEf1234567890xyz")).toBe("");
    expect(groupLinkError("  https://chat.whatsapp.com/AbCdEf1234567890xyz?mode=r_c  ")).toBe("");
    expect(cleanGroupLink("https://chat.whatsapp.com/AbCdEf1234567890xyz/?x=1")).toBe("https://chat.whatsapp.com/AbCdEf1234567890xyz");
    for (const bad of ["http://chat.whatsapp.com/AbCdEf1234567890xyz", "https://evil.com/AbCdEf1234567890xyz", "https://chat.whatsapp.com/x", "javascript:alert(1)", "wa.me/919999999999"]) expect(groupLinkError(bad)).not.toBe("");
  });
});

import { upiError, statementText } from "../src/lib/marketplace";
describe("seller ops helpers", () => {
  it("validates UPI ids", () => {
    expect(upiError("")).toBe("");
    expect(upiError("ram@okbank")).toBe("");
    expect(upiError("ram.kumar-1@ybl")).toBe("");
    for (const bad of ["ram", "ram@", "@bank", "ram bank@ybl", "ram@@ybl"]) expect(upiError(bad)).not.toBe("");
  });
  it("builds the statement text", () => {
    const t = statementText({ shopName: "Ram Kirana", storeName: "Saubhagya", ledger: { sold_total: 1500, delivered_orders: 7, paid_total: 1000, balance: 500, pending_total: 120, payouts: [{ paid_at: "2026-12-20", amount: 1000, note: "UPI" }] } });
    expect(t).toContain("Ram Kirana");
    expect(t).toContain("Balance to receive: ₹500");
    expect(t).toContain("Orders not delivered yet: ₹120");
    expect(t).toContain("₹1,000 (UPI)");
  });
});

import { normalizeMarketProducts } from "../src/lib/marketplace";
describe("normalizeMarketProducts", () => {
  it("moves non-department categories under the store department", () => {
    const out = normalizeMarketProducts([
      { id: 1, category: "Tooth paste", seller_id: null },
      { id: 2, category: "Medical", seller_id: "s1" },
    ], "kirana");
    expect(out[0].category).toBe("Kirana");
    expect(out[0].sub_category).toBe("Tooth paste");
    expect(out[1].category).toBe("Medical");
  });
  it("leaves normal shops alone", () => {
    const p = [{ id: 1, category: "Tooth paste", seller_id: null }];
    expect(normalizeMarketProducts(p, "kirana")).toBe(p);
  });
});

import { describe, it, expect } from "vitest";
import { parseGrams, orderWeightGrams, weightDeliveryFee, isWeightDelivery, cleanSlabs } from "../src/lib/deliveryWeight";

describe("parseGrams", () => {
  it("reads common labels", () => {
    expect(parseGrams("500 g")).toBe(500);
    expect(parseGrams("500g")).toBe(500);
    expect(parseGrams("1 kg")).toBe(1000);
    expect(parseGrams("1.5 Kg")).toBe(1500);
    expect(parseGrams("2 x 250 ml")).toBe(500);
    expect(parseGrams("1 L")).toBe(1000);
    expect(parseGrams("750ml")).toBe(750);
    expect(parseGrams("5kg pack")).toBe(5000);
  });
  it("uses unit when label is just a number", () => {
    expect(parseGrams("2", "kg")).toBe(2000);
    expect(parseGrams("Standard", "500 g")).toBe(500);
  });
  it("returns null when no weight", () => {
    expect(parseGrams("Large")).toBeNull();
    expect(parseGrams("Standard", "piece")).toBeNull();
    expect(parseGrams("M")).toBeNull();
    expect(parseGrams("")).toBeNull();
  });
});
describe("order weight + fee", () => {
  const cfg = { delivery_weight_enabled: true, delivery_slabs: [{ upto_kg: 10, fee: 40 }, { upto_kg: 5, fee: 20 }], delivery_extra_per_kg: 6 };
  it("sums weights, default for unknown", () => {
    const lines = [{ label: "1 kg", unit: "kg", qty: 2 }, { label: "L", unit: "piece", qty: 1 }, { label: "250 g", qty: 4 }];
    expect(orderWeightGrams(lines, 500)).toBe(2000 + 500 + 1000);
    expect(orderWeightGrams(lines, 0)).toBe(3000);
  });
  it("slabs", () => {
    expect(cleanSlabs(cfg.delivery_slabs).map((s) => s.upto_kg)).toEqual([5, 10]);
    expect(weightDeliveryFee(cfg, 0)).toBe(20);
    expect(weightDeliveryFee(cfg, 5000)).toBe(20);
    expect(weightDeliveryFee(cfg, 5001)).toBe(40);
    expect(weightDeliveryFee(cfg, 10000)).toBe(40);
    expect(weightDeliveryFee(cfg, 10001)).toBe(46);   // +1 kg (aadha bhi poora)
    expect(weightDeliveryFee(cfg, 12500)).toBe(58);   // 2.5 kg extra -> 3 kg
    expect(weightDeliveryFee({ ...cfg, delivery_extra_per_kg: 0 }, 30000)).toBe(40);
  });
  it("enabled only with valid slabs", () => {
    expect(isWeightDelivery(cfg)).toBe(true);
    expect(isWeightDelivery({ ...cfg, delivery_weight_enabled: false })).toBe(false);
    expect(isWeightDelivery({ delivery_weight_enabled: true, delivery_slabs: [] })).toBe(false);
    expect(isWeightDelivery(null)).toBe(false);
  });
});

import { variantsPayload, variantToForm, emptyVariant } from "../src/lib/marketplace";
describe("per-item weight", () => {
  it("explicit weight wins over the name", () => {
    expect(orderWeightGrams([{ label: "1 kg", weight_grams: 1200, qty: 2 }], 500)).toBe(2400);
    expect(orderWeightGrams([{ label: "Large", weight_grams: 300, qty: 1 }], 500)).toBe(300);
    expect(orderWeightGrams([{ label: "Large", weight_grams: null, qty: 1 }], 500)).toBe(500);
  });
  it("seller form carries weight_grams", () => {
    const row = { ...emptyVariant(), label: "5 kg", price: "200", stock: "3", weight_grams: "5000" };
    expect(variantsPayload([row])[0].weight_grams).toBe(5000);
    expect(variantsPayload([{ ...row, weight_grams: "" }])[0].weight_grams).toBeNull();
    expect(variantToForm({ id: "1", label: "5 kg", price: 200, stock: 3, weight_grams: 5000 }).weight_grams).toBe("5000");
  });
});

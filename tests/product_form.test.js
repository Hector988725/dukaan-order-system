import { describe, it, expect } from "vitest";
import { buildQuickVariant } from "../src/lib/productForm.js";

const ok = { price: "50", mrp: "", unit: "piece", stock: "20", gstRate: "0", isBooking: false };
describe("buildQuickVariant", () => {
  it("makes a Standard variant", () => {
    const r = buildQuickVariant(ok);
    expect(r.variant).toEqual({ label: "Standard", unit: "piece", price: 50, mrp: null, stock: 20, gst_rate: 0 });
  });
  it("keeps MRP and GST when given", () => {
    const r = buildQuickVariant({ ...ok, mrp: "60", gstRate: "5" });
    expect(r.variant.mrp).toBe(60);
    expect(r.variant.gst_rate).toBe(5);
  });
  it("rejects missing or zero price", () => {
    for (const price of ["", "0", "abc", null]) expect(buildQuickVariant({ ...ok, price }).error).toBeTruthy();
  });
  it("rejects bad MRP", () => {
    expect(buildQuickVariant({ ...ok, mrp: "0" }).error).toBeTruthy();
  });
  it("requires a unit", () => {
    expect(buildQuickVariant({ ...ok, unit: "  " }).error).toBeTruthy();
  });
  it("requires stock for shops, but 0 is allowed", () => {
    expect(buildQuickVariant({ ...ok, stock: "" }).error).toBeTruthy();
    expect(buildQuickVariant({ ...ok, stock: "0" }).variant.stock).toBe(0);
    expect(buildQuickVariant({ ...ok, stock: "-1" }).error).toBeTruthy();
  });
  it("services (booking) never run out and need no stock", () => {
    expect(buildQuickVariant({ ...ok, stock: "", isBooking: true }).variant.stock).toBe(9999);
  });
});

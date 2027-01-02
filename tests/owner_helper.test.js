import { describe, it, expect } from "vitest";
import { buildDailyReport, reportText, khataText, winbackCandidates, planReminder, waLink } from "../src/lib/ownerHelper";

const now = new Date(2027, 0, 10, 15, 0, 0);
const at = (daysAgo, h = 10) => new Date(2027, 0, 10 - daysAgo, h, 0, 0).toISOString();

describe("buildDailyReport", () => {
  const orders = [
    { created_at: at(0), total: 100, status: "New", items: [{ name: "Atta", qty: 2 }] },
    { created_at: at(0, 11), total: 50, status: "Cancelled", items: [{ name: "Atta", qty: 9 }] },
    { created_at: at(1), total: 200, status: "Delivered", items: [{ name: "Atta", qty: 1 }, { name: "Dal", qty: 3 }] },
    { created_at: at(5), total: 300, status: "Delivered", items: [{ name: "Dal", qty: 1 }] },
    { created_at: at(9), total: 999, status: "Delivered", items: [{ name: "Old", qty: 5 }] },
  ];
  const products = [
    { name: "Atta", variants: [{ label: "5kg", stock: 3 }] },
    { name: "Dal", variants: [{ label: "Standard", stock: 0 }, { label: "1kg", stock: 50 }] },
    { name: "Hidden", is_available: false, variants: [{ label: "x", stock: 0 }] },
  ];
  const r = buildDailyReport(orders, products, now);
  it("counts days, skips cancelled and >7 days", () => {
    expect(r.today).toEqual({ orders: 1, revenue: 100 });
    expect(r.yesterday).toEqual({ orders: 1, revenue: 200 });
    expect(r.week).toEqual({ orders: 3, revenue: 600 });
  });
  it("top items and stock", () => {
    expect(r.top[0]).toEqual({ name: "Dal", qty: 4 });
    expect(r.lowStock).toEqual([{ name: "Atta (5kg)", stock: 3 }]);
    expect(r.outOfStock).toEqual([{ name: "Dal", stock: 0 }]);
    expect(reportText("Shop", r)).toContain("Aaj: 1 order");
  });
});

describe("others", () => {
  it("winback picks only old customers, biggest spender first", () => {
    const c = [
      { phone: "1", name: "A", orders: 2, spent: 100, lastOrderAt: at(20) },
      { phone: "2", name: "B", orders: 1, spent: 500, lastOrderAt: at(30) },
      { phone: "3", name: "C", orders: 3, spent: 900, lastOrderAt: at(2) },
    ];
    expect(winbackCandidates(c, now).map((x) => x.phone)).toEqual(["2", "1"]);
  });
  it("planReminder", () => {
    expect(planReminder(null, now)).toBeNull();
    expect(planReminder(new Date(2027, 0, 30).toISOString(), now)).toBeNull();
    expect(planReminder(new Date(2027, 0, 13).toISOString(), now)).toEqual({ daysLeft: 3, expired: false });
    expect(planReminder(new Date(2027, 0, 5).toISOString(), now)).toEqual({ daysLeft: 0, expired: true });
  });
  it("waLink and khata text", () => {
    expect(waLink("+91 98765-43210", "hi")).toBe("https://wa.me/919876543210?text=hi");
    expect(waLink("123", "hi")).toBeNull();
    expect(khataText("Shop", "Ram Kumar", 450)).toContain("₹450");
  });
});

import { buildSeries, pctChange, topItemsInRange, weekdayTotals, orderAlerts, shortMoney, topCustomers } from "../src/lib/ownerHelper";
describe("munshi series", () => {
  const n0 = new Date(2027, 0, 10, 15, 0, 0);
  const a = (d) => new Date(2027, 0, 10 - d, 10, 0, 0).toISOString();
  const orders = [
    { created_at: a(0), total: 100, status: "New", items: [{ name: "Atta", qty: 2, price: 50 }] },
    { created_at: a(1), total: 200, status: "Delivered", items: [{ name: "Dal", qty: 3, price: 60 }] },
    { created_at: a(8), total: 400, status: "Delivered", items: [] },
    { created_at: a(2), total: 999, status: "Cancelled", items: [] },
  ];
  it("7d buckets and previous period", () => {
    const s = buildSeries(orders, "7d", n0);
    expect(s.buckets).toHaveLength(7);
    expect(s.total).toEqual({ revenue: 300, orders: 2 });
    expect(s.prev).toEqual({ revenue: 400, orders: 1 });
    expect(s.buckets[6].revenue).toBe(100);
    expect(pctChange(300, 400)).toBe(-25);
    expect(pctChange(5, 0)).toBeNull();
  });
  it("6m buckets", () => {
    const s = buildSeries(orders, "6m", n0);
    expect(s.buckets).toHaveLength(6);
    expect(s.buckets[5].label).toBe("Jan");
    expect(s.total.revenue).toBe(700);
  });
  it("helpers", () => {
    expect(topItemsInRange(orders, new Date(2027, 0, 1).getTime())[0]).toMatchObject({ name: "Dal", qty: 3, revenue: 180 });
    expect(weekdayTotals(orders, n0).reduce((s, x) => s + x.orders, 0)).toBe(3);
    expect(orderAlerts([{ status: "New" }, { status: "Ready", payment_method: "UPI", payment_status: "Pending Verification" }])).toEqual({ fresh: 1, verify: 1 });
    expect(shortMoney(1250)).toBe("₹1.3k");
    expect(shortMoney(250000)).toBe("₹2.5L");
    expect(topCustomers([{ spent: 5 }, { spent: 50 }, { spent: 0 }]).map((c) => c.spent)).toEqual([50, 5]);
  });
});

import { describe, it, expect } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
const mem = {};
globalThis.localStorage = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => { delete mem[k]; } };
globalThis.window = { location: { origin: "https://x", pathname: "/s", search: "", href: "https://x/s", hash: "" }, localStorage: globalThis.localStorage, addEventListener() {}, removeEventListener() {} };
const { default: MunshiPage, BarChart } = await import("../src/components/MunshiPage");

describe("MunshiPage", () => {
  it("renders header and loading state", () => {
    const html = renderToStaticMarkup(<MunshiPage store={{ id: "s1", name: "Shop" }} products={[]} onClose={() => {}} />);
    expect(html).toContain("Munshi Ji");
    expect(html).toContain("Load ho raha hai");
  });
  it("BarChart draws bars and labels, even when all zero", () => {
    const data = [{ label: "Som", revenue: 100, orders: 1 }, { label: "Mon", revenue: 0, orders: 0 }];
    const html = renderToStaticMarkup(<BarChart data={data} valueKey="revenue" color="#000" format={(n) => `₹${n}`} />);
    expect(html).toContain("<svg");
    expect(html).toContain("Som");
    const zero = renderToStaticMarkup(<BarChart data={data.map((d) => ({ ...d, revenue: 0 }))} valueKey="revenue" color="#000" format={(n) => `₹${n}`} />);
    expect(zero).toContain("<svg");
  });
});

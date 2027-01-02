// ============================================================
// Owner Helper ke pure functions (AI nahi, seedha shop ke data se).
// Report, khata reminder, dobara-order yaad dilana, plan reminder.
// ============================================================
import { last10 } from "./broadcast";

const DAY = 24 * 60 * 60 * 1000;
const startOfDay = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const money = (n) => `₹${Math.round(Number(n) || 0).toLocaleString("en-IN")}`;
export const firstName = (n) => String(n || "").trim().split(/\s+/)[0] || "";

export const waLink = (phone, text) => {
  const p = last10(phone);
  return p.length === 10 ? `https://wa.me/91${p}?text=${encodeURIComponent(text)}` : null;
};

// Cancelled orders ginti me nahi. Din = phone ka local din.
export function buildDailyReport(orders, products, now = new Date()) {
  const t0 = startOfDay(now).getTime();
  const y0 = t0 - DAY;
  const w0 = t0 - 6 * DAY;
  const blank = () => ({ orders: 0, revenue: 0 });
  const today = blank(), yesterday = blank(), week = blank();
  const itemQty = new Map();
  for (const o of orders || []) {
    if (o.status === "Cancelled") continue;
    const ts = new Date(o.created_at).getTime();
    if (!(ts >= w0)) continue;
    const total = Number(o.total) || 0;
    week.orders += 1; week.revenue += total;
    if (ts >= t0) { today.orders += 1; today.revenue += total; }
    else if (ts >= y0) { yesterday.orders += 1; yesterday.revenue += total; }
    for (const it of o.items || []) {
      const name = String(it.name || "").trim();
      if (!name) continue;
      itemQty.set(name, (itemQty.get(name) || 0) + (Number(it.qty) || 0));
    }
  }
  const top = [...itemQty.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([name, qty]) => ({ name, qty }));
  const lowStock = [], outOfStock = [];
  for (const p of products || []) {
    if (p.is_available === false) continue;
    for (const v of p.variants || []) {
      const label = v.label && v.label !== "Standard" ? ` (${v.label})` : "";
      if (Number(v.stock) <= 0) outOfStock.push({ name: `${p.name}${label}`, stock: 0 });
      else if (Number(v.stock) <= 10) lowStock.push({ name: `${p.name}${label}`, stock: Number(v.stock) });
    }
  }
  lowStock.sort((a, b) => a.stock - b.stock);
  return { today, yesterday, week, top, lowStock, outOfStock };
}

export function reportText(storeName, r) {
  const L = [`📊 ${storeName} — report`, ""];
  L.push(`Aaj: ${r.today.orders} order, ${money(r.today.revenue)}`);
  L.push(`Kal: ${r.yesterday.orders} order, ${money(r.yesterday.revenue)}`);
  L.push(`Pichhle 7 din: ${r.week.orders} order, ${money(r.week.revenue)}`);
  if (r.top.length) { L.push("", "Sabse zyada bika:"); r.top.forEach((t) => L.push(`• ${t.name} × ${t.qty}`)); }
  if (r.lowStock.length || r.outOfStock.length) L.push("", `Stock: ${r.outOfStock.length} khatam, ${r.lowStock.length} kam`);
  return L.join("\n");
}

export const khataText = (storeName, name, amount) =>
  `Namaste${firstName(name) ? " " + firstName(name) : ""}, ${storeName} me aapka ${money(amount)} baaki hai. Jab suvidha ho tab de dijiye. Dhanyavaad!`;

// Jo customer `days` se zyada din se nahi aaye (kam se kam 1 order kiya ho). Zyada kharch karne wale pehle.
export function winbackCandidates(customers, now = new Date(), days = 15, limit = 30) {
  const cutoff = now.getTime() - days * DAY;
  return (customers || [])
    .filter((c) => c.orders >= 1 && c.lastOrderAt && new Date(c.lastOrderAt).getTime() < cutoff)
    .map((c) => ({ ...c, daysAgo: Math.floor((now.getTime() - new Date(c.lastOrderAt).getTime()) / DAY) }))
    .sort((a, b) => b.spent - a.spent)
    .slice(0, limit);
}

export const winbackText = (storeName, name, shopUrl) =>
  `Namaste${firstName(name) ? " " + firstName(name) : ""}! ${storeName} me aapki yaad aa rahi hai. Naya saaman aur offers dekhne ke liye: ${shopUrl}`;

// Plan 7 din ke andar khatam ho raha ho (ya ho chuka) to { daysLeft, expired }, warna null
export function planReminder(expiresAt, now = new Date()) {
  if (!expiresAt) return null;
  const left = Math.ceil((new Date(expiresAt).getTime() - now.getTime()) / DAY);
  if (left > 7) return null;
  return { daysLeft: Math.max(left, 0), expired: left <= 0 };
}

// ============================================================
// Munshi page: chart ke liye series (7 din / 30 din / 6 mahine) + extra summaries
// ============================================================
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const PERIODS = { "7d": { n: 7, unit: "day", label: "7 din" }, "30d": { n: 30, unit: "day", label: "30 din" }, "6m": { n: 6, unit: "month", label: "6 mahine" } };

const dayKey = (d) => startOfDay(d).getTime();
const monthKey = (d) => { const x = new Date(d); return x.getFullYear() * 12 + x.getMonth(); };

// { buckets:[{key,label,revenue,orders}], total, prev, startTs }  (cancelled ginti me nahi)
export function buildSeries(orders, period = "7d", now = new Date()) {
  const { n, unit } = PERIODS[period] || PERIODS["7d"];
  const keyOf = unit === "day" ? dayKey : monthKey;
  const keys = [], labels = [];
  for (let i = n - 1; i >= 0; i--) {
    if (unit === "day") {
      const d = startOfDay(now); d.setDate(d.getDate() - i);
      keys.push(d.getTime());
      labels.push(n <= 7 ? ["Rav", "Som", "Mon", "Bud", "Guru", "Shuk", "Shani"][d.getDay()] : String(d.getDate()));
    } else {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      keys.push(d.getFullYear() * 12 + d.getMonth());
      labels.push(MONTHS[d.getMonth()]);
    }
  }
  const step = unit === "day" ? DAY : 1;
  const prevKeys = new Set(keys.map((k) => k - n * step));
  const buckets = keys.map((key, i) => ({ key, label: labels[i], revenue: 0, orders: 0 }));
  const idx = new Map(buckets.map((b) => [b.key, b]));
  const prev = { revenue: 0, orders: 0 };
  for (const o of orders || []) {
    if (o.status === "Cancelled") continue;
    const k = keyOf(o.created_at);
    const total = Number(o.total) || 0;
    const b = idx.get(k);
    if (b) { b.revenue += total; b.orders += 1; }
    else if (prevKeys.has(k)) { prev.revenue += total; prev.orders += 1; }
  }
  const total = buckets.reduce((a, b) => ({ revenue: a.revenue + b.revenue, orders: a.orders + b.orders }), { revenue: 0, orders: 0 });
  const startTs = unit === "day" ? keys[0] : new Date(Math.floor(keys[0] / 12), keys[0] % 12, 1).getTime();
  return { buckets, total, prev, startTs };
}

// % badlav (pichhle barabar period se). Pehle 0 tha to null.
export const pctChange = (cur, prev) => (prev > 0 ? Math.round(((cur - prev) / prev) * 100) : null);

export function topItemsInRange(orders, fromTs, n = 5) {
  const m = new Map();
  for (const o of orders || []) {
    if (o.status === "Cancelled" || !(new Date(o.created_at).getTime() >= fromTs)) continue;
    for (const it of o.items || []) {
      const name = String(it.name || "").trim();
      if (!name) continue;
      const cur = m.get(name) || { name, qty: 0, revenue: 0 };
      cur.qty += Number(it.qty) || 0;
      cur.revenue += (Number(it.price) || 0) * (Number(it.qty) || 0);
      m.set(name, cur);
    }
  }
  return [...m.values()].sort((a, b) => b.qty - a.qty).slice(0, n);
}

export const topCustomers = (customers, n = 5) =>
  [...(customers || [])].filter((c) => c.spent > 0).sort((a, b) => b.spent - a.spent).slice(0, n);

// Hafte ke din-wise orders (pichhle 30 din): [{label, orders, revenue}] Som..Rav
export function weekdayTotals(orders, now = new Date()) {
  const from = startOfDay(now).getTime() - 29 * DAY;
  const names = ["Som", "Mon", "Bud", "Guru", "Shuk", "Shani", "Rav"];
  const out = names.map((label) => ({ label, orders: 0, revenue: 0 }));
  for (const o of orders || []) {
    if (o.status === "Cancelled") continue;
    const t = new Date(o.created_at);
    if (!(t.getTime() >= from)) continue;
    const i = (t.getDay() + 6) % 7;
    out[i].orders += 1; out[i].revenue += Number(o.total) || 0;
  }
  return out;
}

export function orderAlerts(orders) {
  let fresh = 0, verify = 0;
  for (const o of orders || []) {
    if (o.status === "New") fresh += 1;
    if (o.status !== "Cancelled" && o.payment_method === "UPI" && o.payment_status === "Pending Verification") verify += 1;
  }
  return { fresh, verify };
}

// Rupaye chhote form me: 1250 -> 1.3k, 120000 -> 1.2L
export const shortMoney = (n) => {
  const v = Math.round(Number(n) || 0);
  if (v >= 100000) return `₹${(v / 100000).toFixed(1).replace(/\.0$/, "")}L`;
  if (v >= 1000) return `₹${(v / 1000).toFixed(1).replace(/\.0$/, "")}k`;
  return `₹${v}`;
};

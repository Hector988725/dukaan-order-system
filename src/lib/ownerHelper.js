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

// ============================================================
// Customer list + broadcast message banane ke pure helpers.
// (Sirf BMP symbols — WhatsApp Web par emoji "?" na ban jaayein.)
// ============================================================
import { getVariantPricing } from "./theme";

export const last10 = (p) => String(p || "").replace(/\D/g, "").slice(-10);

// Orders se unique customers (phone ke hisaab se). Cancelled order ginti/kharch mein nahi.
export function buildCustomers(orders) {
  const map = new Map();
  for (const o of orders || []) {
    const phone = last10(o.customer_phone);
    if (phone.length !== 10) continue;
    let c = map.get(phone);
    if (!c) { c = { phone, name: "", orders: 0, spent: 0, lastOrderAt: null, firstOrderAt: null }; map.set(phone, c); }
    const t = o.created_at || null;
    if (!c.name && o.customer_name) c.name = String(o.customer_name).trim();   // orders latest-first aate hain
    if (o.status !== "Cancelled") { c.orders += 1; c.spent += Number(o.total) || 0; }
    if (t && (!c.lastOrderAt || t > c.lastOrderAt)) c.lastOrderAt = t;
    if (t && (!c.firstOrderAt || t < c.firstOrderAt)) c.firstOrderAt = t;
  }
  return [...map.values()];
}

const firstName = (n) => String(n || "").trim().split(/\s+/)[0] || "";
const cap = (s) => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
export const greeting = (name) => { const f = cap(firstName(name)); return f ? `Hello ${f},` : "Hello,"; };

const money = (n) => `₹${Math.round(Number(n) * 100) / 100}`;
function itemName(p, v) {
  const lab = v.label && v.label !== "Standard" ? ` (${v.label})` : "";
  return `${p.name}${lab}`;
}

// Har product/variant ka rate: MRP -> selling price -> bachat
export function priceLines(products, max = 25) {
  const lines = [];
  for (const p of products || []) {
    if (p.available === false || p.is_available === false || p.hidden) continue;
    for (const v of p.variants || []) {
      if (v.stock != null && Number(v.stock) <= 0) continue;
      const pr = getVariantPricing(v);
      if (!(pr.effectivePrice > 0)) continue;
      let line = `• ${itemName(p, v)}: `;
      if (pr.strikePrice && pr.strikePrice > pr.effectivePrice) {
        const save = pr.strikePrice - pr.effectivePrice;
        line += `MRP ${money(pr.strikePrice)}, our price ${money(pr.effectivePrice)} - you save ${money(save)} (${Math.round((save / pr.strikePrice) * 100)}%)`;
      } else line += `${money(pr.effectivePrice)}`;
      lines.push({ text: line, hasSaving: !!(pr.strikePrice && pr.strikePrice > pr.effectivePrice), live: pr.isLimitedTimeOffer });
    }
  }
  // bachat wale pehle
  lines.sort((a, b) => Number(b.hasSaving) - Number(a.hasSaving));
  return { lines: lines.slice(0, max).map((l) => l.text), total: lines.length };
}

// Chalu offers (limited-time) + combos
export function offerLines(products, combos) {
  const out = [];
  for (const p of products || []) {
    if (p.available === false || p.is_available === false || p.hidden) continue;
    for (const v of p.variants || []) {
      const pr = getVariantPricing(v);
      if (!pr.isLimitedTimeOffer) continue;
      const save = pr.strikePrice - pr.effectivePrice;
      out.push(`• ${itemName(p, v)}: ${money(pr.effectivePrice)} (MRP ${money(pr.strikePrice)}) - you save ${money(save)} (${pr.pct}%)`);
    }
  }
  for (const c of combos || []) {
    const items = c.combo_items || [];
    const normal = items.reduce((s, ci) => s + (Number(ci.variants?.price) || 0) * (Number(ci.qty) || 1), 0);
    const names = items.map((ci) => `${ci.qty > 1 ? ci.qty + " x " : ""}${ci.variants?.products?.name || "Item"}`).join(" + ");
    const price = Number(c.combo_price);
    let line = `• ${c.name}: ${names} = ${money(price)}`;
    if (normal > price) line += ` (instead of ${money(normal)} - you save ${money(normal - price)}, ${Math.round(((normal - price) / normal) * 100)}%)`;
    out.push(line);
  }
  return out;
}

// mode: "auto" | "offer" | "prices" | "custom"
export function composeBroadcast({ storeName, customerName, shopUrl, mode = "auto", note = "", products, combos, maxPrices = 25 }) {
  const offers = offerLines(products, combos);
  const useOffers = mode === "offer" || (mode === "auto" && offers.length > 0);
  const usePrices = mode === "prices" || (mode === "auto" && offers.length === 0);
  const parts = [greeting(customerName), ""];
  if (mode === "custom") {
    parts.push(note.trim() || `${storeName} se message.`);
  } else if (useOffers && offers.length) {
    parts.push(`${storeName} mein abhi special offers chal rahe hain:`, "", ...offers);
    if (note.trim()) parts.push("", note.trim());
  } else if (usePrices) {
    const { lines, total } = priceLines(products, maxPrices);
    parts.push(`${storeName} ke aaj ke rates:`, "", ...lines);
    if (total > lines.length) parts.push(`...aur ${total - lines.length} products dukaan link par.`);
    if (note.trim()) parts.push("", note.trim());
  } else {
    parts.push(note.trim() || `${storeName} se message.`);
  }
  parts.push("", "Thank you for shopping with us.");
  if (shopUrl) parts.push(`➡ Order online: ${shopUrl}`);
  return parts.join("\n");
}

// Customer ke "Offers" inbox ke liye: har chalu offer/combo ek entry (stable id ke saath)
export function offerEntries(products, combos) {
  const out = [];
  for (const p of products || []) {
    if (p.available === false || p.is_available === false || p.hidden) continue;
    for (const v of p.variants || []) {
      const pr = getVariantPricing(v);
      if (!pr.isLimitedTimeOffer) continue;
      out.push({
        id: `v:${v.id}:${v.offer_price}`, kind: "deal", productId: p.id,
        title: itemName(p, v), price: pr.effectivePrice, mrp: pr.strikePrice, save: pr.strikePrice - pr.effectivePrice, pct: pr.pct,
        ends: v.offer_ends_at || null,
      });
    }
  }
  for (const c of combos || []) {
    const items = c.combo_items || [];
    const normal = items.reduce((s, ci) => s + (Number(ci.variants?.price) || 0) * (Number(ci.qty) || 1), 0);
    const price = Number(c.combo_price);
    out.push({
      id: `c:${c.id}:${c.combo_price}`, kind: "combo", comboId: c.id, title: c.name, price, mrp: normal > price ? normal : null,
      save: normal > price ? normal - price : 0, pct: normal > price ? Math.round(((normal - price) / normal) * 100) : null,
      detail: items.map((ci) => `${ci.qty > 1 ? ci.qty + " x " : ""}${ci.variants?.products?.name || "Item"}`).join(" + "),
      ends: c.ends_at || c.offer_ends_at || null,
    });
  }
  return out;
}

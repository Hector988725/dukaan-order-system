// ============================================================
// Weight-based delivery charge (Saubhagya jaise marketplace store ke liye, optional).
//  - Har item ka weight: variant ke naam/unit se padhte hain ("500 g", "1 kg", "2 x 250 ml", "1 L").
//    ml / L ko gram ke barabar maante hain. Jahan weight nahi likha (kapde, khilone...) wahan
//    "default item weight" (owner set karta hai, jaise 500 g) lagta hai.
//  - Slabs: [{ upto_kg: 5, fee: 20 }, { upto_kg: 10, fee: 40 }]. Last slab ke upar har extra kg
//    (adha kg bhi poora kg) ka extra_per_kg jud jaata hai.
// ============================================================
const RE = /(?:(\d+(?:[.,]\d+)?)\s*[x×*]\s*)?(\d+(?:[.,]\d+)?)\s*(kgs?|kilos?|kilograms?|gms?|grams?|g|mls?|millilit(?:er|re)s?|ltrs?|lit(?:er|re)s?|l)\b/i;
const toNum = (s) => Number(String(s).replace(",", "."));
function unitFactor(u) {
  const x = String(u).toLowerCase();
  if (/^(kg|kgs|kilo|kilos|kilogram|kilograms)$/.test(x)) return 1000;
  if (/^(l|ltr|ltrs|liter|liters|litre|litres)$/.test(x)) return 1000;
  return 1; // g, gm, gram, ml
}
// Grams (number) ya null agar weight nahi mila.
export function parseGrams(label, unit) {
  const l = String(label || "").trim();
  const u = String(unit || "").trim();
  let m = RE.exec(l);
  if (!m && /^\d+(?:[.,]\d+)?$/.test(l) && u && /^(kgs?|gms?|grams?|g|mls?|ltrs?|litres?|liters?|l)$/i.test(u)) m = RE.exec(`${l} ${u}`);
  if (!m) m = RE.exec(u);
  if (!m) return null;
  const mult = m[1] ? toNum(m[1]) : 1;
  const g = mult * toNum(m[2]) * unitFactor(m[3]);
  return Number.isFinite(g) && g > 0 ? Math.round(g) : null;
}

export function orderWeightGrams(lines, defaultItemGrams = 500) {
  const def = Math.max(0, Number(defaultItemGrams) || 0);
  let total = 0;
  for (const it of lines || []) {
    const qty = Number(it.qty) || 0;
    if (qty <= 0) continue;
    const explicit = Number(it.weight_grams);
    const g = explicit > 0 ? explicit : parseGrams(it.label, it.unit);   // owner/seller ne jo weight likha wahi pehle
    total += (g == null ? def : g) * qty;
  }
  return total;
}

export function cleanSlabs(slabs) {
  return (Array.isArray(slabs) ? slabs : [])
    .map((s) => ({ upto_kg: Number(s?.upto_kg), fee: Number(s?.fee) }))
    .filter((s) => Number.isFinite(s.upto_kg) && s.upto_kg > 0 && Number.isFinite(s.fee) && s.fee >= 0)
    .sort((a, b) => a.upto_kg - b.upto_kg);
}

// cfg: { delivery_weight_enabled, delivery_slabs, delivery_extra_per_kg }
export function isWeightDelivery(cfg) {
  return !!(cfg && cfg.delivery_weight_enabled && cleanSlabs(cfg.delivery_slabs).length > 0);
}
export function weightDeliveryFee(cfg, grams) {
  const slabs = cleanSlabs(cfg?.delivery_slabs);
  if (!slabs.length) return 0;
  const kg = Math.max(0, Number(grams) || 0) / 1000;
  for (const s of slabs) if (kg <= s.upto_kg + 1e-9) return s.fee;
  const last = slabs[slabs.length - 1];
  const extra = Math.max(0, Number(cfg?.delivery_extra_per_kg) || 0);
  return last.fee + Math.ceil(kg - last.upto_kg - 1e-9) * extra;
}
export function formatKg(grams) {
  const g = Math.max(0, Number(grams) || 0);
  return g >= 1000 ? `${Math.round(g / 10) / 100} kg` : `${Math.round(g)} g`;
}

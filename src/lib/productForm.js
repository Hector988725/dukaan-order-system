// "Add Product" ek hi form me: naam + price + unit + stock.
// Peeche se ek "Standard" variant ban jaata hai (customer ko ye naam dikhta nahi jab ek hi variant ho).
// Ye function sirf check karta hai aur variant ka data banata hai — DB ko kuch nahi bhejta.
export function buildQuickVariant({ price, mrp, unit, stock, gstRate, isBooking }) {
  const p = Number(price);
  if (price === "" || price == null || isNaN(p) || p <= 0) return { error: "Selling Price daalein (0 se zyada)." };
  let m = null;
  if (String(mrp ?? "").trim() !== "") {
    m = Number(mrp);
    if (isNaN(m) || m <= 0) return { error: "MRP ek valid number hona chahiye, 0 se zyada." };
  }
  if (!unit || !String(unit).trim()) return { error: "Unit chunein (jaise piece, kg)." };
  let s;
  if (isBooking) {
    s = 9999; // services khatam nahi hoti
  } else {
    if (stock === "" || stock == null) return { error: "Abhi kitna maal hai (stock) likhein. Nahi pata to 0 likhein." };
    s = Number(stock);
    if (isNaN(s) || s < 0) return { error: "Stock 0 ya usse zyada ek number hona chahiye." };
  }
  return { variant: { label: "Standard", unit: String(unit).trim(), price: p, mrp: m, stock: s, gst_rate: Number(gstRate) || 0 } };
}

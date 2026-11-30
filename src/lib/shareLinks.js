// ============================================================
// Dukaan / product ke share links + QR image URL.
//  Dukaan:  https://site/<slug>
//  Product: https://site/<slug>?product=<id>
// ============================================================
export function shopLink(origin, slug) {
  return `${String(origin || "").replace(/\/+$/, "")}/${slug}`;
}

export function productLink(origin, slug, productId) {
  return `${shopLink(origin, slug)}?product=${encodeURIComponent(productId)}`;
}

// URL se ?product= nikalta hai (sirf safe characters)
export function readProductParam(search) {
  try { return (new URLSearchParams(search).get("product") || "").replace(/[^\w-]/g, "").slice(0, 64); }
  catch { return ""; }
}

// Products list mein se link wala product dhoondta hai. Hidden/band product nahi kholta.
export function findLinkedProduct(products, id) {
  if (!id || !Array.isArray(products)) return null;
  const p = products.find((x) => String(x.id) === String(id));
  if (!p || p.is_available === false || !Array.isArray(p.variants) || p.variants.length === 0) return null;
  return p;
}

export function qrImageUrl(data, size = 400) {
  return `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&margin=10&data=${encodeURIComponent(data)}`;
}

export function productShareText(shopName, product, url) {
  return `■ *${product.name}* — ${shopName}\nYahan dekhein aur order karein ➡\n${url}`;
}

// ============================================================
// Delivered order ka "Thank you" WhatsApp message (dukaandar -> customer).
// Sirf BMP symbols (✅ ✨ ☺) — WhatsApp Web ke wa.me redirect mein astral jaise emoji ? ban jaate hain.
// Items mein `mrp` ho (naye orders) to "You saved ₹X (Y%)" bhi dikhta hai.
// ============================================================
export function orderSavings(items) {
  let mrpTotal = 0, paidTotal = 0;
  for (const it of items || []) {
    const mrp = Number(it.mrp), price = Number(it.price), qty = Number(it.qty) || 0;
    if (mrp > price && price > 0 && qty > 0) { mrpTotal += mrp * qty; paidTotal += price * qty; }
  }
  const saved = Math.round((mrpTotal - paidTotal) * 100) / 100;
  if (saved <= 0) return null;
  return { saved, percent: Math.round((saved / mrpTotal) * 100) };
}

export function thankYouText({ storeName, order, shopUrl, delivered = true }) {
  const items = order.items || [];
  const lines = [
    delivered ? `✅ Thank you for shopping with ${storeName}!` : `■ ${storeName}`,
    `Order ${order.order_number}`,
    ``,
    ...items.map((it) => `• ${it.qty}${it.unit || ""} × ${it.name}${it.variant ? " (" + it.variant + ")" : ""}`),
    ``,
    `Total: ₹${order.total}`,
  ];
  const s = orderSavings(items);
  if (s) lines.push(`✨ You saved ₹${s.saved} (${s.percent}% off MRP)`);
  lines.push(``, `Thank you for using our service. We hope to see you again! ☺`);
  if (shopUrl) lines.push(``, `➡ Order again anytime, or install our app:`, shopUrl);
  return lines.join("\n");
}

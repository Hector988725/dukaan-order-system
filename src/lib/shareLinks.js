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
  return `${product.emoji || "🛍️"} *${product.name}* — ${shopName}\nYahan dekhein aur order karein 👇\n${url}`;
}

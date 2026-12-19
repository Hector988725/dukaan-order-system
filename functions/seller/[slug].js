import { injectSellerPage, loadStore } from "../_seller.js";

// /seller/<slug> — asli index.html me us store ka seller-app naam/logo/manifest daalta hai.
// Kuch bhi gadbad ho to bina badlav ke normal app (next()) chalta hai.
export async function onRequestGet({ env, params, next }) {
  try {
    const slug = String(params.slug || "").toLowerCase();
    const store = await loadStore(env, slug);
    if (!store) return next();
    const res = await next();
    const html = await res.text();
    const headers = new Headers(res.headers);
    headers.set("content-type", "text/html; charset=utf-8");
    headers.delete("content-length");
    return new Response(injectSellerPage(html, store, slug), { status: 200, headers });
  } catch {
    return next();
  }
}

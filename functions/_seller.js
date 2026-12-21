import { iconSrc } from "./_manifest.js";
// Seller app ka install-manifest + HTML tweak (har marketplace store ka apna "<Dukaan> Seller" app). Helper — route nahi banta.
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

export function sellerAppName(store) { return `${store.name} Seller`; }

export function sellerShortName(store) { const n = String(store.name); return n.length <= 9 ? `${n} Seller` : n.slice(0, 12); }

export function buildSellerManifest(store, slug) {
  const logo = store.logo_url && /^https:\/\//.test(store.logo_url);
  const icons = logo
    ? [
        { src: iconSrc(slug, store.logo_url, "seller"), sizes: "192x192", purpose: "any" },
        { src: iconSrc(slug, store.logo_url, "seller"), sizes: "512x512", purpose: "any" },
      ]
    : [
        { src: "/icon-seller-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
        { src: "/icon-seller-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
        { src: "/icon-seller-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      ];
  const name = String(store.name);
  return {
    id: `/seller/${slug}`,
    name: sellerAppName(store),
    short_name: sellerShortName(store),
    description: `Sell your products in ${name} — orders, products, stock and earnings.`,
    start_url: `/seller/${slug}`,
    scope: `/seller/${slug}`,
    display: "standalone",
    orientation: "portrait",
    background_color: "#F2F8F7",
    theme_color: "#0F766E",
    icons,
  };
}

export function injectSellerPage(html, store, slug) {
  const name = sellerAppName(store);
  const logo = store.logo_url && /^https:\/\//.test(store.logo_url) ? iconSrc(slug, store.logo_url, "seller") : null;
  let out = html
    .replace(/<link rel="manifest"[^>]*>/, `<link rel="manifest" href="/seller-manifest/${esc(slug)}" />`)
    .replace(/<meta name="apple-mobile-web-app-title"[^>]*>/, `<meta name="apple-mobile-web-app-title" content="${esc(sellerShortName(store))}" />`)
    .replace(/<meta name="theme-color"[^>]*>/, `<meta name="theme-color" content="#0F766E" />`)
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(name)}</title>`);
  if (logo) {
    out = out.replace(/<link rel="icon"[^>]*>/, `<link rel="icon" href="${logo}" />`)
             .replace(/<link rel="apple-touch-icon"[^>]*>/, `<link rel="apple-touch-icon" href="${logo}" />`);
  } else {
    out = out.replace(/<link rel="apple-touch-icon"[^>]*>/, `<link rel="apple-touch-icon" href="/apple-touch-icon-seller.png" />`);
  }
  return out;
}

export async function loadStore(env, slug) {
  const SB_URL = env.SUPABASE_URL || env.VITE_SUPABASE_URL;
  const SB_KEY = env.SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY;
  if (!/^[a-z0-9-]{2,60}$/.test(slug) || !SB_URL || !SB_KEY) return null;
  const r = await fetch(`${SB_URL}/rest/v1/public_stores?slug=eq.${encodeURIComponent(slug)}&select=name,logo_url&limit=1`, {
    headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` }, cf: { cacheTtl: 300, cacheEverything: true },
  });
  const store = r.ok ? (await r.json())[0] : null;
  if (!store || !store.name) return null;
  // Seller app ka alag logo (agar owner ne lagaya ho) — RPC na mile to dukaan ka normal logo
  try {
    const q = await fetch(`${SB_URL}/rest/v1/rpc/get_seller_logo`, {
      method: "POST", headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({ p_slug: slug }), cf: { cacheTtl: 300, cacheEverything: true },
    });
    const l = q.ok ? await q.json() : null;
    if (typeof l === "string" && /^https:\/\//.test(l)) store.logo_url = l;
  } catch { /* normal logo hi chalega */ }
  return store;
}

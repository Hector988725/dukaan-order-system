import { iconSrc } from "./_manifest.js";
import { buildPreview, injectPreview } from "./_preview.js";

// Dukaan ka page (customer ya owner) — asli index.html mein dukaan ka naam/logo/manifest daalta hai.
// Kuch bhi gadbad ho to bina badlav ke normal app (next()) chalta hai.
export async function renderShopPage({ request, env, slug, owner, next }) {
  try {
    const SB_URL = env.SUPABASE_URL || env.VITE_SUPABASE_URL;
    const SB_KEY = env.SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY;
    if (!/^[a-z0-9-]{2,60}$/i.test(slug) || !SB_URL || !SB_KEY) return next();

    const url = new URL(request.url);
    const h = { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` };
    const api = (path) => fetch(`${SB_URL}/rest/v1/${path}`, { headers: h, cf: { cacheTtl: 300, cacheEverything: true } }).then((r) => (r.ok ? r.json() : []));

    const stores = await api(`public_stores?slug=eq.${encodeURIComponent(slug.toLowerCase())}&select=*&limit=1`);
    const store = stores[0];
    if (!store || !store.name) return next();

    let product = null;
    const pid = owner ? "" : (url.searchParams.get("product") || "").replace(/[^\w-]/g, "");
    if (pid) {
      const rows = await api(`products?id=eq.${encodeURIComponent(pid)}&store_id=eq.${encodeURIComponent(store.id)}&select=name,image_url&limit=1`);
      product = rows[0] || null;
    }

    const res = await next();
    const html = await res.text();
    const preview = buildPreview({ store, product, pageUrl: url.origin + url.pathname + url.search, origin: url.origin });
    const lower = slug.toLowerCase();
    const out = injectPreview(html, preview, {
      slug: lower, owner: !!owner, name: store.name,
      icon: store.logo_url && /^https:\/\//.test(store.logo_url) ? store.logo_url : null,
      appleIcon: store.logo_url && /^https:\/\//.test(store.logo_url) ? iconSrc(lower, store.logo_url) : null,
    });
    const headers = new Headers(res.headers);
    headers.set("content-type", "text/html; charset=utf-8");
    headers.delete("content-length");
    return new Response(out, { status: 200, headers });
  } catch {
    return next();
  }
}

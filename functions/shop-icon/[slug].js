// Dukaan ka logo apne hi domain se (same-origin) deta hai — taaki Chrome/iPhone app-icon ke liye
// bina rukawat ke utha sake. Logo na mile to hamara default icon.
export async function onRequestGet({ env, params, request }) {
  const fallback = () => Response.redirect(new URL("/icon-512.png", request.url).href, 302);
  try {
    const slug = String(params.slug || "").toLowerCase();
    const SB_URL = env.SUPABASE_URL || env.VITE_SUPABASE_URL;
    const SB_KEY = env.SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY;
    if (!/^[a-z0-9-]{2,60}$/.test(slug) || !SB_URL || !SB_KEY) return fallback();
    const r = await fetch(`${SB_URL}/rest/v1/public_stores?slug=eq.${encodeURIComponent(slug)}&select=logo_url&limit=1`, {
      headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` }, cf: { cacheTtl: 300, cacheEverything: true },
    });
    const logo = r.ok ? ((await r.json())[0] || {}).logo_url : null;
    if (!logo || !/^https:\/\//.test(logo)) return fallback();
    const img = await fetch(logo, { cf: { cacheTtl: 86400, cacheEverything: true } });
    const type = img.headers.get("content-type") || "";
    if (!img.ok || !type.startsWith("image/")) return fallback();
    return new Response(img.body, { headers: { "content-type": type, "cache-control": "public, max-age=3600" } });
  } catch {
    return fallback();
  }
}

// Dukaan ka logo apne hi domain se (same-origin) deta hai — taaki Chrome/iPhone app-icon ke liye
// bina rukawat ke utha sake. Logo na mile to hamara default icon.
export async function onRequestGet({ env, params, request }) {
  // Fallback (hamara default icon) sirf tab, jab dukaan ka logo ho hi nahi / mil na paaye.
  // no-store + x-icon-fallback header: taaki galti se default icon cache na ho, aur wajah dikh sake.
  const fallback = (why = "no-logo") => new Response(null, { status: 302, headers: { location: new URL("/icon-512.png", request.url).href, "cache-control": "no-store", "x-icon-fallback": why } });
  try {
    const slug = String(params.slug || "").toLowerCase();
    const SB_URL = env.SUPABASE_URL || env.VITE_SUPABASE_URL;
    const SB_KEY = env.SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY;
    if (!/^[a-z0-9-]{2,60}$/.test(slug) || !SB_URL || !SB_KEY) return fallback(!SB_URL || !SB_KEY ? "env-missing" : "bad-slug");
    const h = { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` };
    const r = await fetch(`${SB_URL}/rest/v1/public_stores?slug=eq.${encodeURIComponent(slug)}&select=logo_url&limit=1`, {
      headers: h, cf: { cacheTtl: 300, cacheEverything: true },
    });
    let logo = r.ok ? ((await r.json())[0] || {}).logo_url : null;
    if (new URL(request.url).searchParams.get("app") === "seller") {
      // Seller app: alag logo (khali ho to upar wala hi)
      try {
        const q = await fetch(`${SB_URL}/rest/v1/rpc/get_seller_logo`, { method: "POST", headers: { ...h, "content-type": "application/json" }, body: JSON.stringify({ p_slug: slug }), cf: { cacheTtl: 300, cacheEverything: true } });
        const l = q.ok ? await q.json() : null;
        if (typeof l === "string" && l) logo = l;
      } catch { /* normal logo */ }
    }
    if (!logo || !/^https:\/\//.test(logo)) return fallback("no-logo");
    const img = await fetch(logo, { cf: { cacheTtl: 86400, cacheEverything: true } });
    let type = img.headers.get("content-type") || "";
    if (!type.startsWith("image/")) {
      // Storage kabhi octet-stream deta hai — extension se pehchaan lo
      const m = /\.(png|jpe?g|webp|gif)(\?|$)/i.exec(logo);
      type = m ? `image/${m[1].toLowerCase().replace("jpg", "jpeg")}` : "";
    }
    if (!img.ok || !type) return fallback("logo-fetch-failed");
    return new Response(img.body, { headers: { "content-type": type, "cache-control": "public, max-age=3600", "x-icon-source": "store-logo" } });
  } catch {
    return fallback("error");
  }
}

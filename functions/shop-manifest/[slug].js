import { buildManifest } from "../_manifest.js";

export async function onRequestGet({ request, env, params }) {
  try {
    const slug = String(params.slug || "").toLowerCase();
    const SB_URL = env.SUPABASE_URL || env.VITE_SUPABASE_URL;
    const SB_KEY = env.SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY;
    if (!/^[a-z0-9-]{2,60}$/.test(slug) || !SB_URL || !SB_KEY) return new Response("{}", { status: 404 });
    const r = await fetch(`${SB_URL}/rest/v1/public_stores?slug=eq.${encodeURIComponent(slug)}&select=*&limit=1`, {
      headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` }, cf: { cacheTtl: 300, cacheEverything: true },
    });
    const store = r.ok ? (await r.json())[0] : null;
    if (!store || !store.name) return new Response("{}", { status: 404 });
    return new Response(JSON.stringify(buildManifest(store, slug, new URL(request.url).searchParams.get("role") === "owner")), {
      headers: { "content-type": "application/manifest+json; charset=utf-8", "cache-control": "public, max-age=300" },
    });
  } catch {
    return new Response("{}", { status: 404 });
  }
}

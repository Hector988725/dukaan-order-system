import { buildSellerManifest, loadStore } from "../_seller.js";

// /seller-manifest/<slug> — us store ke seller app ka manifest (naam: "<Dukaan> Seller", logo: dukaan ka)
export async function onRequestGet({ env, params }) {
  try {
    const slug = String(params.slug || "").toLowerCase();
    const store = await loadStore(env, slug);
    if (!store) return new Response("{}", { status: 404 });
    return new Response(JSON.stringify(buildSellerManifest(store, slug)), {
      headers: { "content-type": "application/manifest+json; charset=utf-8", "cache-control": "public, max-age=300" },
    });
  } catch {
    return new Response("{}", { status: 404 });
  }
}

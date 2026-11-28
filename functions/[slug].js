import { renderShopPage } from "./_page.js";

// /<dukaan-slug> — customer storefront
export async function onRequestGet({ request, env, params, next }) {
  return renderShopPage({ request, env, slug: String(params.slug || ""), owner: false, next });
}

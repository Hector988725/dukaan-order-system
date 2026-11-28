import { renderShopPage } from "../_page.js";

// /<dukaan-slug>/owner — dukaandar ka apna app (uski dukaan ka naam + logo ke saath install hota hai)
export async function onRequestGet({ request, env, params, next }) {
  return renderShopPage({ request, env, slug: String(params.slug || ""), owner: true, next });
}

// WhatsApp/Facebook link-preview ke liye <head> mein dukaan ka naam + logo daalta hai.
// (Underscore wale file ko Cloudflare route nahi banata — ye sirf helper hai.)
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

export function buildPreview({ store, product, pageUrl, origin }) {
  const title = product ? `${product.name} — ${store.name}` : store.name;
  const desc = (product ? "Yahan dekhein aur ghar baithe order karein" : (store.tagline || "Ghar baithe order karein — dukaan online"))
    + (store.city ? ` · ${store.city}` : "");
  const pick = (u) => (u && /^https:\/\//.test(u) ? u : null);
  const image = pick(product && product.image_url) || pick(store.logo_url) || `${origin}/icon-512.png`;
  return { title, desc, image, tags:
`<meta property="og:type" content="website" />
<meta property="og:site_name" content="${esc(store.name)}" />
<meta property="og:title" content="${esc(title)}" />
<meta property="og:description" content="${esc(desc)}" />
<meta property="og:image" content="${esc(image)}" />
<meta property="og:url" content="${esc(pageUrl)}" />
<meta name="twitter:card" content="summary" />
<meta name="twitter:title" content="${esc(title)}" />
<meta name="twitter:image" content="${esc(image)}" />
<meta name="description" content="${esc(desc)}" />` };
}

export function injectPreview(html, preview, extra = {}) {
  let out = html;
  if (extra.slug) {
    out = out.replace(/<link rel="manifest"[^>]*>/, `<link rel="manifest" href="/shop-manifest/${esc(extra.slug)}${extra.owner ? "?role=owner" : ""}" />`);
    out = out.replace(/<meta name="apple-mobile-web-app-title"[^>]*>/, `<meta name="apple-mobile-web-app-title" content="${esc(String(extra.name || "Dukaan").slice(0, 14))}" />`);
    // Tab/favicon bhi dukaan ka (kuch browsers "Add to Home screen" mein yahi icon uthate hain)
    if (extra.appleIcon) out = out.replace(/<link rel="icon"[^>]*>/, `<link rel="icon" href="${esc(extra.appleIcon)}" />`);
    if (extra.appleIcon || extra.icon) out = out.replace(/<link rel="apple-touch-icon"[^>]*>/, `<link rel="apple-touch-icon" href="${esc(extra.appleIcon || extra.icon)}" />`);
  }
  if (extra.slug) {
    // Splash screen ko dukaan ka naam/logo turant (store load hone se pehle) pata ho
    const shop = JSON.stringify({ name: String(extra.name || ""), logo: extra.icon || null }).replace(/</g, "\\u003c");
    out = out.replace("</head>", `<script>window.__SHOP__=${shop};</script>\n</head>`);
  }
  return out
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(preview.title)}</title>`)
    .replace("</head>", `${preview.tags}\n</head>`);
}

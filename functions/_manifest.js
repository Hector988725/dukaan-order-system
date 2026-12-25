// Har dukaan ka apna installable-app manifest (naam + logo). Helper — route nahi banta.
const mime = (u) => {
  const m = /\.(png|jpe?g|webp|svg)(\?|$)/i.exec(u || "");
  if (!m) return undefined;
  const e = m[1].toLowerCase();
  return e === "jpg" || e === "jpeg" ? "image/jpeg" : e === "svg" ? "image/svg+xml" : `image/${e}`;
};

// Logo badalne par icon ka address bhi badle (?v=...) — warna Chrome/phone purana icon hi pakde rehte hain.
export function iconSrc(slug, logo, app) {
  let h = 0;
  for (const ch of String(logo || "")) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return `/shop-icon/${slug}?${app ? `app=${app}&` : ""}v=${h.toString(36)}`;
}

export function buildManifest(store, slug, owner = false) {
  const logo = store.logo_url && /^https:\/\//.test(store.logo_url) ? store.logo_url : null;
  // Logo apne domain ke /shop-icon/<slug> se (same-origin proxy) — Chrome ko icon pakka mile
  const icons = logo
    ? [
        { src: iconSrc(slug, logo), sizes: "192x192", purpose: "any" },
        { src: iconSrc(slug, logo), sizes: "512x512", purpose: "any" },
      ]
    : [
        { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
        { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      ];
  return {
    id: owner ? `/${slug}/owner` : `/${slug}`,
    name: store.name,
    short_name: String(store.name).slice(0, 12),
    description: owner ? `${store.name} — dukaan ka order manager` : store.tagline || `${store.name} — ghar baithe order karein`,
    start_url: owner ? `/${slug}/owner` : `/${slug}?source=app`,
    // Owner app sirf /<slug>/owner ko sambhalta hai — warna Chrome me dukaan ka customer link (/<slug>) bhi owner app me khul jata tha
    scope: owner ? `/${slug}/owner` : `/${slug}`,
    display: "standalone",
    orientation: "portrait",
    background_color: "#F7F5F0",
    theme_color: "#1B4332",
    icons,
  };
}

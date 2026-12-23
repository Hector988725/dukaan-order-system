// ============================================================
// Dukaan ka apna brand rang (stores.brand_color), jaise Saubhagya ka maroon.
// Khaali ho to DOS ka default hara. Components "brand.primary" padhte hain;
// getStoreTheme(store) har render par ise set kar deta hai.
// ============================================================
export const DEFAULT_BRAND = { primary: "#1B4332", dark: "#123026", tint: "#E7F0EA" };
export const brand = { ...DEFAULT_BRAND };

const HEX = /^#[0-9a-fA-F]{6}$/;
export const isHexColor = (v) => HEX.test(String(v || "").trim());

function mix(hex, to, amt) {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  const t = [(to >> 16) & 255, (to >> 8) & 255, to & 255];
  return "#" + c.map((v, i) => Math.round(v + (t[i] - v) * amt).toString(16).padStart(2, "0")).join("");
}
export const darken = (hex, amt = 0.28) => mix(hex, 0x000000, amt);
export const lighten = (hex, amt = 0.9) => mix(hex, 0xffffff, amt);

export function setBrand(store) {
  const c = String(store?.brand_color || "").trim();
  if (isHexColor(c)) { brand.primary = c; brand.dark = darken(c); brand.tint = lighten(c); }
  else { brand.primary = DEFAULT_BRAND.primary; brand.dark = DEFAULT_BRAND.dark; brand.tint = DEFAULT_BRAND.tint; }
  return brand;
}

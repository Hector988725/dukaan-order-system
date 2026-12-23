// ============================================================
// BUSINESS TYPE THEMES
// ============================================================
// Har business type ka apna color palette, gradient, aur icon hai —
// customer ko dekhte hi pata chal jaana chahiye ki yeh kirana hai ya
// medical ya kapdo ki dukaan. Naya business type add karna ho to bas
// yahan ek entry add karein, baaki jagah (signup dropdown, header,
// buttons) khud-ba-khud update ho jayengi.
//
// "primary" aur "primaryDark" milke header mein ek subtle gradient
// banate hain (flat single color se zyada rich/premium lagta hai).
// "badge" field special-case hai — "cross" ka matlab hai white circle
// ke andar bold red plus-sign, jo India mein medical store ka
// universal, turant-pehchana-jaane wala symbol hai (MedPlus, Apollo,
// Jan Aushadhi jaisi dukaano mein bhi yahi convention hai) — isliye
// yahan generic icon ki jagah yeh khaas treatment diya hai.
// ============================================================

export const BUSINESS_THEMES = {
  kirana: {
    label: "Kirana / Grocery",
    primary: "#1B4332",
    primaryDark: "#123026",
    accent: "#D4A24C",
    accentDark: "#B37F2E",
    icon: "Store",
    description: "Aata, chawal, tel, masale — roz ka raashan ek hi jagah",
    emojis: ["🌾", "🧂", "🛢️", "🍚"],
  },
  medical: {
    label: "Medical / Pharmacy",
    primary: "#0F5C73",
    primaryDark: "#0A3F4F",
    accent: "#4FB6A6",
    accentDark: "#33917F",
    icon: "Pill",
    badge: "cross", // white circle + bold red plus — Indian pharmacy convention
    description: "Dawaiyan, first-aid aur health care — bharosemand seva",
    emojis: ["💊", "🩹", "🌡️"],
  },
  hardware: {
    label: "Hardware Shop",
    primary: "#8A4A1F",
    primaryDark: "#5A2F12",
    accent: "#E0812F",
    accentDark: "#B35F1D",
    icon: "Wrench",
    description: "Auzaar, paint, plumbing — ghar-dukaan ki har zaroorat",
    emojis: ["🔨", "🪛", "🔧"],
  },
  mobile: {
    label: "Mobile / Electronics",
    primary: "#22314F",
    primaryDark: "#141D30",
    accent: "#4CC9F0",
    accentDark: "#2A93B5",
    icon: "Smartphone",
    description: "Mobile, accessories aur gadgets — best price guarantee",
    emojis: ["📱", "🎧", "🔌"],
  },
  clothing: {
    label: "Kapde / Boutique",
    primary: "#6B1E3A",
    primaryDark: "#471326",
    accent: "#D4A24C",
    accentDark: "#B37F2E",
    icon: "Shirt",
    description: "Latest fashion, har size mein, har budget mein",
    emojis: ["👕", "👗", "👖"],
  },
  stationery: {
    label: "Stationery / Books",
    primary: "#2C3E66",
    primaryDark: "#1B2844",
    accent: "#E8B84B",
    accentDark: "#C99A2E",
    icon: "BookOpen",
    description: "Kitabein, copy, pen — bachon ki padhai ka poora saman",
    emojis: ["📓", "✏️", "📐"],
  },
  bakery: {
    label: "Bakery / Mithai",
    primary: "#8A4A26",
    primaryDark: "#5C2F17",
    accent: "#F0A86E",
    accentDark: "#D1824A",
    icon: "Cake",
    description: "Taaza cake, cookies aur mithai — har khushi ke liye",
    emojis: ["🎂", "🍪", "🍞"],
  },
  salon: {
    label: "Salon / Beauty Parlour",
    primary: "#5B2A5E",
    primaryDark: "#3D1B40",
    accent: "#E8A3B0",
    accentDark: "#C97A8A",
    icon: "Scissors",
    description: "Haircut se facial tak — aapki khubsurati ka khayal",
    emojis: ["💇", "💅", "✨"],
  },
  restaurant: {
    label: "Restaurant / Dhaba",
    primary: "#8A1F1F",
    primaryDark: "#5C1414",
    accent: "#E0A93A",
    accentDark: "#B8841F",
    icon: "UtensilsCrossed",
    description: "Garam-garam khana, ghar jaisa swaad, seedha table tak",
    emojis: ["🍛", "🍲", "🥤"],
  },
  footwear: {
    label: "Jute / Footwear Shop",
    primary: "#3E3226",
    primaryDark: "#261F18",
    accent: "#C98A4B",
    accentDark: "#A66B34",
    icon: "Footprints",
    description: "Har kadam ke liye sahi jode — style aur comfort dono",
    emojis: ["👟", "👡", "👞"],
  },
  cosmetics: {
    label: "Cosmetics / Beauty Store",
    primary: "#8E2C5A",
    primaryDark: "#5E1A3B",
    accent: "#E8A5BF",
    accentDark: "#C9799A",
    icon: "Sparkles",
    description: "Makeup, skin care, hair care — sab beauty products ek hi jagah",
    emojis: ["💄", "🧴", "💅", "🪞"],
  },
  giftstoy: {
    label: "Gift / Toys / Kids Store",
    primary: "#1F6F8B",
    primaryDark: "#134B60",
    accent: "#F2A541",
    accentDark: "#D18420",
    icon: "Gift",
    description: "Toys, games, gifts aur bachchon ka saaman — har khushi ke liye",
    emojis: ["🧸", "🎁", "🎈", "🧩"],
  },
  vegetables: {
    label: "Vegetables & Fruits (Sabzi)",
    primary: "#2E7D32",
    primaryDark: "#1B5E20",
    accent: "#F9A825",
    accentDark: "#C77F00",
    icon: "Store",
    description: "Taazi sabzi aur phal — seedha mandi se ghar tak",
    emojis: ["🥬", "🍅", "🥕", "🍎"],
  },
  petfood: {
    label: "Pet Food / Pet Shop",
    primary: "#6D4C41",
    primaryDark: "#4E342E",
    accent: "#FF8F00",
    accentDark: "#C56000",
    icon: "Store",
    description: "Dog, cat aur doosre pets ka khana aur saaman",
    emojis: ["🐶", "🐱", "🦴", "🐟"],
  },
  general: {
    label: "Koi Aur Business",
    primary: "#1B4332",
    primaryDark: "#123026",
    accent: "#D4A24C",
    accentDark: "#B37F2E",
    icon: "Store",
    description: "Aapki zaroorat ka har saman, ek hi jagah",
    emojis: ["🛍️", "📦"],
  },
};

import { setBrand, isHexColor, darken } from "./brand";

// Dukaan ka theme + (agar owner/admin ne brand_color diya ho) uska apna rang.
export function getStoreTheme(store) {
  setBrand(store);
  const base = getTheme(store?.business_type);
  const c = String(store?.brand_color || "").trim();
  return isHexColor(c) ? { ...base, primary: c, primaryDark: darken(c) } : base;
}

export function getTheme(businessType) {
  return BUSINESS_THEMES[businessType] || BUSINESS_THEMES.general;
}

// ============================================================
// SHOPPING MODE — har business type ka order-lene ka tareeka alag
// ============================================================
// "quick": grid se seedha "+Add" — Kirana/Medical/Hardware jaise
//   high-volume, low-consideration items ke liye (60-70 items ek
//   dukaan mein, customer jaldi-jaldi daalta hai, jaisa Blinkit/Zepto).
// "gallery": card tap karte hi ek detail-screen khulti hai — photo
//   carousel, description, phir variant/size choose karke Add. Kapde,
//   Footwear, Mobile jaise items ke liye jinme dekh-samajh ke lena
//   padta hai, jaisa Amazon/Flipkart.
const GALLERY_MODE_TYPES = new Set(["clothing", "footwear", "mobile", "cosmetics", "giftstoy"]);

export function getShoppingMode(businessType) {
  return GALLERY_MODE_TYPES.has(businessType) ? "gallery" : "quick";
}

// Salon/Beauty Parlour — yeh ek business hai jahan "services" bikte
// hain, "products" nahi. Isliye poora Cart/Buy/Delivery flow ki jagah
// ek Appointment Booking flow chalta hai. Sirf isi ek business_type ke
// liye — baaki sab (kirana/fashion/electronics/hardware/bakery/
// restaurant/etc) ka flow bilkul pehle jaisa hi rehta hai.
export function isBookingCategory(businessType) {
  return businessType === "salon";
}

// ============================================================
// UNIT PRESETS — pehle Unit ek free-text box tha ("kg, litre, piece"
// placeholder), jisse dukaandar kabhi "kg" kabhi "Kg" kabhi "kilo"
// likh deta tha aur customer ko confuse kar sakta tha. Ab business
// type ke hisaab se ek clear dropdown milta hai (Kirana → kg/litre/
// piece, Footwear → pair, Salon → service, etc), taaki charge-basis
// hamesha consistent rahe. "Custom" option abhi bhi hai un cheezon ke
// liye jo list mein nahi hain.
// ============================================================
const UNIT_PRESETS_BY_TYPE = {
  kirana: ["kg", "gram", "litre", "ml", "piece", "packet", "dozen", "box"],
  medical: ["piece", "strip", "bottle", "tube", "box"],
  hardware: ["piece", "kg", "metre", "packet", "box"],
  mobile: ["piece"],
  clothing: ["piece"],
  stationery: ["piece", "packet", "box", "dozen", "ream"],
  bakery: ["piece", "kg", "gram", "box", "dozen"],
  salon: ["service"],
  restaurant: ["plate", "piece", "bowl", "kg"],
  footwear: ["pair"],
  cosmetics: ["piece", "ml", "gram", "bottle", "tube", "box", "set"],
  giftstoy: ["piece", "set", "box", "packet", "pack"],
  vegetables: ["kg", "gram", "piece", "dozen", "bunch", "packet"],
  petfood: ["kg", "gram", "piece", "packet", "pouch", "bottle", "box"],
  general: ["piece", "kg", "gram", "litre", "ml", "packet", "box", "dozen"],
};

export function getUnitPresets(businessType) {
  return UNIT_PRESETS_BY_TYPE[businessType] || UNIT_PRESETS_BY_TYPE.general;
}

// Header ke liye ek subtle diagonal gradient — flat single color se
// zyada rich/premium lagta hai, bina kisi image/asset ke.
export function getHeaderBackground(theme) {
  return `linear-gradient(135deg, ${theme.primary} 0%, ${theme.primaryDark} 100%)`;
}

// Signup dropdown ke liye list format
export const BUSINESS_TYPE_LIST = Object.entries(BUSINESS_THEMES).map(([id, t]) => ({ id, label: t.label }));

// ============================================================
// MRP / DISCOUNT — ek hi jagah calculate hota hai (admin form
// preview aur customer-facing product cards, dono isi function ko use
// karte hain), taaki kahin bhi mismatch na ho. Kuch bhi store nahi
// hota — hamesha live calculate hota hai mrp aur price se.
// ============================================================
export function getDiscountInfo(mrp, price) {
  const m = Number(mrp), p = Number(price);
  if (!m || m <= p) return null; // MRP nahi hai, ya price MRP se kam nahi — koi discount nahi dikhana
  const pct = Math.round(((m - p) / m) * 100);
  if (pct <= 0) return null;
  return { mrp: m, price: p, pct };
}

// ============================================================
// UNIFIED VARIANT PRICING — ek hi jagah "is variant ki abhi asal
// kimat kya hai" decide hota hai. Yeh function grid card, product
// detail, variant picker, AUR cart/checkout total — sabme use hota
// hai, isliye jo price customer ko dikhta hai wahi charge bhi hota
// hai, kabhi mismatch nahi ho sakta.
//
// Priority: Limited-Time Offer (agar abhi active hai) > MRP Discount > Normal Price.
// Offer expiry KE LIYE koi cron/background job nahi chahiye — "active
// hai ya nahi" hamesha is function ke andar live (`new Date()` se)
// check hota hai, isliye expire hote hi apne aap normal price dikhne
// lagta hai.
// ============================================================
export function getVariantPricing(variant, nowOverride) {
  const price = Number(variant.price);
  const mrp = variant.mrp ? Number(variant.mrp) : null;

  let offerActive = false;
  if (variant.offer_enabled && variant.offer_price != null) {
    const now = nowOverride || new Date();
    const start = variant.offer_starts_at ? new Date(variant.offer_starts_at) : null;
    const end = variant.offer_ends_at ? new Date(variant.offer_ends_at) : null;
    const offerPrice = Number(variant.offer_price);
    offerActive = offerPrice > 0 && offerPrice < price && (!start || now >= start) && (!end || now <= end);
  }

  if (offerActive) {
    const strikePrice = mrp && mrp > price ? mrp : price; // MRP hai to usse strike karo, warna normal price se
    const offerPrice = Number(variant.offer_price);
    const pct = Math.round(((strikePrice - offerPrice) / strikePrice) * 100);
    return { effectivePrice: offerPrice, strikePrice, pct, isLimitedTimeOffer: true };
  }

  const discount = getDiscountInfo(mrp, price);
  if (discount) return { effectivePrice: price, strikePrice: discount.mrp, pct: discount.pct, isLimitedTimeOffer: false };

  return { effectivePrice: price, strikePrice: null, pct: null, isLimitedTimeOffer: false };
}

// Exact expiry date/time customer-friendly format mein — jaise
// "10 Sep, 11:59 PM". IST mein dikhta hai (India ke liye app hai).
export function formatOfferExpiry(isoString) {
  if (!isoString) return "";
  const d = new Date(isoString);
  return d.toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata" });
}

// Countdown ke liye "Xd Xh Xm Xs" jaisa string banata hai. `now` server-
// corrected time hona chahiye (customer ke phone ki galat clock par
// depend nahi karna), taaki expiry sahi waqt par ho.
export function getCountdownParts(endIso, now) {
  const end = new Date(endIso).getTime();
  const diff = end - now.getTime();
  if (diff <= 0) return null; // expire ho chuka
  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return { days, hours, minutes, seconds };
}

// ============================================================
// BUY MORE, SAVE MORE (quantity tiers)
// ============================================================
// tiers format: [{ qty: 2, price: 190 }, { qty: 3, price: 270 }] —
// price yahan TOTAL hai us quantity ke liye, per-piece nahi.
//
// Calculation rule: cart mein jitni quantity hai, usके liye SABSE BADA
// tier dhoondte hain jiska qty us se kam-ya-barabar ho, us tier ka poora
// price laagu karte hain, aur bacha hua (remainder) quantity normal
// per-unit price (MRP/offer already applied) par charge hota hai.
// Example: tiers [{2,190},{3,270}], cart qty 5 → 3-tier (₹270) + 2 units
// normal price par.
export function getQuantityDealPrice(variant, qty) {
  const tiers = Array.isArray(variant.qty_deal_tiers) ? variant.qty_deal_tiers.filter((t) => t.qty > 0 && t.price > 0) : [];
  if (tiers.length === 0) return null;
  const sorted = [...tiers].sort((a, b) => a.qty - b.qty);
  let bestTier = null;
  for (const t of sorted) {
    if (t.qty <= qty) bestTier = t; else break;
  }
  if (!bestTier) return null; // qty abhi sabse chhote tier jitni bhi nahi hai
  const unitPrice = getVariantPricing(variant).effectivePrice;
  const remainder = qty - bestTier.qty;
  const total = bestTier.price + remainder * unitPrice;
  const normalTotal = unitPrice * qty;
  const savings = normalTotal - total;
  return { total, savings: savings > 0 ? Math.round(savings) : 0, tierQty: bestTier.qty, tierPrice: bestTier.price };
}

// Product card par "Buy 3 & Save ₹30" jaisa badge dikhane ke liye —
// sabse bade tier ko "best deal" maan kar uski savings dikhata hai.
export function getBestQuantityDealBadge(variant) {
  const tiers = Array.isArray(variant.qty_deal_tiers) ? variant.qty_deal_tiers.filter((t) => t.qty > 0 && t.price > 0) : [];
  if (tiers.length === 0) return null;
  const sorted = [...tiers].sort((a, b) => b.qty - a.qty);
  const top = sorted[0];
  const unitPrice = getVariantPricing(variant).effectivePrice;
  const savings = Math.round(unitPrice * top.qty - top.price);
  if (savings <= 0) return null;
  return { qty: top.qty, savings };
}

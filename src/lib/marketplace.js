// Marketplace helpers (pure functions — testable)

export const SELLER_CATEGORIES = [
  "Grocery / Kirana", "Clothes", "Footwear", "Toys & Gifts", "Cosmetics", "Electronics & Mobile",
  "Hardware", "Stationery & Books", "Medical", "Home & Kitchen", "Other",
];

// Saubhagya jaise marketplace store ke "departments" = DOS ke shop types (Salon ko chhodkar:
// wo appointment-booking hai, cart/delivery nahi). Customer ke upar ke chips yahi hote hain.
export const DEPARTMENTS = [
  { key: "kirana", name: "Kirana", emoji: "🛒", bt: "kirana" },
  { key: "medical", name: "Medical", emoji: "💊", bt: "medical" },
  { key: "hardware", name: "Hardware", emoji: "🔧", bt: "hardware" },
  { key: "mobile", name: "Mobile & Electronics", emoji: "📱", bt: "mobile" },
  { key: "clothing", name: "Clothing", emoji: "👕", bt: "clothing" },
  { key: "footwear", name: "Footwear", emoji: "👟", bt: "footwear" },
  { key: "stationery", name: "Stationery", emoji: "📚", bt: "stationery" },
  { key: "bakery", name: "Bakery", emoji: "🍰", bt: "bakery" },
  { key: "restaurant", name: "Restaurant & Food", emoji: "🍛", bt: "restaurant" },
  { key: "cosmetics", name: "Cosmetics", emoji: "💄", bt: "cosmetics" },
  { key: "giftstoy", name: "Gifts & Toys", emoji: "🧸", bt: "giftstoy" },
  { key: "vegetables", name: "Vegetables & Fruits", emoji: "🥬", bt: "vegetables" },
  { key: "petfood", name: "Pet Food", emoji: "🐶", bt: "petfood" },
];
export const DEPARTMENT_NAMES = DEPARTMENTS.map((d) => d.name);

// Har department ki tay sub-categories. Seller sirf inme se chunta hai (free text nahi) aur
// customer ko sirf yehi chips dikhte hain — warna har seller apna alag naam likh deta hai
// ("Neem oil", "Rose soap 4N") aur chips ki lambi ganda list ban jaati hai.
export const SUB_CATEGORIES = {
  Kirana: ["Atta, Rice & Dal", "Oil & Ghee", "Masala & Spices", "Sugar, Salt & Tea", "Biscuits", "Snacks & Namkeen", "Beverages", "Packaged Food", "Dairy & Eggs", "Household Cleaning", "Personal Care", "Baby Care"],
  Medical: ["Medicines", "Vitamins & Supplements", "First Aid", "Baby Care", "Health Devices", "Personal Hygiene"],
  Hardware: ["Tools", "Electrical", "Plumbing", "Paint & Brushes", "Fasteners", "Locks & Safety"],
  "Mobile & Electronics": ["Mobiles", "Chargers & Cables", "Earphones & Speakers", "Covers & Guards", "Power Banks", "Small Electronics"],
  Clothing: ["Men", "Women", "Kids", "Innerwear", "Ethnic Wear", "Winter Wear"],
  Footwear: ["Men", "Women", "Kids", "Sandals & Slippers", "Shoes"],
  Stationery: ["Notebooks & Registers", "Pens & Pencils", "School Supplies", "Art & Craft", "Office Supplies", "Books"],
  Bakery: ["Cakes", "Bread & Buns", "Biscuits & Cookies", "Sweets (Mithai)", "Namkeen & Snacks"],
  "Restaurant & Food": ["Meals", "Snacks", "Fast Food", "Beverages", "Desserts"],
  Cosmetics: ["Skin Care", "Hair Care", "Makeup", "Fragrance", "Bath & Body", "Personal Care"],
  "Gifts & Toys": ["Toys", "Games", "Soft Toys", "Gift Items", "Home Decor"],
  "Vegetables & Fruits": ["Vegetables", "Fruits", "Leafy & Herbs"],
  "Pet Food": ["Dog Food", "Cat Food", "Treats", "Accessories", "Grooming & Care"],
};
export const subCategoriesFor = (department) => SUB_CATEGORIES[department] || [];

// Customer chips ka order: marketplace store (jisme seller products hain) me departments ka tay order,
// baaki (purani) categories unke baad. Aam stores ka order bilkul nahi badalta.
export function orderCategories(categories, isMarketplace) {
  if (!isMarketplace) return categories;
  const idx = (c) => { const i = DEPARTMENT_NAMES.indexOf(c); return i === -1 ? 999 : i; };
  return categories.map((c, i) => ({ c, i })).sort((a, b) => idx(a.c) - idx(b.c) || a.i - b.i).map((x) => x.c);
}

export function sellerSignupLink(origin, slug) {
  return `${String(origin || "").replace(/\/+$/, "")}/seller/${slug}`;
}

export function sellerInviteText(storeName, link) {
  return `Sell your products in ${storeName}!\n\nRegister your shop here and we will sell your items to our customers:\n${link}\n\nFree to join ✔ Approval by ${storeName} ✔`;
}

// URL se store slug: "/seller" -> "", "/seller/saubhagya" -> "saubhagya"
export function sellerSlugFromPath(path) {
  const m = String(path || "").replace(/^\/+|\/+$/g, "").match(/^seller(?:\/([^/]+))?$/);
  return m && m[1] ? decodeURIComponent(m[1]).toLowerCase() : "";
}

export function sellerStatusText(status) {
  return ({
    pending: "Waiting for approval",
    approved: "Approved",
    rejected: "Not approved",
    suspended: "Paused",
  })[status] || status;
}

export function validateSellerForm({ shopName, ownerName, phone }) {
  if (String(shopName || "").trim().length < 2) return "Enter your shop name.";
  if (String(ownerName || "").trim().length < 2) return "Enter your name.";
  if (String(phone || "").replace(/\D/g, "").slice(-10).length !== 10) return "Enter a valid 10-digit mobile number.";
  return "";
}

// ---------- Seller product form ----------
export function emptyVariant() {
  return { label: "", unit: "piece", weight_grams: "", mrp: "", price: "", stock: "", offer_enabled: false, offer_price: "", offer_starts_at: "", offer_ends_at: "" };
}

// Variant row ko server ke format me badalta hai; galti ho to { error } deta hai.
export function checkVariantRow(v, multi) {
  const price = Number(v.price);
  if (v.price === "" || isNaN(price) || price <= 0) return "Enter the selling price (more than 0).";
  if (String(v.mrp ?? "").trim() !== "") {
    const mrp = Number(v.mrp);
    if (isNaN(mrp) || mrp <= 0) return "MRP must be a valid number.";
    if (mrp < price) return "Selling price cannot be more than MRP.";
  }
  if (v.stock === "" || v.stock == null || isNaN(Number(v.stock)) || Number(v.stock) < 0) return "Enter the stock (0 or more).";
  if (multi && !String(v.label || "").trim()) return "Give each size a name (like 100 g, 1 kg).";
  if (v.offer_enabled) {
    const op = Number(v.offer_price);
    if (v.offer_price === "" || isNaN(op) || op <= 0 || op >= price) return "Offer price must be less than the selling price.";
    if (v.offer_starts_at && v.offer_ends_at && new Date(v.offer_ends_at) <= new Date(v.offer_starts_at)) return "Offer end time must be after the start time.";
  }
  return "";
}

export function validateSellerProduct({ name, category, variants }) {
  if (String(name || "").trim().length < 2) return "Enter the product name.";
  if (!String(category || "").trim()) return "Choose a category.";
  if (!variants || variants.length === 0) return "Add at least one price.";
  for (const v of variants) { const e = checkVariantRow(v, variants.length > 1); if (e) return e; }
  return "";
}

export function variantsPayload(variants) {
  return variants.map((v) => ({
    ...(v.id ? { id: v.id } : {}),
    label: String(v.label || "").trim() || "Standard",
    unit: String(v.unit || "").trim() || "piece",
    weight_grams: Number(v.weight_grams) > 0 ? Math.round(Number(v.weight_grams)) : null,
    mrp: String(v.mrp ?? "").trim() === "" ? null : Number(v.mrp),
    price: Number(v.price),
    stock: Number(v.stock),
    offer_enabled: !!v.offer_enabled,
    offer_price: v.offer_enabled ? Number(v.offer_price) : null,
    offer_starts_at: v.offer_enabled && v.offer_starts_at ? new Date(v.offer_starts_at).toISOString() : null,
    offer_ends_at: v.offer_enabled && v.offer_ends_at ? new Date(v.offer_ends_at).toISOString() : null,
  }));
}

// DB variant -> form row
export function variantToForm(v) {
  const loc = (iso) => { if (!iso) return ""; const d = new Date(iso); const p = (n) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };
  return {
    id: v.id, label: v.label === "Standard" ? "" : (v.label || ""), unit: v.unit || "piece", weight_grams: v.weight_grams == null ? "" : String(v.weight_grams),
    mrp: v.mrp == null ? "" : String(v.mrp), price: String(v.price ?? ""), stock: String(v.stock ?? ""),
    offer_enabled: !!v.offer_enabled, offer_price: v.offer_price == null ? "" : String(v.offer_price),
    offer_starts_at: loc(v.offer_starts_at), offer_ends_at: loc(v.offer_ends_at),
  };
}

export function savingsText(mrp, price) {
  const m = Number(mrp), p = Number(price);
  if (!m || !p || m <= p) return "";
  return `Save ₹${Math.round((m - p) * 100) / 100} (${Math.round(((m - p) / m) * 100)}%)`;
}

export function productStatus(p) {
  if (p.approval_status === "pending") return { key: "pending", text: "Waiting for approval" };
  if (p.approval_status === "rejected") return { key: "rejected", text: "Not approved" };
  if (p.is_available === false) return { key: "hidden", text: "Hidden" };
  return { key: "live", text: "Live" };
}

// ---------- Customer side: same cheez, kai sellers ----------
const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
export function productGroupKey(p) { return `${norm(p.category)}|${norm(p.brand)}|${norm(p.name)}`; }

// Seller ka naam; seller_id na ho to dukaan khud (Saubhagya) bechti hai
export function sellerLabel(p, storeName) { return p.seller_name || storeName || "Store"; }

// Marketplace me same naam+brand+category ke products (alag sellers) ek card me.
// Sirf tab jab store me koi seller product hai (isMarketplace). Order wahi rehta hai (pehle member ki jagah).
export function groupSellerProducts(products, isMarketplace) {
  if (!isMarketplace) return products.map((p) => ({ type: "single", product: p }));
  const groups = new Map();
  products.forEach((p) => { const k = productGroupKey(p); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(p); });
  const out = [], seen = new Set();
  products.forEach((p) => {
    const k = productGroupKey(p);
    if (seen.has(k)) return;
    seen.add(k);
    const list = groups.get(k);
    out.push(list.length > 1 ? { type: "group", key: k, products: list } : { type: "single", product: p });
  });
  return out;
}

// Group ki sabse kam price (offer ke baad) — priceOf(variant) se
export function groupMinPrice(products, priceOf = (v) => v.price) {
  let min = Infinity;
  products.forEach((p) => (p.variants || []).forEach((v) => { if (v.stock > 0) min = Math.min(min, priceOf(v)); }));
  return min === Infinity ? null : min;
}

// ---------- Seller orders / hisaab ----------
export function money(n) {
  const v = Math.round(Number(n || 0) * 100) / 100;
  return "₹" + (Number.isInteger(v) ? v : v.toFixed(2)).toLocaleString("en-IN");
}

// Order status -> seller ke liye 3 tabs
export function orderBucket(status) {
  if (status === "Delivered") return "delivered";
  if (status === "Cancelled") return "cancelled";
  return "active";
}

export function sellerStatusLabel(status) {
  return ({ New: "New order", Accepted: "Accepted", Preparing: "Packing", Ready: "Ready", "Out for Delivery": "Out for delivery", Delivered: "Delivered", Cancelled: "Cancelled" })[status] || status;
}

export function canPayAmount(amount, balance) {
  const a = Number(amount);
  if (!a || a <= 0) return "Enter an amount more than 0.";
  if (a > Number(balance) + 0.001) return `Amount is more than the balance (${money(balance)}).`;
  return "";
}

// ---- Seller combos ----
// rows: [{ variant_id, qty }], variants: { [id]: { price } }
export function comboRegularTotal(rows, variants) {
  return (rows || []).reduce((sum, r) => sum + (Number(variants?.[r.variant_id]?.price) || 0) * (Number(r.qty) || 0), 0);
}
// Error text (English) ya "" agar sab theek. Server bhi yahi rules lagata hai.
export function validateSellerCombo({ name, price, rows }, variants) {
  if (String(name || "").trim().length < 2) return "Enter the combo name.";
  const list = rows || [];
  if (list.some((r) => !r.variant_id)) return "Choose a product for every row.";
  if (list.length < 2) return "Add at least 2 items to a combo.";
  if (list.length > 10) return "Too many items (max 10).";
  if (new Set(list.map((r) => r.variant_id)).size !== list.length) return "The same item is added twice.";
  if (list.some((r) => !(Number(r.qty) >= 1 && Number(r.qty) <= 99))) return "Quantity must be between 1 and 99.";
  const p = Number(price);
  if (!(p > 0)) return "Enter the combo price.";
  const total = comboRegularTotal(list, variants);
  if (p >= total) return `Combo price must be less than the total of the items (₹${Math.round(total)}).`;
  return "";
}

// WhatsApp group invite link: https://chat.whatsapp.com/<code>  (khaali = link hatao)
export const WA_GROUP_RE = /^https:\/\/chat\.whatsapp\.com\/[A-Za-z0-9_-]{10,60}$/;
export function cleanGroupLink(v) {
  const t = String(v || "").trim().split("?")[0].replace(/\/+$/, "");
  return t;
}
export function groupLinkError(v) {
  const t = cleanGroupLink(v);
  if (!t) return "";
  return WA_GROUP_RE.test(t) ? "" : "Paste the WhatsApp group invite link (it starts with https://chat.whatsapp.com/).";
}

// UPI ID: name@bank
export const UPI_RE = /^[A-Za-z0-9._-]{2,64}@[A-Za-z0-9]{2,32}$/;
export const upiError = (v) => { const t = String(v || "").trim(); return !t || UPI_RE.test(t) ? "" : "Enter a valid UPI ID, like name@bank."; };

// Seller ka hisaab WhatsApp par bhejne layak text
export function statementText({ shopName, storeName, ledger }) {
  const m = (n) => "₹" + Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });
  const lines = [
    `*${shopName}* - account with ${storeName}`,
    `Delivered sales: ${m(ledger.sold_total)} (${ledger.delivered_orders || 0} orders)`,
    `Paid to you: ${m(ledger.paid_total)}`,
    `*Balance to receive: ${m(ledger.balance)}*`,
  ];
  if (Number(ledger.pending_total) > 0) lines.push(`Orders not delivered yet: ${m(ledger.pending_total)}`);
  const pay = (ledger.payouts || []).slice(0, 10);
  if (pay.length) { lines.push("", "Payments received:"); pay.forEach((p) => lines.push(`- ${new Date(p.paid_at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}: ${m(p.amount)}${p.note ? " (" + p.note + ")" : ""}`)); }
  return lines.join("\n");
}

// Marketplace dukaan me jis product ki category 13 departments me nahi hai (jaise owner ne khud "Tooth paste" likha),
// use dukaan ke department (default Kirana) me le aate hain, purani category sub-category ban jati hai.
export function normalizeMarketProducts(products, businessType) {
  if (!Array.isArray(products) || !products.some((p) => p.seller_id)) return products;
  const home = (DEPARTMENTS.find((d) => d.bt === businessType) || DEPARTMENTS[0]).name;
  return products.map((p) => (DEPARTMENT_NAMES.includes(p.category) ? p
    : { ...p, category: home, sub_category: p.sub_category || p.category || null }));
}

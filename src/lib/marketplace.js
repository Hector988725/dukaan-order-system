// Marketplace helpers (pure functions — testable)

export const SELLER_CATEGORIES = [
  "Grocery / Kirana", "Clothes", "Footwear", "Toys & Gifts", "Cosmetics", "Electronics & Mobile",
  "Hardware", "Stationery & Books", "Medical", "Home & Kitchen", "Other",
];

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

import { normalizeMarketProducts, orderCategories, groupSellerProducts, sellerLabel, groupMinPrice, DEPARTMENTS, subCategoriesFor } from "../lib/marketplace";
import React, { useState, useEffect, useMemo, useRef, forwardRef, useImperativeHandle } from "react";
import { brand } from "../lib/brand";
import { readProductParam, findLinkedProduct, productLink, productShareText } from "../lib/shareLinks";
import { Search, ChevronRight, X, Check, MessageCircle, Plus, Minus, Trash2, Loader2, Star, LayoutGrid, Facebook, Instagram, Youtube, MapPin, Share2 } from "lucide-react";
import ScrollArrows from "./ScrollArrows";
import { isWeightDelivery, weightDeliveryFee, orderWeightGrams, formatKg } from "../lib/deliveryWeight";
import { fetchMarketplaceStore, createOrder, fetchCustomerByPhone, upsertCustomerDetails, fetchServerTime, fetchCombos } from "../lib/api";
import { calculateOrderGST, INDIAN_STATES } from "../lib/gst";
import { getTheme, getStoreTheme, getShoppingMode, isBookingCategory, getDiscountInfo, getVariantPricing, getQuantityDealPrice, getBestQuantityDealBadge, formatOfferExpiry, getCountdownParts } from "../lib/theme";
import { OrderTrackingModal } from "./OrderTracking";

import { friendlyError } from "../lib/errors";
import { useLang } from "../lib/i18n";
import LangToggle from "./LangToggle";
import ShareAppButton from "./ShareAppButton";
import ComboDetailModal from "./ComboDetailModal";
import OfferStrip from "./OfferStrip";
import OffersInbox from "./OffersInbox";
import PushToggle from "./PushToggle";
const PENDING_UPI_KEY = "dukaan_pending_upi_checkout";

// Order place hone ke baad uska number is device par (customer ke apne
// phone/browser mein) yaad rakhte hain — taaki agar customer number
// note karna bhool jaaye, to "Track Order" kholte hi apne aap dikh
// jaaye, poora type karne ki zaroorat na pade. Har store ke liye alag
// list, max 5 sabse naye order (koi server/account zaroori nahi).
export function saveTrackPhone(storeId, phone) {
  try { if (phone) localStorage.setItem(`dukaan_track_phone_${storeId}`, String(phone)); } catch (e) { /* ignore */ }
}
export function getTrackPhone(storeId) {
  try { return localStorage.getItem(`dukaan_track_phone_${storeId}`) || ""; } catch (e) { return ""; }
}

export function saveRecentOrder(storeId, orderNumber) {
  try {
    const key = `dukaan_recent_orders_${storeId}`;
    const existing = JSON.parse(localStorage.getItem(key) || "[]");
    const updated = [orderNumber, ...existing.filter((o) => o !== orderNumber)].slice(0, 5);
    localStorage.setItem(key, JSON.stringify(updated));
  } catch (e) {
    // localStorage disabled ho sakta hai (private browsing waghera) —
    // is case mein bhi order place karna fail nahi hona chahiye
  }
}

export function getRecentOrders(storeId) {
  try {
    return JSON.parse(localStorage.getItem(`dukaan_recent_orders_${storeId}`) || "[]");
  } catch (e) {
    return [];
  }
}

// Delivery charge sirf Home Delivery par lagta hai, Pickup par kabhi
// nahi. Agar dukaandar ne "free delivery above ₹X" set kiya hai aur
// cart usse zyada hai, to fee 0 ho jaati hai.
function computeDeliveryFee(store, orderType, cartTotal, noFreeDelivery = false, weight = null) {
  if (orderType === "Pickup" || orderType === "Dine In") return 0;
  // Weight ke hisab se charge (sirf marketplace store jisme owner ne on kiya ho)
  if (weight && isWeightDelivery(weight.cfg)) return weightDeliveryFee(weight.cfg, weight.grams);
  const fee = Number(store.delivery_fee) || 0;
  if (fee <= 0) return 0;
  if (!noFreeDelivery && store.free_delivery_above != null && cartTotal >= Number(store.free_delivery_above)) return 0;
  return fee;
}

// Combo mein jitni baar bundle liya jaa sakta hai, uski limit — har
// underlying variant ke stock se decide hoti hai (jo variant sabse pehle
// khatam ho jayega, wahi bottleneck hai). Isse customer ko combo utni hi
// baar add karne diya jaata hai jitna dukaan ke paas asal mein stock hai.
function getComboMaxQty(combo) {
  const items = combo.combo_items || [];
  if (items.length === 0) return 0;
  return Math.min(...items.map((ci) => Math.floor((ci.variants?.stock ?? 0) / ci.qty)));
}

const CustomerView = forwardRef(function CustomerView({ store, products: rawProducts, onOrderPlaced }, ref) {
  const products = useMemo(() => normalizeMarketProducts(rawProducts, store.business_type), [rawProducts, store.business_type]);
  const { t, lang } = useLang();
  // Restaurant ki table-QR: /dukaan-ka-link?table=5 se aaya customer — table number
  // apne aap bhar jaata hai aur Dine In order hi hota hai.
  const qrTable = useMemo(() => {
    if (store.business_type !== "restaurant") return "";
    try { return (new URLSearchParams(window.location.search).get("table") || "").replace(/[^\w\- ]/g, "").trim().slice(0, 12); } catch { return ""; }
  }, [store.business_type]);
  const theme = getStoreTheme(store);
  const isGalleryMode = getShoppingMode(store.business_type) === "gallery";
  // Salon/Beauty Parlour — services bikte hain, cart/delivery nahi.
  // Poora Add/Buy/Cart/Checkout flow ki jagah ek alag Appointment
  // Booking flow chalta hai (neeche BookingModal). Baaki sab business
  // types ka flow bilkul waisa hi rehta hai jaisa pehle tha.
  const bookingMode = isBookingCategory(store.business_type);
  const [bookingProduct, setBookingProduct] = useState(null); // jis service ka booking flow chal raha hai
  const [bookingConfirmed, setBookingConfirmed] = useState(null);
  const [detailProduct, setDetailProduct] = useState(null);
  const [comboDetailId, setComboDetailId] = useState(null); // combo card par tap -> uski saari cheezein
  const [activeCategory, setActiveCategory] = useState("All");
  const [activeSub, setActiveSub] = useState("All");
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState({}); // variantId -> qty
  // Combo cart alag state mein rakha hai (regular `cart` se mix nahi
  // karte) kyunki combo ki pricing bundle-based hai (₹combo_price per
  // bundle), variant-wise price se bilkul alag calculation.
  const [comboCart, setComboCart] = useState({}); // comboId -> qty
  const [combos, setCombos] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);
  // Header ka Cart 🛒 icon (parent component mein render hota hai,
  // yeh sibling nahi child) isi imperative handle se cart drawer
  // kholta hai — cart state yahin CustomerView ke andar hi rehta hai,
  // baahar kuch lift nahi karna padta.
  useImperativeHandle(ref, () => ({
    openCart: () => setCartOpen(true),
  }));
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  // Marketplace store (jaise Saubhagya): sirf prepaid (UPI) order. Server par bhi yehi rule hai.
  const [marketStore, setMarketStore] = useState(false);
  const [marketCfg, setMarketCfg] = useState(null); // weight-delivery settings
  useEffect(() => {
    let off = false;
    if (store?.slug) fetchMarketplaceStore(store.slug).then((m) => { if (!off && m) { setMarketStore(true); setMarketCfg(m); } }).catch(() => {});
    return () => { off = true; };
  }, [store?.slug]);
  const [orderPlaced, setOrderPlaced] = useState(null);
  const [variantPicker, setVariantPicker] = useState(null);
  const [sellerChooser, setSellerChooser] = useState(null);   // same cheez ke kai sellers: [products]
  const [submitting, setSubmitting] = useState(false);
  const [resumeCheckout, setResumeCheckout] = useState(null);
  const [flyingItems, setFlyingItems] = useState([]);
  const cartButtonRef = useRef(null);
  // Countdown timers customer ke phone ki (possibly galat) local clock
  // par depend nahi karte — ek baar server ka asli time le kar offset
  // nikal lete hain, phir hamesha "Date.now() + offset" ko hi "abhi ka
  // sahi time" maante hain.
  const [serverOffsetMs, setServerOffsetMs] = useState(0);
  useEffect(() => {
    fetchServerTime()
      .then((serverTime) => setServerOffsetMs(serverTime.getTime() - Date.now()))
      .catch(() => {}); // fail ho to bhi app chalti rahe, bas timer thoda local-clock par depend karega
  }, []);

  // Product ka seedha link (?product=<id>): dukaan khulte hi wahi product khul jaye (sirf ek baar)
  const linkedOpened = useRef(false);
  useEffect(() => {
    if (linkedOpened.current || bookingMode) return;
    const id = readProductParam(window.location.search);
    if (!id) { linkedOpened.current = true; return; }
    const p = findLinkedProduct(products, id);
    if (p) { linkedOpened.current = true; setDetailProduct(p); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [products, bookingMode]);

  useEffect(() => {
    fetchCombos(store.id).then(setCombos).catch(() => {}); // fail ho to bhi dukaan chalti rahe, bas combo section nahi dikhega
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store.id]);

  // UPI app khulne ke baad browser page reload/unload kar sakta hai, jisse
  // saara React state (cart, checkoutOpen, form) reset ho jaata hai. Isliye
  // agar pending UPI checkout mila (same store ke liye), to checkout modal
  // ko seedha "Confirm" step par wapas khol dete hain.
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(PENDING_UPI_KEY);
      if (saved) {
        const data = JSON.parse(saved);
        if (data.storeId === store.id) {
          setCart(data.cart || {});
          setComboCart(data.comboCart || {});
          setResumeCheckout(data.form);
          setCartOpen(false);
          setCheckoutOpen(true);
        } else {
          sessionStorage.removeItem(PENDING_UPI_KEY);
        }
      }
    } catch {
      sessionStorage.removeItem(PENDING_UPI_KEY);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Kai mobile browsers par upi:// link tap karne se page reload NAHI hota —
  // browser bas tab ko background mein bhej deta hai aur UPI app se wapas
  // aane par "visibilitychange" fire hota hai (page reload wale case ko
  // upar wala useEffect already handle karta hai). Isliye yahan bhi wahi
  // pending-UPI-checkout check karte hain, taaki dono cases (reload ho ya na
  // ho) mein customer seedha confirmation mode mein wapas aaye — cart ya
  // product list par nahi.
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState !== "visible") return;
      try {
        const saved = sessionStorage.getItem(PENDING_UPI_KEY);
        if (!saved) return;
        const data = JSON.parse(saved);
        if (data.storeId !== store.id) return;
        setResumeCheckout(data.form);
        setCartOpen(false);
        setCheckoutOpen(true);
      } catch {}
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store.id]);

  // BUG FIX: UPI app se "back" button/gesture se wapas aane par (tab-switch
  // se nahi), kuch mobile browsers page ko apni "back-forward cache"
  // (bfcache) se dikha dete hain — ismein page ka bilkul purana JS state
  // wapas aa jaata hai (jaise order place hone se PEHLE wala), bina kisi
  // reload/visibilitychange ke. Isse order place ho chuka hone ke baad
  // bhi purani screen dikhti rehti thi aur naya order place karna atak
  // jaata tha. Fix: jab bhi browser bfcache se page restore kare
  // (`event.persisted === true`), turant asli fresh reload karwa dete
  // hain — taaki state hamesha sahi/latest ho.
  useEffect(() => {
    const handlePageShow = (event) => {
      if (event.persisted) {
        window.location.reload();
      }
    };
    window.addEventListener("pageshow", handlePageShow);
    return () => window.removeEventListener("pageshow", handlePageShow);
  }, []);

  const categories = ["All", ...orderCategories(Array.from(new Set(products.map((p) => p.category))), products.some((p) => p.seller_id))];
  // Sub-category chips (Cosmetics / Gift-Toys): sirf tab jab chuni hui category ke
  // products mein sub_category bhari ho. Purane shops mein yeh row kabhi dikhti hi nahi.
  const subCategories = activeCategory === "All" ? [] :
    Array.from(new Set(products.filter((p) => p.category === activeCategory && p.sub_category).map((p) => p.sub_category)))
      // Marketplace me sirf tay sub-categories ke chips (seller ke free-text naam chips me nahi aate)
      .filter((sc) => !products.some((p) => p.seller_id) || subCategoriesFor(activeCategory).includes(sc));
  const filtered = products.filter(
    (p) => (activeCategory === "All" || p.category === activeCategory)
      && (activeSub === "All" || p.sub_category === activeSub)
      && `${p.name} ${p.brand || ""}`.toLowerCase().includes(search.toLowerCase())
  );

  // Marketplace (Saubhagya): same naam wale products ek card me, customer seller chunta hai
  const isMarketplace = products.some((p) => p.seller_id);
  const prepaidOnly = marketStore || isMarketplace;
  // Marketplace me "All" par sab mix dikhane ke bajaye department tiles; tile dabao to wahi section khulta hai.
  const showDeptTiles = isMarketplace && categories.length > 2 && activeCategory === "All" && !search.trim();
  const allEntries = useMemo(() => groupSellerProducts(filtered, isMarketplace), [filtered, isMarketplace]);
  // Ek page par 40 products — lambi list scroll na karni pade
  const PAGE_SIZE = 40;
  const [page, setPage] = useState(1);
  useEffect(() => { setPage(1); }, [search, activeCategory, activeSub]);
  const totalPages = Math.max(1, Math.ceil(allEntries.length / PAGE_SIZE));
  const curPage = Math.min(page, totalPages);
  const gridEntries = useMemo(() => allEntries.slice((curPage - 1) * PAGE_SIZE, curPage * PAGE_SIZE), [allEntries, curPage]);
  const goPage = (n) => {
    setPage(n);
    const el = document.getElementById("ddemo-products");
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  // Flat lookup: variantId -> { product, variant }
  // useMemo lagaya hai taaki bade catalog/cart (20-100+ items) ke saath
  // search typing ya category switch karne par har render pe recompute na
  // ho — sirf products ya cart actually badalne par hi dobara banega.
  // (Pehle ye har render pe forEach chalata tha, jo bade grocery store ke
  // liye budget phones par typing lag kar sakta tha.)
  const variantIndex = useMemo(() => {
    const idx = {};
    products.forEach((p) => p.variants.forEach((v) => { idx[v.id] = { product: p, variant: v }; }));
    return idx;
  }, [products]);

  const cartItems = useMemo(() => {
    return Object.entries(cart)
      .map(([variantId, qty]) => {
        const entry = variantIndex[variantId];
        if (!entry) return null;
        // getVariantPricing() yahan bhi use karte hain — isliye agar
        // koi Limited-Time Offer abhi active hai (ya expire ho chuka
        // hai), cart/checkout ka total hamesha wahi price use karega jo
        // customer ko display mein dikha tha, kabhi mismatch nahi hoga.
        const pricing = getVariantPricing(entry.variant);
        return {
          ...entry.variant, price: pricing.effectivePrice, isLimitedTimeOffer: pricing.isLimitedTimeOffer,
          productId: entry.product.id, productName: entry.product.name, emoji: entry.product.emoji, image_url: entry.product.image_url || null, qty,
          sellerId: entry.product.seller_id || null, sellerName: entry.product.seller_id ? sellerLabel(entry.product, store.name) : null,
        };
      })
      .filter(Boolean);
  }, [cart, variantIndex]);

  const regularCartTotal = cartItems.reduce((sum, it) => {
    // Buy More Save More: agar is variant ke liye quantity-tiers hain
    // aur cart mein li gayi quantity kisi tier ko match karti hai, to
    // uska special (kam) total use hota hai — warna normal price * qty.
    const deal = getQuantityDealPrice(it, it.qty);
    return sum + (deal ? deal.total : it.price * it.qty);
  }, 0);

  // Combo lookup: comboId -> combo (name, combo_price, combo_items with
  // underlying variants), aur comboCart (comboId -> qty) se cart mein
  // maujood combos ki poori list banate hain.
  const comboIndex = useMemo(() => {
    const idx = {};
    combos.forEach((c) => { idx[c.id] = c; });
    return idx;
  }, [combos]);

  const comboCartItems = useMemo(() => {
    return Object.entries(comboCart)
      .map(([comboId, qty]) => (comboIndex[comboId] ? { ...comboIndex[comboId], qty } : null))
      .filter(Boolean);
  }, [comboCart, comboIndex]);

  const comboCartTotal = comboCartItems.reduce((sum, c) => sum + Number(c.combo_price) * c.qty, 0);

  // cartTotal/cartCount ab regular items + combos dono ko count karte
  // hain — yahi single source of truth checkout, cart drawer, aur
  // floating cart button sab jagah use hota hai.
  const cartTotal = regularCartTotal + comboCartTotal;
  const cartCount = cartItems.reduce((sum, it) => sum + it.qty, 0) + comboCartItems.reduce((sum, c) => sum + c.qty, 0);
  // Weight ke hisab se delivery (marketplace store jisme owner ne on kiya ho)
  const weightDelivery = useMemo(() => {
    if (!marketCfg || !isWeightDelivery(marketCfg)) return null;
    const lines = [
      ...cartItems.map((it) => ({ label: it.label, unit: it.unit, weight_grams: it.weight_grams, qty: it.qty })),
      ...comboCartItems.flatMap((c) => (c.combo_items || []).map((ci) => ({ label: ci.variants?.label, unit: ci.variants?.unit, weight_grams: ci.variants?.weight_grams, qty: (ci.qty || 1) * c.qty }))),
    ];
    return { cfg: marketCfg, grams: orderWeightGrams(lines, marketCfg.delivery_default_item_grams) };
  }, [marketCfg, cartItems, comboCartItems]);

  // ============================================================
  // GST — cart ki har line (amount = discount ke baad wali kimat,
  // strikeAmount = discount se pehle wali) taiyaar karte hain, phir
  // lib/gst.js ka central calculator use karte hain. Cart drawer,
  // checkout summary aur order-payload — teeno yahi se number lete
  // hain, isliye kahin mismatch nahi hota. Store ne GST enable nahi
  // kiya to yeh sab automatically "no-tax" values dete hain.
  // ============================================================
  const gstLines = useMemo(() => {
    const lines = [];
    cartItems.forEach((it) => {
      const base = variantIndex[it.id]?.variant || it;
      const pricing = getVariantPricing(base);
      const deal = getQuantityDealPrice(it, it.qty);
      const amount = deal ? deal.total : it.price * it.qty;
      const strikeAmount = Math.max(amount, (pricing.strikePrice ?? pricing.effectivePrice) * it.qty);
      lines.push({ amount, strikeAmount, gstRate: base.gst_rate || 0 });
    });
    // Combo: combo ki kimat ko uske components mein unki normal-price ke
    // hisaab se baant dete hain, taaki har component apna GST rate le sake.
    comboCartItems.forEach((c) => {
      const comps = (c.combo_items || []).filter((ci) => ci.variants);
      const compsValue = comps.reduce((sum, ci) => sum + Number(ci.variants.price || 0) * ci.qty, 0);
      const comboAmount = Number(c.combo_price) * c.qty;
      comps.forEach((ci) => {
        const share = compsValue > 0 ? (Number(ci.variants.price || 0) * ci.qty) / compsValue : 1 / comps.length;
        lines.push({
          amount: comboAmount * share,
          strikeAmount: Math.max(comboAmount * share, Number(ci.variants.price || 0) * ci.qty * c.qty),
          gstRate: ci.variants.gst_rate || 0,
        });
      });
    });
    return lines;
  }, [cartItems, comboCartItems, variantIndex]);

  const computeGST = (buyerState) => {
    const g = calculateOrderGST({
      items: gstLines,
      priceType: store.gst_price_type,
      gstEnabled: !!store.gst_enabled,
      sellerState: store.gst_state,
      buyerState,
    });
    const subtotalAmount = Math.round(gstLines.reduce((sum, l) => sum + l.strikeAmount, 0) * 100) / 100;
    const discountAmount = Math.max(0, Math.round((subtotalAmount - gstLines.reduce((sum, l) => sum + l.amount, 0)) * 100) / 100);
    return { ...g, subtotalAmount, discountAmount };
  };

  const addToCart = (variantId) => {
    const entry = variantIndex[variantId];
    if (!entry || entry.variant.stock <= 0 || entry.product.is_available === false) return;
    setCart((c) => ({ ...c, [variantId]: (c[variantId] || 0) + 1 }));
  };

  // "Buy" button — "Add" jaisa hi cart mein daalta hai, lekin turant
  // seedha Checkout par le jaata hai (cart drawer khole bina) — jaldi
  // order karne ke liye ek shortcut, jab customer ko bas 1-2 cheezein
  // hi leni hon.
  const buyNow = (variantId) => {
    const entry = variantIndex[variantId];
    if (!entry || entry.variant.stock <= 0 || entry.product.is_available === false) return;
    setCart((c) => ({ ...c, [variantId]: (c[variantId] || 0) + 1 }));
    setCheckoutOpen(true);
  };

  // "Trolley mein saaman daalne" wala physical feel — jis button se "+ Add"
  // dabaya, us jagah se ek chhota clone udkar cart tak jaata hai. Agar
  // yeh pehla item hai (floating cart abhi tak screen par nahi hai, kyunki
  // state update async hai), toh fallback position (screen ke neeche
  // center) use karte hain — cart bar wahi ban raha hoga.
  const triggerFlyToCart = (sourceEl, imageUrl, emoji) => {
    if (!sourceEl) return;
    const startRect = sourceEl.getBoundingClientRect();
    const endRect = cartButtonRef.current?.getBoundingClientRect();
    const startX = startRect.left + startRect.width / 2 - 22;
    const startY = startRect.top + startRect.height / 2 - 22;
    const endX = endRect ? endRect.left + 30 - 22 : window.innerWidth / 2 - 22;
    const endY = endRect ? endRect.top + endRect.height / 2 - 22 : window.innerHeight - 50;
    const id = Date.now() + Math.random();
    setFlyingItems((items) => [...items, { id, startX, startY, endX, endY, imageUrl, emoji }]);
    setTimeout(() => setFlyingItems((items) => items.filter((it) => it.id !== id)), 600);
  };

  const decFromCart = (variantId) => {
    setCart((c) => {
      const newQty = (c[variantId] || 0) - 1;
      const copy = { ...c };
      if (newQty <= 0) delete copy[variantId];
      else copy[variantId] = newQty;
      return copy;
    });
  };
  const removeFromCart = (variantId) => {
    setCart((c) => {
      const copy = { ...c };
      delete copy[variantId];
      return copy;
    });
  };

  const addComboToCart = (comboId) => {
    const combo = comboIndex[comboId];
    if (!combo) return;
    const maxQty = getComboMaxQty(combo);
    setComboCart((c) => {
      const current = c[comboId] || 0;
      if (current >= maxQty) return c; // underlying stock khatam
      return { ...c, [comboId]: current + 1 };
    });
  };
  const decComboFromCart = (comboId) => {
    setComboCart((c) => {
      const newQty = (c[comboId] || 0) - 1;
      const copy = { ...c };
      if (newQty <= 0) delete copy[comboId];
      else copy[comboId] = newQty;
      return copy;
    });
  };
  const removeComboFromCart = (comboId) => {
    setComboCart((c) => {
      const copy = { ...c };
      delete copy[comboId];
      return copy;
    });
  };

  const placeOrder = async (form) => {
    setSubmitting(true);
    try {
      const orderNumber = "ORD" + Math.floor(1000 + Math.random() * 9000);
      const isUpi = form.payment === "UPI";
      const deliveryFee = computeDeliveryFee(store, form.orderType, cartTotal, prepaidOnly, weightDelivery);
      // GST enabled ho to final payable base GST-inclusive/exclusive ke
      // hisaab se nikalta hai; disabled ho to bilkul pehle jaisa cartTotal.
      const gst = computeGST(store.gst_enabled ? (form.customerState || null) : null);
      const orderBase = store.gst_enabled ? gst.finalAmount : cartTotal;
      // Combo ko place_order RPC ke liye uske underlying variants mein
      // "expand" karte hain — har component ek normal item ban jaata hai
      // (price: 0, kyunki combo ka total already `cartTotal` ke through
      // alag se sahi diya ja raha hai). Ismein sirf stock decrement ho
      // jaaye isliye variant_id/qty zaroori hai — place_order khud kabhi
      // combo ke baare mein jaanta hi nahi.
      const comboExpandedItems = comboCartItems.flatMap((c) =>
        (c.combo_items || []).map((ci) => ({
          variant_id: ci.variants?.id,
          name: `${ci.variants?.products?.name || "Item"} (combo: ${c.name})`,
          variant: ci.variants?.label,
          qty: ci.qty * c.qty,
          unit: ci.variants?.unit,
          price: 0,
          ...(c.seller_id ? { combo_id: c.id } : {}),   // seller ke combo ka paisa server order me likhta hai
        }))
      );
      const payload = {
        store_id: store.id,
        order_number: orderNumber,
        customer_name: form.name,
        customer_phone: form.phone,
        address: form.orderType === "Pickup" || form.orderType === "Dine In" ? (form.address || null) : form.address,
        landmark: form.landmark || null,
        pincode: form.orderType === "Pickup" || form.orderType === "Dine In" ? (form.pincode || null) : form.pincode,
        order_type: form.orderType || "Delivery",
        delivery_fee: deliveryFee,
        payment_method: isUpi ? "UPI" : "COD",
        // Payment Status: COD ka matlab paisa delivery ke time milega (kabhi
        // pending nahi hota). UPI ka matlab customer ne pay kiya dawa kiya
        // hai lekin dukaandar ne apne UPI app mein verify nahi kiya — isliye
        // "Pending Verification". Order Status hamesha "New" se shuru hota
        // hai, chahe payment COD ho ya UPI.
        payment_status: isUpi ? "Pending Verification" : "Cash on Delivery",
        status: "New",
        items: [
          ...cartItems.map((it) => ({ variant_id: it.id, name: it.productName, variant: it.label, qty: it.qty, unit: it.unit, price: it.price, mrp: it.mrp || undefined, gst_rate: store.gst_enabled ? (it.gst_rate || 0) : undefined, seller_id: it.sellerId || undefined, seller_name: it.sellerName || undefined, line_total: it.sellerId ? (() => { const d = getQuantityDealPrice(it, it.qty); return d ? d.total : it.price * it.qty; })() : undefined })),
          ...comboExpandedItems,
        ],
        total: orderBase + deliveryFee,
        ...(store.gst_enabled ? {
          customer_state: form.customerState || null,
          discount_amount: gst.discountAmount,
          taxable_amount: gst.taxableAmount,
          cgst_amount: gst.cgstAmount,
          sgst_amount: gst.sgstAmount,
          igst_amount: gst.igstAmount,
        } : {}),
      };
      const saved = await createOrder(payload);
      // Order safal hua — customer ki details save/update karte hain taaki
      // agli baar isi phone number se order karne par khud-ba-khud bhar jaayein.
      // Yeh best-effort hai: agar kisi wajah se fail bhi ho jaaye, order place
      // ho chuka hai, isliye customer ko koi error nahi dikhate.
      //
      // BUG FIX: Pickup order mein address/pincode fields customer se
      // maange hi nahi jaate (khaali rehte hain) — pehle yeh khaali values
      // seedha save ho jaati thi, jisse agar customer ne pehle kabhi
      // Delivery order kiya ho (address already saved), toh Pickup order
      // karte hi uska saved address blank se overwrite ho jaata tha. Ab
      // Pickup order ke waqt address/landmark/pincode ko bilkul touch
      // nahi karte — jo pehle se saved hai wahi surakshit rehta hai.
      try {
        const isPickupOrder = form.orderType === "Pickup" || form.orderType === "Dine In";
        await upsertCustomerDetails(store.id, {
          phone: form.phone,
          name: form.name,
          address: isPickupOrder ? undefined : form.address,
          landmark: isPickupOrder ? undefined : form.landmark,
          pincode: isPickupOrder ? undefined : form.pincode,
        });
      } catch (saveErr) {
        console.warn("Customer details save nahi ho payi:", saveErr);
      }
      sessionStorage.removeItem(PENDING_UPI_KEY);
      saveRecentOrder(store.id, saved.order_number);
      saveTrackPhone(store.id, form.phone);
      setOrderPlaced(saved);
      setCart({});
      setComboCart({});
      setCheckoutOpen(false);
      setCartOpen(false);
      onOrderPlaced?.();
    } catch (e) {
      alert(t("Order could not be saved: ") + friendlyError(e, lang));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ position: "relative", maxWidth: "900px", margin: "0 auto" }}>
      {/* Zepto/Blinkit-style micro-animations: floating cart "bump" jab item
          add/remove ho, aur add-button ka press-feedback. key={cartCount} par
          floating cart button ko niche remount kiya gaya hai jisse animation
          har baar count badalne par replay ho jaaye. */}
      <style>{`
        @keyframes ddemoCartBump {
          0% { transform: scale(1); }
          35% { transform: scale(1.06); }
          100% { transform: scale(1); }
        }
        .ddemo-cart-bump { animation: ddemoCartBump 0.28s cubic-bezier(0.34, 1.56, 0.64, 1); }
        .ddemo-add-btn { transition: transform 0.12s ease; }
        .ddemo-add-btn:active { transform: scale(0.92); }
        /* "Trolley mein daala" — item click-point se udkar cart tak jaata
           hai, ghumte-ghumte chhota hokar fade ho jaata hai (asli cheez
           uthakar trolley mein daalne jaisa physical feel). */
        @keyframes ddemoFlyToCart {
          0% { transform: translate(var(--x1), var(--y1)) scale(1) rotate(0deg); opacity: 1; }
          65% { opacity: 1; }
          100% { transform: translate(var(--x2), var(--y2)) scale(0.25) rotate(25deg); opacity: 0; }
        }
        .ddemo-fly-item {
          position: fixed; top: 0; left: 0; width: 44px; height: 44px; border-radius: 10px;
          overflow: hidden; z-index: 200; pointer-events: none; box-shadow: 0 4px 14px rgba(0,0,0,0.25);
          animation: ddemoFlyToCart 0.55s cubic-bezier(0.3, 0, 0.6, 1) forwards;
        }
      `}</style>
      {/* Chalti hui SALE patti — sirf tab jab koi offer/combo chal raha ho */}
      <OfferStrip products={products} combos={combos} onTap={() => { const el = document.getElementById(combos.length ? "ddemo-combos" : "ddemo-products"); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); }} />
      <OffersInbox store={store} products={products} combos={combos} onOpenCombo={(id) => setComboDetailId(id)} onOpenProduct={(id) => { const p = products.find((x) => x.id === id); if (p) setDetailProduct(p); }} />
      {/* Search + categories */}
      <div style={{ padding: "16px 18px 0" }}>
        <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: "8px" }}><LangToggle /></div>
        {qrTable && (
          <div style={{ background: "#FBE9E7", color: "#8A1F1F", borderRadius: "10px", padding: "10px 12px", marginBottom: "10px", fontSize: "12.5px", fontWeight: 700, lineHeight: 1.4 }}>
            🍽️ {t("Table")} {qrTable} — {t("your food will be served at your table")}
          </div>
        )}
        <div style={{ display: "flex", alignItems: "center", gap: "10px", background: "white", border: "1px solid #E3DECF", borderRadius: "11px", padding: "10px 14px" }}>
          <Search size={16} color="#8B8576" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("Search products...")}
            style={{ border: "none", outline: "none", fontSize: "13.5px", width: "100%", background: "transparent", fontFamily: "inherit" }}
          />
        </div>
        {/* Category chips — Google Images ke "Gehu / Flour / Aashirwad" jaisa:
            har chip ka apna gol thumbnail (product photo ya emoji) + naam
            neeche, sirf plain text pill nahi. */}
        <ScrollArrows style={{ gap: "10px", padding: "14px 2px 6px" }}>
          {categories.map((cat) => {
            const active = cat === activeCategory;
            const rep = cat === "All" ? null : products.find((p) => p.category === cat);
            return (
              <button
                key={cat}
                onClick={() => { setActiveCategory(cat); setActiveSub("All"); }}
                className="ddemo-btn"
                style={{
                  display: "flex", flexDirection: "column", alignItems: "center", gap: "5px",
                  padding: "7px 10px 8px", borderRadius: "14px", flexShrink: 0, cursor: "pointer",
                  border: active ? `1.5px solid ${theme.primary}` : "1px solid #E3DECF",
                  background: active ? "#F3ECDC" : "white",
                }}
              >
                <div style={{
                  width: 44, height: 44, borderRadius: "50%", overflow: "hidden", flexShrink: 0,
                  display: "flex", alignItems: "center", justifyContent: "center",
                  background: rep?.image_url ? undefined : "linear-gradient(135deg, #F3ECDC 0%, #E9DFC0 100%)",
                  border: active ? `2px solid ${theme.accent}` : "1px solid #E3DECF",
                }}>
                  {cat === "All"
                    ? <LayoutGrid size={18} color={theme.primary} />
                    : rep?.image_url
                      ? <img src={rep.image_url} alt={cat} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                      : <span style={{ fontSize: "20px" }}>{rep?.emoji || "🛒"}</span>
                  }
                </div>
                <span style={{ fontSize: "11px", fontWeight: active ? 700 : 600, color: active ? theme.primary : "#5C5747", whiteSpace: "nowrap" }}>{cat === "All" ? t("All") : cat}</span>
              </button>
            );
          })}
        </ScrollArrows>
        {subCategories.length > 0 && (
          <ScrollArrows style={{ gap: "6px", padding: "4px 2px 4px" }}>
            {["All", ...subCategories].map((sc) => {
              const on = sc === activeSub;
              return (
                <button key={sc} onClick={() => setActiveSub(sc)} style={{ whiteSpace: "nowrap", flexShrink: 0, cursor: "pointer", fontSize: "11.5px", fontWeight: 700, borderRadius: "999px", padding: "6px 12px", border: on ? `1.5px solid ${theme.primary}` : "1px solid #E3DECF", background: on ? theme.primary : "white", color: on ? "white" : "#5C5747" }}>{sc === "All" ? t("All") : sc}</button>
              );
            })}
          </ScrollArrows>
        )}
      </div>

      {/* Combo Deals — alag-alag products ko ek fixed bundle price par
          bechne wale offers, horizontal-scroll strip mein category
          chips jaisa hi feel deta hai. Sirf tab dikhta hai jab dukaandar
          ne kam se kam ek active combo banaya ho. */}
      {combos.length > 0 && (
        <div id="ddemo-combos" style={{ padding: "6px 18px 4px", scrollMarginTop: "8px" }}>
          <div style={{ fontSize: "13px", fontWeight: 700, marginBottom: "10px", fontFamily: "'Fraunces', serif" }}>{t("🔥 Combo Deals")}</div>
          <ScrollArrows style={{ gap: "10px", paddingBottom: "6px" }}>
            {combos.map((combo) => (
              <ComboCard
                key={combo.id}
                combo={combo}
                qty={comboCart[combo.id] || 0}
                onAdd={() => addComboToCart(combo.id)}
                onDec={() => decComboFromCart(combo.id)}
                onOpen={() => setComboDetailId(combo.id)}
                theme={theme}
              />
            ))}
          </ScrollArrows>
        </div>
      )}

      {/* Product grid — masonry-style: photo apna natural aspect ratio leta hai
          (chhota/bada), aur "Featured" products bade/taller dikhte hain.
          Ismein purana bug repeat nahi ho raha: photo + no-photo dono states
          ab bhi ek jaisi "photo tile" design follow karte hain (gradient +
          bada emoji), sirf height/aspect deliberately alag hai taaki grid
          Pinterest jaisa saaf-sundar dikhe. */}
      {showDeptTiles && (
        <div id="ddemo-products" style={{ padding: "8px 18px 90px" }}>
          <div style={{ fontSize: "13px", fontWeight: 700, marginBottom: "10px", fontFamily: "'Fraunces', serif" }}>{t("Shop by department")}</div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
            {categories.filter((c) => c !== "All").map((cat) => {
              const n = products.filter((p) => p.category === cat).length;
              const emoji = (DEPARTMENTS.find((d) => d.name === cat) || {}).emoji || "🛍️";
              return (
                <button key={cat} onClick={() => { setActiveCategory(cat); setActiveSub("All"); window.scrollTo({ top: 0, behavior: "smooth" }); }}
                  style={{ background: "white", border: "1px solid #E3DECF", borderRadius: "14px", padding: "16px 10px", cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", gap: "6px", fontFamily: "inherit" }}>
                  <span style={{ fontSize: "30px", lineHeight: 1 }}>{emoji}</span>
                  <span style={{ fontSize: "13px", fontWeight: 700, color: theme.primary, textAlign: "center" }}>{cat}</span>
                  <span style={{ fontSize: "11px", color: "#8B8576" }}>{n} {t("items")}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
      {/* Products: ek page par 40. Ads ab upar banner wali jagah (App.jsx) me dikhte hain (alag-alag ad) */}
      {!showDeptTiles && (() => {
        // Har STRIP_EVERY products ke baad doosri category ke products ki swipe-line.
        // Search ya booking mode me nahi; sirf tab jab doosri category ke products hon.
        const STRIP_EVERY = 8;
        const otherCats = categories.filter((c) => c !== "All" && c !== activeCategory);
        const showStrips = activeCategory !== "All" && !search.trim() && !bookingMode && activeSub === "All" && otherCats.length > 0;
        const chunks = [];
        for (let f = 0; f < PAGE_SIZE; f += STRIP_EVERY) chunks.push([f, Math.min(f + STRIP_EVERY, PAGE_SIZE)]);
        const lastCi = chunks.length - 1;
        const renderEntry = (entry, idx) => entry.type === "group" ? (
          <SellerGroupCard key={entry.key} products={entry.products} theme={theme} onOpen={() => setSellerChooser(entry.products)} />
        ) : (
          <ProductCard
            key={entry.product.id}
            product={entry.product}
            soldBy={isMarketplace ? sellerLabel(entry.product, store.name) : null}
            idx={idx}
            theme={theme}
            isGalleryMode={isGalleryMode}
            bookingMode={bookingMode}
            onBookNow={setBookingProduct}
            cart={cart}
            addToCart={addToCart}
            decFromCart={decFromCart}
            onBuyNow={buyNow}
            triggerFlyToCart={triggerFlyToCart}
            setDetailProduct={setDetailProduct}
            setVariantPicker={setVariantPicker}
            serverOffsetMs={serverOffsetMs}
          />
        );
        return chunks.map(([from, to], ci) => {
          const part = gridEntries.slice(from, to);
          if (ci > 0 && part.length === 0) return null;
          const isLastPart = to >= gridEntries.length || ci === lastCi;
          const stripCat = showStrips && part.length > 0 ? otherCats[ci % otherCats.length] : null;
          const stripItems = stripCat ? products.filter((p) => p.category === stripCat && p.is_available !== false && p.variants.some((v) => v.stock > 0)).filter((p, i, a) => a.findIndex((q) => q.name.trim().toLowerCase() === p.name.trim().toLowerCase()) === i).slice(0, 12) : [];
          const showStrip = stripItems.length > 0;
          return (
            <React.Fragment key={ci}>
              <div id={ci === 0 ? "ddemo-products" : undefined} className="ddemo-masonry" style={{ padding: isLastPart && !showStrip ? (totalPages > 1 ? "8px 18px 16px" : "8px 18px 90px") : "8px 18px 8px" }}>
                {ci === 0 && filtered.length === 0 && (
                  <div style={{ textAlign: "center", padding: "40px 0", color: "#8B8576", fontSize: "13px" }}>
                    {t("No products found.")}
                  </div>
                )}
                {part.map((entry, i) => renderEntry(entry, from + i))}
              </div>
              {showStrip && (
                <div style={isLastPart ? { paddingBottom: totalPages > 1 ? 8 : 82 } : undefined}>
                  <CrossCategoryStrip
                    category={stripCat}
                    items={stripItems}
                    theme={theme}
                    onOpen={setDetailProduct}
                    onSeeAll={() => { setActiveCategory(stripCat); setActiveSub("All"); window.scrollTo({ top: 0, behavior: "smooth" }); }}
                  />
                </div>
              )}
            </React.Fragment>
          );
        });
      })()}
      {!showDeptTiles && totalPages > 1 && (
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "12px", padding: "0 18px 90px" }}>
          <button onClick={() => goPage(curPage - 1)} disabled={curPage <= 1} style={{ padding: "9px 16px", borderRadius: "10px", border: "1px solid #E3DECF", background: "white", fontSize: "13px", fontWeight: 700, cursor: "pointer", opacity: curPage <= 1 ? 0.4 : 1, color: theme.primary }}>← {t("Previous")}</button>
          <span style={{ fontSize: "12.5px", color: "#5C5747", fontWeight: 600 }}>{curPage} / {totalPages}</span>
          <button onClick={() => goPage(curPage + 1)} disabled={curPage >= totalPages} style={{ padding: "9px 16px", borderRadius: "10px", border: "none", background: theme.primary, color: "white", fontSize: "13px", fontWeight: 700, cursor: "pointer", opacity: curPage >= totalPages ? 0.4 : 1 }}>{t("Next")} →</button>
        </div>
      )}

      {/* Location — Address text ke saath ek "Get Directions" button.
          Agar dukaandar ne exact Google Maps link di hai to wahi use
          hoti hai, warna Address text se hi ek approximate maps-search
          link ban jaata hai — dono situation mein customer ko dukaan
          tak pahunchne mein madad milti hai. */}
      {(store.maps_link || store.address) && (
        <div style={{ padding: "18px 18px 4px", textAlign: "center" }}>
          {store.address && <div style={{ fontSize: "11.5px", color: "#5C5747", marginBottom: "10px", lineHeight: 1.5 }}>📍 {store.address}</div>}
          <a
            href={store.maps_link || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(store.address)}`}
            target="_blank" rel="noreferrer"
            style={{ display: "inline-flex", alignItems: "center", gap: "6px", background: theme.primary, color: "white", fontWeight: 700, fontSize: "12px", borderRadius: "999px", padding: "9px 18px", textDecoration: "none" }}
          >
            <MapPin size={14} /> {t("Get Directions")}
          </a>
        </div>
      )}

      {/* Social links footer — sirf woh icon dikhta hai jiski link
          dukaandar ne Store Settings mein bhari hai. Koi bhi link na ho
          to yeh poora block hi nahi dikhta. */}
      {(store.facebook_url || store.instagram_url || store.youtube_url || store.gmb_url) && (
        <div style={{ padding: "6px 18px 24px", textAlign: "center", borderTop: "1px solid #E3DECF", marginTop: "-4px" }}>
          <div style={{ fontSize: "10.5px", fontWeight: 700, color: "#8B8576", letterSpacing: "0.5px", margin: "14px 0 10px" }}>{t("FOLLOW US")}</div>
          <div style={{ display: "flex", justifyContent: "center", gap: "10px" }}>
            {store.facebook_url && (
              <a href={store.facebook_url} target="_blank" rel="noreferrer" style={{ width: 36, height: 36, borderRadius: "50%", background: "#1877F2", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <Facebook size={16} color="white" fill="white" />
              </a>
            )}
            {store.instagram_url && (
              <a href={store.instagram_url} target="_blank" rel="noreferrer" style={{ width: 36, height: 36, borderRadius: "50%", background: "linear-gradient(45deg, #F58529, #DD2A7B, #8134AF, #515BD4)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <Instagram size={16} color="white" />
              </a>
            )}
            {store.youtube_url && (
              <a href={store.youtube_url} target="_blank" rel="noreferrer" style={{ width: 36, height: 36, borderRadius: "50%", background: "#FF0000", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <Youtube size={16} color="white" fill="white" />
              </a>
            )}
            {store.gmb_url && (
              <a href={store.gmb_url} target="_blank" rel="noreferrer" title={t("Find us on Google")} style={{ width: 36, height: 36, borderRadius: "50%", background: "#4285F4", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <MapPin size={16} color="white" />
              </a>
            )}
          </div>
        </div>
      )}

      {/* Customer ya koi bhi visitor ye app kisi dusre dukaandar ko bhej sake. */}
      <div style={{ paddingBottom: "26px" }}>
        <ShareAppButton audience="customer" lang={lang} />
      </div>

      {sellerChooser && !bookingMode && (
        <SellerChooserModal products={sellerChooser} storeName={store.name} cart={cart} addToCart={addToCart} decFromCart={decFromCart} theme={theme} onClose={() => setSellerChooser(null)} triggerFlyToCart={triggerFlyToCart} cartCount={cartCount} cartTotal={cartTotal} onGoToCart={() => { setSellerChooser(null); setCartOpen(true); }} />
      )}
      {variantPicker && !bookingMode && (
        <VariantPickerModal product={variantPicker} cart={cart} addToCart={addToCart} decFromCart={decFromCart} theme={theme} onClose={() => setVariantPicker(null)} triggerFlyToCart={triggerFlyToCart} cartCount={cartCount} cartTotal={cartTotal} onGoToCart={() => { setVariantPicker(null); setDetailProduct(null); setCartOpen(true); }} />
      )}

      {comboDetailId && comboIndex[comboDetailId] && !bookingMode && (
        <ComboDetailModal
          combo={comboIndex[comboDetailId]}
          qty={comboCart[comboDetailId] || 0}
          maxQty={getComboMaxQty(comboIndex[comboDetailId])}
          onAdd={() => addComboToCart(comboDetailId)}
          onDec={() => decComboFromCart(comboDetailId)}
          onClose={() => setComboDetailId(null)}
          onGoToCart={() => { setComboDetailId(null); setDetailProduct(null); setVariantPicker(null); setCartOpen(true); }}
          theme={theme}
        />
      )}

      {detailProduct && !bookingMode && (
        <ProductDetailModal shopSlug={store.slug} shopName={store.name} product={detailProduct} cart={cart} addToCart={addToCart} decFromCart={decFromCart} onBuyNow={(vid) => { setDetailProduct(null); buyNow(vid); }} theme={theme} onClose={() => setDetailProduct(null)} triggerFlyToCart={triggerFlyToCart} cartCount={cartCount} cartTotal={cartTotal} onGoToCart={() => { setDetailProduct(null); setVariantPicker(null); setCartOpen(true); }} />
      )}

      {/* Salon/Beauty Parlour — cart/checkout ki jagah seedha Appointment
          Booking flow. Cart drawer, floating cart bar, checkout — inme
          se koi bhi bookingMode mein kabhi render hi nahi hota. */}
      {!bookingMode && cartCount > 0 && !cartOpen && (
        <button key={cartCount} ref={cartButtonRef} onClick={() => setCartOpen(true)} className="ddemo-btn ddemo-cart-bump" style={floatingCartStyle(theme)}>
          <span style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 700, fontSize: "13.5px" }}>
            {/* Trolley preview — jo items abhi "trolley" mein hain unki
                chhoti thumbnails (max 3), jaisa mall trolley mein saaman
                dikhta hai upar se jhaankte hue. */}
            <span style={{ display: "flex", alignItems: "center" }}>
              {cartItems.slice(0, 3).map((it, i) => (
                <span key={it.id} style={{
                  width: 22, height: 22, borderRadius: "50%", overflow: "hidden", flexShrink: 0,
                  border: "1.5px solid white", marginLeft: i === 0 ? 0 : -8, background: "white",
                  display: "flex", alignItems: "center", justifyContent: "center", fontSize: "11px",
                }}>
                  {it.image_url ? <img src={it.image_url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : (it.emoji || "📦")}
                </span>
              ))}
            </span>
            🛒 {cartCount} {cartCount > 1 ? t("items") : t("item")}
          </span>
          <span style={{ display: "flex", alignItems: "center", gap: "6px", fontWeight: 700, fontSize: "13.5px" }}>
            ₹{cartTotal} <ChevronRight size={15} />
          </span>
        </button>
      )}

      {/* "Trolley mein daala" animation layer — poore page ke upar fixed,
          click se nahi rukta (pointerEvents none) */}
      {flyingItems.map((item) => (
        <div
          key={item.id}
          className="ddemo-fly-item"
          style={{ "--x1": `${item.startX}px`, "--y1": `${item.startY}px`, "--x2": `${item.endX}px`, "--y2": `${item.endY}px` }}
        >
          {item.imageUrl
            ? <img src={item.imageUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            : <span style={{ fontSize: "22px", display: "flex", alignItems: "center", justifyContent: "center", width: "100%", height: "100%", background: "white" }}>{item.emoji || "📦"}</span>
          }
        </div>
      ))}

      {!bookingMode && cartOpen && (
        <CartDrawer
          cartItems={cartItems}
          comboCartItems={comboCartItems}
          cartTotal={cartTotal}
          gstSummary={store.gst_enabled ? computeGST(null) : null}
          onClose={() => setCartOpen(false)}
          onRemove={removeFromCart}
          onRemoveCombo={removeComboFromCart}
          onCheckout={() => { setCartOpen(false); setCheckoutOpen(true); }}
        />
      )}

      {!bookingMode && checkoutOpen && (
        <CheckoutModal weightDelivery={weightDelivery} prepaidOnly={prepaidOnly} qrTable={qrTable} store={store} cartTotal={cartTotal} computeGST={computeGST} submitting={submitting} resumeData={resumeCheckout} cart={cart} comboCart={comboCart} onClose={() => { setCheckoutOpen(false); sessionStorage.removeItem(PENDING_UPI_KEY); }} onSubmit={placeOrder} />
      )}

      {!bookingMode && orderPlaced && (
        <OrderConfirmedModal order={orderPlaced} storeName={store.name} whatsapp={store.whatsapp_number} theme={theme} store={store} onClose={() => setOrderPlaced(null)} />
      )}

      {bookingMode && bookingProduct && (
        <BookingModal
          store={store}
          product={bookingProduct}
          theme={theme}
          onClose={() => setBookingProduct(null)}
          onBooked={(booking) => { setBookingProduct(null); setBookingConfirmed(booking); onOrderPlaced?.(); }}
        />
      )}

      {bookingMode && bookingConfirmed && (
        <BookingConfirmedModal booking={bookingConfirmed} storeName={store.name} whatsapp={store.whatsapp_number} theme={theme} onClose={() => setBookingConfirmed(null)} />
      )}
    </div>
  );
});

export default CustomerView;

// ============================================================
// APPOINTMENT BOOKING — Salon/Beauty Parlour
// ============================================================
// Store ke opens_at/closes_at (agar auto-hours set hai) se 30-minute
// slots banata hai. Agar timings set nahi hain, ek sensible default
// range (9 AM – 8 PM) use karta hai.
function generateTimeSlots(store) {
  const toMinutes = (t) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
  const startMin = store.auto_hours_enabled && store.opens_at ? toMinutes(store.opens_at) : 9 * 60;
  const endMin = store.auto_hours_enabled && store.closes_at ? toMinutes(store.closes_at) : 20 * 60;
  const slots = [];
  for (let m = startMin; m < endMin; m += 30) {
    const h24 = Math.floor(m / 60), min = m % 60;
    const ampm = h24 >= 12 ? "PM" : "AM";
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    slots.push(`${h12}:${String(min).padStart(2, "0")} ${ampm}`);
  }
  return slots;
}

function BookingModal({ store, product, theme, onClose, onBooked }) {
  const hasMultipleServices = product.variants.length > 1;
  const [step, setStep] = useState(hasMultipleServices ? "service" : "date");
  const [service, setService] = useState(hasMultipleServices ? null : product.variants[0]);
  const [date, setDate] = useState("");
  const [slot, setSlot] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [payment, setPayment] = useState("Pay at Salon");
  const [upiConfirmed, setUpiConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const slots = useMemo(() => generateTimeSlots(store), [store]);
  const todayStr = new Date().toISOString().slice(0, 10);
  const maxDateObj = new Date();
  maxDateObj.setDate(maxDateObj.getDate() + 45);
  const maxDateStr = maxDateObj.toISOString().slice(0, 10);

  // GST (agar store ne enable kiya ho) — walk-in/local booking maani jaati
  // hai, isliye CGST+SGST (same state). Central calculator hi use hota hai.
  const gst = service
    ? calculateOrderGST({
        items: [{ amount: service.price, gstRate: service.gst_rate || 0 }],
        priceType: store.gst_price_type, gstEnabled: !!store.gst_enabled, sellerState: store.gst_state, buyerState: null,
      })
    : null;
  const payable = service ? (store.gst_enabled && gst ? gst.finalAmount : service.price) : 0;

  const upiId = store?.upi_id || "";
  const upiLink = upiId && service
    ? `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(store.name)}&am=${payable}&cu=INR&tn=${encodeURIComponent("Booking - " + product.name)}`
    : "";
  const qrImageUrl = upiLink ? `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(upiLink)}` : "";

  const steps = ["date", "slot", "details", "payment"];
  if (hasMultipleServices) steps.unshift("service");
  const stepIdx = steps.indexOf(step);
  const goBack = () => { if (stepIdx > 0) setStep(steps[stepIdx - 1]); else onClose(); };
  const goNext = () => { if (stepIdx < steps.length - 1) setStep(steps[stepIdx + 1]); };

  const detailsValid = name.trim() && phone.replace(/\D/g, "").length >= 10;
  const canConfirm = payment === "Pay at Salon" || (payment === "UPI" && (upiConfirmed || !upiId));

  const handleConfirm = async () => {
    setSubmitting(true);
    setError("");
    try {
      const orderNumber = "APT" + Math.floor(1000 + Math.random() * 9000);
      const payload = {
        store_id: store.id,
        order_number: orderNumber,
        customer_name: name.trim(),
        customer_phone: phone.trim(),
        address: null,
        landmark: null,
        pincode: null,
        order_type: "Appointment",
        delivery_fee: 0,
        payment_method: payment === "UPI" ? "UPI" : "COD",
        payment_status: payment === "UPI" ? "Pending Verification" : "Cash on Delivery",
        status: "New",
        items: [{ variant_id: service.id, name: product.name, variant: service.label, qty: 1, unit: service.unit, price: service.price }],
        total: payable,
        booking_date: date,
        booking_slot: slot,
        ...(store.gst_enabled && gst ? {
          taxable_amount: gst.taxableAmount,
          cgst_amount: gst.cgstAmount,
          sgst_amount: gst.sgstAmount,
          igst_amount: gst.igstAmount,
        } : {}),
      };
      const saved = await createOrder(payload);
      saveRecentOrder(store.id, saved.order_number);
      saveTrackPhone(store.id, phone.trim());
      onBooked({ ...saved, service_name: product.name, service_label: service.label, payment_choice: payment });
    } catch (e) {
      setError(friendlyError(e) || "Booking nahi ho payi, dobara try karein.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.45)", display: "flex", alignItems: "flex-end", justifyContent: "center", zIndex: 60 }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: "white", borderRadius: "18px 18px 0 0", width: "100%", maxWidth: "480px", maxHeight: "88vh", overflowY: "auto" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "16px 18px", borderBottom: "1px solid #E3DECF", position: "sticky", top: 0, background: "white" }}>
          <button onClick={goBack} style={{ border: "none", background: "transparent", cursor: "pointer", color: "#5C5747", fontSize: "13px", fontWeight: 700 }}>← Back</button>
          <div style={{ fontWeight: 700, fontSize: "14.5px", fontFamily: "'Fraunces', serif" }}>Book Appointment</div>
          <button onClick={onClose} style={{ border: "none", background: "transparent", cursor: "pointer", color: "#5C5747" }}><X size={18} /></button>
        </div>

        <div style={{ padding: "18px" }}>
          <div style={{ fontSize: "11.5px", color: "#8B8576", marginBottom: "14px" }}>{product.name}{service ? ` — ${service.label !== "Standard" ? service.label + " — " : ""}₹${service.price}` : ""}</div>

          {step === "service" && (
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              <div style={{ fontSize: "12.5px", fontWeight: 700, marginBottom: "2px" }}>Choose a service</div>
              {product.variants.map((v) => (
                <button key={v.id} onClick={() => { setService(v); goNext(); }} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", border: "1px solid #E3DECF", background: "white", borderRadius: "10px", padding: "12px 14px", cursor: "pointer", textAlign: "left" }}>
                  <span style={{ fontSize: "13px", fontWeight: 600 }}>{v.label}</span>
                  <span style={{ fontSize: "13px", fontWeight: 700, color: theme.primary }}>₹{v.price}</span>
                </button>
              ))}
            </div>
          )}

          {step === "date" && (
            <div>
              <div style={{ fontSize: "12.5px", fontWeight: 700, marginBottom: "8px" }}>Select a date</div>
              <input type="date" value={date} min={todayStr} max={maxDateStr} onChange={(e) => setDate(e.target.value)} style={{ width: "100%", border: "1px solid #E3DECF", borderRadius: "9px", padding: "12px", fontSize: "14px", outline: "none", fontFamily: "inherit" }} />
              <button onClick={goNext} disabled={!date} style={{ width: "100%", marginTop: "16px", background: date ? theme.primary : "#D8D2BF", color: "white", border: "none", borderRadius: "9px", padding: "12px 0", fontWeight: 700, fontSize: "13.5px", cursor: date ? "pointer" : "not-allowed" }}>
                Continue
              </button>
            </div>
          )}

          {step === "slot" && (
            <div>
              <div style={{ fontSize: "12.5px", fontWeight: 700, marginBottom: "8px" }}>Select a time slot</div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "8px" }}>
                {slots.map((s) => (
                  <button key={s} onClick={() => setSlot(s)} style={{
                    border: slot === s ? `1.5px solid ${theme.primary}` : "1px solid #E3DECF",
                    background: slot === s ? brand.tint : "white",
                    color: slot === s ? theme.primary : "#3A3729",
                    borderRadius: "8px", padding: "9px 0", fontSize: "12px", fontWeight: 700, cursor: "pointer",
                  }}>
                    {s}
                  </button>
                ))}
              </div>
              <button onClick={goNext} disabled={!slot} style={{ width: "100%", marginTop: "16px", background: slot ? theme.primary : "#D8D2BF", color: "white", border: "none", borderRadius: "9px", padding: "12px 0", fontWeight: 700, fontSize: "13.5px", cursor: slot ? "pointer" : "not-allowed" }}>
                Continue
              </button>
            </div>
          )}

          {step === "details" && (
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              <div style={{ fontSize: "12.5px", fontWeight: 700, marginBottom: "-2px" }}>Your details</div>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your Name" style={{ border: "1px solid #E3DECF", borderRadius: "9px", padding: "11px 12px", fontSize: "13.5px", outline: "none", fontFamily: "inherit" }} />
              <input value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))} placeholder="Mobile Number" type="tel" style={{ border: "1px solid #E3DECF", borderRadius: "9px", padding: "11px 12px", fontSize: "13.5px", outline: "none", fontFamily: "inherit" }} />
              <button onClick={goNext} disabled={!detailsValid} style={{ width: "100%", marginTop: "6px", background: detailsValid ? theme.primary : "#D8D2BF", color: "white", border: "none", borderRadius: "9px", padding: "12px 0", fontWeight: 700, fontSize: "13.5px", cursor: detailsValid ? "pointer" : "not-allowed" }}>
                Continue
              </button>
            </div>
          )}

          {step === "payment" && (
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              {store.gst_enabled && gst && gst.gstAmount > 0 && (
                <div style={{ background: "#F7F5F0", borderRadius: "9px", padding: "10px 12px", fontSize: "12px", color: "#5C5747", display: "flex", flexDirection: "column", gap: "3px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between" }}><span>Taxable Amount</span><span>₹{gst.taxableAmount}</span></div>
                  {gst.cgstAmount > 0 && <div style={{ display: "flex", justifyContent: "space-between" }}><span>CGST</span><span>₹{gst.cgstAmount}</span></div>}
                  {gst.sgstAmount > 0 && <div style={{ display: "flex", justifyContent: "space-between" }}><span>SGST</span><span>₹{gst.sgstAmount}</span></div>}
                  <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700, color: "#1A1A1A" }}><span>Total</span><span>₹{payable}</span></div>
                </div>
              )}
              <div style={{ fontSize: "12.5px", fontWeight: 700, marginBottom: "-2px" }}>Payment option</div>
              <div style={{ display: "flex", gap: "8px" }}>
                {["Pay at Salon", "UPI"].map((p) => (
                  <button key={p} onClick={() => { setPayment(p); setUpiConfirmed(false); }} style={{
                    flex: 1, padding: "10px 0", borderRadius: "9px",
                    border: payment === p ? `1.5px solid ${theme.primary}` : "1px solid #E3DECF",
                    background: payment === p ? brand.tint : "white",
                    color: payment === p ? theme.primary : "#5C5747", fontWeight: 700, fontSize: "12.5px", cursor: "pointer",
                  }}>
                    {p === "UPI" ? "Pay via UPI" : p}
                  </button>
                ))}
              </div>

              {payment === "UPI" && upiId && !upiConfirmed && (
                <div style={{ textAlign: "center", background: "#F7F5F0", borderRadius: "10px", padding: "14px" }}>
                  <img src={qrImageUrl} alt="UPI QR" style={{ width: "150px", height: "150px", borderRadius: "8px" }} />
                  <div style={{ fontSize: "12px", color: "#5C5747", marginTop: "8px" }}>Scan or tap below to pay ₹{payable}</div>
                  <a href={upiLink} onClick={() => setUpiConfirmed(false)} style={{ display: "block", marginTop: "10px", background: theme.primary, color: "white", fontWeight: 700, fontSize: "12.5px", borderRadius: "8px", padding: "10px 0", textDecoration: "none" }}>
                    Pay via UPI
                  </a>
                  <button onClick={() => setUpiConfirmed(true)} style={{ marginTop: "8px", width: "100%", background: "transparent", border: "1px solid #E3DECF", borderRadius: "8px", padding: "9px 0", fontSize: "12px", fontWeight: 700, color: "#5C5747", cursor: "pointer" }}>
                    I've Paid
                  </button>
                </div>
              )}
              {payment === "UPI" && upiId && upiConfirmed && (
                <div style={{ fontSize: "12px", color: brand.primary, fontWeight: 700, background: brand.tint, borderRadius: "8px", padding: "10px 12px" }}>
                  ✓ Payment noted — the salon will verify and confirm your booking.
                </div>
              )}
              {payment === "UPI" && !upiId && (
                <div style={{ fontSize: "12px", color: "#B3261E" }}>This salon hasn't set up UPI yet. Please choose "Pay at Salon".</div>
              )}

              {error && <div style={{ color: "#B3261E", fontSize: "12px" }}>{error}</div>}

              <button onClick={handleConfirm} disabled={!canConfirm || submitting} style={{ width: "100%", marginTop: "6px", background: canConfirm ? theme.primary : "#D8D2BF", color: "white", border: "none", borderRadius: "9px", padding: "13px 0", fontWeight: 700, fontSize: "13.5px", cursor: canConfirm ? "pointer" : "not-allowed" }}>
                {submitting ? "Confirming..." : "Confirm Booking"}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function BookingConfirmedModal({ booking, storeName, whatsapp, theme, onClose }) {
  const waText = encodeURIComponent(`Hi! I've booked an appointment (${booking.order_number}) for ${booking.service_name} on ${booking.booking_date} at ${booking.booking_slot}. Please confirm.`);
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 70 }}>
      <div style={{ background: "white", borderRadius: "16px", width: "100%", maxWidth: "360px", padding: "26px 22px", margin: "20px", textAlign: "center" }}>
        <div style={{ width: 54, height: 54, borderRadius: "50%", background: brand.tint, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 14px" }}>
          <Check size={26} color={theme?.primary || brand.primary} />
        </div>
        <div style={{ fontFamily: "'Fraunces', serif", fontWeight: 700, fontSize: "17px", marginBottom: "14px" }}>Booking Confirmed!</div>

        <div style={{ background: "#F7F5F0", borderRadius: "10px", padding: "14px", textAlign: "left", fontSize: "12.5px", display: "flex", flexDirection: "column", gap: "6px", marginBottom: "14px" }}>
          <Row label="Salon" value={storeName} />
          <Row label="Service" value={`${booking.service_name}${booking.service_label && booking.service_label !== "Standard" ? " — " + booking.service_label : ""}`} />
          <Row label="Date" value={booking.booking_date} />
          <Row label="Time" value={booking.booking_slot} />
          <Row label="Name" value={booking.customer_name} />
          <Row label="Mobile" value={booking.customer_phone} />
          {booking.taxable_amount != null && (Number(booking.cgst_amount) + Number(booking.sgst_amount) + Number(booking.igst_amount)) > 0 && (
            <>
              <Row label="Taxable Amount" value={`₹${booking.taxable_amount}`} />
              {Number(booking.cgst_amount) > 0 && <Row label="CGST" value={`₹${booking.cgst_amount}`} />}
              {Number(booking.sgst_amount) > 0 && <Row label="SGST" value={`₹${booking.sgst_amount}`} />}
              {Number(booking.igst_amount) > 0 && <Row label="IGST" value={`₹${booking.igst_amount}`} />}
              <Row label="Total" value={`₹${booking.total}`} />
            </>
          )}
          <Row label="Payment" value={booking.payment_choice === "UPI" ? "Paid via UPI (pending verification)" : "Pay at Salon"} />
          <Row label="Booking ID" value={booking.order_number} />
        </div>

        <a href={`https://wa.me/${whatsapp}?text=${waText}`} target="_blank" rel="noreferrer" style={{ display: "flex", alignItems: "center", gap: "10px", textAlign: "left", marginBottom: "10px", background: "#F7F5F0", borderRadius: "10px", padding: "12px", textDecoration: "none" }}>
          <div style={{ width: 30, height: 30, borderRadius: "50%", background: "#25D366", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
            <MessageCircle size={16} color="white" />
          </div>
          <div style={{ fontSize: "11.5px", color: "#3A3729", lineHeight: 1.4 }}>
            Tap to send this booking to <b>{storeName}</b> on WhatsApp.
          </div>
        </a>

        <button onClick={onClose} className="ddemo-btn" style={{ width: "100%", background: theme?.primary || brand.primary, color: "white", fontWeight: 700, fontSize: "13.5px", border: "none", borderRadius: "9px", padding: "11px 0", cursor: "pointer" }}>
          Done
        </button>
      </div>
    </div>
  );
}

function Row({ label, value }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", gap: "10px" }}>
      <span style={{ color: "#8B8576" }}>{label}</span>
      <span style={{ fontWeight: 700, textAlign: "right" }}>{value}</span>
    </div>
  );
}

// ============================================================
// PRODUCT CARD — apna alag component hai (poore grid se nikaal ke)
// taaki har card apna khud ka live countdown chala sake (React hooks
// ek loop ke andar seedha nahi chal sakte, isliye extraction zaroori
// thi).
// ============================================================
// ============================================================
// COMBO CARD — horizontal-scroll strip mein ek combo ki tile.
// ============================================================
function ComboCard({ combo, qty, onAdd, onDec, onOpen, theme }) {
  const { t, lang } = useLang();
  const maxQty = getComboMaxQty(combo);
  const soldOut = maxQty <= 0;
  const itemsLabel = (combo.combo_items || []).map((ci) => ci.variants?.products?.name).filter(Boolean).join(" + ");

  return (
    <div
      role="button" tabIndex={0} aria-label={combo.name} onClick={onOpen}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOpen && onOpen(); } }}
      style={{ flexShrink: 0, width: "150px", background: "white", border: "1px solid #E3DECF", borderRadius: "12px", overflow: "hidden", cursor: "pointer" }}>
      <div style={{ width: "100%", height: "96px", background: combo.image_url ? undefined : "linear-gradient(135deg, #F3ECDC 0%, #E9DFC0 100%)", display: "flex", alignItems: "center", justifyContent: "center" }}>
        {combo.image_url
          ? <img src={combo.image_url} alt={combo.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          : <span style={{ fontSize: "30px" }}>🎁</span>
        }
      </div>
      <div style={{ padding: "8px 10px 10px" }}>
        <div style={{ fontWeight: 700, fontSize: "12.5px", marginBottom: "2px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{combo.name}</div>
        <div style={{ fontSize: "10px", color: "#8B8576", marginBottom: "2px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{itemsLabel}</div>
        {combo.seller_name && <div style={{ fontSize: "9.5px", color: "#8B8576", marginBottom: "2px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t("Sold by")} {combo.seller_name}</div>}
        <div style={{ fontSize: "10px", fontWeight: 800, color: theme.primary, marginBottom: "6px" }}>{t("See all items ›")}</div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <span style={{ fontWeight: 800, fontSize: "13.5px", color: theme.primary }}>₹{combo.combo_price}</span>
          {soldOut ? (
            <span style={{ fontSize: "10px", color: "#B3261E", fontWeight: 700 }}>{t("Sold Out")}</span>
          ) : qty === 0 ? (
            <button onClick={(e) => { e.stopPropagation(); onAdd(); }} className="ddemo-add-btn" style={{ background: theme.primary, color: "white", border: "none", borderRadius: "7px", padding: "5px 12px", fontSize: "11.5px", fontWeight: 700, cursor: "pointer" }}>{t("Add")}</button>
          ) : (
            <div style={{ display: "flex", alignItems: "center", gap: "6px", background: theme.primary, borderRadius: "7px", padding: "3px 6px" }}>
              <button onClick={(e) => { e.stopPropagation(); onDec(); }} style={{ background: "none", border: "none", color: "white", cursor: "pointer", display: "flex", padding: 0 }}><Minus size={13} /></button>
              <span style={{ color: "white", fontWeight: 700, fontSize: "12px", minWidth: "12px", textAlign: "center" }}>{qty}</span>
              <button onClick={(e) => { e.stopPropagation(); onAdd(); }} disabled={qty >= maxQty} style={{ background: "none", border: "none", color: "white", cursor: qty >= maxQty ? "not-allowed" : "pointer", opacity: qty >= maxQty ? 0.5 : 1, display: "flex", padding: 0 }}><Plus size={13} /></button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// Products ke beech ki swipe-line: doosri category ke products, right-to-left scroll.
function CrossCategoryStrip({ category, items, theme, onOpen, onSeeAll }) {
  const { t } = useLang();
  return (
    <div style={{ margin: "6px 0 14px", padding: "12px 0 12px 18px", background: `linear-gradient(180deg, ${theme.primary}14, ${theme.primary}08)`, borderTop: `2px solid ${theme.primary}`, borderBottom: `1px solid ${theme.primary}33` }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", paddingRight: 18, marginBottom: 9 }}>
        <div style={{ fontWeight: 800, fontSize: "14px", color: theme.primary }}>✨ {category}</div>
        <button onClick={onSeeAll} style={{ background: "none", border: "none", color: theme.primary, fontWeight: 700, fontSize: "12px", cursor: "pointer", padding: 0 }}>{t("See all")} →</button>
      </div>
      <div style={{ display: "flex", gap: 10, overflowX: "auto", scrollSnapType: "x proximity", paddingRight: 18, paddingBottom: 4, WebkitOverflowScrolling: "touch", scrollbarWidth: "none" }}>
        {items.map((p) => {
          const minPrice = Math.min(...p.variants.map((v) => v.price));
          return (
            <div key={p.id} onClick={() => onOpen(p)} style={{ flex: "0 0 124px", scrollSnapAlign: "start", background: "white", border: "1px solid #E3DECF", borderRadius: 12, overflow: "hidden", cursor: "pointer" }}>
              <div style={{ width: "100%", height: 100, background: "linear-gradient(135deg,#F3ECDC,#E9DFC0)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                {p.image_url ? <img src={p.image_url} alt={p.name} loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <span style={{ fontSize: 38 }}>{p.emoji || "📦"}</span>}
              </div>
              <div style={{ padding: "7px 9px 9px" }}>
                <div style={{ fontSize: "12px", fontWeight: 600, lineHeight: 1.25, height: 30, overflow: "hidden" }}>{p.name}</div>
                <div style={{ fontSize: "12.5px", fontWeight: 800, color: theme.primary, marginTop: 3 }}>{p.variants.length > 1 ? `${t("From")} ` : ""}₹{minPrice}</div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ProductCard({ product: p, soldBy, idx, theme, isGalleryMode, bookingMode, onBookNow, cart, addToCart, decFromCart, onBuyNow, triggerFlyToCart, setDetailProduct, setVariantPicker, serverOffsetMs }) {
  const { t, lang } = useLang();
  const totalStock = p.variants.reduce((s, v) => s + v.stock, 0);
  // "Available: No" (dukaandar ne band kiya) ko bhi out-of-stock jaisa dikhate hain
  const outOfStock = totalStock <= 0 || p.is_available === false;
  const prices = p.variants.map((v) => v.price);
  const minPrice = Math.min(...prices), maxPrice = Math.max(...prices);
  const singleVariant = p.variants.length === 1;
  const onlyVariant = singleVariant ? p.variants[0] : null;
  const qtyDealBadge = singleVariant ? getBestQuantityDealBadge(onlyVariant) : null;
  const qtyInCart = singleVariant ? cart[onlyVariant.id] || 0 : 0;

  // Live countdown — har second tick karta hai, aur jaise hi time
  // khatam hota hai "offer khatam ho gaya" state khud-ba-khud ban jaati
  // hai (kuch manually reset karne ki zaroorat nahi — agli baar
  // getVariantPricing() khud "offer active nahi hai" bata dega).
  const [nowTick, setNowTick] = useState(() => new Date(Date.now() + serverOffsetMs));
  const hasOfferWindow = singleVariant && onlyVariant.offer_enabled && onlyVariant.offer_ends_at;
  useEffect(() => {
    if (!hasOfferWindow) return;
    const interval = setInterval(() => setNowTick(new Date(Date.now() + serverOffsetMs)), 1000);
    return () => clearInterval(interval);
  }, [hasOfferWindow, serverOffsetMs]);

  const pricing = singleVariant ? getVariantPricing(onlyVariant, nowTick) : null;
  const countdown = pricing?.isLimitedTimeOffer ? getCountdownParts(onlyVariant.offer_ends_at, nowTick) : null;

  // Buy More Save More ka exact tier detail (spec ke example "Buy 5 →
  // ₹45" jaisa — per-piece price us tier par).
  const qtyDealDetail = singleVariant && Array.isArray(onlyVariant.qty_deal_tiers) && onlyVariant.qty_deal_tiers.length > 0
    ? [...onlyVariant.qty_deal_tiers].sort((a, b) => b.qty - a.qty)[0]
    : null;
  const qtyDealPerPiece = qtyDealDetail ? Math.round(qtyDealDetail.price / qtyDealDetail.qty) : null;

  // Photo hai to natural aspect-ratio leta hai (masonry variety khud
  // ban jaati hai). Photo nahi hai to fallback tile ki height product
  // index ke hisaab se 3 tiers mein deterministically vary hoti hai
  // (taaki saare no-photo products ek jaisi boring height ke na dikhein).
  const fallbackTiers = [120, 165, 145];
  const fallbackHeight = fallbackTiers[idx % fallbackTiers.length];
  const imageBoxStyle = p.image_url
    ? { width: "100%", display: "block" }
    : { width: "100%", height: p.featured ? 210 : fallbackHeight, display: "flex", alignItems: "center", justifyContent: "center" };

  return (
    <div
      className="ddemo-card ddemo-fade-in ddemo-masonry-item"
      style={{ position: "relative", background: "white", border: "1px solid #E3DECF", borderRadius: "13px", padding: "0 0 13px", opacity: outOfStock ? 0.6 : 1, overflow: "hidden", cursor: isGalleryMode ? "pointer" : "default" }}
      onClick={isGalleryMode ? () => setDetailProduct(p) : undefined}
    >
      {p.featured && (
        <div style={{ position: "absolute", top: "8px", left: "8px", zIndex: 1, display: "flex", alignItems: "center", gap: "3px", background: theme.accent, color: brand.dark, fontSize: "10px", fontWeight: 800, padding: "3px 8px", borderRadius: "999px" }}>
          <Star size={10} fill={brand.dark} /> {t("Featured")}
        </div>
      )}
      <div style={{
        ...imageBoxStyle,
        background: p.image_url ? undefined : "linear-gradient(135deg, #F3ECDC 0%, #E9DFC0 100%)",
        cursor: !isGalleryMode ? "pointer" : undefined,
      }}
        // Gallery-mode mein poora card hi "Dekhein" ka kaam karta hai
        // (upar card-level onClick already hai). Quick-mode (Kirana/
        // Medical/etc) mein pehle photo par click karne se kuch nahi
        // hota tha — ab yahan bhi photo tap karte hi detail-screen
        // khulti hai, Add/Buy buttons alag hi rehte hain (unpe click
        // karne se detail nahi khulti).
        onClick={!isGalleryMode && !bookingMode ? (e) => { e.stopPropagation(); setDetailProduct(p); } : undefined}
      >
        {p.image_url
          ? <img src={p.image_url} alt={p.name} style={{ width: "100%", height: p.featured ? "260px" : "auto", objectFit: "cover", display: "block" }} />
          : <span style={{ fontSize: p.featured ? "60px" : "42px", lineHeight: 1 }}>{p.emoji || "📦"}</span>
        }
      </div>
      <div style={{ padding: "8px 13px 0", display: "flex", flexDirection: "column", gap: "8px" }}>
      <div>
        {p.brand && <div style={{ fontSize: "10px", fontWeight: 700, color: "#8B8576", textTransform: "uppercase", letterSpacing: "0.3px" }}>{p.brand}</div>}
        <div style={{ fontWeight: 600, fontSize: "13px", lineHeight: 1.3 }}>{p.name}</div>
        {soldBy && <div style={{ fontSize: "10.5px", color: "#8B8576", marginTop: "1px" }}>{t("Sold by")} <b style={{ color: "#5C5747" }}>{soldBy}</b></div>}

        {/* Limited-Time Offer block — header, exact expiry, aur live countdown */}
        {pricing?.isLimitedTimeOffer && (
          <div style={{ marginTop: "3px", background: "#FDECEA", border: "1px solid #F3C6C1", borderRadius: "7px", padding: "5px 7px" }}>
            <div style={{ fontSize: "10px", fontWeight: 800, color: "#B3261E" }}>{t("🔥 Limited-Time Offer")}</div>
            <div style={{ fontSize: "9px", color: "#8B5A5A", marginTop: "1px" }}>{t("Offer ends:")} {formatOfferExpiry(onlyVariant.offer_ends_at)}</div>
            {countdown && (
              <div style={{ fontSize: "10.5px", fontWeight: 800, color: "#B3261E", marginTop: "2px", fontVariantNumeric: "tabular-nums" }}>
                {t("Ends in:")} {String(countdown.days).padStart(2, "0")}d {String(countdown.hours).padStart(2, "0")}h {String(countdown.minutes).padStart(2, "0")}m {String(countdown.seconds).padStart(2, "0")}s
              </div>
            )}
          </div>
        )}

        {singleVariant && pricing?.strikePrice ? (
          <div style={{ marginTop: "4px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
              <span style={{ fontSize: "11px", color: "#A89F87", textDecoration: "line-through" }}>₹{pricing.strikePrice}</span>
              <span style={{ fontSize: "12.5px", fontWeight: 700, color: "#1A1A1A" }}>₹{pricing.effectivePrice}</span>
              <span style={{ fontSize: "10px", fontWeight: 800, color: "#178C42", background: "#E7F5EA", padding: "1px 6px", borderRadius: "5px" }}>{pricing.pct}{t("% OFF")}</span>
            </div>
          </div>
        ) : (
          <div style={{ fontSize: "11.5px", color: "#8B8576", marginTop: "2px" }}>
            {singleVariant ? `₹${onlyVariant.price} / ${onlyVariant.unit}` : minPrice === maxPrice ? `₹${minPrice}` : `₹${minPrice}–${maxPrice}`}
            {!singleVariant && <span style={{ color: "#A89F87" }}> · {p.variants.length} {t("options")}</span>}
          </div>
        )}

        {/* Buy More Save More block — header + exact tier + savings, sab
            card par hi visible, "Dekhein" khole bina. */}
        {qtyDealBadge && qtyDealDetail && (
          <div style={{ marginTop: "4px", background: "#F5FAF6", border: "1px solid #D4E4D9", borderRadius: "7px", padding: "5px 7px" }}>
            <div style={{ fontSize: "10px", fontWeight: 800, color: brand.primary }}>{t("📦 Buy More, Save More")}</div>
            <div style={{ display: "flex", alignItems: "center", gap: "5px", flexWrap: "wrap", marginTop: "1px" }}>
              <span style={{ fontSize: "10.5px", fontWeight: 700, color: brand.primary }}>{t("Buy")} {qtyDealDetail.qty} → ₹{qtyDealPerPiece}/{onlyVariant.unit}</span>
              <span style={{ fontSize: "9.5px", color: "#A89F87", textDecoration: "line-through" }}>₹{Math.round(pricing?.effectivePrice || onlyVariant.price)}</span>
              <span style={{ fontSize: "9.5px", fontWeight: 800, color: "#178C42", background: "#E7F5EA", padding: "1px 5px", borderRadius: "5px" }}>{t("Save")} ₹{qtyDealBadge.savings}</span>
            </div>
          </div>
        )}
      </div>

      {bookingMode ? (
        // Salon/Beauty Parlour — Add/Buy/Cart ki jagah seedha Book Now.
        // Stock yahan sirf DB-structural wajah se hai (services default
        // 9999 stock ke saath banti hain), isliye "Out of Stock" yahan
        // practically kabhi nahi aata jab tak dukaandar khud 0 na kar de.
        outOfStock ? (
          <div style={{ fontSize: "11px", fontWeight: 700, color: "#B3261E", background: "#FDECEA", borderRadius: "7px", padding: "6px 0", textAlign: "center" }}>
            {t("Currently Unavailable")}
          </div>
        ) : (
          <button onClick={() => onBookNow(p)} className="ddemo-btn" style={{ background: theme.primary, color: "white", border: "none", borderRadius: "8px", fontSize: "12.5px", fontWeight: 700, padding: "8px 0", cursor: "pointer" }}>
            {t("Book Now")}
          </button>
        )
      ) : isGalleryMode ? (
        // Gallery-mode (Kapde/Footwear/Mobile jaise types) mein
        // seedha grid se Add nahi hota — pehle photo/description/
        // size dekhna zaroori hai, isliye poora card hi "Dekhein"
        // ka kaam karta hai (onClick upar poore card pe hai).
        outOfStock ? (
          <div style={{ fontSize: "11px", fontWeight: 700, color: "#B3261E", background: "#FDECEA", borderRadius: "7px", padding: "6px 0", textAlign: "center" }}>
            {t("Out of Stock")}
          </div>
        ) : (
          <div style={{ fontSize: "11.5px", fontWeight: 700, color: theme.primary, display: "flex", alignItems: "center", gap: "4px" }}>
            {t("View")} <ChevronRight size={13} />
          </div>
        )
      ) : outOfStock ? (
        <div style={{ fontSize: "11px", fontWeight: 700, color: "#B3261E", background: "#FDECEA", borderRadius: "7px", padding: "6px 0", textAlign: "center" }}>
          {t("Out of Stock")}
        </div>
      ) : singleVariant ? (
        qtyInCart === 0 ? (
          <div style={{ display: "flex", gap: "6px" }}>
            <button onClick={(e) => { addToCart(onlyVariant.id); triggerFlyToCart(e.currentTarget, p.image_url, p.emoji); }} className="ddemo-btn ddemo-add-btn" style={{ ...btnOutline(theme), flex: 1 }}>{t("+ Add")}</button>
            <button onClick={() => onBuyNow(onlyVariant.id)} className="ddemo-btn" style={{ flex: 1, background: theme.primary, color: "white", border: "none", borderRadius: "8px", fontSize: "12.5px", fontWeight: 700, padding: "7px 0", cursor: "pointer" }}>{t("Buy")}</button>
          </div>
        ) : (
          <QtyStepper qty={qtyInCart} onInc={() => addToCart(onlyVariant.id)} onDec={() => decFromCart(onlyVariant.id)} />
        )
      ) : (
        <button onClick={() => setVariantPicker(p)} className="ddemo-btn" style={{ ...btnOutline(theme), display: "flex", alignItems: "center", justifyContent: "center", gap: "5px" }}>
          {t("Choose Option")} <ChevronRight size={13} />
        </button>
      )}
      </div>
    </div>
  );
}

function QtyStepper({ qty, onInc, onDec }) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", background: brand.primary, borderRadius: "8px", padding: "4px" }}>
      <button onClick={onDec} className="ddemo-btn ddemo-add-btn" style={stepperBtn}><Minus size={13} /></button>
      <span style={{ color: "white", fontWeight: 700, fontSize: "13px" }}>{qty}</span>
      <button onClick={onInc} className="ddemo-btn ddemo-add-btn" style={stepperBtn}><Plus size={13} /></button>
    </div>
  );
}

// Gallery-mode products (Kapde/Footwear/Mobile) mein poora card isse
// kholta hai. Quick-mode products (Kirana/Medical/etc) mein sirf photo
// par tap karne se yeh khulta hai — Add/Buy buttons alag hi rehte hain.
function ProductDetailModal({ shopSlug, shopName, product, cart, addToCart, decFromCart, onBuyNow, theme, onClose, triggerFlyToCart, cartCount, cartTotal, onGoToCart }) {
  const { t, lang } = useLang();
  const [activePhoto, setActivePhoto] = useState(0);
  const photos = product.image_urls && product.image_urls.length > 0
    ? product.image_urls
    : (product.image_url ? [product.image_url] : []);

  return (
    <div style={{ ...overlayBottomStyle, alignItems: "flex-end" }}>
      <div style={{ background: "white", borderRadius: "16px 16px 0 0", width: "100%", maxWidth: "480px", maxHeight: "88vh", margin: "0 auto", display: "flex", flexDirection: "column" }}>
        <div style={{ overflowY: "auto", flex: 1 }}>
        <div style={{ position: "relative", background: "#F3ECDC" }}>
          {photos.length > 0 ? (
            // Pehle fixed height (280px) + "contain" tha — agar photo ka
            // apna aspect-ratio alag hota, upar-neeche cream letterbox
            // dikhta tha jo background jaisa hi color hone ki wajah se
            // "photo upar se kati hui hai" jaisa lagta tha. Ab photo apni
            // natural height leti hai (poori width, koi crop nahi, koi
            // letterbox-confusion nahi) — bas bahut lambi photo ho to
            // maxHeight cap lag jaata hai.
            <img src={photos[activePhoto]} alt={product.name} style={{ width: "100%", maxHeight: "360px", height: "auto", objectFit: "contain", display: "block", margin: "0 auto" }} />
          ) : (
            <div style={{ width: "100%", height: "220px", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <span style={{ fontSize: "64px" }}>{product.emoji || "📦"}</span>
            </div>
          )}
          {photos.length > 1 && (
            <div style={{ position: "absolute", bottom: "10px", left: 0, right: 0, display: "flex", justifyContent: "center", gap: "6px" }}>
              {photos.map((_, i) => (
                <button key={i} onClick={() => setActivePhoto(i)} style={{ width: i === activePhoto ? 16 : 6, height: 6, borderRadius: "999px", border: "none", padding: 0, cursor: "pointer", background: i === activePhoto ? "white" : "rgba(255,255,255,0.55)", transition: "width 0.2s ease" }} />
              ))}
            </div>
          )}
          <button
            onClick={async () => {
              const url = productLink(window.location.origin, shopSlug, product.id);
              const text = productShareText(shopName, product, url);
              try {
                if (navigator.share) await navigator.share({ title: product.name, text });
                else window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank");
              } catch { /* share cancel — koi error nahi */ }
            }}
            aria-label="Share"
            style={{ position: "absolute", top: "10px", right: "48px", width: 30, height: 30, borderRadius: "50%", background: "rgba(0,0,0,0.5)", border: "none", color: "white", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}
          ><Share2 size={15} /></button>
          <button onClick={onClose} style={{ position: "absolute", top: "10px", right: "10px", width: 30, height: 30, borderRadius: "50%", background: "rgba(0,0,0,0.5)", border: "none", color: "white", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
            <X size={16} />
          </button>
          {photos.length > 1 && (
            <div style={{ position: "absolute", top: "10px", left: "10px", background: "rgba(0,0,0,0.5)", color: "white", fontSize: "10.5px", fontWeight: 700, padding: "3px 8px", borderRadius: "999px" }}>
              {activePhoto + 1}/{photos.length}
            </div>
          )}
          {/* Thumbnail strip — tap karke photo switch karein */}
          {photos.length > 1 && (
            <div style={{ display: "flex", gap: "6px", padding: "8px 12px", overflowX: "auto", background: "white" }}>
              {photos.map((url, i) => (
                <button key={i} onClick={() => setActivePhoto(i)} style={{ padding: 0, border: i === activePhoto ? `2px solid ${theme.primary}` : "1px solid #E3DECF", borderRadius: "7px", overflow: "hidden", width: 44, height: 44, flexShrink: 0, cursor: "pointer" }}>
                  <img src={url} alt={`thumb-${i}`} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                </button>
              ))}
            </div>
          )}
        </div>

        <div style={{ padding: "16px" }}>
          {product.brand && <div style={{ fontSize: "11.5px", fontWeight: 700, color: "#8B8576", letterSpacing: "0.3px", textTransform: "uppercase", marginBottom: "2px" }}>{product.brand}</div>}
          <div style={{ fontFamily: "'Fraunces', serif", fontWeight: 700, fontSize: "18px" }}>{product.name}</div>
          {product.age_group && <div style={{ display: "inline-block", marginTop: "6px", fontSize: "11px", fontWeight: 700, color: theme.primary, background: "#F3ECDC", borderRadius: "999px", padding: "3px 10px" }}>{t("Age:")} {product.age_group}</div>}
          {product.description && (
            <div style={{ fontSize: "12.5px", color: "#1A1A1A", marginTop: "8px", lineHeight: 1.55 }}>{product.description}</div>
          )}

          <div style={{ marginTop: "16px", display: "flex", flexDirection: "column", gap: "8px" }}>
            {product.variants.map((v) => {
              const qty = cart[v.id] || 0;
              const out = v.stock <= 0 || product.is_available === false;
              const vPricing = getVariantPricing(v);
              const vQtyBadge = getBestQuantityDealBadge(v);
              // Sirf ek hi variant ho to uska label (jo aksar "Standard"
              // jaisa generic hota hai) dobara dikhana zaroori nahi —
              // product ka naam upar already dikh raha hai. Do ya zyada
              // variants (jaise "Small"/"Large") ho tabhi label dikhta hai.
              const showLabel = product.variants.length > 1;
              // Single-variant product mein pehle price left, ek chhota
              // "+Add" right — beech mein bahut khaali jagah bachti thi
              // jo "adhoora/cut hua" lagta tha. Ab single-variant ke liye
              // price upar poori width leta hai, Add+Buy dono buttons
              // neeche ek poori-width row mein — box hamesha bhara-bhara
              // dikhta hai, chahe kitna bhi khaali space ho.
              const isSingleVariant = product.variants.length === 1;
              return (
                <div key={v.id} style={{ padding: "12px 13px", border: "1px solid #E3DECF", borderRadius: "10px" }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px" }}>
                    <div>
                      {showLabel && <div style={{ fontWeight: 600, fontSize: "13.5px", color: "#1A1A1A" }}>{v.label}</div>}
                      {vPricing.strikePrice ? (
                        <div>
                          {vPricing.isLimitedTimeOffer && <div style={{ fontSize: "9px", fontWeight: 800, color: "#B3261E" }}>{t("🔥 Limited Time Deal")}</div>}
                          <div style={{ display: "flex", alignItems: "center", gap: "5px", marginTop: "1px" }}>
                            <span style={{ fontSize: "10.5px", color: "#8B8576", textDecoration: "line-through" }}>₹{vPricing.strikePrice}</span>
                            <span style={{ fontSize: "13px", fontWeight: 800, color: "#1565C0" }}>₹{vPricing.effectivePrice}</span>
                            <span style={{ fontSize: "9.5px", fontWeight: 800, color: "#178C42", background: "#E7F5EA", padding: "1px 5px", borderRadius: "5px" }}>{vPricing.pct}{t("% OFF")}</span>
                          </div>
                        </div>
                      ) : (
                        <div style={{ fontSize: "13px", fontWeight: 700, color: "#1565C0" }}>₹{v.price} <span style={{ fontSize: "11px", fontWeight: 500, color: "#1A1A1A" }}>/ {v.unit}</span></div>
                      )}
                      {vQtyBadge && (
                        <div style={{ marginTop: "3px", fontSize: "9.5px", fontWeight: 800, color: brand.primary, background: brand.tint, display: "inline-block", padding: "2px 6px", borderRadius: "5px" }}>
                          📦 {t("Buy")} {vQtyBadge.qty} & {t("Save")} ₹{vQtyBadge.savings}
                        </div>
                      )}
                    </div>
                    {!isSingleVariant && (
                      out ? (
                        <span style={{ fontSize: "11px", fontWeight: 700, color: "#B3261E" }}>{t("Out of Stock")}</span>
                      ) : qty === 0 ? (
                        <button onClick={(e) => { addToCart(v.id); triggerFlyToCart(e.currentTarget, product.image_urls?.[0] || product.image_url, product.emoji); }} className="ddemo-btn ddemo-add-btn" style={{ ...btnOutline(theme), width: "auto", padding: "7px 18px" }}>{t("+ Add")}</button>
                      ) : (
                        <QtyStepper qty={qty} onInc={() => addToCart(v.id)} onDec={() => decFromCart(v.id)} />
                      )
                    )}
                  </div>
                  {isSingleVariant && (
                    out ? (
                      <div style={{ marginTop: "10px", fontSize: "11px", fontWeight: 700, color: "#B3261E", background: "#FDECEA", borderRadius: "7px", padding: "8px 0", textAlign: "center" }}>
                        {t("Out of Stock")}
                      </div>
                    ) : qty === 0 ? (
                      <div style={{ display: "flex", gap: "8px", marginTop: "10px" }}>
                        <button onClick={(e) => { addToCart(v.id); triggerFlyToCart(e.currentTarget, product.image_urls?.[0] || product.image_url, product.emoji); }} className="ddemo-btn ddemo-add-btn" style={{ ...btnOutline(theme), flex: 1 }}>{t("+ Add")}</button>
                        <button onClick={() => onBuyNow(v.id)} className="ddemo-btn" style={{ flex: 1, background: theme.primary, color: "white", border: "none", borderRadius: "8px", fontSize: "12.5px", fontWeight: 700, padding: "7px 0", cursor: "pointer" }}>{t("Buy")}</button>
                      </div>
                    ) : (
                      <div style={{ marginTop: "10px" }}>
                        <QtyStepper qty={qty} onInc={() => addToCart(v.id)} onDec={() => decFromCart(v.id)} />
                      </div>
                    )
                  )}
                </div>
              );
            })}
          </div>
        </div>
        </div>

        {/* Sticky "aage badhein" CTA — jaise hi kuch cart mein aata hai,
            yeh turant dikhta hai taaki customer ko sirf "✕" (band karo)
            hi rasta na lage. Modal band karke seedha Cart drawer khol deta
            hai — ek hi tap mein checkout ki taraf aage badh jaate hain. */}
        {cartCount > 0 && (
          <button onClick={onGoToCart} className="ddemo-btn" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%", background: theme.primary, color: "white", border: "none", padding: "14px 18px", fontSize: "13.5px", fontWeight: 700, cursor: "pointer", flexShrink: 0 }}>
            <span>🛒 {cartCount} {cartCount > 1 ? t("items") : t("item")} {t("in Cart")}</span>
            <span style={{ display: "flex", alignItems: "center", gap: "6px" }}>₹{cartTotal} — {t("Proceed")} <ChevronRight size={15} /></span>
          </button>
        )}
      </div>
    </div>
  );
}

function VariantPickerModal({ product, cart, addToCart, decFromCart, theme, onClose, triggerFlyToCart, cartCount, cartTotal, onGoToCart }) {
  const { t, lang } = useLang();
  return (
    <div style={overlayBottomStyle}>
      <div style={{ background: "white", width: "100%", maxWidth: "480px", borderRadius: "16px 16px 0 0", maxHeight: "75%", display: "flex", flexDirection: "column", animation: "ddemoSlideUp 0.25s ease" }}>
        <div style={drawerHeaderStyle}>
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <span style={{ fontSize: "24px" }}>{product.emoji}</span>
            <div style={{ fontWeight: 700, fontSize: "15px", fontFamily: "'Fraunces', serif" }}>{product.name}</div>
          </div>
          <button onClick={onClose} style={closeBtnStyle}><X size={20} /></button>
        </div>
        <div style={{ overflowY: "auto", padding: "8px 18px 20px" }}>
          {product.variants.map((v) => {
            const qty = cart[v.id] || 0;
            const out = v.stock <= 0 || product.is_available === false;
            const vPricing = getVariantPricing(v);
            return (
              <div key={v.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 0", borderBottom: "1px solid #E3DECF", opacity: out ? 0.5 : 1 }}>
                <div>
                  <div style={{ fontWeight: 600, fontSize: "13px" }}>{v.label}</div>
                  {vPricing.strikePrice ? (
                    <div>
                      {vPricing.isLimitedTimeOffer && <div style={{ fontSize: "9px", fontWeight: 800, color: "#B3261E" }}>{t("🔥 Limited Time Deal")}</div>}
                      <div style={{ display: "flex", alignItems: "center", gap: "5px", marginTop: "1px" }}>
                        <span style={{ fontSize: "10.5px", color: "#A89F87", textDecoration: "line-through" }}>₹{vPricing.strikePrice}</span>
                        <span style={{ fontSize: "11.5px", fontWeight: 700 }}>₹{vPricing.effectivePrice}</span>
                        <span style={{ fontSize: "9.5px", fontWeight: 800, color: "#178C42", background: "#E7F5EA", padding: "1px 5px", borderRadius: "5px" }}>{vPricing.pct}{t("% OFF")}</span>
                        {out && <span style={{ fontSize: "10.5px", color: "#B3261E" }}>· {t("Out of Stock")}</span>}
                      </div>
                    </div>
                  ) : (
                    <div style={{ fontSize: "11.5px", color: "#8B8576", marginTop: "2px" }}>₹{v.price} / {v.unit}{out && " · " + t("Out of Stock")}</div>
                  )}
                </div>
                {out ? (
                  <span style={{ fontSize: "11px", fontWeight: 700, color: "#B3261E" }}>{t("Out of Stock")}</span>
                ) : qty === 0 ? (
                  <button onClick={(e) => { addToCart(v.id); triggerFlyToCart(e.currentTarget, product.image_url, product.emoji); }} className="ddemo-btn ddemo-add-btn" style={{ ...btnOutline(theme), padding: "7px 16px" }}>{t("+ Add")}</button>
                ) : (
                  <QtyStepper qty={qty} onInc={() => addToCart(v.id)} onDec={() => decFromCart(v.id)} />
                )}
              </div>
            );
          })}
        </div>
        {cartCount > 0 && (
          <button onClick={onGoToCart} className="ddemo-btn" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%", background: theme.primary, color: "white", border: "none", padding: "14px 18px", fontSize: "13.5px", fontWeight: 700, cursor: "pointer", flexShrink: 0 }}>
            <span>🛒 {cartCount} {cartCount > 1 ? t("items") : t("item")} {t("in Cart")}</span>
            <span style={{ display: "flex", alignItems: "center", gap: "6px" }}>₹{cartTotal} — {t("Proceed")} <ChevronRight size={15} /></span>
          </button>
        )}
      </div>
    </div>
  );
}

// Same cheez ka card (kai sellers) — tap karke seller chuno
function SellerGroupCard({ products, theme, onOpen }) {
  const { t } = useLang();
  const first = products.find((p) => p.image_url) || products[0];
  const min = groupMinPrice(products, (v) => getVariantPricing(v).effectivePrice);
  const allOut = min === null;
  const mrps = products.flatMap((p) => p.variants.map((v) => v.mrp)).filter(Boolean);
  return (
    <div className="ddemo-card ddemo-fade-in ddemo-masonry-item" onClick={onOpen}
      style={{ background: "white", border: "1px solid #E3DECF", borderRadius: "13px", padding: "0 0 13px", overflow: "hidden", cursor: "pointer", opacity: allOut ? 0.6 : 1 }}>
      <div style={{ background: first.image_url ? undefined : "linear-gradient(135deg, #F3ECDC 0%, #E9DFC0 100%)", display: "flex", alignItems: "center", justifyContent: "center", minHeight: first.image_url ? undefined : 130 }}>
        {first.image_url ? <img src={first.image_url} alt={first.name} style={{ width: "100%", display: "block" }} /> : <span style={{ fontSize: "42px" }}>{first.emoji || "📦"}</span>}
      </div>
      <div style={{ padding: "8px 13px 0", display: "flex", flexDirection: "column", gap: "6px" }}>
        <div>
          {first.brand && <div style={{ fontSize: "10px", fontWeight: 700, color: "#8B8576", textTransform: "uppercase" }}>{first.brand}</div>}
          <div style={{ fontWeight: 600, fontSize: "13px", lineHeight: 1.3 }}>{first.name}</div>
          <div style={{ fontSize: "11.5px", color: "#5C5747", marginTop: "3px" }}>
            {allOut ? t("Out of Stock") : <>{t("From")} <b>₹{min}</b>{mrps.length > 0 && Math.max(...mrps) > min ? <span style={{ color: "#A89F87", textDecoration: "line-through", marginLeft: 5 }}>₹{Math.max(...mrps)}</span> : null}</>}
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <span style={{ fontSize: "10.5px", fontWeight: 800, color: theme.primary, background: "#F3ECDC", padding: "3px 8px", borderRadius: "999px" }}>🏪 {products.length} {t("sellers")}</span>
          <span style={{ fontSize: "11.5px", fontWeight: 700, color: theme.primary, display: "flex", alignItems: "center" }}>{t("Choose seller")} <ChevronRight size={13} /></span>
        </div>
      </div>
    </div>
  );
}

// Seller chunne ki screen: har seller ka rate, MRP, bachat aur stock
function SellerChooserModal({ products, storeName, cart, addToCart, decFromCart, theme, onClose, triggerFlyToCart, cartCount, cartTotal, onGoToCart }) {
  const { t } = useLang();
  const minOf = (p) => groupMinPrice([p], (v) => getVariantPricing(v).effectivePrice);
  const sorted = [...products].sort((a, b) => (minOf(a) ?? 1e9) - (minOf(b) ?? 1e9));
  const cheapest = minOf(sorted[0]);
  return (
    <div style={overlayBottomStyle}>
      <div style={{ background: "white", width: "100%", maxWidth: "480px", borderRadius: "16px 16px 0 0", maxHeight: "85%", display: "flex", flexDirection: "column", animation: "ddemoSlideUp 0.25s ease" }}>
        <div style={drawerHeaderStyle}>
          <div>
            <div style={{ fontWeight: 700, fontSize: "15px", fontFamily: "'Fraunces', serif" }}>{products[0].name}</div>
            <div style={{ fontSize: "11.5px", color: "#8B8576" }}>{t("Choose which shop to buy from")}</div>
          </div>
          <button onClick={onClose} style={closeBtnStyle}><X size={20} /></button>
        </div>
        <div style={{ overflowY: "auto", padding: "4px 18px 16px" }}>
          {sorted.map((p) => (
            <div key={p.id} style={{ padding: "12px 0", borderBottom: "1px solid #E3DECF" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
                <span style={{ fontWeight: 700, fontSize: "13.5px" }}>🏪 {sellerLabel(p, storeName)}</span>
                {minOf(p) !== null && minOf(p) === cheapest && products.length > 1 && <span style={{ fontSize: "9.5px", fontWeight: 800, color: "#178C42", background: "#E7F5EA", padding: "1px 6px", borderRadius: "5px" }}>{t("Lowest price")}</span>}
              </div>
              {p.variants.map((v) => {
                const qty = cart[v.id] || 0;
                const out = v.stock <= 0 || p.is_available === false;
                const vp = getVariantPricing(v);
                const mrp = vp.strikePrice || (v.mrp > vp.effectivePrice ? v.mrp : null);
                return (
                  <div key={v.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "6px 0", opacity: out ? 0.5 : 1 }}>
                    <div>
                      {(p.variants.length > 1 || (v.label && v.label !== "Standard")) && <div style={{ fontWeight: 600, fontSize: "12.5px" }}>{v.label}</div>}
                      <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                        {mrp && <span style={{ fontSize: "10.5px", color: "#A89F87", textDecoration: "line-through" }}>₹{mrp}</span>}
                        <span style={{ fontSize: "13px", fontWeight: 700 }}>₹{vp.effectivePrice}</span>
                        {mrp && <span style={{ fontSize: "10px", fontWeight: 800, color: "#178C42", background: "#E7F5EA", padding: "1px 6px", borderRadius: "5px" }}>{t("Save")} ₹{Math.round((mrp - vp.effectivePrice) * 100) / 100}</span>}
                        {vp.isLimitedTimeOffer && <span style={{ fontSize: "9.5px", fontWeight: 800, color: "#B3261E" }}>{t("🔥 Limited Time Deal")}</span>}
                      </div>
                    </div>
                    {out ? (
                      <span style={{ fontSize: "11px", fontWeight: 700, color: "#B3261E" }}>{t("Out of Stock")}</span>
                    ) : qty === 0 ? (
                      <button onClick={(e) => { addToCart(v.id); triggerFlyToCart(e.currentTarget, p.image_url, p.emoji); }} className="ddemo-btn ddemo-add-btn" style={{ ...btnOutline(theme), padding: "7px 16px" }}>{t("+ Add")}</button>
                    ) : (
                      <QtyStepper qty={qty} onInc={() => addToCart(v.id)} onDec={() => decFromCart(v.id)} />
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
        {cartCount > 0 && (
          <button onClick={onGoToCart} className="ddemo-btn" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%", background: theme.primary, color: "white", border: "none", padding: "14px 18px", fontSize: "13.5px", fontWeight: 700, cursor: "pointer", flexShrink: 0 }}>
            <span>🛒 {cartCount} {cartCount > 1 ? t("items") : t("item")} {t("in Cart")}</span>
            <span style={{ display: "flex", alignItems: "center", gap: "6px" }}>₹{cartTotal} — {t("Proceed")} <ChevronRight size={15} /></span>
          </button>
        )}
      </div>
    </div>
  );
}

function CartDrawer({ cartItems, comboCartItems = [], cartTotal, gstSummary, onClose, onRemove, onRemoveCombo, onCheckout }) {
  const { t, lang } = useLang();
  return (
    <div style={overlayBottomStyle}>
      <div style={{ background: "#F7F5F0", width: "100%", maxWidth: "480px", borderRadius: "16px 16px 0 0", maxHeight: "85%", display: "flex", flexDirection: "column", animation: "ddemoSlideUp 0.25s ease" }}>
        <div style={{ ...drawerHeaderStyle, borderBottom: "1px solid #E3DECF" }}>
          <div style={{ fontWeight: 700, fontSize: "15px", fontFamily: "'Fraunces', serif" }}>{t("Your Cart")}</div>
          <button onClick={onClose} style={closeBtnStyle}><X size={20} /></button>
        </div>
        <div style={{ overflowY: "auto", padding: "10px 18px", flex: 1 }}>
          {comboCartItems.map((c) => (
            <div key={"combo-" + c.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 0", borderBottom: "1px solid #E3DECF" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                {c.image_url
                  ? <img src={c.image_url} alt={c.name} style={{ width: 36, height: 36, objectFit: "cover", borderRadius: "7px", flexShrink: 0 }} />
                  : <span style={{ width: 36, height: 36, borderRadius: "7px", background: "linear-gradient(135deg, #F3ECDC 0%, #E9DFC0 100%)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "18px", flexShrink: 0 }}>🎁</span>
                }
                <div>
                  <div style={{ fontWeight: 600, fontSize: "13px" }}>🔥 {c.name}</div>
                  <div style={{ fontSize: "11.5px", color: "#8B8576" }}>{t("Combo")} · {c.qty} × ₹{c.combo_price}</div>
                </div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <span style={{ fontWeight: 700, fontSize: "13px" }}>₹{c.combo_price * c.qty}</span>
                <button onClick={() => onRemoveCombo(c.id)} style={{ border: "none", background: "transparent", cursor: "pointer", color: "#B3261E" }}><Trash2 size={15} /></button>
              </div>
            </div>
          ))}
          {cartItems.map((it) => {
            const deal = getQuantityDealPrice(it, it.qty);
            const lineTotal = deal ? deal.total : it.price * it.qty;
            return (
              <div key={it.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 0", borderBottom: "1px solid #E3DECF" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  {it.image_url
                    ? <img src={it.image_url} alt={it.productName} style={{ width: 36, height: 36, objectFit: "cover", borderRadius: "7px", flexShrink: 0 }} />
                    : <span style={{ width: 36, height: 36, borderRadius: "7px", background: "linear-gradient(135deg, #F3ECDC 0%, #E9DFC0 100%)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "18px", flexShrink: 0 }}>{it.emoji || "📦"}</span>
                  }
                  <div>
                    <div style={{ fontWeight: 600, fontSize: "13px" }}>{it.productName}</div>
                    <div style={{ fontSize: "11.5px", color: "#8B8576" }}>{it.label} · {it.qty} {it.unit} × ₹{it.price}</div>
                    {it.sellerName && <div style={{ fontSize: "10.5px", color: "#8B8576" }}>{t("Sold by")} {it.sellerName}</div>}
                    {deal && deal.savings > 0 && (
                      <div style={{ fontSize: "10.5px", color: "#178C42", fontWeight: 700 }}>📦 {t("Deal applied: saved")} ₹{deal.savings}</div>
                    )}
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <span style={{ fontWeight: 700, fontSize: "13px" }}>₹{lineTotal}</span>
                  <button onClick={() => onRemove(it.id)} style={{ border: "none", background: "transparent", cursor: "pointer", color: "#B3261E" }}><Trash2 size={15} /></button>
                </div>
              </div>
            );
          })}
        </div>
        <div style={{ padding: "16px 18px", borderTop: "1px solid #E3DECF", background: "white" }}>
          {gstSummary && gstSummary.gstAmount > 0 && (
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px", fontSize: "12px", color: "#5C5747" }}>
              <span>{t("GST included in total")}</span><span>₹{gstSummary.gstAmount}</span>
            </div>
          )}
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "12px", fontSize: "14px", fontWeight: 700 }}>
            <span>{t("Total")}</span><span>₹{gstSummary ? gstSummary.finalAmount : cartTotal}</span>
          </div>
          <button onClick={onCheckout} className="ddemo-btn" style={{ width: "100%", background: "#D4A24C", color: brand.dark, fontWeight: 800, fontSize: "14px", border: "none", borderRadius: "10px", padding: "13px 0", cursor: "pointer" }}>
            {t("Place Order")}
          </button>
        </div>
      </div>
    </div>
  );
}

function CheckoutModal({ weightDelivery = null, prepaidOnly = false, qrTable, store, cartTotal, computeGST, submitting, resumeData, cart, comboCart, onClose, onSubmit }) {
  const { t, lang } = useLang();
  const theme = getStoreTheme(store);
  const [orderType, setOrderType] = useState(resumeData?.orderType || (qrTable ? "Dine In" : store.delivery_enabled === false ? "Pickup" : "Delivery"));
  const [name, setName] = useState(resumeData?.name || "");
  const [phone, setPhone] = useState(resumeData?.phone || "");
  const [address, setAddress] = useState(resumeData?.address || "");
  const [landmark, setLandmark] = useState(resumeData?.landmark || qrTable || "");
  const [pincode, setPincode] = useState(resumeData?.pincode || "");
  const [payment, setPayment] = useState(prepaidOnly ? "UPI" : (resumeData?.payment || "COD"));
  useEffect(() => { if (prepaidOnly && payment !== "UPI") setPayment("UPI"); }, [prepaidOnly, payment]);
  // GST — customer ki state (default: dukaan ki apni state, kyunki zyadatar
  // orders local hote hain). Same state → CGST+SGST, alag state → IGST.
  const [customerState, setCustomerState] = useState(resumeData?.customerState || store.gst_state || "");
  const gst = computeGST(store.gst_enabled ? (customerState || null) : null);
  // Delivery Home Delivery par hi lagta hai, Pickup badalte hi turant 0
  // ho jaata hai — customer ko live pata chalta hai kya charge lagega.
  const deliveryFee = computeDeliveryFee(store, orderType, cartTotal, prepaidOnly, weightDelivery);
  const grandTotal = (store.gst_enabled ? gst.finalAmount : cartTotal) + deliveryFee;
  // Guest checkout: koi login/password nahi. Phone number 10 digit poora
  // hote hi is store ke liye pehle se saved details (agar hain) dhoondh
  // ke auto-fill kar dete hain. Customer chahe to inhe edit kar sakta hai.
  const [lookupStatus, setLookupStatus] = useState(null); // null | "checking" | "found" | "new"
  const lookedUpPhoneRef = useRef(resumeData?.phone || null);

  useEffect(() => {
    // UPI resume flow mein details already bharri hui hain isi checkout ke
    // liye — dobara lookup karke overwrite nahi karte.
    if (resumeData) return;
    const digits = phone.replace(/\D/g, "");
    if (digits.length !== 10) {
      setLookupStatus(null);
      return;
    }
    if (lookedUpPhoneRef.current === digits) return; // isi number ke liye already check ho chuka
    let cancelled = false;
    setLookupStatus("checking");
    fetchCustomerByPhone(store.id, digits)
      .then((customer) => {
        if (cancelled) return;
        lookedUpPhoneRef.current = digits;
        if (customer) {
          setName(customer.name || "");
          setAddress(customer.address || "");
          if (!qrTable && orderType !== "Dine In") setLandmark(customer.landmark || "");
          setPincode(customer.pincode || "");
          setLookupStatus("found");
        } else {
          setLookupStatus("new");
        }
      })
      .catch(() => { if (!cancelled) setLookupStatus(null); });
    return () => { cancelled = true; };
  }, [phone, resumeData, store.id]);
  // UPI confirmation gate: jab tak customer "UPI se Pay Karein" par tap na
  // kare, "Maine Payment Kar Diya" button disabled rehta hai — isse galti
  // se, bina actually pay kiye, order confirm hone se bachta hai. Agar hum
  // sessionStorage se resume ho rahe hain (resumeData maujood hai), matlab
  // customer pehle hi UPI app khol chuka tha, isliye gate already khula
  // rakhte hain.
  const [upiOpened, setUpiOpened] = useState(!!resumeData);
  // Order type badalte waqt "landmark" box ko saaf rakhte hain — Dine In mein wahi table number hai.
  const pickType = (ty) => {
    if (ty !== orderType) setLandmark(ty === "Dine In" ? (qrTable || "") : orderType === "Dine In" ? "" : landmark);
    setOrderType(ty);
  };
  const isDeliveryType = orderType === "Delivery";
  const valid = name.trim() && phone.trim().length >= 10 && (orderType !== "Dine In" || landmark.trim()) && (!isDeliveryType || (address.trim() && pincode.trim().length === 6));

  const upiId = store?.upi_id || "";
  const upiLink = upiId
    ? `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(store.name)}&am=${grandTotal}&cu=INR&tn=${encodeURIComponent("Order - " + store.name)}`
    : "";
  const qrImageUrl = upiLink
    ? `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(upiLink)}`
    : "";

  // UPI app khulne se pehle current form + cart ko sessionStorage mein save
  // karte hain, taaki agar browser page reload/unload kare (jo custom
  // "upi://" scheme navigate karne par aksar hota hai), to wapas aane par
  // yehi "Maine Payment Kar Diya" step turant dikh sake — bina customer ko
  // dobara form bharna pade.
  const handleUpiAppOpen = () => {
    // Customer ne "UPI se Pay Karein" dabaya — gate turant khol dete hain
    // (chahe sessionStorage save kisi wajah se fail ho jaaye), taaki
    // "Maine Payment Kar Diya" button turant enable ho jaaye.
    setUpiOpened(true);
    try {
      sessionStorage.setItem(PENDING_UPI_KEY, JSON.stringify({
        storeId: store.id,
        cart,
        comboCart,
        form: { orderType, name, phone, address, landmark, pincode, payment: "UPI" },
      }));
    } catch {}
  };

  // Kai customer humara "UPI se Pay Karein" link tap karne ke bajaye QR ko
  // kisi doosre phone/camera se seedha scan kar lete hain — is case mein
  // upar wala handleUpiAppOpen kabhi trigger nahi hota. Isliye agar QR abhi
  // dikh raha hai (payment attempt ho chuka maana ja sakta hai) aur customer
  // top wala "X" dabaye, to hum modal ko poori tarah band nahi karte —
  // seedha confirmation mode mein switch kar dete hain (QR hide, sirf
  // enabled "Maine Payment Kar Diya" button). Dobara "X" dabane par hi
  // modal asal mein band hoga.
  const handleCloseClick = () => {
    if (payment === "UPI" && upiId && !upiOpened) {
      setUpiOpened(true);
      try {
        sessionStorage.setItem(PENDING_UPI_KEY, JSON.stringify({
          storeId: store.id,
          cart,
          comboCart,
          form: { orderType, name, phone, address, landmark, pincode, payment: "UPI" },
        }));
      } catch {}
      return;
    }
    onClose();
  };

  return (
    <div style={{ ...overlayBottomStyle, alignItems: "center" }}>
      <div style={{ background: "white", borderRadius: "14px", width: "100%", maxWidth: "360px", maxHeight: "90vh", overflowY: "auto", padding: "22px", margin: "20px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
          <div style={{ fontWeight: 700, fontSize: "16px", fontFamily: "'Fraunces', serif" }}>{t("Delivery Details")}</div>
          <button onClick={handleCloseClick} style={closeBtnStyle}><X size={18} /></button>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          {/* Order Type — Pickup/Delivery/Dine In (Dine In sirf restaurant
              business type ke liye). Yeh sabse pehle poochte hain kyunki
              isी se decide hota hai neeche address zaroori hai ya nahi. */}
          <div style={qrTable ? { display: "none" } : undefined}>
            <div style={{ fontSize: "11.5px", fontWeight: 600, color: "#5C5747", marginBottom: "6px" }}>{t("How would you like your order?")}</div>
            <div style={{ display: "flex", gap: "8px" }}>
              {store.delivery_enabled !== false && (
                <button onClick={() => pickType("Delivery")} style={{ flex: 1, padding: "10px 0", borderRadius: "9px", border: orderType === "Delivery" ? `1.5px solid ${theme.primary}` : "1px solid #E3DECF", background: orderType === "Delivery" ? brand.tint : "white", color: orderType === "Delivery" ? theme.primary : "#5C5747", fontWeight: 700, fontSize: "12.5px", cursor: "pointer" }}>
                  {t("🛵 Home Delivery")}
                </button>
              )}
              <button onClick={() => pickType("Pickup")} style={{ flex: 1, padding: "10px 0", borderRadius: "9px", border: orderType === "Pickup" ? `1.5px solid ${theme.primary}` : "1px solid #E3DECF", background: orderType === "Pickup" ? brand.tint : "white", color: orderType === "Pickup" ? theme.primary : "#5C5747", fontWeight: 700, fontSize: "12.5px", cursor: "pointer" }}>
                {t("🏪 Store Pickup")}
              </button>
              {store.business_type === "restaurant" && (
                <button onClick={() => pickType("Dine In")} style={{ flex: 1, padding: "10px 0", borderRadius: "9px", border: orderType === "Dine In" ? `1.5px solid ${theme.primary}` : "1px solid #E3DECF", background: orderType === "Dine In" ? brand.tint : "white", color: orderType === "Dine In" ? theme.primary : "#5C5747", fontWeight: 700, fontSize: "12.5px", cursor: "pointer" }}>
                  {t("🍽️ Dine In")}
                </button>
              )}
            </div>
          </div>

          <Field label={t("Mobile Number")} value={phone} onChange={(v) => setPhone(v.replace(/\D/g, "").slice(0, 10))} placeholder={t("10 digit number")} type="tel" />
          {lookupStatus === "checking" && (
            <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "11.5px", color: "#8B8576", marginTop: "-4px" }}>
              <Loader2 size={12} className="ddemo-spin" /> {t("Checking details...")}
            </div>
          )}
          {lookupStatus === "found" && (
            <div style={{ fontSize: "11.5px", color: brand.primary, fontWeight: 600, marginTop: "-4px" }}>
              {t("✓ Found your previous details — edit if needed")}
            </div>
          )}
          <Field label={t("Your Name")} value={name} onChange={setName} placeholder={t("e.g. Ramesh Yadav")} />
          {store.gst_enabled && (
            <div>
              <div style={{ fontSize: "11.5px", fontWeight: 600, color: "#5C5747", marginBottom: "4px" }}>{t("Your State (for GST)")}</div>
              <select value={customerState} onChange={(e) => setCustomerState(e.target.value)} style={inputStyle}>
                <option value="">{t("Select state")}</option>
                {INDIAN_STATES.map((st) => <option key={st} value={st}>{st}</option>)}
              </select>
            </div>
          )}
          {orderType === "Dine In" && (
            <Field label={t("Table Number")} value={landmark} onChange={setLandmark} placeholder={t("e.g. Table 5")} readOnly={!!qrTable} />
          )}
          {isDeliveryType && (
            <>
              <Field label={t("House/Street Address")} value={address} onChange={setAddress} placeholder={t("House number, street, area")} textarea />
              <div style={{ display: "flex", gap: "8px" }}>
                <div style={{ flex: 1.4 }}><Field label={t("Landmark (optional)")} value={landmark} onChange={setLandmark} placeholder={t("e.g. near Shiv Mandir")} /></div>
                <div style={{ flex: 1 }}><Field label={t("Pin Code")} value={pincode} onChange={(v) => setPincode(v.replace(/\D/g, "").slice(0, 6))} placeholder="471606" type="tel" /></div>
              </div>
            </>
          )}
          {!isDeliveryType && orderType !== "Dine In" && (
            <div style={{ background: "#F7F5F0", borderRadius: "9px", padding: "10px 12px", fontSize: "11.5px", color: "#5C5747" }}>
              {t("🏪 You'll pick up your order from the store yourself — no address needed.")}
            </div>
          )}
          {orderType === "Dine In" && (
            <div style={{ background: "#F7F5F0", borderRadius: "9px", padding: "10px 12px", fontSize: "11.5px", color: "#5C5747" }}>
              {t("🍽️ You're ordering to eat at the restaurant — no delivery needed.")}
            </div>
          )}

          {payment === "UPI" && upiOpened ? (
            // Confirmation mode: customer "UPI se Pay Karein" pe tap kar chuka hai
            // (ya UPI app se wapas resume hua hai) — ab QR/payment-selector dobara
            // nahi dikhate, sirf confirmation message aur enabled button.
            <div style={{ background: brand.tint, borderRadius: "10px", padding: "16px", textAlign: "center" }}>
              <div style={{ fontSize: "13px", fontWeight: 700, color: brand.primary }}>{t("✓ UPI app opened")}</div>
              <div style={{ fontSize: "11.5px", color: "#5C5747", marginTop: "4px", lineHeight: 1.5 }}>
                {t("After completing the payment, tap \"I've Paid\" below — the shopkeeper will verify and confirm your order.")}
              </div>
            </div>
          ) : (
            <>
              <div style={{ fontSize: "12px", fontWeight: 600, color: "#5C5747", marginTop: "4px" }}>{t("Payment Method")}</div>
              {prepaidOnly && <div style={{ fontSize: "11.5px", color: "#5C5747", background: "#F7F5F0", borderRadius: "8px", padding: "8px 10px", lineHeight: 1.5 }}>{t("This store accepts prepaid orders only. Pay via UPI to place your order.")}</div>}
              <div style={{ display: "flex", gap: "8px" }}>
                {(prepaidOnly ? ["UPI"] : ["COD", "UPI"]).map((p) => (
                  <button key={p} onClick={() => { setPayment(p); setUpiOpened(false); }} style={{ flex: 1, padding: "9px 0", borderRadius: "8px", border: payment === p ? `1.5px solid ${theme.primary}` : "1px solid #E3DECF", background: payment === p ? brand.tint : "white", color: payment === p ? theme.primary : "#5C5747", fontWeight: 700, fontSize: "12.5px", cursor: "pointer" }}>
                    {p === "COD" ? t("Cash on Delivery") : t("Pay via UPI")}
                  </button>
                ))}
              </div>

              {payment === "UPI" && (
                <div style={{ background: "#F7F5F0", borderRadius: "10px", padding: "14px", textAlign: "center" }}>
                  {qrImageUrl ? (
                    <>
                      <img src={qrImageUrl} alt={t("UPI QR Code")} style={{ width: 140, height: 140, margin: "0 auto 8px", borderRadius: "8px" }} />
                      <div style={{ fontSize: "12px", color: "#5C5747" }}>{t("Scan or send to this UPI ID:")}</div>
                      <div style={{ fontWeight: 700, fontSize: "13px", color: brand.primary, marginTop: "2px" }}>{upiId}</div>

                      {/* Mobile par tap karne se seedha GPay/PhonePe/Paytm/BHIM khulega — payment seedha
                          dukaandar ki UPI ID par jaayega, koi Razorpay/third-party account involve nahi hai */}
                      <a
                        href={upiLink}
                        onClick={handleUpiAppOpen}
                        style={{ display: "block", marginTop: "10px", background: theme.primary, color: "white", fontWeight: 700, fontSize: "12.5px", borderRadius: "8px", padding: "10px 0", textDecoration: "none" }}
                      >
                        {t("Pay via UPI")}
                      </a>
                    </>
                  ) : (
                    <div style={{ fontSize: "12px", color: "#B3261E" }}>{prepaidOnly ? t("This store has not set up UPI yet. Please contact the store.") : t("Store hasn't set up a UPI ID yet. Please choose Cash on Delivery.")}</div>
                  )}
                  <div style={{ fontSize: "11px", color: "#8B8576", marginTop: "8px", lineHeight: 1.5 }}>
                    {t("After paying, come back to this page and tap \"I've Paid\" — the shopkeeper will verify and confirm your order.")}
                  </div>
                </div>
              )}
            </>
          )}

          <div style={{ padding: "10px 0 0", borderTop: "1px solid #E3DECF", marginTop: "6px", display: "flex", flexDirection: "column", gap: "4px" }}>
            {store.gst_enabled ? (
              <>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12.5px", color: "#5C5747" }}>
                  <span>{t("Subtotal")}</span><span>₹{gst.subtotalAmount}</span>
                </div>
                {gst.discountAmount > 0 && (
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12.5px", color: brand.primary }}>
                    <span>{t("Discount")}</span><span>− ₹{gst.discountAmount}</span>
                  </div>
                )}
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12.5px", color: "#5C5747" }}>
                  <span>{t("Taxable Amount")}</span><span>₹{gst.taxableAmount}</span>
                </div>
                {gst.cgstAmount > 0 && (
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12.5px", color: "#5C5747" }}>
                    <span>{t("CGST")}</span><span>₹{gst.cgstAmount}</span>
                  </div>
                )}
                {gst.sgstAmount > 0 && (
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12.5px", color: "#5C5747" }}>
                    <span>{t("SGST")}</span><span>₹{gst.sgstAmount}</span>
                  </div>
                )}
                {gst.igstAmount > 0 && (
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12.5px", color: "#5C5747" }}>
                    <span>{t("IGST")}</span><span>₹{gst.igstAmount}</span>
                  </div>
                )}
              </>
            ) : (
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12.5px", color: "#5C5747" }}>
                <span>{t("Items Total")}</span><span>₹{cartTotal}</span>
              </div>
            )}
            {orderType === "Delivery" && (
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12.5px", color: deliveryFee === 0 ? brand.primary : "#5C5747" }}>
                <span>{t("Delivery Charge")}</span>
                <span>{deliveryFee === 0 ? t("FREE") : `₹${deliveryFee}`}</span>
              </div>
            )}
            {orderType === "Delivery" && weightDelivery && (
              <div style={{ fontSize: "11px", color: "#8B8576" }}>{t("Total weight")}: ~{formatKg(weightDelivery.grams)}</div>
            )}
            {orderType === "Delivery" && deliveryFee > 0 && !prepaidOnly && store.free_delivery_above != null && (
              <div style={{ fontSize: "11px", color: "#9A6B00", fontWeight: 600 }}>
                {t("🎉 Order ₹")}{(Number(store.free_delivery_above) - cartTotal).toFixed(0)} {t("more to get FREE delivery!")}
              </div>
            )}
            <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700, fontSize: "14px", marginTop: "4px" }}>
              <span>{t("Total Payable")}</span><span>₹{grandTotal}</span>
            </div>
          </div>

          <button
            disabled={!valid || submitting || (payment === "UPI" && (!upiId || !upiOpened))}
            onClick={() => onSubmit({ orderType, name, phone, address, landmark, pincode, payment, customerState })}
            className="ddemo-btn"
            style={{ width: "100%", background: valid && !submitting && (payment !== "UPI" || upiOpened) ? theme.primary : "#D8D2BF", color: "white", fontWeight: 800, fontSize: "14px", border: "none", borderRadius: "10px", padding: "13px 0", cursor: valid && !submitting && (payment !== "UPI" || upiOpened) ? "pointer" : "not-allowed" }}
          >
            {submitting ? t("Placing order...") : payment === "UPI" ? t("I've Paid") : t("Place Order")}
          </button>
        </div>
      </div>
    </div>
  );
}

function Field({ label, value, onChange, placeholder, type = "text", textarea, readOnly }) {
  return (
    <div>
      <div style={{ fontSize: "11.5px", fontWeight: 600, color: "#5C5747", marginBottom: "4px" }}>{label}</div>
      {textarea ? (
        <textarea value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} rows={2} style={inputStyle} />
      ) : (
        <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} type={type} readOnly={readOnly} style={readOnly ? { ...inputStyle, background: "#F3ECDC", fontWeight: 700 } : inputStyle} />
      )}
    </div>
  );
}

function OrderConfirmedModal({ order, storeName, whatsapp, theme, onClose, store }) {
  const { t, lang } = useLang();
  const waText = encodeURIComponent(`Hi! I've placed order ${order.order_number} (₹${order.total}). Please confirm the order.`);
  const [showTracking, setShowTracking] = useState(false);
  // Confetti particles ka ek fixed set — random hone ki zaroorat nahi,
  // yeh sirf ek baar (order place hote hi) chalta hai, isliye deterministic
  // hone se render predictable rehta hai.
  const confettiColors = [theme?.accent || "#D4A24C", brand.primary, "#E0A93A", "#8B2635", theme?.primary || brand.primary];
  const confetti = Array.from({ length: 14 }, (_, i) => ({
    angle: (360 / 14) * i,
    delay: (i % 4) * 0.05,
    color: confettiColors[i % confettiColors.length],
  }));

  return (
    <div style={{ ...overlayBottomStyle, alignItems: "center" }}>
      <div style={{ background: "white", borderRadius: "14px", width: "100%", maxWidth: "340px", padding: "26px 22px", textAlign: "center", margin: "20px" }}>
        <div style={{ position: "relative", width: 54, height: 54, margin: "0 auto 14px" }}>
          {/* Confetti — chhote rangeen tukde center se bahar ki taraf udte hain */}
          {confetti.map((c, i) => (
            <span
              key={i}
              className="ddemo-confetti-piece"
              style={{
                "--angle": `${c.angle}deg`,
                "--delay": `${c.delay}s`,
                background: c.color,
              }}
            />
          ))}
          {/* Checkmark circle — draw-in animation ke saath */}
          <div style={{ width: 54, height: 54, borderRadius: "50%", background: brand.tint, display: "flex", alignItems: "center", justifyContent: "center", position: "relative", zIndex: 1 }}>
            <svg width="26" height="26" viewBox="0 0 26 26" fill="none">
              <path d="M5 13.5L10.5 19L21 7" stroke={theme?.primary || brand.primary} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" className="ddemo-checkmark-path" />
            </svg>
          </div>
        </div>
        <div style={{ fontFamily: "'Fraunces', serif", fontWeight: 700, fontSize: "17px", marginBottom: "6px" }}>{t("Order Placed!")}</div>
        <div style={{ fontSize: "12.5px", color: "#5C5747", marginBottom: "16px" }}>{t("Order ID:")} <b>{order.order_number}</b></div>

        {order.taxable_amount != null && (Number(order.cgst_amount) + Number(order.sgst_amount) + Number(order.igst_amount)) > 0 && (
          <div style={{ background: "#F7F5F0", borderRadius: "10px", padding: "12px", marginBottom: "12px", textAlign: "left", fontSize: "12px", color: "#5C5747", display: "flex", flexDirection: "column", gap: "3px" }}>
            {Number(order.discount_amount) > 0 && <div style={{ display: "flex", justifyContent: "space-between" }}><span>{t("Discount")}</span><span>− ₹{order.discount_amount}</span></div>}
            <div style={{ display: "flex", justifyContent: "space-between" }}><span>{t("Taxable Amount")}</span><span>₹{order.taxable_amount}</span></div>
            {Number(order.cgst_amount) > 0 && <div style={{ display: "flex", justifyContent: "space-between" }}><span>{t("CGST")}</span><span>₹{order.cgst_amount}</span></div>}
            {Number(order.sgst_amount) > 0 && <div style={{ display: "flex", justifyContent: "space-between" }}><span>{t("SGST")}</span><span>₹{order.sgst_amount}</span></div>}
            {Number(order.igst_amount) > 0 && <div style={{ display: "flex", justifyContent: "space-between" }}><span>{t("IGST")}</span><span>₹{order.igst_amount}</span></div>}
            {Number(order.delivery_fee) > 0 && <div style={{ display: "flex", justifyContent: "space-between" }}><span>{t("Delivery Charge")}</span><span>₹{order.delivery_fee}</span></div>}
            <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700, color: "#1A1A1A" }}><span>{t("Final Total")}</span><span>₹{order.total}</span></div>
          </div>
        )}

        <a href={`https://wa.me/${whatsapp}?text=${waText}`} target="_blank" rel="noreferrer" style={{ display: "flex", alignItems: "center", gap: "10px", textAlign: "left", marginBottom: "10px", background: "#F7F5F0", borderRadius: "10px", padding: "12px", textDecoration: "none" }}>
          <div style={{ width: 30, height: 30, borderRadius: "50%", background: "#25D366", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
            <MessageCircle size={16} color="white" />
          </div>
          <div style={{ fontSize: "11.5px", color: "#3A3729", lineHeight: 1.4 }}>
            {t("Tap to send order confirmation to")} <b>{storeName}</b> {t("on WhatsApp.")}
          </div>
        </a>

        {store && getTrackPhone(store.id) && (
          <div style={{ display: "flex", justifyContent: "center", marginBottom: "10px" }}>
            <PushToggle color={theme?.primary || brand.primary} customer={{ storeId: store.id, orderNumber: order.order_number, phone: getTrackPhone(store.id) }} />
          </div>
        )}
        {store && (
          <button onClick={() => setShowTracking(true)} className="ddemo-btn" style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", background: "white", border: `1.5px solid ${theme?.primary || brand.primary}`, color: theme?.primary || brand.primary, fontWeight: 700, fontSize: "12.5px", borderRadius: "9px", padding: "10px 0", cursor: "pointer", marginBottom: "10px" }}>
            {t("📦 Track Your Order")}
          </button>
        )}

        <button onClick={onClose} className="ddemo-btn" style={{ width: "100%", background: theme?.primary || brand.primary, color: "white", fontWeight: 700, fontSize: "13.5px", border: "none", borderRadius: "9px", padding: "11px 0", cursor: "pointer" }}>
          {t("Done")}
        </button>
      </div>

      {showTracking && store && (
        <OrderTrackingModal store={store} initialOrderNumber={order.order_number} onClose={() => setShowTracking(false)} />
      )}
    </div>
  );
}

// ---------- Shared inline styles ----------
const btnOutline = (theme) => ({ border: `1px solid ${theme.primary}`, background: "white", color: theme.primary, fontWeight: 700, fontSize: "12.5px", borderRadius: "8px", padding: "7px 0", cursor: "pointer", width: "100%" });
const stepperBtn = { width: 26, height: 26, borderRadius: "6px", border: "none", background: "rgba(255,255,255,0.15)", color: "white", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" };
const floatingCartStyle = (theme) => ({ position: "fixed", bottom: "16px", left: "18px", right: "18px", maxWidth: "500px", margin: "0 auto", background: theme.primary, color: "white", borderRadius: "12px", padding: "13px 18px", display: "flex", alignItems: "center", justifyContent: "space-between", border: "none", cursor: "pointer", boxShadow: "0 8px 20px rgba(0,0,0,0.3)" });
const overlayBottomStyle = { position: "fixed", inset: 0, background: "rgba(0,0,0,0.45)", display: "flex", alignItems: "flex-end", justifyContent: "center", zIndex: 50 };
const drawerHeaderStyle = { display: "flex", alignItems: "center", justifyContent: "space-between", padding: "16px 18px", borderBottom: "1px solid #E3DECF" };
const closeBtnStyle = { border: "none", background: "transparent", cursor: "pointer", color: "#5C5747" };
const inputStyle = { width: "100%", border: "1px solid #E3DECF", borderRadius: "8px", padding: "9px 11px", fontSize: "13px", fontFamily: "inherit", outline: "none" };

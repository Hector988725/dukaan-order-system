import React, { useState, useEffect, useCallback, useRef } from "react";
import { brand } from "./lib/brand";
import InstallAppButton from "./components/InstallAppButton";
import { Store, ShoppingCart, LayoutGrid, Loader2, AlertTriangle, ShieldCheck, LogOut, Pill, Wrench, Smartphone, Shirt, BookOpen, Cake, Scissors, UtensilsCrossed, Footprints, Plus, BookText, Zap, Eye, Menu, Truck, Sparkles, Gift, ChefHat } from "lucide-react";
import { getTheme, getStoreTheme, getHeaderBackground, isBookingCategory } from "./lib/theme";

// Business-type icon naam (theme.js mein string ke roop mein) ko
// asli lucide component se map karta hai.
const BUSINESS_ICONS = { Store, Pill, Wrench, Smartphone, Shirt, BookOpen, Cake, Scissors, UtensilsCrossed, Footprints };

// Owner Area ke top nav tabs, EXACT usi order mein jis order mein buttons
// render hote hain — sliding highlight background isi array se apni
// position/width calculate karta hai.
const NAV_TABS = ["dashboard", "kitchen", "khata", "quickbill", "purchase", "storepreview", "admin"];
import { getSlugFromUrl, isSupabaseConfigured } from "./lib/supabase";
import {
  fetchStoreBySlug, fetchStoreByUserId, fetchProducts, fetchOrders,
  fetchDeliveryBoys, toggleStoreOpen, getCurrentUser,
  subscribeToOrders, onAuthChange, signOut,
} from "./lib/api";
import CustomerView from "./components/CustomerView";
import DashboardView from "./components/DashboardView";
import AdminPanel from "./components/AdminPanel";
import QuickBill from "./components/QuickBill";
import KitchenScreen from "./components/KitchenScreen";
import PurchasePanel from "./components/PurchasePanel";
import { TERMS_CONTENT, PRIVACY_CONTENT, REFUND_CONTENT, CONTACT_CONTENT, DELETE_ACCOUNT_CONTENT, PLATFORM_NAME, OPERATOR_NAME, LAST_UPDATED } from "./legalContent";
import KhataPanel from "./components/KhataPanel";
import CustomerKhataButton from "./components/CustomerKhata";
import OrderTrackingButton from "./components/OrderTracking";
import { AuthGate, StoreDetailsForm, ResetPasswordScreen } from "./components/AuthGate";
import RazorpaySubscription from "./components/RazorpaySubscription";
import { getRenewalState } from "./lib/subscription";
import SuperAdminApp from "./superadmin/SuperAdminApp";
import { checkIsSuperAdmin } from "./superadmin/api";
import DistributorApp from "./components/DistributorApp";
import SellerApp from "./components/SellerApp";

import StaffApp from "./components/StaffApp";
import RiderApp from "./components/RiderApp";
import AdsLanding from "./components/AdsLanding";
import { friendlyError } from "./lib/errors";
import { veriloButtonState } from "./lib/verilo";
import { isStandalone as isStandaloneNow } from "./lib/installApp";
import AccountSwitcher from "./components/AccountSwitcher";
import OwnerToolsBar from "./components/OwnerToolsBar";
import OwnerHelper from "./components/OwnerHelper";
import AdSlot from "./components/AdSlot";
import PlatformMessages from "./components/PlatformMessages";
import VeriloManager from "./components/VeriloManager";
import StoreGate from "./components/ClosedShopScreen";
export default function App() {
  // Deployment mein VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY set nahi hain —
  // pehle ye poori app ko blank white page bana ke crash kar deta tha. Ab
  // existing ErrorScreen component reuse karke ek clear, samajh aane wala
  // message dikhate hain.
  if (!isSupabaseConfigured) {
    return (
      <div style={shellStyle}>
        <GlobalStyles />
        <ErrorScreen message="Supabase configuration missing hai. Hosting (Cloudflare/Vercel) ki Environment Variables mein VITE_SUPABASE_URL aur VITE_SUPABASE_ANON_KEY daalkar dobara deploy karein." />
      </div>
    );
  }

  const path = window.location.pathname.replace(/^\/+|\/+$/g, "");
  if (path === "superadmin") {
    // Band: ab alag super admin address nahi hai — Operator console DOS ke main page (/) par hai
    window.location.replace("/");
    return (
      <div style={shellStyle}>
        <GlobalStyles />
        <LoadingScreen text="Redirecting..." />
      </div>
    );
  }
  if (path === "delivery") {
    // Purana /delivery link — ab delivery karne wale Staff app me hain
    window.location.replace("/staff");
    return (
      <div style={shellStyle}>
        <GlobalStyles />
        <LoadingScreen text="Redirecting..." />
      </div>
    );
  }
  if (path === "rider") {
    // Central Delivery riders ka alag app — sirf apna pool + apni deliveries
    return (
      <div style={shellStyle}>
        <GlobalStyles />
        <RiderApp />
      </div>
    );
  }
  if (path === "staff") {
    // Shop Staff ka alag limited app (/staff) — server har action par permission check karta hai
    return (
      <div style={shellStyle}>
        <GlobalStyles />
        <StaffApp />
      </div>
    );
  }
  if (path === "distributor") {
    return (
      <div style={shellStyle}>
        <GlobalStyles />
        <DistributorApp />
      </div>
    );
  }
  if (path === "seller" || path.startsWith("seller/")) {
    // Marketplace seller portal (/seller/<store-slug>) — Saubhagya jaise store me baaki dukaandar
    return (
      <div style={shellStyle}>
        <GlobalStyles />
        <SellerApp />
      </div>
    );
  }
  if (path.startsWith("dop-partner/")) {
    // Distributor ka branded referral link — /dop-partner/CODE — bas
    // ?ref=CODE wale asli signup-flow par turant redirect kar deta hai.
    // Alag path isliye taaki link professional/branded dikhe, aur naya
    // random code (jaise DIST-NST7X2Q) usse guess karna mushkil ho.
    const code = path.slice("dop-partner/".length);
    window.location.replace(`/?ref=${encodeURIComponent(code)}`);
    return (
      <div style={shellStyle}>
        <GlobalStyles />
        <LoadingScreen text="Redirecting..." />
      </div>
    );
  }
  if (path === "aao") {
    // Ads landing page (?c=anuppur se sheher ka naam dikhta hai)
    return (
      <div style={shellStyle}>
        <GlobalStyles />
        <AdsLanding />
      </div>
    );
  }
  if (path === "demo" || path === "demos") {
    return (
      <div style={shellStyle}>
        <GlobalStyles />
        <DemoLandingPage />
      </div>
    );
  }
  if (path === "terms") {
    return (
      <div style={shellStyle}>
        <GlobalStyles />
        <LegalPage title="Terms of Service" content={TERMS_CONTENT} />
      </div>
    );
  }
  if (path === "privacy") {
    return (
      <div style={shellStyle}>
        <GlobalStyles />
        <LegalPage title="Privacy Policy" content={PRIVACY_CONTENT} />
      </div>
    );
  }
  if (path === "contact") {
    return (
      <div style={shellStyle}>
        <GlobalStyles />
        <LegalPage title="Contact Us" content={CONTACT_CONTENT} />
      </div>
    );
  }
  if (path === "delete-account") {
    return (
      <div style={shellStyle}>
        <GlobalStyles />
        <LegalPage title="Delete Account" content={DELETE_ACCOUNT_CONTENT} />
      </div>
    );
  }
  if (path === "refund-policy") {
    return (
      <div style={shellStyle}>
        <GlobalStyles />
        <LegalPage title="Refund & Cancellation Policy" content={REFUND_CONTENT} />
      </div>
    );
  }

  // /<dukaan-slug>/owner — dukaandar ka apna (branded) app: wahi OwnerArea, bas address dukaan ka
  if (/^[^/]+\/owner$/.test(path)) return <OwnerArea />;

  const slug = getSlugFromUrl();

  // Agar URL mein koi store slug hai (jaise /sharma-kirana), toh seedha customer storefront dikhao
  if (slug) {
    return <CustomerStorefrontPage slug={slug} />;
  }

  // Warna yeh homepage hai - dukaandar ka login/signup/admin area
  return <OwnerArea isRoot />;
}

// ============================================================
// LEGAL PAGES (/terms, /privacy, /refund-policy) — plain readable
// document, no login chahiye.
// ============================================================
function LegalPage({ title, content }) {
  return (
    <div style={{ maxWidth: "720px", margin: "0 auto", padding: "28px 20px 60px" }}>
      <a href="/" style={{ fontSize: "12.5px", color: "#8B8576", textDecoration: "none", display: "inline-block", marginBottom: "14px" }}>← Home par jaayein</a>
      <div style={{ fontFamily: "'Fraunces', serif", fontWeight: 700, fontSize: "24px", color: "#1A1A1A", marginBottom: "4px" }}>{title}</div>
      <div style={{ fontSize: "12px", color: "#8B8576", marginBottom: "24px" }}>{PLATFORM_NAME} · by {OPERATOR_NAME} · Last updated: {LAST_UPDATED}</div>
      {content.map((section, i) => (
        <div key={i} style={{ marginBottom: "22px" }}>
          <div style={{ fontWeight: 700, fontSize: "14.5px", color: brand.primary, marginBottom: "8px" }}>{section.heading}</div>
          {Array.isArray(section.body) ? (
            <ul style={{ margin: 0, paddingLeft: "20px", display: "flex", flexDirection: "column", gap: "6px" }}>
              {section.body.map((line, j) => (
                <li key={j} style={{ fontSize: "13px", color: "#5C5747", lineHeight: 1.6 }}>{line}</li>
              ))}
            </ul>
          ) : (
            <div style={{ fontSize: "13px", color: "#5C5747", lineHeight: 1.7, whiteSpace: "pre-line" }}>{section.body}</div>
          )}
        </div>
      ))}
    </div>
  );
}

// ============================================================
// DEMO LANDING PAGE (/demo) — sab business-type demo dukaanon ki ek
// jagah list, taaki alag-alag links yaad na rakhne padein. Prospective
// dukandaar ko sirf ek link do (dukaan-order-system.pages.dev/demo),
// wahan se apni type ki dukaan chun lega.
// ============================================================
const DEMO_STORES = [
  { businessType: "kirana", slug: "demo-kirana", name: "Ganesh Kirana Store" },
  { businessType: "medical", slug: "demo-medical", name: "Sharma Medical Store" },
  { businessType: "clothing", slug: "demo-kapde", name: "Fashion Point" },
  { businessType: "mobile", slug: "demo-mobile", name: "Digital World" },
  { businessType: "hardware", slug: "demo-hardware", name: "Shakti Hardware" },
  { businessType: "footwear", slug: "demo-footwear", name: "Step Up Footwear" },
  { businessType: "stationery", slug: "demo-stationery", name: "Vidya Book Depot" },
  { businessType: "bakery", slug: "demo-bakery", name: "Sweet Corner Bakery" },
  { businessType: "restaurant", slug: "demo-restaurant", name: "Annapurna Dhaba" },
  { businessType: "salon", slug: "demo-salon", name: "Glamour Salon & Spa" },
  { businessType: "cosmetics", slug: "demo-cosmetics", name: "Rose & Glow Cosmetics" },
  { businessType: "giftstoy", slug: "demo-toys", name: "Happy Kids Toys & Gifts" },
  { businessType: "vegetables", slug: "demo-vegetables", name: "Taaza Sabzi Mandi" },
  { businessType: "petfood", slug: "demo-petfood", name: "Paws & Tails Pet Shop" },
];

const DEMO_ICONS = { Store, Pill, Wrench, Smartphone, Shirt, BookOpen, Cake, Scissors, UtensilsCrossed, Footprints, Sparkles, Gift };

function DemoLandingPage() {
  return (
    <div style={{ minHeight: "100vh" }}>
      <div style={{ background: `linear-gradient(135deg, ${brand.primary} 0%, #123026 100%)`, padding: "32px 20px 26px", textAlign: "center" }}>
        <div style={{ color: "white", fontFamily: "'Fraunces', serif", fontWeight: 700, fontSize: "22px", marginBottom: "6px" }}>Apni Dukaan Online Le Jaayein</div>
        <div style={{ color: "rgba(255,255,255,0.7)", fontSize: "13px" }}>Neeche apni dukaan ki type chunein, dekhein kaisi dikhegi</div>
      </div>
      <div style={{
        display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: "12px",
        padding: "20px", maxWidth: "720px", margin: "0 auto",
      }}>
        {DEMO_STORES.map((d) => {
          const theme = getTheme(d.businessType);
          const Icon = DEMO_ICONS[theme.icon] || Store;
          return (
            <a
              key={d.slug}
              href={`/${d.slug}`}
              style={{
                display: "flex", flexDirection: "column", alignItems: "center", gap: "8px",
                background: "white", border: "1px solid #E3DECF", borderRadius: "14px", padding: "18px 10px",
                textDecoration: "none", boxShadow: "0 1px 3px rgba(0,0,0,0.06)",
              }}
            >
              <div style={{ width: 44, height: 44, borderRadius: "50%", background: theme.primary, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <Icon size={20} color="white" />
              </div>
              <div style={{ fontSize: "12.5px", fontWeight: 700, color: "#1A1A1A", textAlign: "center" }}>{theme.label}</div>
              <div style={{ fontSize: "10.5px", color: "#8B8576", textAlign: "center" }}>{d.name}</div>
            </a>
          );
        })}
      </div>
      <div style={{ textAlign: "center", padding: "10px 20px 30px", fontSize: "11px", color: "#8B8576" }}>
        Yeh sab sample dukaanein hain — asli dukaan bhi bilkul aisi hi dikhegi, aapke apne products ke saath.
      </div>
    </div>
  );
}

// ============================================================
// CUSTOMER-FACING STOREFRONT (public, koi login nahi chahiye)
// ============================================================
function CustomerStorefrontPage({ slug }) {
  const [store, setStore] = useState(null);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isOwnerPreview, setIsOwnerPreview] = useState(false);
  const customerViewRef = useRef(null);

  const load = useCallback(async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const storeData = await fetchStoreBySlug(slug);
      setStore(storeData);
      const productsData = await fetchProducts(storeData.id);
      setProducts(productsData);
      setError(null);
      // Agar koi dukaandar apni hi dukaan ko customer-view mein dekh raha
      // hai (jaise apna link khud khol ke check kar raha ho), to use
      // wapas apne Admin Panel mein jaane ka rasta dikhate hain — warna
      // "X" band karne ke alawa koi tareeka nahi milta tha wapas jaane ka.
      try {
        const currentUser = await getCurrentUser();
        setIsOwnerPreview(!!currentUser && storeData.is_owner === true);
      } catch {
        setIsOwnerPreview(false);
      }
    } catch (e) {
      setError("Yeh dukaan nahi mili. Link check karein.");
    } finally {
      if (!silent) setLoading(false);
    }
  }, [slug]);

  useEffect(() => { load(); }, [load]);

  // NOTE: Pehle yahan har dukaan ka apna alag installable-manifest
  // dynamically (Blob URL se) banane ki koshish ki thi, taaki customer
  // jis dukaan se install kare, icon usी dukaan pe khule. Lekin Chrome
  // dynamically-swapped (blob:) manifests ko reliably installable nahi
  // maanta — isi wajah se "Install" option kabhi dikhta hi nahi tha.
  // Isliye ab sirf ek simple, hamesha-kaam-karne-wala static manifest
  // use kar rahe hain (index.html mein already linked) — trade-off yeh
  // hai ki installed icon hamesha app ke root (/) pe khulega, kisi
  // specific dukaan pe nahi. Status-bar ka color abhi bhi store ke
  // business-type ke hisaab se badal jaata hai (yeh reliably kaam karta
  // hai, installability se koi lena-dena nahi).
  useEffect(() => {
    if (!store) return;
    const theme = getStoreTheme(store);
    let themeMeta = document.querySelector('meta[name="theme-color"]');
    if (!themeMeta) { themeMeta = document.createElement("meta"); themeMeta.name = "theme-color"; document.head.appendChild(themeMeta); }
    themeMeta.content = theme.primary;
  }, [store]);

  if (loading) return <LoadingScreen text="Loading store..." />;
  if (error || !store) return <ErrorScreen message={error || "Store not found."} />;

  // Subscription check - inactive store
  if (store.is_active === false) {
    return (
      <div style={shellStyle}>
        <GlobalStyles />
        <div style={{ background: brand.primary, padding: "14px 24px", display: "flex", alignItems: "center", gap: "10px" }}>
          <div style={{ width: 34, height: 34, borderRadius: "9px", background: "#D4A24C", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Store size={18} color={brand.dark} />
          </div>
          <div style={{ color: "white", fontFamily: "'Fraunces', serif", fontWeight: 700, fontSize: "15px" }}>{store.name}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "12px", padding: "60px 24px", textAlign: "center" }}>
          <div style={{ fontSize: "40px" }}>🔒</div>
          <div style={{ fontFamily: "'Fraunces', serif", fontWeight: 700, fontSize: "18px", color: "#1A1A1A" }}>This store isn't available right now</div>
          <div style={{ fontSize: "13px", color: "#8B8576", maxWidth: "300px" }}>This store's subscription has expired. Please contact the shop owner.</div>
        </div>
      </div>
    );
  }

  const theme = getStoreTheme(store);
  return (
    <div style={shellStyle}>
      <GlobalStyles />
      {isOwnerPreview && (
        <div style={{ background: brand.primary, padding: "8px 18px", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px" }}>
          <span style={{ fontSize: "11.5px", color: "rgba(255,255,255,0.75)" }}>👀 Aap apni dukaan customer ki tarah dekh rahe hain</span>
          <a href="/" style={{ fontSize: "11.5px", fontWeight: 700, color: "white", background: "rgba(255,255,255,0.16)", padding: "4px 12px", borderRadius: "999px", textDecoration: "none" }}>
            ← Apne Dukaan Panel mein Jaayein
          </a>
        </div>
      )}
      <StoreHeader store={store} onCartClick={() => customerViewRef.current?.openCart()} />
      <InstallAppButton role="customer" appName={store.name} label={`📲 ${store.name} ka app install karein`} helpTitle={`${store.name} ka app`} color={brand.primary} compact />
      {store.banner_images && store.banner_images.length > 0 ? null : (
        /* Business-type explainer strip — bina products dikhe bhi turant
           pata chal jaata hai yeh kis tarah ki dukaan hai (color, icon,
           emojis, ek line description), naye/demo stores ke liye khaas kaam ka. */
        <div style={{
          background: `linear-gradient(90deg, ${theme.primary}14 0%, ${theme.accent}22 100%)`,
          borderBottom: `1px solid ${theme.primary}22`,
          padding: "10px 24px",
          display: "flex", alignItems: "center", gap: "10px",
        }}>
          <span style={{ fontSize: "18px", display: "flex", gap: "2px" }}>{(theme.emojis || []).join(" ")}</span>
          <span style={{ fontSize: "11.5px", fontWeight: 600, color: theme.primaryDark }}>{theme.description}</span>
        </div>
      )}
      {/* Ads: banner wali jagah, saare chalu ads ek ke baad ek, apne button (CTA) ke saath */}
      <AdSlot audience={store.slug === "saubhagya" ? "saubhagya" : "shops"} bannerImages={store.banner_images} color={theme.primary} />
      <StoreGate store={store} primary={theme.primary}>
        <CustomerView ref={customerViewRef} store={store} products={products} onOrderPlaced={() => load(true)} />
      </StoreGate>
    </div>
  );
}

// ============================================================
// OWNER AREA (homepage) - login/signup, then dashboard/admin
// ============================================================
function OwnerArea({ isRoot = false }) {
  // isRoot: DOS ka main page (/) — ab sirf signup + Operator console. Dukaandar apne /<slug>/owner app me kaam karte hain.
  const [isOperator, setIsOperator] = useState(null); // null = checking
  const [munshiOpen, setMunshiOpen] = useState(false);
  const justSignedUp = useRef(false);
  const [welcomeOpen, setWelcomeOpen] = useState(() => !isRoot && /[?&]welcome=1/.test(window.location.search));
  const [user, setUser] = useState(undefined); // undefined = checking, null = not logged in
  const [authEvent, setAuthEvent] = useState(null);
  const [store, setStore] = useState(null);
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [hasMoreOrders, setHasMoreOrders] = useState(false);
  const [loadingMoreOrders, setLoadingMoreOrders] = useState(false);
  const [deliveryBoys, setDeliveryBoys] = useState([]);
  // Tabs ke beech phone ka Back button: har tab ek history entry banata hai, to Back dabane par
  // pichhla tab khulta hai (app band nahi hota). Dashboard par Back = normal (app se bahar).
  const [view, setViewState] = useState("dashboard");
  const viewRef = useRef("dashboard");
  const setView = (v) => {
    if (v !== viewRef.current) { try { window.history.pushState({ dosView: v }, ""); } catch { /* ignore */ } }
    viewRef.current = v;
    setViewState(v);
  };
  useEffect(() => {
    try { window.history.replaceState({ dosView: "dashboard" }, ""); } catch { /* ignore */ }
    const onPop = (e) => {
      const v = (e.state && e.state.dosView) || "dashboard";
      viewRef.current = v;
      setViewState(v);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  const [adminTab, setAdminTab] = useState(null);
  const [loadingStore, setLoadingStore] = useState(false);
  // storeChecked: server se store ka jawab (mila ya "nahi hai") sach mein aa chuka hai.
  // storeError: load fail hua (network/token) — tab "Dukaan banayein" form NAHI dikhana.
  const [storeChecked, setStoreChecked] = useState(false);
  const [storeError, setStoreError] = useState(false);
  const authSettledRef = React.useRef(false);
  const previewCustomerViewRef = useRef(null);
  const ORDERS_PAGE_SIZE = 50;

  useEffect(() => {
    // onAuthChange fire hota hai turant (current session ke saath) jab subscribe hota hai,
    // isliye sirf isी pe rely karte hain - yeh getCurrentUser() se zyada reliable hai
    // kyunki yeh login/logout ke baad bhi turant fire hota hai, koi race condition nahi.
    // Supabase background mein har kuch der baad (aur tab dobara active
    // hone par) session token check/refresh karta hai — yeh normal
    // security behavior hai, isse user badalta nahi hai. Yeh sirf
    // "TOKEN_REFRESHED" hi nahi bhejta — kabhi-kabhi tab wapas focus
    // mein aane par same user ke liye "SIGNED_IN" bhi dobara fire kar
    // deta hai (Supabase JS client ka apna internal visibility-recheck
    // behavior hai, koi asli naya login nahi). Pehle hum sirf
    // TOKEN_REFRESHED ko ignore karte the, isliye SIGNED_IN wale case
    // mein bhi poori dukaan reload ho jaati thi aur khula hua
    // form/edit reset ho jaata tha. Ab hum event ke naam ke bajaye
    // "kya user wahi purana hai" check karte hain — agar haan, to koi
    // bhi event ho, reload nahi karte (PASSWORD_RECOVERY ko chhodkar,
    // jo hamesha handle karna zaroori hai).
    let hasInitialized = false;
    let prevUserId = null;
    const unsubscribe = onAuthChange((u, event) => {
      authSettledRef.current = true;
      const newUserId = u?.id || null;
      // Pehla event hamesha process karo, chahe user null hi kyun na ho —
      // warna (jab koi logged-in nahi hai) newUserId aur prevUserId dono
      // null match ho jaate the, "same user" samajh kar setUser kabhi
      // call hi nahi hota tha, aur app "Check ho raha hai..." par
      // hamesha ke liye atki reh jaati thi (naya bug tha, ab fix).
      const isSameUser = hasInitialized && newUserId === prevUserId;
      hasInitialized = true;
      prevUserId = newUserId;

      if (event === "PASSWORD_RECOVERY") {
        setAuthEvent(event);
        return;
      }
      if (isSameUser) {
        return; // background session-check hai, asli login/logout nahi — kuch reload nahi karna
      }
      setUser(u);
      setAuthEvent(event);
    });
    return unsubscribe;
  }, []);

  const loadStoreData = useCallback(async (silent = false) => {
    if (!user) return;
    try {
      if (!silent) setLoadingStore(true);
      // Network/token ki chhoti dikkat ho to 3 baar try karo, tab hi haar maano
      let storeData;
      let lastErr = null;
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          storeData = await fetchStoreByUserId(user.id);
          lastErr = null;
          break;
        } catch (e) {
          lastErr = e;
          await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
        }
      }
      if (lastErr) throw lastErr;
      setStore(storeData);
      setStoreChecked(true);
      setStoreError(false);
      if (storeData) {
        const [productsData, ordersData, deliveryBoysData] = await Promise.all([
          fetchProducts(storeData.id),
          fetchOrders(storeData.id, { limit: ORDERS_PAGE_SIZE }),
          fetchDeliveryBoys(storeData.id),
        ]);
        setProducts(productsData);
        setOrders(ordersData);
        setHasMoreOrders(ordersData.length === ORDERS_PAGE_SIZE);
        setDeliveryBoys(deliveryBoysData);
      }
    } catch (e) {
      console.error(e);
      // Store pehle se load hai to purana dikhta rahe; nahi to error screen
      setStoreError(true);
    } finally {
      if (!silent) setLoadingStore(false);
    }
  }, [user]);

  // "Purane Orders Dekhein" — abhi jo sabse purana order list mein hai
  // usse pehle wale 50 aur laata hai (cursor-based, offset-based nahi —
  // isliye naye order aane par bhi duplicate/missing rows nahi aate).
  const loadMoreOrders = useCallback(async () => {
    if (!store || orders.length === 0) return;
    setLoadingMoreOrders(true);
    try {
      const oldestCreatedAt = orders[orders.length - 1].created_at;
      const more = await fetchOrders(store.id, { limit: ORDERS_PAGE_SIZE, before: oldestCreatedAt });
      setOrders((prev) => [...prev, ...more]);
      setHasMoreOrders(more.length === ORDERS_PAGE_SIZE);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingMoreOrders(false);
    }
  }, [store, orders]);

  useEffect(() => {
    if (user) {
      loadStoreData();
    } else {
      setStoreChecked(false);
      setStoreError(false);
    }
  }, [user, loadStoreData]);

  useEffect(() => {
    if (!store) return;
    const unsubscribe = subscribeToOrders(store.id, (newOrder) => {
      setOrders((prev) => [newOrder, ...prev]);
    });
    return unsubscribe;
  }, [store]);

  useEffect(() => {
    if (!isRoot || !user) { setIsOperator(null); return; }
    let live = true;
    checkIsSuperAdmin(user.email).then((r) => { if (live) setIsOperator(!!r); }).catch(() => { if (live) setIsOperator(false); });
    return () => { live = false; };
  }, [isRoot, user]);

  if (user === undefined) return <LoadingScreen text="Check ho raha hai..." />;

  // Password-reset link se aaya hai — dashboard mein seedha na jaane dein,
  // pehle naya password set karwayein.
  if (authEvent === "PASSWORD_RECOVERY") {
    return (
      <div style={shellStyle}>
        <GlobalStyles />
        <ResetPasswordScreen onDone={() => setAuthEvent(null)} />
      </div>
    );
  }

  if (!user) {
    return (
      <div style={shellStyle}>
        <GlobalStyles />
        <AuthGate onAuthed={(u) => setUser(u)} />
      </div>
    );
  }

  // DOS main page (/): operator ko console, dukaandar ko uski apni app par bhejo
  if (isRoot) {
    if (isOperator === null) return <LoadingScreen text="Check ho raha hai..." />;
    if (isOperator) return <div style={shellStyle}><GlobalStyles /><SuperAdminApp /></div>;
    // "Operator login" link (/?operator=1) par par koi aur (dukaan wala) account logged-in hai
    if (/[?&]operator=1/.test(window.location.search)) {
      return (
        <div style={shellStyle}>
          <GlobalStyles />
          <div style={{ maxWidth: "340px", margin: "90px auto", padding: "0 18px", textAlign: "center" }}>
            <div style={{ fontFamily: "'Fraunces', serif", fontWeight: 700, fontSize: "17px", marginBottom: "6px" }}>Operator login</div>
            <div style={{ fontSize: "12.5px", color: "#5C5747", marginBottom: "16px" }}>
              This phone is logged in as <b>{user.email}</b>, which is not an operator account. Log out first, then log in with the operator email.
            </div>
            <button onClick={async () => { await signOut(); window.location.replace("/?operator=1"); }} style={{ background: brand.primary, color: "white", border: "none", borderRadius: "9px", padding: "10px 22px", fontSize: "13px", fontWeight: 700, cursor: "pointer" }}>Log out and continue</button>
            <div style={{ marginTop: "12px" }}>
              <button onClick={() => { window.location.replace("/"); }} style={{ background: "transparent", border: "none", color: "#8B8576", fontSize: "12px", cursor: "pointer", textDecoration: "underline" }}>Cancel</button>
            </div>
          </div>
        </div>
      );
    }
    if (loadingStore || (!storeChecked && !storeError)) return <LoadingScreen text="Dukaan load ho rahi hai..." />;
    if (store && store.slug) {
      window.location.replace("/" + store.slug + "/owner" + (justSignedUp.current ? "?welcome=1" : ""));
      return <LoadingScreen text="Opening your shop app..." />;
    }
  }

  if (loadingStore || (!storeChecked && !storeError)) return <LoadingScreen text="Dukaan load ho rahi hai..." />;

  // Load fail hua (internet/session) — dukaan hai, bas abhi aa nahi paayi. Naya form NAHI.
  if (!store && storeError) {
    return (
      <div style={shellStyle}>
        <GlobalStyles />
        <div style={{ maxWidth: "340px", margin: "90px auto", padding: "0 18px", textAlign: "center" }}>
          <div style={{ fontFamily: "'Fraunces', serif", fontWeight: 700, fontSize: "17px", marginBottom: "6px" }}>Dukaan load nahi ho paayi</div>
          <div style={{ fontSize: "12.5px", color: "#8B8576", marginBottom: "16px" }}>Internet ya connection ki dikkat ho sakti hai. Aapki dukaan safe hai.</div>
          <button onClick={() => { setStoreError(false); loadStoreData(); }} style={{ background: brand.primary, color: "white", border: "none", borderRadius: "9px", padding: "11px 22px", fontSize: "13px", fontWeight: 700, cursor: "pointer" }}>Dobara Koshish Karein</button>
          <div style={{ marginTop: "14px" }}>
            <button onClick={signOut} style={{ background: "transparent", border: "1px solid #E3DECF", borderRadius: "8px", padding: "8px 16px", fontSize: "12px", fontWeight: 700, color: "#5C5747", cursor: "pointer" }}>Logout</button>
          </div>
        </div>
      </div>
    );
  }

  // User logged in hai but uski koi store nahi hai abhi
  if (!store) {
    return (
      <div style={shellStyle}>
        <GlobalStyles />
        <div style={{ maxWidth: "380px", margin: "60px auto", padding: "0 18px" }}>
          <div style={{ textAlign: "center", marginBottom: "18px" }}>
            <div style={{ width: 50, height: 50, borderRadius: "12px", background: "#D4A24C", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 12px" }}>
              <Store size={24} color={brand.dark} />
            </div>
            <div style={{ fontFamily: "'Fraunces', serif", fontWeight: 700, fontSize: "17px" }}>Aapki Koi Dukaan Nahi Hai Abhi</div>
            <div style={{ fontSize: "12.5px", color: "#8B8576", marginTop: "4px" }}>Neeche details bharkar apni dukaan banayein</div>
          </div>
          <StoreDetailsForm user={user} onDone={() => { justSignedUp.current = true; loadStoreData(); }} />
          <div style={{ textAlign: "center", marginTop: "16px", fontSize: "12px", color: "#8B8576" }}>
            Login: {user?.email}
            <div>
              <button onClick={signOut} style={{ marginTop: "8px", background: "transparent", border: "1px solid #E3DECF", borderRadius: "8px", padding: "8px 16px", fontSize: "12px", fontWeight: 700, color: "#5C5747", cursor: "pointer" }}>
                Logout / Dusre account se login karein
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Subscription expire ho gayi ya inactive hai - payment page dikhao
  const isSubscriptionActive = store.is_active !== false &&
    store.subscription_expires_at &&
    new Date(store.subscription_expires_at) > new Date();

  if (!isSubscriptionActive) {
    return (
      <div style={shellStyle}>
        <GlobalStyles />
        <div style={{ background: brand.primary, padding: "14px 24px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <div style={{ width: 34, height: 34, borderRadius: "9px", background: "#D4A24C", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Store size={18} color={brand.dark} />
            </div>
            <div style={{ color: "white", fontFamily: "'Fraunces', serif", fontWeight: 700, fontSize: "15px" }}>{store.name}</div>
          </div>
          <AccountSwitcher style={{ marginRight: 6 }} />
          <button onClick={signOut} style={{ background: "rgba(255,255,255,0.12)", border: "none", borderRadius: "8px", width: 34, height: 34, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", color: "white" }}>
            <LogOut size={15} />
          </button>
        </div>
        {store.subscription_expires_at && new Date(store.subscription_expires_at) < new Date() && (
          <div style={{ background: "#FDECEA", padding: "10px 18px", textAlign: "center", fontSize: "12.5px", color: "#B3261E", fontWeight: 600 }}>
            ⚠️ Aapki subscription expire ho gayi hai — neeche renew karein
          </div>
        )}
        <RazorpaySubscription
          store={store}
          user={user}
          onSuccess={() => loadStoreData()}
        />
      </div>
    );
  }

  // Shopkeeper apni dukaan "customer ki tarah" dekhna chahta hai — pehle
  // iske liye asli link kholni padti thi (app se bahar), ab yeh sirf ek
  // local view hai: already-loaded store/products hi reuse hote hain, koi
  // naya fetch/navigation/reload nahi hota, "Wapas Admin" bhi instant hai.
  if (view === "storepreview") {
    const previewTheme = getStoreTheme(store);
    return (
      <div style={shellStyle}>
        <GlobalStyles />
        <div style={{ background: brand.primary, padding: "8px 18px", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", flexWrap: "wrap" }}>
          <span style={{ fontSize: "11.5px", color: "rgba(255,255,255,0.75)" }}>👀 Customers ko aapki dukaan aisi dikhti hai</span>
          <button
            onClick={() => setView("dashboard")}
            style={{ fontSize: "11.5px", fontWeight: 700, color: "white", background: "rgba(255,255,255,0.16)", border: "none", padding: "4px 12px", borderRadius: "999px", cursor: "pointer" }}
          >
            ← Wapas Admin Panel Mein Jaayein
          </button>
        </div>
        <StoreHeader store={store} onCartClick={() => previewCustomerViewRef.current?.openCart()} />
        {store.banner_images && store.banner_images.length > 0 ? null : (
          <div style={{
            background: `linear-gradient(90deg, ${previewTheme.primary}14 0%, ${previewTheme.accent}22 100%)`,
            borderBottom: `1px solid ${previewTheme.primary}22`,
            padding: "10px 24px",
            display: "flex", alignItems: "center", gap: "10px",
          }}>
            <span style={{ fontSize: "18px", display: "flex", gap: "2px" }}>{(previewTheme.emojis || []).join(" ")}</span>
            <span style={{ fontSize: "11.5px", fontWeight: 600, color: previewTheme.primaryDark }}>{previewTheme.description}</span>
          </div>
        )}
        <AdSlot audience={store.slug === "saubhagya" ? "saubhagya" : "shops"} bannerImages={store.banner_images} color={previewTheme.primary} />
        <StoreGate store={store} primary={previewTheme.primary}>
          <CustomerView ref={previewCustomerViewRef} store={store} products={products} onOrderPlaced={() => loadStoreData(true)} />
        </StoreGate>
      </div>
    );
  }

  const newOrderCount = orders.filter((o) => o.status === "New").length;
  const silentRefresh = () => loadStoreData(true);

  // Salon/Beauty Parlour (booking-mode) mein services bikti hain, stock
  // nahi — isliye wahan Purchase tab hide hai (Delivery Staff tab jaisa).
  const showPurchaseTab = !isBookingCategory(store.business_type);
  const showKitchenTab = store.business_type === "restaurant";
  const visibleNavTabs = NAV_TABS.filter((t) => (t !== "purchase" || showPurchaseTab) && (t !== "kitchen" || showKitchenTab));

  const handleToggleOpen = async () => {
    const newValue = !(store.is_open !== false);
    setStore((s) => ({ ...s, is_open: newValue })); // turant UI update, wait nahi
    try {
      await toggleStoreOpen(store.id, newValue);
    } catch (e) {
      setStore((s) => ({ ...s, is_open: !newValue })); // fail hua to wapas purani state
      alert("Status badalte waqt error aaya: " + friendlyError(e));
    }
  };

  return (
    <div style={shellStyle}>
      <GlobalStyles />
      <div style={{
        background: getHeaderBackground(getStoreTheme(store)),
        backgroundImage: `${getHeaderBackground(getStoreTheme(store))}, repeating-linear-gradient(135deg, rgba(255,255,255,0.05) 0px, rgba(255,255,255,0.05) 1px, transparent 1px, transparent 12px)`,
        padding: "14px 24px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", flexWrap: "wrap",
      }}>
        <StoreHeaderBrand store={store} editable onToggleOpen={handleToggleOpen} showTagline={false} onGoVerilo={() => setView("verilo")} />

        <div className="ddemo-nav-wrap" style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <div className="ddemo-toggle-track" style={{ overflowX: "auto", WebkitOverflowScrolling: "touch", flexShrink: 1 }}>
            <button className={`ddemo-toggle-btn ${view === "dashboard" ? "active" : ""}`} onClick={() => setView("dashboard")}>
              <LayoutGrid size={13} /> Orders
              {newOrderCount > 0 && <span style={{ background: "#B3261E", color: "white", fontSize: "10px", fontWeight: 700, borderRadius: "999px", padding: "1px 6px" }}>{newOrderCount}</span>}
            </button>
            {showKitchenTab && (
              <button className={`ddemo-toggle-btn ${view === "kitchen" ? "active" : ""}`} onClick={() => setView("kitchen")}>
                <ChefHat size={13} /> Kitchen
              </button>
            )}
            <button className={`ddemo-toggle-btn ${view === "khata" ? "active" : ""}`} onClick={() => setView("khata")}>
              <BookText size={13} /> Khata
            </button>
            <button className={`ddemo-toggle-btn ${view === "quickbill" ? "active" : ""}`} onClick={() => setView("quickbill")}>
              <Zap size={13} /> Bill
            </button>
            {showPurchaseTab && (
              <button className={`ddemo-toggle-btn ${view === "purchase" ? "active" : ""}`} onClick={() => setView("purchase")}>
                <Truck size={13} /> Purchase
              </button>
            )}
            {/* Shopkeeper apni dukaan ko customer ki nazar se, isi SPA ke andar,
                bina kisi navigation/reload ke dekh sake — pehle sirf link
                share/copy hoti thi, dekhne ke liye app se bahar jaana padta
                tha. Ab yeh sirf ek local view-switch hai (jaisa Orders/Khata/
                Bill/Admin tabs), turant "Wapas" bhi usi tarah instant hai. */}
            <button className={`ddemo-toggle-btn ${view === "storepreview" ? "active" : ""}`} onClick={() => setView("storepreview")}>
              <Eye size={13} /> Dukaan
            </button>
            <button className={`ddemo-toggle-btn ${view === "admin" ? "active" : ""}`} onClick={() => { setAdminTab(null); setView("admin"); }}>
              <ShieldCheck size={13} /> Admin
            </button>
          </div>
          <AccountSwitcher style={{ marginRight: 6 }} />
          <button onClick={signOut} title="Logout" style={{ background: "rgba(255,255,255,0.12)", border: "none", borderRadius: "8px", width: 34, height: 34, minWidth: 34, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", color: "white" }}>
            <LogOut size={15} />
          </button>
        </div>
      </div>

      {/* Tagline ki line ke daayein chhota "Munshi" button — dabane par popup me report / udhaar / purane customers */}
      <div style={{ display: "flex", alignItems: "center", background: "#EFE9D8" }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          {(store.tagline || store.address) && <ScrollingTicker text={store.tagline || store.address} />}
        </div>
        <button type="button" onClick={() => setMunshiOpen(true)} aria-label="Munshi Ji"
          style={{ flexShrink: 0, margin: "3px 8px 3px 6px", border: "none", cursor: "pointer", fontFamily: "inherit", background: brand.primary, color: "#fff", fontSize: 11.5, fontWeight: 800, borderRadius: 999, padding: "5px 12px", boxShadow: "0 1px 3px rgba(0,0,0,0.25)" }}>
          🧾 Munshi
        </button>
      </div>
      {munshiOpen && (
        <div onClick={() => setMunshiOpen(false)} style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "flex-start", justifyContent: "center", padding: "24px 12px", overflowY: "auto" }}>
          <div onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: 520, background: "#F7F5F0", borderRadius: 16, padding: 14 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
              <div style={{ fontWeight: 800, fontSize: 16, color: brand.primary }}>🧾 Munshi Ji</div>
              <button type="button" onClick={() => setMunshiOpen(false)} aria-label="Close" style={{ border: "none", background: "#fff", borderRadius: "50%", width: 32, height: 32, fontSize: 16, cursor: "pointer" }}>✕</button>
            </div>
            <OwnerHelper store={store} products={products} />
          </div>
        </div>
      )}

      {(() => {
        const renewal = getRenewalState(store);
        if (!renewal.expiringSoon) return null;
        return (
          <div style={{ background: "#FFF4DB", borderBottom: "1px solid #E8C877", padding: "9px 18px", display: "flex", alignItems: "center", justifyContent: "center", gap: "10px", flexWrap: "wrap", fontSize: "12.5px", color: "#8A6A0F", fontWeight: 700 }}>
            <span>⚠️ Subscription {Math.max(renewal.daysLeft, 0)} din mein khatam hogi</span>
            <button onClick={() => { setAdminTab("subscription"); setView("admin"); }} style={{ background: brand.primary, color: "white", border: "none", borderRadius: "7px", padding: "5px 12px", fontSize: "11.5px", fontWeight: 800, cursor: "pointer" }}>
              Renew Karein
            </button>
          </div>
        );
      })()}

      {view === "dashboard" && welcomeOpen && !isStandaloneNow() && (
        <div style={{ background: "#FFF4DB", borderBottom: "1px solid #E8C877", padding: "14px 18px", textAlign: "center" }}>
          <div style={{ fontFamily: "'Fraunces', serif", fontWeight: 700, fontSize: "15px", marginBottom: "4px" }}>🎉 Welcome! Your shop is ready</div>
          <div style={{ fontSize: "12.5px", color: "#5C5747", marginBottom: "10px" }}>
            Install your own shop app now. It will appear on your phone with your shop name <b>{store.name}</b> and your logo. Open orders from this app every day.
          </div>
          <div style={{ display: "flex", gap: "8px", justifyContent: "center", alignItems: "center", flexWrap: "wrap" }}>
            <InstallAppButton role="shop-owner" appName={store.name} lang="en" label="📲 Install my shop app" helpTitle={`${store.name} app`} color={brand.primary} />
            <button onClick={() => { setWelcomeOpen(false); try { window.history.replaceState(window.history.state, "", window.location.pathname); } catch { /* ignore */ } }} style={{ background: "transparent", border: "1px solid #E3DECF", borderRadius: "8px", padding: "8px 14px", fontSize: "12px", cursor: "pointer", color: "#5C5747" }}>Later</button>
          </div>
        </div>
      )}

      {view === "dashboard" && <PlatformMessages />}
      {view === "dashboard" && <AdSlot audience="owners" color={brand.primary} />}

      {view === "dashboard" && <OwnerToolsBar store={store} onGoStaff={() => { setAdminTab("staff"); setView("admin"); }} />}

      {view === "dashboard" && <DashboardView store={store} products={products} orders={orders} deliveryBoys={deliveryBoys} hasMoreOrders={hasMoreOrders} loadingMoreOrders={loadingMoreOrders} onLoadMoreOrders={loadMoreOrders} onRefresh={silentRefresh} />}
      {view === "kitchen" && showKitchenTab && <KitchenScreen store={store} orders={orders} onRefresh={silentRefresh} />}
      {view === "khata" && <div style={{ padding: "16px 0 40px" }}><KhataPanel store={store} /></div>}
      {view === "quickbill" && <div style={{ maxWidth: "600px", margin: "0 auto", padding: "16px 18px 40px" }}><QuickBill store={store} products={products} onOrderPlaced={silentRefresh} /></div>}
      {view === "purchase" && showPurchaseTab && <div style={{ maxWidth: "600px", margin: "0 auto", padding: "16px 18px 40px" }}><PurchasePanel store={store} products={products} onRefresh={silentRefresh} /></div>}
      {view === "verilo" && <VeriloManager store={store} onRefresh={silentRefresh} onBack={() => setView("dashboard")} onGoSubscription={() => { setAdminTab("subscription"); setView("admin"); }} />}
      {view === "admin" && <AdminPanel key={adminTab || "default"} store={store} products={products} user={user} onRefresh={silentRefresh} initialTab={adminTab || undefined} />}
    </div>
  );
}

// ============================================================
// SHARED UI PIECES
// ============================================================
function StoreHeader({ store, onCartClick }) {
  const theme = getStoreTheme(store);
  const isAuto = !!store.auto_hours_enabled;
  const [, forceTick] = useState(0);
  useEffect(() => {
    if (!isAuto) return;
    const id = setInterval(() => forceTick((t) => t + 1), 30000);
    return () => clearInterval(id);
  }, [isAuto]);
  const isOpen = isAuto ? computeAutoOpenStatus(store.opens_at, store.closes_at) : store.is_open !== false;
  // Logo par 2 second me 5 tap = chhupa "Shop owner login" (customer page par phanse owner ke liye)
  const [ownerSheet, setOwnerSheet] = useState(false);
  const logoTaps = useRef([]);
  const onLogoTap = () => {
    const now = Date.now();
    logoTaps.current = [...logoTaps.current.filter((t) => now - t < 2000), now];
    if (logoTaps.current.length >= 5) { logoTaps.current = []; setOwnerSheet(true); }
  };

  return (
    <div style={{
      background: getHeaderBackground(theme),
      backgroundImage: `${getHeaderBackground(theme)}, repeating-linear-gradient(135deg, rgba(255,255,255,0.05) 0px, rgba(255,255,255,0.05) 1px, transparent 1px, transparent 12px)`,
      padding: "14px 18px 16px",
    }}>
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "10px" }}>
        {/* Logo — left */}
        <div onClick={onLogoTap} style={{
          width: 38, height: 38, borderRadius: "9px", flexShrink: 0, overflow: "hidden", cursor: "default", userSelect: "none", WebkitTapHighlightColor: "transparent",
          display: "flex", alignItems: "center", justifyContent: "center",
          background: "white", border: "1px solid rgba(255,255,255,0.3)", boxShadow: "0 2px 6px rgba(0,0,0,0.25)",
        }}>
          {store.logo_url
            ? <img src={store.logo_url} alt={`${store.name} logo`} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            : <Store size={18} color={theme.primary} strokeWidth={2.2} />
          }
        </div>

        {/* Right — Salon/Beauty Parlour mein Cart nahi (booking flow
            hai, cart nahi) — sirf ☰ Menu. Baaki sab business types mein
            Cart + ☰ Menu dono. */}
        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexShrink: 0 }}>
          {!isBookingCategory(store.business_type) && (
            <button
              onClick={onCartClick}
              title="Cart"
              style={{ width: 34, height: 34, borderRadius: "50%", background: "rgba(255,255,255,0.14)", border: "none", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}
            >
              <ShoppingCart size={16} color="white" />
            </button>
          )}
          <HeaderMenu store={store} theme={theme} />
        </div>
      </div>
      {ownerSheet && (
        <div onClick={() => setOwnerSheet(false)} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.55)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100000, padding: 16 }}>
          <div onClick={(e) => e.stopPropagation()} style={{ background: "#fff", borderRadius: 14, padding: "20px 22px", width: "100%", maxWidth: 300, textAlign: "center", boxShadow: "0 20px 50px rgba(0,0,0,.35)" }}>
            <div style={{ fontWeight: 800, fontSize: 15, color: "#1A1A1A", marginBottom: 4 }}>Shop owner?</div>
            <div style={{ fontSize: 12.5, color: "#6b7280", marginBottom: 14 }}>Log in to your dashboard</div>
            <a href={`/${store.slug}/owner`} style={{ display: "block", background: theme.primary, color: "#fff", padding: "11px 14px", borderRadius: 9, fontSize: 14, fontWeight: 700, textDecoration: "none" }}>🔑 Owner login</a>
            <div onClick={() => setOwnerSheet(false)} style={{ color: "#9CA3AF", fontSize: 12, marginTop: 12, cursor: "pointer" }}>Close</div>
          </div>
        </div>
      )}

      {/* Center — Naam / Tagline / Open+Timings, teeno ek hi jagah stack
          mein — pehle yeh 3 alag jagah bikhre hue the (naam logo ke
          bagal mein left-aligned, tagline uske neeche chhoti si, aur
          timings ek bilkul alag strip mein header ke bahar) */}
      <div style={{ textAlign: "center", marginTop: "-4px" }}>
        <div style={{ color: "white", fontFamily: "'Fraunces', serif", fontWeight: 700, fontSize: "16.5px", lineHeight: 1.25 }}>{store.name}</div>
        {(store.tagline || theme.description) && (
          <div style={{ color: "rgba(255,255,255,0.65)", fontSize: "11px", marginTop: "2px" }}>{store.tagline || theme.description}</div>
        )}
        <div style={{ display: "inline-flex", alignItems: "center", gap: "5px", marginTop: "5px", background: "rgba(255,255,255,0.14)", borderRadius: "999px", padding: "3px 10px" }}>
          <span style={{ width: 6, height: 6, borderRadius: "50%", background: isOpen ? "#4CAF50" : "#D32F2F", flexShrink: 0 }} />
          <span style={{ color: isOpen ? "#8FE398" : "#FF9B9B", fontSize: "10.5px", fontWeight: 800 }}>{isOpen ? "Open" : "Closed"}</span>
          {store.timings && <span style={{ color: "rgba(255,255,255,0.65)", fontSize: "10.5px" }}>• {store.timings}</span>}
        </div>
      </div>
    </div>
  );
}

// ☰ Menu — "Order Track Karein" aur "Mera Khata" pehle header mein
// alag-alag pill buttons the (customer ko confusing lagta tha, header
// bhara-bhara dikhta tha). Ab dono isi ek dropdown ke andar hain — header
// mein sirf ek chhota ☰ icon dikhta hai.
function HeaderMenu({ store, theme }) {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ position: "relative" }}>
      <button
        onClick={() => setOpen((o) => !o)}
        title="Menu"
        style={{ width: 34, height: 34, borderRadius: "50%", background: "rgba(255,255,255,0.14)", border: "none", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}
      >
        <Menu size={16} color="white" />
      </button>
      {open && (
        <>
          <div onClick={() => setOpen(false)} style={{ position: "fixed", inset: 0, zIndex: 60 }} />
          <div
            style={{
              position: "absolute", top: "calc(100% + 8px)", right: 0, zIndex: 70, minWidth: "210px",
              background: theme.primaryDark, borderRadius: "12px", padding: "8px",
              boxShadow: "0 12px 30px rgba(0,0,0,0.35)",
              display: "flex", flexDirection: "column", gap: "6px",
            }}
          >
            {/* Note: is panel par onClick={() => setOpen(false)} jaan-
                bujh kar NAHI hai — "Order Track Karein"/"Mera Khata"
                click karte hi apna modal kholte hain (apna khud ka
                open-state rakhte hain); agar yahan bhi close-on-click
                hota, to click bubble hoke turant poora dropdown (aur
                usके andar ke buttons, unke modal-state samet) unmount
                kar deta — modal kabhi dikhta hi nahi. Bahar click karne
                (upar wali fixed overlay) se hi dropdown band hota hai. */}
            <OrderTrackingButton store={store} />
            <CustomerKhataButton store={store} />
          </div>
        </>
      )}
    </div>
  );
}

// Store ke opens_at/closes_at (Postgres "HH:MM:SS" text) aur abhi ke
// time se decide karta hai dukaan khuli hai ya nahi. Raat paar hone
// wale hours (jaise 6pm se 2am) ko bhi sahi handle karta hai.
function computeAutoOpenStatus(opensAt, closesAt) {
  if (!opensAt || !closesAt) return true; // time set hi nahi hai to default open dikhao
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const [oh, om] = opensAt.split(":").map(Number);
  const [ch, cm] = closesAt.split(":").map(Number);
  const openMin = oh * 60 + (om || 0);
  const closeMin = ch * 60 + (cm || 0);
  if (closeMin > openMin) return nowMin >= openMin && nowMin < closeMin;
  return nowMin >= openMin || nowMin < closeMin; // raat paar (overnight) hours
}

// Ek line ka continuous scrolling ticker — right se enter hoke left se
// exit hota hai, phir loop ho jaata hai (news-channel jaisa). Store ki
// tagline dikhane ke liye, jab wo header mein jagah nahi le sakti.
function ScrollingTicker({ text }) {
  return (
    <div style={{ background: "#EFE9D8", overflow: "hidden", whiteSpace: "nowrap", padding: "6px 0" }}>
      <div className="ddemo-ticker-text" style={{ display: "inline-block", fontSize: "11.5px", fontWeight: 600, color: "#5C5747" }}>
        {text}
      </div>
    </div>
  );
}

function StoreHeaderBrand({ store, editable, onToggleOpen, showTagline = true, onGoVerilo }) {
  const theme = getStoreTheme(store);
  const isAuto = !!store.auto_hours_enabled;
  const [, forceTick] = useState(0);
  useEffect(() => {
    if (!isAuto) return;
    // Har 30 second mein re-check karte hain taaki opening/closing time
    // cross hote hi badge khud ba khud flip ho jaaye, page refresh na
    // karna pade.
    const id = setInterval(() => forceTick((t) => t + 1), 30000);
    return () => clearInterval(id);
  }, [isAuto]);
  const isOpen = isAuto ? computeAutoOpenStatus(store.opens_at, store.closes_at) : store.is_open !== false;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "10px", flex: 1, minWidth: 0 }}>
      {/* Dukaan ka apna logo — primary identity, left mein (jahan pehle
          nazar jaati hai). Logo na ho to neutral placeholder tile. */}
      <div data-mascot-logo="1" style={{
        width: 38, height: 38, borderRadius: "9px", flexShrink: 0, overflow: "hidden",
        display: "flex", alignItems: "center", justifyContent: "center",
        background: "white",
        border: "1px solid rgba(255,255,255,0.3)",
        boxShadow: "0 2px 6px rgba(0,0,0,0.25)",
      }}>
        {store.logo_url
          ? <img src={store.logo_url} alt={`${store.name} logo`} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          : <Store size={18} color={theme.primary} strokeWidth={2.2} />
        }
      </div>

      <div style={{ minWidth: 0, flex: 1 }}>
        {/* Naam lambi ho to bhi single line mein hi rahe (ellipsis se
            "..." kat jaaye) — pehle koi width-limit na hone se yeh
            2-3 lines mein bikhar jaata tha mobile par, dusre header
            buttons ko bhi squeeze kar deta tha. */}
        <div style={{ color: "white", fontFamily: "'Fraunces', serif", fontWeight: 700, fontSize: "15px", lineHeight: 1.2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{store.name}</div>
        <div style={{ display: "flex", alignItems: "center", gap: "6px", marginTop: "2px", minWidth: 0 }}>
          {showTagline && (
            <div style={{ color: "rgba(255,255,255,0.6)", fontSize: "10.5px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0 }}>{store.tagline || store.address}</div>
          )}
          {/* Open/Closed status — customer ko turant pata chale abhi order
              lene ke liye khuli hai ya nahi. Dukaandar ke liye yehi pill
              tap karne se turant toggle bhi ho jaata hai (settings mein
              jaane ki zaroorat nahi). */}
          <button
            onClick={editable && !isAuto ? onToggleOpen : undefined}
            disabled={!editable || isAuto}
            title={isAuto ? "Automatic hai (Store Settings mein set kiya hua time)" : undefined}
            className={editable && !isAuto ? "ddemo-btn" : undefined}
            style={{
              display: "flex", alignItems: "center", gap: "4px", flexShrink: 0,
              background: isOpen ? "rgba(76,175,80,0.22)" : "rgba(211,47,47,0.25)",
              color: isOpen ? "#8FE398" : "#FF9B9B",
              border: "none", borderRadius: "999px", padding: "2px 8px 2px 6px",
              fontSize: "9.5px", fontWeight: 800, cursor: editable && !isAuto ? "pointer" : "default",
            }}
          >
            <span style={{ width: 5, height: 5, borderRadius: "50%", background: isOpen ? "#4CAF50" : "#D32F2F" }} />
            {isOpen ? "OPEN" : "BAND HAI"}{isAuto ? " 🕐" : ""}
          </button>
          {/* Verilo (doosra app) ka chhota gold button — sirf dukaandar ke header me (onGoVerilo diya ho tabhi).
              Dabane par Verilo Management page khulta hai. Dot = maujooda setting (store.verilo_opt_in). */}
          {onGoVerilo && (() => {
            // Hamesha Verilo Management page kholta hai. Sirf label/dot status batate hain:
            //   live -> "● Verilo ↗" | off -> "Enable Verilo" | paused -> "Verilo Paused"
            const vb = veriloButtonState(store);
            const label = vb.status === "live" ? "Verilo ↗" : vb.status === "paused" ? "Verilo Paused" : "Enable Verilo";
            return (
              <button type="button" onClick={onGoVerilo} className="ddemo-btn"
                title={vb.status === "live" ? "Verilo par aapki dukaan live hai — manage karein" : vb.status === "paused" ? "Verilo listing paused hai — dekhein kyun" : "Verilo par apni dukaan dikhayein"}
                style={{
                  display: "flex", alignItems: "center", gap: "4px", flexShrink: 0, cursor: "pointer", fontFamily: "inherit",
                  background: "#D4A24C", color: "#2B1D00", border: "none", borderRadius: "999px", padding: "2px 8px 2px 6px",
                  fontSize: "9.5px", fontWeight: 800, boxShadow: "0 1px 4px rgba(0,0,0,0.3)",
                }}>
                <span style={{ width: 6, height: 6, borderRadius: "50%", background: vb.status === "live" ? "#1F8A4C" : "transparent", border: vb.status === "live" ? "none" : "1.2px solid #2B1D00" }} />
                {label}
              </button>
            );
          })()}
        </div>
      </div>
    </div>
  );
}

function LoadingScreen({ text }) {
  return (
    <div style={shellStyle}>
      <GlobalStyles />
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "12px", padding: "60px 0", color: "#5C5747" }}>
        <Loader2 size={28} className="spin" />
        <div style={{ fontSize: "13px", fontWeight: 600 }}>{text}</div>
      </div>
    </div>
  );
}

function ErrorScreen({ message }) {
  return (
    <div style={shellStyle}>
      <GlobalStyles />
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "10px", padding: "60px 24px", color: "#B3261E", textAlign: "center" }}>
        <AlertTriangle size={28} />
        <div style={{ fontSize: "14px", fontWeight: 700 }}>{message}</div>
      </div>
    </div>
  );
}

function GlobalStyles() {
  return (
    <style>{`
      @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Fraunces:opsz,wght@9..144,500;9..144,700;9..144,800&display=swap');
      .ddemo-btn { transition: transform 0.12s ease, filter 0.12s ease; }
      .ddemo-btn:active { transform: scale(0.97); }
      .ddemo-btn:hover { filter: brightness(1.04); }
      .ddemo-card { transition: box-shadow 0.18s ease, transform 0.18s ease; box-shadow: 0 1px 2px rgba(26,26,26,0.04); }
      .ddemo-card:hover { box-shadow: 0 6px 18px -8px rgba(26,26,26,0.18); }
      .ddemo-stepper-btn { transition: background 0.15s ease, transform 0.1s ease; }
      .ddemo-stepper-btn:hover { background: #F0EEE6; }
      .ddemo-stepper-btn:active { transform: scale(0.92); }
      .ddemo-spin { animation: ddemoSpin 0.8s linear infinite; }
      @keyframes ddemoSpin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      /* Masonry product grid — Pinterest jaisa varied-size look. CSS multi-column
         layout use kiya hai taaki har card apni natural image height ke hisaab
         se fit ho jaaye, bina JS calculation ke. */
      .ddemo-masonry { column-count: 2; column-gap: 12px; }
      .ddemo-masonry-item { break-inside: avoid; margin-bottom: 12px; display: inline-block; width: 100%; }
      @media (min-width: 640px) { .ddemo-masonry { column-count: 3; } }
      @media (min-width: 900px) { .ddemo-masonry { column-count: 4; } }
      /* Order success animation — checkmark "draw" hoti hai, confetti
         center se bahar udta hai. Pure CSS/SVG hai, koi external
         animation library ya network file load nahi chahiye. */
      .ddemo-checkmark-path {
        stroke-dasharray: 30;
        stroke-dashoffset: 30;
        animation: ddemoDrawCheck 0.45s ease-out 0.15s forwards;
      }
      @keyframes ddemoDrawCheck { to { stroke-dashoffset: 0; } }
      .ddemo-confetti-piece {
        position: absolute; top: 50%; left: 50%; width: 6px; height: 6px; border-radius: 2px;
        transform: translate(-50%, -50%) rotate(var(--angle)) translateY(0) scale(0);
        opacity: 0;
        animation: ddemoConfettiBurst 0.7s ease-out var(--delay) forwards;
      }
      @keyframes ddemoConfettiBurst {
        0% { transform: translate(-50%, -50%) rotate(var(--angle)) translateY(0) scale(0); opacity: 1; }
        60% { opacity: 1; }
        100% { transform: translate(-50%, -50%) rotate(var(--angle)) translateY(-38px) scale(1); opacity: 0; }
      }
      .ddemo-fade-in { animation: ddemoFadeIn 0.3s ease; }
      .spin { animation: spin 1s linear infinite; }
      @keyframes spin { to { transform: rotate(360deg); } }
      @keyframes ddemoFadeIn { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
      @keyframes ddemoSlideUp { from { transform: translateY(100%); } to { transform: translateY(0); } }
      @keyframes ddemoPop { 0% { transform: scale(0.8); opacity: 0; } 100% { transform: scale(1); opacity: 1; } }
      .ddemo-toggle-track { position: relative; display: inline-flex; background: rgba(255,255,255,0.14); border-radius: 999px; padding: 4px; gap: 2px; }
      .ddemo-toggle-btn { position: relative; z-index: 1; padding: 8px 14px; border-radius: 999px; font-size: 12.5px; font-weight: 600; cursor: pointer; border: none; background: transparent; color: rgba(255,255,255,0.75); display: flex; align-items: center; gap: 6px; transition: color 0.2s, background 0.2s; white-space: nowrap; }
      .ddemo-toggle-btn.active { color: #123026; background: #D4A24C; }
      .ddemo-toggle-bg { position: absolute; top: 4px; bottom: 4px; border-radius: 999px; background: #D4A24C; transition: left 0.25s, width 0.25s; z-index: 0; }
      /* Mobile par 4 tabs (Orders/Khata/Bill/Admin) ka text+icon mila ke
         itni width ban jaati thi ki poori row viewport se bahar chali
         jaati thi, aur logout button (sabse aakhri) screen ke edge se
         katta hua dikhta tha. Fix: chhoti screen par sirf icons dikhao,
         text hata do — row bahut chhoti ho jaati hai, sab kuch (logout
         samet) viewport ke andar aa jaata hai. */
      @media (max-width: 520px) {
        /* Phone par nav apni alag row mein: dukaan ka poora naam upar dikhe,
           aur har tab ke neeche chhota label (sirf icons se pata nahi chalta
           tha kaun sa tab kya hai). Har button kam se kam 44px ka (angootha). */
        .ddemo-nav-wrap { width: 100%; }
        .ddemo-nav-wrap .ddemo-toggle-track { flex: 1; min-width: 0; }
        .ddemo-toggle-btn { flex: 1; min-width: 44px; min-height: 44px; flex-direction: column; justify-content: center; padding: 4px 6px; gap: 2px; font-size: 9.5px; }
        .ddemo-toggle-btn span { font-size: 10px; }
      }
      /* Note: "Order Track Karein" / "Mera Khata" ab header ke tight row
         mein nahi, ek ☰ dropdown ke andar hain (kaafi jagah hai wahan),
         isliye unke labels ko mobile par chhupane wala rule ab zaroori
         nahi raha. */
      /* Scrolling ticker — text right se shuru hoke (padding-left:100%
         se poori tarah screen ke bahar) left tak poori width jitna
         khisakta hai, phir seamlessly loop ho jaata hai. */
      .ddemo-ticker-text { padding-left: 100%; animation: ddemoTickerScroll 13s linear infinite; }
      @keyframes ddemoTickerScroll {
        from { transform: translateX(0); }
        to { transform: translateX(-100%); }
      }
    `}</style>
  );
}

const shellStyle = {
  fontFamily: "'Inter', system-ui, sans-serif",
  background: "#F7F5F0",
  minHeight: "100vh",
  color: "#1A1A1A",
};

import React, { useState, useEffect } from "react";
import { Loader2, ShieldCheck, LogOut, Mail, Lock, Store, Package, TrendingUp, Users, CreditCard, X, Eye, EyeOff, Plus, Copy, Check, Bike } from "lucide-react";
import { signIn, signOut, onAuthChange } from "../lib/api";
import {
  checkIsSuperAdmin, fetchAdminOverview, fetchAdminStoresPage, fetchStoreOrders,
  adminActivateStore, adminDeactivateStore, adminExtendSubscription, adminDeleteStore, adminSetStorePrice,
  fetchAllOrdersAdmin, fetchAllPaymentsAdmin,
  fetchDistributorsOverview, createDistributor, runMonthlyCommission, markCommissionPaid,
  fetchCommissionTiers, updateCommissionTier, setDistributorType, updateReferralCode,
  adminGenerateClaimCode, fetchDistributorClaimStatus,
} from "./api";
import CatalogManager from "./CatalogManager";
import AdsManager from "./AdsManager";
import CentralDeliveryPanel from "../components/CentralDeliveryPanel";
import AssignShopsPanel from "./AssignShopsPanel";
import MessageComposer from "../components/MessageComposer";
import { fetchPlatformMessages, postPlatformMessage, deletePlatformMessage } from "../lib/api";

import { friendlyError } from "../lib/errors";
// ============================================================
// ROOT — login gate, phir authorization check, phir dashboard
// ============================================================
export default function SuperAdminApp() {
  const [user, setUser] = useState(undefined);
  const [isAdmin, setIsAdmin] = useState(null); // null = checking, true/false = result

  useEffect(() => {
    const unsubscribe = onAuthChange((u) => setUser(u));
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (user === undefined) return;
    if (!user) { setIsAdmin(null); return; }
    checkIsSuperAdmin(user.email).then(setIsAdmin);
  }, [user]);

  if (user === undefined) return <CenterMsg text="Check ho raha hai..." />;
  if (!user) return <SuperAdminLogin onAuthed={setUser} />;
  if (isAdmin === null) return <CenterMsg text="Verify ho raha hai..." />;
  if (isAdmin === false) {
    return (
      <CenterMsg>
        <ShieldCheck size={32} color="#B3261E" style={{ marginBottom: "10px" }} />
        <div style={{ fontWeight: 700, fontSize: "15px", marginBottom: "6px" }}>Access Nahi Hai</div>
        <div style={{ fontSize: "12.5px", color: "#8B8576", marginBottom: "16px" }}>Yeh email ({user.email}) operator list mein nahi hai.</div>
        <button onClick={() => signOut()} style={{ background: "#1B4332", color: "white", border: "none", borderRadius: "8px", padding: "9px 20px", fontSize: "12.5px", fontWeight: 700, cursor: "pointer" }}>Logout</button>
      </CenterMsg>
    );
  }

  return <SuperAdminDashboard user={user} />;
}

function CenterMsg({ text, children }) {
  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", padding: "20px" }}>
      {text ? <div style={{ fontSize: "13px", color: "#5C5747" }}>{text}</div> : children}
    </div>
  );
}

function SuperAdminLogin({ onAuthed }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    setError("");
    setLoading(true);
    try {
      const data = await signIn(email, password);
      onAuthed(data.user);
    } catch (e) {
      setError("Email ya password galat hai.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: "360px", margin: "80px auto", padding: "0 18px" }}>
      <div style={{ textAlign: "center", marginBottom: "22px" }}>
        <div style={{ width: 50, height: 50, borderRadius: "12px", background: "#1B4332", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 12px" }}>
          <ShieldCheck size={24} color="white" />
        </div>
        <div style={{ fontFamily: "'Fraunces', serif", fontWeight: 700, fontSize: "18px" }}>Operator Console</div>
      </div>
      <div style={{ background: "white", border: "1px solid #E3DECF", borderRadius: "12px", padding: "18px", display: "flex", flexDirection: "column", gap: "10px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px", border: "1px solid #E3DECF", borderRadius: "8px", padding: "9px 11px" }}>
          <Mail size={15} color="#8B8576" />
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" style={{ border: "none", outline: "none", fontSize: "13px", width: "100%" }} />
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "8px", border: "1px solid #E3DECF", borderRadius: "8px", padding: "9px 11px" }}>
          <Lock size={15} color="#8B8576" />
          <input type={show ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" style={{ border: "none", outline: "none", fontSize: "13px", width: "100%" }} />
          <button onClick={() => setShow((s) => !s)} style={{ border: "none", background: "none", cursor: "pointer", color: "#8B8576", display: "flex" }}>{show ? <EyeOff size={15} /> : <Eye size={15} />}</button>
        </div>
        {error && <div style={{ color: "#B3261E", fontSize: "12px" }}>{error}</div>}
        <button onClick={handleLogin} disabled={!email || !password || loading} style={{ background: email && password ? "#1B4332" : "#D8D2BF", color: "white", border: "none", borderRadius: "9px", padding: "11px 0", fontWeight: 700, fontSize: "13px", cursor: email && password ? "pointer" : "not-allowed" }}>
          {loading ? "..." : "Login"}
        </button>
      </div>
    </div>
  );
}

// ============================================================
// DASHBOARD
// ============================================================
function SuperAdminDashboard({ user }) {
  const [tab, setTab] = useState("overview");

  return (
    <div style={{ minHeight: "100vh", background: "#F7F5F0" }}>
      <div style={{ background: "#1B4332", padding: "14px 20px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <ShieldCheck size={20} color="#D4A24C" />
          <div style={{ color: "white", fontWeight: 700, fontSize: "14.5px", fontFamily: "'Fraunces', serif" }}>Operator Console</div>
        </div>
        <button onClick={() => signOut()} style={{ background: "rgba(255,255,255,0.1)", border: "1px solid rgba(255,255,255,0.25)", borderRadius: "8px", padding: "6px 12px", color: "white", fontSize: "11.5px", fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: "5px" }}>
          <LogOut size={13} /> Logout
        </button>
      </div>

      <div style={{ display: "flex", gap: "4px", padding: "12px 20px 0", overflowX: "auto" }}>
        {[
          { id: "overview", label: "Overview", icon: <TrendingUp size={14} /> },
          { id: "distributors", label: "Distributors", icon: <Users size={14} /> },
          { id: "delivery", label: "Delivery", icon: <Bike size={14} /> },
          { id: "assign", label: "Assign Shops", icon: <Users size={14} /> },
          { id: "messages", label: "Messages", icon: <Mail size={14} /> },
          { id: "catalog", label: "Categories & Catalog", icon: <Package size={14} /> },
          { id: "ads", label: "Ads", icon: <Eye size={14} /> },
        ].map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)} style={{
            display: "flex", alignItems: "center", gap: "6px", padding: "9px 14px", fontSize: "12.5px", fontWeight: 700,
            border: "none", cursor: "pointer", borderRadius: "9px 9px 0 0", flexShrink: 0,
            color: tab === t.id ? "#1B4332" : "#8B8576", background: tab === t.id ? "white" : "transparent",
          }}>
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      <div style={{ padding: "16px 20px 40px", maxWidth: "1000px", margin: "0 auto" }}>
        {tab === "overview" && <OverviewTab />}
        {tab === "distributors" && <DistributorsTab />}
        {tab === "delivery" && <CentralDeliveryPanel isAdmin />}
        {tab === "assign" && <AssignShopsPanel />}
        {tab === "messages" && <MessageComposer heading="Message to all shop owners" hint="Ye message har dukaandar ke dashboard par 'Messages from Dukaan Order System' mein dikhta hai." load={fetchPlatformMessages} post={postPlatformMessage} remove={deletePlatformMessage} />}
        {tab === "catalog" && <CatalogManager />}
        {tab === "ads" && <AdsManager />}
      </div>
    </div>
  );
}

// ---- OVERVIEW ----
function OverviewTab() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [open, setOpen] = useState(null); // kaun sa card khula hai

  useEffect(() => {
    fetchAdminOverview()
      .then(setStats)
      .catch((e) => setErr(friendlyError(e) || "Load nahi hua"))
      .finally(() => setLoading(false));
  }, []);
  const analytics = stats;

  if (err) return <div style={{ padding: "30px", color: "#B3261E", fontSize: "13px" }}>Error: {err} — kya migration_superadmin_speed.sql chala di?</div>;
  if (loading) return <div style={{ textAlign: "center", padding: "40px", color: "#8B8576", fontSize: "13px" }}>Load ho raha hai...</div>;

  const cards = [
    { id: "real", label: "Real Stores", value: stats.realStores ?? stats.totalStores, color: "#1B4332" },
    { id: "active", label: "Active (Real)", value: stats.realActiveStores ?? stats.activeStores, color: "#1B4332" },
    { id: "expired", label: "Expired/Unpaid (Real)", value: stats.realExpiredStores ?? stats.expiredStores, color: "#B3261E" },
    { id: "demo", label: "Demo Stores", value: stats.demoStores ?? 0, color: "#6B2D5C" },
    { id: "today", label: "Naye Aaj", value: stats.newStoresToday, color: "#8A6A0F" },
    { id: "orders", label: "Total Orders", value: stats.totalOrders, color: "#22314F" },
    { id: "revenue", label: "Total Revenue", value: `₹${stats.totalRevenue}`, color: "#1B4332" },
  ];

  if (open) {
    const card = cards.find((c) => c.id === open);
    return (
      <div>
        <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "14px" }}>
          <button onClick={() => setOpen(null)} style={smallBtnStyle}>← Overview</button>
          <div style={{ fontWeight: 800, fontSize: "15px", fontFamily: "'Fraunces', serif", color: card.color }}>{card.label}: {card.value}</div>
        </div>
        {open === "orders" ? <OrdersTab /> : open === "revenue" ? <PaymentsTab /> : <StoresTab key={open} status={open} />}
      </div>
    );
  }

  const maxReg = Math.max(1, ...analytics.dailyRegistrations.map((d) => d.count));
  const maxRev = Math.max(1, ...analytics.dailyRevenue.map((d) => d.amount));

  return (
    <div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: "10px", marginBottom: "20px" }}>
        {cards.map((c) => (
          <button key={c.label} onClick={() => setOpen(c.id)} style={{ textAlign: "left", cursor: "pointer", font: "inherit", background: "white", border: "1px solid #E3DECF", borderRadius: "12px", padding: "14px" }}>
            <div style={{ fontSize: "10.5px", fontWeight: 600, color: "#8B8576", marginBottom: "6px" }}>{c.label}</div>
            <div style={{ fontSize: "20px", fontWeight: 800, color: c.color, fontFamily: "'Fraunces', serif" }}>{c.value}</div>
            <div style={{ fontSize: "10px", color: "#8B8576", marginTop: "4px" }}>Tap to open ›</div>
          </button>
        ))}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px" }}>
        <MiniBarChart title="Pichle 30 din — Naye Signups" data={analytics.dailyRegistrations.map((d) => d.count)} max={maxReg} color="#1B4332" />
        <MiniBarChart title="Pichle 30 din — Revenue (₹)" data={analytics.dailyRevenue.map((d) => d.amount)} max={maxRev} color="#D4A24C" />
      </div>
    </div>
  );
}

function MiniBarChart({ title, data, max, color }) {
  return (
    <div style={{ background: "white", border: "1px solid #E3DECF", borderRadius: "12px", padding: "14px" }}>
      <div style={{ fontSize: "11.5px", fontWeight: 700, color: "#5C5747", marginBottom: "10px" }}>{title}</div>
      <div style={{ display: "flex", alignItems: "flex-end", gap: "2px", height: "60px" }}>
        {data.map((v, i) => (
          <div key={i} title={String(v)} style={{ flex: 1, height: `${Math.max(2, (v / max) * 100)}%`, background: color, borderRadius: "2px 2px 0 0", opacity: v === 0 ? 0.15 : 1 }} />
        ))}
      </div>
    </div>
  );
}

// ---- STORES ----
function StoresTab({ status = null }) {
  const [stores, setStores] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [total, setTotal] = useState(0);
  const [kind, setKind] = useState(status === "demo" ? "demo" : status ? "real" : "all"); // all | real | demo
  const [loadingMore, setLoadingMore] = useState(false);
  const PAGE = 30;
  const [expandedOrders, setExpandedOrders] = useState(null);
  const [ordersForStore, setOrdersForStore] = useState([]);

  const isLive = (s) => s.is_active && s.subscription_expires_at && new Date(s.subscription_expires_at) > new Date();
  const matchStatus = (s) => {
    if (status === "active") return isLive(s);
    if (status === "expired") return !isLive(s);
    if (status === "today") return new Date(s.created_at).toDateString() === new Date().toDateString();
    return true;
  };
  // active/expired/aaj: saari dukaanein laakar yahin filter (server list 100-100 ke page me aati hai)
  const fetchFiltered = async (q, k) => {
    let all = [], off = 0, tot = 0;
    do {
      const r = await fetchAdminStoresPage({ search: q, limit: 100, offset: off, kind: k });
      all = all.concat(r.rows); tot = r.total; off += 100;
      if (!r.rows.length) break;
    } while (all.length < tot);
    const rows = all.filter(matchStatus);
    return { rows, total: rows.length };
  };
  const needsFilter = status === "active" || status === "expired" || status === "today";
  const load = (q = search, k = kind) => {
    setLoading(true);
    (needsFilter ? fetchFiltered(q, k) : fetchAdminStoresPage({ search: q, limit: PAGE, offset: 0, kind: k }))
      .then((r) => { setStores(r.rows); setTotal(r.total); })
      .catch((e) => alert("Error: " + (friendlyError(e) || e)))
      .finally(() => setLoading(false));
  };
  // search: 400ms debounce, server-side
  useEffect(() => { const t = setTimeout(() => load(search, kind), 400); return () => clearTimeout(t); }, [search, kind]);
  const loadMore = async () => {
    if (needsFilter) return;
    setLoadingMore(true);
    try {
      const r = await fetchAdminStoresPage({ search, limit: PAGE, offset: stores.length, kind });
      setStores((prev) => [...prev, ...r.rows]); setTotal(r.total);
    } catch (e) { alert("Error: " + (friendlyError(e) || e)); }
    setLoadingMore(false);
  };
  const filtered = stores;

  const run = async (fn) => { try { await fn(); load(search, kind); } catch (e) { alert("Error: " + (friendlyError(e) || e)); } };
  const handleActivate = (id) => run(() => adminActivateStore(id));
  const handleDeactivate = (id) => { if (confirm("Is dukaan ko deactivate karein?")) run(() => adminDeactivateStore(id)); };
  const handleExtend = (id, months) => run(() => adminExtendSubscription(id, months));
  const handleDelete = (id, name) => {
    const typed = window.prompt(`"${name}" HAMESHA ke liye delete hogi (orders, products, customers sab). Backup archive me save hota hai.\n\nConfirm karne ke liye dukaan ka poora naam likhein:\n${name}`);
    if (typed === null) return;
    run(async () => { await adminDeleteStore(id, typed); alert(`"${name}" delete ho gayi. Backup archive me save hai.`); });
  };
  const handleSetPrice = (id, name, price) => { if (confirm(`"${name}" ka price ₹${price}/month karein? (Naya Razorpay plan isi price ka use hoga.)`)) run(() => adminSetStorePrice(id, price)); };
  const toggleOrders = async (id) => {
    if (expandedOrders === id) { setExpandedOrders(null); return; }
    const orders = await fetchStoreOrders(id);
    setOrdersForStore(orders);
    setExpandedOrders(id);
  };

  return (
    <div>
      <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Naam ya link se dhoondein..." style={{ width: "100%", padding: "9px 12px", borderRadius: "9px", border: "1px solid #E3DECF", fontSize: "13px", marginBottom: "10px" }} />
      {!status && <div style={{ display: "flex", gap: "6px", marginBottom: "14px" }}>
        {[["all", "Sab"], ["real", "Sirf Real"], ["demo", "Sirf Demo"]].map(([k, label]) => (
          <button key={k} onClick={() => setKind(k)} style={{
            padding: "6px 14px", borderRadius: "999px", fontSize: "12px", fontWeight: 700, cursor: "pointer",
            border: "1px solid " + (kind === k ? "#1B4332" : "#E3DECF"),
            background: kind === k ? "#1B4332" : "white", color: kind === k ? "white" : "#5C5747",
          }}>{label}</button>
        ))}
      </div>}
      <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
        {filtered.map((s) => {
          const isActive = s.is_active && s.subscription_expires_at && new Date(s.subscription_expires_at) > new Date();
          return (
            <div key={s.id} style={{ background: "white", border: "1px solid #E3DECF", borderRadius: "12px", padding: "13px 15px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "10px", flexWrap: "wrap" }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: "13.5px" }}>{s.name} <span style={{ fontWeight: 400, fontSize: "11px", color: "#8B8576" }}>/{s.slug}</span>{s.is_demo && <span style={{ marginLeft: "6px", fontSize: "9.5px", fontWeight: 800, color: "#6B2D5C", background: "#F3E6F0", padding: "2px 6px", borderRadius: "6px", letterSpacing: "0.04em" }}>DEMO</span>}</div>
                  <div style={{ fontSize: "11px", color: "#8B8576", marginTop: "2px" }}>
                    {s.owner_email || "—"} · {s.business_type} · {s.total_orders ?? "?"} orders · ₹{s.total_revenue ?? "?"} revenue
                  </div>
                  <div style={{ fontSize: "10.5px", color: isActive ? "#1B4332" : "#B3261E", fontWeight: 700, marginTop: "4px" }}>
                    {isActive ? `✓ Active — ${new Date(s.subscription_expires_at).toLocaleDateString("en-IN")} tak` : "✕ Inactive / Unpaid"}
                  </div>
                </div>
                <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                  <button onClick={() => toggleOrders(s.id)} style={smallBtnStyle}>Orders</button>
                  {isActive ? (
                    <button onClick={() => handleDeactivate(s.id)} style={{ ...smallBtnStyle, color: "#B3261E", borderColor: "#F3C6C1" }}>Deactivate</button>
                  ) : (
                    <button onClick={() => handleActivate(s.id)} style={{ ...smallBtnStyle, background: "#1B4332", color: "white" }}>Activate (1 mahina)</button>
                  )}
                  <button onClick={() => handleExtend(s.id, 1)} style={smallBtnStyle}>+1 mahina</button>
                  {Number(s.subscription_base_price) === 49 ? (
                    <button onClick={() => handleSetPrice(s.id, s.name, 199)} style={smallBtnStyle}>Price ₹49 → ₹199</button>
                  ) : (
                    <button onClick={() => handleSetPrice(s.id, s.name, 49)} style={smallBtnStyle}>Price ₹199 → ₹49</button>
                  )}
                  <button onClick={() => handleDelete(s.id, s.name)} style={{ ...smallBtnStyle, color: "#B3261E", borderColor: "#F3C6C1" }}>Delete</button>
                </div>
              </div>
              {expandedOrders === s.id && (
                <div style={{ marginTop: "10px", borderTop: "1px solid #E3DECF", paddingTop: "10px" }}>
                  {ordersForStore.length === 0 ? (
                    <div style={{ fontSize: "11.5px", color: "#8B8576" }}>Koi order nahi.</div>
                  ) : ordersForStore.map((o) => (
                    <div key={o.id} style={{ fontSize: "11.5px", color: "#5C5747", padding: "4px 0" }}>
                      {o.order_number} — {o.customer_name} — ₹{o.total} — {o.status}
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
        {loading && <div style={{ textAlign: "center", padding: "20px", color: "#8B8576", fontSize: "13px" }}>Load ho raha hai...</div>}
        {!loading && filtered.length === 0 && <div style={{ textAlign: "center", padding: "30px", color: "#8B8576", fontSize: "12.5px" }}>Koi dukaan nahi mili.</div>}
        {!loading && filtered.length > 0 && (
          <div style={{ textAlign: "center", fontSize: "11.5px", color: "#8B8576" }}>
            {filtered.length} / {total} dukaan
            {filtered.length < total && <button onClick={loadMore} disabled={loadingMore} style={{ ...smallBtnStyle, marginLeft: "10px" }}>{loadingMore ? "..." : "Aur dikhao"}</button>}
          </div>
        )}
      </div>
    </div>
  );
}

const smallBtnStyle = { padding: "6px 11px", borderRadius: "7px", border: "1px solid #E3DECF", background: "white", color: "#5C5747", fontSize: "11px", fontWeight: 700, cursor: "pointer" };

// ---- ORDERS ----
function OrdersTab() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { fetchAllOrdersAdmin().then(setOrders).finally(() => setLoading(false)); }, []);

  if (loading) return <div style={{ textAlign: "center", padding: "40px", color: "#8B8576", fontSize: "13px" }}>Load ho raha hai...</div>;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
      {orders.map((o) => (
        <div key={o.id} style={{ background: "white", border: "1px solid #E3DECF", borderRadius: "10px", padding: "11px 14px", display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "6px" }}>
          <div>
            <div style={{ fontWeight: 700, fontSize: "12.5px" }}>{o.order_number} — {o.customer_name}</div>
            <div style={{ fontSize: "11px", color: "#8B8576" }}>{o.stores?.name || "—"} ({o.stores?.slug}) · {new Date(o.created_at).toLocaleString("en-IN")}</div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontWeight: 700, fontSize: "13px" }}>₹{o.total}</div>
            <div style={{ fontSize: "10.5px", color: "#8B8576" }}>{o.status} · {o.payment_method}</div>
          </div>
        </div>
      ))}
      {orders.length === 0 && <div style={{ textAlign: "center", padding: "30px", color: "#8B8576", fontSize: "12.5px" }}>Koi order nahi.</div>}
    </div>
  );
}

// ---- PAYMENTS ----
function PaymentsTab() {
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { fetchAllPaymentsAdmin().then(setPayments).finally(() => setLoading(false)); }, []);

  if (loading) return <div style={{ textAlign: "center", padding: "40px", color: "#8B8576", fontSize: "13px" }}>Load ho raha hai...</div>;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
      {payments.map((p) => (
        <div key={p.id} style={{ background: "white", border: "1px solid #E3DECF", borderRadius: "10px", padding: "11px 14px", display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "6px" }}>
          <div>
            <div style={{ fontWeight: 700, fontSize: "12.5px" }}>{p.store_name || "—"} <span style={{ fontWeight: 400, color: "#8B8576" }}>/{p.store_slug}</span></div>
            <div style={{ fontSize: "11px", color: "#8B8576" }}>{p.source} · {new Date(p.at).toLocaleString("en-IN")}</div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontWeight: 700, fontSize: "13px" }}>₹{Math.round(Number(p.amount))}</div>
            <div style={{ fontSize: "10.5px", fontWeight: 700, color: p.status === "paid" ? "#1B4332" : "#B3261E" }}>{p.status}</div>
          </div>
        </div>
      ))}
      {payments.length === 0 && <div style={{ textAlign: "center", padding: "30px", color: "#8B8576", fontSize: "12.5px" }}>Abhi koi payment record nahi.</div>}
    </div>
  );
}

// ---- DISTRIBUTORS ----
function DistributorsTab() {
  const [distributors, setDistributors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [showTiers, setShowTiers] = useState(false);
  const [running, setRunning] = useState(false);
  const [runMsg, setRunMsg] = useState("");
  const [copiedCode, setCopiedCode] = useState(null);
  const [markingPaid, setMarkingPaid] = useState(null);
  const [editingType, setEditingType] = useState(null); // distributor_id jiska Special-toggle khula hai
  const [editingCode, setEditingCode] = useState(null); // distributor_id jiska code-edit khula hai
  const [claimStatus, setClaimStatus] = useState({}); // distributor_id -> { claimed, claim_code_active, claim_expires_at }
  const [claimModal, setClaimModal] = useState(null); // { name, code } — code sirf yahin ek baar dikhta hai
  const [claimBusy, setClaimBusy] = useState(null);

  const handleClaimCode = async (d, release) => {
    const msg = release
      ? `${d.name} ka purana login hata kar naya Claim Code banayein? Unka purana login is distributor se alag ho jayega.`
      : `${d.name} ke liye naya Claim Code banayein?`;
    if (!confirm(msg)) return;
    setClaimBusy(d.distributor_id);
    try {
      const code = await adminGenerateClaimCode(d.distributor_id, release);
      setClaimModal({ name: d.name, referralCode: d.referral_code, code });
      load();
    } catch (e) {
      alert(friendlyError(e));
    } finally {
      setClaimBusy(null);
    }
  };

  const handleMarkPaid = async (d) => {
    if (!confirm(`Confirm karein: ${d.name} ko ₹${d.pending_payout} UPI se bhej diya hai?`)) return;
    setMarkingPaid(d.distributor_id);
    try {
      await markCommissionPaid(d.distributor_id);
      load();
    } catch (e) {
      alert(friendlyError(e));
    } finally {
      setMarkingPaid(null);
    }
  };

  const load = () => {
    setLoading(true);
    fetchDistributorsOverview().then(setDistributors).catch((e) => alert(friendlyError(e))).finally(() => setLoading(false));
    fetchDistributorClaimStatus().then(setClaimStatus).catch(() => setClaimStatus({}));
  };
  useEffect(load, []);

  const handleRunCommission = async () => {
    if (!confirm("Is mahine ka commission calculate karein? Sirf ek baar mahine mein chalayein.")) return;
    setRunning(true);
    setRunMsg("");
    try {
      const count = await runMonthlyCommission();
      setRunMsg(`✓ ${count} shop(s) ke liye commission calculate ho gaya.`);
      load();
    } catch (e) {
      setRunMsg("Error: " + friendlyError(e));
    } finally {
      setRunning(false);
    }
  };

  const referralLink = (code) => `${window.location.origin}/dop-partner/${code}`;
  const handleCopy = (code) => {
    navigator.clipboard.writeText(referralLink(code));
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 1500);
  };

  if (loading) return <div style={{ textAlign: "center", padding: "40px", color: "#8B8576", fontSize: "13px" }}>Load ho raha hai...</div>;

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px", flexWrap: "wrap", gap: "8px" }}>
        <div style={{ display: "flex", gap: "8px" }}>
          <button onClick={() => setShowAddForm((s) => !s)} style={{ display: "flex", alignItems: "center", gap: "6px", background: "#1B4332", color: "white", border: "none", borderRadius: "9px", padding: "9px 14px", fontSize: "12.5px", fontWeight: 700, cursor: "pointer" }}>
            <Plus size={14} /> Naya Distributor Add Karein
          </button>
          <button onClick={() => setShowTiers((s) => !s)} style={smallBtnStyle}>
            {showTiers ? "Tiers Band Karein" : "Commission Tiers Dekhein"}
          </button>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          {runMsg && <span style={{ fontSize: "11px", color: runMsg.startsWith("Error") ? "#B3261E" : "#1B4332", fontWeight: 600 }}>{runMsg}</span>}
          <button onClick={handleRunCommission} disabled={running} style={smallBtnStyle}>
            {running ? "Calculate ho raha hai..." : "Is Mahine Ka Commission Run Karein"}
          </button>
        </div>
      </div>

      {showTiers && <CommissionTiersPanel />}
      {showAddForm && (
        <AddDistributorForm
          onDone={async (newId, name, referralCode) => {
            setShowAddForm(false);
            try {
              const code = await adminGenerateClaimCode(newId, false);
              setClaimModal({ name, referralCode, code });
            } catch (e) {
              alert("Distributor ban gaya, par Claim Code nahi bana: " + friendlyError(e));
            }
            load();
          }}
          onCancel={() => setShowAddForm(false)}
        />
      )}
      {claimModal && <ClaimCodeModal info={claimModal} onClose={() => setClaimModal(null)} />}

      <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
        {distributors.map((d) => (
          <div key={d.distributor_id} style={{ background: "white", border: "1px solid #E3DECF", borderRadius: "12px", padding: "13px 15px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "10px", flexWrap: "wrap" }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: "13.5px", display: "flex", alignItems: "center", gap: "6px" }}>
                  {d.name} <span style={{ fontWeight: 400, fontSize: "11px", color: "#8B8576" }}>· {d.phone}</span>
                  {d.distributor_type === "special" && (
                    <span style={{ fontSize: "9.5px", fontWeight: 800, color: "#9A6B00", background: "#FFF4DB", padding: "2px 7px", borderRadius: "5px" }}>SPECIAL</span>
                  )}
                  {d.nominee_eligible && (
                    <span style={{ fontSize: "9.5px", fontWeight: 800, color: "#1B4332", background: "#E7F0EA", padding: "2px 7px", borderRadius: "5px" }} title="500+ active-paid shops — nominee register kar sakte hain">Nominee Eligible</span>
                  )}
                </div>
                <div style={{ fontSize: "11px", color: "#8B8576", marginTop: "2px" }}>
                  ₹{d.current_rate}/month per shop {d.distributor_type === "normal" ? "(current tier)" : "(fixed rate)"} · {d.status}
                </div>
                <div style={{ fontSize: "11px", marginTop: "6px", display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                  <code style={{ background: "#F7F5F0", padding: "3px 8px", borderRadius: "6px", fontWeight: 700 }}>{d.referral_code}</code>
                  <button onClick={() => handleCopy(d.referral_code)} style={{ display: "flex", alignItems: "center", gap: "4px", border: "1px solid #E3DECF", background: "white", borderRadius: "6px", padding: "3px 8px", fontSize: "10.5px", fontWeight: 700, cursor: "pointer", color: "#5C5747" }}>
                    {copiedCode === d.referral_code ? <><Check size={11} /> Copied</> : <><Copy size={11} /> Link Copy Karein</>}
                  </button>
                  <button onClick={() => setEditingType(editingType === d.distributor_id ? null : d.distributor_id)} style={{ border: "1px solid #E3DECF", background: "white", borderRadius: "6px", padding: "3px 8px", fontSize: "10.5px", fontWeight: 700, cursor: "pointer", color: "#5C5747" }}>
                    {d.distributor_type === "special" ? "Rate Badlein" : "Special Mark Karein"}
                  </button>
                  <button onClick={() => setEditingCode(editingCode === d.distributor_id ? null : d.distributor_id)} style={{ border: "1px solid #E3DECF", background: "white", borderRadius: "6px", padding: "3px 8px", fontSize: "10.5px", fontWeight: 700, cursor: "pointer", color: "#5C5747" }}>
                    Code Edit Karein
                  </button>
                  {(() => {
                    const cs = claimStatus[d.distributor_id];
                    const busy = claimBusy === d.distributor_id;
                    const badge = !cs ? null : cs.claimed
                      ? { t: "Login Linked", c: "#1B4332", bg: "#E7F0EA" }
                      : cs.claim_code_active
                        ? { t: "Claim Code Pending", c: "#9A6B00", bg: "#FFF4DB" }
                        : { t: "Claim Code Nahi Hai", c: "#B3261E", bg: "#FDECEA" };
                    return (
                      <>
                        {badge && <span style={{ fontSize: "9.5px", fontWeight: 800, color: badge.c, background: badge.bg, padding: "3px 7px", borderRadius: "5px" }}>{badge.t}</span>}
                        {cs && !cs.claimed && (
                          <button disabled={busy} onClick={() => handleClaimCode(d, false)} style={{ border: "1px solid #E3DECF", background: "white", borderRadius: "6px", padding: "3px 8px", fontSize: "10.5px", fontWeight: 700, cursor: "pointer", color: "#5C5747" }}>
                            {busy ? "..." : "Claim Code Banayein"}
                          </button>
                        )}
                        {cs && cs.claimed && (
                          <button disabled={busy} onClick={() => handleClaimCode(d, true)} style={{ border: "1px solid #F3C6C1", background: "white", borderRadius: "6px", padding: "3px 8px", fontSize: "10.5px", fontWeight: 700, cursor: "pointer", color: "#B3261E" }}>
                            {busy ? "..." : "Login Reset + Naya Code"}
                          </button>
                        )}
                      </>
                    );
                  })()}
                </div>
                {editingType === d.distributor_id && (
                  <SpecialTypeEditor distributor={d} onDone={() => { setEditingType(null); load(); }} onCancel={() => setEditingType(null)} />
                )}
                {editingCode === d.distributor_id && (
                  <CodeEditor distributor={d} onDone={() => { setEditingCode(null); load(); }} onCancel={() => setEditingCode(null)} />
                )}
              </div>
              <div style={{ display: "flex", gap: "16px", textAlign: "center", alignItems: "center" }}>
                <Stat label="Referred" value={d.total_referred} />
                <Stat label="Active" value={d.active_paid} color="#1B4332" />
                <Stat label="Is Mahine" value={`₹${d.this_month_commission}`} />
                <Stat label="Pending" value={`₹${d.pending_payout}`} color="#B3261E" />
                {Number(d.pending_payout) > 0 && (
                  <button onClick={() => handleMarkPaid(d)} disabled={markingPaid === d.distributor_id} style={{ ...smallBtnStyle, whiteSpace: "nowrap" }}>
                    {markingPaid === d.distributor_id ? "..." : "UPI se Bhej Diya — Mark Paid"}
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
        {distributors.length === 0 && <div style={{ textAlign: "center", padding: "30px", color: "#8B8576", fontSize: "12.5px" }}>Koi distributor nahi hai abhi.</div>}
      </div>
    </div>
  );
}

// Normal ↔ Special toggle karna, aur Special ho to custom rate set karna
function SpecialTypeEditor({ distributor, onDone, onCancel }) {
  const [type, setType] = useState(distributor.distributor_type);
  const [rate, setRate] = useState(distributor.distributor_type === "special" ? String(distributor.commission_rate) : "100");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleSave = async () => {
    if (type === "special" && !rate) { setError("Rate daalein."); return; }
    setError("");
    setSaving(true);
    try {
      await setDistributorType(distributor.distributor_id, type, type === "special" ? Number(rate) : null);
      onDone();
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ marginTop: "10px", background: "#F7F5F0", borderRadius: "9px", padding: "10px 12px", display: "flex", flexDirection: "column", gap: "8px" }}>
      <div style={{ display: "flex", gap: "8px" }}>
        <button onClick={() => setType("normal")} style={{ flex: 1, padding: "7px 0", borderRadius: "7px", border: type === "normal" ? "1.5px solid #1B4332" : "1px solid #E3DECF", background: type === "normal" ? "white" : "transparent", fontWeight: 700, fontSize: "11.5px", cursor: "pointer" }}>Normal (Tier-based)</button>
        <button onClick={() => setType("special")} style={{ flex: 1, padding: "7px 0", borderRadius: "7px", border: type === "special" ? "1.5px solid #9A6B00" : "1px solid #E3DECF", background: type === "special" ? "white" : "transparent", fontWeight: 700, fontSize: "11.5px", cursor: "pointer" }}>Special (Fixed rate)</button>
      </div>
      {type === "special" && (
        <input value={rate} onChange={(e) => setRate(e.target.value.replace(/\D/g, ""))} placeholder="₹/shop/month" style={{ border: "1px solid #E3DECF", borderRadius: "7px", padding: "7px 10px", fontSize: "12px", outline: "none" }} />
      )}
      {error && <div style={{ color: "#B3261E", fontSize: "11px" }}>{error}</div>}
      <div style={{ display: "flex", gap: "8px" }}>
        <button onClick={onCancel} style={{ flex: 1, background: "white", border: "1px solid #E3DECF", borderRadius: "7px", padding: "7px 0", fontSize: "11.5px", fontWeight: 700, cursor: "pointer", color: "#5C5747" }}>Cancel</button>
        <button onClick={handleSave} disabled={saving} style={{ flex: 1, background: "#1B4332", color: "white", border: "none", borderRadius: "7px", padding: "7px 0", fontSize: "11.5px", fontWeight: 700, cursor: "pointer" }}>{saving ? "..." : "Save"}</button>
      </div>
    </div>
  );
}

// Referral code edit karna (dop-partner link isi se banti hai)
function CodeEditor({ distributor, onDone, onCancel }) {
  const [code, setCode] = useState(distributor.referral_code);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleSave = async () => {
    if (!code.trim()) { setError("Code khaali nahi ho sakta."); return; }
    setError("");
    setSaving(true);
    try {
      await updateReferralCode(distributor.distributor_id, code.trim());
      onDone();
    } catch (e) {
      setError(e.message.includes("duplicate") ? "Yeh code pehle se kisi aur distributor ke paas hai." : friendlyError(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ marginTop: "10px", background: "#F7F5F0", borderRadius: "9px", padding: "10px 12px", display: "flex", flexDirection: "column", gap: "8px" }}>
      <div style={{ fontSize: "10.5px", color: "#8B8576" }}>
        Naya link: {typeof window !== "undefined" ? window.location.host : ""}/dop-partner/{code || "..."}
      </div>
      <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} style={{ border: "1px solid #E3DECF", borderRadius: "7px", padding: "7px 10px", fontSize: "12px", fontWeight: 700, outline: "none" }} />
      {error && <div style={{ color: "#B3261E", fontSize: "11px" }}>{error}</div>}
      <div style={{ display: "flex", gap: "8px" }}>
        <button onClick={onCancel} style={{ flex: 1, background: "white", border: "1px solid #E3DECF", borderRadius: "7px", padding: "7px 0", fontSize: "11.5px", fontWeight: 700, cursor: "pointer", color: "#5C5747" }}>Cancel</button>
        <button onClick={handleSave} disabled={saving} style={{ flex: 1, background: "#1B4332", color: "white", border: "none", borderRadius: "7px", padding: "7px 0", fontSize: "11.5px", fontWeight: 700, cursor: "pointer" }}>{saving ? "..." : "Save"}</button>
      </div>
    </div>
  );
}

// Commission tiers ki current list — rate editable (min/max shops fixed
// hain jaisa decide hua tha, sirf rate admin badal sakta hai)
function CommissionTiersPanel() {
  const [tiers, setTiers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [editRate, setEditRate] = useState("");
  const [saving, setSaving] = useState(false);

  const load = () => { setLoading(true); fetchCommissionTiers().then(setTiers).catch((e) => alert(friendlyError(e))).finally(() => setLoading(false)); };
  useEffect(load, []);

  const handleSave = async (id) => {
    setSaving(true);
    try {
      await updateCommissionTier(id, Number(editRate));
      setEditingId(null);
      load();
    } catch (e) {
      alert(friendlyError(e));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return null;

  return (
    <div style={{ background: "white", border: "1px solid #E3DECF", borderRadius: "12px", padding: "14px 16px", marginBottom: "14px" }}>
      <div style={{ fontWeight: 700, fontSize: "13px", marginBottom: "10px" }}>Commission Tiers (Normal Distributors)</div>
      <div style={{ fontSize: "10.5px", color: "#8B8576", marginBottom: "10px" }}>
        Jab distributor ki total active-paid shops kisi tier mein aati hain, WAHI rate SAARI shops par lagu hoti hai (sirf upar wali shops par nahi).
      </div>
      {tiers.map((t) => (
        <div key={t.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 0", borderTop: "1px solid #F0EBDC" }}>
          <div style={{ fontSize: "12.5px" }}>{t.min_shops} – {t.max_shops ?? "∞"} shops</div>
          {editingId === t.id ? (
            <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
              <input value={editRate} onChange={(e) => setEditRate(e.target.value.replace(/\D/g, ""))} style={{ width: "70px", border: "1px solid #E3DECF", borderRadius: "6px", padding: "5px 8px", fontSize: "12px" }} />
              <button onClick={() => handleSave(t.id)} disabled={saving} style={{ ...smallBtnStyle, padding: "5px 10px" }}>{saving ? "..." : "Save"}</button>
            </div>
          ) : (
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <span style={{ fontWeight: 700, fontSize: "12.5px" }}>₹{t.rate}/shop</span>
              <button onClick={() => { setEditingId(t.id); setEditRate(String(t.rate)); }} style={{ border: "none", background: "transparent", color: "#5C5747", fontSize: "11px", fontWeight: 700, cursor: "pointer" }}>Edit</button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function Stat({ label, value, color }) {
  return (
    <div>
      <div style={{ fontSize: "14px", fontWeight: 800, color: color || "#1A1A1A" }}>{value}</div>
      <div style={{ fontSize: "9.5px", color: "#8B8576", fontWeight: 600 }}>{label}</div>
    </div>
  );
}

function AddDistributorForm({ onDone, onCancel }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [rate, setRate] = useState("50");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Naam ke saath 4 random characters bhi jodte hain (jaise DIST-RAM7X2Q)
  // — taaki koi "DIST-1, DIST-2" jaisा guess karke kisi aur distributor
  // ke naam se galat signup na kar sake. Admin chahe to save karne se
  // pehle edit bhi kar sakta hai.
  const suggestCode = (n) => {
    const base = n.trim().toUpperCase().replace(/[^A-Z]/g, "").slice(0, 5);
    const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
    return `DIST-${base}${rand}`;
  };

  const handleSave = async () => {
    if (!name.trim() || !phone.trim() || !code.trim() || !rate) { setError("Sab fields bharein."); return; }
    setError("");
    setSaving(true);
    try {
      const newId = await createDistributor(name.trim(), phone.trim(), code.trim(), Number(rate));
      onDone(newId, name.trim(), code.trim());
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ background: "white", border: "1px solid #E3DECF", borderRadius: "12px", padding: "16px", marginBottom: "14px", display: "flex", flexDirection: "column", gap: "10px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ fontWeight: 700, fontSize: "13.5px" }}>Naya Distributor</div>
        <button onClick={onCancel} style={{ border: "none", background: "none", cursor: "pointer", color: "#8B8576" }}><X size={16} /></button>
      </div>
      <FormField label="Naam" value={name} onChange={(v) => { setName(v); if (!code) setCode(suggestCode(v)); }} placeholder="jaise Ramesh Sharma" />
      <FormField label="Phone" value={phone} onChange={setPhone} placeholder="10-digit mobile number" />
      <FormField label="Referral Code" value={code} onChange={(v) => setCode(v.toUpperCase())} placeholder="jaise DIST-RAMESH" />
      <FormField label="Commission Rate (₹/month per active shop)" value={rate} onChange={(v) => setRate(v.replace(/\D/g, ""))} placeholder="100" />
      {error && <div style={{ color: "#B3261E", fontSize: "11.5px" }}>{error}</div>}
      <button onClick={handleSave} disabled={saving} style={{ background: "#1B4332", color: "white", border: "none", borderRadius: "9px", padding: "10px 0", fontWeight: 700, fontSize: "13px", cursor: "pointer" }}>
        {saving ? "Save ho raha hai..." : "Distributor Add Karein"}
      </button>
    </div>
  );
}

// Claim Code sirf ek baar yahin dikhta hai — database me sirf hash rehta hai.
function ClaimCodeModal({ info, onClose }) {
  const [copied, setCopied] = useState(false);
  const link = `${window.location.origin}/distributor`;
  const text = `Your Distributor dashboard is ready.\nLink: ${link}\n1) Tap "First Time"\n2) Referral Code: ${info.referralCode}\n3) Claim Code: ${info.code}\n4) Set your own email + password, tap "Create Account".\nClaim Code is valid for 7 days and works only once. Do not share it.`;
  const copy = async () => { try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* ignore */ } };
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.45)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 70 }}>
      <div style={{ background: "white", borderRadius: "14px", width: "100%", maxWidth: "400px", padding: "20px", margin: "20px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
          <div style={{ fontWeight: 700, fontSize: "14.5px" }}>Claim Code — {info.name}</div>
          <button onClick={onClose} style={{ border: "none", background: "none", cursor: "pointer", color: "#8B8576" }}><X size={16} /></button>
        </div>
        <div style={{ background: "#F7F5F0", borderRadius: "10px", padding: "16px", textAlign: "center", marginBottom: "10px" }}>
          <div style={{ fontSize: "11px", color: "#8B8576", fontWeight: 600, marginBottom: "4px" }}>Private Claim Code (7 din valid, sirf ek baar)</div>
          <div style={{ fontSize: "28px", fontWeight: 800, letterSpacing: "4px", color: "#1B4332" }}>{info.code}</div>
        </div>
        <div style={{ fontSize: "11.5px", color: "#B3261E", marginBottom: "10px" }}>Ye code dobara nahi dikhega. Abhi copy karke distributor ko bhej dein.</div>
        <textarea readOnly value={text} style={{ width: "100%", height: "120px", border: "1px solid #E3DECF", borderRadius: "8px", padding: "9px", fontSize: "11.5px", fontFamily: "inherit", resize: "none" }} />
        <div style={{ display: "flex", gap: "8px", marginTop: "10px" }}>
          <button onClick={copy} style={{ flex: 1, background: "#1B4332", color: "white", border: "none", borderRadius: "9px", padding: "10px 0", fontWeight: 700, fontSize: "12.5px", cursor: "pointer" }}>{copied ? "Copy ho gaya" : "Message Copy Karein"}</button>
          <button onClick={onClose} style={{ flex: 1, background: "#F7F5F0", border: "1px solid #E3DECF", borderRadius: "9px", padding: "10px 0", fontWeight: 700, fontSize: "12.5px", color: "#5C5747", cursor: "pointer" }}>Band Karein</button>
        </div>
      </div>
    </div>
  );
}

function FormField({ label, value, onChange, placeholder }) {
  return (
    <div>
      <div style={{ fontSize: "11px", fontWeight: 600, color: "#5C5747", marginBottom: "4px" }}>{label}</div>
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} style={{ width: "100%", border: "1px solid #E3DECF", borderRadius: "8px", padding: "9px 11px", fontSize: "13px", outline: "none" }} />
    </div>
  );
}

import AdSlot from "./AdSlot";
import React, { useState, useEffect, useRef } from "react";
import { Store, Mail, Lock, Phone, Eye, EyeOff, LogOut, Loader2, Clock, CheckCircle2, XCircle, PauseCircle } from "lucide-react";
import AccountSwitcher from "./AccountSwitcher";
import PasswordMeter from "./PasswordMeter";
import SyncButton from "./SyncButton";
import MarketplaceShare from "./MarketplaceShare";
import SellerCombos from "./SellerCombos";
import SellerProducts from "./SellerProducts";
import SellerOrders from "./SellerOrders";
import SellerEarnings from "./SellerEarnings";
import InstallAppButton from "./InstallAppButton";
import PushToggle from "./PushToggle";
import { sellerEmailFromPhone, isSellerMobileEmail, sellerMobileSignup, signUp, signIn, signOut, onAuthChange, fetchMarketplaceStore, applyAsSeller, fetchMySellerRecords, deleteMySellerAccount, fetchSellerGroupLink, resetPasswordForEmail, updatePassword } from "../lib/api";
import { friendlyError } from "../lib/errors";
import { passwordError } from "../lib/password";
import { SELLER_CATEGORIES, sellerSlugFromPath, validateSellerForm } from "../lib/marketplace";

// ============================================================
// /seller/<store-slug> — Marketplace seller portal.
// Login/signup -> (pehli baar) seller form -> approval ka intezaar -> dashboard.
// ============================================================
export default function SellerApp() {
  const slug = sellerSlugFromPath(window.location.pathname);
  const [user, setUser] = useState(undefined);
  const [recovery, setRecovery] = useState(false);   // reset-link se aaya hai
  useEffect(() => onAuthChange((u, event) => { setUser(u); if (event === "PASSWORD_RECOVERY") setRecovery(true); }), []);
  // Store ke naam/logo wala seller-app manifest (server bhi lagata hai; ye dev/fallback ke liye)
  useEffect(() => {
    try {
      const set = (sel, attr, val) => { const el = document.querySelector(sel); if (el) el.setAttribute(attr, val); };
      set('link[rel="manifest"]', "href", slug ? `/seller-manifest/${slug}` : "/manifest-seller.json");
      set('meta[name="theme-color"]', "content", "#0F766E");
      if (!slug) { set('link[rel="apple-touch-icon"]', "href", "/apple-touch-icon-seller.png"); document.title = "Seller App"; }
    } catch { /* ignore */ }
  }, [slug]);

  if (user === undefined) return <Center><Loader2 size={20} className="spin" /></Center>;
  if (recovery && user) return <SellerResetPassword email={user.email} onDone={() => setRecovery(false)} />;
  if (!user) return <SellerAuth slug={slug} onAuthed={setUser} />;
  return <SellerHome user={user} slug={slug} />;
}

const Center = ({ children }) => <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, color: "#5C5747" }}>{children}</div>;
const card = { background: "white", border: "1px solid #E3DECF", borderRadius: 12, padding: 18, display: "flex", flexDirection: "column", gap: 10 };
const fieldBox = { display: "flex", alignItems: "center", gap: 8, border: "1px solid #E3DECF", borderRadius: 8, padding: "9px 11px" };
const input = { border: "none", outline: "none", fontSize: 13, width: "100%", background: "transparent" };
const primary = (on = true) => ({ background: on ? "#1B4332" : "#D8D2BF", color: "white", border: "none", borderRadius: 9, padding: "11px 0", fontWeight: 700, fontSize: 13, cursor: on ? "pointer" : "not-allowed" });

function Header({ title, sub }) {
  return (
    <div style={{ textAlign: "center", marginBottom: 20 }}>
      <div style={{ width: 50, height: 50, borderRadius: 12, background: "#1B4332", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 12px" }}>
        <Store size={24} color="white" />
      </div>
      <div style={{ fontFamily: "'Fraunces', serif", fontWeight: 700, fontSize: 18 }}>{title}</div>
      {sub && <div style={{ fontSize: 12, color: "#8B8576", marginTop: 4 }}>{sub}</div>}
    </div>
  );
}

// ---------- Login / Sign up ----------
function SellerAuth({ slug, onAuthed }) {
  const [mode, setMode] = useState("signup");
  const [method, setMethod] = useState("mobile"); // mobile (default) | email
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [loading, setLoading] = useState(false);
  const [storeName, setStoreName] = useState("");
  const [forgot, setForgot] = useState(false);
  const [resetSent, setResetSent] = useState("");

  const sendReset = async () => {
    setError("");
    if (!email.trim()) { setError("Enter your email first."); return; }
    setLoading(true);
    try { await resetPasswordForEmail(email.trim(), slug ? `/seller/${slug}` : "/seller"); setResetSent(email.trim()); }
    catch (e) { setError(friendlyError(e, "en")); }
    finally { setLoading(false); }
  };

  useEffect(() => {
    if (slug) fetchMarketplaceStore(slug).then((s) => s && setStoreName(s.name)).catch(() => {});
  }, [slug]);

  const submit = async () => {
    setError("");
    const isMobile = method === "mobile";
    if (isMobile && !/^[6-9]\d{9}$/.test(phone)) { setError("Enter a valid 10-digit mobile number."); return; }
    if (mode === "signup") { const pe = passwordError(password, { email: isMobile ? "" : email }); if (pe) { setError(pe); return; } }
    setLoading(true);
    try {
      if (isMobile) {
        if (mode === "signup") await sellerMobileSignup(phone, password, slug);
        const d = await signIn(sellerEmailFromPhone(phone), password);
        onAuthed(d.user);
        return;
      }
      if (mode === "login") {
        const d = await signIn(email.trim(), password);
        onAuthed(d.user);
      } else {
        const d = await signUp(email.trim(), password, slug ? `/seller/${slug}` : "/seller");
        if (!d.session) setSentTo(email.trim()); else onAuthed(d.user);
      }
    } catch (e) {
      const m = String(e?.message || "").toLowerCase();
      if (m.includes("not confirmed")) setError("Your email is not confirmed yet. Open the confirmation email and tap the link, then log in.");
      else if (m.includes("invalid login")) setError(method === "mobile" ? "Incorrect mobile number or password." : "Incorrect email or password.");
      else if (method === "mobile") setError(String(e?.message || "Something went wrong. Please try again."));
      else setError(friendlyError(e, "en"));
    } finally { setLoading(false); }
  };

  if (sentTo) {
    return (
      <div style={{ maxWidth: 360, margin: "60px auto", padding: "0 18px", fontFamily: "'Inter', sans-serif" }}>
        <div style={{ ...card, textAlign: "center", alignItems: "center" }}>
          <Mail size={22} color="#1B4332" />
          <div style={{ fontWeight: 700, fontSize: 14 }}>Verify your email</div>
          <div style={{ fontSize: 12, color: "#5C5747", lineHeight: 1.5 }}>
            We sent a link to <b>{sentTo}</b>. Check Inbox and Spam, tap the link, then come back and log in.
          </div>
          <button onClick={() => { setSentTo(""); setMode("login"); setPassword(""); }} style={{ ...primary(), width: "100%" }}>I've confirmed — Log in</button>
        </div>
      </div>
    );
  }

  if (resetSent) {
    return (
      <div style={{ maxWidth: 360, margin: "60px auto", padding: "0 18px", fontFamily: "'Inter', sans-serif" }}>
        <div style={{ ...card, textAlign: "center", alignItems: "center" }}>
          <Mail size={22} color="#1B4332" />
          <div style={{ fontWeight: 700, fontSize: 14 }}>Check your email</div>
          <div style={{ fontSize: 12, color: "#5C5747", lineHeight: 1.5 }}>
            If <b>{resetSent}</b> has an account, we sent a link to set a new password. Check Inbox and Spam, tap the link, and set your new password.
          </div>
          <button onClick={() => { setResetSent(""); setForgot(false); setMode("login"); }} style={{ ...primary(), width: "100%" }}>Back to login</button>
        </div>
      </div>
    );
  }
  if (forgot) {
    return (
      <div style={{ maxWidth: 360, margin: "60px auto", padding: "0 18px", fontFamily: "'Inter', sans-serif" }}>
        <Header title="Forgot password" sub="We will email you a link to set a new password." />
        <div style={card}>
          <div style={fieldBox}><Mail size={15} color="#8B8576" /><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Your email" style={input} /></div>
          {error && <div style={{ color: "#B3261E", fontSize: 12 }}>{error}</div>}
          <button onClick={sendReset} disabled={!email || loading} style={primary(!!email && !loading)}>{loading ? "..." : "Send reset link"}</button>
          <button onClick={() => { setForgot(false); setError(""); }} style={{ background: "none", border: "none", color: "#8B8576", fontSize: 12, textDecoration: "underline", cursor: "pointer" }}>Back to login</button>
        </div>
      </div>
    );
  }

  const ok = (method === "mobile" ? phone.length === 10 : email) && password && !loading;
  return (
    <div style={{ maxWidth: 360, margin: "60px auto", padding: "0 18px", fontFamily: "'Inter', sans-serif" }}>
      <Header title="Seller Portal" sub={storeName ? `Sell your products in ${storeName}` : "Sell your products in a partner store"} />
      <div style={{ display: "flex", justifyContent: "center", marginBottom: 12 }}>
        <InstallAppButton role="seller" appName={`${storeName} Seller`.trim()} lang="en" label="Install Seller App" helpTitle="Install Seller App" color="#0F766E" compact />
      </div>
      <div style={{ display: "flex", background: "#F0EBDC", borderRadius: 10, padding: 3, marginBottom: 14 }}>
        {[["signup", "Sign up"], ["login", "Login"]].map(([k, l]) => (
          <button key={k} onClick={() => { setMode(k); setError(""); }} style={{ flex: 1, padding: "8px 0", borderRadius: 8, border: "none", fontSize: 12, fontWeight: 700, cursor: "pointer", background: mode === k ? "white" : "transparent", color: mode === k ? "#1B4332" : "#8B8576" }}>{l}</button>
        ))}
      </div>
      <div style={card}>
        {method === "mobile"
          ? <div style={fieldBox}><Phone size={15} color="#8B8576" /><input type="tel" inputMode="numeric" value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))} placeholder="Mobile number (10 digits)" style={input} /></div>
          : <div style={fieldBox}><Mail size={15} color="#8B8576" /><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" style={input} /></div>}
        <div style={fieldBox}>
          <Lock size={15} color="#8B8576" />
          <input type={show ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" style={input} />
          <button onClick={() => setShow((s) => !s)} style={{ border: "none", background: "none", cursor: "pointer", color: "#8B8576", display: "flex" }}>{show ? <EyeOff size={15} /> : <Eye size={15} />}</button>
        </div>
        {mode === "signup" && <PasswordMeter password={password} email={method === "mobile" ? "" : email} />}
        {error && <div style={{ color: "#B3261E", fontSize: 12 }}>{error}</div>}
        <button onClick={submit} disabled={!ok} style={primary(!!ok)}>{loading ? "..." : mode === "login" ? "Login" : "Create account"}</button>
        {mode === "login" && method === "email" && (
          <button onClick={() => { setForgot(true); setError(""); }} style={{ background: "none", border: "none", color: "#0F766E", fontSize: 12.5, fontWeight: 700, cursor: "pointer" }}>Forgot password?</button>
        )}
        {mode === "login" && method === "mobile" && (
          <div style={{ fontSize: 11.5, color: "#8B8576", textAlign: "center", lineHeight: 1.5 }}>Forgot your password? Ask {storeName || "the store"} to reset it for you.</div>
        )}
        <button onClick={() => { setMethod(method === "mobile" ? "email" : "mobile"); setError(""); setPassword(""); }} style={{ background: "none", border: "none", color: "#8B8576", fontSize: 12, textDecoration: "underline", cursor: "pointer" }}>
          {method === "mobile" ? "Use email instead" : "Use mobile number instead"}
        </button>
      </div>
    </div>
  );
}

// ---------- After login ----------
function SellerHome({ user, slug }) {
  const [state, setState] = useState({ loading: true });
  const retried = useRef(false);

  const load = async () => {
    try {
      const [records, store] = await Promise.all([
        fetchMySellerRecords(),
        slug ? fetchMarketplaceStore(slug).catch(() => null) : Promise.resolve(null),
      ]);
      const rec = slug ? records.find((r) => r.stores?.slug === slug || (store && r.store_id === store.id)) : records[0];
      // Cold start par kabhi login token tayyar hone se pehle list khaali aati hai — ek baar dobara try
      if (!rec && slug && !retried.current) { retried.current = true; setTimeout(load, 1500); if (!records.length) return; }
      setState({ loading: false, records, store, rec, tick: Date.now() });
    } catch (e) { setState({ loading: false, error: friendlyError(e, "en") }); }
  };
  useEffect(() => { load(); }, [slug]);

  const top = (
    <div style={{ display: "flex", justifyContent: "flex-end", alignItems: "center", gap: 6, marginBottom: 10 }}>
      <InstallAppButton role="seller" appName={`${(state.rec?.stores?.name || state.store?.name || "")} Seller`.trim()} lang="en" label="Install app" helpTitle="Install Seller App" color="#0F766E" compact />
      <SyncButton onSync={load} variant="outline" />
      <AccountSwitcher />
      <button onClick={() => signOut().then(() => window.location.reload())} style={{ display: "flex", alignItems: "center", gap: 5, border: "1px solid #E3DECF", background: "white", borderRadius: 8, padding: "6px 10px", fontSize: 12, fontWeight: 700, color: "#5C5747", cursor: "pointer" }}>
        <LogOut size={13} /> Logout
      </button>
    </div>
  );
  const wrap = (c) => <div style={{ maxWidth: 420, margin: "0 auto", padding: "24px 18px 50px", fontFamily: "'Inter', sans-serif" }}>{top}{c}</div>;

  if (state.loading) return wrap(<Center><Loader2 size={20} className="spin" /></Center>);
  if (state.error) return wrap(<div style={{ color: "#B3261E", fontSize: 13 }}>{state.error}</div>);

  const { rec, store } = state;
  if (rec && rec.status === "approved") {
    return wrap(<SellerMain rec={rec} reloadKey={state.tick} />);
  }
  if (rec) return wrap(<SellerStatus rec={rec} onReapply={() => setState({ ...state, rec: null })} />);

  if (!slug) {
    return wrap(
      <div style={card}>
        <div style={{ fontWeight: 700, fontSize: 14 }}>No store selected</div>
        <div style={{ fontSize: 12.5, color: "#5C5747", lineHeight: 1.5 }}>Please open the seller link given by the store (it looks like <b>/seller/store-name</b>).</div>
      </div>
    );
  }
  if (!store) {
    return wrap(
      <div style={card}>
        <div style={{ fontWeight: 700, fontSize: 14 }}>This store is not accepting sellers</div>
        <div style={{ fontSize: 12.5, color: "#5C5747" }}>Please check the link with the store owner.</div>
      </div>
    );
  }
  const who = isSellerMobileEmail(user?.email) ? `mobile ${user.email.slice(1, 11)}` : (user?.email || "this account");
  return wrap(
    <>
      <div style={{ background: "#FFF8E6", border: "1px solid #F0DFA8", borderRadius: 10, padding: "9px 12px", marginBottom: 12, fontSize: 12, color: "#6B5410", lineHeight: 1.5 }}>
        You are logged in as <b>{who}</b>. We could not find a seller account for it in {store.name}.
        {" "}If you already applied with another number or email, <button onClick={() => signOut().then(() => window.location.reload())} style={{ border: "none", background: "none", padding: 0, color: "#0F766E", fontWeight: 800, textDecoration: "underline", cursor: "pointer", fontSize: 12 }}>log out and log in again</button>.
      </div>
      <SellerForm store={store} prefill={state.records.find((r) => r.store_id === store.id)} defaultPhone={isSellerMobileEmail(user?.email) ? user.email.slice(1, 11) : ""} onDone={load} />
    </>
  );
}

function SellerForm({ store, prefill, defaultPhone = "", onDone }) {
  const [f, setF] = useState({ shopName: prefill?.shop_name || "", ownerName: prefill?.owner_name || "", phone: prefill?.phone || defaultPhone, address: prefill?.address || "", category: prefill?.category || "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async () => {
    const v = validateSellerForm(f);
    if (v) { setError(v); return; }
    setBusy(true); setError("");
    try { await applyAsSeller(store.id, f); await onDone(); }
    catch (e) { setError(friendlyError(e, "en")); }
    finally { setBusy(false); }
  };

  return (
    <>
      <Header title={`Sell in ${store.name}`} sub="Fill your shop details. The store will approve you." />
      <div style={card}>
        <div style={fieldBox}><input value={f.shopName} onChange={set("shopName")} placeholder="Your shop name *" style={input} maxLength={80} /></div>
        <div style={fieldBox}><input value={f.ownerName} onChange={set("ownerName")} placeholder="Your name *" style={input} maxLength={80} /></div>
        <div style={fieldBox}><input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value.replace(/[^\d]/g, "").slice(0, 10) })} placeholder="Mobile number (10 digits) *" inputMode="numeric" style={input} /></div>
        <div style={fieldBox}><input value={f.address} onChange={set("address")} placeholder="Shop address (Chachai)" style={input} maxLength={200} /></div>
        <div style={fieldBox}>
          <select value={f.category} onChange={set("category")} style={{ ...input, color: f.category ? "#1A1A1A" : "#8B8576" }}>
            <option value="">What do you sell?</option>
            {SELLER_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        {error && <div style={{ color: "#B3261E", fontSize: 12 }}>{error}</div>}
        <button onClick={submit} disabled={busy} style={primary(!busy)}>{busy ? "Sending..." : "Send for approval"}</button>
      </div>
    </>
  );
}

function SellerStatus({ rec, onReapply }) {
  const storeName = rec.stores?.name || "the store";
  const wa = rec.stores?.whatsapp_number ? `https://wa.me/91${String(rec.stores.whatsapp_number).replace(/\D/g, "").slice(-10)}` : null;
  const M = {
    pending: [<Clock size={26} color="#B26A00" />, "Waiting for approval", `${storeName} will review your shop soon. Open this page again later to check.`],
    approved: [<CheckCircle2 size={26} color="#1B4332" />, "You are approved ✔", `Welcome to ${storeName}. Product upload is opening in the next update — we will let you know.`],
    rejected: [<XCircle size={26} color="#B3261E" />, "Not approved", rec.reject_reason ? `Reason: ${rec.reject_reason}` : "The store could not approve this request."],
    suspended: [<PauseCircle size={26} color="#5C5747" />, "Your account is paused", `Please contact ${storeName}.`],
  }[rec.status];
  return (
    <>
      <Header title={rec.shop_name} sub={`Seller at ${storeName}`} />
      {(rec.status === "pending" || rec.status === "approved") && <SellerGroupJoin storeId={rec.store_id} />}
      <div style={{ ...card, alignItems: "center", textAlign: "center" }}>
        {M[0]}
        <div style={{ fontWeight: 700, fontSize: 14 }}>{M[1]}</div>
        <div style={{ fontSize: 12.5, color: "#5C5747", lineHeight: 1.5 }}>{M[2]}</div>
        {rec.status === "approved" && <div style={{ fontSize: 12, color: "#8B8576" }}>You get the full price of your items. The store keeps only the delivery charge.</div>}
        {rec.status === "rejected" && <button onClick={onReapply} style={{ ...primary(), width: "100%" }}>Edit and apply again</button>}
        {wa && rec.status !== "approved" && <a href={wa} target="_blank" rel="noreferrer" style={{ fontSize: 12.5, fontWeight: 700, color: "#25D366", textDecoration: "none" }}>Message {storeName} on WhatsApp</a>}
      </div>
    </>
  );
}

// ---------- Reset link se aane ke baad naya password ----------
function SellerResetPassword({ email, onDone }) {
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async () => {
    const pe = passwordError(pw, { email });
    if (pe) { setError(pe); return; }
    if (pw !== pw2) { setError("The two passwords do not match."); return; }
    setBusy(true); setError("");
    try { await updatePassword(pw); setDone(true); }
    catch (e) { setError(friendlyError(e, "en")); }
    finally { setBusy(false); }
  };

  return (
    <div style={{ maxWidth: 360, margin: "60px auto", padding: "0 18px", fontFamily: "'Inter', sans-serif" }}>
      <Header title="Set a new password" sub={email} />
      <div style={card}>
        {done ? (
          <>
            <div style={{ fontSize: 13, color: "#1B4332", fontWeight: 700, textAlign: "center" }}>✔ Password changed</div>
            <button onClick={onDone} style={primary()}>Continue</button>
          </>
        ) : (
          <>
            <div style={fieldBox}>
              <Lock size={15} color="#8B8576" />
              <input type={show ? "text" : "password"} value={pw} onChange={(e) => setPw(e.target.value)} placeholder="New password" style={input} />
              <button onClick={() => setShow((x) => !x)} style={{ border: "none", background: "none", cursor: "pointer", color: "#8B8576", display: "flex" }}>{show ? <EyeOff size={15} /> : <Eye size={15} />}</button>
            </div>
            <div style={fieldBox}><Lock size={15} color="#8B8576" /><input type={show ? "text" : "password"} value={pw2} onChange={(e) => setPw2(e.target.value)} placeholder="Repeat new password" style={input} /></div>
            <PasswordMeter password={pw} email={email} />
            {error && <div style={{ color: "#B3261E", fontSize: 12 }}>{error}</div>}
            <button onClick={submit} disabled={!pw || !pw2 || busy} style={primary(!!pw && !!pw2 && !busy)}>{busy ? "..." : "Save password"}</button>
          </>
        )}
      </div>
    </div>
  );
}

// ---------- Approved seller: Orders | Products | Earnings ----------
// Store owner ne sellers ka WhatsApp group link daala ho to seller ko "Join" button
function SellerGroupJoin({ storeId }) {
  const [link, setLink] = useState(null);
  useEffect(() => { let live = true; if (storeId) fetchSellerGroupLink(storeId).then((l) => live && setLink(l)); return () => { live = false; }; }, [storeId]);
  if (!link) return null;
  return (
    <a href={link} target="_blank" rel="noreferrer" style={{ display: "flex", alignItems: "center", gap: 10, background: "#E7F8EE", border: "1px solid #BFE8CF", borderRadius: 12, padding: "11px 13px", textDecoration: "none", marginBottom: 12 }}>
      <span style={{ fontSize: 22 }}>💬</span>
      <span style={{ flex: 1 }}>
        <span style={{ display: "block", fontWeight: 800, fontSize: 13, color: "#14532D" }}>Join the sellers WhatsApp group</span>
        <span style={{ display: "block", fontSize: 11.5, color: "#3F6B52" }}>Get updates and talk to the store and other sellers.</span>
      </span>
      <span style={{ background: "#25D366", color: "white", fontWeight: 800, fontSize: 12, borderRadius: 8, padding: "7px 12px" }}>Join</span>
    </a>
  );
}

function DeleteAccount({ rec }) {
  const [open, setOpen] = useState(false);
  const [txt, setTxt] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const go = async () => {
    setBusy(true); setErr("");
    try { await deleteMySellerAccount(rec.id); await signOut(); window.location.reload(); }
    catch (e) { setErr(friendlyError(e, "en")); setBusy(false); }
  };
  return (
    <div style={{ marginTop: 28, textAlign: "center", fontSize: 11.5, color: "#8B8576" }}>
      <a href="/privacy" style={{ color: "#8B8576" }}>Privacy Policy</a> · <a href="/terms" style={{ color: "#8B8576" }}>Terms</a> ·{" "}
      <button onClick={() => setOpen(!open)} style={{ border: "none", background: "none", padding: 0, color: "#B3261E", textDecoration: "underline", cursor: "pointer", fontSize: 11.5 }}>Delete my account</button>
      {open && (
        <div style={{ marginTop: 10, textAlign: "left", background: "#FDECEA", border: "1px solid #F3C6C1", borderRadius: 10, padding: 12, color: "#5C5747" }}>
          <div style={{ fontWeight: 700, color: "#B3261E", marginBottom: 4 }}>Delete seller account</div>
          Your shop name, phone, address and UPI will be erased and your products hidden. You can delete only after your balance and pending payments with the store are cleared. This cannot be undone.
          <input value={txt} onChange={(e) => setTxt(e.target.value)} placeholder='Type DELETE to confirm' style={{ width: "100%", boxSizing: "border-box", marginTop: 8, padding: 9, borderRadius: 8, border: "1px solid #E3DECF", fontSize: 13 }} />
          {err && <div style={{ color: "#B3261E", marginTop: 6 }}>{err}</div>}
          <button disabled={busy || txt.trim() !== "DELETE"} onClick={go} style={{ marginTop: 8, width: "100%", padding: 10, borderRadius: 8, border: "none", background: "#B3261E", color: "white", fontWeight: 800, fontSize: 13, cursor: "pointer", opacity: busy || txt.trim() !== "DELETE" ? 0.5 : 1 }}>{busy ? "Deleting..." : "Delete my account"}</button>
        </div>
      )}
    </div>
  );
}

function SellerMain({ rec, reloadKey }) {
  const [tab, setTab] = useState("orders");
  const TABS = [["orders", "Orders"], ["products", "Products"], ["combos", "Combos"], ["earnings", "Earnings"], ["share", "Share"]];
  return (
    <>
      <Header title={rec.shop_name} sub={`Seller at ${rec.stores?.name || "the store"}`} />
      <SellerGroupJoin storeId={rec.store_id} />
      <div style={{ display: "flex", background: "#F0EBDC", borderRadius: 10, padding: 3, marginBottom: 14 }}>
        {TABS.map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} style={{ flex: 1, padding: "8px 0", borderRadius: 8, border: "none", fontSize: 12, fontWeight: 700, cursor: "pointer", background: tab === k ? "white" : "transparent", color: tab === k ? "#1B4332" : "#8B8576" }}>{l}</button>
        ))}
      </div>
      {tab === "orders" && <div style={{ marginBottom: 10 }}><PushToggle role="seller" color="#0F766E" label="Get new order alerts" compact /></div>}
      {tab === "orders" && <AdSlot audience="seller" color="#0F766E" />}
      {tab === "orders" && <SellerOrders seller={rec} reloadKey={reloadKey} />}
      {tab === "products" && <SellerProducts seller={rec} />}
      {tab === "combos" && <SellerCombos seller={rec} />}
      {tab === "share" && <MarketplaceShare store={{ slug: rec.stores?.slug, name: rec.stores?.name || "the store" }} only="customer" sellerName={rec.shop_name} />}
      {tab === "earnings" && <SellerEarnings seller={rec} reloadKey={reloadKey} />}
      <DeleteAccount rec={rec} />
    </>
  );
}

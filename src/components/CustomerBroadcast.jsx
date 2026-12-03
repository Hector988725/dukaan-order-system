import React, { useEffect, useMemo, useState } from "react";
import { Users, Search, Send, Copy, Check, RefreshCw, MessageCircle } from "lucide-react";
import { fetchOrders, fetchCombos, fetchStoreMessages, postStoreMessage, deleteStoreMessage, fetchStorePushCount } from "../lib/api";
import MessageComposer from "./MessageComposer";
import { buildCustomers, composeBroadcast } from "../lib/broadcast";
import { shopLink } from "../lib/shareLinks";

// ============================================================
// Customers tab: sab customers ki list (orders se apne aap banti hai) +
// WhatsApp par offer / rate-list bhejna (har customer ko uske naam ke saath).
// Note: WhatsApp ek click mein sabko nahi bhejne deta — har customer ke
// aage "Send" dabana padta hai; bheje hue par ✓ lag jata hai.
// ============================================================
const BORDER = "#E3DECF", MUTED = "#8B8576", GREEN = "#1B4332";
const card = { background: "white", border: `1px solid ${BORDER}`, borderRadius: 12, padding: 12 };
const pill = (on) => ({ border: `1px solid ${on ? GREEN : BORDER}`, background: on ? GREEN : "white", color: on ? "white" : GREEN, borderRadius: 999, padding: "6px 12px", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" });

const sentKey = (storeId) => `bc_sent_${storeId}`;
function loadSent(storeId) { try { return JSON.parse(localStorage.getItem(sentKey(storeId)) || "{}"); } catch { return {}; } }
function saveSent(storeId, v) { try { localStorage.setItem(sentKey(storeId), JSON.stringify(v)); } catch { /* ignore */ } }
const today = () => new Date().toISOString().slice(0, 10);

export default function CustomerBroadcast({ store, products }) {
  const [orders, setOrders] = useState(null);
  const [combos, setCombos] = useState([]);
  const [err, setErr] = useState("");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState("recent");
  const [mode, setMode] = useState("auto");
  const [note, setNote] = useState("");
  const [sent, setSent] = useState(() => loadSent(store.id));
  const [copied, setCopied] = useState(false);
  const [pushCount, setPushCount] = useState(null);
  useEffect(() => { fetchStorePushCount(store.id).then(setPushCount).catch(() => setPushCount(null)); }, [store.id]);

  const load = async () => {
    setErr("");
    try {
      const [o, c] = await Promise.all([fetchOrders(store.id, { limit: 1000 }), fetchCombos(store.id).catch(() => [])]);
      setOrders(o); setCombos(c);
    } catch (e) { setErr("Customers load nahi hue. Dobara try karein."); }
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [store.id]);

  const customers = useMemo(() => buildCustomers(orders || []), [orders]);
  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    let list = customers.filter((c) => !term || c.name.toLowerCase().includes(term) || c.phone.includes(term.replace(/\D/g, "") || "~"));
    const by = { recent: (a, b) => String(b.lastOrderAt).localeCompare(String(a.lastOrderAt)), orders: (a, b) => b.orders - a.orders, spent: (a, b) => b.spent - a.spent, name: (a, b) => a.name.localeCompare(b.name) };
    return list.sort(by[sort]);
  }, [customers, q, sort]);

  const shopUrl = store.slug ? shopLink(window.location.origin, store.slug) : "";
  const msgFor = (name) => composeBroadcast({ storeName: store.name, customerName: name, shopUrl, mode, note, products, combos });
  const preview = msgFor("Rahul");

  const stamp = `${mode}|${today()}`;           // aaj ka same message = "bheja"
  const isSent = (c) => sent[c.phone] === stamp;
  const sentCount = customers.filter(isSent).length;
  const markSent = (c) => { const n = { ...sent, [c.phone]: stamp }; setSent(n); saveSent(store.id, n); };
  const send = (c) => {
    window.open(`https://wa.me/91${c.phone}?text=${encodeURIComponent(msgFor(c.name))}`, "_blank");
    markSent(c);
  };
  const nextUnsent = shown.find((c) => !isSent(c));
  const copyAll = async () => {
    try { await navigator.clipboard.writeText(msgFor("")); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* ignore */ }
  };
  const resetSent = () => { setSent({}); saveSent(store.id, {}); };

  const modes = [["auto", "Auto"], ["offer", "Offers"], ["prices", "Price list"], ["custom", "My message"]];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <Users size={18} color={GREEN} />
        <div style={{ fontWeight: 800, fontSize: 16, flex: 1 }}>Customers {orders ? `(${customers.length})` : ""}</div>
        <button onClick={load} style={{ ...pill(false), display: "flex", alignItems: "center", gap: 5 }}><RefreshCw size={13} /> Refresh</button>
      </div>
      <div style={{ fontSize: 12, color: MUTED, lineHeight: 1.5 }}>
        List apne aap banti hai — jo bhi order karta hai wo yahan jud jata hai.
      </div>

      {/* Customers ke app ke "Messages" box mein post karein */}
      <MessageComposer
        heading="Message box (in your customers' app)"
        hint={`Post karte hi message customers ke app ke Messages mein dikhta hai, aur jin customers ne notifications on kiye hain (${pushCount == null ? "?" : pushCount}) unke phone par notification bhi jaati hai. Sirf aap post/delete kar sakte ho.`}
        load={() => fetchStoreMessages(store.id)}
        post={(t, b) => postStoreMessage(store.id, t, b)}
        remove={deleteStoreMessage}
      />

      {/* Message */}
      <div style={card}>
        <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 8 }}>Message</div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 8 }}>
          {modes.map(([id, label]) => <button key={id} onClick={() => setMode(id)} style={pill(mode === id)}>{label}</button>)}
        </div>
        <div style={{ fontSize: 11.5, color: MUTED, marginBottom: 8 }}>
          {mode === "auto" && "Offer ya combo chalu hai to wo bhejta hai, nahi hai to sab products ke rate (MRP, price, bachat)."}
          {mode === "offer" && "Sirf chalu offers aur combos."}
          {mode === "prices" && "Sab products ke rate: MRP, aapka price, kitni bachat."}
          {mode === "custom" && "Apna likha message — upar customer ka naam apne aap lagega."}
        </div>
        <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={mode === "custom" ? 4 : 2}
          placeholder={mode === "custom" ? "Apna message likhein..." : "Extra line (optional), jaise: Offer 31 Dec tak"}
          style={{ width: "100%", boxSizing: "border-box", border: `1px solid ${BORDER}`, borderRadius: 9, padding: 10, fontSize: 13, fontFamily: "inherit", resize: "vertical" }} />
        <div style={{ fontSize: 11.5, color: MUTED, margin: "10px 0 4px" }}>Preview</div>
        <pre style={{ whiteSpace: "pre-wrap", wordBreak: "break-word", background: "#F1F8E9", border: "1px solid #DCE8C8", borderRadius: 10, padding: 10, fontSize: 12.5, margin: 0, maxHeight: 220, overflow: "auto", fontFamily: "inherit" }}>{preview}</pre>
        <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
          <button onClick={copyAll} style={{ ...pill(false), display: "flex", alignItems: "center", gap: 5 }}>{copied ? <Check size={13} /> : <Copy size={13} />} {copied ? "Copied" : "Copy message"}</button>
          <button disabled={!nextUnsent} onClick={() => nextUnsent && send(nextUnsent)} style={{ ...pill(true), display: "flex", alignItems: "center", gap: 5, opacity: nextUnsent ? 1 : 0.5 }}><Send size={13} /> Send to next customer</button>
        </div>
        {customers.length > 0 && <div style={{ fontSize: 11.5, color: MUTED, marginTop: 8 }}>Aaj bheje: {sentCount} / {customers.length}{sentCount > 0 && <button onClick={resetSent} style={{ marginLeft: 8, background: "none", border: "none", color: GREEN, textDecoration: "underline", cursor: "pointer", fontSize: 11.5 }}>Reset</button>}</div>}
      </div>

      {/* List */}
      <div style={{ display: "flex", gap: 8 }}>
        <div style={{ flex: 1, display: "flex", alignItems: "center", gap: 6, border: `1px solid ${BORDER}`, borderRadius: 9, padding: "0 10px", background: "white" }}>
          <Search size={14} color={MUTED} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or number" style={{ border: "none", outline: "none", padding: "10px 0", width: "100%", fontSize: 13, fontFamily: "inherit" }} />
        </div>
        <select value={sort} onChange={(e) => setSort(e.target.value)} style={{ border: `1px solid ${BORDER}`, borderRadius: 9, padding: "0 8px", fontSize: 12.5, background: "white", fontFamily: "inherit" }}>
          <option value="recent">Latest</option><option value="orders">Most orders</option><option value="spent">Most spent</option><option value="name">Name A-Z</option>
        </select>
      </div>

      {err && <div style={{ color: "#B3261E", fontSize: 12.5 }}>{err}</div>}
      {orders === null && !err && <div style={{ color: MUTED, fontSize: 13 }}>Loading...</div>}
      {orders && customers.length === 0 && <div style={{ ...card, color: MUTED, fontSize: 13, textAlign: "center" }}>Abhi koi customer nahi. Pehla order aate hi yahan dikhega.</div>}

      {shown.map((c) => (
        <div key={c.phone} style={{ ...card, display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 700, fontSize: 14, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.name || "Customer"}</div>
            <div style={{ fontSize: 11.5, color: MUTED }}>{c.phone} · {c.orders} order{c.orders === 1 ? "" : "s"} · ₹{Math.round(c.spent)}{c.lastOrderAt ? ` · last ${new Date(c.lastOrderAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}` : ""}</div>
          </div>
          <button onClick={() => send(c)} style={{ display: "flex", alignItems: "center", gap: 5, border: `1.5px solid ${isSent(c) ? BORDER : "#25D366"}`, color: isSent(c) ? MUTED : "#178C42", background: "white", borderRadius: 9, padding: "8px 11px", fontSize: 12.5, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>
            {isSent(c) ? <><Check size={14} /> Sent</> : <><MessageCircle size={14} /> Send</>}
          </button>
        </div>
      ))}
    </div>
  );
}

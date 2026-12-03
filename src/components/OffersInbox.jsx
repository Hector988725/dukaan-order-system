import React, { useEffect, useMemo, useState } from "react";
import { Bell, X } from "lucide-react";
import { offerEntries } from "../lib/broadcast";
import { fetchStoreMessages } from "../lib/api";
import { pushState, enableStorePush, disableStorePush, storePushWasOn } from "../lib/push";

// ============================================================
// Customer ke liye "Offers" inbox: dukaan ke chalu offers + combos ki list.
// Naya offer aane par 🔔 par "New" count dikhta hai (is phone par pehle nahi
// dekha). Offer khatam hote hi apne aap hat jata hai. Dukaandar ko kuch
// bhejna nahi padta.
// ============================================================
const key = (id) => `offers_seen_${id}`;
const loadSeen = (id) => { try { return new Set(JSON.parse(localStorage.getItem(key(id)) || "[]")); } catch { return new Set(); } };

export default function OffersInbox({ store, products, combos, onOpenCombo, onOpenProduct }) {
  const offers = useMemo(() => offerEntries(products, combos), [products, combos]);
  const [msgs, setMsgs] = useState([]);
  const [alerts, setAlerts] = useState("na"); // off | on | busy | blocked | na
  useEffect(() => {
    pushState().then((s) => setAlerts(s === "unavailable" || s === "unsupported" || s === "needs-install" ? "na" : s === "denied" ? "blocked" : (s === "on" && storePushWasOn(store.id)) ? "on" : "off"));
  }, [store.id]);
  const toggleAlerts = async () => {
    if (alerts === "busy") return;
    const was = alerts; setAlerts("busy");
    try { if (was === "on") { await disableStorePush(store.id); setAlerts("off"); } else { await enableStorePush(store.id); setAlerts("on"); } }
    catch { setAlerts(was === "on" ? "on" : (typeof Notification !== "undefined" && Notification.permission === "denied" ? "blocked" : "off")); }
  };
  useEffect(() => { fetchStoreMessages(store.id).then(setMsgs).catch(() => {}); }, [store.id]);
  const entries = useMemo(() => [...msgs.map((m) => ({ id: `m:${m.id}`, kind: "msg", title: m.title, detail: m.body, at: m.created_at })), ...offers], [msgs, offers]);
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(() => loadSeen(store.id));
  if (!entries.length && alerts === "na") return null;
  const fresh = entries.filter((e) => !seen.has(e.id)).length;

  const show = () => {
    setOpen(true);
    const all = new Set([...seen, ...entries.map((e) => e.id)]);
    setSeen(all);
    try { localStorage.setItem(key(store.id), JSON.stringify([...all].slice(-200))); } catch { /* ignore */ }
  };
  const isNew = (e) => !seen.has(e.id);

  return (
    <>
      <button onClick={show} data-testid="offers-inbox-btn"
        style={{ display: "flex", alignItems: "center", gap: 8, width: "100%", border: "none", borderBottom: "1px solid #E3DECF", background: "#FFF8E6", padding: "9px 14px", cursor: "pointer", fontFamily: "inherit", fontSize: 12.5, fontWeight: 700, color: "#8A4B00", textAlign: "left" }}>
        <Bell size={15} /> <span style={{ flex: 1 }}>{entries.length ? `Messages & offers (${entries.length})` : "Get offer notifications"}</span>
        {fresh > 0 && <span style={{ background: "#B3261E", color: "white", borderRadius: 999, fontSize: 11, padding: "2px 8px" }}>{fresh} new</span>}
      </button>
      {open && (
        <div onClick={() => setOpen(false)} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.45)", zIndex: 1000, display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
          <div onClick={(e) => e.stopPropagation()} style={{ background: "white", width: "100%", maxWidth: 520, maxHeight: "82vh", overflow: "auto", borderRadius: "16px 16px 0 0", padding: 16 }}>
            <div style={{ display: "flex", alignItems: "center", marginBottom: 12 }}>
              <div style={{ fontWeight: 800, fontSize: 16, flex: 1 }}>Messages from {store.name}</div>
              <button onClick={() => setOpen(false)} aria-label="Close" style={{ border: "none", background: "none", cursor: "pointer" }}><X size={20} /></button>
            </div>
            {alerts !== "na" && (
              <div style={{ display: "flex", alignItems: "center", gap: 8, background: "#F1F8E9", border: "1px solid #DCE8C8", borderRadius: 12, padding: 10, marginBottom: 12 }}>
                <div style={{ flex: 1, fontSize: 12.5 }}>{alerts === "blocked" ? "Notifications are blocked in your browser settings." : alerts === "on" ? "You will get notified about new offers." : "Get notified when this shop posts a new offer."}</div>
                {alerts !== "blocked" && <button onClick={toggleAlerts} disabled={alerts === "busy"} style={{ border: "none", background: "#1B4332", color: "white", borderRadius: 8, padding: "8px 12px", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>{alerts === "busy" ? "..." : alerts === "on" ? "Turn off" : "Turn on"}</button>}
              </div>
            )}
            {!entries.length && <div style={{ fontSize: 13, color: "#8B8576", marginBottom: 8 }}>No offers right now.</div>}
            {entries.map((e) => (
              e.kind === "msg" ? (
              <div key={e.id} style={{ border: "1px solid #E3DECF", borderRadius: 12, padding: 12, marginBottom: 10 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ fontSize: 10.5, fontWeight: 800, color: "white", background: "#1B4332", borderRadius: 6, padding: "2px 7px" }}>MESSAGE</span>
                  {isNew(e) && <span style={{ fontSize: 10.5, fontWeight: 800, color: "#B3261E" }}>NEW</span>}
                </div>
                <div style={{ fontWeight: 700, fontSize: 14, marginTop: 6 }}>{e.title}</div>
                <div style={{ fontSize: 13, whiteSpace: "pre-wrap", wordBreak: "break-word", marginTop: 3 }}>{e.detail}</div>
                <div style={{ fontSize: 11, color: "#8B8576", marginTop: 4 }}>{new Date(e.at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</div>
              </div>
              ) : (
              <button key={e.id} onClick={() => { setOpen(false); e.kind === "combo" ? onOpenCombo && onOpenCombo(e.comboId) : onOpenProduct && onOpenProduct(e.productId); }}
                style={{ display: "block", width: "100%", textAlign: "left", border: "1px solid #E3DECF", borderRadius: 12, padding: 12, marginBottom: 10, background: "white", cursor: "pointer", fontFamily: "inherit" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ fontSize: 10.5, fontWeight: 800, color: "white", background: e.kind === "combo" ? "#6A1B9A" : "#B3261E", borderRadius: 6, padding: "2px 7px" }}>{e.kind === "combo" ? "COMBO" : "DEAL"}</span>
                  {isNew(e) && <span style={{ fontSize: 10.5, fontWeight: 800, color: "#B3261E" }}>NEW</span>}
                </div>
                <div style={{ fontWeight: 700, fontSize: 14, marginTop: 6 }}>{e.title}</div>
                {e.detail && <div style={{ fontSize: 12, color: "#8B8576", marginTop: 2 }}>{e.detail}</div>}
                <div style={{ marginTop: 6, fontSize: 13 }}>
                  <b style={{ fontSize: 16 }}>₹{Math.round(e.price)}</b>
                  {e.mrp ? <span style={{ color: "#8B8576", textDecoration: "line-through", marginLeft: 8 }}>₹{Math.round(e.mrp)}</span> : null}
                  {e.save > 0 ? <span style={{ color: "#178C42", fontWeight: 700, marginLeft: 8 }}>You save ₹{Math.round(e.save)}{e.pct ? ` (${e.pct}%)` : ""}</span> : null}
                </div>
                {e.ends && <div style={{ fontSize: 11.5, color: "#B3261E", marginTop: 4 }}>Ends {new Date(e.ends).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</div>}
              </button>
              )
            ))}
          </div>
        </div>
      )}
    </>
  );
}

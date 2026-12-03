import React, { useEffect, useMemo, useRef, useState } from "react";
import { Bell, ArrowLeft } from "lucide-react";
import { offerEntries } from "../lib/broadcast";
import { fetchStoreMessages } from "../lib/api";
import { pushState, enableStorePush, disableStorePush, storePushWasOn } from "../lib/push";
import SyncButton from "./SyncButton";

// ============================================================
// Customer ka "Messages" screen — WhatsApp chat jaisa:
//  * dukaan ke messages bubbles mein (purane upar, naye neeche)
//  * chalu offers / combos bhi bubble cards ke roop mein
//  * upar notifications on/off, sync button
// ============================================================
const key = (id) => `offers_seen_${id}`;
const loadSeen = (id) => { try { return new Set(JSON.parse(localStorage.getItem(key(id)) || "[]")); } catch { return new Set(); } };
const BG = "#ECE5DD", HEAD = "#1B4332";

const dayLabel = (d) => {
  const t = new Date(); t.setHours(0, 0, 0, 0);
  const x = new Date(d); x.setHours(0, 0, 0, 0);
  const diff = Math.round((t - x) / 86400000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  return x.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
};
const timeLabel = (d) => new Date(d).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });

export default function OffersInbox({ store, products, combos, onOpenCombo, onOpenProduct }) {
  const offers = useMemo(() => offerEntries(products, combos), [products, combos]);
  const [msgs, setMsgs] = useState([]);
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(() => loadSeen(store.id));
  const [alerts, setAlerts] = useState("na"); // off | on | busy | blocked | na
  const [alertErr, setAlertErr] = useState("");
  const endRef = useRef(null);

  const loadMsgs = async () => { try { setMsgs(await fetchStoreMessages(store.id)); } catch { /* ignore */ } };
  useEffect(() => { loadMsgs(); /* eslint-disable-next-line */ }, [store.id]);
  useEffect(() => {
    pushState().then((s) => setAlerts(s === "unavailable" || s === "unsupported" || s === "needs-install" ? "na" : s === "denied" ? "blocked" : (s === "on" && storePushWasOn(store.id)) ? "on" : "off"));
  }, [store.id]);

  const toggleAlerts = async () => {
    if (alerts === "busy") return;
    const was = alerts; setAlerts("busy"); setAlertErr("");
    try {
      if (was === "on") { await disableStorePush(store.id); setAlerts("off"); }
      else { await enableStorePush(store.id); setAlerts("on"); }
    } catch (e) {
      const denied = typeof Notification !== "undefined" && Notification.permission === "denied";
      setAlerts(was === "on" ? "on" : denied ? "blocked" : "off");
      const msg = String((e && (e.message || e.code)) || "unknown error");
      if (denied) { /* "blocked" notice dikh jayega */ }
      else if (/denied/i.test(msg)) setAlertErr("Permission was not given. Tap Turn on again and choose Allow. If no popup appears, tap the lock icon next to the web address > Permissions > Notifications > Allow.");
      else setAlertErr(`Could not turn on: ${msg.slice(0, 120)}`);
    }
  };

  const messages = useMemo(() => [...msgs].reverse(), [msgs]);   // purane upar
  const ids = useMemo(() => [...msgs.map((m) => `m:${m.id}`), ...offers.map((o) => o.id)], [msgs, offers]);
  const fresh = ids.filter((i) => !seen.has(i)).length;
  const isNew = (id) => !seen.has(id);

  const show = () => {
    setOpen(true);
    const all = new Set([...seen, ...ids]); setSeen(all);
    try { localStorage.setItem(key(store.id), JSON.stringify([...all].slice(-200))); } catch { /* ignore */ }
  };
  useEffect(() => { if (open && endRef.current) endRef.current.scrollIntoView({ block: "end" }); }, [open, msgs.length, offers.length]);

  if (!ids.length && alerts === "na") return null;

  // messages ko din ke hisaab se group karo
  const groups = [];
  messages.forEach((m) => {
    const d = dayLabel(m.created_at);
    const last = groups[groups.length - 1];
    if (last && last.day === d) last.items.push(m); else groups.push({ day: d, items: [m] });
  });

  const bubble = { background: "white", borderRadius: "0 10px 10px 10px", padding: "8px 10px 6px", maxWidth: "86%", boxShadow: "0 1px 1px rgba(0,0,0,0.12)", marginBottom: 6, alignSelf: "flex-start" };

  return (
    <>
      <button onClick={show} data-testid="offers-inbox-btn"
        style={{ display: "flex", alignItems: "center", gap: 8, width: "100%", border: "none", borderBottom: "1px solid #E3DECF", background: "#FFF8E6", padding: "9px 14px", cursor: "pointer", fontFamily: "inherit", fontSize: 12.5, fontWeight: 700, color: "#8A4B00", textAlign: "left" }}>
        <Bell size={15} /> <span style={{ flex: 1 }}>{ids.length ? `Messages & offers (${ids.length})` : "Get offer notifications"}</span>
        {fresh > 0 && <span style={{ background: "#B3261E", color: "white", borderRadius: 999, fontSize: 11, padding: "2px 8px" }}>{fresh} new</span>}
      </button>

      {open && (
        <div style={{ position: "fixed", inset: 0, zIndex: 1000, background: BG, display: "flex", flexDirection: "column", maxWidth: 560, margin: "0 auto" }}>
          {/* header */}
          <div style={{ background: HEAD, color: "white", display: "flex", alignItems: "center", gap: 10, padding: "10px 10px" }}>
            <button onClick={() => setOpen(false)} aria-label="Back" style={{ border: "none", background: "none", color: "white", cursor: "pointer", display: "flex", padding: 4 }}><ArrowLeft size={22} /></button>
            <div style={{ width: 38, height: 38, borderRadius: "50%", background: "#D4A24C", color: HEAD, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: 17, overflow: "hidden", flexShrink: 0 }}>
              {store.logo_url ? <img src={store.logo_url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : String(store.name || "S").charAt(0).toUpperCase()}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 700, fontSize: 15.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{store.name}</div>
              <div style={{ fontSize: 11.5, opacity: 0.8 }}>Offers &amp; messages</div>
            </div>
            <SyncButton variant="light" label="" onSync={loadMsgs} />
          </div>

          {/* chat */}
          <div style={{ flex: 1, overflowY: "auto", padding: "10px 10px 16px", display: "flex", flexDirection: "column" }}>
            {alerts !== "na" && (
              <div style={{ alignSelf: "center", background: "#FFF3C4", borderRadius: 10, padding: "8px 12px", fontSize: 12, textAlign: "center", marginBottom: 10, maxWidth: "92%", color: "#4A3B00" }}>
                {alerts === "blocked" ? "Notifications are blocked. Tap the lock icon next to the web address > Permissions > Notifications > Allow, then reload this page."
                  : alerts === "on" ? "Notifications are ON. You will be alerted about new offers."
                  : "Get a notification when this shop posts a new offer."}
                {alerts !== "blocked" && (
                  <div style={{ marginTop: 6 }}>
                    <button onClick={toggleAlerts} disabled={alerts === "busy"} style={{ border: "none", background: HEAD, color: "white", borderRadius: 999, padding: "6px 16px", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>
                      {alerts === "busy" ? "Please wait..." : alerts === "on" ? "Turn off" : "Turn on"}
                    </button>
                  </div>
                )}
                {alertErr && <div style={{ color: "#B3261E", marginTop: 6 }}>{alertErr}</div>}
              </div>
            )}

            {groups.length === 0 && offers.length === 0 && <div style={{ alignSelf: "center", fontSize: 12.5, color: "#667781", marginTop: 20 }}>No messages yet.</div>}

            {groups.map((g) => (
              <React.Fragment key={g.day}>
                <div style={{ alignSelf: "center", background: "#E1F2FB", color: "#54656F", fontSize: 11.5, borderRadius: 8, padding: "3px 10px", margin: "8px 0" }}>{g.day}</div>
                {g.items.map((m) => (
                  <div key={m.id} style={bubble}>
                    {isNew(`m:${m.id}`) && <div style={{ fontSize: 10, fontWeight: 800, color: "#B3261E" }}>NEW</div>}
                    <div style={{ fontWeight: 700, fontSize: 13.5, color: "#1B4332" }}>{m.title}</div>
                    <div style={{ fontSize: 14, whiteSpace: "pre-wrap", wordBreak: "break-word", color: "#111B21" }}>{m.body}</div>
                    <div style={{ fontSize: 10.5, color: "#667781", textAlign: "right", marginTop: 2 }}>{timeLabel(m.created_at)}</div>
                  </div>
                ))}
              </React.Fragment>
            ))}

            {offers.length > 0 && <div style={{ alignSelf: "center", background: "#E1F2FB", color: "#54656F", fontSize: 11.5, borderRadius: 8, padding: "3px 10px", margin: "8px 0" }}>Live offers</div>}
            {offers.map((e) => (
              <button key={e.id} onClick={() => { setOpen(false); e.kind === "combo" ? onOpenCombo && onOpenCombo(e.comboId) : onOpenProduct && onOpenProduct(e.productId); }}
                style={{ ...bubble, border: "none", textAlign: "left", cursor: "pointer", fontFamily: "inherit", width: "86%" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <span style={{ fontSize: 10, fontWeight: 800, color: "white", background: e.kind === "combo" ? "#6A1B9A" : "#B3261E", borderRadius: 5, padding: "1px 6px" }}>{e.kind === "combo" ? "COMBO" : "DEAL"}</span>
                  {isNew(e.id) && <span style={{ fontSize: 10, fontWeight: 800, color: "#B3261E" }}>NEW</span>}
                </div>
                <div style={{ fontWeight: 700, fontSize: 14, marginTop: 4, color: "#111B21" }}>{e.title}</div>
                {e.detail && <div style={{ fontSize: 12, color: "#667781" }}>{e.detail}</div>}
                <div style={{ marginTop: 4, fontSize: 13 }}>
                  <b style={{ fontSize: 16 }}>₹{Math.round(e.price)}</b>
                  {e.mrp ? <span style={{ color: "#667781", textDecoration: "line-through", marginLeft: 8 }}>₹{Math.round(e.mrp)}</span> : null}
                  {e.save > 0 ? <span style={{ color: "#178C42", fontWeight: 700, marginLeft: 8 }}>You save ₹{Math.round(e.save)}{e.pct ? ` (${e.pct}%)` : ""}</span> : null}
                </div>
                {e.ends && <div style={{ fontSize: 11, color: "#B3261E", marginTop: 3 }}>Ends {new Date(e.ends).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</div>}
                <div style={{ fontSize: 11, color: "#1B4332", fontWeight: 700, marginTop: 4 }}>Tap to order</div>
              </button>
            ))}
            <div ref={endRef} />
          </div>
        </div>
      )}
    </>
  );
}

import React, { useEffect, useMemo, useState } from "react";
import { fetchOrders, fetchStoreKhataOverview, fetchSubscriptionStatus } from "../lib/api";
import { buildCustomers } from "../lib/broadcast";
import { shopLink } from "../lib/shareLinks";
import { buildDailyReport, reportText, khataText, winbackCandidates, winbackText, planReminder, waLink } from "../lib/ownerHelper";

// ============================================================
// Helper tab: roz ki report, khata reminder, purane customers ko yaad dilana, plan reminder.
// Koi AI nahi, koi extra kharcha nahi. Message WhatsApp me khulta hai, owner "Send" dabata hai.
// ============================================================
const BORDER = "#E3DECF", MUTED = "#8B8576", GREEN = "#1B4332";
const card = { background: "white", border: `1px solid ${BORDER}`, borderRadius: 12, padding: 12, marginBottom: 12 };
const h = { fontWeight: 800, fontSize: 14, marginBottom: 8, color: GREEN };
const sendBtn = (done) => ({ flexShrink: 0, textDecoration: "none", fontSize: 12, fontWeight: 800, borderRadius: 999, padding: "7px 13px", background: done ? "#E8F1EC" : "#25D366", color: done ? GREEN : "white", border: "none" });
const sentKey = (id) => `oh_sent_${id}`;
const load = (id) => { try { return JSON.parse(localStorage.getItem(sentKey(id)) || "{}"); } catch { return {}; } };
const today = () => new Date().toISOString().slice(0, 10);

function Row({ title, sub, href, done, onSend }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 0", borderTop: `1px solid ${BORDER}` }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 13, fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{title}</div>
        <div style={{ fontSize: 11.5, color: MUTED }}>{sub}</div>
      </div>
      {href
        ? <a href={href} target="_blank" rel="noreferrer" onClick={onSend} style={sendBtn(done)}>{done ? "✓ Bheja" : "Bhejo"}</a>
        : <span style={{ fontSize: 11, color: MUTED }}>No number</span>}
    </div>
  );
}

export default function OwnerHelper({ store, products }) {
  const [orders, setOrders] = useState(null);
  const [khata, setKhata] = useState(null);
  const [sub, setSub] = useState(null);
  const [err, setErr] = useState("");
  const [sent, setSent] = useState(() => load(store.id));

  useEffect(() => {
    let dead = false;
    (async () => {
      try {
        const [o, k, s] = await Promise.all([
          fetchOrders(store.id, { limit: 1000 }),
          fetchStoreKhataOverview(store.id).catch(() => []),
          fetchSubscriptionStatus(store.id).catch(() => null),
        ]);
        if (!dead) { setOrders(o); setKhata(k); setSub(s); }
      } catch { if (!dead) setErr("Data load nahi hua. Dobara try karein."); }
    })();
    return () => { dead = true; };
  }, [store.id]);

  const mark = (key) => {
    const next = { ...sent, [key]: today() };
    setSent(next);
    try { localStorage.setItem(sentKey(store.id), JSON.stringify(next)); } catch { /* ignore */ }
  };
  const done = (key) => sent[key] === today();

  const report = useMemo(() => orders ? buildDailyReport(orders, products) : null, [orders, products]);
  const winback = useMemo(() => orders ? winbackCandidates(buildCustomers(orders)) : [], [orders]);
  const plan = useMemo(() => sub ? planReminder(sub.subscription_expires_at) : null, [sub]);
  const shopUrl = store.slug ? shopLink(window.location.origin, store.slug) : "";
  const debtors = (khata || []).filter((k) => Number(k.khata_balance) > 0);

  if (err) return <div style={{ ...card, color: "#B3261E" }}>{err}</div>;
  if (!orders) return <div style={{ ...card, color: MUTED }}>Load ho raha hai…</div>;

  const ownNum = store.whatsapp_number;
  return (
    <div>
      {plan && (
        <div style={{ ...card, background: plan.expired ? "#FDECEA" : "#FFF7E0", borderColor: plan.expired ? "#F3C6C1" : "#F0DDA0" }}>
          <div style={{ fontWeight: 800, fontSize: 13.5 }}>{plan.expired ? "⚠️ Aapka plan khatam ho gaya hai" : `⏳ Plan ${plan.daysLeft} din me khatam hoga`}</div>
          <div style={{ fontSize: 12, color: "#5C5747", marginTop: 3 }}>Shop chalu rakhne ke liye "Subscription" tab me jakar renew karein.</div>
        </div>
      )}

      <div style={card}>
        <div style={h}>📊 Aaj ki report</div>
        <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
          {[["Aaj", report.today], ["Kal", report.yesterday], ["7 din", report.week]].map(([l, d]) => (
            <div key={l} style={{ flex: 1, background: "#F7F5F0", borderRadius: 10, padding: "8px 6px", textAlign: "center" }}>
              <div style={{ fontSize: 11, color: MUTED, fontWeight: 700 }}>{l}</div>
              <div style={{ fontSize: 16, fontWeight: 800 }}>₹{Math.round(d.revenue).toLocaleString("en-IN")}</div>
              <div style={{ fontSize: 11, color: MUTED }}>{d.orders} order</div>
            </div>
          ))}
        </div>
        {report.top.length > 0 && (
          <div style={{ fontSize: 12.5, marginBottom: 8 }}><b>Sabse zyada bika (7 din):</b> {report.top.map((t) => `${t.name} ×${t.qty}`).join(", ")}</div>
        )}
        {(report.outOfStock.length > 0 || report.lowStock.length > 0) && (
          <div style={{ fontSize: 12.5, color: "#B3261E", marginBottom: 8 }}>
            {report.outOfStock.length > 0 && <div><b>Stock khatam:</b> {report.outOfStock.slice(0, 6).map((x) => x.name).join(", ")}{report.outOfStock.length > 6 ? ` +${report.outOfStock.length - 6}` : ""}</div>}
            {report.lowStock.length > 0 && <div><b>Stock kam:</b> {report.lowStock.slice(0, 6).map((x) => `${x.name} (${x.stock})`).join(", ")}{report.lowStock.length > 6 ? ` +${report.lowStock.length - 6}` : ""}</div>}
          </div>
        )}
        {ownNum && <a href={waLink(ownNum, reportText(store.name, report))} target="_blank" rel="noreferrer" style={{ ...sendBtn(false), display: "inline-block" }}>Report WhatsApp par bhejein</a>}
      </div>

      <div style={card}>
        <div style={h}>💰 Khata / udhaar reminder</div>
        {debtors.length === 0 && <div style={{ fontSize: 12.5, color: MUTED }}>Abhi kisi ka udhaar baaki nahi hai.</div>}
        {debtors.map((k) => {
          const key = `k_${k.customer_id}`;
          return <Row key={key} title={k.customer_name || k.customer_phone} sub={`Baaki ₹${Math.round(Number(k.khata_balance)).toLocaleString("en-IN")}`} done={done(key)} onSend={() => mark(key)}
            href={waLink(k.customer_phone, khataText(store.name, k.customer_name, k.khata_balance))} />;
        })}
      </div>

      <div style={card}>
        <div style={h}>🔁 Purane customers ko yaad dilayein</div>
        <div style={{ fontSize: 12, color: MUTED, marginBottom: 4 }}>Jo 15 din se zyada se nahi aaye.</div>
        {winback.length === 0 && <div style={{ fontSize: 12.5, color: MUTED }}>Abhi koi nahi — sab customers haal hi me aaye hain.</div>}
        {winback.map((c) => {
          const key = `w_${c.phone}`;
          return <Row key={key} title={c.name || c.phone} sub={`${c.daysAgo} din pehle aaye · ${c.orders} order`} done={done(key)} onSend={() => mark(key)}
            href={waLink(c.phone, winbackText(store.name, c.name, shopUrl))} />;
        })}
      </div>
    </div>
  );
}

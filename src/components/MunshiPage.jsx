import React, { useEffect, useMemo, useState } from "react";
import { fetchOrders, fetchStoreKhataOverview, fetchSubscriptionStatus } from "../lib/api";
import { buildCustomers } from "../lib/broadcast";
import { shopLink } from "../lib/shareLinks";
import {
  PERIODS, buildSeries, pctChange, topItemsInRange, topCustomers, weekdayTotals, orderAlerts, shortMoney,
  buildDailyReport, reportText, khataText, winbackCandidates, winbackText, planReminder, waLink,
} from "../lib/ownerHelper";

// ============================================================
// Munshi Ji — poora page: chart (7 din / 30 din / 6 mahine), tiles, top products/customers,
// khata reminder, purane customers, plan reminder. Koi AI nahi, sab shop ke data se.
// ============================================================
const BORDER = "#E3DECF", MUTED = "#8B8576", INK = "#2B2A24";
const card = { background: "white", border: `1px solid ${BORDER}`, borderRadius: 14, padding: 14, marginBottom: 12 };
const title = { fontWeight: 800, fontSize: 14.5, marginBottom: 10, color: INK };
const money = (n) => `₹${Math.round(Number(n) || 0).toLocaleString("en-IN")}`;
const sentKey = (id) => `oh_sent_${id}`;
const loadSent = (id) => { try { return JSON.parse(localStorage.getItem(sentKey(id)) || "{}"); } catch { return {}; } };
const today = () => new Date().toISOString().slice(0, 10);
const waBtn = (done) => ({ flexShrink: 0, textDecoration: "none", fontSize: 12, fontWeight: 800, borderRadius: 999, padding: "7px 13px", background: done ? "#E8F1EC" : "#25D366", color: done ? "#1B4332" : "white" });

function Seg({ value, onChange, options, color }) {
  return (
    <div style={{ display: "inline-flex", background: "#EFE9D8", borderRadius: 999, padding: 3 }}>
      {options.map(([v, l]) => (
        <button key={v} type="button" onClick={() => onChange(v)} style={{ border: "none", cursor: "pointer", fontFamily: "inherit", fontSize: 12, fontWeight: 800, borderRadius: 999, padding: "6px 12px", background: value === v ? color : "transparent", color: value === v ? "#fff" : "#5C5747" }}>{l}</button>
      ))}
    </div>
  );
}

// Simple SVG bar chart (koi library nahi). Bar dabane par uski value upar dikhti hai.
export function BarChart({ data, valueKey, color, format, height = 170 }) {
  const [sel, setSel] = useState(null);
  const W = 340, padL = 38, padB = 22, padT = 10, H = height;
  const max = Math.max(1, ...data.map((d) => d[valueKey]));
  const nice = (() => { const p = Math.pow(10, Math.floor(Math.log10(max))); const m = max / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p; })();
  const ticks = [0, 0.5, 1].map((f) => nice * f);
  const cw = (W - padL - 6) / data.length, bw = Math.max(3, Math.min(26, cw * 0.62));
  const y = (v) => padT + (H - padT - padB) * (1 - v / nice);
  const every = data.length > 12 ? 5 : 1;
  const cur = sel != null ? data[sel] : null;
  return (
    <div>
      <div style={{ minHeight: 20, fontSize: 12.5, fontWeight: 700, color, marginBottom: 2 }}>
        {cur ? `${cur.fullLabel || cur.label}: ${format(cur[valueKey])}${valueKey === "revenue" ? ` · ${cur.orders} order` : ""}` : "Bar dabakar value dekhein"}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto", display: "block" }} role="img" aria-label="Bar chart">
        {ticks.map((t, i) => (
          <g key={i}>
            <line x1={padL} x2={W - 4} y1={y(t)} y2={y(t)} stroke="#E3DECF" strokeDasharray={i === 0 ? "" : "3 3"} />
            <text x={padL - 5} y={y(t) + 3.5} fontSize="10" textAnchor="end" fill="#8B8576">{valueKey === "revenue" ? shortMoney(t) : Math.round(t)}</text>
          </g>
        ))}
        {data.map((d, i) => {
          const x = padL + cw * i + (cw - bw) / 2, v = d[valueKey], top = y(v), bh = Math.max(v > 0 ? 2 : 0, y(0) - top);
          return (
            <g key={i} onClick={() => setSel(sel === i ? null : i)} style={{ cursor: "pointer" }}>
              <rect x={padL + cw * i} y={padT} width={cw} height={H - padT - padB} fill="transparent" />
              <rect x={x} y={y(0) - bh} width={bw} height={bh} rx="3" fill={color} opacity={sel == null || sel === i ? 1 : 0.35} />
              {i % every === 0 && <text x={x + bw / 2} y={H - 6} fontSize="10" textAnchor="middle" fill="#8B8576">{d.label}</text>}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function Delta({ cur, prev, suffix = "pichhle period se" }) {
  const p = pctChange(cur, prev);
  if (p == null) return <span style={{ fontSize: 11, color: MUTED }}>naya</span>;
  const up = p >= 0;
  return <span style={{ fontSize: 11, fontWeight: 800, color: up ? "#1B7A43" : "#B3261E" }}>{up ? "▲" : "▼"} {Math.abs(p)}% <span style={{ fontWeight: 600, color: MUTED }}>{suffix}</span></span>;
}

function Tile({ icon, big, label, color, onClick, show = true }) {
  if (!show) return null;
  return (
    <button type="button" onClick={onClick} style={{ textAlign: "left", cursor: "pointer", fontFamily: "inherit", background: "white", border: `1.5px solid ${color}`, borderRadius: 14, padding: "10px 12px", display: "flex", alignItems: "center", gap: 10 }}>
      <span style={{ fontSize: 22 }}>{icon}</span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", fontWeight: 800, fontSize: 15, color }}>{big}</span>
        <span style={{ display: "block", fontSize: 11.5, color: "#5C5747" }}>{label}</span>
      </span>
      <span style={{ color, fontWeight: 800 }}>›</span>
    </button>
  );
}

function Row({ name, sub, href, done, onSend }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 0", borderTop: `1px solid ${BORDER}` }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 13, fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{name}</div>
        <div style={{ fontSize: 11.5, color: MUTED }}>{sub}</div>
      </div>
      {href ? <a href={href} target="_blank" rel="noreferrer" onClick={onSend} style={waBtn(done)}>{done ? "✓ Bheja" : "Bhejo"}</a> : <span style={{ fontSize: 11, color: MUTED }}>No number</span>}
    </div>
  );
}

export default function MunshiPage({ store, products, color = "#7A1F2B", onClose, onGoOrders, onGoProducts, onGoKhata }) {
  const [orders, setOrders] = useState(null);
  const [khata, setKhata] = useState([]);
  const [sub, setSub] = useState(null);
  const [err, setErr] = useState("");
  const [period, setPeriod] = useState("7d");
  const [metric, setMetric] = useState("revenue");
  const [sent, setSent] = useState(() => loadSent(store.id));

  useEffect(() => {
    let dead = false;
    (async () => {
      try {
        const [o, k, s] = await Promise.all([
          fetchOrders(store.id, { limit: 1000 }),
          fetchStoreKhataOverview(store.id).catch(() => []),
          fetchSubscriptionStatus(store.id).catch(() => null),
        ]);
        if (!dead) { setOrders(o); setKhata(k || []); setSub(s); }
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

  const series = useMemo(() => orders ? buildSeries(orders, period) : null, [orders, period]);
  const report = useMemo(() => orders ? buildDailyReport(orders, products) : null, [orders, products]);
  const customers = useMemo(() => orders ? buildCustomers(orders) : [], [orders]);
  const winback = useMemo(() => winbackCandidates(customers), [customers]);
  const best = useMemo(() => topCustomers(customers), [customers]);
  const topItems = useMemo(() => series ? topItemsInRange(orders, series.startTs) : [], [orders, series]);
  const weekdays = useMemo(() => orders ? weekdayTotals(orders) : [], [orders]);
  const alerts = useMemo(() => orderAlerts(orders), [orders]);
  const plan = useMemo(() => sub ? planReminder(sub.subscription_expires_at) : null, [sub]);
  const debtors = khata.filter((k) => Number(k.khata_balance) > 0);
  const totalDue = debtors.reduce((s, k) => s + Number(k.khata_balance), 0);
  const stockIssues = report ? report.lowStock.length + report.outOfStock.length : 0;
  const shopUrl = store.slug ? shopLink(window.location.origin, store.slug) : "";
  const fmt = metric === "revenue" ? money : (n) => `${Math.round(n)} order`;
  const avg = series && series.total.orders ? series.total.revenue / series.total.orders : 0;
  const prevAvg = series && series.prev.orders ? series.prev.revenue / series.prev.orders : 0;

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 1000, background: "#F7F5F0", overflowY: "auto" }}>
      <div style={{ background: color, color: "#fff", padding: "12px 14px", display: "flex", alignItems: "center", gap: 10, position: "sticky", top: 0, zIndex: 2 }}>
        <button type="button" onClick={onClose} aria-label="Wapas" style={{ border: "none", background: "rgba(255,255,255,0.18)", color: "#fff", borderRadius: 10, width: 36, height: 36, fontSize: 18, cursor: "pointer" }}>←</button>
        <div>
          <div style={{ fontWeight: 800, fontSize: 16 }}>🧾 Munshi Ji</div>
          <div style={{ fontSize: 11.5, opacity: 0.85 }}>{store.name} ka hisaab-kitaab</div>
        </div>
      </div>

      <div style={{ maxWidth: 560, margin: "0 auto", padding: "14px 14px 60px" }}>
        {err && <div style={{ ...card, color: "#B3261E" }}>{err}</div>}
        {!orders && !err && <div style={{ ...card, color: MUTED }}>Load ho raha hai…</div>}

        {orders && (<>
          {plan && (
            <div style={{ ...card, background: plan.expired ? "#FDECEA" : "#FFF7E0", borderColor: plan.expired ? "#F3C6C1" : "#F0DDA0" }}>
              <div style={{ fontWeight: 800, fontSize: 13.5 }}>{plan.expired ? "⚠️ Aapka plan khatam ho gaya hai" : `⏳ Plan ${plan.daysLeft} din me khatam hoga`}</div>
              <div style={{ fontSize: 12, color: "#5C5747", marginTop: 3 }}>Shop chalu rakhne ke liye renew karein.</div>
              <button type="button" onClick={() => onGoProducts("subscription")} style={{ marginTop: 8, border: "none", background: color, color: "#fff", borderRadius: 999, padding: "7px 14px", fontSize: 12, fontWeight: 800, cursor: "pointer", fontFamily: "inherit" }}>Renew karein ›</button>
            </div>
          )}

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 12 }}>
            <Tile icon="🆕" big={`${alerts.fresh} naye order`} label="Orders page kholein" color="#1F4E8C" onClick={onGoOrders} show={alerts.fresh > 0} />
            <Tile icon="🧾" big={`${alerts.verify} payment verify`} label="UPI payment check karein" color="#B26A00" onClick={onGoOrders} show={alerts.verify > 0} />
            <Tile icon="📦" big={`${stockIssues} product`} label="Stock kam / khatam" color="#B3261E" onClick={() => onGoProducts("products")} show={stockIssues > 0} />
            <Tile icon="💰" big={money(totalDue)} label={`${debtors.length} logon ka udhaar baaki`} color="#1B4332" onClick={onGoKhata} show={debtors.length > 0} />
          </div>

          <div style={card}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
              <div style={{ ...title, marginBottom: 0 }}>📈 Bikri</div>
              <Seg value={period} onChange={setPeriod} color={color} options={Object.entries(PERIODS).map(([k, v]) => [k, v.label])} />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 6, marginBottom: 10 }}>
              {[["Kamai", money(series.total.revenue), series.total.revenue, series.prev.revenue], ["Orders", String(series.total.orders), series.total.orders, series.prev.orders], ["Average", money(avg), avg, prevAvg]].map(([l, v, c, p]) => (
                <div key={l} style={{ background: "#F7F5F0", borderRadius: 10, padding: "8px 8px" }}>
                  <div style={{ fontSize: 11, color: MUTED, fontWeight: 700 }}>{l}</div>
                  <div style={{ fontSize: 15, fontWeight: 800 }}>{v}</div>
                  <Delta cur={c} prev={p} suffix="" />
                </div>
              ))}
            </div>
            <div style={{ marginBottom: 6 }}><Seg value={metric} onChange={setMetric} color="#1F4E8C" options={[["revenue", "Kamai"], ["orders", "Orders"]]} /></div>
            <BarChart data={series.buckets} valueKey={metric} color={metric === "revenue" ? color : "#1F4E8C"} format={fmt} />
            <div style={{ fontSize: 10.5, color: MUTED, marginTop: 4 }}>Percentage pichhle barabar ke period se tulna me. Cancelled orders ginti me nahi. Sirf aakhri 1000 orders tak ka data.</div>
          </div>

          <div style={card}>
            <div style={title}>🏆 Sabse zyada bikne wale ({PERIODS[period].label})</div>
            {topItems.length === 0 && <div style={{ fontSize: 12.5, color: MUTED }}>Is period me koi bikri nahi.</div>}
            {topItems.map((t) => (
              <div key={t.name} style={{ marginBottom: 7 }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, fontWeight: 700 }}><span>{t.name}</span><span>×{t.qty}</span></div>
                <div style={{ height: 7, background: "#EFE9D8", borderRadius: 99, marginTop: 3 }}><div style={{ width: `${Math.max(6, (t.qty / topItems[0].qty) * 100)}%`, height: "100%", background: color, borderRadius: 99 }} /></div>
              </div>
            ))}
          </div>

          <div style={card}>
            <div style={title}>📅 Kis din zyada bikri (pichhle 30 din)</div>
            <BarChart data={weekdays} valueKey="orders" color="#0F766E" format={(n) => `${Math.round(n)} order`} height={150} />
          </div>

          <div style={card}>
            <div style={title}>⭐ Sabse accha customers</div>
            {best.length === 0 && <div style={{ fontSize: 12.5, color: MUTED }}>Abhi koi customer order nahi.</div>}
            {best.map((c) => (
              <div key={c.phone} style={{ display: "flex", justifyContent: "space-between", padding: "7px 0", borderTop: `1px solid ${BORDER}`, fontSize: 13 }}>
                <span style={{ fontWeight: 700 }}>{c.name || c.phone}</span><span style={{ color: "#5C5747" }}>{money(c.spent)} · {c.orders} order</span>
              </div>
            ))}
          </div>

          <div style={card}>
            <div style={title}>💰 Khata / udhaar reminder</div>
            {debtors.length === 0 && <div style={{ fontSize: 12.5, color: MUTED }}>Abhi kisi ka udhaar baaki nahi hai.</div>}
            {debtors.map((k) => {
              const key = `k_${k.customer_id}`;
              return <Row key={key} name={k.customer_name || k.customer_phone} sub={`Baaki ${money(k.khata_balance)}`} done={done(key)} onSend={() => mark(key)} href={waLink(k.customer_phone, khataText(store.name, k.customer_name, k.khata_balance))} />;
            })}
            {debtors.length > 0 && <button type="button" onClick={onGoKhata} style={{ marginTop: 8, border: "none", background: "none", color, fontWeight: 800, fontSize: 12.5, cursor: "pointer", fontFamily: "inherit", padding: 0 }}>Poora Khata kholein ›</button>}
          </div>

          <div style={card}>
            <div style={title}>🔁 Purane customers ko yaad dilayein</div>
            <div style={{ fontSize: 12, color: MUTED, marginBottom: 4 }}>Jo 15 din se zyada se nahi aaye.</div>
            {winback.length === 0 && <div style={{ fontSize: 12.5, color: MUTED }}>Abhi koi nahi — sab customers haal hi me aaye hain.</div>}
            {winback.map((c) => {
              const key = `w_${c.phone}`;
              return <Row key={key} name={c.name || c.phone} sub={`${c.daysAgo} din pehle aaye · ${c.orders} order`} done={done(key)} onSend={() => mark(key)} href={waLink(c.phone, winbackText(store.name, c.name, shopUrl))} />;
            })}
          </div>

          {(report.outOfStock.length > 0 || report.lowStock.length > 0) && (
            <div style={card}>
              <div style={title}>📦 Stock ki khabar</div>
              <div style={{ fontSize: 12.5, color: "#B3261E", lineHeight: 1.6 }}>
                {report.outOfStock.length > 0 && <div><b>Khatam ({report.outOfStock.length}):</b> {report.outOfStock.slice(0, 5).map((x) => x.name).join(", ")}{report.outOfStock.length > 5 ? "…" : ""}</div>}
                {report.lowStock.length > 0 && <div><b>Kam ({report.lowStock.length}):</b> {report.lowStock.slice(0, 5).map((x) => `${x.name} (${x.stock})`).join(", ")}{report.lowStock.length > 5 ? "…" : ""}</div>}
              </div>
              <button type="button" onClick={() => onGoProducts("products")} style={{ marginTop: 8, border: "none", background: color, color: "#fff", borderRadius: 999, padding: "8px 14px", fontSize: 12, fontWeight: 800, cursor: "pointer", fontFamily: "inherit" }}>Products kholein ›</button>
            </div>
          )}

          {store.whatsapp_number && (
            <a href={waLink(store.whatsapp_number, reportText(store.name, report))} target="_blank" rel="noreferrer" style={{ ...waBtn(false), display: "block", textAlign: "center", padding: "12px 14px", fontSize: 13.5 }}>📤 Aaj ki report apne WhatsApp par bhejein</a>
          )}
        </>)}
      </div>
    </div>
  );
}

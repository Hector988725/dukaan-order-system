import React, { useState, useEffect, useCallback } from "react";
import { Loader2, Package } from "lucide-react";
import { fetchSellerOrders, setSellerOrderReady } from "../lib/api";
import { friendlyError } from "../lib/errors";
import { money, orderBucket, sellerStatusLabel } from "../lib/marketplace";

// Seller ke orders: sirf uske items. Customer ka phone/address nahi (delivery store karta hai).
const TABS = [["active", "Active"], ["delivered", "Delivered"], ["cancelled", "Cancelled"]];
const COLOR = { New: "#B26A00", Delivered: "#1B4332", Cancelled: "#B3261E" };

export default function SellerOrders({ seller, reloadKey }) {
  const [rows, setRows] = useState(null);
  const [tab, setTab] = useState("active");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try { setRows(await fetchSellerOrders(seller.id)); setError(""); }
    catch (e) { setError(friendlyError(e, "en")); }
  }, [seller.id]);
  useEffect(() => { load(); }, [load, reloadKey]);

  const [busyId, setBusyId] = useState(null);
  const toggleReady = async (o) => {
    setBusyId(o.order_id);
    try { await setSellerOrderReady(seller.id, o.order_id, !o.ready_at); await load(); }
    catch (e) { setError(friendlyError(e, "en")); }
    setBusyId(null);
  };
  const list = (rows || []).filter((r) => orderBucket(r.status) === tab);
  const counts = (rows || []).reduce((a, r) => { const b = orderBucket(r.status); a[b] = (a[b] || 0) + 1; return a; }, {});

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ display: "flex", gap: 6 }}>
        {TABS.map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} style={{ padding: "6px 12px", borderRadius: 999, fontSize: 12, fontWeight: 700, cursor: "pointer", border: "1px solid " + (tab === k ? "#1B4332" : "#E3DECF"), background: tab === k ? "#1B4332" : "white", color: tab === k ? "white" : "#5C5747" }}>
            {l}{counts[k] ? ` (${counts[k]})` : ""}
          </button>
        ))}
      </div>
      <div style={{ fontSize: 11.5, color: "#8B8576", lineHeight: 1.5 }}>You pack the items. {seller.stores?.name || "The store"} delivers to the customer.</div>
      {error && <div style={{ color: "#B3261E", fontSize: 12 }}>{error}</div>}
      {rows === null && !error && <div style={{ textAlign: "center", padding: 20 }}><Loader2 size={18} className="spin" /></div>}
      {rows && list.length === 0 && (
        <div style={{ textAlign: "center", color: "#8B8576", fontSize: 12.5, padding: "26px 10px" }}>
          <Package size={22} style={{ opacity: 0.5 }} /><div>No {tab} orders.</div>
        </div>
      )}
      {list.map((o) => (
        <div key={o.order_id} style={{ background: "white", border: "1px solid " + (o.status === "New" ? "#F0D9A8" : "#E3DECF"), borderRadius: 12, padding: 13 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ fontWeight: 700, fontSize: 13.5 }}>#{o.order_number}</div>
            <span style={{ fontSize: 11, fontWeight: 700, color: COLOR[o.status] || "#5C5747" }}>{sellerStatusLabel(o.status)}</span>
          </div>
          <div style={{ fontSize: 11, color: "#8B8576", marginBottom: 6 }}>{new Date(o.created_at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</div>
          {(o.items || []).map((it, i) => (
            <div key={i} style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, padding: "3px 0" }}>
              <span>{it.name}{it.variant && it.variant !== "Standard" ? ` (${it.variant})` : ""} × {it.qty}{it.unit ? ` ${it.unit}` : ""}</span>
              <span style={{ color: "#5C5747" }}>{money(it.line_total ?? it.price * it.qty)}</span>
            </div>
          ))}
          <div style={{ display: "flex", justifyContent: "space-between", borderTop: "1px dashed #E3DECF", marginTop: 6, paddingTop: 6, fontWeight: 700, fontSize: 13 }}>
            <span>Your items</span><span>{money(o.seller_total)}</span>
          </div>
          {o.status !== "Delivered" && o.status !== "Cancelled" && (
            <button disabled={busyId === o.order_id} onClick={() => toggleReady(o)} style={{ width: "100%", marginTop: 9, border: "none", borderRadius: 9, padding: "10px 0", fontWeight: 800, fontSize: 12.5, cursor: "pointer", background: o.ready_at ? "#E7F0EA" : "#1B4332", color: o.ready_at ? "#1B4332" : "white" }}>
              {o.ready_at ? "✓ Ready for pickup (tap to undo)" : "Mark ready for pickup"}
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

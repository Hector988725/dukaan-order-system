import React, { useState, useEffect, useCallback } from "react";
import { Loader2 } from "lucide-react";
import { fetchSellerLedger, fetchSellerUpi, setSellerUpi } from "../lib/api";
import { friendlyError } from "../lib/errors";
import { money, upiError, statementText } from "../lib/marketplace";

// Seller ka hisaab: delivered maal ka paisa, store ne kitna diya, kitna baaki.
export default function SellerEarnings({ seller, reloadKey }) {
  const [l, setL] = useState(null);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    try { setL(await fetchSellerLedger(seller.id)); setError(""); } catch (e) { setError(friendlyError(e, "en")); }
  }, [seller.id]);
  useEffect(() => { load(); }, [load, reloadKey]);
  const [upi, setUpi] = useState("");
  const [savedUpi, setSavedUpi] = useState("");
  const [upiMsg, setUpiMsg] = useState("");
  useEffect(() => { fetchSellerUpi(seller.id).then((u) => { setUpi(u); setSavedUpi(u); }); }, [seller.id]);
  const saveUpi = async () => {
    setUpiMsg("");
    try { const v = await setSellerUpi(seller.id, upi.trim()); setSavedUpi(v); setUpi(v); setUpiMsg("✓ Saved"); }
    catch (e) { setUpiMsg(friendlyError(e, "en")); }
  };
  const shareStatement = () => {
    const text = statementText({ shopName: seller.shop_name, storeName: seller.stores?.name || "the store", ledger: l });
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener");
  };

  if (error) return <div style={{ color: "#B3261E", fontSize: 12 }}>{error}</div>;
  if (!l) return <div style={{ textAlign: "center", padding: 20 }}><Loader2 size={18} className="spin" /></div>;

  const tile = (label, value, color = "#1A1A1A", sub) => (
    <div style={{ background: "white", border: "1px solid #E3DECF", borderRadius: 12, padding: "12px 13px", flex: 1 }}>
      <div style={{ fontSize: 11, color: "#8B8576", fontWeight: 600 }}>{label}</div>
      <div style={{ fontSize: 19, fontWeight: 800, color }}>{money(value)}</div>
      {sub && <div style={{ fontSize: 10.5, color: "#8B8576" }}>{sub}</div>}
    </div>
  );
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ background: "#E7F0EA", border: "1px solid #CFE2D6", borderRadius: 12, padding: "14px 15px" }}>
        <div style={{ fontSize: 11.5, color: "#1B4332", fontWeight: 700 }}>Store will pay you</div>
        <div style={{ fontSize: 28, fontWeight: 800, color: "#1B4332" }}>{money(l.balance)}</div>
        <div style={{ fontSize: 11, color: "#5C5747" }}>For delivered orders, after the payments already made.</div>
      </div>
      <div style={{ display: "flex", gap: 8 }}>
        {tile("Sold (delivered)", l.sold_total, "#1A1A1A", `${l.delivered_orders} orders`)}
        {tile("Paid to you", l.paid_total, "#1B4332")}
      </div>
      {Number(l.pending_total) > 0 && <div style={{ fontSize: 12, color: "#B26A00", background: "#FFF6E5", borderRadius: 9, padding: "8px 10px" }}>{money(l.pending_total)} more in orders not delivered yet. It is added after delivery.</div>}
      <div style={{ fontSize: 11.5, color: "#8B8576", lineHeight: 1.5 }}>You get the full price of your items. The store keeps only the delivery charge. Cancelled orders are not counted.</div>
      <button onClick={shareStatement} style={{ border: "1px solid #CFE2D6", background: "white", color: "#1B4332", fontWeight: 700, fontSize: 12.5, borderRadius: 9, padding: "9px 0", cursor: "pointer" }}>📤 Share my statement</button>
      <div style={{ background: "white", border: "1px solid #E3DECF", borderRadius: 12, padding: 12, display: "flex", flexDirection: "column", gap: 6 }}>
        <div style={{ fontWeight: 700, fontSize: 13 }}>Your UPI ID for payments</div>
        <div style={{ fontSize: 11.5, color: "#8B8576" }}>The store pays your balance to this UPI ID.</div>
        <input value={upi} onChange={(e) => { setUpi(e.target.value); setUpiMsg(""); }} placeholder="name@bank" autoCapitalize="none" style={{ border: "1px solid " + (upiError(upi) ? "#B3261E" : "#E3DECF"), borderRadius: 8, padding: "9px 10px", fontSize: 13 }} />
        {upiError(upi) && <div style={{ fontSize: 11.5, color: "#B3261E" }}>{upiError(upi)}</div>}
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <button disabled={!!upiError(upi) || upi.trim() === savedUpi} onClick={saveUpi} style={{ background: "#1B4332", color: "white", border: "none", borderRadius: 8, padding: "8px 14px", fontWeight: 700, fontSize: 12.5, cursor: "pointer", opacity: upiError(upi) || upi.trim() === savedUpi ? 0.5 : 1 }}>Save UPI ID</button>
          {upiMsg && <span style={{ fontSize: 12, fontWeight: 700, color: upiMsg.startsWith("✓") ? "#1B4332" : "#B3261E" }}>{upiMsg}</span>}
        </div>
      </div>
      <div style={{ fontWeight: 700, fontSize: 13, marginTop: 4 }}>Payments received</div>
      {(l.payouts || []).length === 0 && <div style={{ fontSize: 12, color: "#8B8576" }}>No payments yet.</div>}
      {(l.payouts || []).map((p) => (
        <div key={p.id} style={{ display: "flex", justifyContent: "space-between", background: "white", border: "1px solid #E3DECF", borderRadius: 10, padding: "9px 12px", fontSize: 12.5 }}>
          <div><div style={{ fontWeight: 700 }}>{money(p.amount)}</div>{p.note && <div style={{ fontSize: 11, color: "#8B8576" }}>{p.note}</div>}</div>
          <div style={{ fontSize: 11, color: "#8B8576" }}>{new Date(p.paid_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</div>
        </div>
      ))}
    </div>
  );
}

import React, { useState, useEffect, useCallback } from "react";
import { Check, X, Pause, Play, Phone, MessageCircle, Copy, Share2, Loader2, KeyRound } from "lucide-react";
import { resetSellerMobilePassword, fetchStoreSellers, decideSeller, fetchPendingSellerProducts, decideProduct, fetchStoreSellerBalances, recordSellerPayout, fetchSellerLedger, deleteSellerPayout, saveSellersGroupLink, fetchMarketReport } from "../lib/api";
import { savingsText, money, canPayAmount } from "../lib/marketplace";
import { friendlyError } from "../lib/errors";
import { cleanGroupLink, groupLinkError, sellerSignupLink, sellerInviteText, sellerStatusText } from "../lib/marketplace";
import SyncButton from "./SyncButton";

// Store owner (Saubhagya) ka "Sellers" tab: seller approve / reject / pause, commission set.
const FILTERS = [["pending", "Pending"], ["approved", "Approved"], ["suspended", "Paused"], ["rejected", "Rejected"]];
const COLORS = { pending: "#B26A00", approved: "#1B4332", suspended: "#5C5747", rejected: "#B3261E" };

export default function SellerManager({ store }) {
  const [rows, setRows] = useState(null);
  const [filter, setFilter] = useState("pending");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [copied, setCopied] = useState(false);
  const [pendingProducts, setPendingProducts] = useState([]);
  const [balances, setBalances] = useState({});

  const load = useCallback(async () => {
    try { setRows(await fetchStoreSellers(store.id)); setError(""); }
    catch (e) { setError(friendlyError(e, "en")); }
    // products approval list: migration B na chali ho to bhi sellers tab chalta rahe
    fetchPendingSellerProducts(store.id).then(setPendingProducts).catch(() => setPendingProducts([]));
    // hisaab: migration F na chali ho to bhi tab chalta rahe
    fetchStoreSellerBalances(store.id).then((rs) => setBalances(Object.fromEntries(rs.map((r) => [r.seller_id, r])))).catch(() => setBalances({}));
  }, [store.id]);
  useEffect(() => { load(); }, [load]);

  const link = sellerSignupLink(window.location.origin, store.slug);
  const copyLink = async () => {
    try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* ignore */ }
  };
  const waInvite = () => window.open(`https://wa.me/?text=${encodeURIComponent(sellerInviteText(store.name, link))}`, "_blank");

  const act = async (id, status, opts) => {
    setBusy(id); setError("");
    try { await decideSeller(id, status, opts); await load(); }
    catch (e) { setError(friendlyError(e, "en")); }
    finally { setBusy(""); }
  };

  const decideP = async (ids, status) => {
    setBusy("products"); setError("");
    try { for (const id of ids) await decideProduct(id, status); await load(); }
    catch (e) { setError(friendlyError(e, "en")); }
    finally { setBusy(""); }
  };

  const counts = (rows || []).reduce((a, r) => { a[r.status] = (a[r.status] || 0) + 1; return a; }, {});
  const list = (rows || []).filter((r) => r.status === filter);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
      <div style={{ background: "white", border: "1px solid #E3DECF", borderRadius: "12px", padding: "14px" }}>
        <div style={{ fontWeight: 700, fontSize: "13.5px", marginBottom: "4px" }}>Invite sellers to {store.name}</div>
        <div style={{ fontSize: "11.5px", color: "#8B8576", lineHeight: 1.5, marginBottom: "10px" }}>
          Send this link to shopkeepers. They sign up, fill a short form, and you approve them here. You keep only the delivery charge; sellers get the full price of their items.
        </div>
        <div style={{ fontSize: "12px", background: "#F7F5F0", border: "1px solid #E3DECF", borderRadius: "8px", padding: "8px 10px", wordBreak: "break-all", marginBottom: "8px" }}>{link}</div>
        <div style={{ display: "flex", gap: "8px" }}>
          <button onClick={copyLink} style={btn("#1B4332", "white")}>{copied ? <Check size={13} /> : <Copy size={13} />} {copied ? "Copied" : "Copy link"}</button>
          <button onClick={waInvite} style={btn("#25D366", "white")}><Share2 size={13} /> Share on WhatsApp</button>
        </div>
      </div>

      {pendingProducts.length > 0 && (
        <div style={{ background: "#FFF6E5", border: "1px solid #F0D9A8", borderRadius: "12px", padding: "13px", display: "flex", flexDirection: "column", gap: "9px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
            <div style={{ fontWeight: 700, fontSize: "13.5px", color: "#8A5300" }}>Products waiting for approval ({pendingProducts.length})</div>
            <button disabled={busy === "products"} onClick={() => decideP(pendingProducts.map((p) => p.id), "approved")} style={btn("#1B4332", "white")}>Approve all</button>
          </div>
          {pendingProducts.map((p) => {
            const v0 = (p.variants || [])[0];
            return (
              <div key={p.id} style={{ background: "white", borderRadius: 10, padding: "9px 10px", display: "flex", gap: 9, alignItems: "center" }}>
                <div style={{ width: 44, height: 44, borderRadius: 8, background: "#F7F5F0", overflow: "hidden", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20 }}>
                  {p.image_url ? <img src={p.image_url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : (p.emoji || "📦")}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: "13px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.name}</div>
                  <div style={{ fontSize: "11.5px", color: "#5C5747" }}>{p.market_sellers?.shop_name || "Seller"} · {p.category}</div>
                  {v0 && <div style={{ fontSize: "11.5px", color: "#5C5747" }}>₹{v0.price}{v0.mrp > v0.price ? ` (MRP ₹${v0.mrp} · ${savingsText(v0.mrp, v0.price)})` : ""} · stock {v0.stock}{(p.variants || []).length > 1 ? ` · ${p.variants.length} sizes` : ""}</div>}
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                  <button disabled={busy === "products"} onClick={() => decideP([p.id], "approved")} style={btn("#1B4332", "white")}><Check size={12} /></button>
                  <button disabled={busy === "products"} onClick={() => decideP([p.id], "rejected")} style={btn("#F3E1DF", "#B3261E")}><X size={12} /></button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <MarketReport store={store} />
      <GroupLinkEditor store={store} />
      <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
        <div style={{ display: "flex", gap: "6px", overflowX: "auto", flex: 1 }}>
          {FILTERS.map(([k, label]) => (
            <button key={k} onClick={() => setFilter(k)} style={{
              padding: "6px 11px", borderRadius: "999px", fontSize: "12px", fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap",
              border: "1px solid " + (filter === k ? "#1B4332" : "#E3DECF"), background: filter === k ? "#1B4332" : "white", color: filter === k ? "white" : "#5C5747",
            }}>{label}{counts[k] ? ` (${counts[k]})` : ""}</button>
          ))}
        </div>
        <SyncButton onSync={load} variant="outline" />
      </div>

      {error && <div style={{ color: "#B3261E", fontSize: "12px" }}>{error}</div>}
      {rows === null && !error && <div style={{ textAlign: "center", padding: 20 }}><Loader2 size={18} className="spin" /></div>}
      {rows && list.length === 0 && (
        <div style={{ textAlign: "center", color: "#8B8576", fontSize: "12.5px", padding: "24px 10px" }}>
          {filter === "pending" ? "No pending requests." : `No ${sellerStatusText(filter).toLowerCase()} sellers.`}
        </div>
      )}
      {list.map((r) => <SellerCard key={r.id} r={r} busy={busy === r.id} onAct={act} bal={balances[r.id]} onPaid={load} />)}
    </div>
  );
}

// Sellers ke WhatsApp group ka invite link — save karte hi har seller ke app mein "Join" button dikhta hai
// Bikri report: aaj / 7 din / 30 din — seller-wise, top products, delivery se kamai
const ymd = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
function MarketReport({ store }) {
  const [open, setOpen] = useState(false);
  const [days, setDays] = useState(1);
  const [rep, setRep] = useState(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    if (!open) return undefined;
    let off = false;
    setRep(null); setErr("");
    const to = new Date(); const from = new Date(Date.now() - (days - 1) * 86400000);
    fetchMarketReport(store.id, ymd(from), ymd(to)).then((r) => !off && setRep(r)).catch((e) => !off && setErr(friendlyError(e, "en")));
    return () => { off = true; };
  }, [open, days, store.id]);
  const m = (n) => "₹" + Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 });
  const sold = (rep?.sellers || []).reduce((a, x) => a + Number(x.sales || 0), 0);
  return (
    <div style={{ background: "white", border: "1px solid #E3DECF", borderRadius: 12, padding: 12 }}>
      <button onClick={() => setOpen(!open)} style={{ width: "100%", display: "flex", justifyContent: "space-between", border: "none", background: "none", padding: 0, fontWeight: 700, fontSize: 13, cursor: "pointer" }}>
        <span>📊 Sales report</span><span style={{ color: "#8B8576" }}>{open ? "Hide" : "Show"}</span>
      </button>
      {open && (
        <div style={{ marginTop: 10, display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ display: "flex", gap: 6 }}>
            {[[1, "Today"], [7, "7 days"], [30, "30 days"]].map(([d, l]) => (
              <button key={d} onClick={() => setDays(d)} style={{ padding: "6px 12px", borderRadius: 999, fontSize: 12, fontWeight: 700, cursor: "pointer", border: "1px solid " + (days === d ? "#1B4332" : "#E3DECF"), background: days === d ? "#1B4332" : "white", color: days === d ? "white" : "#5C5747" }}>{l}</button>
            ))}
          </div>
          {err && <div style={{ color: "#B3261E", fontSize: 12 }}>{err}</div>}
          {!rep && !err && <div style={{ fontSize: 12, color: "#8B8576" }}>Loading...</div>}
          {rep && (<>
            <div style={{ display: "flex", gap: 8 }}>
              {[["Delivered orders", rep.orders], ["Sellers' sales", m(sold)], ["Delivery earned", m(rep.delivery_earned)]].map(([l, v]) => (
                <div key={l} style={{ flex: 1, background: "#F7F4EA", borderRadius: 9, padding: "8px 9px" }}>
                  <div style={{ fontSize: 10.5, color: "#8B8576", fontWeight: 600 }}>{l}</div>
                  <div style={{ fontSize: 15, fontWeight: 800 }}>{v}</div>
                </div>
              ))}
            </div>
            <div style={{ fontWeight: 700, fontSize: 12 }}>By seller</div>
            {(rep.sellers || []).filter((x) => Number(x.orders) > 0).length === 0 && <div style={{ fontSize: 12, color: "#8B8576" }}>No delivered orders in this period.</div>}
            {(rep.sellers || []).filter((x) => Number(x.orders) > 0).map((x) => (
              <div key={x.seller_id} style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, borderTop: "1px dashed #E3DECF", paddingTop: 5 }}>
                <span>{x.shop_name} <span style={{ color: "#8B8576" }}>· {x.orders} orders</span></span><b>{m(x.sales)}</b>
              </div>
            ))}
            {(rep.top_products || []).length > 0 && <div style={{ fontWeight: 700, fontSize: 12, marginTop: 4 }}>Top products</div>}
            {(rep.top_products || []).map((x, i) => (
              <div key={i} style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, borderTop: "1px dashed #E3DECF", paddingTop: 5 }}>
                <span>{x.name} <span style={{ color: "#8B8576" }}>× {Number(x.qty)}</span></span><b>{m(x.sales)}</b>
              </div>
            ))}
          </>)}
        </div>
      )}
    </div>
  );
}

function GroupLinkEditor({ store }) {
  const [val, setVal] = useState(store.sellers_group_link || "");
  const [saved, setSaved] = useState(store.sellers_group_link || "");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const err = groupLinkError(val);
  const dirty = cleanGroupLink(val) !== saved;
  const save = async () => {
    if (err) return;
    setBusy(true); setMsg("");
    try {
      const clean = cleanGroupLink(val);
      await saveSellersGroupLink(store.id, clean);
      setSaved(clean); setVal(clean);
      setMsg(clean ? "✓ Saved. Sellers can now see the Join button." : "✓ Link removed.");
    } catch (e) { setMsg(friendlyError(e, "en")); }
    setBusy(false);
  };
  return (
    <div style={{ background: "white", border: "1px solid #E3DECF", borderRadius: 12, padding: 12, display: "flex", flexDirection: "column", gap: 7 }}>
      <div style={{ fontWeight: 700, fontSize: 13 }}>💬 Sellers WhatsApp group</div>
      <div style={{ fontSize: 11.5, color: "#8B8576", lineHeight: 1.45 }}>Paste your group's invite link. Every seller will see a "Join" button in their app. In WhatsApp: open the group → Group info → Invite via link → Copy link.</div>
      <input value={val} onChange={(e) => { setVal(e.target.value); setMsg(""); }} placeholder="https://chat.whatsapp.com/..." inputMode="url" style={{ width: "100%", boxSizing: "border-box", border: "1px solid " + (err ? "#B3261E" : "#E3DECF"), borderRadius: 8, padding: "9px 10px", fontSize: 12.5 }} />
      {err && <div style={{ fontSize: 11.5, color: "#B3261E" }}>{err}</div>}
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <button disabled={busy || !!err || !dirty} onClick={save} style={{ ...btn("#1B4332", "white"), opacity: busy || err || !dirty ? 0.5 : 1 }}>{busy ? "Saving..." : saved && !cleanGroupLink(val) ? "Remove link" : "Save link"}</button>
        {saved && <a href={saved} target="_blank" rel="noreferrer" style={{ fontSize: 12, fontWeight: 700, color: "#128C7E" }}>Open group ↗</a>}
        {msg && <span style={{ fontSize: 12, fontWeight: 700, color: msg.startsWith("✓") ? "#1B4332" : "#B3261E" }}>{msg}</span>}
      </div>
    </div>
  );
}

function SellerCard({ r, busy, onAct, bal, onPaid }) {
  const [reason, setReason] = useState("");
  const [rejecting, setRejecting] = useState(false);

  return (
    <div style={{ background: "white", border: "1px solid #E3DECF", borderRadius: "12px", padding: "13px", display: "flex", flexDirection: "column", gap: "8px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
        <div>
          <div style={{ fontWeight: 700, fontSize: "14px" }}>{r.shop_name}</div>
          <div style={{ fontSize: "12px", color: "#5C5747" }}>{r.owner_name}{r.category ? ` · ${r.category}` : ""}</div>
        </div>
        <span style={{ fontSize: "10.5px", fontWeight: 700, color: COLORS[r.status], background: "#F7F5F0", borderRadius: 999, padding: "3px 9px", alignSelf: "flex-start" }}>{sellerStatusText(r.status)}</span>
      </div>
      {r.address && <div style={{ fontSize: "12px", color: "#8B8576" }}>{r.address}</div>}
      <div style={{ display: "flex", gap: "8px" }}>
        <a href={`tel:${r.phone}`} style={link()}><Phone size={12} /> {r.phone}</a>
        <a href={`https://wa.me/91${r.phone}`} target="_blank" rel="noreferrer" style={link("#25D366")}><MessageCircle size={12} /> WhatsApp</a>
        {r.upi_id && <button onClick={() => { try { navigator.clipboard.writeText(r.upi_id); } catch { /* ignore */ } }} title="Tap to copy" style={{ ...link(), background: "none", cursor: "pointer", border: "none", padding: 0 }}>UPI: {r.upi_id} (copy)</button>}
      </div>
      <SellerPwReset r={r} />
      {r.status === "rejected" && r.reject_reason && <div style={{ fontSize: "12px", color: "#B3261E" }}>Reason: {r.reject_reason}</div>}
      {bal && (r.status === "approved" || r.status === "suspended") && (Number(bal.balance) > 0 || Number(bal.pending_total) > 0) && <div style={{ fontSize: 11, color: "#8B8576" }}>To remove this seller: pay the balance and finish pending orders first.</div>}
      {bal && (r.status === "approved" || r.status === "suspended") && <SellerPay r={r} bal={bal} onPaid={onPaid} />}


      {rejecting ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (optional)" maxLength={200}
            style={{ border: "1px solid #E3DECF", borderRadius: 8, padding: "8px 10px", fontSize: 13 }} />
          <div style={{ display: "flex", gap: 8 }}>
            <button disabled={busy} onClick={() => onAct(r.id, "rejected", { reason })} style={btn("#B3261E", "white")}>Confirm reject</button>
            <button onClick={() => setRejecting(false)} style={btn("#F0EBDC", "#5C5747")}>Cancel</button>
          </div>
        </div>
      ) : (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {r.status === "pending" && <>
            <button disabled={busy} onClick={() => onAct(r.id, "approved")} style={btn("#1B4332", "white")}><Check size={13} /> Approve</button>
            <button disabled={busy} onClick={() => setRejecting(true)} style={btn("#F3E1DF", "#B3261E")}><X size={13} /> Reject</button>
          </>}
          {r.status === "approved" && <>
            <button disabled={busy} onClick={() => onAct(r.id, "suspended")} style={btn("#F0EBDC", "#5C5747")}><Pause size={13} /> Pause</button>
          </>}
          {r.status === "suspended" && <button disabled={busy} onClick={() => onAct(r.id, "approved")} style={btn("#1B4332", "white")}><Play size={13} /> Resume</button>}
          {r.status === "rejected" && <button disabled={busy} onClick={() => onAct(r.id, "approved")} style={btn("#1B4332", "white")}><Check size={13} /> Approve again</button>}
          {(r.status === "approved" || r.status === "suspended") && (() => {
            const owed = bal ? Number(bal.balance) : 0;
            const pend = bal ? Number(bal.pending_total) : 0;
            const blocked = owed > 0 || pend > 0;
            return (
              <button disabled={busy || blocked} title={blocked ? "Pay the seller and finish pending orders first" : ""} onClick={() => {
                if (confirm(`Remove ${r.shop_name}? All their products will be hidden from customers. You can approve them again later.`)) onAct(r.id, "rejected", { reason: "Removed by store" });
              }} style={{ ...btn("#F3E1DF", "#B3261E"), opacity: blocked ? 0.5 : 1 }}><X size={13} /> Remove</button>
            );
          })()}
        </div>
      )}
    </div>
  );
}

// Mobile-wale seller ka password bhool jaye to owner naya temporary password de sakta hai.
function SellerPwReset({ r }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState(null);
  const [err, setErr] = useState("");
  const go = async () => {
    setBusy(true); setErr("");
    try { setRes(await resetSellerMobilePassword(r.id)); }
    catch (e) { setErr(e?.message || "Could not reset the password."); }
    finally { setBusy(false); }
  };
  if (!open) return <button onClick={() => setOpen(true)} style={{ alignSelf: "flex-start", background: "none", border: "none", color: "#8B8576", fontSize: 11.5, textDecoration: "underline", cursor: "pointer", padding: 0 }}><KeyRound size={11} /> Seller forgot password?</button>;
  const text = res ? `Seller login\nMobile: ${res.phone}\nNew password: ${res.password}\nPlease log in and keep it safe.` : "";
  return (
    <div style={{ background: "#F7F5F0", borderRadius: 10, padding: 10, display: "flex", flexDirection: "column", gap: 6 }}>
      {!res ? (
        <>
          <div style={{ fontSize: 12, color: "#5C5747", lineHeight: 1.5 }}>This creates a new password for {r.shop_name}. The old password will stop working.</div>
          {err && <div style={{ color: "#B3261E", fontSize: 12 }}>{err}</div>}
          <div style={{ display: "flex", gap: 8 }}>
            <button disabled={busy} onClick={go} style={btn("#1B4332", "white")}>{busy ? "..." : "Create new password"}</button>
            <button onClick={() => { setOpen(false); setErr(""); }} style={btn("#F0EBDC", "#5C5747")}>Cancel</button>
          </div>
        </>
      ) : (
        <>
          <div style={{ fontSize: 12, color: "#5C5747" }}>Mobile: <b>{res.phone}</b></div>
          <div style={{ fontSize: 15, fontWeight: 800, letterSpacing: 1, color: "#1B4332" }}>{res.password}</div>
          <div style={{ fontSize: 11, color: "#8B8576" }}>Shown only once. Send it to the seller now.</div>
          <div style={{ display: "flex", gap: 8 }}>
            <a href={`https://wa.me/91${res.phone}?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer" style={link("#25D366")}><MessageCircle size={12} /> Send on WhatsApp</a>
            <button onClick={() => navigator.clipboard?.writeText(text)} style={btn("#F0EBDC", "#5C5747")}><Copy size={12} /> Copy</button>
          </div>
        </>
      )}
    </div>
  );
}

const btn = (bg, color) => ({ display: "inline-flex", alignItems: "center", gap: 5, background: bg, color, border: "none", borderRadius: 9, padding: "9px 13px", fontWeight: 700, fontSize: 12.5, cursor: "pointer" });
const link = (c = "#1B4332") => ({ display: "inline-flex", alignItems: "center", gap: 5, color: c, fontSize: 12, fontWeight: 700, textDecoration: "none", border: `1px solid ${c}33`, borderRadius: 8, padding: "5px 9px" });

// Hisaab + "Paid" entry (store seller ko kitna dega)
function SellerPay({ r, bal, onPaid }) {
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [hist, setHist] = useState(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const balance = Number(bal.balance);

  const openPanel = async () => {
    setOpen((o) => !o);
    if (!hist) { try { setHist((await fetchSellerLedger(r.id)).payouts || []); } catch { setHist([]); } }
  };
  const pay = async () => {
    const e = canPayAmount(amount, balance);
    if (e) { setErr(e); return; }
    setBusy(true); setErr("");
    try { const l = await recordSellerPayout(r.id, amount, note); setHist(l.payouts || []); setAmount(""); setNote(""); await onPaid(); }
    catch (ex) { setErr(friendlyError(ex, "en")); } finally { setBusy(false); }
  };
  const del = async (id) => {
    if (!confirm("Remove this payment entry?")) return;
    try { await deleteSellerPayout(id); setHist((await fetchSellerLedger(r.id)).payouts || []); await onPaid(); } catch (ex) { setErr(friendlyError(ex, "en")); }
  };
  return (
    <div style={{ background: "#F7F5F0", borderRadius: 10, padding: "9px 11px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
        <div>
          <div style={{ fontSize: 12, color: "#5C5747" }}>You owe this seller</div>
          <div style={{ fontWeight: 800, fontSize: 17, color: balance > 0 ? "#B26A00" : "#1B4332" }}>{money(balance)}</div>
          <div style={{ fontSize: 10.5, color: "#8B8576" }}>Sold {money(bal.sold_total)} · Paid {money(bal.paid_total)}{Number(bal.pending_total) > 0 ? ` · ${money(bal.pending_total)} not delivered yet` : ""}</div>
        </div>
        <button onClick={openPanel} style={btn(open ? "#F0EBDC" : "#1B4332", open ? "#5C5747" : "white")}>{open ? "Close" : "Pay / History"}</button>
      </div>
      {open && (
        <div style={{ marginTop: 9, display: "flex", flexDirection: "column", gap: 7 }}>
          {balance > 0 && (
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              <input type="number" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Amount paid ₹" style={{ width: 120, border: "1px solid #E3DECF", borderRadius: 8, padding: "8px 9px", fontSize: 13 }} />
              <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (cash / UPI)" maxLength={200} style={{ flex: 1, minWidth: 110, border: "1px solid #E3DECF", borderRadius: 8, padding: "8px 9px", fontSize: 13 }} />
              <button disabled={busy} onClick={pay} style={btn("#1B4332", "white")}>{busy ? "..." : "Mark paid"}</button>
              <button onClick={() => setAmount(String(balance))} style={btn("#F0EBDC", "#5C5747")}>Full</button>
            </div>
          )}
          {err && <div style={{ color: "#B3261E", fontSize: 11.5 }}>{err}</div>}
          {hist === null ? null : hist.length === 0 ? <div style={{ fontSize: 11.5, color: "#8B8576" }}>No payments yet.</div> : hist.map((p) => (
            <div key={p.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 12 }}>
              <span><b>{money(p.amount)}</b> · {new Date(p.paid_at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}{p.note ? ` · ${p.note}` : ""}</span>
              <button onClick={() => del(p.id)} style={{ border: "none", background: "none", color: "#B3261E", fontSize: 11, cursor: "pointer", textDecoration: "underline" }}>remove</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

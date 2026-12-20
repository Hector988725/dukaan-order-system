import React, { useState, useEffect, useCallback, useMemo } from "react";
import { Plus, Pencil, Trash2, X, Loader2, Eye, EyeOff } from "lucide-react";
import { fetchSellerProducts, fetchSellerCombos, saveSellerCombo, setSellerComboActive, deleteSellerCombo } from "../lib/api";
import { friendlyError } from "../lib/errors";
import { comboRegularTotal, validateSellerCombo, money } from "../lib/marketplace";

// Approved seller ka "Combos" screen: apne hi products ka bundle, ek bundle price par.
const box = { background: "white", border: "1px solid #E3DECF", borderRadius: 12, padding: 13 };
const inp = { border: "1px solid #E3DECF", borderRadius: 8, padding: "8px 10px", fontSize: 13, width: "100%", boxSizing: "border-box", background: "white" };
const lab = { display: "flex", flexDirection: "column", gap: 3, fontSize: 11, color: "#5C5747", fontWeight: 600 };
const mini = (c = "#1B4332") => ({ display: "inline-flex", alignItems: "center", gap: 4, border: `1px solid ${c}33`, background: "white", color: c, borderRadius: 8, padding: "5px 9px", fontSize: 11.5, fontWeight: 700, cursor: "pointer" });

export default function SellerCombos({ seller }) {
  const [products, setProducts] = useState(null);
  const [combos, setCombos] = useState(null);
  const [editing, setEditing] = useState(null); // null | "new" | combo
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");

  const load = useCallback(async () => {
    try {
      setError("");
      const [p, c] = await Promise.all([fetchSellerProducts(seller.id), fetchSellerCombos(seller.id)]);
      setProducts(p); setCombos(c);
    } catch (e) { setError(friendlyError(e, "en")); }
  }, [seller.id]);
  useEffect(() => { load(); }, [load]);

  const act = async (key, fn) => {
    setBusy(key);
    try { await fn(); await load(); } catch (e) { setError(friendlyError(e, "en")); } finally { setBusy(""); }
  };

  if (!products || !combos) return <div style={{ textAlign: "center", padding: 30 }}>{error ? <div style={{ color: "#B3261E", fontSize: 13 }}>{error}</div> : <Loader2 className="spin" size={20} />}</div>;

  const usable = products.filter((p) => p.is_available !== false);
  if (editing) return <ComboForm seller={seller} products={usable} combo={editing === "new" ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ fontSize: 12, color: "#5C5747", lineHeight: 1.5 }}>
        A combo bundles 2 or more of <b>your own</b> products at one lower price. Customers see it on the store's Combos strip. You get the full combo price when it is delivered.
      </div>
      {error && <div style={{ color: "#B3261E", fontSize: 12.5 }}>{error}</div>}
      <button onClick={() => setEditing("new")} disabled={usable.length < 2} style={{ ...mini("#0F766E"), justifyContent: "center", padding: "10px", opacity: usable.length < 2 ? 0.5 : 1 }}><Plus size={14} /> New combo</button>
      {usable.length < 2 && <div style={{ fontSize: 11.5, color: "#8B8576" }}>Add at least 2 products first, then you can make a combo.</div>}
      {combos.length === 0 && usable.length >= 2 && <div style={{ ...box, textAlign: "center", color: "#8B8576", fontSize: 12.5 }}>No combos yet.</div>}
      {combos.map((c) => {
        const regular = (c.combo_items || []).reduce((s, ci) => s + Number(ci.variants?.price || 0) * ci.qty, 0);
        return (
          <div key={c.id} style={{ ...box, opacity: c.active ? 1 : 0.65 }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
              <div style={{ fontWeight: 700, fontSize: 14 }}>{c.name} {!c.active && <span style={{ fontSize: 10.5, color: "#B3261E" }}>(Hidden)</span>}</div>
              <div style={{ fontWeight: 800, color: "#1B4332" }}>{money(c.combo_price)}</div>
            </div>
            <div style={{ fontSize: 11.5, color: "#5C5747", margin: "4px 0" }}>
              {(c.combo_items || []).map((ci) => `${ci.qty}× ${ci.variants?.products?.name || "Item"}${ci.variants?.label && ci.variants.label !== "Standard" ? ` (${ci.variants.label})` : ""}`).join(" + ")}
            </div>
            {regular > Number(c.combo_price) && <div style={{ fontSize: 11, color: "#1B4332", fontWeight: 700 }}>Customer saves {money(regular - Number(c.combo_price))}</div>}
            <div style={{ display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap" }}>
              <button style={mini()} onClick={() => setEditing(c)}><Pencil size={12} /> Edit</button>
              <button style={mini("#5C5747")} disabled={busy === c.id} onClick={() => act(c.id, () => setSellerComboActive(seller.id, c.id, !c.active))}>{c.active ? <><EyeOff size={12} /> Hide</> : <><Eye size={12} /> Show</>}</button>
              <button style={mini("#B3261E")} disabled={busy === c.id} onClick={() => { if (confirm(`Delete combo "${c.name}"?`)) act(c.id, () => deleteSellerCombo(seller.id, c.id)); }}><Trash2 size={12} /> Delete</button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function ComboForm({ seller, products, combo, onClose, onSaved }) {
  const variants = useMemo(() => {
    const m = {};
    for (const p of products) for (const v of p.variants || []) m[v.id] = { price: v.price, label: v.label, name: p.name };
    return m;
  }, [products]);
  const options = useMemo(() => products.flatMap((p) => (p.variants || []).map((v) => ({ id: v.id, text: `${p.name}${v.label && v.label !== "Standard" ? ` — ${v.label}` : ""} (₹${v.price})` }))), [products]);

  const [name, setName] = useState(combo?.name || "");
  const [price, setPrice] = useState(combo ? String(combo.combo_price) : "");
  const [rows, setRows] = useState(combo ? (combo.combo_items || []).map((ci) => ({ variant_id: ci.variant_id, qty: String(ci.qty) })) : [{ variant_id: "", qty: "1" }, { variant_id: "", qty: "1" }]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const total = comboRegularTotal(rows, variants);
  const setRow = (i, patch) => setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  const save = async () => {
    const msg = validateSellerCombo({ name, price, rows }, variants);
    if (msg) { setError(msg); return; }
    setSaving(true); setError("");
    try {
      await saveSellerCombo(seller.id, combo?.id, { name: name.trim(), price: Number(price), items: rows.map((r) => ({ variant_id: r.variant_id, qty: Number(r.qty) })) });
      onSaved();
    } catch (e) { setError(friendlyError(e, "en")); } finally { setSaving(false); }
  };

  return (
    <div style={{ ...box, display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ fontWeight: 800, fontSize: 15 }}>{combo ? "Edit combo" : "New combo"}</div>
        <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer" }}><X size={18} /></button>
      </div>
      <label style={lab}>Combo name<input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Monthly ration pack" maxLength={60} style={inp} /></label>
      <div style={{ fontSize: 11, fontWeight: 700, color: "#5C5747" }}>Items in this combo</div>
      {rows.map((r, i) => (
        <div key={i} style={{ display: "flex", gap: 6, alignItems: "center" }}>
          <select value={r.variant_id} onChange={(e) => setRow(i, { variant_id: e.target.value })} style={{ ...inp, flex: 1 }}>
            <option value="">Choose product</option>
            {options.map((o) => <option key={o.id} value={o.id}>{o.text}</option>)}
          </select>
          <input type="number" inputMode="numeric" min={1} max={99} value={r.qty} onChange={(e) => setRow(i, { qty: e.target.value })} style={{ ...inp, width: 56, flex: "none" }} aria-label="Quantity" />
          <button onClick={() => setRows(rows.length > 2 ? rows.filter((_, j) => j !== i) : rows)} style={{ border: "1px solid #E3DECF", background: "white", borderRadius: 8, padding: "8px 9px", cursor: "pointer", color: "#B3261E" }}><Trash2 size={13} /></button>
        </div>
      ))}
      {rows.length < 10 && <button onClick={() => setRows([...rows, { variant_id: "", qty: "1" }])} style={{ ...mini("#5C5747"), alignSelf: "flex-start" }}><Plus size={12} /> Add item</button>}
      <div style={{ fontSize: 12, color: "#5C5747" }}>Total of items: <b>{money(total)}</b></div>
      <label style={lab}>Combo price ₹ (must be less than the total)<input type="number" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="e.g. 250" style={inp} /></label>
      {Number(price) > 0 && total > Number(price) && <div style={{ fontSize: 11.5, color: "#1B4332", fontWeight: 700 }}>Customer saves {money(total - Number(price))}</div>}
      {error && <div style={{ color: "#B3261E", fontSize: 12.5 }}>{error}</div>}
      <button onClick={save} disabled={saving} style={{ background: "#0F766E", color: "white", border: "none", borderRadius: 10, padding: "11px 0", fontWeight: 700, fontSize: 13.5, cursor: "pointer" }}>{saving ? "Saving…" : "Save combo"}</button>
    </div>
  );
}

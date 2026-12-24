import React, { useState, useEffect, useCallback, useRef } from "react";
import { Plus, Pencil, Trash2, X, Loader2, ImagePlus, Eye, EyeOff } from "lucide-react";
import { fetchSellerProducts, saveSellerProduct, deleteSellerProduct, setSellerProductAvailable, uploadSellerImage, fetchSubCategorySuggestions } from "../lib/api";
import { friendlyError } from "../lib/errors";
import { DEPARTMENTS, subCategoriesFor, emptyVariant, validateSellerProduct, variantsPayload, variantToForm, savingsText, productStatus } from "../lib/marketplace";

// Approved seller ka "My Products" screen
const STATUS_COLOR = { live: "#1B4332", pending: "#B26A00", rejected: "#B3261E", hidden: "#5C5747" };
const box = { background: "white", border: "1px solid #E3DECF", borderRadius: 12, padding: 13 };
const inp = { border: "1px solid #E3DECF", borderRadius: 8, padding: "8px 10px", fontSize: 13, width: "100%", boxSizing: "border-box", background: "white" };

export default function SellerProducts({ seller }) {
  const [items, setItems] = useState(null);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(null);   // null | "new" | product
  const [busy, setBusy] = useState("");

  const load = useCallback(async () => {
    try { setItems(await fetchSellerProducts(seller.id)); setError(""); }
    catch (e) { setError(friendlyError(e, "en")); }
  }, [seller.id]);
  useEffect(() => { load(); }, [load]);

  const run = async (id, fn) => {
    setBusy(id); setError("");
    try { await fn(); await load(); } catch (e) { setError(friendlyError(e, "en")); } finally { setBusy(""); }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <button onClick={() => setEditing("new")} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6, background: "#1B4332", color: "white", border: "none", borderRadius: 10, padding: "12px 0", fontWeight: 700, fontSize: 13.5, cursor: "pointer" }}>
        <Plus size={16} /> Add product
      </button>
      <div style={{ fontSize: 11.5, color: "#8B8576", lineHeight: 1.5 }}>Your products go live right away. Price, stock and offer changes apply immediately. {seller.stores?.name || "The store"} may hide a product if needed.</div>
      {error && <div style={{ color: "#B3261E", fontSize: 12 }}>{error}</div>}
      {items === null && !error && <div style={{ textAlign: "center", padding: 20 }}><Loader2 size={18} className="spin" /></div>}
      {items && items.length === 0 && <div style={{ textAlign: "center", color: "#8B8576", fontSize: 12.5, padding: "26px 10px" }}>No products yet. Tap “Add product”.</div>}
      {(items || []).map((p) => {
        const st = productStatus(p);
        const stock = (p.variants || []).reduce((a, v) => a + (v.stock || 0), 0);
        const v0 = (p.variants || [])[0];
        return (
          <div key={p.id} style={{ ...box, display: "flex", gap: 10, opacity: busy === p.id ? 0.6 : 1 }}>
            <div style={{ width: 54, height: 54, borderRadius: 9, background: "#F7F5F0", flexShrink: 0, overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 24 }}>
              {p.image_url ? <img src={p.image_url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : (p.emoji || "📦")}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 6 }}>
                <div style={{ fontWeight: 700, fontSize: 13.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.name}</div>
                <span style={{ fontSize: 10.5, fontWeight: 700, color: STATUS_COLOR[st.key], whiteSpace: "nowrap" }}>{st.text}</span>
              </div>
              <div style={{ fontSize: 11, color: "#8B8576" }}>{p.category}{p.sub_category ? ` › ${p.sub_category}` : ""}</div>
              <div style={{ fontSize: 12, color: "#5C5747" }}>
                {v0 ? <>₹{v0.price}{v0.mrp && v0.mrp > v0.price ? <> <s style={{ color: "#8B8576" }}>₹{v0.mrp}</s> <span style={{ color: "#1B4332", fontWeight: 700 }}>{savingsText(v0.mrp, v0.price)}</span></> : null}</> : "—"}
                {(p.variants || []).length > 1 ? ` · ${p.variants.length} sizes` : ""}
              </div>
              <div style={{ fontSize: 11.5, color: stock > 3 ? "#8B8576" : stock > 0 ? "#B26A00" : "#B3261E", fontWeight: stock > 3 ? 400 : 700 }}>{stock > 0 ? `Stock: ${stock}${stock <= 3 ? " · running low, refill soon" : ""}` : "Out of stock · customers cannot order it"}</div>
              <div style={{ display: "flex", gap: 6, marginTop: 7 }}>
                <button onClick={() => setEditing(p)} style={mini()}><Pencil size={12} /> Edit</button>
                {p.approval_status === "approved" && (
                  <button disabled={busy === p.id} onClick={() => run(p.id, () => setSellerProductAvailable(seller.id, p.id, p.is_available === false))} style={mini()}>
                    {p.is_available === false ? <><Eye size={12} /> Show</> : <><EyeOff size={12} /> Hide</>}
                  </button>
                )}
                <button disabled={busy === p.id} onClick={() => { if (confirm(`Delete “${p.name}”?`)) run(p.id, () => deleteSellerProduct(seller.id, p.id)); }} style={mini("#B3261E")}><Trash2 size={12} /></button>
              </div>
            </div>
          </div>
        );
      })}
      {editing && <ProductForm seller={seller} product={editing === "new" ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />}
    </div>
  );
}

const mini = (c = "#1B4332") => ({ display: "inline-flex", alignItems: "center", gap: 4, border: `1px solid ${c}33`, background: "white", color: c, borderRadius: 8, padding: "5px 9px", fontSize: 11.5, fontWeight: 700, cursor: "pointer" });

function ProductForm({ seller, product, onClose, onSaved }) {
  const [name, setName] = useState(product?.name || "");
  const [category, setCategory] = useState(product?.category || "");
  const [subCategory, setSubCategory] = useState(product?.sub_category || "");
  const [brand, setBrand] = useState(product?.brand || "");
  const [description, setDescription] = useState(product?.description || "");
  const [images, setImages] = useState(product?.image_urls?.length ? product.image_urls : (product?.image_url ? [product.image_url] : []));
  const [variants, setVariants] = useState(product?.variants?.length ? product.variants.map(variantToForm) : [emptyVariant()]);
  const [cats, setCats] = useState([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef(null);

  useEffect(() => {
    const d = DEPARTMENTS.find((x) => x.name === category);
    if (!d) { setCats([]); return; }
    let alive = true;
    fetchSubCategorySuggestions(seller.store_id, category, d.bt).then((l) => alive && setCats(l)).catch(() => {});
    return () => { alive = false; };
  }, [seller.store_id, category]);

  const setV = (i, patch) => setVariants((vs) => vs.map((v, j) => (j === i ? { ...v, ...patch } : v)));

  const onPick = async (e) => {
    const files = Array.from(e.target.files || []).slice(0, 4 - images.length);
    e.target.value = "";
    if (!files.length) return;
    setUploading(true); setError("");
    try {
      const urls = [];
      for (const f of files) urls.push(await uploadSellerImage(f, seller.store_id));
      setImages((im) => [...im, ...urls].slice(0, 4));
    } catch (err) { setError(friendlyError(err, "en")); } finally { setUploading(false); }
  };

  const submit = async () => {
    const v = validateSellerProduct({ name, category, variants });
    if (v) { setError(v); return; }
    setBusy(true); setError("");
    try {
      await saveSellerProduct(seller.id, product?.id, { name, category, subCategory: subCategoriesFor(category).includes(subCategory) ? subCategory : "", imageUrls: images, description, brand, variants: variantsPayload(variants) });
      onSaved();
    } catch (e) { setError(friendlyError(e, "en")); } finally { setBusy(false); }
  };

  const multi = variants.length > 1;
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.45)", zIndex: 60, display: "flex", alignItems: "flex-end", justifyContent: "center" }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: "#F7F5F0", width: "100%", maxWidth: 460, maxHeight: "92vh", overflowY: "auto", borderRadius: "16px 16px 0 0", padding: 16, display: "flex", flexDirection: "column", gap: 10 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ fontWeight: 700, fontSize: 15 }}>{product ? "Edit product" : "Add product"}</div>
          <button onClick={onClose} style={{ border: "none", background: "none", cursor: "pointer" }}><X size={18} /></button>
        </div>

        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Product name * (e.g. Colgate Strong Teeth)" style={inp} maxLength={100} />
        <select value={category} onChange={(e) => { setCategory(e.target.value); setSubCategory(""); }} style={{ ...inp, color: category ? "#1A1A1A" : "#8B8576" }}>
          <option value="">Category * (choose one)</option>
          {category && !DEPARTMENTS.some((d) => d.name === category) && <option value={category}>{category}</option>}
          {DEPARTMENTS.map((d) => <option key={d.key} value={d.name}>{d.emoji} {d.name}</option>)}
        </select>
        <select value={subCategoriesFor(category).includes(subCategory) ? subCategory : ""} onChange={(e) => setSubCategory(e.target.value)} disabled={!category} style={{ ...inp, color: subCategory ? "#1A1A1A" : "#8B8576" }}>
          <option value="">{category ? "Type (optional, choose one)" : "Choose a category first"}</option>
          {subCategoriesFor(category).map((sc) => <option key={sc} value={sc}>{sc}</option>)}
        </select>
        <input value={brand} onChange={(e) => setBrand(e.target.value)} placeholder="Brand (optional)" style={inp} maxLength={60} />

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {images.map((u, i) => (
            <div key={u} style={{ position: "relative", width: 64, height: 64 }}>
              <img src={u} alt="" style={{ width: 64, height: 64, objectFit: "cover", borderRadius: 9 }} />
              <button onClick={() => setImages(images.filter((_, j) => j !== i))} style={{ position: "absolute", top: -6, right: -6, width: 20, height: 20, borderRadius: 10, border: "none", background: "#B3261E", color: "white", cursor: "pointer", fontSize: 12 }}>×</button>
            </div>
          ))}
          {images.length < 4 && (
            <button onClick={() => fileRef.current?.click()} disabled={uploading} style={{ width: 64, height: 64, borderRadius: 9, border: "1.5px dashed #BDB79F", background: "white", color: "#8B8576", cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", fontSize: 10, gap: 2 }}>
              {uploading ? <Loader2 size={16} className="spin" /> : <><ImagePlus size={17} />Photo</>}
            </button>
          )}
          <input ref={fileRef} type="file" accept="image/*" multiple onChange={onPick} style={{ display: "none" }} />
        </div>
        <textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Description (optional)" rows={2} style={{ ...inp, resize: "vertical" }} maxLength={500} />

        <div style={{ fontWeight: 700, fontSize: 13, marginTop: 4 }}>Prices & stock</div>
        {variants.map((v, i) => (
          <div key={i} style={{ ...box, display: "flex", flexDirection: "column", gap: 7 }}>
            {(multi || v.label) && (
              <div style={{ display: "flex", gap: 6 }}>
                <input value={v.label} onChange={(e) => setV(i, { label: e.target.value })} placeholder="Size (e.g. 100 g)" style={inp} maxLength={40} />
                {multi && <button onClick={() => setVariants(variants.filter((_, j) => j !== i))} style={{ border: "none", background: "none", color: "#B3261E", cursor: "pointer" }}><Trash2 size={15} /></button>}
              </div>
            )}
            <label style={lab}>Weight of one piece in grams (optional — used for delivery charge)<input type="number" inputMode="numeric" value={v.weight_grams} onChange={(e) => setV(i, { weight_grams: e.target.value })} placeholder="e.g. 500" style={inp} /></label>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 6 }}>
              <label style={lab}>MRP ₹<input type="number" inputMode="decimal" value={v.mrp} onChange={(e) => setV(i, { mrp: e.target.value })} style={inp} /></label>
              <label style={lab}>Your price ₹ *<input type="number" inputMode="decimal" value={v.price} onChange={(e) => setV(i, { price: e.target.value })} style={inp} /></label>
              <label style={lab}>Stock *<input type="number" inputMode="numeric" value={v.stock} onChange={(e) => setV(i, { stock: e.target.value })} style={inp} /></label>
            </div>
            {savingsText(v.mrp, v.price) && <div style={{ fontSize: 11.5, color: "#1B4332", fontWeight: 700 }}>{savingsText(v.mrp, v.price)}</div>}
            <label style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 12.5, fontWeight: 600 }}>
              <input type="checkbox" checked={v.offer_enabled} onChange={(e) => setV(i, { offer_enabled: e.target.checked })} /> Special offer price (limited time)
            </label>
            {v.offer_enabled && (
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <label style={lab}>Offer price ₹<input type="number" inputMode="decimal" value={v.offer_price} onChange={(e) => setV(i, { offer_price: e.target.value })} style={inp} /></label>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                  <label style={lab}>Starts (optional)<input type="datetime-local" value={v.offer_starts_at} onChange={(e) => setV(i, { offer_starts_at: e.target.value })} style={inp} /></label>
                  <label style={lab}>Ends<input type="datetime-local" value={v.offer_ends_at} onChange={(e) => setV(i, { offer_ends_at: e.target.value })} style={inp} /></label>
                </div>
              </div>
            )}
          </div>
        ))}
        {variants.length < 20 && <button onClick={() => setVariants([...variants, emptyVariant()])} style={{ ...mini(), justifyContent: "center", padding: "8px 0" }}><Plus size={13} /> Add another size</button>}

        {error && <div style={{ color: "#B3261E", fontSize: 12 }}>{error}</div>}
        <button onClick={submit} disabled={busy || uploading} style={{ background: busy ? "#D8D2BF" : "#1B4332", color: "white", border: "none", borderRadius: 10, padding: "12px 0", fontWeight: 700, fontSize: 13.5, cursor: busy ? "not-allowed" : "pointer" }}>
          {busy ? "Saving..." : product ? "Save changes" : "Add product"}
        </button>
      </div>
    </div>
  );
}
const lab = { display: "flex", flexDirection: "column", gap: 3, fontSize: 11, color: "#5C5747", fontWeight: 600 };

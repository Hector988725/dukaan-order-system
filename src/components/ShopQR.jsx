import React, { useState } from "react";
import { shopLink, qrImageUrl } from "../lib/shareLinks";
import { printHtml } from "../lib/print";

// ============================================================
// Dukaan ka QR — dukaandar khud banata hai: dekhe, download kare, print kare.
// Customer scan kare to seedha dukaan khulti hai (har tarah ki dukaan ke liye).
// ============================================================
const esc = (s) => String(s || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

export default function ShopQR({ store }) {
  const url = shopLink(window.location.origin, store.slug);
  const [busy, setBusy] = useState(false);
  const img = qrImageUrl(url, 600);

  const download = async () => {
    setBusy(true);
    try {
      const res = await fetch(img);
      const blob = await res.blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `${store.slug}-qr.png`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    } catch {
      window.open(img, "_blank"); // download fail ho to image khul jaye, wahan se long-press/save
    } finally { setBusy(false); }
  };

  const print = () => {
    const ok = printHtml(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(store.name)} QR</title>
<style>body{font-family:sans-serif;text-align:center;margin:0;padding:40px}
.card{border:4px solid #1B4332;border-radius:24px;max-width:520px;margin:0 auto;padding:32px}
h1{margin:0 0 6px;font-size:34px;color:#1B4332}p{margin:6px 0;font-size:20px}img{width:380px;height:380px;margin:18px 0}
.u{font-size:15px;color:#555;word-break:break-all}</style></head><body><div class="card">
<h1>${esc(store.name)}</h1><p><b>Scan karein aur ghar baithe order karein</b></p>
<img src="${img}" alt="QR"/><p class="u">${esc(url)}</p></div></body></html>`);
    if (!ok) alert("Print window nahi khul payi. Pehle 'QR download' karke wahan se print karein.");
  };

  const btn = { flex: "1 1 140px", minHeight: 44, borderRadius: 10, fontWeight: 800, fontSize: 13.5, cursor: "pointer", fontFamily: "inherit" };
  return (
    <div style={{ background: "#FFFFFF", border: "1px solid #E3DECF", borderRadius: 14, padding: 14, textAlign: "center" }}>
      <div style={{ fontWeight: 800, fontSize: 14, color: "#1B4332", marginBottom: 4, textAlign: "left" }}>📱 Apni dukaan ka QR</div>
      <div style={{ fontSize: 12.5, color: "#5C5747", lineHeight: 1.55, marginBottom: 10, textAlign: "left" }}>
        Isse print karke counter/dukaan ke bahar lagayein ya customer ko bhejein. Customer scan karega to seedha aapki dukaan khulegi.
      </div>
      <img src={img} alt="Dukaan QR" width={220} height={220} style={{ background: "#fff", border: "1px solid #E3DECF", borderRadius: 10 }} />
      <div style={{ fontSize: 12, color: "#8B8576", wordBreak: "break-all", margin: "8px 0 12px" }}>{url}</div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button type="button" onClick={download} disabled={busy} style={{ ...btn, background: "#1B4332", color: "#fff", border: "none" }}>{busy ? "Ruko…" : "⬇️ QR download"}</button>
        <button type="button" onClick={print} style={{ ...btn, background: "#fff", color: "#1B4332", border: "1.5px solid #1B4332" }}>🖨️ Print poster</button>
      </div>
    </div>
  );
}

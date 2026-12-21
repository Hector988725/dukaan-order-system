import React, { useState } from "react";
import { Copy, Check, Share2, Download, Printer } from "lucide-react";
import { shopLink } from "../lib/shareLinks";
import { sellerSignupLink, sellerInviteText } from "../lib/marketplace";
import { qrUrl, posterHtml, customerShareText, shareLinkWithQr } from "../lib/linkShare";
import { printHtml } from "../lib/print";

// Saubhagya jaise marketplace store ke owner ke liye: Customer link + Seller link, dono ka QR,
// Share (QR image ke saath), Copy, Download, Print poster.
function ShareCard({ storeName, slug, heading, blurb, url, shareText, posterHeading, posterLine, color }) {
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState("");
  const img = qrUrl(url, 600);

  const copy = async () => {
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* ignore */ }
  };
  const share = async () => {
    setBusy("share"); setNote("");
    const r = await shareLinkWithQr({ title: heading, text: `${shareText}`, url, filename: `${slug}-${posterHeading.toLowerCase().replace(/\W+/g, "-")}-qr.png` });
    if (r === "whatsapp") setNote("Opened WhatsApp with the link. Use Download QR to send the picture too.");
    setBusy("");
  };
  const download = async () => {
    setBusy("dl");
    try {
      const blob = await (await fetch(img)).blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `${slug}-${posterHeading.toLowerCase().replace(/\W+/g, "-")}-qr.png`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    } catch { window.open(img, "_blank"); }
    setBusy("");
  };
  const print = () => {
    const ok = printHtml(posterHtml({ storeName, heading: posterHeading, line: posterLine, url, img, color }));
    if (!ok) alert("Could not open the print window. Download the QR and print it from there.");
  };

  const b = { flex: "1 1 120px", minHeight: 42, borderRadius: 10, fontWeight: 800, fontSize: 13, cursor: "pointer", fontFamily: "inherit", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6 };
  return (
    <div style={{ background: "white", border: "1px solid #E3DECF", borderRadius: 14, padding: 14 }}>
      <div style={{ fontWeight: 800, fontSize: 14.5, color }}>{heading}</div>
      <div style={{ fontSize: 12, color: "#5C5747", lineHeight: 1.5, margin: "3px 0 10px" }}>{blurb}</div>
      <div style={{ textAlign: "center" }}>
        <img src={img} alt={`${heading} QR`} width={200} height={200} style={{ background: "#fff", border: "1px solid #E3DECF", borderRadius: 10 }} />
      </div>
      <div style={{ fontSize: 12, background: "#F7F5F0", border: "1px solid #E3DECF", borderRadius: 8, padding: "8px 10px", wordBreak: "break-all", margin: "10px 0" }}>{url}</div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button type="button" onClick={share} disabled={busy === "share"} style={{ ...b, background: "#25D366", color: "white", border: "none" }}><Share2 size={14} /> Share</button>
        <button type="button" onClick={copy} style={{ ...b, background: color, color: "white", border: "none" }}>{copied ? <Check size={14} /> : <Copy size={14} />} {copied ? "Copied" : "Copy link"}</button>
        <button type="button" onClick={download} disabled={busy === "dl"} style={{ ...b, background: "white", color, border: `1.5px solid ${color}` }}><Download size={14} /> Download QR</button>
        <button type="button" onClick={print} style={{ ...b, background: "white", color, border: `1.5px solid ${color}` }}><Printer size={14} /> Print poster</button>
      </div>
      {note && <div style={{ fontSize: 11.5, color: "#8B8576", marginTop: 8 }}>{note}</div>}
    </div>
  );
}

export default function MarketplaceShare({ store, only = null, sellerName = null }) {
  const origin = window.location.origin;
  const customerUrl = shopLink(origin, store.slug);
  const sellerUrl = sellerSignupLink(origin, store.slug);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {only !== "seller" && <ShareCard
        storeName={store.name} slug={store.slug} color="#1B4332"
        heading="🛒 Customer link & QR"
        blurb={sellerName ? `Share this with your customers or put the QR on your counter. They order from ${store.name} and can pick your shop there.` : "Send this to customers or put the QR on your counter. They open the shop, and can install it as your app."}
        url={customerUrl} shareText={sellerName ? `${sellerName} is now on ${store.name} - order from home.\nOpen here: ${customerUrl}` : customerShareText(store.name, customerUrl)}
        posterHeading="Scan to order" posterLine="Order from home. Fast delivery."
      />}
      {only !== "customer" && <ShareCard
        storeName={store.name} slug={store.slug} color="#0F766E"
        heading="🏪 Seller link & QR"
        blurb="Send this to shopkeepers so they can register as sellers. You approve each seller in the Sellers tab."
        url={sellerUrl} shareText={sellerInviteText(store.name, sellerUrl)}
        posterHeading="Sell with us" posterLine="Shopkeepers: scan to register and sell your products."
      />}
    </div>
  );
}

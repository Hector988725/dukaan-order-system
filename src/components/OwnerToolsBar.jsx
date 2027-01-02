import React, { useState } from "react";
import { brand } from "../lib/brand";
import ShareAppButton from "./ShareAppButton";
import RateCalculator from "./RateCalculator";
import ShopQR from "./ShopQR";
import OwnerHelper from "./OwnerHelper";
import MarketplaceShare from "./MarketplaceShare";
import InstallAppButton from "./InstallAppButton";
import { isStandalone } from "../lib/installApp";

const onOwnerPath = () => /^\/?[^/]+\/owner\/?$/.test(window.location.pathname);

// ============================================================
// Orders page ke upar EK patti: 3 chhote buttons. Dabane par hi neeche ka card khulta hai,
// warna sirf ek patti dikhti hai, taaki orders turant dikhein.
//  0. Calculator (10 gram ka rate, jod, chhoot, GST)
//  1. Dukaan ka link (apne customers ko bhejne ke liye)
//  2. Ye app dusre dukaandar ko bhejein
//  3. Staff ko app dein
// ============================================================
export default function OwnerToolsBar({ store, products, onGoStaff }) {
  const [munshi, setMunshi] = useState(false);
  // /<dukaan>/owner par aate hi "Mera app" panel apne aap khula rahe (install button seedha dikhe)
  const [open, setOpen] = useState(() => (onOwnerPath() && !isStandalone() ? "myapp" : null)); // null | "store" | "app" | "staff" | "myapp"
  const [grid, setGrid] = useState(false);
  const [mshare, setMshare] = useState(null); // marketplace store: null | "customer" | "seller"

  const TOOLS = [
    ["calc", "🧮", "Calculator"],
    ["store", "🔗", "Shop Link"],
    ["qr", "📱", "Shop QR"],
    ["myapp", "📲", "My App"],
    ["app", "📣", "Share App"],
    ["staff", "👥", "Staff App"],
  ];
  const cur = TOOLS.find((t) => t[0] === open);
  const green = brand.primary;

  return (
    <div style={{ maxWidth: 900, margin: "0 auto", padding: "10px 18px 0" }}>
      {/* Marketplace store (jaise Saubhagya): pehle page par hi customer / seller link + QR ke seedhe buttons */}
      {store.marketplace_enabled && (
        <div style={{ marginBottom: 10 }}>
          <div style={{ display: "flex", gap: 8 }}>
            {[["customer", "🛒 Customer link & QR", brand.primary], ["seller", "🏪 Seller link & QR", "#0F766E"]].map(([k, label, c]) => (
              <button key={k} type="button" aria-expanded={mshare === k} onClick={() => setMshare(mshare === k ? null : k)}
                style={{ flex: 1, minHeight: 46, cursor: "pointer", fontFamily: "inherit", borderRadius: 12, fontSize: 12.5, fontWeight: 800, padding: "8px 6px",
                  border: `1.5px solid ${c}`, background: mshare === k ? c : "#FFFFFF", color: mshare === k ? "#FFFFFF" : c }}>
                {label}
              </button>
            ))}
          </div>
          {mshare && <div style={{ marginTop: 10 }}><MarketplaceShare store={store} only={mshare} /></div>}
        </div>
      )}
      {/* Munshi: roz ki report, udhaar reminder, purane customers — pehle page par seedha button */}
      <button
        type="button" aria-expanded={munshi} onClick={() => setMunshi((m) => !m)}
        style={{
          width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 8,
          cursor: "pointer", fontFamily: "inherit", borderRadius: 12, padding: "11px 14px", fontSize: 13.5, fontWeight: 800,
          border: "none", background: munshi ? "#7A4B00" : "#F5B301", color: munshi ? "#FFFFFF" : "#3B2A00",
        }}
      >
        <span>🧾 Munshi Ji</span>
        <span style={{ fontSize: 11.5, fontWeight: 700 }}>{munshi ? "✕ Close" : "Report · Udhaar · Customers ▼"}</span>
      </button>
      {munshi && <div style={{ marginBottom: 10 }}><OwnerHelper store={store} products={products || []} /></div>}
      {/* Ek hi patti — orders turant dikhein; dabane par tools ka grid khulta hai */}
      <button
        type="button" aria-expanded={!!open || grid}
        onClick={() => { if (open) { setOpen(null); } else { setGrid((g) => !g); } }}
        style={{
          width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8,
          cursor: "pointer", fontFamily: "inherit", borderRadius: 12, padding: "10px 14px", fontSize: 13.5, fontWeight: 800,
          border: `1.5px solid ${green}`, background: open ? green : "#FFFFFF", color: open ? "#FFFFFF" : green,
        }}
      >
        <span>{cur ? `${cur[1]} ${cur[2]}` : "🧰 Tools"}</span>
        <span style={{ fontSize: 11.5, fontWeight: 700, opacity: 0.85 }}>
          {open ? "✕ Close" : (grid ? "▲" : "QR · Link · App ▼")}
        </span>
      </button>

      {grid && !open && (
        <div style={{ marginTop: 8, display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(96px, 1fr))", gap: 8 }}>
          {TOOLS.map(([key, icon, label]) => (
            <button
              key={key} type="button" onClick={() => { setOpen(key); setGrid(false); }}
              style={{
                display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 5,
                minHeight: 74, cursor: "pointer", fontFamily: "inherit", borderRadius: 12, padding: "10px 6px",
                border: "1px solid #E3DECF", background: "#FFFFFF", color: green, fontSize: 12, fontWeight: 800,
              }}
            >
              <span style={{ fontSize: 24, lineHeight: 1 }}>{icon}</span>
              {label}
            </button>
          ))}
        </div>
      )}
      {open === "calc" && <div style={{ marginTop: 10 }}><RateCalculator /></div>}
      {open === "store" && <div style={{ marginTop: 10 }}><ShareAppButton audience="store" store={store} bare /></div>}
      {open === "myapp" && (
        <div style={{ marginTop: 10, background: "#FFFFFF", border: "1px solid #E3DECF", borderRadius: 14, padding: 14 }}>
          <div style={{ fontWeight: 800, fontSize: 14, color: brand.primary, marginBottom: 4 }}>📲 Your shop's own app</div>
          <div style={{ fontSize: 12.5, color: "#5C5747", lineHeight: 1.55, marginBottom: 10 }}>
            Install <b>{store.name}</b> on your phone with your own name and logo. Manage orders from it.
          </div>
          {onOwnerPath() && isStandalone()
            ? <div style={{ background: "#E7F5EA", border: "1px solid #BFE0C8", color: "#1B5E3A", borderRadius: 10, padding: "11px 14px", fontWeight: 700, fontSize: 13 }}>✅ You are already in your {store.name} app.</div>
            : onOwnerPath()
            ? <InstallAppButton role="shop-owner" appName={store.name} label="📲 Install app" helpTitle={`${store.name} app`} color={brand.primary} />
            : (
              <a href={`/${store.slug}/owner`} style={{ display: "block", textAlign: "center", background: brand.primary, color: "#fff", textDecoration: "none", borderRadius: 10, padding: "12px 14px", fontWeight: 800, fontSize: 13.5 }}>
                👉 Open app page
              </a>
            )}
          <div style={{ fontSize: 11, color: "#8B8576", fontFamily: "monospace", marginTop: 8, wordBreak: "break-all" }}>
            Address: {window.location.pathname} · Mode: {isStandalone() ? "app" : "browser"}
          </div>
          <div style={{ fontSize: 11.5, color: "#8B8576", lineHeight: 1.5, marginTop: 8 }}>
            If the old "Dukaan Order System" app is installed, remove it first.
          </div>
        </div>
      )}
      {open === "qr" && <div style={{ marginTop: 10 }}><ShopQR store={store} /></div>}
      {open === "app" && <div style={{ marginTop: 10 }}><ShareAppButton audience="owner" bare /></div>}
      {open === "staff" && (
        <div style={{ marginTop: 10, background: "#F1F6F3", border: "1px solid #CFE0D5", borderRadius: 12, padding: "12px 14px" }}>
          <div style={{ fontWeight: 800, fontSize: 13, color: brand.primary, marginBottom: 4 }}>👥 Apne staff ko app dein</div>
          <div style={{ fontSize: 12, color: "#3F4A44", lineHeight: 1.55, marginBottom: 10 }}>
            Aapke <b>staff</b> ka bhi apna alag app hai — unki ID banayein, unhe link bhejein, wo khud app install karke apne mobile + password se login karenge.
          </div>
          <button onClick={onGoStaff} style={{ width: "100%", border: "1.5px solid #1F4E8C", background: "white", color: "#1F4E8C", borderRadius: 10, padding: "11px 14px", fontSize: 13, fontWeight: 800, cursor: "pointer", fontFamily: "inherit" }}>
            👥 Staff ki ID banayein
          </button>
        </div>
      )}

    </div>
  );
}

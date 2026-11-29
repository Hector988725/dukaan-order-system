import React, { useState } from "react";
import { RefreshCw } from "lucide-react";

// ============================================================
// Sync button — screen ka data dobara laata hai (app band-chalu kiye bina).
//   onSync: async function jo naya data fetch kare
//   variant: "light" (hare header par), "outline" (safed card par)
// ============================================================
export default function SyncButton({ onSync, variant = "outline", label = "Sync", color = "#1B4332", style }) {
  const [busy, setBusy] = useState(false);
  const run = async (e) => {
    e && e.stopPropagation && e.stopPropagation();
    if (busy) return;
    setBusy(true);
    const t0 = Date.now();
    try { await onSync(); } catch { /* screen apna error khud dikhati hai */ }
    // spinner kam se kam thodi der dikhe, taaki dikhe ki kuch hua
    setTimeout(() => setBusy(false), Math.max(0, 700 - (Date.now() - t0)));
  };
  const light = variant === "light";
  return (
    <button
      type="button" onClick={run} disabled={busy} aria-label="Sync"
      style={{
        display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 5, cursor: busy ? "default" : "pointer",
        fontFamily: "inherit", fontWeight: 700, fontSize: 12, borderRadius: 8, padding: label ? "7px 10px" : "7px 9px", minHeight: 34,
        background: light ? "rgba(255,255,255,0.12)" : "white", color: light ? "white" : color,
        border: light ? "none" : "1px solid #E3DECF", opacity: busy ? 0.75 : 1, ...style,
      }}
    >
      <RefreshCw size={14} style={busy ? { animation: "syncspin .8s linear infinite" } : undefined} />
      {label}
      <style>{`@keyframes syncspin { to { transform: rotate(360deg); } }`}</style>
    </button>
  );
}

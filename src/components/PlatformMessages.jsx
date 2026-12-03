import React, { useEffect, useState } from "react";
import { Megaphone, X } from "lucide-react";
import { fetchPlatformMessages } from "../lib/api";

// Dukaandar ke dashboard par: "Dukaan Order System" ki taraf se aaye messages.
const seenKey = "platform_msgs_seen";
const loadSeen = () => { try { return new Set(JSON.parse(localStorage.getItem(seenKey) || "[]")); } catch { return new Set(); } };

export default function PlatformMessages() {
  const [list, setList] = useState([]);
  const [seen, setSeen] = useState(loadSeen);
  const [open, setOpen] = useState(false);
  useEffect(() => { fetchPlatformMessages().then(setList).catch(() => {}); }, []);
  if (!list.length) return null;
  const fresh = list.filter((m) => !seen.has(m.id)).length;
  const show = () => {
    setOpen(true);
    const all = new Set([...seen, ...list.map((m) => m.id)]); setSeen(all);
    try { localStorage.setItem(seenKey, JSON.stringify([...all].slice(-200))); } catch { /* ignore */ }
  };
  return (
    <>
      <button onClick={show} style={{ display: "flex", alignItems: "center", gap: 8, width: "100%", border: "1px solid #E3DECF", borderRadius: 10, background: "#EEF4FF", color: "#1B3A6B", padding: "9px 12px", margin: "0 0 10px", cursor: "pointer", fontFamily: "inherit", fontSize: 12.5, fontWeight: 700, textAlign: "left" }}>
        <Megaphone size={15} /> <span style={{ flex: 1 }}>Messages from Dukaan Order System</span>
        {fresh > 0 && <span style={{ background: "#B3261E", color: "white", borderRadius: 999, fontSize: 11, padding: "2px 8px" }}>{fresh} new</span>}
      </button>
      {open && (
        <div onClick={() => setOpen(false)} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.45)", zIndex: 1000, display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
          <div onClick={(e) => e.stopPropagation()} style={{ background: "white", width: "100%", maxWidth: 520, maxHeight: "82vh", overflow: "auto", borderRadius: "16px 16px 0 0", padding: 16 }}>
            <div style={{ display: "flex", alignItems: "center", marginBottom: 12 }}>
              <div style={{ fontWeight: 800, fontSize: 16, flex: 1 }}>Dukaan Order System</div>
              <button onClick={() => setOpen(false)} aria-label="Close" style={{ border: "none", background: "none", cursor: "pointer" }}><X size={20} /></button>
            </div>
            {list.map((m) => (
              <div key={m.id} style={{ border: "1px solid #E3DECF", borderRadius: 12, padding: 12, marginBottom: 10 }}>
                <div style={{ fontWeight: 700, fontSize: 14 }}>{m.title}</div>
                <div style={{ fontSize: 13, whiteSpace: "pre-wrap", wordBreak: "break-word", margin: "4px 0" }}>{m.body}</div>
                <div style={{ fontSize: 11, color: "#8B8576" }}>{new Date(m.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  );
}

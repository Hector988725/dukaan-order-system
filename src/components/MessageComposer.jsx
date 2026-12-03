import React, { useEffect, useState } from "react";
import { Trash2, Send, Loader2 } from "lucide-react";

// Chhota reusable "msg likho + purane msgs dekho/delete karo" box.
// Dukaandar (customers ke liye) aur Super Admin (dukaandaron ke liye) dono yahi use karte hain.
const BORDER = "#E3DECF", MUTED = "#8B8576", GREEN = "#1B4332";
const field = { width: "100%", boxSizing: "border-box", border: `1px solid ${BORDER}`, borderRadius: 9, padding: 10, fontSize: 13, fontFamily: "inherit" };

export default function MessageComposer({ heading, hint, load, post, remove, defaultBody = "" }) {
  const [list, setList] = useState(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState(defaultBody);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const refresh = async () => { try { setList(await load()); setErr(""); } catch { setErr("Messages load nahi hue. (SQL chalayi hai? migration_messages.sql)"); setList([]); } };
  useEffect(() => { refresh(); /* eslint-disable-next-line */ }, []);

  const submit = async () => {
    if (!title.trim() || !body.trim()) return;
    setBusy(true); setErr("");
    try { await post(title, body); setTitle(""); setBody(""); await refresh(); }
    catch { setErr("Message nahi gaya. Dobara try karein."); }
    setBusy(false);
  };
  const del = async (m) => {
    if (!window.confirm("Ye message delete karein?")) return;
    try { await remove(m.id); setList((l) => (l || []).filter((x) => x.id !== m.id)); } catch { setErr("Delete nahi hua."); }
  };

  return (
    <div style={{ background: "white", border: `1px solid ${BORDER}`, borderRadius: 12, padding: 12 }}>
      <div style={{ fontWeight: 800, fontSize: 14, marginBottom: 2 }}>{heading}</div>
      <div style={{ fontSize: 11.5, color: MUTED, marginBottom: 10 }}>{hint}</div>
      <input value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} placeholder="Title (jaise: Diwali offer)" style={{ ...field, marginBottom: 8 }} />
      <textarea value={body} maxLength={1500} onChange={(e) => setBody(e.target.value)} rows={4} placeholder="Message likhein..." style={{ ...field, resize: "vertical" }} />
      <button disabled={busy || !title.trim() || !body.trim()} onClick={submit}
        style={{ marginTop: 8, display: "flex", alignItems: "center", gap: 6, background: GREEN, color: "white", border: "none", borderRadius: 9, padding: "9px 14px", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", opacity: busy || !title.trim() || !body.trim() ? 0.5 : 1 }}>
        {busy ? <Loader2 size={14} className="spin" /> : <Send size={14} />} Post message
      </button>
      {err && <div style={{ color: "#B3261E", fontSize: 12, marginTop: 8 }}>{err}</div>}
      {list && list.length > 0 && <div style={{ fontSize: 12, fontWeight: 700, margin: "14px 0 6px" }}>Posted messages</div>}
      {(list || []).map((m) => (
        <div key={m.id} style={{ border: `1px solid ${BORDER}`, borderRadius: 10, padding: 10, marginBottom: 8, display: "flex", gap: 8 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 700, fontSize: 13 }}>{m.title}</div>
            <div style={{ fontSize: 12.5, whiteSpace: "pre-wrap", wordBreak: "break-word", margin: "2px 0" }}>{m.body}</div>
            <div style={{ fontSize: 11, color: MUTED }}>{new Date(m.created_at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</div>
          </div>
          <button onClick={() => del(m)} aria-label="Delete" style={{ border: "1px solid #F0C9C5", background: "white", color: "#B3261E", borderRadius: 8, width: 34, height: 34, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><Trash2 size={15} /></button>
        </div>
      ))}
    </div>
  );
}

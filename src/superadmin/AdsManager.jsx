import React, { useEffect, useState } from "react";
import { Loader2, Trash2, Plus } from "lucide-react";
import { supabase } from "../lib/supabase";
import { adHref } from "../lib/adsUtil";

export const AUDIENCES = [
  { id: "saubhagya", label: "Saubhagya customers" },
  { id: "seller", label: "Saubhagya sellers" },
  { id: "owners", label: "DOS shop owners (dashboard)" },
  { id: "shops", label: "All other shops' customers" },
];
const MAX_BYTES = 30 * 1024 * 1024; // R2 ke liye; Supabase fallback me 15 MB
const MAX_VIDEO_SEC = 90;
const box = { background: "white", border: "1px solid #E3DECF", borderRadius: 12, padding: 14 };
const inp = { width: "100%", boxSizing: "border-box", padding: 9, borderRadius: 8, border: "1px solid #E3DECF", fontSize: 13, fontFamily: "inherit", background: "white" };
const lab = { fontSize: 11.5, fontWeight: 700, color: "#5C5747", margin: "10px 0 4px", display: "block" };

function videoSeconds(file) {
  return new Promise((resolve) => {
    const v = document.createElement("video");
    v.preload = "metadata";
    v.onloadedmetadata = () => { URL.revokeObjectURL(v.src); resolve(v.duration); };
    v.onerror = () => resolve(null);
    v.src = URL.createObjectURL(file);
  });
}
// Ad ki file pehle Cloudflare R2 me jati hai (/api/ad-media). R2 abhi jura na ho to Supabase storage me (15 MB tak).
const SUPA_MAX = 15 * 1024 * 1024;
async function uploadMedia(file) {
  const { data } = await supabase.auth.getSession();
  const token = data && data.session ? data.session.access_token : "";
  let res = null;
  try { res = await fetch("/api/ad-media", { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": file.type }, body: file }); } catch { res = null; }
  if (res && res.ok) { const j = await res.json().catch(() => ({})); if (j.url) return j.url; }
  const j = res ? await res.json().catch(() => ({})) : {};
  const notConnected = !res || res.status === 404 || res.status === 405 || /not connected/i.test(j.error || "");
  if (!notConnected) throw new Error(j.error || "Upload nahi hua");
  // fallback: Supabase storage
  if (file.size > SUPA_MAX) throw new Error("File 15 MB se chhoti honi chahiye (video ko compress karo)");
  const ext = (file.name.split(".").pop() || "bin").toLowerCase().replace(/[^a-z0-9]/g, "");
  const path = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await supabase.storage.from("ad-media").upload(path, file, { cacheControl: "3600", upsert: false, contentType: file.type });
  if (error) throw error;
  return supabase.storage.from("ad-media").getPublicUrl(path).data.publicUrl;
}
async function deleteMedia(url) {
  if (!url) return;
  const { data } = await supabase.auth.getSession();
  const token = data && data.session ? data.session.access_token : "";
  if (url.startsWith("/ad-media/")) {
    await fetch("/api/ad-media?key=" + encodeURIComponent(url.slice(10)), { method: "DELETE", headers: { Authorization: `Bearer ${token}` } }).catch(() => {});
    return;
  }
  const i = url.indexOf("/ad-media/");
  if (i >= 0) await supabase.storage.from("ad-media").remove([url.slice(i + 10)]).catch(() => {});
}

const EMPTY = { advertiser: "", title: "", media_type: "image", media_url: "", poster_url: "", link_type: "none", link_value: "", cta_text: "", audiences: ["saubhagya"], starts_on: "", ends_on: "", priority: 0 };

export default function AdsManager() {
  const [ads, setAds] = useState([]);
  const [stats, setStats] = useState({});
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");

  const load = async () => {
    setLoading(true);
    const [a, s] = await Promise.all([
      supabase.from("platform_ads").select("*").order("created_at", { ascending: false }),
      supabase.rpc("admin_ad_stats"),
    ]);
    setAds(a.data || []);
    const m = {}; (s.data || []).forEach((r) => { m[r.ad_id] = r; });
    setStats(m);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const pick = async (e, kind) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    setErr("");
    try {
      if (file.size > MAX_BYTES) throw new Error("File 30 MB se chhoti honi chahiye");
      const isVideo = file.type.startsWith("video/");
      if (kind === "media" && isVideo) {
        const sec = await videoSeconds(file);
        if (sec && sec > MAX_VIDEO_SEC + 0.5) throw new Error(`Video ${MAX_VIDEO_SEC} second se chhota rakho (ye ${Math.round(sec)}s ka hai)`);
      }
      if (kind === "poster" && !file.type.startsWith("image/")) throw new Error("Poster sirf photo ho sakta hai");
      setBusy("Uploading...");
      const url = await uploadMedia(file);
      setForm((f) => (kind === "poster" ? { ...f, poster_url: url } : { ...f, media_url: url, media_type: isVideo ? "video" : "image", poster_url: isVideo ? f.poster_url : "" }));
    } catch (ex) { setErr(ex.message || "Upload nahi hua"); }
    setBusy("");
  };

  const save = async () => {
    setErr("");
    const f = form;
    if (!f.advertiser.trim()) return setErr("Advertiser ka naam likho");
    if (!f.media_url) return setErr("Pehle photo/video upload karo");
    if (!f.audiences.length) return setErr("Kam se kam ek jagah chuno jahan ad dikhana hai");
    if (f.link_type !== "none" && !f.link_value.trim()) return setErr("Link / number daalo");
    if (f.link_type === "link" && !/^https:\/\/\S+$/i.test(f.link_value.trim())) return setErr("Website link https:// se shuru hona chahiye");
    if (f.link_type !== "none" && f.link_type !== "link" && !adHref({ link_type: f.link_type, link_value: f.link_value })) return setErr("10 digit ka number daalo");
    if (f.starts_on && f.ends_on && f.ends_on < f.starts_on) return setErr("Khatam hone ki tareekh shuru se pehle hai");
    setBusy("Saving...");
    const row = {
      advertiser: f.advertiser.trim().slice(0, 80), title: f.title.trim().slice(0, 120) || null,
      media_type: f.media_type, media_url: f.media_url, poster_url: f.media_type === "video" && f.poster_url ? f.poster_url : null,
      link_type: f.link_type, link_value: f.link_type === "none" ? null : f.link_value.trim(),
      cta_text: f.cta_text.trim().slice(0, 30) || null, audiences: f.audiences,
      starts_on: f.starts_on || null, ends_on: f.ends_on || null, priority: Math.max(0, Math.min(10, parseInt(f.priority, 10) || 0)),
    };
    const { error } = await supabase.from("platform_ads").insert(row);
    setBusy("");
    if (error) return setErr(error.message);
    setForm(null); load();
  };
  const toggle = async (a) => { await supabase.from("platform_ads").update({ is_active: !a.is_active }).eq("id", a.id); load(); };
  const remove = async (a) => {
    if (!window.confirm(`"${a.advertiser}" ka ad delete karna hai? Iske views/clicks bhi hat jayenge.`)) return;
    await supabase.from("platform_ads").delete().eq("id", a.id);
    await deleteMedia(a.media_url);
    await deleteMedia(a.poster_url);
    load();
  };

  if (loading) return <div style={{ textAlign: "center", padding: 30 }}><Loader2 className="spin" size={20} /></div>;

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
        <div style={{ fontWeight: 800, fontSize: 15, fontFamily: "'Fraunces', serif" }}>Ads (photo / video)</div>
        {!form && <button onClick={() => setForm({ ...EMPTY })} style={{ display: "flex", alignItems: "center", gap: 5, background: "#1B4332", color: "white", border: "none", borderRadius: 9, padding: "8px 14px", fontSize: 12.5, fontWeight: 700, cursor: "pointer" }}><Plus size={14} /> New ad</button>}
      </div>

      {form && (
        <div style={{ ...box, marginBottom: 14 }}>
          <label style={lab}>Advertiser (jiska ad hai) *</label>
          <input style={inp} value={form.advertiser} onChange={(e) => setForm({ ...form, advertiser: e.target.value })} placeholder="e.g. Verilo" />
          <label style={lab}>Title (optional)</label>
          <input style={inp} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Find trusted people near you" />

          <label style={lab}>Photo ya Video * — sahi size 1280×720 (16:9) · (video max {MAX_VIDEO_SEC} second, file max 15 MB (R2 jud jaye to 30 MB))</label>
          <input type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm" onChange={(e) => pick(e, "media")} />
          {form.media_url && (form.media_type === "video"
            ? <video src={form.media_url} controls muted playsInline style={{ width: "100%", maxWidth: 320, marginTop: 8, borderRadius: 8, background: "#111" }} />
            : <img src={form.media_url} alt="" style={{ width: "100%", maxWidth: 320, marginTop: 8, borderRadius: 8 }} />)}
          {form.media_type === "video" && form.media_url && (
            <>
              <label style={lab}>Video ka poster photo (optional, video load hone se pehle dikhta hai)</label>
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => pick(e, "poster")} />
              {form.poster_url && <img src={form.poster_url} alt="" style={{ width: 120, marginTop: 6, borderRadius: 6 }} />}
            </>
          )}

          <label style={lab}>Tap karne par kya ho?</label>
          <select style={inp} value={form.link_type} onChange={(e) => setForm({ ...form, link_type: e.target.value })}>
            <option value="none">Kuch nahi (sirf dikhana)</option>
            <option value="link">Website kholna</option>
            <option value="whatsapp">WhatsApp</option>
            <option value="call">Call</option>
          </select>
          {form.link_type !== "none" && (
            <>
              <label style={lab}>{form.link_type === "link" ? "Website link (https://...)" : "Mobile number"}</label>
              <input style={inp} value={form.link_value} onChange={(e) => setForm({ ...form, link_value: e.target.value })} placeholder={form.link_type === "link" ? "https://verilo.officialhector365.workers.dev" : "98XXXXXXXX"} />
              <label style={lab}>Button ka text (optional, e.g. Visit Verilo)</label>
              <input style={inp} maxLength={30} placeholder="e.g. Visit Verilo, Find Services Near You" value={form.cta_text} onChange={(e) => setForm({ ...form, cta_text: e.target.value })} />
            </>
          )}

          <label style={lab}>Kahan dikhana hai? *</label>
          {AUDIENCES.map((a) => (
            <label key={a.id} style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13, padding: "3px 0" }}>
              <input type="checkbox" checked={form.audiences.includes(a.id)}
                onChange={(e) => setForm({ ...form, audiences: e.target.checked ? [...form.audiences, a.id] : form.audiences.filter((x) => x !== a.id) })} />
              {a.label}
            </label>
          ))}
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <div style={{ flex: "1 1 130px" }}><label style={lab}>Shuru (optional)</label><input type="date" style={inp} value={form.starts_on} onChange={(e) => setForm({ ...form, starts_on: e.target.value })} /></div>
            <div style={{ flex: "1 1 130px" }}><label style={lab}>Khatam (optional)</label><input type="date" style={inp} value={form.ends_on} onChange={(e) => setForm({ ...form, ends_on: e.target.value })} /></div>
            <div style={{ flex: "1 1 90px" }}><label style={lab}>Priority 0-10</label><input type="number" min="0" max="10" style={inp} value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} /></div>
          </div>

          {err && <div style={{ color: "#B3261E", fontSize: 12.5, marginTop: 10 }}>{err}</div>}
          <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
            <button disabled={!!busy} onClick={save} style={{ background: "#1B4332", color: "white", border: "none", borderRadius: 9, padding: "10px 18px", fontWeight: 700, fontSize: 13, cursor: "pointer", opacity: busy ? 0.6 : 1 }}>{busy || "Save ad"}</button>
            <button disabled={!!busy} onClick={() => { setForm(null); setErr(""); }} style={{ background: "transparent", border: "1px solid #E3DECF", borderRadius: 9, padding: "10px 16px", fontSize: 13, cursor: "pointer" }}>Cancel</button>
          </div>
        </div>
      )}

      {!ads.length && !form && <div style={{ ...box, textAlign: "center", color: "#8B8576", fontSize: 13 }}>Abhi koi ad nahi. "New ad" dabao.</div>}
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {ads.map((a) => {
          const s = stats[a.id] || {};
          return (
            <div key={a.id} style={{ ...box, display: "flex", gap: 12, flexWrap: "wrap", opacity: a.is_active ? 1 : 0.55 }}>
              <div style={{ width: 120, flexShrink: 0 }}>
                {a.media_type === "video"
                  ? <video src={a.media_url} poster={a.poster_url || undefined} muted playsInline preload="metadata" style={{ width: "100%", borderRadius: 8, background: "#111" }} />
                  : <img src={a.media_url} alt="" style={{ width: "100%", borderRadius: 8 }} />}
              </div>
              <div style={{ flex: 1, minWidth: 180 }}>
                <div style={{ fontWeight: 800, fontSize: 14 }}>{a.advertiser}{a.title ? ` — ${a.title}` : ""}</div>
                <div style={{ fontSize: 11.5, color: "#8B8576", marginTop: 2 }}>
                  {a.media_type} · {(a.audiences || []).map((x) => AUDIENCES.find((y) => y.id === x)?.label || x).join(", ")}
                  {a.starts_on || a.ends_on ? ` · ${a.starts_on || "…"} → ${a.ends_on || "…"}` : ""}
                </div>
                <div style={{ fontSize: 12.5, marginTop: 6 }}>👁 {s.views || 0} views · 👆 {s.clicks || 0} clicks{a.media_type === "video" ? ` · 🔊 ${s.unmutes || 0} sound` : ""}</div>
                <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                  <button onClick={() => toggle(a)} style={{ border: "1px solid #E3DECF", background: "white", borderRadius: 8, padding: "6px 12px", fontSize: 12, fontWeight: 700, cursor: "pointer", color: a.is_active ? "#B3261E" : "#1B4332" }}>{a.is_active ? "Pause" : "Start"}</button>
                  <button onClick={() => remove(a)} style={{ border: "1px solid #F3C6C1", background: "white", borderRadius: 8, padding: "6px 10px", cursor: "pointer", color: "#B3261E" }}><Trash2 size={14} /></button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

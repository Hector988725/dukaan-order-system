import { useEffect, useRef, useState } from "react";
import { fetchPlatformAds, trackPlatformAd } from "../lib/api";
import { adHref } from "../lib/adsUtil";

const IMAGE_MS = 6000;
const VIDEO_MAX_MS = 95000; // video 90 sec tak; agle ad par jaane se pehle poora chalne dete hain

function seen(id) { try { return sessionStorage.getItem("ad_v_" + id) === "1"; } catch { return false; } }
function markSeen(id) { try { sessionStorage.setItem("ad_v_" + id, "1"); } catch { /* ignore */ } }
function ctaLabel(ad) {
  if (ad.isBanner) return "🛍 Start shopping";
  if (ad.cta_text) return ad.cta_text;
  if (ad.link_type === "call") return "📞 Call Now";
  if (ad.link_type === "whatsapp") return "💬 WhatsApp Now";
  return "Visit Now";
}

// audience: "saubhagya" | "seller" | "owners" | "shops". Ad na ho to kuch nahi dikhta (jagah nahi ghirti).
// Video bina awaaz ke apne aap chalta hai; awaaz sirf 🔊 dabane par. Screen par dikhe tab hi chalta hai.
export default function AdSlot({ audience, color = "#14342A", slot = null, bannerImages = null }) {
  // Dukaan ke apne banner photos pehle, phir operator ke ads — sab ek hi frame (16:9) me ghoomte hain
  const banners = (bannerImages || []).filter(Boolean).map((url, i) => ({ id: `banner-${i}`, media_type: "image", media_url: url, isBanner: true }));
  const bannerKey = banners.map((b) => b.media_url).join("|");
  const [ads, setAds] = useState(banners);
  const [idx, setIdx] = useState(0);
  const [sound, setSound] = useState(false);
  const [inView, setInView] = useState(true);
  const [dataSaver, setDataSaver] = useState(false);
  const [manualPlay, setManualPlay] = useState(false);
  const boxRef = useRef(null);
  const vidRef = useRef(null);

  useEffect(() => {
    let off = false;
    try { setSound(sessionStorage.getItem("ad_sound") === "1"); } catch { /* ignore */ }
    try { const c = navigator.connection; setDataSaver(!!(c && c.saveData)); } catch { /* ignore */ }
    fetchPlatformAds(audience).then((list) => {
      if (off || !Array.isArray(list)) return;
      if (slot === null) { setAds([...banners, ...[...list].sort((a, b) => (b.priority - a.priority) || (Math.random() - 0.5))]); return; }
      // Ek page par do ad-jagah: pehli jagah 1st, 3rd.. ad; doosri jagah 2nd, 4th.. ad — dono me alag ad dikhte hain.
      // Sirf ek ad ho to wo pehli jagah hi dikhta hai.
      setAds(list.filter((_, i) => i % 2 === slot));
    });
    return () => { off = true; };
    // eslint-disable-next-line
  }, [audience, slot, bannerKey]);

  useEffect(() => {
    const el = boxRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return undefined;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting && e.intersectionRatio >= 0.4), { threshold: [0, 0.4, 1] });
    io.observe(el);
    return () => io.disconnect();
  }, [ads.length]);

  const ad = ads.length ? ads[idx % ads.length] : null;

  useEffect(() => {
    if (ad && !ad.isBanner && inView && !seen(ad.id)) { markSeen(ad.id); trackPlatformAd(ad.id, "view", audience); }
  }, [ad, inView, audience]);

  useEffect(() => {
    if (!ad || ads.length < 2 || !inView) return undefined;
    const t = setTimeout(() => { setManualPlay(false); setIdx((i) => i + 1); }, ad.media_type === "video" ? VIDEO_MAX_MS : IMAGE_MS);
    return () => clearTimeout(t);
  }, [ad, ads.length, inView]);

  useEffect(() => {
    const onVis = () => {
      const v = vidRef.current;
      if (document.hidden) { if (v) v.pause(); setInView(false); }
      else {
        const el = boxRef.current;
        if (el) { const r = el.getBoundingClientRect(); setInView(r.top < window.innerHeight * 0.8 && r.bottom > window.innerHeight * 0.2); }
      }
    };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pagehide", onVis);
    return () => { document.removeEventListener("visibilitychange", onVis); window.removeEventListener("pagehide", onVis); };
  }, []);

  useEffect(() => {
    const v = vidRef.current;
    if (!v || !ad || ad.media_type !== "video") return;
    v.muted = !sound;
    if (inView && (!dataSaver || manualPlay)) {
      const p = v.play();
      if (p && p.catch) p.catch(() => { v.muted = true; setSound(false); v.play().catch(() => {}); });
    } else v.pause();
  }, [ad, inView, sound, dataSaver, manualPlay]);

  if (!ad) return null;
  const href = ad.isBanner ? "#shop" : adHref(ad);
  const isVideo = ad.media_type === "video";
  const open = () => {
    if (ad.isBanner) { const el = document.getElementById("ddemo-products") || document.getElementById("ddemo-top"); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
    trackPlatformAd(ad.id, "click", audience);
    if (!href) return;
    if (href.startsWith("tel:")) window.location.href = href;
    else window.open(href, "_blank", "noopener,noreferrer");
  };
  const toggleSound = (e) => {
    e.stopPropagation();
    const next = !sound;
    setSound(next);
    try { sessionStorage.setItem("ad_sound", next ? "1" : "0"); } catch { /* ignore */ }
    if (next && !ad.isBanner) trackPlatformAd(ad.id, "unmute", audience);
  };
  const chip = { position: "absolute", background: "rgba(0,0,0,.55)", color: "#fff", fontSize: 10.5, fontWeight: 700, letterSpacing: 0.4, padding: "3px 8px", borderRadius: 6 };

  return (
    <div ref={boxRef} style={{ margin: "16px auto", maxWidth: 560, padding: "0 14px" }}>
      <style>{`
        @keyframes adGlow { 0% { background-position: 0% 50%; } 50% { background-position: 100% 50%; } 100% { background-position: 0% 50%; } }
        @keyframes adShine { 0% { transform: translateX(-120%) skewX(-20deg); } 60%, 100% { transform: translateX(260%) skewX(-20deg); } }
        @keyframes adNudge { 0%, 100% { transform: translateX(0); } 50% { transform: translateX(5px); } }
        .ad-ring { background-size: 300% 300%; animation: adGlow 5s ease infinite; }
        .ad-cta { position: relative; overflow: hidden; }
        .ad-cta::after { content: ""; position: absolute; top: 0; bottom: 0; left: 0; width: 38%; background: linear-gradient(90deg, transparent, rgba(255,255,255,.35), transparent); animation: adShine 3.6s ease-in-out infinite; }
        .ad-arrow { display: inline-block; animation: adNudge 1.4s ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) { .ad-ring, .ad-cta::after, .ad-arrow { animation: none; } }
      `}</style>
      {/* Rang-birangi chalti hui border — nazar kheenchti hai */}
      <div className="ad-ring" style={{ padding: 2.5, borderRadius: 20, background: `linear-gradient(120deg, ${color}, #F2B531, #FF7A59, ${color})`, boxShadow: `0 8px 22px ${color}33` }}>
      <div style={{ borderRadius: 17.5, overflow: "hidden", background: "#fff" }}>
        <div role={href ? "link" : undefined} tabIndex={href ? 0 : undefined} aria-label={ad.title || (ad.isBanner ? "Shop offers" : "Sponsored")}
          onClick={href ? open : undefined} onKeyDown={href ? (e) => { if (e.key === "Enter") open(); } : undefined}
          style={{ position: "relative", overflow: "hidden", background: "#111", aspectRatio: "16 / 9", width: "100%", cursor: href ? "pointer" : "default" }}>
          {isVideo ? (
            <video key={ad.id} ref={vidRef} src={ad.media_url} poster={ad.poster_url || undefined} muted={!sound} playsInline
              disablePictureInPicture disableRemotePlayback controlsList="nodownload noremoteplayback" preload={dataSaver ? "none" : "metadata"}
              onEnded={() => { if (ads.length > 1) setIdx((i) => i + 1); }} style={{ width: "100%", height: "100%", objectFit: "contain", display: "block" }} />
          ) : (
            <>
              {/* Peeche usi photo ka dhundhla roop — photo kahin se kat-ti nahi, khali jagah bhi achhi dikhti hai */}
              <img src={ad.media_url} alt="" aria-hidden="true" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", filter: "blur(18px) brightness(.75)", transform: "scale(1.15)" }} />
              <img key={ad.id} src={ad.media_url} alt={ad.title || "Sponsored"} loading="lazy" style={{ position: "relative", width: "100%", height: "100%", objectFit: "contain", display: "block" }} />
            </>
          )}
          {!ad.isBanner && <span style={{ ...chip, top: 10, left: 10, background: "rgba(255,255,255,.92)", color: "#5C5747", boxShadow: "0 1px 4px rgba(0,0,0,.25)" }}>Ad · Sponsored</span>}
          {isVideo && (
            <button type="button" onClick={toggleSound} aria-label={sound ? "Mute" : "Sound on"}
              style={{ ...chip, bottom: 8, right: 8, border: "none", cursor: "pointer", fontSize: 15, padding: "5px 10px", lineHeight: 1 }}>{sound ? "🔊" : "🔇"}</button>
          )}
          {isVideo && dataSaver && !manualPlay && (
            <button type="button" onClick={(e) => { e.stopPropagation(); setManualPlay(true); }} aria-label="Play"
              style={{ position: "absolute", inset: 0, margin: "auto", width: 54, height: 54, borderRadius: "50%", border: "none", background: "rgba(0,0,0,.6)", color: "#fff", fontSize: 22, cursor: "pointer" }}>▶</button>
          )}
          {ads.length > 1 && (
            <span style={{ position: "absolute", bottom: 8, left: 0, right: 0, display: "flex", gap: 5, justifyContent: "center", pointerEvents: "none" }}>
              {ads.map((a, i) => <i key={a.id} style={{ width: 6, height: 6, borderRadius: "50%", background: i === idx % ads.length ? "#fff" : "rgba(255,255,255,.45)" }} />)}
            </span>
          )}
        </div>
        {href && (
          <button type="button" onClick={open} className="ad-cta"
            style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, width: "100%", border: "none", cursor: "pointer", background: color, color: "#fff", padding: "14px 18px", fontSize: 15, fontWeight: 800, letterSpacing: 0.2, fontFamily: "inherit" }}>
            <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{ctaLabel(ad)}</span>
            <span aria-hidden="true" className="ad-arrow" style={{ fontSize: 22, lineHeight: 1 }}>→</span>
          </button>
        )}
      </div>
      </div>
    </div>
  );
}

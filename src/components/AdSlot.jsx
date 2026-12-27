import { useEffect, useRef, useState } from "react";
import { fetchPlatformAds, trackPlatformAd } from "../lib/api";
import { adHref } from "../lib/adsUtil";

const IMAGE_MS = 6000;
const VIDEO_MAX_MS = 95000; // video 90 sec tak; agle ad par jaane se pehle poora chalne dete hain

function seen(id) { try { return sessionStorage.getItem("ad_v_" + id) === "1"; } catch { return false; } }
function markSeen(id) { try { sessionStorage.setItem("ad_v_" + id, "1"); } catch { /* ignore */ } }
function ctaLabel(ad) {
  if (ad.cta_text) return ad.cta_text;
  if (ad.link_type === "call") return "📞 Call Now";
  if (ad.link_type === "whatsapp") return "💬 Chat on WhatsApp";
  return "Visit Website";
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
      if (slot === null) { setAds([...[...list].sort((a, b) => (b.priority - a.priority) || (Math.random() - 0.5)), ...banners]); return; }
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
  const href = ad.isBanner ? "" : adHref(ad);
  const isVideo = ad.media_type === "video";
  const open = () => {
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
    <div ref={boxRef} style={{ margin: 0, padding: 0, width: "100%"}}>
      <style>{`
        @keyframes adShine { 0% { transform: translateX(-120%) skewX(-20deg); } 60%, 100% { transform: translateX(260%) skewX(-20deg); } }
        @keyframes adNudge { 0%, 100% { transform: translateX(0); } 50% { transform: translateX(4px); } }
        .ad-cta { position: relative; overflow: hidden; }
        .ad-cta::after { content: ""; position: absolute; top: 0; bottom: 0; left: 0; width: 38%; background: linear-gradient(90deg, transparent, rgba(255,255,255,.35), transparent); animation: adShine 3.6s ease-in-out infinite; }
        @keyframes adPulse { 0% { box-shadow: 0 0 0 0 rgba(255,255,255,.75), 0 4px 14px rgba(0,0,0,.35); } 70%,100% { box-shadow: 0 0 0 12px rgba(255,255,255,0), 0 4px 14px rgba(0,0,0,.35); } }
        .ad-cta { animation: adPulse 1.8s ease-out infinite; }
        .ad-arrow { display: inline-block; animation: adNudge 1.4s ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) { .ad-cta, .ad-cta::after, .ad-arrow { animation: none; } }
      `}</style>
      {/* Bina frame ke: photo/video poori jagah bharte hain (16:9). Button sirf ads par, photo ke upar neeche-baayen */}
      <div role={href ? "link" : undefined} tabIndex={href ? 0 : undefined} aria-label={ad.title || (ad.isBanner ? "Shop offers" : "Sponsored")}
        onClick={href ? open : undefined} onKeyDown={href ? (e) => { if (e.key === "Enter") open(); } : undefined}
        style={{ position: "relative", overflow: "hidden", background: "#EFE9D8", aspectRatio: "16 / 9", width: "100%", cursor: href ? "pointer" : "default" }}>
        {isVideo ? (
          <video key={ad.id} ref={vidRef} src={ad.media_url} poster={ad.poster_url || undefined} muted={!sound} playsInline
            disablePictureInPicture disableRemotePlayback controlsList="nodownload noremoteplayback" preload={dataSaver ? "none" : "metadata"}
            onEnded={() => { if (ads.length > 1) setIdx((i) => i + 1); }} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
        ) : (
          <img key={ad.id} src={ad.media_url} alt={ad.title || (ad.isBanner ? "" : "Sponsored")} loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
        )}
        {!ad.isBanner && <span style={{ ...chip, top: 10, left: 10, background: "rgba(255,255,255,.92)", color: "#5C5747", boxShadow: "0 1px 4px rgba(0,0,0,.25)" }}>Ad · Sponsored</span>}
        {isVideo && (
          <button type="button" onClick={toggleSound} aria-label={sound ? "Mute" : "Sound on"}
            style={{ ...chip, bottom: 10, right: 10, border: "none", cursor: "pointer", fontSize: 15, padding: "5px 10px", lineHeight: 1 }}>{sound ? "🔊" : "🔇"}</button>
        )}
        {isVideo && dataSaver && !manualPlay && (
          <button type="button" onClick={(e) => { e.stopPropagation(); setManualPlay(true); }} aria-label="Play"
            style={{ position: "absolute", inset: 0, margin: "auto", width: 54, height: 54, borderRadius: "50%", border: "none", background: "rgba(0,0,0,.6)", color: "#fff", fontSize: 22, cursor: "pointer" }}>▶</button>
        )}
        {href && (
          <button type="button" onClick={(e) => { e.stopPropagation(); open(); }} className="ad-cta"
            style={{ position: "absolute", left: 10, bottom: 10, maxWidth: "62%", display: "flex", alignItems: "center", gap: 10, border: "2px solid #fff", cursor: "pointer", background: color, color: "#fff", padding: "10px 16px", borderRadius: 999, fontSize: 14, fontWeight: 800, fontFamily: "inherit", boxShadow: "0 4px 14px rgba(0,0,0,.35)" }}>
            <span aria-hidden="true" style={{ fontSize: 16, lineHeight: 1 }}>👆</span>
            <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{ctaLabel(ad)}</span>
            <span aria-hidden="true" className="ad-arrow" style={{ fontSize: 18, lineHeight: 1 }}>→</span>
          </button>
        )}
        {ads.length > 1 && (
          <span style={{ position: "absolute", top: 12, right: 12, display: "flex", gap: 5, pointerEvents: "none" }}>
            {ads.map((a, i) => <i key={a.id} style={{ width: 6, height: 6, borderRadius: "50%", background: i === idx % ads.length ? "#fff" : "rgba(255,255,255,.5)", boxShadow: "0 0 3px rgba(0,0,0,.5)" }} />)}
          </span>
        )}
      </div>
    </div>
  );
}

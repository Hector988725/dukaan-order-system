import React, { useRef, useState, useEffect, useCallback } from "react";

// ============================================================
// Side-scroll patti (tabs / chips) jo laptop-mouse par bhi chale.
//  * Mouse wale device (laptop/desktop): asli ‹ › buttons — dabane par patti khisakti hai.
//  * Touch phone: pehle jaisa swipe; side me aur kuch hai to right edge par halka fade + › nishaan.
// children = patti ke andar ke buttons/chips. style = patti ka apna style (gap, border, padding...).
// ============================================================
const hasMouse = () => typeof window !== "undefined" && !!window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;

export default function ScrollArrows({ children, style, innerRef, color = "#1B4332", fade = "#F7F5F0", step = 0.75 }) {
  const localRef = useRef(null);
  const [canL, setCanL] = useState(false);
  const [canR, setCanR] = useState(false);
  const [mouse, setMouse] = useState(hasMouse);

  const setRef = useCallback((el) => {
    localRef.current = el;
    if (innerRef) innerRef.current = el;
  }, [innerRef]);

  const update = useCallback(() => {
    const el = localRef.current;
    if (!el) return;
    const l = el.scrollLeft > 4;
    const r = el.scrollWidth - el.scrollLeft - el.clientWidth > 6;
    setCanL((p) => (p === l ? p : l));
    setCanR((p) => (p === r ? p : r));
  }, []);

  useEffect(() => {
    update();
    const el = localRef.current;
    let ro = null;
    if (typeof ResizeObserver !== "undefined" && el) { ro = new ResizeObserver(update); ro.observe(el); }
    window.addEventListener("resize", update);
    const mq = window.matchMedia ? window.matchMedia("(hover: hover) and (pointer: fine)") : null;
    const onMq = () => setMouse(hasMouse());
    if (mq && mq.addEventListener) mq.addEventListener("change", onMq);
    return () => {
      if (ro) ro.disconnect();
      window.removeEventListener("resize", update);
      if (mq && mq.removeEventListener) mq.removeEventListener("change", onMq);
    };
  }, [update]);
  useEffect(() => { update(); }); // children badle (tabs ghat-badh) to dobara naapo

  const go = (dir) => {
    const el = localRef.current;
    if (el) el.scrollBy({ left: dir * Math.max(120, el.clientWidth * step), behavior: "smooth" });
  };

  const arrow = (side) => ({
    position: "absolute", top: "50%", transform: "translateY(-50%)", [side]: 2, zIndex: 2,
    width: 28, height: 28, borderRadius: "50%", border: "1px solid #E3DECF", background: "#FFFFFF", color,
    boxShadow: "0 1px 5px rgba(0,0,0,0.18)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center",
    fontSize: 17, fontWeight: 800, lineHeight: 1, padding: 0, fontFamily: "inherit",
  });

  return (
    <div style={{ position: "relative", minWidth: 0 }}>
      <div ref={setRef} onScroll={update} style={{ display: "flex", overflowX: "auto", scrollbarWidth: "none", ...style }}>
        {children}
      </div>
      {mouse && canL && <button type="button" aria-label="Scroll left" onClick={() => go(-1)} style={arrow("left")}>‹</button>}
      {mouse && canR && <button type="button" aria-label="Scroll right" onClick={() => go(1)} style={arrow("right")}>›</button>}
      {!mouse && canR && (
        <div aria-hidden="true" style={{ position: "absolute", top: 0, right: 0, bottom: 0, width: 34, pointerEvents: "none", display: "flex", alignItems: "center", justifyContent: "flex-end", paddingRight: 2, background: `linear-gradient(to right, rgba(0,0,0,0), ${fade} 70%)`, color, fontSize: 18, fontWeight: 800 }}>›</div>
      )}
    </div>
  );
}

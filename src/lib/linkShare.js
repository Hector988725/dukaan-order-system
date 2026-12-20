// ============================================================
// Link + QR share helpers (marketplace: customer link aur seller link).
// QR image api.qrserver.com se aati hai (link me koi private data nahi, sirf public address).
// ============================================================
export const qrUrl = (data, size = 600) =>
  `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&margin=10&data=${encodeURIComponent(data)}`;

export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export function customerShareText(storeName, link) {
  return `${storeName} - order groceries and more from home.\nOpen here: ${link}`;
}

// Print poster ka HTML (A4). title = bada heading, line = "Scan to ..." line.
export function posterHtml({ storeName, heading, line, url, img, color = "#1B4332" }) {
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(storeName)} - ${esc(heading)}</title>
<style>@page{size:A4;margin:12mm}body{font-family:Arial,sans-serif;text-align:center;margin:0;padding:24px}
.card{border:5px solid ${esc(color)};border-radius:26px;max-width:560px;margin:0 auto;padding:30px}
.s{font-size:22px;font-weight:800;color:#555;margin:0 0 6px}h1{margin:0 0 8px;font-size:38px;color:${esc(color)}}
p{margin:6px 0;font-size:21px}img{width:400px;height:400px;margin:16px 0}.u{font-size:15px;color:#555;word-break:break-all}</style></head>
<body><div class="card"><div class="s">${esc(storeName)}</div><h1>${esc(heading)}</h1><p><b>${esc(line)}</b></p>
<img src="${esc(img)}" alt="QR"/><p class="u">${esc(url)}</p></div></body></html>`;
}

// Best tareeka: phone ki native Share sheet me QR image + text ek saath (WhatsApp me image + caption).
// Na chale to sirf text/link share, aur wo bhi na ho to WhatsApp link.
// Return: "file" | "link" | "whatsapp" | "cancelled"
export async function shareLinkWithQr({ title, text, url, filename = "qr.png", nav = (typeof navigator !== "undefined" ? navigator : {}), open = (u) => window.open(u, "_blank") }) {
  try {
    const res = await fetch(qrUrl(url, 600));
    const blob = await res.blob();
    const file = new File([blob], filename, { type: blob.type || "image/png" });
    if (nav.canShare && nav.canShare({ files: [file] })) {
      await nav.share({ files: [file], title, text });
      return "file";
    }
  } catch (e) {
    if (e && e.name === "AbortError") return "cancelled";
  }
  if (nav.share) {
    try { await nav.share({ title, text, url }); return "link"; }
    catch (e) { if (e && e.name === "AbortError") return "cancelled"; }
  }
  open(`https://wa.me/?text=${encodeURIComponent(text)}`);
  return "whatsapp";
}

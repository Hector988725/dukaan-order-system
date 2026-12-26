// Operator ke liye: ad ki photo/video Cloudflare R2 me upload / delete.
// Sirf logged-in super admin (operator) kar sakta hai. Nahi to 401/403.
const MAX_BYTES = 30 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp", "video/mp4", "video/webm"];

const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

async function isOperator(request, env) {
  const SB_URL = env.SUPABASE_URL || env.VITE_SUPABASE_URL;
  const SB_KEY = env.SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY;
  const auth = request.headers.get("Authorization") || "";
  if (!SB_URL || !SB_KEY || !auth.startsWith("Bearer ")) return false;
  const h = { apikey: SB_KEY, Authorization: auth };
  const u = await fetch(`${SB_URL}/auth/v1/user`, { headers: h });
  if (!u.ok) return false;
  const user = await u.json();
  if (!user || !user.email) return false;
  const r = await fetch(`${SB_URL}/rest/v1/super_admins?select=id&email=eq.${encodeURIComponent(user.email)}&limit=1`, { headers: h });
  if (!r.ok) return false;
  const rows = await r.json();
  return Array.isArray(rows) && rows.length > 0;
}

export async function onRequestPost({ request, env }) {
  if (!env.ADS_BUCKET) return json({ error: "R2 bucket (ADS_BUCKET) not connected yet" }, 500);
  if (!(await isOperator(request, env))) return json({ error: "Not allowed" }, 403);
  const type = (request.headers.get("Content-Type") || "").split(";")[0].trim().toLowerCase();
  if (!TYPES.includes(type)) return json({ error: "Only JPG, PNG, WEBP, MP4 or WEBM files" }, 400);
  const len = Number(request.headers.get("Content-Length") || 0);
  if (!len || len > MAX_BYTES) return json({ error: "File must be under 30 MB" }, 400);
  // koi extension nahi (Pages ke static-route rules se bachne ke liye); type R2 me yaad rehta hai
  const key = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  await env.ADS_BUCKET.put(key, request.body, { httpMetadata: { contentType: type } });
  return json({ url: `/ad-media/${key}` });
}

export async function onRequestDelete({ request, env }) {
  if (!env.ADS_BUCKET) return json({ error: "R2 bucket (ADS_BUCKET) not connected yet" }, 500);
  if (!(await isOperator(request, env))) return json({ error: "Not allowed" }, 403);
  const key = new URL(request.url).searchParams.get("key") || "";
  if (!/^[0-9]+-[a-z0-9]+$/.test(key)) return json({ error: "Bad key" }, 400);
  await env.ADS_BUCKET.delete(key);
  return json({ ok: true });
}

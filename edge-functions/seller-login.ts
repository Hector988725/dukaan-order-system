// ============================================================
// Edge Function: seller-login
// Seller ko email ki zaroorat nahi: MOBILE + PASSWORD se account banao / login karo.
//
// Actions:
//  signup : { action:"signup", phone, password, slug }   (public, bina login ke)
//           -> "m<mobile>@seller.dukaan.local" naam ka confirmed account banata hai.
//           Sirf aise store ke liye jisme marketplace_enabled = true ho.
//  reset  : { action:"reset", seller_id }                (store owner ke login token se)
//           -> naya temporary password ek baar lautata hai. Sirf mobile-wale seller par chalta hai
//              (asli email wale seller ka password owner nahi badal sakta).
//
// DEPLOY: Dashboard -> Edge Functions -> Create "seller-login" -> paste -> Deploy.
//         "Verify JWT" = OFF (signup bina login ke hota hai; reset me token function khud check karta hai).
// SECRETS: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (default available)
// ============================================================
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const DOMAIN = "seller.dukaan.local";
const emailFor = (phone: string) => `m${phone}@${DOMAIN}`;

function strongEnough(p: string): boolean {
  return p.length >= 8 && p.length <= 72 && /[A-Z]/.test(p) && /[a-z]/.test(p) && /[0-9]/.test(p) && /[^A-Za-z0-9]/.test(p);
}
function makeTempPassword(): string {
  const U = "ABCDEFGHJKMNPQRSTUVWXYZ", L = "abcdefghjkmnpqrstuvwxyz", D = "23456789", S = "@#$%";
  const all = U + L + D;
  const b = new Uint8Array(12);
  crypto.getRandomValues(b);
  const pick = (set: string, i: number) => set[b[i] % set.length];
  const chars = [pick(U, 0), pick(L, 1), pick(D, 2), pick(S, 3)];
  for (let i = 4; i < 10; i++) chars.push(pick(all, i));
  // thoda mix (shuffle)
  for (let i = chars.length - 1; i > 0; i--) { const j = b[(i + 2) % 12] % (i + 1); [chars[i], chars[j]] = [chars[j], chars[i]]; }
  return chars.join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const body = await req.json();
    const action = String(body.action || "");

    if (action === "signup") {
      const phone = String(body.phone || "").replace(/\D/g, "");
      const password = String(body.password || "");
      const slug = String(body.slug || "").toLowerCase().slice(0, 80);
      if (!/^[6-9]\d{9}$/.test(phone)) return json({ error: "Enter a valid 10-digit mobile number." }, 400);
      if (!strongEnough(password)) return json({ error: "Password must have 8+ characters with a capital letter, small letter, number and symbol." }, 400);
      if (!slug) return json({ error: "Please open the seller link given by the store." }, 400);

      const { data: store } = await admin.from("stores").select("id, marketplace_enabled").eq("slug", slug).maybeSingle();
      if (!store || !store.marketplace_enabled) return json({ error: "This store is not accepting sellers." }, 400);

      const { data: created, error: createErr } = await admin.auth.admin.createUser({
        email: emailFor(phone), password, email_confirm: true, user_metadata: { seller_mobile_login: true },
      });
      if (createErr || !created?.user) {
        const taken = /already|registered|exists/i.test(createErr?.message || "");
        console.error("seller-login createUser failed:", createErr?.code, createErr?.message);
        return json({ error: taken ? "An account with this mobile number already exists. Please log in." : "Could not create the account. Please try again." }, taken ? 409 : 500);
      }
      return json({ ok: true });
    }

    if (action === "reset") {
      const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
      const { data: userData, error: userErr } = token ? await admin.auth.getUser(token) : { data: null, error: new Error("no token") };
      const caller = userData?.user;
      if (userErr || !caller) return json({ error: "Login required" }, 401);

      const sellerId = String(body.seller_id || "");
      if (!sellerId) return json({ error: "seller_id required" }, 400);
      const { data: seller } = await admin.from("market_sellers").select("id, store_id, user_id").eq("id", sellerId).maybeSingle();
      if (!seller) return json({ error: "Seller not found" }, 404);
      const { data: store } = await admin.from("stores").select("id, user_id").eq("id", seller.store_id).maybeSingle();
      if (!store || store.user_id !== caller.id) return json({ error: "Seller not found" }, 404);

      const { data: au, error: auErr } = await admin.auth.admin.getUserById(seller.user_id);
      const email = au?.user?.email || "";
      if (auErr || !email.endsWith(`@${DOMAIN}`)) {
        return json({ error: "This seller signed up with an email. They should use \"Forgot password\" on the seller login page." }, 400);
      }
      const password = makeTempPassword();
      const { error: updErr } = await admin.auth.admin.updateUserById(seller.user_id, { password });
      if (updErr) return json({ error: "Could not change the password. Please try again." }, 500);
      return json({ ok: true, phone: email.slice(1, 11), password });
    }

    return json({ error: "Invalid action" }, 400);
  } catch (_e) {
    return json({ error: "Something went wrong. Please try again." }, 500);
  }
});

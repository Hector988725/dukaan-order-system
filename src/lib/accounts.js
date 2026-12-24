import { supabase } from "./supabase";

// ============================================================
// Multi-account: ek phone par kai login (owner / staff / rider ...) save rakhna
// aur ek button se badalna. Har account ke session tokens is device ke
// localStorage mein rehte hain (jaise abhi ka ek login rehta hai).
// ============================================================
const KEY = "dk_accounts_v1";

function read() { try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { return []; } }
function write(list) { try { localStorage.setItem(KEY, JSON.stringify(list.slice(0, 8))); } catch { /* ignore */ } }

export const listAccounts = () => read();

export function roleFromSavedPath(path) {
  const p = String(path || "");
  if (p.startsWith("/staff")) return "Staff";
  if (p.startsWith("/rider")) return "Rider";
  if (p.startsWith("/distributor")) return "Distributor";
  return "Shop owner";
}
export function accountLabel(email) {
  const m = /^s(\d{10})@staff\.dukaan\.local$/.exec(String(email || ""));
  return m ? `Mobile ${m[1]}` : String(email || "Account");
}

// Session mili (login / refresh): list mein jodo ya naye tokens se badlo
export function rememberSession(session, path) {
  const u = session && session.user;
  if (!u || !session.access_token || !session.refresh_token) return;
  const list = read();
  const i = list.findIndex((a) => a.id === u.id);
  const prev = i >= 0 ? list[i] : null;
  const entry = {
    id: u.id, email: u.email || prev?.email || "",
    access_token: session.access_token, refresh_token: session.refresh_token,
    path: path || prev?.path || "/", savedAt: Date.now(),
  };
  if (i >= 0) list[i] = entry; else list.push(entry);
  write(list);
}

export function forgetAccount(id) { write(read().filter((a) => a.id !== id)); }

export async function currentUserId() {
  try { const { data } = await supabase.auth.getSession(); return data?.session?.user?.id || null; } catch { return null; }
}

// Dusre account par jao (page naye role ke hisaab se khulta hai)
export async function switchToAccount(id) {
  const a = read().find((x) => x.id === id);
  if (!a) throw new Error("Account not found");
  const { error } = await supabase.auth.setSession({ access_token: a.access_token, refresh_token: a.refresh_token });
  if (error) { forgetAccount(id); throw new Error("This login has expired. Please add the account again."); }
  window.location.assign(a.path || "/");
}

// App start par ek baar: jo bhi login ho use yaad rakho
export function initAccountSync() {
  supabase.auth.onAuthStateChange((event, session) => {
    if (!session || !session.user) return;
    const path = window.location.pathname;
    if (/^\/superadmin/.test(path) || path === "/") return;                       // Super Admin ke tokens save nahi karte
    rememberSession(session, event === "TOKEN_REFRESHED" ? undefined : path);
  });
}

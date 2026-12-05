import React, { useState } from "react";
import { Repeat, X, Check, Trash2, Plus, Eye, EyeOff } from "lucide-react";
import { supabase } from "../lib/supabase";
import { signIn, staffEmailFromPhone } from "../lib/api";
import { listAccounts, forgetAccount, switchToAccount, rememberSession, currentUserId, roleFromSavedPath, accountLabel } from "../lib/accounts";

// Header ka chhota button: saved accounts dikhata hai, tap karke badlo ya naya account jodo.
const BORDER = "#E3DECF", MUTED = "#8B8576", GREEN = "#1B4332";
const field = { width: "100%", boxSizing: "border-box", border: `1px solid ${BORDER}`, borderRadius: 9, padding: 10, fontSize: 14, fontFamily: "inherit" };
const HOME = { owner: "/", staff: "/staff", rider: "/rider", distributor: "/distributor" };

export default function AccountSwitcher({ style }) {
  const [open, setOpen] = useState(false);
  const [list, setList] = useState([]);
  const [me, setMe] = useState(null);
  const [adding, setAdding] = useState(false);
  const [ident, setIdent] = useState("");
  const [pw, setPw] = useState("");
  const [show, setShow] = useState(false);
  const [kind, setKind] = useState("owner");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const openIt = async () => { setList(listAccounts()); setMe(await currentUserId()); setAdding(false); setErr(""); setOpen(true); };
  const isPhone = /^\+?\d[\d\s-]{8,}$/.test(ident.trim());

  const pick = async (a) => {
    if (a.id === me || busy) return;
    setBusy(true); setErr("");
    try { await switchToAccount(a.id); } catch (e) { setErr(e.message || "Could not switch"); setList(listAccounts()); setBusy(false); }
  };
  const remove = (a) => {
    if (!window.confirm("Remove this account from this phone?")) return;
    forgetAccount(a.id); setList(listAccounts());
  };
  const add = async () => {
    if (!ident.trim() || !pw || busy) return;
    setBusy(true); setErr("");
    try {
      const email = isPhone ? staffEmailFromPhone(ident) : ident.trim();
      const password = isPhone ? "Dk@" + pw.replace(/[\s-]/g, "").toUpperCase() : pw;
      await signIn(email, password);
      const { data } = await supabase.auth.getSession();
      const target = HOME[isPhone ? "staff" : kind];
      rememberSession(data.session, target);
      window.location.assign(target);
    } catch { setErr("Wrong email / mobile or password."); setBusy(false); }
  };

  return (
    <>
      <button onClick={openIt} aria-label="Switch account" title="Switch account"
        style={{ background: "rgba(255,255,255,0.12)", border: "none", borderRadius: 8, width: 34, height: 34, minWidth: 34, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", color: "white", ...style }}>
        <Repeat size={15} />
      </button>
      {open && (
        <div onClick={() => setOpen(false)} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", zIndex: 2000, display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
          <div onClick={(e) => e.stopPropagation()} style={{ background: "white", color: "#1A1A1A", width: "100%", maxWidth: 480, maxHeight: "85vh", overflow: "auto", borderRadius: "16px 16px 0 0", padding: 16 }}>
            <div style={{ display: "flex", alignItems: "center", marginBottom: 12 }}>
              <div style={{ fontWeight: 800, fontSize: 16, flex: 1 }}>Switch account</div>
              <button onClick={() => setOpen(false)} aria-label="Close" style={{ border: "none", background: "none", cursor: "pointer" }}><X size={20} /></button>
            </div>

            {list.length === 0 && <div style={{ fontSize: 13, color: MUTED, marginBottom: 10 }}>No saved accounts yet.</div>}
            {list.map((a) => (
              <div key={a.id} style={{ display: "flex", alignItems: "center", gap: 8, border: `1px solid ${a.id === me ? GREEN : BORDER}`, background: a.id === me ? "#F1F8E9" : "white", borderRadius: 12, padding: 10, marginBottom: 8 }}>
                <button onClick={() => pick(a)} style={{ flex: 1, minWidth: 0, textAlign: "left", border: "none", background: "none", cursor: a.id === me ? "default" : "pointer", fontFamily: "inherit", padding: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: 14, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{accountLabel(a.email)}</div>
                  <div style={{ fontSize: 11.5, color: MUTED }}>{roleFromSavedPath(a.path)}{a.id === me ? " · Current" : ""}</div>
                </button>
                {a.id === me ? <Check size={18} color={GREEN} /> : (
                  <button onClick={() => remove(a)} aria-label="Remove" style={{ border: "1px solid #F0C9C5", background: "white", color: "#B3261E", borderRadius: 8, width: 32, height: 32, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}><Trash2 size={14} /></button>
                )}
              </div>
            ))}

            {!adding ? (
              <button onClick={() => setAdding(true)} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6, width: "100%", border: `1.5px dashed ${GREEN}`, color: GREEN, background: "white", borderRadius: 12, padding: 11, fontSize: 13.5, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", marginTop: 4 }}>
                <Plus size={16} /> Add another account
              </button>
            ) : (
              <div style={{ border: `1px solid ${BORDER}`, borderRadius: 12, padding: 12, marginTop: 4 }}>
                <input value={ident} onChange={(e) => setIdent(e.target.value)} placeholder="Email or mobile number" autoCapitalize="none" style={{ ...field, marginBottom: 8 }} />
                <div style={{ position: "relative", marginBottom: 8 }}>
                  <input value={pw} onChange={(e) => setPw(e.target.value)} type={show ? "text" : "password"} placeholder={isPhone ? "Login code (jaise K7M2-9QXP)" : "Password"} autoCapitalize="none" style={{ ...field, paddingRight: 42 }} />
                  <button type="button" onClick={() => setShow((v) => !v)} aria-label="Show password" style={{ position: "absolute", right: 6, top: "50%", transform: "translateY(-50%)", border: "none", background: "none", color: MUTED, cursor: "pointer", padding: 8, display: "flex" }}>{show ? <EyeOff size={17} /> : <Eye size={17} />}</button>
                </div>
                {!isPhone && (
                  <select value={kind} onChange={(e) => setKind(e.target.value)} style={{ ...field, marginBottom: 8, background: "white" }}>
                    <option value="owner">This is a shop owner account</option>
                    <option value="rider">This is a central rider account</option>
                    <option value="distributor">This is a distributor account</option>
                    <option value="staff">This is a staff account</option>
                  </select>
                )}
                <button onClick={add} disabled={busy || !ident.trim() || !pw} style={{ width: "100%", border: "none", background: GREEN, color: "white", borderRadius: 9, padding: 11, fontSize: 14, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", opacity: busy || !ident.trim() || !pw ? 0.5 : 1 }}>
                  {busy ? "Please wait..." : "Login & add"}
                </button>
              </div>
            )}
            {err && <div style={{ color: "#B3261E", fontSize: 12.5, marginTop: 10 }}>{err}</div>}
            <div style={{ fontSize: 11, color: MUTED, marginTop: 12, lineHeight: 1.5 }}>
              Accounts stay saved on this phone only. Use Logout to remove the current one. Do not use this on a shared phone.
            </div>
          </div>
        </div>
      )}
    </>
  );
}

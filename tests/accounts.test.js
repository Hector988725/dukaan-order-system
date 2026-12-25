import { describe, it, expect, beforeEach } from "vitest";
const store = {};
globalThis.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
const { listAccounts, rememberSession, forgetAccount, accountLabel, roleFromSavedPath } = await import("../src/lib/accounts.js");
const sess = (id, email, at = "a1") => ({ user: { id, email }, access_token: at, refresh_token: "r" + at });
describe("accounts", () => {
  beforeEach(() => { for (const k of Object.keys(store)) delete store[k]; });
  it("remembers, updates tokens, keeps path", () => {
    rememberSession(sess("u1", "a@x.com"), "/staff");
    rememberSession(sess("u1", "a@x.com", "a2"));       // token refresh: path nahi badalna chahiye
    rememberSession(sess("u2", "s7974790745@staff.dukaan.local"), "/staff");
    const l = listAccounts();
    expect(l).toHaveLength(2);
    expect(l[0]).toMatchObject({ id: "u1", access_token: "a2", path: "/staff" });
  });
  it("forget removes", () => { rememberSession(sess("u1", "a@x.com"), "/"); forgetAccount("u1"); expect(listAccounts()).toEqual([]); });
  it("labels", () => {
    expect(accountLabel("s7974790745@staff.dukaan.local")).toBe("Mobile 7974790745");
    expect(roleFromSavedPath("/rider")).toBe("Rider"); expect(roleFromSavedPath("/")).toBe("Operator / Shop owner");
  });
});

import { describe, it, expect } from "vitest";
import { onRequestGet } from "../functions/ad-media/[[path]].js";
import { onRequestPost } from "../functions/api/ad-media.js";

const fakeBucket = () => {
  const store = {};
  return {
    store,
    async put(k, body, opts) { store[k] = { body: await new Response(body).arrayBuffer(), type: opts.httpMetadata.contentType }; },
    async get(k, opts) {
      const o = store[k]; if (!o) return null;
      const size = o.body.byteLength;
      const base = { size, httpEtag: '"x"', writeHttpMetadata: (h) => h.set("Content-Type", o.type) };
      if (opts && opts.range) return { ...base, range: { offset: 0, length: 4 }, body: o.body.slice(0, 4) };
      return { ...base, body: o.body };
    },
  };
};

describe("ad-media functions", () => {
  it("serves stored media and honours Range", async () => {
    const b = fakeBucket();
    await b.put("1-abc", new Uint8Array([1, 2, 3, 4, 5, 6]), { httpMetadata: { contentType: "video/mp4" } });
    const env = { ADS_BUCKET: b };
    const full = await onRequestGet({ request: new Request("https://x/ad-media/1-abc"), env, params: { path: ["1-abc"] } });
    expect(full.status).toBe(200); expect(full.headers.get("Content-Type")).toBe("video/mp4");
    const part = await onRequestGet({ request: new Request("https://x/ad-media/1-abc", { headers: { Range: "bytes=0-3" } }), env, params: { path: ["1-abc"] } });
    expect(part.status).toBe(206); expect(part.headers.get("Content-Range")).toBe("bytes 0-3/6");
  });
  it("rejects bad keys and missing files", async () => {
    const env = { ADS_BUCKET: fakeBucket() };
    expect((await onRequestGet({ request: new Request("https://x/ad-media/../x"), env, params: { path: ["../x"] } })).status).toBe(404);
    expect((await onRequestGet({ request: new Request("https://x/ad-media/9-zz"), env, params: { path: ["9-zz"] } })).status).toBe(404);
  });
  it("upload is refused without operator login", async () => {
    const env = { ADS_BUCKET: fakeBucket(), SUPABASE_URL: "https://sb.invalid", SUPABASE_ANON_KEY: "k" };
    const r = await onRequestPost({ request: new Request("https://x/api/ad-media", { method: "POST", body: "x", headers: { "Content-Type": "video/mp4", "Content-Length": "1" } }), env });
    expect(r.status).toBe(403);
  });
});

// R2 me rakhi ad ki photo/video public dikhata hai. Video ke liye Range (aage-peeche karna) chalta hai.
export async function onRequestGet({ request, env, params }) {
  const parts = Array.isArray(params.path) ? params.path : [params.path];
  const key = String(parts[0] || "");
  if (!env.ADS_BUCKET || !/^[0-9]+-[a-z0-9]+$/.test(key)) return new Response("Not found", { status: 404 });

  const range = request.headers.get("Range");
  const obj = await env.ADS_BUCKET.get(key, range ? { range: request.headers } : undefined);
  if (!obj) return new Response("Not found", { status: 404 });

  const h = new Headers();
  obj.writeHttpMetadata(h);
  h.set("etag", obj.httpEtag);
  h.set("Accept-Ranges", "bytes");
  h.set("Cache-Control", "public, max-age=31536000, immutable");
  if (range && obj.range) {
    const start = obj.range.offset ?? 0;
    const end = obj.range.end ?? (start + (obj.range.length ?? obj.size) - 1);
    h.set("Content-Range", `bytes ${start}-${end}/${obj.size}`);
    h.set("Content-Length", String(end - start + 1));
    return new Response(obj.body, { status: 206, headers: h });
  }
  h.set("Content-Length", String(obj.size));
  return new Response(request.method === "HEAD" ? null : obj.body, { status: 200, headers: h });
}

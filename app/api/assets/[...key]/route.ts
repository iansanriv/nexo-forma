import { env } from "cloudflare:workers";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ key: string[] }> }) {
  const { key } = await context.params;
  if (key.length === 1 && /^photo-[0-9a-f-]{36}$/.test(key[0]) && env.DB) {
    const photo = await env.DB.prepare("SELECT bytes,mime FROM product_photos WHERE id=?").bind(key[0]).first<{ bytes: number[]; mime: string }>();
    if (!photo) return new Response("Not found", { status: 404 });
    return new Response(Uint8Array.from(photo.bytes), { headers: {
      "Content-Type": photo.mime, "X-Content-Type-Options": "nosniff", "Cache-Control": "public, max-age=3600",
    } });
  }
  if (!env.BUCKET) return new Response("Storage unavailable", { status: 503 });
  const object = await env.BUCKET.get(key.join("/"));
  if (!object) return new Response("Not found", { status: 404 });
  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set("ETag", object.httpEtag);
  headers.set("Cache-Control", "public, max-age=3600");
  return new Response(object.body, { headers });
}

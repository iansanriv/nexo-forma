import { env } from "cloudflare:workers";

export const dynamic = "force-dynamic";

function bytesToHex(bytes: Uint8Array) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function verifySignature(payload: string, header: string, secret: string) {
  const pairs = header.split(",").map((part) => part.split("=", 2));
  const timestamp = pairs.find(([key]) => key === "t")?.[1];
  const signatures = pairs.filter(([key]) => key === "v1").map(([, value]) => value);
  if (!timestamp || !signatures.length || Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const digest = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${timestamp}.${payload}`));
  const expected = bytesToHex(new Uint8Array(digest));
  return signatures.some((signature) => signature.length === expected.length && signature === expected);
}

export async function POST(request: Request) {
  if (!env.DB || !env.STRIPE_WEBHOOK_SECRET) return new Response("Webhook unavailable", { status: 503 });
  const payload = await request.text();
  const signature = request.headers.get("stripe-signature") || "";
  if (!await verifySignature(payload, signature, env.STRIPE_WEBHOOK_SECRET)) return new Response("Invalid signature", { status: 400 });
  const event = JSON.parse(payload) as { id: string; type: string; data: { object: Record<string, unknown> } };
  const alreadyProcessed = await env.DB.prepare("SELECT id FROM payment_events WHERE id=?").bind(event.id).first();
  if (alreadyProcessed) return new Response("ok");
  const session = event.data.object;
  const metadata = (session.metadata || {}) as Record<string, string>;
  const orderId = metadata.order_id || String(session.client_reference_id || "");
  if (!orderId) return new Response("ok");

  if (["checkout.session.completed", "checkout.session.async_payment_succeeded"].includes(event.type)) {
    if (event.type === "checkout.session.completed" && session.payment_status === "unpaid") return new Response("waiting");
    const customer = (session.customer_details || {}) as Record<string, unknown>;
    const shipping = (session.collected_information as { shipping_details?: unknown } | undefined)?.shipping_details || session.shipping_details || null;
    await env.DB.prepare(
      "UPDATE orders SET status='paid', amount_total=?, currency=?, stripe_payment_intent_id=?, customer_email=?, shipping_address_json=?, paid_at=? WHERE id=? AND status='pending' AND payment_provider='stripe'",
    ).bind(
      Number(session.amount_total || 0),
      String(session.currency || "usd"),
      String(session.payment_intent || "") || null,
      String(customer.email || "") || null,
      shipping ? JSON.stringify(shipping) : null,
      Date.now(),
      orderId,
    ).run();
  }

  if (["checkout.session.expired", "checkout.session.async_payment_failed"].includes(event.type)) {
    const changed = await env.DB.prepare("UPDATE orders SET status=? WHERE id=? AND status='pending' AND payment_provider='stripe' RETURNING id")
      .bind(event.type.endsWith("failed") ? "failed" : "expired", orderId).first<{ id: string }>();
    if (changed) {
      const items = await env.DB.prepare("SELECT variant_id, quantity FROM order_items WHERE order_id=?").bind(orderId).all<{ variant_id: string; quantity: number }>();
      if (items.results.length) await env.DB.batch(items.results.map((item) => env.DB.prepare("UPDATE product_variants SET stock=stock+? WHERE id=?").bind(item.quantity, item.variant_id)));
    }
  }
  await env.DB.prepare("INSERT OR IGNORE INTO payment_events (id,event_type,order_id,processed_at) VALUES (?,?,?,?)")
    .bind(event.id, event.type, orderId, Date.now()).run();
  return new Response("ok");
}

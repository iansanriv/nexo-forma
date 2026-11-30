import { env } from "cloudflare:workers";
import { jsonError } from "@/lib/commerce";
import { createPayPalOrder, paypalConfigured, paypalEnvironment } from "@/lib/paypal";

export const dynamic = "force-dynamic";

type CheckoutBody = { variantId?: string; quantity?: number; fulfillmentMethod?: "shipping" | "pickup"; paymentMethod?: "stripe" | "paypal" };

async function stripeRequest(path: string, body: URLSearchParams) {
  const secret = env.STRIPE_SECRET_KEY;
  if (!secret) throw new Error("Stripe test mode is not configured.");
  const response = await fetch(`https://api.stripe.com/v1/${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  const payload = await response.json<Record<string, unknown>>();
  if (!response.ok) throw new Error(String((payload.error as { message?: string } | undefined)?.message || "Stripe rejected checkout."));
  return payload;
}

export async function POST(request: Request) {
  if (!env.DB) return jsonError("The product database is unavailable.", 503);
  let body: CheckoutBody;
  try { body = await request.json<CheckoutBody>(); } catch { return jsonError("Invalid checkout request."); }
  const paymentMethod = body.paymentMethod === "paypal" ? "paypal" : "stripe";
  const sandboxHost = new URL(request.url).hostname === "nexo-forma-checkout-sandbox.sanchezriveraian.workers.dev";
  if (paymentMethod === "stripe" && (!env.STRIPE_SECRET_KEY || !env.STRIPE_WEBHOOK_SECRET)) return jsonError("Card checkout is not configured yet.", 503);
  if (paymentMethod === "paypal" && !paypalConfigured()) return jsonError("PayPal checkout is not configured yet.", 503);
  if (sandboxHost && paymentMethod === "stripe" && !/^(sk|rk)_test_/.test(env.STRIPE_SECRET_KEY || "")) return jsonError("Sandbox checkout requires a Stripe test key.", 503);
  if (sandboxHost && paymentMethod === "paypal" && paypalEnvironment() !== "sandbox") return jsonError("Sandbox checkout requires a PayPal sandbox app.", 503);
  const variantId = String(body.variantId || "");
  const quantity = Math.max(1, Math.min(5, Math.floor(Number(body.quantity) || 1)));
  const fulfillment = body.fulfillmentMethod === "pickup" ? "pickup" : "shipping";
  if (!variantId) return jsonError("Choose a product option first.");

  const expiredOrders = await env.DB.prepare("SELECT id FROM orders WHERE status='pending' AND expires_at IS NOT NULL AND expires_at <= ?")
    .bind(Date.now()).all<{ id: string }>();
  for (const expired of expiredOrders.results) {
    const changed = await env.DB.prepare("UPDATE orders SET status='expired' WHERE id=? AND status='pending' AND expires_at <= ? RETURNING id")
      .bind(expired.id,Date.now()).first<{ id: string }>();
    if (changed) {
      const items = await env.DB.prepare("SELECT variant_id,quantity FROM order_items WHERE order_id=?").bind(changed.id).all<{ variant_id: string; quantity: number }>();
      if (items.results.length) await env.DB.batch(items.results.map((item) => env.DB!.prepare("UPDATE product_variants SET stock=stock+? WHERE id=?").bind(item.quantity,item.variant_id)));
    }
  }

  const row = await env.DB.prepare(
    `SELECT v.id, v.name variant_name, v.price_cents, v.stock, p.id product_id, p.name product_name
     FROM product_variants v JOIN products p ON p.id = v.product_id
     WHERE v.id = ? AND v.active = 1 AND p.status = 'active'`,
  ).bind(variantId).first<{ id: string; variant_name: string; price_cents: number; stock: number; product_id: string; product_name: string }>();
  if (!row || row.price_cents <= 0) return jsonError("This product is not available for purchase yet.", 409);
  if (row.stock < quantity) return jsonError("There is not enough stock for that quantity.", 409);

  const reserved = await env.DB.prepare(
    "UPDATE product_variants SET stock = stock - ? WHERE id = ? AND stock >= ? RETURNING id",
  ).bind(quantity, variantId, quantity).first<{ id: string }>();
  if (!reserved) return jsonError("That option just sold out. Refresh and try again.", 409);

  const orderId = crypto.randomUUID();
  const itemId = crypto.randomUUID();
  const subtotal = row.price_cents * quantity;
  let stripeSessionId: string | null = null;
  let paypalOrderId: string | null = null;
  const createdAt = Date.now();
  const expiresAt = createdAt + (paymentMethod === "stripe" ? 32 : 30) * 60 * 1000;
  const paypalCaptureRequestId = paymentMethod === "paypal" ? crypto.randomUUID() : null;
  try {
    await env.DB.batch([
      env.DB.prepare("INSERT INTO orders (id,status,amount_subtotal,amount_total,fulfillment_method,created_at,payment_provider,payment_environment,expires_at,paypal_capture_request_id) VALUES (?,'pending',?,?,?,?,?,?,?,?)")
        .bind(orderId, subtotal, subtotal, fulfillment, createdAt, paymentMethod, paymentMethod === "paypal" ? paypalEnvironment() : /^(sk|rk)_test_/.test(env.STRIPE_SECRET_KEY || "") ? "sandbox" : "live", expiresAt, paypalCaptureRequestId),
      env.DB.prepare("INSERT INTO order_items (id,order_id,product_id,variant_id,product_name,variant_name,unit_price_cents,quantity) VALUES (?,?,?,?,?,?,?,?)")
        .bind(itemId, orderId, row.product_id, row.id, row.product_name, row.variant_name, row.price_cents, quantity),
    ]);
    const origin = new URL(request.url).origin;
    if (paymentMethod === "paypal") {
      const result = await createPayPalOrder({
        orderId,
        productId: row.product_id,
        productName: row.product_name,
        variantName: row.variant_name,
        quantity,
        priceCents: row.price_cents,
        currency: env.STORE_CURRENCY || "usd",
        fulfillment,
        origin,
      });
      paypalOrderId = result.id;
      await env.DB.prepare("UPDATE orders SET paypal_order_id=? WHERE id=?").bind(paypalOrderId,orderId).run();
      return Response.json({ url: result.approvalUrl });
    }
    const params = new URLSearchParams({
      mode: "payment",
      "allowed_payment_method_types[0]": "card",
      success_url: `${origin}/shop?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/shop?checkout=canceled`,
      client_reference_id: orderId,
      "metadata[order_id]": orderId,
      "metadata[fulfillment_method]": fulfillment,
      "line_items[0][quantity]": String(quantity),
      "line_items[0][price_data][currency]": env.STORE_CURRENCY || "usd",
      "line_items[0][price_data][unit_amount]": String(row.price_cents),
      "line_items[0][price_data][product_data][name]": `${row.product_name} — ${row.variant_name}`,
      expires_at: String(Math.floor(Date.now() / 1000) + 1860),
    });
    if (fulfillment === "shipping") params.set("shipping_address_collection[allowed_countries][0]", "US");
    const session = await stripeRequest("checkout/sessions", params);
    stripeSessionId = String(session.id || "");
    const checkoutUrl = String(session.url || "");
    if (!stripeSessionId || !checkoutUrl) throw new Error("Stripe did not return a checkout URL.");
    await env.DB.prepare("UPDATE orders SET stripe_session_id = ? WHERE id = ?").bind(stripeSessionId, orderId).run();
    return Response.json({ url: checkoutUrl });
  } catch (error) {
    console.error(error);
    if (stripeSessionId) {
      try { await stripeRequest(`checkout/sessions/${encodeURIComponent(stripeSessionId)}/expire`, new URLSearchParams()); } catch {}
    }
    if (paypalOrderId) {
      try { await env.DB.prepare("UPDATE orders SET status='failed' WHERE id=? AND status='pending'").bind(orderId).run(); } catch {}
    }
    await env.DB.batch([
      env.DB.prepare("UPDATE product_variants SET stock = stock + ? WHERE id = ?").bind(quantity, variantId),
      env.DB.prepare("UPDATE orders SET status = 'failed' WHERE id = ? AND status = 'pending'").bind(orderId),
    ]);
    return jsonError("Checkout could not be started. Please try again.", 503);
  }
}

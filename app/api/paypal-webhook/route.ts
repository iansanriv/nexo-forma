import { env } from "cloudflare:workers";
import { capturePayPalOrder, releasePendingPayPalOrder } from "@/lib/paypal-orders";
import { verifyPayPalWebhook } from "@/lib/paypal";

export const dynamic = "force-dynamic";

type PayPalEvent = {
  id: string;
  event_type: string;
  resource: {
    id?: string;
    status?: string;
    supplementary_data?: { related_ids?: { order_id?: string } };
  };
};

export async function POST(request: Request) {
  if (!env.DB || !env.PAYPAL_WEBHOOK_ID) return new Response("PayPal webhook unavailable", { status: 503 });
  const raw = await request.text();
  let event: PayPalEvent;
  try { event = JSON.parse(raw) as PayPalEvent; } catch { return new Response("Invalid event", { status: 400 }); }
  try {
    if (!await verifyPayPalWebhook(request, event)) return new Response("Invalid PayPal signature", { status: 400 });
    if (!event.id || !event.event_type) return new Response("Invalid event", { status: 400 });
    const eventKey = `paypal:${event.id}`;
    const processed = await env.DB.prepare("SELECT id FROM payment_events WHERE id=?").bind(eventKey).first();
    if (processed) return new Response("ok");

    const resource = event.resource || {};
    const paypalOrderId = event.event_type.startsWith("CHECKOUT.ORDER.")
      ? resource.id
      : resource.supplementary_data?.related_ids?.order_id;
    let orderId: string | null = null;
    if (paypalOrderId) {
      const order = await env.DB.prepare("SELECT id FROM orders WHERE paypal_order_id=? AND payment_provider='paypal'").bind(paypalOrderId).first<{ id: string }>();
      orderId = order?.id || null;
    }

    if (event.event_type === "CHECKOUT.ORDER.APPROVED" && paypalOrderId && orderId) {
      await capturePayPalOrder(env.DB, paypalOrderId);
    } else if (["CHECKOUT.ORDER.VOIDED", "PAYMENT.CAPTURE.DENIED"].includes(event.event_type) && paypalOrderId) {
      await releasePendingPayPalOrder(env.DB, paypalOrderId, "failed");
    } else if (event.event_type === "PAYMENT.CAPTURE.REFUNDED" && orderId) {
      await env.DB.prepare("UPDATE orders SET status='refunded' WHERE id=? AND status='paid'").bind(orderId).run();
    }

    await env.DB.prepare("INSERT OR IGNORE INTO payment_events (id,event_type,order_id,processed_at) VALUES (?,?,?,?)")
      .bind(eventKey, event.event_type, orderId, Date.now()).run();
    return new Response("ok");
  } catch (error) {
    console.error("PayPal webhook processing failed", error);
    return new Response("PayPal webhook processing failed", { status: 503 });
  }
}

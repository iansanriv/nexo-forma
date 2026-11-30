import { paypalRequest, type PayPalOrder } from "@/lib/paypal";

type PendingOrder = {
  id: string;
  amount_subtotal: number;
  currency: string;
  status: string;
  paypal_capture_request_id: string | null;
};

export async function capturePayPalOrder(db: D1Database, paypalOrderId: string) {
  const order = await db.prepare(
    "SELECT id,amount_subtotal,currency,status,paypal_capture_request_id FROM orders WHERE paypal_order_id=? AND payment_provider='paypal'",
  ).bind(paypalOrderId).first<PendingOrder>();
  if (!order) throw new Error("The PayPal order was not found.");
  if (order.status === "paid") return { orderId: order.id, status: "paid" };
  if (order.status !== "pending") throw new Error("This order is no longer awaiting payment.");

  const captured = await paypalRequest<PayPalOrder>(`/v2/checkout/orders/${encodeURIComponent(paypalOrderId)}/capture`, "POST", {}, order.paypal_capture_request_id || order.id);
  const unit = captured.purchase_units?.[0];
  const capture = unit?.payments?.captures?.[0];
  if (capture?.status !== "COMPLETED" || !capture.id) throw new Error("PayPal has not confirmed this payment yet.");
  const expectedCurrency = order.currency.toUpperCase();
  const paidCurrency = capture.amount?.currency_code?.toUpperCase();
  const paidTotal = Math.round(Number(capture.amount?.value || "NaN") * 100);
  if (paidCurrency !== expectedCurrency || paidTotal !== order.amount_subtotal) {
    throw new Error("The PayPal total did not match the saved order.");
  }

  const updated = await db.prepare(
    "UPDATE orders SET status='paid',amount_total=?,currency=?,paypal_capture_id=?,customer_email=?,shipping_address_json=?,paid_at=? WHERE id=? AND status='pending' RETURNING id",
  ).bind(
    paidTotal,
    paidCurrency.toLowerCase(),
    capture.id,
    captured.payer?.email_address || null,
    unit?.shipping ? JSON.stringify(unit.shipping) : null,
    Date.now(),
    order.id,
  ).first<{ id: string }>();
  if (!updated) {
    const current = await db.prepare("SELECT status FROM orders WHERE id=?").bind(order.id).first<{ status: string }>();
    if (current?.status !== "paid") throw new Error("This order changed while PayPal was confirming payment.");
  }
  return { orderId: order.id, status: "paid" };
}

export async function releasePendingPayPalOrder(db: D1Database, paypalOrderId: string, status: "failed" | "expired" = "failed") {
  const changed = await db.prepare(
    "UPDATE orders SET status=? WHERE paypal_order_id=? AND payment_provider='paypal' AND status='pending' RETURNING id",
  ).bind(status, paypalOrderId).first<{ id: string }>();
  if (!changed) return false;
  const items = await db.prepare("SELECT variant_id,quantity FROM order_items WHERE order_id=?").bind(changed.id).all<{ variant_id: string; quantity: number }>();
  if (items.results.length) {
    await db.batch(items.results.map((item) => db.prepare("UPDATE product_variants SET stock=stock+? WHERE id=?").bind(item.quantity,item.variant_id)));
  }
  return true;
}

import { env } from "cloudflare:workers";

type Rate = { object_id: string; provider: string; servicelevel?: { name?: string }; amount: string; currency: string };
type Quote = { object_id: string; rates: Rate[] };
type Label = { object_id: string; status: string; label_url?: string; tracking_number?: string; tracking_url_provider?: string };
type Shipment = { status: string; provider_shipment_id: string; provider_transaction_id: string | null };
type Order = { shipping_address_json: string | null; customer_email: string | null };
const response = (data: unknown, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });

async function shippo<T>(path: string, token: string, body?: object): Promise<T> {
  const result = await fetch("https://api.goshippo.com/" + path, {
    method: body ? "POST" : "GET",
    headers: { Authorization: "ShippoToken " + token, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!result.ok) throw new Error("Shippo request failed (" + result.status + ").");
  return result.json<T>();
}

export async function manageShipment(request: Request, db: D1Database) {
  const token = env.SHIPPO_API_TOKEN;
  if (!token?.startsWith("shippo_test_")) return response({ error: "Configure a Shippo test API token first." }, 503);
  const form = await request.json<Record<string, unknown>>().catch(() => null);
  if (!form || typeof form.orderId !== "string") return response({ error: "Choose an order." }, 400);
  const id = form.orderId;
  const order = await db.prepare("SELECT shipping_address_json,customer_email FROM orders WHERE id=? AND status='paid' AND fulfillment_method='shipping' AND substr(stripe_session_id,1,8)='cs_test_'").bind(id).first<Order>();
  if (!order) return response({ error: "Test labels require a paid Stripe test order with shipping selected." }, 409);
  const previous = await db.prepare("SELECT status,provider_shipment_id,provider_transaction_id FROM shipments WHERE order_id=?").bind(id).first<Shipment>();
  try {
    if (form.action === "rates") {
      if (previous && previous.status !== "draft") return response({ error: "A label has already been requested for this order." }, 409);
      const dimensions = ["length", "width", "height", "weight"].map(key => Number(form[key]));
      if (dimensions.some(value => !Number.isFinite(value) || value <= 0 || value > 150)) return response({ error: "Enter positive parcel dimensions and weight." }, 400);
      const from = JSON.parse(env.SHIPPO_FROM_ADDRESS || "null");
      if (!from?.street1 || !from?.zip || !from?.country) return response({ error: "Configure the Shippo sender address first." }, 503);
      const destination = JSON.parse(order.shipping_address_json || "null");
      const address = destination?.address;
      if (!address?.line1 || !address?.postal_code || !address?.country) return response({ error: "This order has no complete shipping address." }, 409);
      const [length, width, height, weight] = dimensions;
      const quote = await shippo<Quote>("shipments/", token, {
        address_from: from,
        address_to: { name: destination.name, street1: address.line1, street2: address.line2 || "", city: address.city, state: address.state, zip: address.postal_code, country: address.country, email: order.customer_email },
        parcels: [{ length, width, height, weight, distance_unit: "in", mass_unit: "lb" }],
        async: false,
      });
      await db.prepare("INSERT INTO shipments (id,order_id,status,provider_shipment_id,created_at,updated_at) VALUES (?,?,'draft',?,?,?) ON CONFLICT(order_id) DO UPDATE SET provider_shipment_id=excluded.provider_shipment_id,updated_at=excluded.updated_at WHERE shipments.status='draft'").bind(crypto.randomUUID(),id,quote.object_id,Date.now(),Date.now()).run();
      return response({ rates: quote.rates || [] });
    }
    if (form.action !== "label" || !previous) return response({ error: "Get rates before requesting a label." }, 400);
    let label: Label;
    let selected: Rate | undefined;
    if (previous.provider_transaction_id) {
      label = await shippo<Label>("transactions/" + encodeURIComponent(previous.provider_transaction_id) + "/", token);
    } else {
      if (previous.status !== "draft") return response({ error: "A label request may already exist. Check Shippo before trying again." }, 409);
      const quote = await shippo<Quote>("shipments/" + encodeURIComponent(previous.provider_shipment_id) + "/", token);
      selected = quote.rates?.find(rate => rate.object_id === form.rateId);
      if (!selected) return response({ error: "Select a rate from this order’s current quote." }, 400);
      const locked = await db.prepare("UPDATE shipments SET status='creating',carrier=?,service=?,rate_amount_cents=?,updated_at=? WHERE order_id=? AND status='draft' AND provider_shipment_id=? RETURNING id")
        .bind(selected.provider,selected.servicelevel?.name || null,Math.round(Number(selected.amount)*100),Date.now(),id,previous.provider_shipment_id).first();
      if (!locked) return response({ error: "The shipment changed. Reload the order." }, 409);
      label = await shippo<Label>("transactions/", token, { rate: selected.object_id, label_file_type: "PDF", async: false, metadata: id });
    }
    const safeUrl = (url?: string) => url && URL.canParse(url) && new URL(url).protocol === "https:" ? url : null;
    const url = safeUrl(label.label_url);
    await db.prepare("UPDATE shipments SET status=?,provider_transaction_id=?,label_url=?,tracking_number=?,tracking_url=?,updated_at=? WHERE order_id=?")
      .bind(label.status === "SUCCESS" && url ? "test_label" : "requested",label.object_id,url,label.tracking_number || null,safeUrl(label.tracking_url_provider),Date.now(),id).run();
    return response({ labelUrl: url, trackingNumber: label.tracking_number, status: label.status });
  } catch {
    return response({ error: "Shippo could not complete the request. Check the sandbox and sender configuration. For a label request, check Shippo before retrying." }, 502);
  }
}

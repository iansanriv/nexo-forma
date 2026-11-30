import { env } from "cloudflare:workers";

type PayPalLink = { rel?: string; href?: string };
type PayPalOrder = {
  id?: string;
  status?: string;
  links?: PayPalLink[];
  payer?: { email_address?: string };
  purchase_units?: Array<{
    custom_id?: string;
    reference_id?: string;
    shipping?: unknown;
    amount?: { currency_code?: string; value?: string };
    payments?: { captures?: Array<{ id?: string; status?: string; amount?: { currency_code?: string; value?: string } }> };
  }>;
};

export function paypalEnvironment(): "sandbox" | "live" {
  return env.PAYPAL_ENVIRONMENT === "sandbox" ? "sandbox" : "live";
}

export function paypalConfigured() {
  return Boolean(env.PAYPAL_CLIENT_ID && env.PAYPAL_CLIENT_SECRET && env.PAYPAL_WEBHOOK_ID);
}

function apiRoot() {
  return paypalEnvironment() === "live" ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com";
}

export async function paypalAccessToken() {
  const clientId = env.PAYPAL_CLIENT_ID;
  const clientSecret = env.PAYPAL_CLIENT_SECRET;
  if (!clientId || !clientSecret) throw new Error("PayPal is not configured.");
  const response = await fetch(`${apiRoot()}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${btoa(`${clientId}:${clientSecret}`)}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
  });
  if (!response.ok) throw new Error("PayPal authentication failed.");
  const body = await response.json<{ access_token?: string }>();
  if (!body.access_token) throw new Error("PayPal did not issue an access token.");
  return body.access_token;
}

export async function paypalRequest<T>(path: string, method: "GET" | "POST", body?: object, requestId?: string) {
  const accessToken = await paypalAccessToken();
  const headers: Record<string, string> = { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" };
  if (requestId) headers["PayPal-Request-Id"] = requestId;
  const response = await fetch(`${apiRoot()}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const payload = await response.json<T & { message?: string }>().catch(() => null);
  if (!response.ok || !payload) throw new Error("PayPal could not complete the payment request.");
  return payload;
}

export async function createPayPalOrder(args: {
  orderId: string;
  productId: string;
  productName: string;
  variantName: string;
  quantity: number;
  priceCents: number;
  currency: string;
  fulfillment: "shipping" | "pickup";
  origin: string;
}) {
  const currency = args.currency.toUpperCase();
  const value = (args.priceCents * args.quantity / 100).toFixed(2);
  const payload = await paypalRequest<PayPalOrder>("/v2/checkout/orders", "POST", {
    intent: "CAPTURE",
    purchase_units: [{
      reference_id: args.orderId,
      custom_id: args.orderId,
      description: `${args.productName} — ${args.variantName}`,
      amount: {
        currency_code: currency,
        value,
        breakdown: { item_total: { currency_code: currency, value } },
      },
      items: [{
        name: `${args.productName} — ${args.variantName}`.slice(0, 127),
        sku: args.productId.slice(0, 127),
        quantity: String(args.quantity),
        unit_amount: { currency_code: currency, value: (args.priceCents / 100).toFixed(2) },
      }],
    }],
    application_context: {
      brand_name: "Nexo Forma",
      user_action: "PAY_NOW",
      return_url: `${args.origin}/shop?checkout=paypal-return`,
      cancel_url: `${args.origin}/shop?checkout=paypal-canceled`,
      shipping_preference: args.fulfillment === "shipping" ? "GET_FROM_FILE" : "NO_SHIPPING",
    },
  }, args.orderId);
  const approvalUrl = payload.links?.find((link) => link.rel === "payer-action")?.href ||
    payload.links?.find((link) => link.rel === "approve")?.href;
  if (!payload.id || !approvalUrl) throw new Error("PayPal did not return an approval link.");
  return { id: payload.id, approvalUrl };
}

export async function verifyPayPalWebhook(request: Request, event: unknown) {
  const webhookId = env.PAYPAL_WEBHOOK_ID;
  if (!webhookId) return false;
  const value = (header: string) => request.headers.get(header) || "";
  const result = await paypalRequest<{ verification_status?: string }>(
    "/v1/notifications/verify-webhook-signature",
    "POST",
    {
      auth_algo: value("paypal-auth-algo"),
      cert_url: value("paypal-cert-url"),
      transmission_id: value("paypal-transmission-id"),
      transmission_sig: value("paypal-transmission-sig"),
      transmission_time: value("paypal-transmission-time"),
      webhook_id: webhookId,
      webhook_event: event,
    },
  );
  return result.verification_status === "SUCCESS";
}

export type { PayPalOrder };

import { env } from "cloudflare:workers";
import { capturePayPalOrder } from "@/lib/paypal-orders";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!env.DB) return Response.json({ error: "The order database is unavailable." }, { status: 503 });
  const body = await request.json<{ token?: string }>().catch(() => null);
  const token = String(body?.token || "");
  if (!/^[A-Za-z0-9_-]{8,80}$/.test(token)) return Response.json({ error: "The PayPal order could not be verified." }, { status: 400 });
  try {
    const result = await capturePayPalOrder(env.DB, token);
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("PayPal capture failed", error);
    return Response.json({ error: error instanceof Error ? error.message : "PayPal could not confirm payment." }, { status: 409 });
  }
}

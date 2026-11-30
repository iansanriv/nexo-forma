import { env } from "cloudflare:workers";
import { paypalConfigured } from "@/lib/paypal";

export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json({
    stripe: Boolean(env.STRIPE_SECRET_KEY && env.STRIPE_WEBHOOK_SECRET),
    paypal: paypalConfigured(),
  }, { headers: { "Cache-Control": "no-store" } });
}

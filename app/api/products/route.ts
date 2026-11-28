import { jsonError, listPublicProducts } from "@/lib/commerce";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return Response.json({ products: await listPublicProducts() }, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error(error);
    return jsonError("Products are temporarily unavailable.", 503);
  }
}

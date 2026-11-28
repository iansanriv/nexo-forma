import { env } from "cloudflare:workers";

export type PublicProduct = {
  id: string;
  slug: string;
  name: string;
  description: string;
  status: "preview" | "active";
  imageUrl: string | null;
  variants: Array<{ id: string; name: string; priceCents: number; stock: number }>;
};

function requireDb(): D1Database {
  if (!env.DB) throw new Error("The product database is not configured.");
  return env.DB;
}

export async function listPublicProducts(): Promise<PublicProduct[]> {
  const db = requireDb();
  const products = await db.prepare(
    "SELECT id, slug, name, description, status, image_key FROM products WHERE status IN ('preview','active') ORDER BY created_at DESC",
  ).all<{ id: string; slug: string; name: string; description: string; status: "preview" | "active"; image_key: string | null }>();
  const variants = await db.prepare(
    "SELECT id, product_id, name, price_cents, stock FROM product_variants WHERE active = 1 ORDER BY created_at",
  ).all<{ id: string; product_id: string; name: string; price_cents: number; stock: number }>();
  const result = products.results.map((product) => ({
    id: product.id,
    slug: product.slug,
    name: product.name,
    description: product.description,
    status: product.status,
    imageUrl: product.image_key ? `/api/assets/${encodeURIComponent(product.image_key)}` : null,
    variants: variants.results.filter((variant) => variant.product_id === product.id).map((variant) => ({
      id: variant.id,
      name: variant.name,
      priceCents: variant.price_cents,
      stock: variant.stock,
    })),
  }));
  if (result.length) return result;
  return [{
    id: "park-display-preview",
    slug: "park-display",
    name: "Park Display",
    description: "For the days between adventures. Final hardware, pricing, and availability are still in development.",
    status: "preview",
    imageUrl: null,
    variants: [{ id: "park-display-preview-standard", name: "First edition", priceCents: 0, stock: 0 }],
  }];
}

export function jsonError(message: string, status = 400) {
  return Response.json({ error: message }, { status });
}

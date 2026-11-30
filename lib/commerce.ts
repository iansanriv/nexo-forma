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

const conceptProducts: Array<Pick<PublicProduct, "id" | "slug" | "name" | "description"> & { aliases: string[] }> = [
  { id: "concept-weather-display", slug: "weather-display", name: "Weather Display", description: "A 64×32 LED weather window with a live clock, changing scenery, and local conditions. The working display program is being fitted with its printed enclosure.", aliases: ["weather display", "weather window", "a little weather window"] },
  { id: "concept-park-display", slug: "park-display", name: "Park Day", description: "A trip countdown with pixel fireworks, then ride waits and park-day details. Hardware and availability are still in development.", aliases: ["park display", "park day", "park day display"] },
  { id: "concept-sports-fan", slug: "sports-fan", name: "Sports Fan", description: "A team-color scoreboard concept for NBA, MLB, and NFL fans. Live data and licensing are still being evaluated.", aliases: ["sports fan", "sports fan display", "sports scoreboard"] },
  { id: "concept-chicago-trains", slug: "chicago-trains", name: "Chicago Trains", description: "A station-inspired 64×32 arrival board concept. Real CTA predictions require an approved Train Tracker key.", aliases: ["chicago trains", "chicago train display", "cta train display"] },
  { id: "concept-airport-board", slug: "airport-flight-board", name: "Airport Flight Board", description: "Choose an airport and follow sample arrivals or departures on a compact flight-board display. A licensed live data source is not connected.", aliases: ["airport", "airport flight board", "flight tracker", "flight display"] },
  { id: "concept-coastal-cam", slug: "coastal-live-cam", name: "Coastal Live Cam", description: "A small glance at surf and coastal conditions. Camera access, data costs, and the display design are still being explored.", aliases: ["coastal live cams", "coastal live cam", "live cam"] },
  { id: "concept-printed-lamp", slug: "printed-lamp", name: "Printed Lamps", description: "Original 3D-printed lighting ideas for a warm, colorful desk or room. No finished lamp is listed yet.", aliases: ["printed lamps", "printed lamp", "lamp"] },
  { id: "concept-controller-holder", slug: "controller-holder", name: "Controller Holders", description: "Original 3D-printed holders shaped around practical everyday use. Specific designs and fit are still being developed.", aliases: ["controller holders", "controller holder"] },
];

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
  const normalized = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const claimed = new Set<string>();
  const lineup = conceptProducts.map((concept) => {
    const match = result.find((product) => !claimed.has(product.id) &&
      (concept.aliases.includes(normalized(product.slug)) || concept.aliases.includes(normalized(product.name))));
    if (match) {
      claimed.add(match.id);
      return match;
    }
    return {
      id: concept.id,
      slug: concept.slug,
      name: concept.name,
      description: concept.description,
      status: "preview" as const,
      imageUrl: null,
      variants: [],
    };
  });
  return [...lineup, ...result.filter((product) => !claimed.has(product.id))];
}

export function jsonError(message: string, status = 400) {
  return Response.json({ error: message }, { status });
}

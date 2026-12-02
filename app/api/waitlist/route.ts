import { env } from "cloudflare:workers";

const interests = new Set(["weather-display", "park-display", "sports-fan", "chicago-trains",
  "airport-flight-board", "coastal-live-cam", "printed-lamp", "controller-holder"]);
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

async function hash(token: string) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, "0")).join("");
}

export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin ||
      !request.headers.get("content-type")?.startsWith("application/json")) return reply({ error: "Invalid request." }, 403);
  if (!env.DB) return reply({ error: "Please try again later." }, 503);
  const data = await request.json().catch(() => null);
  if (!data || typeof data !== "object") return reply({ error: "Invalid form." }, 400);
  if (data.action === "remove") {
    if (typeof data.token !== "string" || data.token.length !== 36) return reply({ error: "Invalid removal link." }, 400);
    await env.DB.prepare("DELETE FROM waitlist WHERE removal_hash = ?").bind(await hash(data.token)).run();
    return reply({ ok: true });
  }
  const email = typeof data.email === "string" ? data.email.trim().toLowerCase() : "";
  const name = typeof data.firstName === "string" ? data.firstName.trim() : "";
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || name.length > 80 ||
      data.consent !== true || !Array.isArray(data.interests) || data.interests.length > interests.size ||
      !data.interests.every((item: unknown) => typeof item === "string" && interests.has(item))) {
    return reply({ error: "Check your email, interests and consent." }, 400);
  }
  const source = typeof data.source === "string" && /^[\w.-]{1,64}$/.test(data.source) ? data.source : "direct";
  const token = crypto.randomUUID();
  await env.DB.prepare(`INSERT INTO waitlist(email, first_name, interests, source, removal_hash)
    VALUES(?,?,?,?,?) ON CONFLICT(email) DO NOTHING`).bind(email, name, [...new Set(data.interests)].join(", "), source, await hash(token)).run();
  // Always return a fresh token. Only the initial signup's token can remove the entry.
  return reply({ ok: true, token });
}

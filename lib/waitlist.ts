export const WAITLIST_INTERESTS = [
  { id: "weather-display", name: "Weather Display" },
  { id: "park-display", name: "Park Day" },
  { id: "sports-fan", name: "Sports Fan" },
  { id: "chicago-trains", name: "Chicago Trains" },
  { id: "airport-flight-board", name: "Flight Board" },
  { id: "coastal-live-cam", name: "Coastal Live Cam" },
  { id: "printed-lamp", name: "Printed Lamps" },
  { id: "controller-holder", name: "Controller Holders" },
] as const;
export const WAITLIST_CONSENT = "2026-12-02-v1";
export const WAITLIST_CONSENT_TEXT = "Email me Nexo Forma product and launch updates. I can leave the list at any time.";
const ids = new Set<string>(WAITLIST_INTERESTS.map(item => item.id));
export type WaitlistEntry = { id: string; email: string; name: string; interests_json: string; source: string; campaign: string; consent_version: string; consented_at: number; created_at: number; removal_token: string };
export function validateSignup(body: Record<string, unknown>) {
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (email.length > 254 || !/^[^\s@<>(),;:]+@[^\s@<>(),;:]+\.[^\s@<>(),;:]+$/.test(email)) throw new Error("Please enter a valid email address.");
  if (name.length > 80 || /[\x00-\x1f\x7f]/.test(name)) throw new Error("Please use a name of 80 characters or fewer.");
  if (body.consent !== true) throw new Error("Please agree to receive product and launch updates to join.");
  if (!Array.isArray(body.interests) || body.interests.length > ids.size || body.interests.some(id => typeof id !== "string" || !ids.has(id))) throw new Error("Please choose interests from the list.");
  const source = typeof body.source === "string" && /^[a-zA-Z0-9_-]{1,60}$/.test(body.source) ? body.source.toLowerCase() : "website";
  const campaign = typeof body.campaign === "string" && /^[a-zA-Z0-9_-]{1,80}$/.test(body.campaign) ? body.campaign : "";
  return { email, name, interests: [...new Set(body.interests as string[])], source, campaign };
}

// Bound public requests even when Content-Length is omitted.
export async function readWaitlistBody(request: Request): Promise<Record<string, unknown>> {
  if (!request.headers.get("content-type")?.startsWith("application/json")) throw new Error("Please submit the signup form.");
  const reader = request.body?.getReader();
  if (!reader) throw new Error("Please complete the signup form.");
  const chunks: Uint8Array[] = [];
  let length = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > 4096) { await reader.cancel(); throw new Error("The form is too large. Please shorten your details."); }
    chunks.push(value);
  }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  let body;
  try { body = JSON.parse(new TextDecoder().decode(bytes)); } catch { throw new Error("Please submit a valid signup form."); }
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error("Please submit a valid signup form.");
  return body;
}

export async function allowWaitlistRequest(db: D1Database, request: Request, action: string) {
  const now = Date.now(), period = 10 * 60 * 1000, bucket = Math.floor(now / period);
  // Cloudflare supplies the client address. Only a short-lived hash is stored.
  const address = request.headers.get("cf-connecting-ip") || "local-development";
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${action}:${bucket}:${address}`));
  const key = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
  const result = await db.batch<Record<string, unknown>>([
    db.prepare("DELETE FROM waitlist_rate_limits WHERE expires_at < ?").bind(now),
    db.prepare("INSERT INTO waitlist_rate_limits(key,attempts,expires_at) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET attempts=attempts+1 RETURNING attempts")
      .bind(key, (bucket + 1) * period),
  ]);
  return Number(result[1].results[0]?.attempts || 99) <= (action === "join" ? 10 : 20);
}

function filters(url: URL) {
  const search = (url.searchParams.get("q") || "").trim().slice(0, 100);
  const interest = url.searchParams.get("interest") || "";
  const clauses: string[] = [], values: (string | number)[] = [];
  if (search) { clauses.push("(instr(lower(email),lower(?))>0 OR instr(lower(name),lower(?))>0)"); values.push(search, search); }
  if (ids.has(interest)) { clauses.push("EXISTS (SELECT 1 FROM json_each(interests_json) WHERE value=?)"); values.push(interest); }
  return { clauses, values };
}
const where = (clauses: string[]) => clauses.length ? " WHERE " + clauses.join(" AND ") : "";
export async function listWaitlist(request: Request, db: D1Database) {
  const url = new URL(request.url), { clauses, values } = filters(url);
  const page = Math.max(1, Math.min(100000, Math.floor(Number(url.searchParams.get("page")) || 1)));
  const [entries, matched, totals, counts] = await db.batch<Record<string, unknown>>([
    db.prepare("SELECT id,email,name,interests_json,source,campaign,consented_at,created_at FROM waitlist_entries" + where(clauses) + " ORDER BY created_at DESC,id DESC LIMIT 50 OFFSET ?").bind(...values, (page - 1) * 50),
    db.prepare("SELECT count(*) count FROM waitlist_entries" + where(clauses)).bind(...values),
    db.prepare("SELECT count(*) total,coalesce(sum(created_at>=?),0) recent FROM waitlist_entries").bind(Date.now() - 7 * 86400000),
    db.prepare("SELECT value interest,count(*) count FROM waitlist_entries,json_each(interests_json) GROUP BY value"),
  ]);
  return { entries: entries.results, matched: matched.results[0]?.count || 0, page, pageSize: 50, ...totals.results[0], counts: counts.results, interests: WAITLIST_INTERESTS };
}

// Escape quotes and spreadsheet formulas in every exported cell.
export function csvCell(value: unknown) {
  let text = String(value ?? "");
  if (/^[\s]*[=+\-@\t\r\n]/.test(text)) text = "'" + text;
  return '"' + text.replaceAll('"', '""') + '"';
}
export function waitlistCsv(request: Request, db: D1Database) {
  const url = new URL(request.url), { clauses, values } = filters(url), started = Date.now();
  const encoder = new TextEncoder();
  const names = new Map<string, string>(WAITLIST_INTERESTS.map(item => [item.id, item.name]));
  const stream = new ReadableStream({
    async start(controller) {
      try {
        controller.enqueue(encoder.encode("\uFEFF" + ["Email", "Name", "Interests", "Source", "Campaign", "Joined (UTC)", "Consent version", "Consent text", "Unsubscribe URL"].map(csvCell).join(",") + "\r\n"));
        let last: { created_at: number; id: string } | undefined;
        while (true) {
          const conditions = [...clauses, "created_at <= ?"], bindings: (string | number)[] = [...values, started];
          if (last) { conditions.push("(created_at < ? OR (created_at = ? AND id < ?))"); bindings.push(last.created_at, last.created_at, last.id); }
          const result = await db.prepare("SELECT * FROM waitlist_entries" + where(conditions) + " ORDER BY created_at DESC,id DESC LIMIT 500").bind(...bindings).all<WaitlistEntry>();
          if (!result.results.length) break;
          for (const row of result.results) {
            const interests = (JSON.parse(row.interests_json) as string[]).map(id => names.get(id) || id).join("; ") || "General updates";
            controller.enqueue(encoder.encode([row.email, row.name, interests, row.source, row.campaign, new Date(row.created_at).toISOString(), row.consent_version, WAITLIST_CONSENT_TEXT, `${url.origin}/waitlist?remove=${row.removal_token}`].map(csvCell).join(",") + "\r\n"));
          }
          last = result.results[result.results.length - 1];
          if (result.results.length < 500) break;
        }
        controller.close();
      } catch (error) { controller.error(error); }
    },
  });
  return new Response(stream, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="nexo-forma-waitlist.csv"', "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "X-Robots-Tag": "noindex" } });
}

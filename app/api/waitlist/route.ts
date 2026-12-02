import { env } from "cloudflare:workers";
import { WAITLIST_INTERESTS, WAITLIST_CONSENT, validateSignup, readWaitlistBody, allowWaitlistRequest } from "@/lib/waitlist";

export const dynamic = "force-dynamic";
const respond = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", ...(status === 429 ? { "Retry-After": "600" } : {}) } });
export async function GET() { return respond({ interests: WAITLIST_INTERESTS }); }

async function handle(request: Request, remove = false) {
  if (request.headers.get("origin") !== new URL(request.url).origin) return respond({ error: "Please use the signup form on this website." }, 403);
  let body: Record<string, unknown>;
  try { body = await readWaitlistBody(request); } catch (error) { return respond({ error: (error as Error).message }, 400); }
  if (!remove && body.company) return respond({ ok: true }); // Honeypot: no contact is saved.
  let signup: ReturnType<typeof validateSignup> | undefined;
  if (!remove) {
    try { signup = validateSignup(body); } catch (error) { return respond({ error: (error as Error).message }, 400); }
  } else if (typeof body.token !== "string" || !/^[a-f0-9]{64}$/.test(body.token)) {
    return respond({ error: "This removal link is incomplete. Please open the full link." }, 400);
  }
  const db = env.DB;
  if (!db) return respond({ error: "The waitlist is temporarily unavailable. Please try again shortly." }, 503);
  try {
    if (!await allowWaitlistRequest(db, request, remove ? "remove" : "join")) return respond({ error: "Too many attempts. Please try again in 10 minutes." }, 429);
    if (remove) {
      await db.prepare("DELETE FROM waitlist_entries WHERE removal_token=?").bind(body.token).run();
      return respond({ ok: true });
    }
    const entry = signup!, now = Date.now();
    const token = Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2, "0")).join("");
    const inserted = await db.prepare("INSERT INTO waitlist_entries(id,email,name,interests_json,source,campaign,consent_version,consented_at,created_at,removal_token) VALUES (?,?,?,?,?,?,?,?,?,?) ON CONFLICT(email) DO NOTHING RETURNING id")
      .bind(crypto.randomUUID(), entry.email, entry.name, JSON.stringify(entry.interests), entry.source, entry.campaign, WAITLIST_CONSENT, now, now, token).first();
    // Never reveal an existing subscriber's details or removal link.
    return respond({ ok: true, ...(inserted ? { removalUrl: `/waitlist?remove=${token}` } : {}) });
  } catch {
    console.error("Waitlist storage request failed");
    return respond({ error: "We couldn’t save your request. Please try again in a moment." }, 503);
  }
}
export async function POST(request: Request) { return handle(request); }
export async function DELETE(request: Request) { return handle(request, true); }

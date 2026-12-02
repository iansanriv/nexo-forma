import { env } from "cloudflare:workers";
import { manageShipment } from "@/lib/admin-shipping";
import { listWaitlist, waitlistCsv } from "@/lib/waitlist";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex",
  "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; script-src 'self'; connect-src 'self'; style-src 'self'; img-src 'self' blob:; form-action 'self'; frame-ancestors 'none'" };

async function authorized(request: Request) {
  if (!env.ADMIN_PASSWORD) return false;
  const expected = "Basic " + btoa(String.fromCharCode(...new TextEncoder().encode("admin:" + env.ADMIN_PASSWORD)));
  const digest = (value: string) => crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  const [actual, wanted] = await Promise.all([digest(request.headers.get("authorization") || ""), digest(expected)]);
  let difference = 0;
  const bytes = new Uint8Array(wanted);
  new Uint8Array(actual).forEach((byte, i) => { difference |= byte ^ bytes[i]; });
  return difference === 0;
}
const deny = () => new Response("Store administrator login required.", { status: 401, headers: { ...headers, "WWW-Authenticate": 'Basic realm="Nexo Forma Store Admin", charset="UTF-8"' } });
const json = (body: unknown, status = 200) => Response.json(body, { status, headers });
const page = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Store Admin · Nexo Forma</title>
  <link rel="stylesheet" href="/store-admin.css?v=waitlist-1">
  <script src="/store-admin.js?v=waitlist-1" defer></script>
  <script src="/waitlist-admin.js?v=1" defer></script>
</head>
<body>
  <aside class="sidebar">
    <div class="brand"><img src="/images/nexo-forma-logo-transparent.png" alt="" width="36" height="36"><div><strong>Nexo Forma</strong><span>Store admin</span></div></div>
    <nav aria-label="Admin sections">
      <button type="button" data-view="catalog" aria-controls="catalog" aria-pressed="true">Products</button>
      <button type="button" data-view="order-panel" aria-controls="order-panel" aria-pressed="false">Orders</button>
      <button type="button" data-view="waitlist-panel" aria-controls="waitlist-panel" aria-pressed="false">Waitlist</button>
    </nav>
    <a class="store-link" href="/shop">View storefront</a>
  </aside>
  <main>
    <header class="page-header"><div><p class="eyebrow">NEXO FORMA</p><h1 id="view-title">Products</h1></div><p id="status" role="status"></p></header>
    <div class="stats" aria-label="Store summary">
      <div><span>Products</span><strong id="product-count">—</strong></div>
      <div><span>Available units</span><strong id="stock-count">—</strong></div>
      <div><span>Paid in recent orders</span><strong id="paid-count">—</strong></div>
    </div>
    <section id="catalog" class="catalog" aria-label="Products">
      <div class="panel product-list">
        <header><h2>Catalog</h2><button type="button" id="new-product" class="secondary">+ New product</button></header>
        <label class="search">Search products <input id="product-search" type="search" placeholder="Find by name"></label>
        <div id="product-list"></div>
      </div>
      <div class="panel editor">
        <h2 id="editor-title">New product</h2>
        <form id="product">
          <input type="hidden" name="id">
          <label>Name <input name="name" required maxlength="100"></label>
          <label>Description <textarea name="description" maxlength="2000"></textarea></label>
          <div class="field-grid">
            <label>Listing status <select name="status"><option value="preview">Preview</option><option value="active">Active</option><option value="hidden">Hidden</option></select></label>
            <label>Option name <input name="variant" required maxlength="80" value="Standard"></label>
            <label>Price (USD) <input name="price" type="number" min="0" max="10000" step="0.01" required value="0"></label>
            <label>Stock adjustment <input name="stockDelta" type="number" step="1" min="-10000" max="10000" required value="0"></label>
          </div>
          <p id="stock" class="muted"></p>
          <div class="photo-field">
            <img id="photo" hidden alt="Current product photo">
            <label>Product photo <input type="file" name="photo" accept="image/jpeg,image/png,image/webp"><small id="photo-note">JPEG, PNG or WebP · Up to 500 KB</small></label>
          </div>
          <button class="primary">Save product</button>
        </form>
      </div>
    </section>
    <section id="order-panel" class="panel" hidden>
      <header class="order-header"><h2>Recent orders</h2><div class="order-tools">
        <label>Status <select id="order-filter"><option value="">All orders</option><option value="paid">Paid</option><option value="pending">Pending</option><option value="expired">Expired</option><option value="failed">Failed</option></select></label>
        <button type="button" id="refresh-orders" class="secondary">Refresh</button>
      </div></header>
      <div id="orders"></div>
    </section>
    <section id="waitlist-panel" hidden aria-label="Waitlist">
      <div class="panel waitlist-overview">
        <header><div><h2>People waiting for the first drop</h2><p class="muted">Signups are saved here. Emails are not sent automatically.</p></div><a class="secondary" href="/waitlist" target="_blank" rel="noopener">Open signup page ↗</a></header>
        <div class="waitlist-counts"><p><strong id="waitlist-total">—</strong><span>Total signups</span></p><p><strong id="waitlist-recent">—</strong><span>Joined in the last 7 days</span></p></div>
        <div id="waitlist-interest-counts" class="waitlist-interest-counts" aria-label="Product interest totals"></div>
      </div>
      <div class="panel">
        <form id="waitlist-filters" class="waitlist-filters">
          <label>Search signups<input id="waitlist-search" type="search" placeholder="Email or name" maxlength="100"></label>
          <label>Product interest<select id="waitlist-interest"><option value="">All interests</option></select></label>
          <button class="secondary" type="submit">Search / refresh</button>
          <a id="waitlist-export" class="secondary" href="/admin?waitlist=csv">Download CSV</a>
        </form>
        <p id="waitlist-status" role="status" class="muted"></p>
        <div class="waitlist-table-wrap"><table class="waitlist-table"><thead><tr><th scope="col">Person</th><th scope="col">Interested in</th><th scope="col">Found us through</th><th scope="col">Joined</th></tr></thead><tbody id="waitlist-rows"></tbody></table></div>
        <div class="waitlist-pagination"><button type="button" id="waitlist-prev" class="secondary" disabled>Previous</button><span id="waitlist-page"></span><button type="button" id="waitlist-next" class="secondary" disabled>Next</button></div>
        <p class="muted">The CSV follows your filters and includes consent details and a personal unsubscribe link for each person. Include that link in any product or launch emails. Addresses have not been email verified.</p>
      </div>
    </section>
  </main>
</body></html>`;

export async function GET(request: Request) {
  if (!await authorized(request)) return deny();
  const waitlist = new URL(request.url).searchParams.get("waitlist");
  if (waitlist) {
    if (!env.DB) return json({ error: "Database unavailable." }, 503);
    try { return waitlist === "csv" ? waitlistCsv(request, env.DB) : json(await listWaitlist(request, env.DB)); }
    catch { return json({ error: "The waitlist could not be loaded. Please try again." }, 503); }
  }
  if (new URL(request.url).searchParams.get("data") !== "1") {
    return new Response(page, { headers: { ...headers, "Content-Type": "text/html; charset=utf-8" } });
  }
  if (!env.DB) return json({ error: "Database unavailable." }, 503);
  const [products, variants, orders, items, shipments] = await env.DB.batch([
    env.DB.prepare("SELECT id,name,description,status,image_key FROM products ORDER BY name"),
    env.DB.prepare("SELECT id,product_id,name,price_cents,stock FROM product_variants ORDER BY created_at,id"),
    env.DB.prepare("SELECT id,status,amount_total,currency,created_at,customer_email,fulfillment_method,shipping_address_json,payment_provider,payment_environment='sandbox' AS is_test FROM orders ORDER BY created_at DESC LIMIT 50"),
    env.DB.prepare("SELECT order_id,product_name,variant_name,quantity FROM order_items WHERE order_id IN (SELECT id FROM orders ORDER BY created_at DESC LIMIT 50)"),
    env.DB.prepare("SELECT order_id,status,label_url,tracking_number FROM shipments WHERE order_id IN (SELECT id FROM orders ORDER BY created_at DESC LIMIT 50)"),
  ]);
  return json({ products: products.results, variants: variants.results, orders: orders.results, items: items.results, shipments: shipments.results });
}

export async function POST(request: Request) {
  if (!await authorized(request)) return deny();
  if (request.headers.get("origin") !== new URL(request.url).origin || request.headers.get("x-store-admin") !== "1") return json({ error: "Invalid request origin." }, 403);
  const db = env.DB;
  if (!db) return json({ error: "Database unavailable." }, 503);
  if (request.headers.get("content-type")?.startsWith("application/json")) return manageShipment(request, db);
  if (Number(request.headers.get("content-length") || 0) > 525000) return json({ error: "Photo is too large." }, 413);
  const form = await request.formData().catch(() => null);
  if (!form) return json({ error: "Invalid product form." }, 400);
  const field = (key: string) => String(form.get(key) || "").trim();
  const existingId = field("id"), name = field("name"), description = field("description");
  const status = field("status"), variant = field("variant"), price = field("price");
  const priceCents = Math.round(Number(price) * 100), delta = Number(field("stockDelta"));
  if (!name || name.length > 100 || description.length > 2000 || !variant || variant.length > 80 ||
      !["preview", "active", "hidden"].includes(status) || !/^\d{1,5}(\.\d{1,2})?$/.test(price) ||
      priceCents > 1000000 || !Number.isInteger(delta) || Math.abs(delta) > 10000 ||
      (!existingId && delta < 0) || (status === "active" && priceCents === 0)) {
    return json({ error: "Check the product fields. Active products need a positive price." }, 400);
  }

  const id = existingId || crypto.randomUUID();
  const previous = existingId ? await db.prepare("SELECT image_key FROM products WHERE id=?").bind(id).first<{ image_key: string | null }>() : null;
  if (existingId && !previous) return json({ error: "Product was not found." }, 404);
  const current = await db.prepare("SELECT id,stock FROM product_variants WHERE product_id=? ORDER BY created_at,id LIMIT 1").bind(id).first<{ id: string; stock: number }>();
  if ((current?.stock || 0) + delta < 0) return json({ error: "That adjustment would make available stock negative." }, 409);

  let image = previous?.image_key || null;
  const queries: D1PreparedStatement[] = [];
  const photo = form.get("photo");
  if (photo instanceof File && photo.size) {
    if (photo.size > 500000) return json({ error: "Use a photo under 500 KB." }, 400);
    const buffer = await photo.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    const begins = (signature: number[], offset = 0) => signature.every((value, i) => bytes[offset + i] === value);
    const mime = begins([255,216,255]) ? "image/jpeg" :
      begins([137,80,78,71,13,10,26,10]) ? "image/png" :
      begins([82,73,70,70]) && begins([87,69,66,80],8) ? "image/webp" : null;
    if (!mime) return json({ error: "Upload a JPEG, PNG, or WebP photo." }, 400);
    image = "photo-" + crypto.randomUUID();
    queries.push(db.prepare("INSERT INTO product_photos (id,mime,bytes) VALUES (?,?,?)").bind(image, mime, buffer));
    if (previous?.image_key?.startsWith("photo-")) queries.push(db.prepare("DELETE FROM product_photos WHERE id=?").bind(previous.image_key));
  }
  queries.push(previous
    ? db.prepare("UPDATE products SET name=?,description=?,status=?,image_key=? WHERE id=?").bind(name,description,status,image,id)
    : db.prepare("INSERT INTO products (id,slug,name,description,status,image_key,created_at) VALUES (?,?,?,?,?,?,?)").bind(id,id,name,description,status,image,Date.now()));
  queries.push(current
    ? db.prepare("UPDATE product_variants SET name=?,price_cents=?,stock=stock+? WHERE id=?").bind(variant,priceCents,delta,current.id)
    : db.prepare("INSERT INTO product_variants (id,product_id,name,price_cents,stock,active,created_at) VALUES (?,?,?,?,?,1,?)").bind(crypto.randomUUID(),id,variant,priceCents,delta,Date.now()));
  try {
    await db.batch(queries);
  } catch (error) {
    console.error("Admin product save failed", error);
    return json({ error: "Save failed. Reload the inventory and try again." }, 409);
  }
  return json({ id });
}

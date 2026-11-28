# Nexo Forma store

Nexo Forma is a 3D-printed design and electronics brand with information displays,
lamps, controller holders, and practical accessories. The collection presentation
and Park Display configurator live in `public/`; the existing commerce foundation
runs through Vinext API routes. New collection illustrations are labeled concepts,
not finished products or confirmed inventory.

## Current state

- The Park Display remains in preview mode. No live price or inventory is set.
- Stripe Checkout is implemented but cannot start until a product is activated,
  inventory is loaded, and Stripe test secrets are configured.
- D1 stores products, variants, orders, order items, and processed payment events.
- R2 is reserved for product images, manuals, and firmware downloads.
- The configurator still stores settings in the browser and exports a JSON file.

## Required hosted secrets

- `STRIPE_SECRET_KEY`
- `STRIPE_WEBHOOK_SECRET`
- `STORE_CURRENCY` (normally `usd`)
- `SHIPPING_CENTS`

Do not place real secret values in source control. Configure them through the
Site's runtime environment settings. Stripe should remain in test mode until an
end-to-end order, webhook, inventory release, and refund workflow has passed.

## Commerce flow

1. The browser submits only a variant ID and quantity.
2. The server reads the authoritative price and stock from D1.
3. Stock is atomically reserved before creating Stripe Checkout.
4. Stripe collects payment and shipping information on its hosted page.
5. A signed, idempotent webhook marks the order paid or restores expired stock.

## Local development

Install dependencies with the Sites dependency helper, generate migrations with
`npm run db:generate`, build once, then apply pending migrations to local D1 as
described by the bundled Sites starter. Use `npm run dev` for development and
`npm run build` for a production build.

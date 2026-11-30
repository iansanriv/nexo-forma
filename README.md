# Nexo Forma store

Nexo Forma is a server-backed Cloudflare Worker for the product concept lineup.
The original presentation site and browser-local configurator are preserved in
`public/`; the commerce foundation runs through Vinext API routes.

## Current state

- The public catalog includes the homepage product concepts; they remain previews
  until the hardware, price, photos, and stock are ready.
- Stripe Checkout and PayPal Orders v2 are implemented. Each provider stays hidden
  from checkout until its credentials and signed webhook are configured.
- D1 stores products, variants, orders, order items, and processed payment events.
- R2 is reserved for product images, manuals, and firmware downloads.
- The configurator still stores settings in the browser and exports a JSON file.

## Required hosted secrets

- `STRIPE_SECRET_KEY`
- `STRIPE_WEBHOOK_SECRET`
- `PAYPAL_CLIENT_ID`
- `PAYPAL_CLIENT_SECRET`
- `PAYPAL_WEBHOOK_ID`
- `PAYPAL_ENVIRONMENT` (`sandbox` or `live`)
- `SHIPPO_API_TOKEN`
- `STORE_CURRENCY` (normally `usd`)
- `SHIPPING_CENTS`

Do not place real secret values in source control. Configure them as encrypted
Cloudflare Worker secrets. Use separate PayPal sandbox credentials and webhook
IDs for the sandbox Worker. Keep both payment providers in test mode until an
end-to-end order, webhook, inventory release, and refund workflow has passed.

Shipping-label purchase remains disabled until the ship-from street address,
phone number, measured parcel dimensions, and final parcel weight are known.

## Commerce flow

1. The browser submits only a variant ID and quantity.
2. The server reads the authoritative price and stock from D1.
3. Stock is atomically reserved before creating a Stripe or PayPal checkout.
4. The selected provider collects payment and shipping information on its hosted page.
5. Signed, idempotent webhooks confirm payment or restore expired stock.

PayPal webhook endpoint: `/api/paypal-webhook`. Subscribe the PayPal app to
`CHECKOUT.ORDER.APPROVED`, `CHECKOUT.ORDER.VOIDED`, `PAYMENT.CAPTURE.COMPLETED`,
`PAYMENT.CAPTURE.DENIED`, and `PAYMENT.CAPTURE.REFUNDED`. Set the resulting webhook
ID as `PAYPAL_WEBHOOK_ID`.

## Local development

Install dependencies with the Sites dependency helper, generate migrations with
`npm run db:generate`, build once, then apply pending migrations to local D1 as
described by the bundled Sites starter. Use `npm run dev` for development and
`npm run build` for a production build.

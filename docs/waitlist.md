# Launch waitlist

Share `https://shopnexoforma.com/waitlist` in your video descriptions and social profiles. Add `?utm_source=tiktok` or `?utm_source=youtube` to record where signups came from. Add `&interest=weather-display` to preselect Weather Display.

Visitors enter an email, optionally a first name and product interests, and agree to product and launch updates. Signing up does not place an order or reserve stock. Duplicate emails are saved once. New signups receive a personal removal link on the confirmation screen.

Open `/admin` with your existing admin login and choose **Waitlist**. Search subscribers, filter by product interest, see totals, and download CSV. Contacts are stored in the existing Cloudflare D1 database, `deskworks-db`. No additional paid service is required for collection.

This feature does not send email automatically. Before sending launch messages, export the current list and use a mailing service that supports unsubscribe handling. Each CSV row includes the subscriber's personal unsubscribe URL and consent record. Keep exports private, and do not reuse stale exports after someone leaves the list.

## Deployment

Apply `drizzle/0004_waitlist.sql` before deploying the application: `npx wrangler d1 migrations apply deskworks-db --remote`. Then build with `npm run build` and deploy through the existing GitHub / Cloudflare workflow. No new secret is required.

Local integration checks covered signup, validation, consent, duplicates, concurrent inserts, authenticated admin access, CSV escaping, filtering, rate limits, removal, and rejoining. Existing checkout behavior is unchanged.

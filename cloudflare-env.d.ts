declare namespace Cloudflare {
  interface Env {
    ADMIN_PASSWORD?: string;
    DB?: D1Database;
    BUCKET?: R2Bucket;
    STRIPE_SECRET_KEY?: string;
    STRIPE_WEBHOOK_SECRET?: string;
    SHIPPO_FROM_ADDRESS?: string;
    SHIPPO_API_TOKEN?: string;
    STORE_CURRENCY?: string;
    SHIPPING_CENTS?: string;
  }
}

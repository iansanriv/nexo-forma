import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const waitlistEntries = sqliteTable("waitlist_entries", {
  id: text("id").primaryKey(),
  email: text("email").notNull(),
  name: text("name").notNull().default(""),
  interestsJson: text("interests_json").notNull().default("[]"),
  source: text("source").notNull().default("website"),
  campaign: text("campaign").notNull().default(""),
  consentVersion: text("consent_version").notNull(),
  consentedAt: integer("consented_at", { mode: "timestamp_ms" }).notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  removalToken: text("removal_token").notNull(),
}, (table) => [uniqueIndex("waitlist_entries_email_unique").on(table.email), uniqueIndex("waitlist_entries_removal_unique").on(table.removalToken), index("waitlist_entries_created_idx").on(table.createdAt, table.id)]);

export const waitlistRateLimits = sqliteTable("waitlist_rate_limits", {
  key: text("key").primaryKey(),
  attempts: integer("attempts").notNull().default(1),
  expiresAt: integer("expires_at").notNull(),
}, table => [index("waitlist_rate_expiry_idx").on(table.expiresAt)]);

export const products = sqliteTable("products", {
  id: text("id").primaryKey(),
  slug: text("slug").notNull(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  status: text("status", { enum: ["preview", "active", "hidden"] }).notNull().default("preview"),
  imageKey: text("image_key"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
}, (table) => [uniqueIndex("products_slug_unique").on(table.slug)]);

export const productVariants = sqliteTable("product_variants", {
  id: text("id").primaryKey(),
  productId: text("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  priceCents: integer("price_cents").notNull(),
  stock: integer("stock").notNull().default(0),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
}, (table) => [index("variants_product_idx").on(table.productId)]);

export const orders = sqliteTable("orders", {
  id: text("id").primaryKey(),
  stripeSessionId: text("stripe_session_id"),
  stripePaymentIntentId: text("stripe_payment_intent_id"),
  paypalOrderId: text("paypal_order_id"),
  paypalCaptureId: text("paypal_capture_id"),
  paypalCaptureRequestId: text("paypal_capture_request_id"),
  paymentProvider: text("payment_provider", { enum: ["stripe", "paypal"] }).notNull().default("stripe"),
  paymentEnvironment: text("payment_environment", { enum: ["sandbox", "live"] }).notNull().default("live"),
  expiresAt: integer("expires_at", { mode: "timestamp_ms" }),
  status: text("status", { enum: ["pending", "paid", "expired", "failed", "refunded"] }).notNull().default("pending"),
  amountSubtotal: integer("amount_subtotal").notNull().default(0),
  amountTotal: integer("amount_total").notNull().default(0),
  currency: text("currency").notNull().default("usd"),
  customerEmail: text("customer_email"),
  fulfillmentMethod: text("fulfillment_method", { enum: ["shipping", "pickup"] }).notNull().default("shipping"),
  shippingAddressJson: text("shipping_address_json"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  paidAt: integer("paid_at", { mode: "timestamp_ms" }),
}, (table) => [
  uniqueIndex("orders_stripe_session_unique").on(table.stripeSessionId),
  index("orders_created_idx").on(table.createdAt),
]);

export const orderItems = sqliteTable("order_items", {
  id: text("id").primaryKey(),
  orderId: text("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  productId: text("product_id").notNull(),
  variantId: text("variant_id").notNull(),
  productName: text("product_name").notNull(),
  variantName: text("variant_name").notNull(),
  unitPriceCents: integer("unit_price_cents").notNull(),
  quantity: integer("quantity").notNull(),
}, (table) => [index("order_items_order_idx").on(table.orderId)]);

export const paymentEvents = sqliteTable("payment_events", {
  id: text("id").primaryKey(),
  eventType: text("event_type").notNull(),
  orderId: text("order_id"),
  processedAt: integer("processed_at", { mode: "timestamp_ms" }).notNull(),
});

export const shipments = sqliteTable("shipments", {
  id: text("id").primaryKey(),
  orderId: text("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  provider: text("provider").notNull().default("shippo"),
  providerShipmentId: text("provider_shipment_id"),
  providerTransactionId: text("provider_transaction_id"),
  status: text("status", { enum: ["draft", "rates_ready", "label_purchased", "in_transit", "delivered", "error", "refunded"] }).notNull().default("draft"),
  carrier: text("carrier"),
  service: text("service"),
  rateAmountCents: integer("rate_amount_cents"),
  labelUrl: text("label_url"),
  trackingNumber: text("tracking_number"),
  trackingUrl: text("tracking_url"),
  errorMessage: text("error_message"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
}, (table) => [
  uniqueIndex("shipments_order_unique").on(table.orderId),
  uniqueIndex("shipments_transaction_unique").on(table.providerTransactionId),
  index("shipments_status_idx").on(table.status),
]);

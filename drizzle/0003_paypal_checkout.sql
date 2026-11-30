ALTER TABLE orders ADD COLUMN paypal_order_id text;
ALTER TABLE orders ADD COLUMN paypal_capture_id text;
ALTER TABLE orders ADD COLUMN paypal_capture_request_id text;
ALTER TABLE orders ADD COLUMN payment_provider text NOT NULL DEFAULT 'stripe';
ALTER TABLE orders ADD COLUMN payment_environment text NOT NULL DEFAULT 'live';
ALTER TABLE orders ADD COLUMN expires_at integer;
CREATE UNIQUE INDEX orders_paypal_order_unique ON orders (paypal_order_id);

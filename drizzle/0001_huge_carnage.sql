CREATE TABLE `shipments` (
	`id` text PRIMARY KEY NOT NULL,
	`order_id` text NOT NULL,
	`provider` text DEFAULT 'shippo' NOT NULL,
	`provider_shipment_id` text,
	`provider_transaction_id` text,
	`status` text DEFAULT 'draft' NOT NULL,
	`carrier` text,
	`service` text,
	`rate_amount_cents` integer,
	`label_url` text,
	`tracking_number` text,
	`tracking_url` text,
	`error_message` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `shipments_order_unique` ON `shipments` (`order_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `shipments_transaction_unique` ON `shipments` (`provider_transaction_id`);--> statement-breakpoint
CREATE INDEX `shipments_status_idx` ON `shipments` (`status`);--> statement-breakpoint
ALTER TABLE `orders` ADD `stripe_payment_intent_id` text;--> statement-breakpoint
ALTER TABLE `orders` ADD `currency` text DEFAULT 'usd' NOT NULL;
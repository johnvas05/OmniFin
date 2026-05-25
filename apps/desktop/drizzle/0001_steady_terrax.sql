CREATE TABLE `merchant_mappings` (
	`id` text PRIMARY KEY NOT NULL,
	`merchant_key` text NOT NULL,
	`category_id` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `merchant_mappings_merchant_key_unique` ON `merchant_mappings` (`merchant_key`);--> statement-breakpoint
ALTER TABLE `bank_accounts` ADD `label` text;--> statement-breakpoint
ALTER TABLE `transactions` ADD `status` text DEFAULT 'pending' NOT NULL;
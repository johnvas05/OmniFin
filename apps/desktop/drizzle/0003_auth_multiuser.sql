-- Migration 0003: Add authentication and per-user data isolation

ALTER TABLE `users` ADD COLUMN `password_hash` varchar(255) NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE `bank_accounts` ADD COLUMN `user_id` varchar(32) NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE `portfolios` ADD COLUMN `user_id` varchar(32) NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE `groups` ADD COLUMN `user_id` varchar(32) NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE `non_liquid_assets` ADD COLUMN `user_id` varchar(32) NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE `savings_goals` ADD COLUMN `user_id` varchar(32) NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE `expense_goals` ADD COLUMN `user_id` varchar(32) NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE `savings_plans` ADD COLUMN `user_id` varchar(32) NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE `support_tickets` ADD COLUMN `user_id` varchar(32) NOT NULL DEFAULT '';

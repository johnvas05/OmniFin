CREATE TABLE `user_preferences` (
	`id` varchar(32) NOT NULL,
	`user_id` varchar(32) NOT NULL,
	`theme` varchar(16) NOT NULL DEFAULT 'dark',
	`language` varchar(16) NOT NULL DEFAULT 'en',
	`currency` varchar(3) NOT NULL DEFAULT 'EUR',
	CONSTRAINT `user_preferences_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` varchar(32) NOT NULL,
	`name` varchar(255) NOT NULL,
	`email` varchar(255) NOT NULL,
	`created_at` timestamp(3) NOT NULL,
	CONSTRAINT `users_id` PRIMARY KEY(`id`),
	CONSTRAINT `users_email_unique` UNIQUE(`email`)
);
--> statement-breakpoint
CREATE TABLE `bank_accounts` (
	`id` varchar(32) NOT NULL,
	`bank_name` varchar(255) NOT NULL,
	`iban` varchar(34) NOT NULL,
	`balance` double NOT NULL DEFAULT 0,
	`currency` varchar(3) NOT NULL DEFAULT 'EUR',
	`label` varchar(255),
	`created_at` timestamp(3) NOT NULL,
	CONSTRAINT `bank_accounts_id` PRIMARY KEY(`id`),
	CONSTRAINT `bank_accounts_iban_unique` UNIQUE(`iban`)
);
--> statement-breakpoint
CREATE TABLE `categories` (
	`id` varchar(32) NOT NULL,
	`name` varchar(255) NOT NULL,
	`icon` varchar(16),
	`is_custom` boolean NOT NULL DEFAULT false,
	CONSTRAINT `categories_id` PRIMARY KEY(`id`),
	CONSTRAINT `categories_name_unique` UNIQUE(`name`)
);
--> statement-breakpoint
CREATE TABLE `merchant_mappings` (
	`id` varchar(32) NOT NULL,
	`merchant_key` varchar(255) NOT NULL,
	`category_id` varchar(32) NOT NULL,
	CONSTRAINT `merchant_mappings_id` PRIMARY KEY(`id`),
	CONSTRAINT `merchant_mappings_merchant_key_unique` UNIQUE(`merchant_key`)
);
--> statement-breakpoint
CREATE TABLE `transactions` (
	`id` varchar(32) NOT NULL,
	`account_id` varchar(32) NOT NULL,
	`amount` double NOT NULL,
	`currency` varchar(3) NOT NULL DEFAULT 'EUR',
	`merchant` varchar(255) NOT NULL,
	`description` text,
	`category_id` varchar(32),
	`status` enum('pending','categorized') NOT NULL DEFAULT 'pending',
	`date` timestamp(3) NOT NULL,
	`created_at` timestamp(3) NOT NULL,
	CONSTRAINT `transactions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `investment_assets` (
	`id` varchar(32) NOT NULL,
	`portfolio_id` varchar(32) NOT NULL,
	`symbol` varchar(32) NOT NULL,
	`name` varchar(255) NOT NULL,
	`quantity` double NOT NULL,
	`current_price` double NOT NULL,
	`currency` varchar(3) NOT NULL DEFAULT 'EUR',
	`asset_type` enum('stock','etf','bond','crypto','other') NOT NULL,
	`updated_at` timestamp(3) NOT NULL,
	CONSTRAINT `investment_assets_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `portfolios` (
	`id` varchar(32) NOT NULL,
	`name` varchar(255) NOT NULL,
	`platform` varchar(255) NOT NULL,
	`type` enum('brokerage','crypto') NOT NULL DEFAULT 'brokerage',
	`total_value` double NOT NULL DEFAULT 0,
	`currency` varchar(3) NOT NULL DEFAULT 'EUR',
	`created_at` timestamp(3) NOT NULL,
	CONSTRAINT `portfolios_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `de_wallets` (
	`id` varchar(32) NOT NULL,
	`address` varchar(96) NOT NULL,
	`chain` varchar(32) NOT NULL,
	`balance` double NOT NULL DEFAULT 0,
	`currency` varchar(8) NOT NULL DEFAULT 'ETH',
	`portfolio_id` varchar(32),
	`created_at` timestamp(3) NOT NULL,
	CONSTRAINT `de_wallets_id` PRIMARY KEY(`id`),
	CONSTRAINT `de_wallets_address_unique` UNIQUE(`address`)
);
--> statement-breakpoint
CREATE TABLE `expense_splits` (
	`id` varchar(32) NOT NULL,
	`expense_id` varchar(32) NOT NULL,
	`member_id` varchar(32) NOT NULL,
	`amount` double NOT NULL,
	`is_paid` boolean NOT NULL DEFAULT false,
	CONSTRAINT `expense_splits_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `group_expenses` (
	`id` varchar(32) NOT NULL,
	`group_id` varchar(32) NOT NULL,
	`paid_by_id` varchar(32) NOT NULL,
	`amount` double NOT NULL,
	`currency` varchar(3) NOT NULL DEFAULT 'EUR',
	`description` varchar(1024) NOT NULL,
	`date` timestamp(3) NOT NULL,
	`transaction_id` varchar(32),
	`created_at` timestamp(3) NOT NULL,
	CONSTRAINT `group_expenses_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `group_members` (
	`id` varchar(32) NOT NULL,
	`group_id` varchar(32) NOT NULL,
	`name` varchar(255) NOT NULL,
	`user_id` varchar(32),
	`is_dummy` boolean NOT NULL DEFAULT false,
	CONSTRAINT `group_members_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `groups` (
	`id` varchar(32) NOT NULL,
	`name` varchar(255) NOT NULL,
	`description` varchar(1024),
	`created_at` timestamp(3) NOT NULL,
	CONSTRAINT `groups_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `non_liquid_assets` (
	`id` varchar(32) NOT NULL,
	`name` varchar(255) NOT NULL,
	`category` varchar(64) NOT NULL,
	`estimated_value` double NOT NULL,
	`purchase_price` double,
	`purchase_date` datetime(3),
	`characteristics` text,
	`created_at` timestamp(3) NOT NULL,
	CONSTRAINT `non_liquid_assets_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `expense_goals` (
	`id` varchar(32) NOT NULL,
	`name` varchar(255) NOT NULL,
	`limit_amount` double NOT NULL,
	`period` enum('daily','weekly','monthly','yearly') NOT NULL DEFAULT 'monthly',
	`category_id` varchar(32),
	`created_at` timestamp(3) NOT NULL,
	CONSTRAINT `expense_goals_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `savings_goals` (
	`id` varchar(32) NOT NULL,
	`name` varchar(255) NOT NULL,
	`target_amount` double NOT NULL,
	`current_amount` double NOT NULL DEFAULT 0,
	`due_date` datetime(3),
	`created_at` timestamp(3) NOT NULL,
	CONSTRAINT `savings_goals_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `savings_plans` (
	`id` varchar(32) NOT NULL,
	`goal_id` varchar(32) NOT NULL,
	`amount` double NOT NULL,
	`start_date` datetime(3) NOT NULL,
	`due_date` datetime(3) NOT NULL,
	`monthly_amount` double NOT NULL,
	`reserved_amount` double NOT NULL DEFAULT 0,
	`progress` double NOT NULL DEFAULT 0,
	`recurring` boolean NOT NULL DEFAULT false,
	CONSTRAINT `savings_plans_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `news_preferences` (
	`id` varchar(32) NOT NULL,
	`tags` varchar(2048) NOT NULL DEFAULT '[]',
	`updated_at` timestamp(3) NOT NULL,
	CONSTRAINT `news_preferences_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `support_tickets` (
	`id` varchar(32) NOT NULL,
	`category` enum('general','bug','platform_request','billing','other') NOT NULL DEFAULT 'general',
	`subject` varchar(255) NOT NULL,
	`description` text NOT NULL,
	`status` enum('open','in_progress','resolved','closed') NOT NULL DEFAULT 'open',
	`created_at` timestamp(3) NOT NULL,
	CONSTRAINT `support_tickets_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `user_preferences` ADD CONSTRAINT `user_preferences_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `transactions` ADD CONSTRAINT `transactions_account_id_bank_accounts_id_fk` FOREIGN KEY (`account_id`) REFERENCES `bank_accounts`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `investment_assets` ADD CONSTRAINT `investment_assets_portfolio_id_portfolios_id_fk` FOREIGN KEY (`portfolio_id`) REFERENCES `portfolios`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `de_wallets` ADD CONSTRAINT `de_wallets_portfolio_id_portfolios_id_fk` FOREIGN KEY (`portfolio_id`) REFERENCES `portfolios`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `expense_splits` ADD CONSTRAINT `expense_splits_expense_id_group_expenses_id_fk` FOREIGN KEY (`expense_id`) REFERENCES `group_expenses`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `expense_splits` ADD CONSTRAINT `expense_splits_member_id_group_members_id_fk` FOREIGN KEY (`member_id`) REFERENCES `group_members`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `group_expenses` ADD CONSTRAINT `group_expenses_group_id_groups_id_fk` FOREIGN KEY (`group_id`) REFERENCES `groups`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `group_expenses` ADD CONSTRAINT `group_expenses_paid_by_id_group_members_id_fk` FOREIGN KEY (`paid_by_id`) REFERENCES `group_members`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `group_members` ADD CONSTRAINT `group_members_group_id_groups_id_fk` FOREIGN KEY (`group_id`) REFERENCES `groups`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `savings_plans` ADD CONSTRAINT `savings_plans_goal_id_savings_goals_id_fk` FOREIGN KEY (`goal_id`) REFERENCES `savings_goals`(`id`) ON DELETE no action ON UPDATE no action;
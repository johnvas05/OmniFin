ALTER TABLE `bank_accounts` DROP INDEX `bank_accounts_iban_unique`;--> statement-breakpoint
ALTER TABLE `bank_accounts` ADD UNIQUE INDEX `bank_accounts_user_iban_unique`(`user_id`, `iban`);

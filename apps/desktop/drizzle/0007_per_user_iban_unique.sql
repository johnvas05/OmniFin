ALTER TABLE `bank_accounts` DROP INDEX `bank_accounts_iban_unique`;
--> statement-breakpoint
ALTER TABLE `bank_accounts` ADD CONSTRAINT `bank_accounts_user_iban_unique` UNIQUE(`user_id`,`iban`);

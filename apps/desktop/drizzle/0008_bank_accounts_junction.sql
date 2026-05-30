-- Reduce bank_accounts to a pure junction table.
-- Balance, bank name, and currency are read live from mock_bank_accounts via IBAN.
-- Duplicate IBANs are now allowed (different users can connect the same account).
-- Migration 0007 already replaced bank_accounts_iban_unique with bank_accounts_user_iban_unique;
-- this migration drops that index and the now-redundant live-data columns.

ALTER TABLE `bank_accounts`
  DROP INDEX `bank_accounts_user_iban_unique`,
  DROP COLUMN `bank_name`,
  DROP COLUMN `balance`,
  DROP COLUMN `currency`,
  DROP COLUMN `created_at`;

-- Seed bank_accounts junction table and import mock transactions for alice.
-- Idempotent: uses INSERT IGNORE and skips transactions already present.

SET NAMES utf8mb4;

-- ── Connect all 3 mock banks to alice ────────────────────────────────────────
INSERT IGNORE INTO bank_accounts (id, user_id, iban, label) VALUES
  ('ba-alpha',   'zodsdlyu6miodzn9zjwoi76e', 'GR1601101250000000012300695', 'Alpha Bank'),
  ('ba-nbg',     'zodsdlyu6miodzn9zjwoi76e', 'GR2901100400000004159526100', 'NBG'),
  ('ba-piraeus', 'zodsdlyu6miodzn9zjwoi76e', 'GR7601721290005291866600293', 'Piraeus Bank');

-- ── Import transactions from mock_bank_transactions ──────────────────────────
-- Auto-categorize by matching first word of merchant (lowercase) to merchant_mappings.

INSERT IGNORE INTO transactions (id, account_id, amount, currency, merchant, description, category_id, status, date, created_at)
SELECT
  CONCAT('tx-', mbt.id, '-alpha') AS id,
  'ba-alpha'                       AS account_id,
  mbt.amount,
  mbt.currency,
  mbt.merchant,
  mbt.description,
  mm.category_id,
  IF(mm.category_id IS NOT NULL, 'categorized', 'pending') AS status,
  mbt.date,
  NOW(3)
FROM mock_bank_transactions mbt
JOIN mock_bank_accounts mba ON mba.id = mbt.account_id
LEFT JOIN merchant_mappings mm ON mm.merchant_key = LOWER(SUBSTRING_INDEX(mbt.merchant, ' ', 1))
WHERE mba.iban = 'GR1601101250000000012300695';

INSERT IGNORE INTO transactions (id, account_id, amount, currency, merchant, description, category_id, status, date, created_at)
SELECT
  CONCAT('tx-', mbt.id, '-nbg') AS id,
  'ba-nbg'                       AS account_id,
  mbt.amount,
  mbt.currency,
  mbt.merchant,
  mbt.description,
  mm.category_id,
  IF(mm.category_id IS NOT NULL, 'categorized', 'pending') AS status,
  mbt.date,
  NOW(3)
FROM mock_bank_transactions mbt
JOIN mock_bank_accounts mba ON mba.id = mbt.account_id
LEFT JOIN merchant_mappings mm ON mm.merchant_key = LOWER(SUBSTRING_INDEX(mbt.merchant, ' ', 1))
WHERE mba.iban = 'GR2901100400000004159526100';

INSERT IGNORE INTO transactions (id, account_id, amount, currency, merchant, description, category_id, status, date, created_at)
SELECT
  CONCAT('tx-', mbt.id, '-piraeus') AS id,
  'ba-piraeus'                       AS account_id,
  mbt.amount,
  mbt.currency,
  mbt.merchant,
  mbt.description,
  mm.category_id,
  IF(mm.category_id IS NOT NULL, 'categorized', 'pending') AS status,
  mbt.date,
  NOW(3)
FROM mock_bank_transactions mbt
JOIN mock_bank_accounts mba ON mba.id = mbt.account_id
LEFT JOIN merchant_mappings mm ON mm.merchant_key = LOWER(SUBSTRING_INDEX(mbt.merchant, ' ', 1))
WHERE mba.iban = 'GR7601721290005291866600293';

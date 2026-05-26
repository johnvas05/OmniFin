-- ─────────────────────────────────────────────────────────────────────────────
-- OmniFin — optional mock data
-- ─────────────────────────────────────────────────────────────────────────────
-- This file contains the demo data that used to be inlined as TypeScript
-- literals in apps/desktop/src/main/services/*.ts. Importing it is OPTIONAL —
-- the app boots cleanly against an empty DB; this is only here for developers
-- who want a populated dashboard while exploring the codebase.
--
-- Coverage
--   ✓ DB-backed services — these tables are read by the running app, so the
--     mock data WILL appear in the UI after import:
--       categories, merchant_mappings, bank_accounts, transactions
--   ⚠ Future-DB services — these tables exist in the schema but the matching
--     service is still the in-memory Mock*Service from services/*.ts.
--     Importing alone WON'T populate those screens; you also need to rewrite
--     the service to read from the DB. Useful as a seed for that work:
--       portfolios, investment_assets, savings_goals, expense_goals,
--       non_liquid_assets
--   ✗ Not in schema — the previous in-memory news articles have no table;
--     the previously-inlined headlines are at the bottom of this file as a
--     commented-out reference.
--
-- Usage
--   # From apps/desktop/ with the MariaDB container up and .env populated:
--   docker exec -i omnifin-mariadb \
--     mariadb -u"$DB_USER" -p"$DB_PASS" "$DB_NAME" < seeds/mock-data.sql
--
--   # Or with mysql client from your host:
--   mysql -h 127.0.0.1 -P 3310 -u <DB_USER> -p <DB_NAME> < seeds/mock-data.sql
--
-- Re-run safety: INSERT ... ON DUPLICATE KEY UPDATE id=id makes every insert
-- idempotent on its UNIQUE / PRIMARY key, so importing twice is a no-op.
-- ─────────────────────────────────────────────────────────────────────────────

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- ── categories ───────────────────────────────────────────────────────────────
INSERT INTO `categories` (`id`, `name`, `icon`, `is_custom`) VALUES
  ('cat-groceries',     'Groceries',     '🛒', 0),
  ('cat-utilities',     'Utilities',     '💡', 0),
  ('cat-transport',     'Transport',     '🚗', 0),
  ('cat-income',        'Income',        '💰', 0),
  ('cat-housing',       'Housing',       '🏠', 0),
  ('cat-dining',        'Dining',        '🍽️', 0),
  ('cat-health',        'Health',        '🏥', 0),
  ('cat-subscriptions', 'Subscriptions', '📺', 0),
  ('cat-shopping',      'Shopping',      '🛍️', 0),
  ('cat-other',         'Other',         '📦', 0)
ON DUPLICATE KEY UPDATE `id` = `id`;

-- ── merchant_mappings ───────────────────────────────────────────────────────
-- merchant_key is the first whitespace-delimited token of a transaction's
-- merchant string, lowercased — see DatabaseBankingService.withAutoCategory.
INSERT INTO `merchant_mappings` (`id`, `merchant_key`, `category_id`) VALUES
  ('mm-sklavenitis', 'sklavenitis', 'cat-groceries'),
  ('mm-metro',       'metro',       'cat-groceries'),
  ('mm-ab',          'ab',          'cat-groceries'),
  ('mm-lidl',        'lidl',        'cat-groceries'),
  ('mm-masoutis',    'masoutis',    'cat-groceries'),
  ('mm-my',          'my',          'cat-groceries'),
  ('mm-dei',         'dei',         'cat-utilities'),
  ('mm-eydap',       'eydap',       'cat-utilities'),
  ('mm-cosmote',     'cosmote',     'cat-utilities'),
  ('mm-wind',        'wind',        'cat-utilities'),
  ('mm-nova',        'nova',        'cat-utilities'),
  ('mm-vodafone',    'vodafone',    'cat-utilities'),
  ('mm-shell',       'shell',       'cat-transport'),
  ('mm-bp',          'bp',          'cat-transport'),
  ('mm-avin',        'avin',        'cat-transport'),
  ('mm-eko',         'eko',         'cat-transport'),
  ('mm-oasa',        'oasa',        'cat-transport'),
  ('mm-oasa-gr',     'οασα',        'cat-transport'),
  ('mm-employer',    'employer',    'cat-income'),
  ('mm-salary',      'salary',      'cat-income'),
  ('mm-freelance',   'freelance',   'cat-income'),
  ('mm-misthos',     'μισθός',      'cat-income'),
  ('mm-rent',        'rent',        'cat-housing'),
  ('mm-enoikio',     'ενοίκιο',     'cat-housing'),
  ('mm-plateia',     'πλατεία',     'cat-dining'),
  ('mm-estiatorio',  'estiatorio',  'cat-dining'),
  ('mm-estiat-gr',   'εστιατόριο',  'cat-dining'),
  ('mm-delivery',    'delivery',    'cat-dining'),
  ('mm-pharma',      'pharma',      'cat-health'),
  ('mm-pharmacy',    'pharmacy',    'cat-health'),
  ('mm-pharm-gr',    'φαρμακείο',   'cat-health'),
  ('mm-iatros',      'ιατρος',      'cat-health'),
  ('mm-netflix',     'netflix',     'cat-subscriptions'),
  ('mm-spotify',     'spotify',     'cat-subscriptions'),
  ('mm-apple',       'apple',       'cat-subscriptions'),
  ('mm-google',      'google',      'cat-subscriptions'),
  ('mm-kotsovolos',  'kotsovolos',  'cat-shopping'),
  ('mm-public',      'public',      'cat-shopping'),
  ('mm-ikea',        'ikea',        'cat-shopping'),
  ('mm-zara',        'zara',        'cat-shopping')
ON DUPLICATE KEY UPDATE `id` = `id`;

-- ── bank_accounts ────────────────────────────────────────────────────────────
INSERT INTO `bank_accounts` (`id`, `bank_name`, `iban`, `balance`, `currency`, `label`, `created_at`) VALUES
  ('bnk-eurobank', 'Eurobank',     'GR1601101250000000012300695', 4250.80,  'EUR', NULL, NOW(3)),
  ('bnk-alpha',    'Alpha Bank',   'GR7201402010030000027060079', 1890.35,  'EUR', NULL, NOW(3)),
  ('bnk-piraeus',  'Piraeus Bank', 'GR5801720530005300075123690', 12500.00, 'EUR', NULL, NOW(3))
ON DUPLICATE KEY UPDATE `id` = `id`;

-- ── transactions ─────────────────────────────────────────────────────────────
-- Eurobank: groceries, utilities, dining, subscription
INSERT INTO `transactions` (`id`, `account_id`, `amount`, `currency`, `merchant`, `description`, `category_id`, `status`, `date`, `created_at`) VALUES
  ('tx-eu-01', 'bnk-eurobank', -45.20, 'EUR', 'Sklavenitis',  NULL,                       NULL, 'pending', '2025-05-20 10:00:00', NOW(3)),
  ('tx-eu-02', 'bnk-eurobank', -62.80, 'EUR', 'Sklavenitis',  NULL,                       NULL, 'pending', '2025-05-12 10:00:00', NOW(3)),
  ('tx-eu-03', 'bnk-eurobank', -32.50, 'EUR', 'METRO',        NULL,                       NULL, 'pending', '2025-05-18 10:00:00', NOW(3)),
  ('tx-eu-04', 'bnk-eurobank', -89.00, 'EUR', 'DEI',          'Electricity',              NULL, 'pending', '2025-05-15 10:00:00', NOW(3)),
  ('tx-eu-05', 'bnk-eurobank', -22.50, 'EUR', 'EYDAP',        'Water',                    NULL, 'pending', '2025-05-10 10:00:00', NOW(3)),
  ('tx-eu-06', 'bnk-eurobank', -13.99, 'EUR', 'Netflix',      'Streaming subscription',   NULL, 'pending', '2025-05-08 10:00:00', NOW(3)),
  ('tx-eu-07', 'bnk-eurobank', -18.40, 'EUR', 'Πλατεία',      NULL,                       NULL, 'pending', '2025-05-06 19:30:00', NOW(3)),
  -- Alpha Bank: transport, income, mobile, pharmacy
  ('tx-al-01', 'bnk-alpha',    -58.60, 'EUR', 'Shell',        NULL,                       NULL, 'pending', '2025-05-22 08:00:00', NOW(3)),
  ('tx-al-02', 'bnk-alpha',    -44.80, 'EUR', 'BP',           NULL,                       NULL, 'pending', '2025-05-11 08:00:00', NOW(3)),
  ('tx-al-03', 'bnk-alpha',   1500.00, 'EUR', 'Employer',     'Monthly salary',           NULL, 'pending', '2025-05-01 09:00:00', NOW(3)),
  ('tx-al-04', 'bnk-alpha',   -35.00, 'EUR', 'Cosmote',       'Mobile plan',              NULL, 'pending', '2025-05-04 09:00:00', NOW(3)),
  ('tx-al-05', 'bnk-alpha',   -28.70, 'EUR', 'Pharma Express','Pharmacy',                 NULL, 'pending', '2025-05-09 11:00:00', NOW(3)),
  ('tx-al-06', 'bnk-alpha',   -30.00, 'EUR', 'ΟΑΣΑ',          'Transit card top-up',      NULL, 'pending', '2025-05-02 07:30:00', NOW(3)),
  -- Piraeus: housing, shopping, freelance income
  ('tx-pi-01', 'bnk-piraeus', -550.00, 'EUR', 'Rent',         'Monthly rent',             NULL, 'pending', '2025-05-05 09:00:00', NOW(3)),
  ('tx-pi-02', 'bnk-piraeus', -149.00, 'EUR', 'Kotsovolos',   NULL,                       NULL, 'pending', '2025-05-14 17:00:00', NOW(3)),
  ('tx-pi-03', 'bnk-piraeus',  350.00, 'EUR', 'Freelance Client', 'Project payment',      NULL, 'pending', '2025-05-19 12:00:00', NOW(3)),
  ('tx-pi-04', 'bnk-piraeus',  -9.99,  'EUR', 'Spotify',      'Music subscription',       NULL, 'pending', '2025-05-07 12:00:00', NOW(3))
ON DUPLICATE KEY UPDATE `id` = `id`;

-- ── portfolios + investment_assets ───────────────────────────────────────────
-- (Not auto-loaded; MockPortfolioService is in-memory. See header notes.)
INSERT INTO `portfolios` (`id`, `name`, `platform`, `type`, `total_value`, `currency`, `created_at`) VALUES
  ('port-degiro', 'DEGIRO Brokerage', 'DEGIRO',   'brokerage', 8750.00, 'EUR', NOW(3)),
  ('port-crypto', 'Crypto Wallet',    'MetaMask', 'crypto',    2340.50, 'EUR', NOW(3))
ON DUPLICATE KEY UPDATE `id` = `id`;

INSERT INTO `investment_assets` (`id`, `portfolio_id`, `symbol`, `name`, `quantity`, `current_price`, `currency`, `asset_type`, `updated_at`) VALUES
  ('inv-vwce', 'port-degiro', 'VWCE', 'Vanguard FTSE All-World ETF', 15, 115.40,  'EUR', 'etf',    NOW(3)),
  ('inv-aapl', 'port-degiro', 'AAPL', 'Apple Inc.',                  5,  197.30,  'EUR', 'stock',  NOW(3)),
  ('inv-eth',  'port-crypto', 'ETH',  'Ethereum',                    1,  2340.50, 'EUR', 'crypto', NOW(3))
ON DUPLICATE KEY UPDATE `id` = `id`;

-- ── savings_goals + expense_goals ────────────────────────────────────────────
-- (Not auto-loaded; MockGoalsService is in-memory. See header notes.)
INSERT INTO `savings_goals` (`id`, `name`, `target_amount`, `current_amount`, `due_date`, `created_at`) VALUES
  ('goal-emergency', 'Emergency Fund', 5000, 1800, '2025-12-31 00:00:00', NOW(3))
ON DUPLICATE KEY UPDATE `id` = `id`;

INSERT INTO `expense_goals` (`id`, `name`, `limit_amount`, `period`, `category_id`, `created_at`) VALUES
  ('goal-groceries', 'Monthly Groceries Budget', 400, 'monthly', 'cat-groceries', NOW(3)),
  ('goal-dining',    'Dining Out',               200, 'monthly', 'cat-dining',    NOW(3))
ON DUPLICATE KEY UPDATE `id` = `id`;

-- ── non_liquid_assets ────────────────────────────────────────────────────────
-- (Not auto-loaded; MockAssetService is in-memory. See header notes.)
INSERT INTO `non_liquid_assets` (`id`, `name`, `category`, `estimated_value`, `purchase_price`, `purchase_date`, `characteristics`, `created_at`) VALUES
  ('asset-toyota',    'Toyota Corolla 2020',           'Vehicle',     12500, 18000, '2020-03-15 00:00:00', NULL, NOW(3)),
  ('asset-apartment', 'Studio Apartment Thessaloniki', 'Real Estate', 95000, 80000, '2018-06-01 00:00:00', NULL, NOW(3))
ON DUPLICATE KEY UPDATE `id` = `id`;

SET FOREIGN_KEY_CHECKS = 1;

-- ─────────────────────────────────────────────────────────────────────────────
-- ── News articles (no table — kept here for reference) ──────────────────────
-- ─────────────────────────────────────────────────────────────────────────────
-- The renderer reads news via the `news:feed` IPC channel, which is either:
--   • FinnhubNewsService (live, when FINNHUB_API_KEY is set in .env), or
--   • MockNewsService    (in-memory, empty by default after the data strip).
-- There is no `news_articles` table in the schema, so we can't import these
-- as DML. If you add one later, the four entries below are what used to ship
-- as the MockNewsService fallback feed:
--
-- ('n1', 'European Central Bank holds rates amid inflation concerns',
--        'The ECB kept benchmark rates unchanged at its latest meeting.',
--        'https://example.com/ecb-rates',  '2025-05-24', 'Reuters',     'economy,ecb')
-- ('n2', 'Bitcoin surpasses $100k milestone again',
--        'BTC crossed the six-figure mark for the third time this year.',
--        'https://example.com/btc-100k',   '2025-05-23', 'CoinDesk',    'crypto,bitcoin')
-- ('n3', 'Greek stock market posts best week since 2021',
--        'ATHEX composite index gained 4.2% on strong banking results.',
--        'https://example.com/athex-rally','2025-05-22', 'Kathimerini', 'investing,greece,stocks')
-- ('n4', 'DEGIRO expands ETF commission-free list',
--        'The broker added 200 new ETFs to its zero-commission offering.',
--        'https://example.com/degiro-etf', '2025-05-21', 'Finanzfluss', 'investing,etf')

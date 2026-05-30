-- Mock brokerage tables inside the main `omnifin` database.
-- Run once after a fresh Docker volume, or after docker compose down -v.
-- All statements are idempotent (INSERT IGNORE / CREATE IF NOT EXISTS).

USE omnifin;

CREATE TABLE IF NOT EXISTS mock_portfolio_accounts (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  platform_name  VARCHAR(100) NOT NULL,
  username       VARCHAR(100) NOT NULL,
  password       VARCHAR(100) NOT NULL,
  portfolio_name VARCHAR(200) NOT NULL,
  currency       VARCHAR(3)   NOT NULL DEFAULT 'EUR',
  UNIQUE KEY uq_platform_user (platform_name, username)
);

CREATE TABLE IF NOT EXISTS mock_portfolio_holdings (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  account_id    INT           NOT NULL,
  ticker        VARCHAR(20)   NOT NULL,
  name          VARCHAR(200)  NOT NULL,
  quantity      DECIMAL(18,6) NOT NULL,
  current_price DECIMAL(18,4) NOT NULL,
  currency      VARCHAR(3)    NOT NULL DEFAULT 'EUR',
  asset_type    ENUM('stock','etf','bond','crypto','other') NOT NULL DEFAULT 'stock',
  FOREIGN KEY (account_id) REFERENCES mock_portfolio_accounts(id)
);

-- ── Accounts ─────────────────────────────────────────────────────────────────
INSERT IGNORE INTO mock_portfolio_accounts (platform_name, username, password, portfolio_name, currency) VALUES
  ('DEGIRO',               'alice_degiro',    'degiro123',   'Alice — Main Portfolio',  'EUR'),
  ('Interactive Brokers',  'bob_ibkr',        'ibkr456',     'Bob — IBKR Portfolio',    'EUR'),
  ('Binance',              'charlie_binance', 'binance789',  'Charlie — Crypto',        'EUR');

-- ── DEGIRO holdings (account_id = 1) ─────────────────────────────────────────
INSERT IGNORE INTO mock_portfolio_holdings (account_id, ticker, name, quantity, current_price, currency, asset_type) VALUES
  (1, 'VWCE', 'Vanguard FTSE All-World UCITS ETF',         15.000,  118.42, 'EUR', 'etf'),
  (1, 'CSPX', 'iShares Core S&P 500 UCITS ETF',            8.000,   534.10, 'USD', 'etf'),
  (1, 'ASML', 'ASML Holding N.V.',                          3.000,   812.60, 'EUR', 'stock'),
  (1, 'NVDA', 'NVIDIA Corporation',                        10.000,   875.40, 'USD', 'stock'),
  (1, 'NL0000235190', 'Dutch Government Bond 2.5% 2033',  500.000,    98.75, 'EUR', 'bond');

-- ── Interactive Brokers holdings (account_id = 2) ────────────────────────────
INSERT IGNORE INTO mock_portfolio_holdings (account_id, ticker, name, quantity, current_price, currency, asset_type) VALUES
  (2, 'IWDA', 'iShares Core MSCI World UCITS ETF',         20.000,   95.34, 'EUR', 'etf'),
  (2, 'AAPL', 'Apple Inc.',                                12.000,  189.50, 'USD', 'stock'),
  (2, 'MSFT', 'Microsoft Corporation',                      5.000,  415.20, 'USD', 'stock'),
  (2, 'GOOGL','Alphabet Inc.',                              4.000,  175.80, 'USD', 'stock'),
  (2, 'EUNL', 'iShares Core MSCI Europe UCITS ETF',        30.000,   68.92, 'EUR', 'etf');

-- ── Binance holdings (account_id = 3) ────────────────────────────────────────
INSERT IGNORE INTO mock_portfolio_holdings (account_id, ticker, name, quantity, current_price, currency, asset_type) VALUES
  (3, 'BTC',  'Bitcoin',       0.185000, 61200.00, 'EUR', 'crypto'),
  (3, 'ETH',  'Ethereum',      2.500000,  3180.00, 'EUR', 'crypto'),
  (3, 'SOL',  'Solana',       18.000000,   152.40, 'EUR', 'crypto'),
  (3, 'USDC', 'USD Coin',    500.000000,     0.92, 'EUR', 'crypto');

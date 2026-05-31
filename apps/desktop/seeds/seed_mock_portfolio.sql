-- Mock brokerage tables inside the main `omnifin` database.
-- Run once after a fresh Docker volume, or after docker compose down -v.
-- All statements are idempotent (INSERT IGNORE / CREATE IF NOT EXISTS).

USE omnifin;

CREATE TABLE IF NOT EXISTS mock_portfolio_accounts (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  platform_name  VARCHAR(100)  NOT NULL,
  username       VARCHAR(100)  NOT NULL,
  password       VARCHAR(100)  NOT NULL,
  portfolio_name VARCHAR(200)  NOT NULL,
  currency       VARCHAR(3)    NOT NULL DEFAULT 'EUR',
  UNIQUE KEY uq_platform_user (platform_name, username)
);

CREATE TABLE IF NOT EXISTS mock_portfolio_holdings (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  account_id    INT           NOT NULL,
  ticker        VARCHAR(20)   NOT NULL,
  name          VARCHAR(200)  NOT NULL,
  quantity      DOUBLE        NOT NULL,
  current_price DOUBLE        NOT NULL,
  currency      VARCHAR(3)    NOT NULL DEFAULT 'EUR',
  asset_type    ENUM('stock','etf','bond','crypto','other') NOT NULL DEFAULT 'stock',
  FOREIGN KEY (account_id) REFERENCES mock_portfolio_accounts(id)
);

-- ── Test accounts ──────────────────────────────────────────────────────────────
-- DEGIRO: demo_degiro / degiro123
-- Trading 212: demo_t212 / t212pass
-- eToro: demo_etoro / etoro123

INSERT IGNORE INTO mock_portfolio_accounts (platform_name, username, password, portfolio_name, currency) VALUES
  ('DEGIRO',       'demo_degiro', 'degiro123', 'DEGIRO Portfolio',       'EUR'),
  ('Trading 212',  'demo_t212',   't212pass',  'Trading 212 Portfolio',  'EUR'),
  ('eToro',        'demo_etoro',  'etoro123',  'eToro Portfolio',        'USD');

-- ── DEGIRO holdings (account_id = 1) ──────────────────────────────────────────
INSERT IGNORE INTO mock_portfolio_holdings (account_id, ticker, name, quantity, current_price, currency, asset_type) VALUES
  (1, 'VWCE', 'Vanguard FTSE All-World UCITS ETF',       25,   118.42, 'EUR', 'etf'),
  (1, 'IWDA', 'iShares Core MSCI World UCITS ETF',       40,    91.35, 'EUR', 'etf'),
  (1, 'AAPL', 'Apple Inc.',                              10,   212.50, 'USD', 'stock'),
  (1, 'MSFT', 'Microsoft Corporation',                    8,   415.80, 'USD', 'stock'),
  (1, 'ASML', 'ASML Holding N.V.',                        3,   685.00, 'EUR', 'stock');

-- ── Trading 212 holdings (account_id = 2) ─────────────────────────────────────
INSERT IGNORE INTO mock_portfolio_holdings (account_id, ticker, name, quantity, current_price, currency, asset_type) VALUES
  (2, 'NVDA', 'NVIDIA Corporation',                      15,   875.20, 'USD', 'stock'),
  (2, 'TSLA', 'Tesla Inc.',                              20,   185.40, 'USD', 'stock'),
  (2, 'CSPX', 'iShares Core S&P 500 UCITS ETF',         30,   514.60, 'USD', 'etf'),
  (2, 'GOOGL','Alphabet Inc. Class A',                    5,  2830.00, 'USD', 'stock'),
  (2, 'AMZN', 'Amazon.com Inc.',                         12,   192.75, 'USD', 'stock');

-- ── eToro holdings (account_id = 3) ───────────────────────────────────────────
INSERT IGNORE INTO mock_portfolio_holdings (account_id, ticker, name, quantity, current_price, currency, asset_type) VALUES
  (3, 'BTC',  'Bitcoin',                               0.15, 68000.00, 'USD', 'crypto'),
  (3, 'ETH',  'Ethereum',                              2.50,  3500.00, 'USD', 'crypto'),
  (3, 'SPY',  'SPDR S&P 500 ETF Trust',                10,   528.90, 'USD', 'etf'),
  (3, 'META', 'Meta Platforms Inc.',                   15,   490.30, 'USD', 'stock'),
  (3, 'NFLX', 'Netflix Inc.',                           8,   645.00, 'USD', 'stock');

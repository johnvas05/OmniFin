-- Mock bank tables inside the main `omnifin` database.
-- Run once after a fresh Docker volume, or after docker compose down -v.
-- All statements are idempotent (INSERT IGNORE / CREATE IF NOT EXISTS).

USE omnifin;

CREATE TABLE IF NOT EXISTS mock_bank_accounts (
  id        INT AUTO_INCREMENT PRIMARY KEY,
  bank_name VARCHAR(100)  NOT NULL,
  username  VARCHAR(100)  NOT NULL,
  password  VARCHAR(100)  NOT NULL,
  iban      VARCHAR(34)   NOT NULL,
  balance   DECIMAL(12,2) NOT NULL,
  currency  VARCHAR(3)    NOT NULL DEFAULT 'EUR',
  full_name VARCHAR(200)  NOT NULL,
  UNIQUE KEY uq_bank_user (bank_name, username)
);

CREATE TABLE IF NOT EXISTS mock_bank_transactions (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  account_id  INT           NOT NULL,
  amount      DECIMAL(12,2) NOT NULL,
  currency    VARCHAR(3)    NOT NULL DEFAULT 'EUR',
  merchant    VARCHAR(200)  NOT NULL,
  description VARCHAR(500)  DEFAULT NULL,
  date        DATE          NOT NULL,
  FOREIGN KEY (account_id) REFERENCES mock_bank_accounts(id)
);

INSERT IGNORE INTO mock_bank_accounts (bank_name, username, password, iban, balance, currency, full_name) VALUES
  ('Alpha Bank',             'alice_alpha',     'alpha123',   'GR1601101250000000012300695', 3240.50, 'EUR', 'Alice Alpha'),
  ('National Bank of Greece','bob_nbg',         'nbg456',     'GR2901100400000004159526100', 7850.00, 'EUR', 'Bob NBG'),
  ('Piraeus Bank',           'charlie_piraeus', 'piraeus789', 'GR7601721290005291866600293', 1625.75, 'EUR', 'Charlie Piraeus');

-- Alpha Bank transactions
INSERT IGNORE INTO mock_bank_transactions (account_id, amount, currency, merchant, description, date) VALUES
  (1,  2800.00, 'EUR', 'Employer',         'Monthly salary',        '2025-05-01'),
  (1,   -95.40, 'EUR', 'Sklavenitis',      'Grocery shopping',      '2025-05-03'),
  (1,   -12.99, 'EUR', 'Netflix',          'Monthly subscription',  '2025-05-05'),
  (1,   -55.00, 'EUR', 'Shell',            'Fuel',                  '2025-05-07'),
  (1,   -38.50, 'EUR', 'Glovo',            'Food delivery',         '2025-05-09'),
  (1,  -500.00, 'EUR', 'Rent',             'Monthly rent',          '2025-05-10'),
  (1,   -22.00, 'EUR', 'Starbucks',        'Coffee',                '2025-05-12'),
  (1,   -80.00, 'EUR', 'Public',           'Books and electronics', '2025-05-14'),
  (1,   -14.99, 'EUR', 'Spotify',          'Music subscription',    '2025-05-15'),
  (1,   -45.00, 'EUR', 'AB Vassilopoulos', 'Supermarket',           '2025-05-17'),
  (1,   -30.00, 'EUR', 'Ktel',             'Bus tickets',           '2025-05-19'),
  (1,   200.00, 'EUR', 'Transfer',         'Transfer from savings', '2025-05-21'),
  (1,   -60.00, 'EUR', 'Zara',             'Clothing',              '2025-05-22'),
  (1,   -18.00, 'EUR', 'Everest',          'Lunch',                 '2025-05-24'),
  (1,   -29.00, 'EUR', 'Pharmacies',       'Medication',            '2025-05-26');

-- National Bank of Greece transactions
INSERT IGNORE INTO mock_bank_transactions (account_id, amount, currency, merchant, description, date) VALUES
  (2,  5000.00, 'EUR', 'Employer',         'Monthly salary',        '2025-05-01'),
  (2,  -120.00, 'EUR', 'Sklavenitis',      'Weekly groceries',      '2025-05-02'),
  (2,   -95.00, 'EUR', 'DEI',              'Electricity bill',      '2025-05-04'),
  (2,   -45.00, 'EUR', 'EYDAP',            'Water bill',            '2025-05-04'),
  (2,  -800.00, 'EUR', 'Rent',             'Monthly rent',          '2025-05-05'),
  (2,   -60.00, 'EUR', 'Shell',            'Fuel',                  '2025-05-08'),
  (2,   -25.00, 'EUR', 'Netflix',          'Monthly subscription',  '2025-05-10'),
  (2,  -200.00, 'EUR', 'IKEA',             'Home furnishing',       '2025-05-11'),
  (2,   -75.00, 'EUR', 'AB Vassilopoulos', 'Supermarket',           '2025-05-13'),
  (2,   500.00, 'EUR', 'Freelance',        'Consulting payment',    '2025-05-15'),
  (2,   -35.00, 'EUR', 'Glovo',            'Food delivery',         '2025-05-17'),
  (2,   -18.50, 'EUR', 'Starbucks',        'Coffee and snacks',     '2025-05-19'),
  (2,  -150.00, 'EUR', 'Kotsovolos',       'Home appliance',        '2025-05-20'),
  (2,   -40.00, 'EUR', 'Ktel',             'Travel tickets',        '2025-05-22'),
  (2,   -22.00, 'EUR', 'Pharmacies',       'Medication',            '2025-05-25');

-- Piraeus Bank transactions
INSERT IGNORE INTO mock_bank_transactions (account_id, amount, currency, merchant, description, date) VALUES
  (3,  1200.00, 'EUR', 'Employer',         'Part-time salary',      '2025-05-01'),
  (3,   -55.00, 'EUR', 'Sklavenitis',      'Grocery shopping',      '2025-05-03'),
  (3,  -300.00, 'EUR', 'Rent',             'Monthly rent',          '2025-05-05'),
  (3,   -30.00, 'EUR', 'Shell',            'Fuel',                  '2025-05-07'),
  (3,   -12.99, 'EUR', 'Netflix',          'Monthly subscription',  '2025-05-09'),
  (3,   -20.00, 'EUR', 'Glovo',            'Food delivery',         '2025-05-11'),
  (3,    50.00, 'EUR', 'Transfer',         'Transfer from Alpha',   '2025-05-13'),
  (3,   -15.00, 'EUR', 'Starbucks',        'Coffee',                '2025-05-15'),
  (3,   -40.00, 'EUR', 'AB Vassilopoulos', 'Supermarket',           '2025-05-17'),
  (3,   -25.00, 'EUR', 'Ktel',             'Bus tickets',           '2025-05-19'),
  (3,   -35.00, 'EUR', 'Zara',             'Clothing',              '2025-05-21'),
  (3,   -18.00, 'EUR', 'Pharmacies',       'Medication',            '2025-05-23');

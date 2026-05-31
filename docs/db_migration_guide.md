# OmniFin — Database Migration Guide

> **Audience:** Any team member pulling changes from `dev` after commit `01fc744` (2026-05-30).
> If your local DB is behind, follow this guide top-to-bottom.

---

## What changed

### 1. `bank_accounts` redesigned as a junction table

**Before:** `bank_accounts` stored live financial data alongside the user–IBAN mapping.

```
bank_accounts
  id          VARCHAR(32) PK
  user_id     VARCHAR(32)
  iban        VARCHAR(34) UNIQUE   ← only one user per IBAN
  bank_name   VARCHAR(255)
  balance     DECIMAL(12,2)
  currency    VARCHAR(3)
  label       VARCHAR(255)
  created_at  DATETIME
```

**After:** `bank_accounts` is a pure junction table. Balance, bank name, and currency are always read live from `mock_bank_accounts` by joining on IBAN. Duplicate IBANs are intentionally allowed (two users can connect the same account).

```
bank_accounts
  id       VARCHAR(32) PK
  user_id  VARCHAR(32)
  iban     VARCHAR(34)           ← no UNIQUE constraint
  label    VARCHAR(255)
```

**Why:** Storing a snapshot of balance in the app DB caused sync drift (the displayed balance was stale until the user re-navigated). Reading live from the mock bank table eliminates that class of bug entirely.

---

### 2. Two new mock tables added to the `omnifin` database

These were missing from the schema and needed for portfolio features (UC12).

| Table | Purpose |
|---|---|
| `mock_portfolio_accounts` | Simulates brokerage platforms (DEGIRO, IBKR, Binance) |
| `mock_portfolio_holdings` | Per-account holdings (ticker, quantity, current price) |

---

## How to migrate your local database

### Step 1 — Apply the Drizzle migration

This is the DDL migration that strips the dropped columns:

```bash
cd apps/desktop
npx drizzle-kit migrate
```

> If `drizzle-kit migrate` is not available in your version, run the SQL directly (see Step 1b).

**Step 1b — Manual SQL fallback**

Connect to the running MariaDB container:

```bash
docker compose exec mariadb mariadb -u root -p omnifin
# password: see docker-compose.yml / .env
```

Then run:

```sql
ALTER TABLE `bank_accounts`
  DROP INDEX `bank_accounts_user_iban_unique`,
  DROP COLUMN `bank_name`,
  DROP COLUMN `balance`,
  DROP COLUMN `currency`,
  DROP COLUMN `created_at`;
```

> If columns or the index were already dropped, MariaDB will error — that means your schema is already up to date. Skip this step.

---

### Step 2 — Seed the mock bank tables (if missing)

Check whether the mock bank tables exist:

```sql
SHOW TABLES LIKE 'mock_bank%';
```

If they are missing, run:

```bash
docker compose exec -T mariadb mariadb -u root -p omnifin < seeds/seed_mock_bank.sql
```

---

### Step 3 — Seed the mock brokerage tables (new)

Check whether the portfolio mock tables exist:

```sql
SHOW TABLES LIKE 'mock_portfolio%';
```

If they are missing, run:

```bash
docker compose exec -T mariadb mariadb -u root -p omnifin < seeds/seed_mock_brokerage.sql
```

This creates `mock_portfolio_accounts` and `mock_portfolio_holdings` and populates them with 3 platforms and 14 sample holdings. All seed statements are idempotent (`CREATE TABLE IF NOT EXISTS` / `INSERT IGNORE`), so re-running is safe.

---

### Step 4 — Clear stale data in `bank_accounts` (if any)

If you had rows in `bank_accounts` from before the schema change (e.g., from manual testing or old seeds), clear them so FK constraints and live-join logic start from a clean state:

```sql
DELETE FROM transactions WHERE account_id IN (SELECT id FROM bank_accounts);
DELETE FROM bank_accounts;
```

Then reconnect your test bank accounts through the app UI as normal.

---

## Verifying the migration

After completing the steps above, run this quick sanity check:

```sql
-- Should show only: id, user_id, iban, label
DESCRIBE bank_accounts;

-- Should return rows (3 banks, 3 platforms)
SELECT COUNT(*) FROM mock_bank_accounts;
SELECT COUNT(*) FROM mock_portfolio_accounts;

-- Should return holdings (42 bank transactions, 14 portfolio holdings)
SELECT COUNT(*) FROM mock_bank_transactions;
SELECT COUNT(*) FROM mock_portfolio_holdings;
```

---

## Fresh setup (new machine / after `docker compose down -v`)

If you're starting from a blank volume, run all seeds in order:

```bash
docker compose up -d
# wait ~5 seconds for MariaDB to be ready, then:
docker compose exec -T mariadb mariadb -u root -p omnifin < seeds/seed_mock_bank.sql
docker compose exec -T mariadb mariadb -u root -p omnifin < seeds/seed_mock_brokerage.sql
```

Drizzle migrations are applied automatically on app start (`drizzle-kit migrate` or the migrate call in `src/main/database.ts`).

---

## Code-level impact (for reviewers)

| File | Change |
|---|---|
| `src/shared/schema/bank.ts` | `bankAccounts` table definition stripped to 4 columns |
| `drizzle/0008_bank_accounts_junction.sql` | DDL migration (applied automatically) |
| `src/main/services/banking.ts` | `getAccounts()`, `sync()`, `reauth()`, `getTotalBalance()` now read balance/bankName/currency from `mock_bank_accounts` via IBAN join |
| `src/main/services/liquidity.ts` | Both balance aggregations use raw SQL JOIN to `mock_bank_accounts` |
| `src/main/services/agent.ts` | `buildUserContext()` balance reads from same JOIN |
| `seeds/seed_mock_brokerage.sql` | New file — creates and populates mock portfolio tables |

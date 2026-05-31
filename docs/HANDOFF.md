# OmniFin — Implementation Handoff

> **For:** The rest of the team implementing UC1–UC8, UC11, UC12  
> Read this alongside `omnifin_dev_guide.md` (step-by-step build guide) and `technicalReference.md` (architecture deep-dive).

---

## How to run the app

```bash
cd apps/desktop
cp .env.example .env       # first time — add your OPENROUTER_API_KEY here if you want UC7 live
docker compose up -d       # start MariaDB (port 3310)
npm install                # first time only
npm run dev                # starts Electron with Vite HMR
```

**TypeScript check (run before committing):**
```bash
cd apps/desktop
npm run typecheck
```

Database lives in a Docker volume (`desktop_omnifin-mariadb-data`). Reset to a fresh DB:
```bash
docker compose down -v && docker compose up -d
```
Migrations re-apply automatically on next app launch.

### Seeding mock bank data (first time or after volume reset)

The mock external bank tables live inside the `omnifin` database (same Docker container). After starting MariaDB for the first time, run:

```bash
docker exec -i omnifin-mariadb mariadb -u root -p<DB_ROOT_PASSWORD> omnifin < apps/desktop/seeds/seed_mock_bank.sql
```

Or run the statements manually — they are idempotent (`INSERT IGNORE`). The three test bank accounts are:

| Bank | Username | Password | Balance |
|---|---|---|---|
| Alpha Bank | `alice_alpha` | `alpha123` | €3,240.50 |
| National Bank of Greece | `bob_nbg` | `nbg456` | €7,850.00 |
| Piraeus Bank | `charlie_piraeus` | `piraeus789` | €1,625.75 |

---

## What's been built

### Auth — Registration (complete)

Registration was added on top of the existing login-only flow. All five layers were updated:

| File | Change |
|---|---|
| `src/main/services/auth.ts` | Added `register(name, email, password)` — checks email uniqueness, bcrypts password (10 rounds), inserts into `users`, sets `currentUserId`, returns `LoginResult` |
| `src/shared/ipc.ts` | Added `auth:register` channel typed as `(name, email, password) => Promise<LoginResult>` |
| `src/main/ipc.ts` | Registered handler that delegates to `deps.auth.register(...)` |
| `src/preload/index.ts` | Exposed `auth:register` via `contextBridge` |
| `src/renderer/src/stores/authStore.ts` | Added `register` action — calls IPC, sets `user` on success, returns error string on failure |
| `src/renderer/src/pages/LoginPage.tsx` | Full rewrite — tab switcher between Sign in / Create account; register mode adds Name + Confirm password fields with client-side validation (name required, ≥8 chars, passwords match) |

Test accounts (`alice@test.com / alice123`, `bob@test.com / bob123`) are still seeded on first launch and shown as hints in login mode only.

---

### Phases 0–3 (complete — shared foundation)

| Area | What exists |
|---|---|
| App shell | Electron window, sidebar, routing, layout |
| IPC contract | All channels typed in `src/shared/ipc.ts` |
| DB + migrations | **MariaDB** (Docker, port 3310) via Drizzle ORM + `mysql2`; migrations in `drizzle/` |
| Schemas | All domain tables + Zod schemas in `src/shared/schema/` (uses `mysqlTable`, `varchar`, `double`, `boolean`, `timestamp`, `mysqlEnum`) |
| UI kit | `Button`, `Card`, `Input`, `Badge`, `Spinner`, `Modal`, `Select` in `src/renderer/src/components/ui/` |
| Stores | Zustand stores for every domain in `src/renderer/src/stores/` |
| Dashboard | Static placeholder layout matching the mockup (real data: total balance + accounts list) |
| All pages | Exist as functional stubs — each renders UI and calls IPC |

### UC9 — Bank Account Connection (complete)

**What's implemented vs the spec:**

| Spec step | Status | Notes |
|---|---|---|
| Show list of available banks | ✅ | 6 hardcoded Greek banks in `Accounts.tsx` |
| Select bank | ✅ | Step 0 of wizard |
| Enter IBAN + balance + currency | ✅ | Step 1 — validated by Zod (length 15–34) |
| Review / confirm account mapping | ✅ | Step 2 — shows all entered details |
| Add label/nickname | ✅ | Step 3 — optional, stored in `bank_accounts.label` |
| Account saved and shown | ✅ | Persists to MariaDB, shown in account list |
| Alt Flow 1: request a bank | ✅ | Modal with name + URL → submits to support service |
| Alt Flow 2: connect error | ✅ | Inline error with "Try again" |

**Gaps (for real production):**
- Bank list uses a mock api built for testing — a real implementation would call a PSD2 open-banking directory
- IBAN validation is length-only — a real implementation would verify the checksum
- "Request a bank" goes to the mock support service — wire it to a real support backend when ready

**Mock bank API (`src/main/services/mockBankApi.ts`):**

The mock bank API simulates an external bank system. It connects to two tables inside the main `omnifin` database (same Docker container, same credentials):

- `mock_bank_accounts` — stores `bank_name`, `username`, `password`, `iban`, `balance`, `currency`, `full_name`
- `mock_bank_transactions` — stores `account_id` (FK), `amount`, `currency`, `merchant`, `description`, `date`

`MockBankApiService.authenticate(bankName, username, password)` queries these tables and returns account + transaction data. `DatabaseBankingService.connect()` calls this and persists the result into `bank_accounts` + `transactions`.

> **Note:** The database name is read from `process.env['DB_NAME']` (defaults to `omnifin`) — it no longer requires a separate `omnifin_bank` schema.

**Key files:**
- `src/renderer/src/pages/Accounts.tsx` — 4-step wizard UI
- `src/renderer/src/components/domain/AccountCard.tsx` — account display (shows label as primary title if set)
- `src/main/services/banking.ts` — `DatabaseBankingService.connect()` saves to MariaDB
- `src/main/services/mockBankApi.ts` — mock external bank (queries `mock_bank_accounts` / `mock_bank_transactions`)
- `src/shared/schema/bank.ts` — `bankAccounts` table, `ConnectBankInput` Zod schema

---

### UC10 — Transaction Categorization (complete)

**What's implemented vs the spec:**

| Spec step | Status | Notes |
|---|---|---|
| Transaction enters system | ✅ | Persisted in `transactions`. Real bank integration = a sync method on `DatabaseBankingService` that upserts rows. |
| Look up merchant in DB | ✅ | `merchant_mappings` table seeded with 9 categories |
| Auto-match to category | ✅ | `withAutoCategory()` in `banking.ts` — matches first word of merchant name |
| Show auto-match for confirmation | ✅ | "✓ Confirm" chip, yellow warning badge |
| User confirms | ✅ | Calls `category:assign` → persisted to `transactions.category_id` + `status='categorized'` |
| User rejects → pick from all categories | ✅ | `CategoryPicker` modal |
| Bulk reassign all from same merchant | ✅ | "Apply to all [merchant]" checkbox — updates all matching DB rows |
| Alt Flow 1: no match found | ✅ | "Needs Category" badge (status='pending', no categoryId) |
| Alt Flow 1.1: create new category | ✅ | `category:create` IPC → saved to `categories` table |
| Alt Flow 1.2: assign to existing | ✅ | Same as main flow |
| Persistence across navigation | ✅ | Transactions seeded to MariaDB on first load (via `INSERT IGNORE`); categorizations survive page changes |

**Key files:**
- `src/renderer/src/pages/Transactions.tsx` — main page (account selector, filters, table)
- `src/renderer/src/components/domain/TransactionRow.tsx` — per-row category badge + confirm/tag buttons
- `src/renderer/src/components/domain/CategoryPicker.tsx` — modal for picking/creating categories
- `src/renderer/src/hooks/useTransactions.ts` — IPC calls + Zustand wiring
- `src/main/services/banking.ts` — `DatabaseBankingService` (account CRUD, transaction sync, auto-categorization via `withAutoCategory`)
- `src/main/services/categories.ts` — `DatabaseCategoryService` (category CRUD + merchant_mappings persistence)
- `src/shared/schema/transaction.ts` — `transactions`, `categories`, `merchant_mappings` tables

---

## Service architecture

Every domain has **one** service file in `src/main/services/<feature>.ts`. Each file exports a service interface and a single `Database<Feature>Service` class that implements it against MariaDB via the shared pool in `src/main/database.ts`. The main process instantiates each service once at startup and hands it to `registerAllHandlers` in `src/main/ipc.ts`.

```
src/main/
  database.ts                ← mysql2 pool + Drizzle migration runner (the connector)
  services/
    banking.ts               ← BankingService     + DatabaseBankingService
    categories.ts            ← CategoryService    + DatabaseCategoryService
    portfolio.ts             ← PortfolioService   + DatabasePortfolioService
    goals.ts                 ← GoalsService       + DatabaseGoalsService
    assets.ts                ← AssetService       + DatabaseAssetService
    groups.ts                ← GroupService       + DatabaseGroupService + simplifyDebts()
    support.ts               ← SupportService     + DatabaseSupportService
    news.ts                  ← NewsService        + FinnhubNewsService / MockNewsService
    agent.ts                 ← AgentServiceInterface + AgentService (OpenRouter, OpenAI-compatible) / MockAgentService
    liquidity.ts             ← LiquidityService   + MockLiquidityService (procedural, reads real banking)
    priceCheck.ts            ← PriceCheckService  + MockPriceCheckService (procedural)
    export.ts                ← ExportService      + ReportExportService
```

**End-state model**: external sources (Finnhub for news, future open-banking client for accounts, brokerage API for portfolio, etc.) write into MariaDB; the renderer reads from MariaDB via IPC. The only exception today is **news**, which streams live from Finnhub without persisting (no `news_articles` table).

**To plug in a real external source for a domain** — say a real open-banking client for `banking.ts`:

1. Add the sync code (fetch → upsert into `bank_accounts` / `transactions`) inside `DatabaseBankingService` as a new method (e.g., `syncFromTink()`), or in a separate sync job that imports `db` from `database.ts`.
2. Wire the credentials through `.env` (e.g., `TINK_API_KEY`) and pick them up in `src/main/index.ts`.
3. No interface swap needed — the renderer keeps calling the same IPC channels; what changes is where the rows come from.

The old `USE_REAL_BANKING` / `USE_REAL_PORTFOLIO` / `USE_REAL_NEWS` flags and the Mock→Real swap pattern have been removed. The only API-key env vars left are `OPENROUTER_API_KEY` (enables the real `AgentService`) and `FINNHUB_API_KEY` (enables the real `FinnhubNewsService`).

---

## How to implement your use case

Follow this exact order for every feature. Do not skip steps.

### Step 1 — Service layer (main process only)

Your service file in `src/main/services/` already has an interface and a mock. Flesh out the mock so it returns realistic data, then optionally add a real implementation.

**What a service looks like:**
```typescript
// src/main/services/myFeature.ts
export interface MyFeatureService {
  list(): Promise<MyEntity[]>
  create(input: CreateMyEntityInput): Promise<MyEntity>
}

export class MockMyFeatureService implements MyFeatureService {
  async list(): Promise<MyEntity[]> {
    return [/* realistic mock data */]
  }
  async create(input: CreateMyEntityInput): Promise<MyEntity> {
    // return a constructed object from input
  }
}
```

### Step 2 — IPC handler (already registered)

`src/main/ipc.ts` already registers all channels from `src/shared/ipc.ts`. Find your channels there — they already delegate to the service. If you need a new channel, add it to both `src/shared/ipc.ts` and `src/main/ipc.ts`.

```typescript
// src/main/ipc.ts — find your UC's section and verify the handler calls the right method
handle('myfeature:create', (data) => deps.myFeature.create(data))
```

Then wire your service in `src/main/index.ts`:
```typescript
registerAllHandlers({
  // ...existing services...
  myFeature: new MockMyFeatureService(),
})
```

### Step 3 — Zustand store

Your store file in `src/renderer/src/stores/` already has the basic shape. Add state and actions for your feature:

```typescript
// src/renderer/src/stores/myFeatureStore.ts
import { create } from 'zustand'
import type { MyEntity } from '@shared/schema'

interface MyFeatureState {
  items:    MyEntity[]
  setItems: (items: MyEntity[]) => void
}

export const useMyFeatureStore = create<MyFeatureState>((set) => ({
  items:    [],
  setItems: (items) => set({ items }),
}))
```

### Step 4 — Custom hook

The hook is the glue between IPC and the store. Call `window.api` here, never in a component.

```typescript
// src/renderer/src/hooks/useMyFeature.ts
import { useEffect } from 'react'
import { useMyFeatureStore } from '../stores/myFeatureStore'

export function useMyFeature() {
  const { items, setItems } = useMyFeatureStore()

  useEffect(() => {
    window.api['myfeature:list']().then(setItems).catch(console.error)
  }, [setItems])

  async function create(input: CreateMyEntityInput) {
    const created = await window.api['myfeature:create'](input)
    setItems([...items, created])
    return created
  }

  return { items, create }
}
```

**Important:** IPC serializes data as JSON. `Date` objects come back as strings. Convert them on arrival:
```typescript
.then((rows) => rows.map((r) => ({ ...r, date: new Date(r.date as unknown as string) })))
```

### Step 5 — Components

Build bottom-up: small domain components first, then compose them into the page.

- Reuse what's in `src/renderer/src/components/ui/` (`Card`, `Button`, `Badge`, `Spinner`, `Modal`, `Select`, `Input`)
- Add domain-specific components in `src/renderer/src/components/domain/`
- All styling uses CSS variables defined in `src/renderer/src/globals.css` — no hardcoded colors

### Step 6 — Page

Your page file already exists in `src/renderer/src/pages/`. Replace the stub with your implementation.

---

## Adding a new DB table

If your feature needs a new table:

1. Add the Drizzle table definition in `src/shared/schema/yourDomain.ts` — use `mysqlTable` and MySQL column types (`varchar`, `double`, `boolean`, `timestamp`, `mysqlEnum`).
2. Export it from `src/shared/schema/index.ts`.
3. Generate the migration (does not need a DB connection):
   ```bash
   cd apps/desktop
   npx drizzle-kit generate
   ```
4. The migration runner in `src/main/database.ts` applies migrations automatically at startup — no manual `migrate` command needed.

Migration files go in `apps/desktop/drizzle/`. Commit them.

**MariaDB-specific Drizzle gotchas** (different from the old SQLite code):
- No `.returning()` on inserts — generate the ID via `createId()` at the call site, then construct the return value yourself (see `groups.ts` `create()`).
- `.onConflictDoNothing()` → `.ignore()` chained **before** `.values(...)`, not after.
- `.onConflictDoUpdate({ target, set })` → `.onDuplicateKeyUpdate({ set })` (no `target`; MySQL fires on any unique-key violation).
- Primary keys are `varchar(32)` (cuid2 fits in 24 chars with headroom).
- Booleans are stored as `tinyint(1)`. Drizzle handles the JS `boolean` ↔ DB mapping automatically.

---

## What each UC needs to do (gaps + starting points)

### UC1 — Group Expense Splitting
- `src/main/services/groups.ts` has the `GroupService` interface, `DatabaseGroupService`, and the `simplifyDebts` algorithm in one place — all CRUD already persists to MariaDB.
- The balance calculation algorithm is the core of this UC — implement `calculateBalances()` first and test it in isolation
- Alt Flow 2 (link a bank transaction as a group expense): `group:linkTransaction` IPC is wired; the service needs to actually associate the transaction with the expense in the DB — add a `transaction_id` FK column to `group_expenses` (already in the schema)
- Page: `src/renderer/src/pages/Groups.tsx`

### UC2 — Investment Portfolios
- `src/main/services/portfolio.ts` has the interface and mock
- For EVM wallets: `src/main/services/web3.ts` uses `viem` — `isAddress()` validates the address, `createPublicClient()` fetches the balance
- `portfolio:connectWallet` IPC is wired; the service needs to call `web3.ts` to validate + fetch
- Alt Flow 1b (decentralized wallet): `DatabasePortfolioService.connectWallet()` already validates the address with `viem` and inserts both a `portfolios` row and a `de_wallets` row.
- Page: `src/renderer/src/pages/Portfolio.tsx`

### UC3 — Personalized News Feed
- `src/main/services/news.ts` has the interface and mock — the mock returns static articles
- The real Finnhub feed is wired today (`FinnhubNewsService`); to add another source, write a new `*NewsService` that implements `NewsService` and swap the construction in `src/main/index.ts`.
- `news:autoTags` should derive tags from connected portfolio symbols — the service needs to call `portfolioService.list()` to get holdings, then map symbols to topic tags
- Page: `src/renderer/src/pages/NewsFeed.tsx`

### UC4 — Non-Liquid Assets
- `src/main/services/assets.ts` and `priceCheck.ts` have the interface and mocks
- `priceCheck.ts` returns a `PriceComparison` — implement the "is price out of range?" logic (the spec says to flag when the user's price deviates significantly from similar assets in the area)
- When `isOutOfRange` is true, show the warning UI (Alt Flow 1) before confirming
- Page: `src/renderer/src/pages/Assets.tsx`

### UC5 — Expense Reduction Goals
- `src/main/services/goals.ts` has the interface and mock — `create()` and `list()` work
- Add threshold notification logic: after each `bank:sync`, check if any active `expense_goals` are near their `limit_amount` based on recent spending in the matching category
- The DB table `expense_goals` already exists (see `src/shared/schema/goal.ts`)
- Page: `src/renderer/src/pages/Goals.tsx` (share the page with UC11 via tabs)

### UC6 — Support
- `src/main/services/support.ts` has the interface and mock — `submit()` is wired
- The mock logs the ticket but doesn't send it anywhere — real implementation: POST to a Zendesk/HelpScout API or send an email
- The DB table `support_tickets` already exists
- Page: `src/renderer/src/pages/Support.tsx` — already has the form UI

### UC7 — AI Agent (NER-driven)
- `src/main/services/agent.ts` has a real `AgentService` (uses OpenRouter via the OpenAI-compatible SDK) and a `MockAgentService`
- Set `OPENROUTER_API_KEY` in `.env` and the real service is automatically used (optional `OPENROUTER_MODEL` overrides the default model)
- The `agent:process` handler already performs CRUD against the DB (step 7: "data written to DB"): `AgentService` takes an `AuthService` dependency in its constructor and imports `db`, inserting/updating/deleting cash transactions, expense/savings goals, portfolios, investment assets, and non-liquid assets. `agent:advise` and `agent:bulkCash` channels also exist.
- The entity extraction tool schema is already defined in `src/shared/schema/agent.ts`
- Page: `src/renderer/src/pages/Agent.tsx`

### UC8 — Financial Profile Summary (Dashboard)
- The dashboard exists at `src/renderer/src/pages/Dashboard.tsx` with static placeholder sections
- Real data needed: liquidity forecast (call `forecast:liquidity`), portfolio breakdown (call `portfolio:list` + `portfolio:assets`), goal progress (call `goal:list`)
- Each dashboard section already shows the correct placeholder — replace the static data with real IPC calls

### UC11 — Financial Obligation Planning
- `savings_plans` table already exists in the DB (see `drizzle/0000_*.sql`)
- `src/main/services/goals.ts` has `getSavingsPlan()` but the IPC contract is missing create/update/markPaid channels — add them to `src/shared/ipc.ts` and `src/main/ipc.ts`
- The monthly savings calculation: `monthlyAmount = amount / monthsUntilDue`
- Virtual reservation: the spec says to subtract `reservedAmount` from the displayed balance — this is currently not wired to any balance display. You'd need to subtract it in `DatabaseBankingService.getTotalBalance()` or show it as a separate "reserved" line on the dashboard
- Page: `src/renderer/src/pages/Goals.tsx` (add an "Obligations" tab alongside Goals)

### UC12 — Export Financial Report (built)
- `src/main/services/export.ts` has the `ExportService` interface and `ReportExportService` implementation; `'export:generate'` and `'export:history'` channels are in `src/shared/ipc.ts` and registered in `src/main/ipc.ts`
- PDF export writes HTML and calls `win.webContents.printToPDF()`; CSV export builds CSV strings, both append a SHA-256 checksum and use a save dialog
- Export history persists via `src/shared/schema/exportHistory.ts`
- The page exists at `src/renderer/src/pages/Export.tsx`, with the `/export` "Export Report" link already in `src/renderer/src/components/layout/Sidebar.tsx`

---

## Important conventions (quick reference)

| Rule | Why |
|---|---|
| All DB access in `src/main/` only | Renderer has no access to the `mysql2` pool / Drizzle `db` |
| All external API calls in `src/main/` only | OpenRouter (LLM), News, Web3 never in the renderer |
| Use `window.api['channel:name']()` — never `ipcRenderer.send` | Type safety via the IPC contract |
| IPC JSON serializes `Date` as string | Always convert back with `new Date(row.date as unknown as string)` |
| Dates from Drizzle are already `Date` objects | Only the IPC crossing needs conversion |
| No prop drilling past 2 levels | Use Zustand stores instead |
| CSS only via CSS variables | See `src/renderer/src/globals.css` for the full list (`--color-accent`, `--color-surface`, etc.) |

Full architecture details → `technicalReference.md`  
Build guide (phases 0–6) → `omnifin_dev_guide.md`

# OmniFin — Project Stage

> Last updated: 2026-05-29

---

## Current Stage: Late Feature Development

The core application shell and all foundational infrastructure are complete. The persistence layer is MariaDB (Docker), and every user-data domain — banking, transactions, categories, merchant mappings, portfolios, investment assets, savings/expense goals, savings-plan obligations, non-liquid assets, groups, support tickets — is now DB-backed. The liquidity forecast and net-worth calculation are driven by real transaction and asset data. The remaining non-DB services are news (live from Finnhub) and the agent (Anthropic-backed when an API key is set). The DB is pre-seeded with representative demo data via `seeds/mock-data.sql`.

---

## Latest Changes (session — 2026-05-29, Auth registration + UC12 Export)

### Auth — User Registration

| Change | Detail |
|---|---|
| `AuthService.register()` | Checks email uniqueness, bcrypts password (10 salt rounds via `bcryptjs`), inserts into `users`, sets `currentUserId`, returns `LoginResult`. |
| `auth:register` IPC channel | Added to `shared/ipc.ts`, handler registered in `main/ipc.ts`, exposed in `preload/index.ts`. |
| `authStore.register` action | Calls IPC, sets `user` on success, returns error string on failure. |
| `LoginPage.tsx` rewrite | Tab switcher between Sign In / Create Account. Register mode adds Name + Confirm password fields with client-side validation (name required, ≥ 8 chars, passwords match). Test account hints shown in login mode only. |

**Files:** `src/main/services/auth.ts`, `src/shared/ipc.ts`, `src/main/ipc.ts`, `src/preload/index.ts`, `src/renderer/src/stores/authStore.ts`, `src/renderer/src/pages/LoginPage.tsx`.

---

### Mock bank API fix

| Change | Detail |
|---|---|
| DB consolidation | `mockBankApi.ts` previously pointed to a separate `omnifin_bank` database that did not exist. Changed to use the main `omnifin` database (`process.env['DB_NAME']`). |
| Table rename | Tables renamed from `accounts` / `transactions` to `mock_bank_accounts` / `mock_bank_transactions` to avoid collisions with the app's own tables. |
| Seed data | Three test bank accounts seeded: `alice_alpha / alpha123` (Alpha Bank, €3,240.50), `bob_nbg / nbg456` (National Bank of Greece, €7,850.00), `charlie_piraeus / piraeus789` (Piraeus Bank, €1,625.75). 15 transactions per account. Seed script at `apps/desktop/seeds/seed_mock_bank.sql`. |

**Files:** `src/main/services/mockBankApi.ts`, `apps/desktop/seeds/seed_mock_bank.sql` (new).

---

### UC12 — Export Financial Report (all gaps closed)

| Change | Detail |
|---|---|
| Named report presets | Four presets: Full Report, Tax Report, Investment Summary, Custom. Each auto-selects sections and period. UI card at top of Export page. |
| Account selection | Per-account checkboxes with "Select all / Clear"; filtered account IDs passed through `ExportOptions` to the backend. |
| Preview / confirm step | "Review & Export" opens a summary card before the file dialog — shows format, preset, sections, period, accounts, delivery method. |
| SHA-256 integrity hash | Computed after generation. CSV: appended as a footer row. PDF: written to a sidecar `.sha256` file. Hash stored in export history and shown in the UI. |
| Partial failure handling | Each data fetch wrapped in try/catch; failures produce warning strings returned in `ExportResult.warnings`. Shown as yellow banner in UI, stored in history. |
| File-too-large detection | CSV content checked against 5 MB threshold; if exceeded, split into one file per section. PDF warns if large. Split paths shown in the success message. |
| Email delivery | Toggle between "Save to file" and "Send by email". Email mode: recipient input with validation, simulated send (1.5 s delay), confirmation message. |
| Export history | New `export_history` table (migration `0006_first_sumo.sql`). Every completed file export recorded: format, preset, sections, period, file path, checksum, warnings. History list shown at bottom of Export page with `export:history` IPC. |
| `ExportOptions` extended | Added `preset: ReportPreset`, `accountIds: string[]`. |
| `ExportResult` extended | Added `checksum?: string`, `warnings?: string[]`, `splitPaths?: string[]`. |

**Files:** `src/shared/schema/exportHistory.ts` (new), `src/shared/schema/index.ts`, `drizzle/0006_first_sumo.sql` (new), `drizzle/meta/_journal.json`, `src/shared/ipc.ts`, `src/main/services/export.ts`, `src/main/index.ts`, `src/main/ipc.ts`, `src/preload/index.ts`, `src/renderer/src/pages/Export.tsx`.

---

## Latest Changes (session — 2026-05-29, UC8 Dashboard + infrastructure)

### UC8 — Dashboard flows completed (all gaps closed)

Committed as `added uc8`. The UC8 spec flows are now realized **inside the Dashboard**; drill-downs are in-dashboard modals reusing existing components.

| Change | Detail |
|---|---|
| Connection status + Sync All | New `ConnectionBar` on the Dashboard: live connectivity summary + per-account pills + a **Sync All** button. Backed by new `bank:checkConnections` IPC. |
| Account drill-down | Clicking an account card opens `AccountTransactionsModal` (transactions list + **Refresh** via `bank:sync` + inline categorize via the existing `CategoryPicker`/`useTransactions`). |
| Asset drill-down | Holdings rows are clickable → `AssetDetailModal`: synthetic-but-deterministic price chart + **risk** badge + related news + **Back**. New pure helper `assetInsightCalc.buildAssetInsight` + `portfolio:assetInsight` IPC + `portfolio.getAssetById`. |
| Auth-error / re-auth | `sync()` throws `AUTH_ERROR` for an expired session; **Sync All** opens `ReauthModal` (`bank:reauth`). `bank:expireSession` is a clearly-labelled "simulate expiry" trigger so the flow is demoable against mock data. |
| New types/IPC | `BankConnectionStatus` (bank.ts), `AssetPricePoint`/`AssetInsight` (portfolio.ts); 4 new channels wired through `shared/ipc.ts` → `main/ipc.ts` → `preload/index.ts` (preload is an explicit allowlist, **not** a Proxy). |
| Tests | `tests/services/assetInsight.test.ts` + `tests/services/bankingConnections.test.ts` (15 new, passing); `Dashboard.test.tsx` mock updated for the new hook contract. |

**Files:** `src/main/services/{banking,portfolio,assetInsightCalc}.ts`, `src/main/ipc.ts`, `src/preload/index.ts`, `src/shared/ipc.ts`, `src/shared/schema/{bank,portfolio}.ts`, `src/renderer/src/hooks/{useDashboard,useTransactions,useAssets}.ts`, `src/renderer/src/pages/{Dashboard,Portfolio}.tsx`, `src/renderer/src/components/domain/{AccountTransactionsModal,AssetDetailModal,ReauthModal}.tsx`.

### Bug fixes & infrastructure

| Fix | Detail |
|---|---|
| DB migration drift repaired | Migrations 0002/0003/0004 had never applied — their `_journal.json` `when` timestamps predated 0000/0001/0005, so Drizzle's mysql2 migrator skipped them once 0005 was recorded. Applied the missing DDL idempotently (`notification_threshold`, `password_hash`, `user_id` on 8 tables, `group_invites`), recorded the migrations with correct hashes, and corrected the journal timestamps to be monotonic. |
| Vitest config (Vitest 4) | `vitest.config.ts` used `environmentMatchGlobs`, removed in Vitest 4 → all component tests ran under `node` (`document is not defined`). Migrated to `test.projects` (node + jsdom with `tests/setup.ts`). Recovered ~38 component tests. |
| `useAssets.ts` typecheck error | `setAssets((prev)=>…)` (functional updater) → array, matching the store's signature. `npm run typecheck` is now 0 errors. |
| Portfolio nested-button warning | The portfolio card root was a `<button>` containing the ghost ✕ delete `<Button>` (button-in-button). Changed to `<div role="button" tabIndex>` with keyboard activation (matches `AccountCard`/`AssetCard`). |
| Mock bank seed relocated | `seed_mock_bank.sql` moved `docs/` → `apps/desktop/seeds/`. |

**Test suite note:** suite sits at **331 passed / 52 failed**. The 52 are pre-existing drift from the auth/MariaDB/service refactors (`banking.test.ts` old constructor, `groups.test.ts`, `goals.test.ts`, `agent.test.ts`, `Goals.test.tsx` stale mocks) — unrelated to UC8 and an open cleanup item.

---

## Latest Changes (session — 2026-05-29)

### UC9 — Credential-based bank account connection

| Change | Detail |
|---|---|
| `omnifin_bank` schema | Second MariaDB database (`omnifin_bank`) in the same container. Tables: `accounts` (bank_name, username, password, full_name, iban, balance, currency) and `transactions` (linked per account). |
| Mock bank accounts | 3 seeded accounts: Alice / Alpha Bank (`alice_alpha` / `alpha123`), Bob / National Bank of Greece (`bob_nbg` / `nbg456`), Charlie / Piraeus Bank (`charlie_piraeus` / `piraeus789`). Each has 10 representative transactions. |
| `MockBankApiService` | New `src/main/services/mockBankApi.ts`. `authenticate(bankName, username, password)` queries `omnifin_bank`, verifies credentials, returns account details + transaction list. Friendly error on bad credentials. |
| `ConnectBankInput` schema | Replaced `iban / initialBalance / currency` fields with `username` and `password`. IBAN, balance, and currency are now fetched from the mock bank on connect. |
| `DatabaseBankingService.connect()` | Calls `MockBankApiService.authenticate()`, inserts the bank account with data pulled from the mock bank, then bulk-imports all transactions (with merchant-category auto-mapping). |
| Connect wizard — Step 1 | Replaced "IBAN + balance + currency" form with "Username + Password" form. Review step shows bank name and username; account details appear in the accounts list after connecting. |

**Files changed:** `src/main/services/mockBankApi.ts` (new), `src/main/services/banking.ts`, `src/main/index.ts`, `src/shared/schema/bank.ts`, `src/renderer/src/pages/Accounts.tsx`.

---

### UC1 — Group invite system

| Change | Detail |
|---|---|
| `group_invites` DB table | Migration `0004_group_invites.sql`: `id`, `group_id`, `token` (unique 48-char), `target_user_id` (nullable), `status` (pending/accepted/revoked), `created_at`. |
| Invite by Link | Generates a one-time `omnifin://join-group/{token}` link. Shown in the Members card "Invite" modal with a Copy button. |
| Invite by User ID | Enter the invitee's email or display name. No link is generated — the invite is stored as pending. The invitee sees a notification banner inside the app. |
| Pending invites banner | Teal notification strip at the top of the Groups page. Shows each pending invite with group name and **Accept** / **Decline** buttons. Accepting adds the user as a member and navigates to the group. |
| Accept via link | "Join via Invite" button in the Groups header. User pastes a link or raw token + their name → gets added to the group. |
| Group visibility after join | `group:list` now returns groups the user created **plus** groups where they have a `groupMember` row with their `userId`. `acceptInvite` and `respondToInvite` both stamp `userId` on the new member row. |
| Group creator auto-member | `group:create` now inserts the creator as the first `groupMember` (name from their user account, `isDummy: false`). |
| New IPC channels (×6) | `group:createInvite`, `group:listInvites`, `group:acceptInvite`, `group:revokeInvite`, `group:listPendingInvitesForUser`, `group:respondToInvite`. |

**Files changed:** `drizzle/0004_group_invites.sql`, `drizzle/meta/_journal.json`, `src/shared/schema/group.ts`, `src/main/services/groups.ts`, `src/shared/ipc.ts`, `src/main/ipc.ts`, `src/preload/index.ts`, `src/renderer/src/hooks/useGroups.ts`, `src/renderer/src/stores/groupStore.ts`, `src/renderer/src/pages/Groups.tsx`.

---

### Bug fixes & infrastructure

| Fix | Detail |
|---|---|
| `bcryptjs` missing | Installed `bcryptjs` + `@types/bcryptjs`; `AuthService.seedTestUsers()` changed to `.ignore()` inserts to survive restarts. |
| Duplicate IBAN error | `banking.connect()` catches MySQL errno 1062 and throws "An account with this IBAN is already connected." instead of exposing the raw query. |
| Docker volume | `docker-compose.yml` volume declaration changed from `external: true` to managed; `docker compose up -d` now works without pre-creating the volume. |
| Missing DB migrations | Migrations 0002/0003/0004 were applied but not recorded in `__drizzle_migrations`; manually applied missing DDL and inserted the correct hashes so the migrator no longer stalls on startup. |

---

## Latest Changes (session — 2026-05-27, night)

### UC11 Financial Obligation Planning — complete

| Change | Detail |
|---|---|
| Schema — `CreateObligationInput` | New Zod schema in `shared/schema/goal.ts`: `{ goalId, amount, startDate, dueDate, recurring }`. `monthlyAmount` is derived server-side from `amount / months`. |
| Schema — `ObligationWithGoal` | `SavingsPlanSchema` extended with `goalName: string` for joined reads. Both types exported from `shared/schema`. |
| IPC channels (×5) | `obligation:create`, `obligation:list`, `obligation:listAll`, `obligation:reserve`, `obligation:delete` added to `shared/ipc.ts`, wired in `main/ipc.ts`, and exposed in `preload/index.ts`. |
| `DatabaseGoalsService` — 5 new methods | `createObligation` inserts into `savings_plans` with derived `monthlyAmount`; `listObligations` returns plans for one goal; `listAllObligations` does an inner JOIN to `savings_goals` for the goal name; `reserveAmount` clamps to the plan total and recomputes `progress`; `deleteObligation` removes by `planId`. |
| Goals page — Obligations tab | Third tab "🔒 Obligations" added to the Goals page. Shows an `ObligationCard` per plan (goal name, progress bar, reserved/total, monthly amount, due date, recurring badge, overdue state). Reserve-amount inline modal on each card. `CreateObligationModal` lets user pick a savings goal, enter amount/dates/recurring; creates the plan and refreshes the list. |

**Files changed:** `src/shared/schema/goal.ts`, `src/shared/ipc.ts`, `src/main/services/goals.ts`, `src/main/ipc.ts`, `src/preload/index.ts`, `src/renderer/src/pages/Goals.tsx`.

---

## Earlier Changes (session — 2026-05-27, evening)

### UC5, UC6, UC8 completed; DB seeded

| Change | Detail |
|---|---|
| UC5 — `DatabaseGoalsService` | Replaced `MockGoalsService`. `create()` / `list()` / `delete()` persist to `expense_goals` / `savings_goals`. `getSpending()` queries real transactions: `SUM(ABS(amount))` for negative amounts within the goal's current period window (daily / weekly / monthly / yearly), optionally filtered by `categoryId`. `getSavingsPlan()` derives monthly savings needed from the DB savings goal. |
| UC6 — `DatabaseSupportService` | Replaced mock. `submit()` inserts into `support_tickets`; `list()` returns tickets ordered newest-first. Full renderer UI: "Submit a Ticket" form (category / subject / description, validation, success state) and "My Tickets" tab with status badges and category chips. |
| UC8 — `DatabaseLiquidityService` | Replaced `MockLiquidityService`. `forecast()` starts from real summed bank balance, computes average daily net cash flow over the last 90 days of transactions, projects forward step-by-step (daily for 1w/1m, monthly for 1y). `getNetWorth()` sums bank balances + `SUM(currentPrice × quantity)` from investment assets + `SUM(estimatedValue)` from non-liquid assets. |
| DB seeded | `seeds/mock-data.sql` piped into the live container: 10 categories, 40 merchant mappings, 3 bank accounts (EUR), 17 transactions, 2 portfolios, 3 investment assets, 1 savings goal, 2 expense goals, 2 non-liquid assets. |

**Files changed:** `src/main/services/liquidity.ts`, `src/main/services/goals.ts`, `src/main/services/support.ts`, `src/main/index.ts`, `docs/projectStage.md`.

---

## Earlier Changes (session — 2026-05-27)

### Dashboard multi-currency display & responsiveness; delete actions for all entity types

| Change | Detail |
|---|---|
| Multi-currency net worth | EUR bank account balances are summed separately and shown as the primary large figure. Any non-EUR account balances (USD, GBP, CHF, …) are displayed in a smaller row beneath, each formatted in its own currency. Removed the broken `forecast:netWorth` usage that was naively summing all balances regardless of currency. |
| Dashboard responsive layout | Replaced fixed inline `gridTemplateColumns` with `.dashboard-grid` / `.dashboard-asset-grid` CSS classes in `globals.css`. Media query at 1000 px collapses the two-column layout to single-column; 640 px collapses the asset allocation/holdings sub-grid. Added `min-width: 0` to all grid children to prevent CSS grid blowout. Added `flex-wrap: wrap` to every `space-between` flex row (forecast header/footer, card section headers, donut chart legend) so text wraps instead of clipping. |
| Delete — Bank Accounts | New `bank:delete` IPC channel + `BankingService.delete()` removes the account and all its transactions from MariaDB. `useAccounts` exposes `deleteAccount`. ✕ button added to `AccountCard` (top-right, stops click propagation so it doesn't also navigate to transactions). |
| Delete — Portfolios | New `portfolio:delete` IPC channel + `PortfolioService.delete()` removes the portfolio and all its `investment_assets`. `usePortfolio` exposes `deletePortfolio`, auto-selects next portfolio if the deleted one was active. ✕ button added to each portfolio card. |
| Delete — Expense Groups | New `group:delete` IPC channel + `GroupService.delete()` cascade-removes splits → expenses → members → group. `useGroups` exposes `deleteGroup`. ✕ button added inline in the group sidebar list. |
| Delete — Non-Liquid Assets | New `asset:delete` IPC channel + `AssetService.delete()` removes the row from `non_liquid_assets`. `useAssets` exposes `deleteAsset`. ✕ button added to `AssetCard`. |
| DB seeded | `seeds/mock-data.sql` run against the MariaDB instance; 17 transactions, 10 categories, 4 bank accounts (3 EUR, 1 USD), 2 portfolios, 3 investment assets, 2 non-liquid assets, 2 goals, 40 merchant mappings. |

**Files changed (backend):** `src/shared/ipc.ts`, `src/main/ipc.ts`, `src/preload/index.ts`, `src/main/services/banking.ts`, `src/main/services/portfolio.ts`, `src/main/services/groups.ts`, `src/main/services/assets.ts`.
**Files changed (frontend):** `src/renderer/src/globals.css`, `src/renderer/src/pages/Dashboard.tsx`, `src/renderer/src/pages/Accounts.tsx`, `src/renderer/src/pages/Portfolio.tsx`, `src/renderer/src/pages/Groups.tsx`, `src/renderer/src/pages/Assets.tsx`, `src/renderer/src/components/domain/AccountCard.tsx`, `src/renderer/src/hooks/useAccounts.ts`, `src/renderer/src/hooks/usePortfolio.ts`, `src/renderer/src/hooks/useGroups.ts`, `src/renderer/src/hooks/useAssets.ts`.

---

## Earlier Changes (session — 2026-05-26, evening)

### Single-file-per-service architecture; all user-data domains persist

| Change | Detail |
|---|---|
| Service consolidation | The interface/impl pairs `banking.ts`/`bankingDb.ts`, `categories.ts`/`categoriesDb.ts`, `portfolio.ts`/`portfolioDb.ts`, `goals.ts`/`goalsDb.ts`, `assets.ts`/`assetsDb.ts`, `support.ts`/`supportDb.ts`, and `groupCalc.ts`/`groupsDb.ts` were collapsed into one file per feature. Each `src/main/services/<feature>.ts` now exports the interface and a single `Database<Feature>Service`. Eight files removed. |
| New DB-backed services | `DatabasePortfolioService`, `DatabaseGoalsService`, `DatabaseAssetService`, `DatabaseSupportService` added — every user action in those domains now writes to MariaDB. Dashboard / Portfolio / Goals / Assets pages now reflect DB rows. |
| Liquidity wiring | `MockLiquidityService` is now constructed with the real `DatabaseBankingService`, so the dashboard's net-worth / forecast read true balances out of `bank_accounts`. |
| Mock data extraction | The hard-coded fixture arrays that used to be inlined in `Mock*Service` classes were moved to `apps/desktop/seeds/mock-data.sql`. Importing the seed populates every DB-backed table on demand; a fresh DB boots clean. |
| Env hardening | `docker-compose.yml` uses `${VAR:?…}` for `DB_USER`/`DB_PASS`/`DB_NAME`/`DB_ROOT_PASSWORD` (fail-fast on missing credentials). `src/main/database.ts` requires the same vars via `requireEnv`. `.env.example` ships `<your-…>` placeholders, never usable defaults. |
| Removed flags | `USE_REAL_BANKING` / `USE_REAL_PORTFOLIO` / `USE_REAL_NEWS` dropped from `.env.example`, `index.ts`, and the readme. The mock/real swap pattern is replaced by "external sources write to our DB"; the only remaining API-key env vars are `ANTHROPIC_API_KEY` and `FINNHUB_API_KEY`. |
| Mock classes deleted | `MockBankingService`, `MockPortfolioService`, `MockGoalsService`, `MockAssetService`, `MockSupportService`, `MockCategoryService`, `MockGroupService` removed entirely (all unreferenced after the wiring change). `MockNewsService`, `MockAgentService`, `MockLiquidityService`, `MockPriceCheckService` kept as offline / procedural fallbacks. |

**Files added:** `apps/desktop/seeds/mock-data.sql`, `apps/desktop/src/main/services/groups.ts`.
**Files removed:** `apps/desktop/src/main/services/{bankingDb,categoriesDb,portfolioDb,goalsDb,assetsDb,supportDb,groupsDb,groupCalc}.ts`.

---

## Earlier Changes (session — 2026-05-26)

### Storage tech change — SQLite → MariaDB (Docker)

| Change | Detail |
|---|---|
| Database engine | Replaced embedded `better-sqlite3` with **MariaDB 11** in a Docker container (`omnifin-mariadb`). Host port `3310` → container `3306`. |
| Driver | Swapped `better-sqlite3` (sync, native) for `mysql2` (async, pure-JS). Removed `electron-rebuild` postinstall — no more native compilation. |
| Schemas | All 11 schema files rewritten from `sqliteTable` → `mysqlTable`. Type mapping: `text` PK → `varchar(32)`, `real` → `double`, `integer/boolean` → `boolean`, `integer/timestamp` → `timestamp(3)`, string enums → `mysqlEnum`. |
| Migrations | Old SQLite migrations deleted; regenerated against the MySQL dialect under `drizzle/0000_*.sql`. 19 tables, FKs preserved. |
| Service code | All `.returning()` calls refactored (mysql2 has no equivalent) — services now generate cuid2 IDs at the call site and construct return values. `.onConflictDoNothing()` → `.ignore()` (chained **before** `.values(...)`). `.onConflictDoUpdate({ target, set })` → `.onDuplicateKeyUpdate({ set })`. |
| Startup | `database.ts` now uses `mysql.createPool` with a connection retry loop (up to 30 attempts × 1s) so the Electron main process tolerates Docker still warming up. App quits cleanly with a clear error if MariaDB stays unreachable. |
| Tooling | `drizzle-kit` upgraded from `0.18` to `0.31` (0.18 doesn't understand `mysqlEnum` etc.); `drizzle.config.ts` switched to `dialect: 'mysql'`. |
| Env config | `.env.example` adds `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASS`, `DB_NAME`, `DB_ROOT_PASSWORD`. `dotenv.config()` replaced with side-effect `import 'dotenv/config'` so env is populated before `database.ts` reads it. |
| Docs | `readme.md` rewritten: Docker added as a prereq; Python/C++ toolchain section removed; new Database section documents the MySQL/Drizzle gotchas (`.ignore()` placement, no `.returning()`, etc.). |

**Files added:** `apps/desktop/docker-compose.yml`.
**Files removed:** `better-sqlite3`/`@types/better-sqlite3`/`electron-rebuild` deps; the `postinstall` script; the old SQLite migrations.
**Files changed:** all `src/shared/schema/*.ts`, `src/main/database.ts`, `src/main/index.ts`, `src/main/services/{bankingDb,categoriesDb,groupsDb}.ts`, `drizzle.config.ts`, `.env.example`, `package.json`, `readme.md`.

### UC1 — Group expenses persisted (initial SQLite version, now on MariaDB)

| Change | Detail |
|---|---|
| `DatabaseGroupService` added | Implements the existing `GroupService` interface against the `groups` / `group_members` / `group_expenses` / `expense_splits` tables. |
| `simplifyDebts` exported | The greedy debt-simplification algorithm in `groupCalc.ts` is now exported so the mock and DB services share one implementation. |
| Service wiring | `src/main/index.ts` swapped `MockGroupService` → `DatabaseGroupService`. |
| Verified | App starts clean, schema present, inserts/reads/FK constraint enforcement all confirmed (originally on SQLite, re-verified after the MariaDB migration). |

### UC3 — Live News Feed (Finnhub API)

| Change | Detail |
|---|---|
| `FinnhubNewsService` added | Replaces `MockNewsService` when `FINNHUB_API_KEY` is set in `.env` |
| Live data source | Fetches `general` + `crypto` categories from `finnhub.io/api/v1/news` in parallel |
| Keyword tagging | Articles are tagged locally using a keyword→tag map covering: `crypto`, `etf`, `greece`, `economy`, `stocks`, `investing`, `forex` |
| Deduplication + sort | Articles from both categories are merged, deduplicated by ID, and sorted newest-first |
| 15-minute cache | Results are cached in the main process to avoid burning API quota on every navigation |
| Graceful fallback | If no API key is set, `MockNewsService` is used automatically — no crash |
| Article modal | Clicking any article card opens an overlay showing the full summary, source, timestamp, and tags |
| Modal UX | Closes on: ✕ button, backdrop click, or Escape key. "Read full article →" opens the URL in the system browser |
| `.env.example` updated | `NEWS_API_KEY` renamed to `FINNHUB_API_KEY` |

**Files changed:**
- `src/main/services/news.ts` — added `FinnhubNewsService`, unified `TAG_KEYWORDS`
- `src/main/index.ts` — wires Finnhub when `FINNHUB_API_KEY` env var is present
- `src/renderer/src/pages/NewsFeed.tsx` — added `ArticleModal` component, wired card `onClick`
- `.env.example` — updated key name
- `.env` — created (gitignored) with real API key

### Session — 2026-05-26 (cont.)

| Change | Detail |
|---|---|
| Repo reorganized | Created `docs/` and moved `HANDOFF.md`, `omnifin_dev_guide.md`, `projectStage.md`, `technicalReference.md`, `1o Παραδοτέο ΤΛ.pdf`, `omnifin_class_diagram.png`, and `useCases.txt` into it via `git mv` (history preserved). `readme.md` stays at repo root |
| Favicon cache | Added an in-memory `Map<domain, dataUrl>` in `src/main/ipc.ts` so each publisher domain is fetched from Google's s2 endpoint once per process lifetime. Previously every news-card mount triggered a fresh IPC + network round-trip for the same handful of domains |

**Files changed:**
- repo root → `docs/` (7 files moved)
- `src/main/ipc.ts` — added `faviconCache` Map around `fetchFavicon`

---

## Use Case Status

| UC | Name | Status | Backend | UI |
|---|---|---|---|---|
| UC1 | Group Expense Splitting | **Complete** | MariaDB (real) | Complete + delete group |
| UC2 | Investment Portfolios | Partial | MariaDB (real) | Connect + delete portfolio; real price data TBD |
| UC3 | Personalized News Feed | **Live** | **Finnhub API** (real) | Complete + article modal |
| UC4 | Non-Liquid Assets | Partial | MariaDB (real) | Add + delete asset; price comparison synthetic |
| UC5 | Expense Reduction Goals | **Complete** | MariaDB (real spending from transactions) | Create + delete + real spending progress bars |
| UC6 | Support / Help Center | **Complete** | MariaDB (real) | Submit form + My Tickets tab with status badges |
| UC7 | AI Agent (NER) | Functional | Real (Claude API when key set) | Complete |
| UC8 | Financial Profile / Dashboard | **Complete** | Real banking + real forecast; connection check, sync, asset insight, re-auth | Connection bar + Sync All; account & asset drill-down modals; categorize inline; auth-error re-auth flow |
| UC9 | Bank Account Connection | **Complete** | MariaDB (real) | 4-step wizard + delete account |
| UC10 | Transaction Categorization | **Complete** | MariaDB (real) | Full category/confirm/bulk UI |
| UC11 | Financial Obligation Planning | **Complete** | MariaDB (real) | Obligations tab: plan cards, reserve modal, create modal |
| UC12 | Export Financial Report | **Complete** | PDF + CSV; SHA-256 checksum; partial-failure warnings; 5 MB split; export history in MariaDB | Named presets, account selection, preview step, email delivery, history log |

---

## What Is Fully Real (persists, survives restart)

- Bank accounts — stored in MariaDB (create + delete)
- Transactions — stored in MariaDB; deleted with their parent account
- Transaction categories and merchant mappings — stored in MariaDB
- News preferences (saved tags) — stored in memory for now (table exists in MariaDB but not yet wired)
- Groups, members, expenses, and splits — stored in MariaDB (create + delete, cascade)
- Portfolios and investment assets — stored in MariaDB (create + delete, cascade)
- Non-liquid assets — stored in MariaDB (add + delete)
- Goals (savings + expense) — stored in MariaDB (create + delete)
- Savings-plan obligations — stored in MariaDB (create + delete + reserve amount, progress computed server-side)
- Export history — stored in MariaDB (`export_history` table); every completed file export logged with format, preset, sections, checksum, and warnings

All persistence is in a single MariaDB container (`omnifin-mariadb`), volume `desktop_omnifin-mariadb-data`. Stop with `docker compose down`, reset with `docker compose down -v`.

To populate a fresh DB with demo data:
```bash
docker exec -i omnifin-mariadb mariadb -u"$DB_USER" -p"$DB_PASS" "$DB_NAME" < seeds/mock-data.sql
```

---

## What Needs Doing to Reach Production

### Medium priority
- **UC2 Portfolio** — connect real brokerage API or expand MetaMask/EVM wallet fetching
- **UC3 News** — news tag preferences currently save to in-memory; wire to the existing `news_preferences` MariaDB table so preferences survive restarts
- **UC4 Assets** — implement real price comparison logic (currently returns mock comparison data)

### Low priority / polish
- ~~**IBAN validation**~~ — **Done.** `validateIbanChecksum()` (ISO 7064 MOD-97-10) exported from `shared/schema/bank.ts`; used in both the Zod `ConnectBankInput` refine and the `validateIban()` UI function in `Accounts.tsx`.
- ~~**Error boundaries**~~ — **Done.** `ErrorBoundary` class component wraps `<App>` in `main.tsx`; unhandled renderer errors show a styled error screen instead of a blank page.

---

## How to Run

```bash
cd apps/desktop
cp .env.example .env       # first time — fill in DB_USER / DB_PASS / DB_NAME / DB_ROOT_PASSWORD (placeholders in .env.example are not usable); add FINNHUB_API_KEY / ANTHROPIC_API_KEY for the live integrations
docker compose up -d       # start MariaDB on host port 3310
npm install                # first time (no native build needed anymore)
npm run dev                # Electron + Vite HMR; waits for MariaDB, runs migrations, opens window
```

Stop the database:
```bash
docker compose down        # keeps data
docker compose down -v     # wipes the volume
```

TypeScript check before committing:
```bash
npm run typecheck
```

Build for distribution:
```bash
npm run build
```

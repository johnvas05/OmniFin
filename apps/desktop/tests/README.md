# OmniFin — Desktop Test Suite

This directory holds the unit and component tests for the OmniFin desktop app. The
suite runs on **Vitest 4** and currently covers **18 test files / 399 tests**.

```bash
npm test                      # watch mode
npx vitest run                # one-shot, whole suite
npx vitest run tests/services/banking.test.ts   # a single file
npm run test:coverage         # with V8 coverage report
```

---

## 1. Testing methodology

The cases here are designed with the classic black-box and white-box techniques:

- **Equivalence Class Partitioning** — each input is split into valid/invalid
  classes and one representative is tested per class (e.g. `MARKET < 0`,
  `0 ≤ MARKET < 50`, …). You see this in the threshold/period/chain/IBAN tests.
- **Boundary Value Analysis** — the edges of every class get their own case
  (`79.9%` vs `80%` vs `80.1%`, `months = 0 → clamped to 1`, `0.001` vs `0.01`
  settlement thresholds, empty/over-length IBANs).
- **Basic-path / branch coverage (white-box)** — for each function we aim to
  exercise every decision branch at least once (the `V(G) = P + 1` idea):
  found/not-found, null/non-null mapping, duplicate-guard taken/not-taken,
  expired/healthy session, etc.
- **Cents rounding** is asserted explicitly wherever money is divided
  (`perHeadAmount`, `calcMonthlyAmount`, debt simplification, balance forecast).

---

## 2. Layered architecture

Tests are organised in four layers; the mocking policy is stricter as you go up.

| Layer | Folder | What it tests | Mocking policy |
|-------|--------|---------------|----------------|
| **L1 — Logic** | `tests/logic/` | Pure business functions | **No mocks.** Deterministic inputs → outputs only. |
| **L2 — Services** | `tests/services/` | Main-process service classes | Strict mocks for the Drizzle **DB**, Electron, and external APIs (OpenAI/OpenRouter, viem/Web3, mock-bank). |
| **L3 — Stores** | `tests/components/stores.test.ts` | Zustand renderer stores | State-only; no DOM. |
| **L4 — Components** | `tests/components/*.tsx` | React pages/components | jsdom + Testing Library; `window.api` and hooks mocked. |

Vitest splits these into two **projects** (see `vitest.config.ts`):

- `node` project → everything except `tests/components/**` (environment: `node`).
- `dom` project → `tests/components/**` (environment: `jsdom`, loads
  `tests/setup.ts` which installs `@testing-library/jest-dom` matchers and the
  shared `window`/`window.api` bootstrap).

Every L2–L4 file calls `vi.clearAllMocks()` in `beforeEach` so call counts and
return queues never leak between tests.

### The Drizzle chain stub

DB-backed services are tested without a real database. Each service test defines a
small fluent stub, `q(result)`, whose every builder method (`from`, `where`,
`orderBy`, `limit`, `values`, `innerJoin`, …) returns `this`, and whose `.then`
resolves to `result`. So `db.select().from(x).where(y)` is awaitable and yields the
rows you injected. `vi.mocked(db.select).mockReturnValueOnce(q([...]))` lets each
query in a method return a distinct result set in call order.

---

## 3. File-by-file reference

### Layer 1 — Pure logic (`tests/logic/`) — no mocks

| File | Unit under test | Coverage highlights |
|------|-----------------|---------------------|
| `expenseSplitting.test.ts` (24) | `roundCents`, `perHeadAmount`, `simplifyDebts` | Half-up rounding at the 3rd decimal, even/odd-cent splits, zero-count guard, debt-graph simplification (A→B + B→C ⇒ A→C), sub-cent (`< 0.01`) net balances ignored. |
| `liquidityForecast.test.ts` (31) | `buildForecastPoints`, `calcNetWorth` | Point counts per period (1w=8, 1m=31, 1y=13), date spacing (1/1/30-day steps), monotonic balance arithmetic, overdraft (negative start), cents rounding, large-value finiteness. |
| `goalThresholds.test.ts` (43) | `calcProgress`, `calcMonthlyAmount`, `monthsBetween`, `applyReservation`, `isThresholdBreached`, `periodStart` | Progress 0/50/100/over-100, months clamped to ≥1, reservation capping at max, **threshold boundary 79.9 / 80 / 80.1**, division-by-zero guards, weekly period start snapping to Monday, no date mutation. |
| `categoryMatching.test.ts` (41) | `extractMerchantKey`, `findCategoryByMerchant`, `buildMappingIndex`, `merchantContains`, `applyHeuristics`, `autoMatch` | First-token extraction, case-insensitivity, last-write-wins map building, heuristic rules per category (streaming→subscriptions, fuel→transport, …), and the precedence rule **user mapping wins over heuristic**. |

### Layer 2 — Services (`tests/services/`) — strict mocks

| File | Service | Coverage highlights |
|------|---------|---------------------|
| `banking.test.ts` (33) | `DatabaseBankingService` + `validateIbanChecksum` | IBAN checksum (valid UK/DE, spaces, case, bad check digits, too short, empty). Service takes injected `authService` + `mockBankApi`; accounts merge **live** bank data via `getByIban` (with `''/0/EUR` fallback when absent), `connect` authenticates + guards duplicate IBANs + bulk-imports & auto-categorises transactions, `getTotalBalance` sums live balances (incl. overdraft), `sync` throws `AUTH_ERROR` on an expired session. |
| `categories.test.ts` (26) | `DatabaseCategoryService` | `list`, single-tx `assign` vs `bulkByMerchant` (tx found / not found), `create` (with/without icon, re-fetch-failure throw), `bulkReassign` count (numeric-string coercion, no-match → 0), pure `autoMatch` heuristics doing **no DB calls**. |
| `groups.test.ts` (42) | `DatabaseGroupService` | `create` inserts group **and** owner-member; `list` merges owned + joined groups (null description → undefined); `delete` issues 4/5 statements (invites, splits when expenses exist, expenses, members, group); member add/remove guards; expense splitting & balances; `linkTransaction` from a bank tx (abs value, em-dash description merge). Banking + auth services are stubbed. |
| `goals.test.ts` (29) | `DatabaseGoalsService` | `create` for savings/expense goals (default threshold 80, default monthly period), **duplicate-name guard** throw paths (case-insensitive), `delete` from both tables, savings-plan progress + monthly amount (rounded to cents, ≥1-month clamp). |
| `web3.test.ts` (16) | `Viem3Service` | `isValidEVMAddress` (checksummed, lowercase, non-hex, empty, wrong length, no-0x) delegating to viem; `resolveChain` mapping names → chain ids (ethereum=1, polygon=137, arbitrum=42161, optimism=10, base=8453), case-insensitive, unknown → null. |
| `agent.test.ts` (13) | `AgentService` (OpenAI/OpenRouter) + `MockAgentService` | OpenAI SDK and the env-guarded DB are mocked. Constructor wires the client to the OpenRouter base URL; `process` covers clarification-needed (missing amount), extraction failure, and the happy path (extract → persist → advice); `processBulkCash` empty + positive-only filtering; `advise` for found/not-found assets and empty-advice; `MockAgentService` canned responses. |
| `assetInsight.test.ts` (8) | `buildAssetInsight` | Deterministic price-history series (length, ends at current price, chronological, per-class base risk, never negative, crypto > bond volatility). *(Not part of the 16-file brief; kept for completeness.)* |
| `bankingConnections.test.ts` (7) | `DatabaseBankingService` (UC8) | Connection status reporting, `expireSession` → `auth_error`, `sync` auth-guard, `reauth` clearing the expired flag / propagating bad-credential errors. *(Companion to `banking.test.ts`.)* |

### Layer 3 — Stores (`tests/components/stores.test.ts`, 22)

Zustand stores tested as pure state machines (no DOM): `accountStore`,
`goalStore`, `groupStore`. Covers initial state, setters replacing/clearing
collections, selection set/clear, per-id spending updates, add/remove-by-id
(including no-op when id is absent), and loading toggles.

### Layer 4 — React components (`tests/components/*.tsx`) — jsdom

| File | Component | Coverage highlights |
|------|-----------|---------------------|
| `Accounts.test.tsx` (7) | Accounts page | Loading spinner, bank names + labels, formatted balances, empty state, connect-wizard open, `sync` called with the account id. |
| `CategoryPicker.test.tsx` (13) | CategoryPicker modal | Hidden when `open=false`, pick vs create views, bulk-reassign checkbox (hidden when tx is null), Apply disabled until a category is chosen, `onAssign`/`onCreateCategory` payloads (trimmed name + icon), validation error on empty name, back/cancel flows. |
| `Dashboard.test.tsx` (13) | Dashboard page | Loading spinner, EUR hero balance, accounts strip, goals section (+ empty state), news (+ empty state), forecast period buttons firing `setForecastPeriod`, AI widget CTA, portfolio allocation (+ empty state). |
| `Goals.test.tsx` (14) | Goals page | Loading spinner, header counts, three tabs, expense-goal card, **Over-budget / Approaching-limit badges** (threshold boundaries), empty state, create-goal modal + empty-name validation, savings-goal 40% progress (2000/5000), obligations tab. Mocks the `useGoals` hook and the `window.api` IPC methods (incl. the mount-effect `goal:sweepExpired` / `obligation:checkAlerts`). |
| `GroupBalanceCard.test.tsx` (17) | GroupBalanceCard | Settled / Owes / Is-owed states, member + counterparty names, net-balance footer visibility, and **settlement boundary** cases (`0.001` settled vs `0.01` / `-0.01` not settled). |

---

## 4. Conventions for adding tests

1. Put pure functions under `tests/logic/` and keep them **mock-free**.
2. For a new service, copy the `q()` chain stub and inject stubbed
   `authService` / external APIs through the constructor — never hit a real DB.
3. For a component, mock its data hook and the `window.api` methods it calls
   **on mount** (a missing mount-effect method throws and fails every case).
4. Always `vi.clearAllMocks()` in `beforeEach` for L2–L4.
5. For every branch, add the boundary on each side of the decision, and assert
   cents rounding wherever money is divided.
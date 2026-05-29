# OmniFin Unit Test Suite — Reference

> **Framework:** Vitest 4.1.7 · **Renderer:** @testing-library/react 16 (jsdom) · **Branch:** dev  
> **Test root:** `apps/desktop/tests/`  
> **Run:** `cd apps/desktop && npx vitest run`  
> **Current:** 331 passed / 52 failed across 18 files.

> ⚠️ **State note (2026-05-29).** The "all passing" baseline this doc originally described is stale: the auth/multi-user + MariaDB + mockBankApi refactors drifted several suites without updating them. The **52 remaining failures** are concentrated in `tests/services/{banking,groups,goals,agent}.test.ts` (old constructors / call shapes) and `tests/components/Goals.test.tsx` (stale `useGoals` mock) — an open cleanup item, unrelated to current features.
>
> **Config:** `vitest.config.ts` was migrated off `environmentMatchGlobs` (removed in Vitest 4) to `test.projects` — a `node` project (logic/service tests) and a `dom` project (`environment: 'jsdom'` + `setupFiles: ['tests/setup.ts']` for `tests/components/**`).
>
> **UC8 additions (passing):** `tests/services/assetInsight.test.ts` (pure: deterministic price series, risk-by-asset-class, change%), `tests/services/bankingConnections.test.ts` (connection status, `expireSession`/`sync` AUTH_ERROR guard, `reauth` success + bad-creds — constructed with mocked `db`/`authService`/`mockBankApi`). `tests/components/Dashboard.test.tsx` updated for the new `useDashboard` contract (`connections`/`reload`/`refreshConnections`).

---

## Architecture

Tests are organized into four layers:

| Layer | Scope | Mocks |
|-------|-------|-------|
| **1** | Pure business logic (no side effects) | None |
| **2** | Service classes (DB/API calls) | Drizzle `db`, external SDKs |
| **3** | Zustand stores | None (in-memory state) |
| **4** | React components / pages | Hooks, `window.api`, router |

### Key mock patterns

**Drizzle fluent-chain mock** (`makeChain<T>(result)`) — used in service tests:
```ts
function makeChain<T>(result: T) {
  const c: Record<string, unknown> = {}
  ;['from','where','limit','orderBy','set','values','onDuplicateKeyUpdate']
    .forEach((m) => { c[m] = vi.fn().mockReturnValue(c) })
  c['then']    = (f, r) => Promise.resolve(result).then(f, r)
  c['catch']   = (r)    => Promise.resolve(result).catch(r)
  c['finally'] = (f)    => Promise.resolve(result).finally(f)
  return c
}
```

**`vi.hoisted` for mock variables** — required so mock variables are accessible inside `vi.mock()` factory functions:
```ts
const { dbMock } = vi.hoisted(() => ({
  dbMock: { select: vi.fn(), insert: vi.fn(), update: vi.fn(), delete: vi.fn() },
}))
vi.mock('../../src/main/database', () => ({ db: dbMock }))
```

**ES6 class constructor mock** — must use regular `function`, not arrow:
```ts
const AnthropicMock = vi.fn(function (this: { messages: { create: typeof createMsgMock } }) {
  this.messages = { create: createMsgMock }
})
vi.mock('@anthropic-ai/sdk', () => ({ default: AnthropicMock }))
```

**Zustand store reset** between tests:
```ts
beforeEach(() => {
  useAccountStore.setState({ accounts: [], totalBalance: 0, isLoading: false, selectedAccountId: null })
})
```

**`window.api` per-test setup** (overrides the Proxy stub from `setup.ts`):
```ts
Object.defineProperty(window, 'api', {
  value: { 'obligation:listAll': vi.fn().mockResolvedValue([...]) },
  writable: true, configurable: true,
})
```

**Async component render** (for components with `useEffect` that fire IPC calls on mount):
```ts
async function renderGoals() {
  let result: ReturnType<typeof render>
  await act(async () => { result = render(<Goals />) })
  return result!
}
```

**Radix UI tab switching** — `fireEvent.click` does not reliably trigger Radix Tabs; use `@testing-library/user-event`:
```ts
const user = userEvent.setup()
await user.click(screen.getByRole('tab', { name: /savings goals/i }))
```

---

## File-by-file reference

### `tests/setup.ts`

Global test bootstrap. Imports `@testing-library/jest-dom` matchers and stubs `window.api` as a `Proxy` that returns `vi.fn().mockResolvedValue(undefined)` for any channel not explicitly overridden in a test.

---

### `tests/services/goals.test.ts` — Layer 2 (27 tests)

**Subject:** `DatabaseGoalsService` (`src/main/services/goals.ts`)  
**Mocks:** `db` (Drizzle), `createId` (@paralleldrive/cuid2)

| Group | Tests |
|-------|-------|
| `list()` | returns all goals for the authenticated user |
| `create()` | savings goal, expense goal, default values (limitAmount 0, threshold 80) |
| `delete()` | deletes by id |
| `getSavingsPlan()` | null when no goal found; progress %; monthly calc; rounding (Math.ceil); minimum 1 month |
| `getSpending()` | no categoryId → 0; no accounts → 0; sums real spending for current period |
| `createObligation()` | 6-month plan; rounding; min-1-month guard; recurring flag |
| `reserveAmount()` | updates reservedAmount; caps at total amount; no-op on already-funded |
| `deleteObligation()` | removes obligation row |

---

### `tests/services/web3.test.ts` — Layer 2 (16 tests)

**Subject:** `Viem3Service` (`src/main/services/web3.ts`)  
**Mocks:** `viem.isAddress`

| Group | Tests |
|-------|-------|
| `isValidEVMAddress()` | valid checksummed address; valid lowercase; non-hex string; empty string; wrong length (41 chars); missing 0x prefix; delegates to `isAddress` |
| `resolveChain()` | ethereum, polygon, bsc, arbitrum, optimism (all case-insensitive); unknown chain → null; empty string → null |

---

### `tests/services/agent.test.ts` — Layer 2 (14 tests)

**Subject:** `AgentService`, `MockAgentService` (`src/main/services/agent.ts`)  
**Mocks:** `@anthropic-ai/sdk` (Anthropic class constructor)

| Group | Tests |
|-------|-------|
| Instantiation | creates with API key |
| `analyzeTransaction()` happy path | returns `{ success: true, category, advice }`; calls API twice (extract + advice); fallback message when advice returns no text |
| Extraction failure | no `tool_use` block → `{ success: false }`; API error → `{ success: false }`; non-Error throw |
| `clarification_needed` | missing amount; missing merchant; both missing; non-transaction context skips check |
| Advice failure | still returns `{ success: true }` with null advice |
| `MockAgentService` | returns mock response without calling Anthropic API |

---

### `tests/components/stores.test.ts` — Layer 3 (22 tests)

**Subjects:** `useAccountStore`, `useGoalStore`, `useGroupStore`  
**Mocks:** None (pure in-memory Zustand stores)

| Store | Actions tested |
|-------|----------------|
| `accountStore` | initial state; `setAccounts` (replace, clear); `selectAccount` (set, null); `setTotalBalance`; `setLoading` |
| `goalStore` | initial state; `setGoals`; `addGoal`; `removeGoal` (by id, no-op on missing); `setSpending` (new, update without affecting others); `setLoading` |
| `groupStore` | initial state; `setGroups`; `selectGroup` (set, null); `setMembers`; `setBalances`; `setLoading` |

---

### `tests/components/Accounts.test.tsx` — Layer 4 (7 tests)

**Subject:** `src/renderer/src/pages/Accounts.tsx`  
**Mocks:** `useAccounts` hook, `useAccountStore`; wraps in `<MemoryRouter>`

| Scenario | What is verified |
|----------|-----------------|
| Loading state | spinner rendered, no account cards |
| Account list | both bank names visible; label shown; balances formatted (el-GR locale with `.` thousands separator) |
| Empty state | "No accounts connected" message |
| Connect modal | wizard opens on button click; first step shows "Select Bank" |
| Sync | `sync(accountId)` called with correct id |

---

### `tests/components/CategoryPicker.test.tsx` — Layer 4 (13 tests)

**Subject:** `src/renderer/src/components/domain/CategoryPicker.tsx`  
**Mocks:** None — all behaviour driven by props callbacks

| Scenario | What is verified |
|----------|-----------------|
| `open=false` | no `[role="dialog"]` in DOM |
| Pick view | title "Assign Category"; merchant name present; bulk checkbox unchecked; Apply button disabled |
| Assign flow | clicking "+ New category" shows create view |
| Create view | placeholder text visible; empty name shows validation error; `onCreateCategory` called with trimmed name and icon |
| Navigation | successful creation returns to pick view; Back button returns to pick view |
| No-transaction variant | bulk checkbox absent when `transaction=null` |
| Close | `onClose` called on Cancel |

> **Note:** `Input` component does not wire `htmlFor`/`id` — queries use `getByPlaceholderText`.

---

### `tests/components/Dashboard.test.tsx` — Layer 4 (13 tests)

**Subject:** `src/renderer/src/pages/Dashboard.tsx`  
**Mocks:** `useDashboard`, `useAccounts`, `useAccountStore`; wraps in `<MemoryRouter>`

| Scenario | What is verified |
|----------|-----------------|
| Loading state | Eurobank name absent while loading |
| Net worth / balances | EUR total formatted (el-GR: `6.141`); account bank names in strip |
| Goals sidebar | "Financial goals" heading; goal names; "No goals set yet" empty state |
| News section | article title rendered; "No news available" empty state |
| Forecast chart | period buttons 1w / 1m / 1y present; clicking calls `setForecastPeriod` |
| AI widget | "Ask AI anything" CTA present |
| Portfolio | platform name ("Degiro"); "No portfolios connected" empty state |

---

### `tests/components/Goals.test.tsx` — Layer 4 (14 tests)

**Subject:** `src/renderer/src/pages/Goals.tsx`  
**Mocks:** `useGoals` hook; `window.api` for `obligation:listAll / create / reserve / delete`

> The page calls `window.api['obligation:listAll']()` in a `useEffect` on mount, so `renderGoals` must be wrapped in `await act(async () => {...})`. Tab triggers are Radix UI elements requiring `userEvent.click` rather than bare `fireEvent.click`.

| Scenario | What is verified |
|----------|-----------------|
| Loading | spinner; goal cards absent |
| Header | "Goals & Budgets" heading; counts subtitle ("2 goals · 1 budgets · 1 savings · 1 obligations") |
| Tab triggers | all three `role="tab"` elements present (disambiguated from subtitle text) |
| Expense tab | card name + "On track" badge (62.5%); "Over budget" badge; "Approaching limit" badge (87.5%); empty state |
| Create goal modal | opens on "+ New Goal"; `Dialog.Title` heading present; empty name triggers validation error |
| Savings tab | "Emergency Fund" card; "40%" progress for 2000/5000 |
| Obligations tab | "Car Purchase" card after tab switch; "+ New Obligation" button |

---

### `tests/components/GroupBalanceCard.test.tsx` — Layer 4 (17 tests)

**Subject:** `src/renderer/src/components/domain/GroupBalanceCard.tsx` *(new component)*  
**Mocks:** None — pure props-based component

`MemberBalance` shape: `{ memberId, memberName, owes: [{to, toName, amount}], isOwed: [{from, fromName, amount}], netBalance }`

| Scenario | What is verified |
|----------|-----------------|
| Member name | always rendered in header |
| Settled (`netBalance ≈ 0`) | "Settled" badge; no net balance footer; no owes/isOwed sections |
| Debtor (`netBalance < −0.005`) | "Owes" badge; member name; each `→ toName` debt row; net balance footer; no `←` rows |
| Creditor (`netBalance > 0.005`) | "Is owed" badge; member name; each `← fromName` credit row; net balance footer; no `→` rows |
| Precision boundary | `0.001` treated as settled; `±0.01` treated as debtor/creditor |

---

## Running individual suites

```bash
cd apps/desktop

# All tests
npx vitest run

# Single file
npx vitest run tests/services/goals.test.ts
npx vitest run tests/components/Goals.test.tsx

# Watch mode
npx vitest
```

## Dependencies added

| Package | Version | Purpose |
|---------|---------|---------|
| `vitest` | ^4.1.7 | Test runner |
| `@vitejs/plugin-react` | — | JSX transform for vitest |
| `@testing-library/react` | ^16.3.2 | Component rendering |
| `@testing-library/jest-dom` | ^6.9.1 | Custom DOM matchers |
| `@testing-library/user-event` | ^14.6.1 | Realistic event simulation (needed for Radix UI) |
| `jsdom` | — | Browser-like DOM environment |

# OmniFin — Complete Technical Reference

> **Purpose of this document:** Self-contained reference for the OmniFin project's architecture, tech stack, patterns, and conventions. Use it as a development guide, onboarding document, or as context when prompting AI coding agents.

---

## 1. Project Overview

**OmniFin** is a **desktop application** (Electron) that consolidates a user's entire financial life into a single hub:

- **Bank accounts** — real-time balances, transaction history, auto-categorization
- **Investment portfolios** — traditional brokerage platforms + blockchain/Web3 wallets
- **Non-liquid assets** — real estate, vehicles, with market price comparison
- **Group expenses** — split costs with roommates, travel groups, etc.
- **Financial goals** — savings targets, expense reduction thresholds, obligation planning
- **AI agent** — natural language interface for adding/deleting financial entries, with personalized advice
- **News feed** — personalized financial news filtered by user's investment profile

**Team:** 6 developers (3rd/4th year university students)
**Development platforms:** macOS, Windows, Linux
**Target platform:** Desktop (Electron — macOS, Windows, Linux)
**Language:** TypeScript (100% of codebase — no Python, no polyglot boundary)

---

## 2. Use Cases (Summary)

| UC | Name | Core Functionality |
|---|---|---|
| UC1 | Group Expense Splitting | Create groups, add members (real or dummy), log expenses, auto-calculate debts/credits per member |
| UC2 | Investment Portfolios | Connect brokerage platforms or blockchain wallets (EVM), view asset values, real-time performance charts |
| UC3 | Personalized News Feed | Select interest tags (manual or auto-detected from portfolio), filter financial news, open articles |
| UC4 | Non-Liquid Assets | Add real estate/vehicles with details, system compares price against market data, flag outliers |
| UC5 | Expense Reduction Goals | Set named goals with target amount, time period, and notification thresholds; alerts when approaching limit |
| UC6 | Support Page | Submit support tickets via form, option to use AI assistant first, cookie consent for diagnostics |
| UC7 | AI Agent (NER-driven) | Chat interface: select action (ADD/DELETE) → entity type (expense/income/goal) → natural language input → entity extraction → validate → write to DB → generate advice/warnings |
| UC8 | Financial Profile Summary | Dashboard with aggregate balances, per-account transactions, liquidity forecast, investment overview with charts |
| UC9 | Bank Account Connection | Select bank → enter credentials → confirm account mapping → add labels → view balances. Fallback: request new bank |
| UC10 | Transaction Categorization | Auto-categorize by merchant name lookup; user can override, create new categories, bulk-reassign |
| UC11 | Financial Obligation Planning | Define future expense → system calculates monthly savings needed → virtual earmarking → progress tracking → recurrence option |

---

## 3. Architecture

### 3.1 Process Model

OmniFin runs as a standard Electron application with **two processes**:

```
┌─────────────────────────────────────────────────┐
│                 Electron App                     │
│                                                  │
│  ┌──────────────┐        ┌────────────────────┐ │
│  │   Renderer    │  IPC   │   Main Process     │ │
│  │   (React)     │◄──────►│   (Node.js)        │ │
│  │               │        │                    │ │
│  │  • UI/UX      │        │  • MySQL/Drizzle   │ │
│  │  • Zustand    │        │  • Banking Service │ │
│  │  • Recharts   │        │  • Web3 (viem)     │ │
│  │  • Forms/Zod  │        │  • OpenRouter LLM  │ │
│  │               │        │  • News Service    │ │
│  └──────────────┘        └────────────────────┘ │
│         ▲                         │              │
│         │    contextBridge        │              │
│         └─────(preload)───────────┘              │
└─────────────────────────────────────────────────┘
                                    │
                    ┌───────────────┼───────────────┐
                    ▼               ▼               ▼
              OpenRouter API  Banking APIs     EVM Blockchains
              (HTTPS)         (HTTPS/Mock)     (JSON-RPC)
```

**There is no separate backend server.** The Electron main process handles all business logic, database access, and external API calls. The renderer communicates with it via typed IPC through Electron's `contextBridge`.

### 3.2 Data Flow

```
User interaction (Renderer)
  → contextBridge IPC call
    → Main process handler
      → Drizzle ORM / MySQL (read/write)
      → External API call (if needed)
    → Returns typed response
  → Zustand store update
  → React re-render
```

### 3.3 AI Agent Data Flow (UC7)

```
User natural language input (Renderer)
  → IPC: 'agent:process'
    → Main process AgentService
      → OpenRouter LLM (structured output) → entities extracted
      → MySQL query → relevant user context retrieved
      → OpenRouter LLM (advice generation) → advice/warning generated
    → Returns AgentResponse
  → Zustand agent store update
  → Chat UI re-render
```

---

## 4. Technology Stack

### 4.1 Complete Technology Table

| Layer | Technology | Version | Purpose |
|---|---|---|---|
| Desktop runtime | Electron | 39.x | Chromium + Node.js desktop wrapper |
| Build tooling | Vite | 7.x | HMR, TypeScript compilation, bundling |
| Electron + Vite integration | electron-vite | 5.x | Coordinates Vite with Electron's multi-process model |
| UI framework | React | 19.x | Component-based UI |
| Language | TypeScript | 5.9 (strict mode) | Type safety across entire codebase |
| Styling | Tailwind CSS | 4.x | Utility-first CSS, CSS variable theming |
| Accessible UI primitives | Radix UI | latest | Unstyled, accessible: Dialog, DropdownMenu, Select, Popover, Tabs, Toast |
| Charts | Recharts | 3.x | Line, bar, pie, area charts for financial data visualization |
| State management | Zustand | 5.x | Lightweight stores for UI state and cached server data |
| Forms | React Hook Form | 7.x | Performant form handling with minimal re-renders |
| Validation / schemas | Zod | 4.x | Schema definitions shared across forms, IPC validation, and DB |
| Routing | React Router | 7.x | Client-side page routing within the renderer |
| Database | MySQL / MariaDB (via mysql2) | 3.x | Relational DB, provisioned via docker-compose (MariaDB 11) |
| ORM | Drizzle ORM | 0.45.x | TypeScript-native, lightweight, no engine binary |
| Web3 (EVM) | viem | 2.x | Typed Ethereum/EVM wallet address validation + balance fetching |
| AI / LLM | openai (via OpenRouter) | 6.x | OpenAI-compatible SDK pointed at OpenRouter for entity extraction and advice |
| Environment config | dotenv | latest | Cross-platform environment variable loading |
| Cross-platform scripts | cross-env | latest | Platform-agnostic env vars in npm scripts |
| Packaging | electron-builder | 26.x | Builds distributable macOS/Windows/Linux artifacts |
| Testing | Vitest | 4.x | Fast, Vite-native unit/integration testing |
| Component testing | @testing-library/react | latest | React component test utilities |
| Linting | ESLint | 9.x (flat config) | Code quality and import casing enforcement |
| Formatting | Prettier | 3.x | Consistent code formatting |

### 4.2 What Is Intentionally NOT in the Stack

| Technology | Why excluded |
|---|---|
| Python / FastAPI | Eliminated — the LLM is called directly from Node.js, no polyglot boundary |
| LangChain / LangGraph | Overkill — agent flow is a simple state machine in TypeScript |
| ChromaDB / vector store | Unnecessary — "retrieval" is SQL queries against structured data, not semantic search |
| spaCy / GLiNER | Redundant — the LLM's structured output (tool use) handles entity extraction |
| Fastify / Express | No separate server needed — main process is the backend |
| tRPC / electron-trpc | Replaced by ~40 lines of typed IPC — same type safety, zero dependencies |
| TanStack Query | Overkill for IPC — Zustand stores with simple fetch are sufficient |
| TradingView Charts | Only needed for OHLC/candlestick trading views — Recharts covers all required chart types |
| shadcn/ui | Maintenance overhead of copied component files — Radix primitives + Tailwind is simpler |
| Redux | Zustand covers all state management needs with far less boilerplate |
| Turborepo / pnpm workspaces | Single app doesn't need monorepo orchestration — flat structure is clearer |
| Playwright | E2E testing in Electron is fragile — Vitest for logic + manual testing for UI |
| MSW | Simple mock service implementations are more straightforward |
| sqlcipher | Native compilation complexity — not needed for development/demo; document as future work |
| Prisma | Requires engine binary — problematic in Electron bundling |

---

## 5. Project Structure

```
apps/desktop/
├── electron.vite.config.ts          # Vite config for main + renderer + preload
├── package.json                     # Single package.json for the entire app
├── tsconfig.json                    # Strict mode TypeScript config
├── .env.example                     # Template for environment variables
├── .gitattributes                   # Force LF line endings (cross-platform)
├── eslint.config.mjs                # ESLint flat config
├── .prettierrc                      # Prettier config
│
├── src/
│   ├── main/                        # ═══ ELECTRON MAIN PROCESS ═══
│   │   ├── index.ts                 # App entry: window creation, lifecycle, service wiring
│   │   ├── ipc.ts                   # Registers all IPC handlers
│   │   ├── database.ts              # mysql2 pool + Drizzle migration runner (the connector)
│   │   │
│   │   └── services/                # One file per feature (25 files total — abbreviated below)
│   │       ├── auth.ts              # AuthService — bcrypt login/registration, multi-user
│   │       ├── banking.ts           # BankingService    + DatabaseBankingService    (bank_accounts, transactions)
│   │       ├── cash.ts              # DatabaseCashService — manual cash transaction ledger
│   │       ├── categories.ts        # CategoryService   + DatabaseCategoryService   (categories, merchant_mappings)
│   │       ├── portfolio.ts         # PortfolioService  + DatabasePortfolioService  (portfolios, investment_assets, de_wallets)
│   │       ├── goals.ts / goalsDb.ts# GoalsService + DatabaseGoalsService (savings_goals, expense_goals)
│   │       ├── assets.ts            # AssetService      + DatabaseAssetService      (non_liquid_assets)
│   │       ├── groups.ts            # GroupService      + DatabaseGroupService + simplifyDebts()
│   │       ├── support.ts / supportDb.ts # SupportService + DatabaseSupportService (support_tickets)
│   │       ├── news.ts              # NewsService       + FinnhubNewsService / MockNewsService fallback
│   │       ├── agent.ts             # AgentService (OpenRouter, OpenAI-compatible SDK) / MockAgentService
│   │       ├── liquidity.ts         # LiquidityService — procedural; reads real balances via DatabaseBankingService
│   │       ├── priceCheck.ts / realPriceCheckService.ts # PriceCheckService — vehicle/asset price comparison
│   │       ├── mockBankApi.ts / mockBrokerageApi.ts / realBrokerageApi.ts # external-source adapters
│   │       ├── *Calc.ts             # assetInsightCalc, categoryCalc, goalCalc, groupCalc, liquidityCalc — pure helpers
│   │       ├── web3.ts              # viem-based EVM address validation helpers
│   │       └── export.ts            # ReportExportService — PDF/CSV exports
│   │
│   ├── preload/                     # ═══ PRELOAD (CONTEXT BRIDGE) ═══
│   │   └── index.ts                 # Exposes typed API object to renderer
│   │
│   ├── shared/                      # ═══ SHARED (main ↔ renderer) ═══
│   │   ├── ipc.ts                   # IPC channel type definitions (IpcAPI)
│   │   ├── constants.ts             # App-wide constants
│   │   │
│   │   └── schema/                  # Drizzle table schemas + Zod validators
│   │       ├── user.ts
│   │       ├── bank.ts              # BankAccount, bank-related Zod schemas
│   │       ├── transaction.ts       # Transaction, TransactionCategory
│   │       ├── portfolio.ts         # Portfolio, InvestmentAsset
│   │       ├── wallet.ts            # DeWallet (blockchain wallets)
│   │       ├── group.ts             # Group, GroupMember, GroupExpense
│   │       ├── asset.ts             # NonLiquidAsset (real estate, vehicles)
│   │       ├── goal.ts              # SavingsGoal, ExpenseGoal
│   │       ├── news.ts              # NewsPreference, tags
│   │       ├── support.ts           # SupportTicket
│   │       ├── agent.ts             # Agent input/response schemas
│   │       ├── exportHistory.ts     # Export history records
│   │       └── index.ts             # Re-exports all schemas and types
│   │
│   └── renderer/                    # ═══ REACT APPLICATION ═══
│       ├── index.html               # HTML entry point
│       ├── main.tsx                  # React DOM root + router setup
│       ├── App.tsx                   # Root layout + route definitions
│       ├── globals.css              # Tailwind directives + CSS custom properties
│       │
│       ├── components/
│       │   ├── ui/                   # Reusable primitives
│       │   │   ├── Button.tsx
│       │   │   ├── Card.tsx
│       │   │   ├── Input.tsx
│       │   │   ├── Badge.tsx
│       │   │   ├── Spinner.tsx
│       │   │   ├── Modal.tsx         # Wraps Radix Dialog
│       │   │   ├── Select.tsx        # Wraps Radix Select
│       │   │   ├── Dropdown.tsx      # Wraps Radix DropdownMenu
│       │   │   ├── Tabs.tsx          # Wraps Radix Tabs
│       │   │   ├── Toast.tsx         # Wraps Radix Toast
│       │   │   └── DataTable.tsx     # Sortable/filterable table
│       │   │
│       │   ├── charts/              # Recharts wrappers
│       │   │   ├── BalanceLineChart.tsx
│       │   │   ├── AllocationPieChart.tsx
│       │   │   ├── ExpenseBarChart.tsx
│       │   │   ├── NetWorthAreaChart.tsx
│       │   │   └── LiquidityForecast.tsx
│       │   │
│       │   ├── layout/
│       │   │   ├── Sidebar.tsx
│       │   │   ├── Header.tsx
│       │   │   └── MainLayout.tsx
│       │   │
│       │   └── domain/              # Feature-specific components
│       │       ├── AccountCard.tsx
│       │       ├── TransactionRow.tsx
│       │       ├── GroupBalanceCard.tsx
│       │       ├── AssetForm.tsx
│       │       ├── GoalProgressBar.tsx
│       │       ├── NewsArticleCard.tsx
│       │       ├── AgentChatBubble.tsx
│       │       └── CategoryPicker.tsx
│       │
│       ├── pages/                    # 13 pages
│       │   ├── LoginPage.tsx          # Authentication (multi-user login/registration)
│       │   ├── Dashboard.tsx          # UC8: Financial profile summary
│       │   ├── Accounts.tsx           # UC9: Bank account management
│       │   ├── Transactions.tsx       # UC10: Transaction categorization (+ cash ledger)
│       │   ├── Portfolio.tsx          # UC2: Investment portfolios
│       │   ├── Assets.tsx             # UC4: Non-liquid assets
│       │   ├── AssetDetail.tsx        # UC4: Single non-liquid asset detail/insights
│       │   ├── Groups.tsx             # UC1: Group expense splitting
│       │   ├── Goals.tsx              # UC5, UC11: Goals & savings planning
│       │   ├── NewsFeed.tsx           # UC3: Personalized news
│       │   ├── Agent.tsx              # UC7: AI agent chat
│       │   ├── Export.tsx             # UC12: Report export
│       │   └── Support.tsx            # UC6: Support page
│       │
│       ├── stores/                   # Zustand stores (10)
│       │   ├── authStore.ts
│       │   ├── accountStore.ts
│       │   ├── transactionStore.ts
│       │   ├── portfolioStore.ts
│       │   ├── groupStore.ts
│       │   ├── assetStore.ts
│       │   ├── goalStore.ts
│       │   ├── newsStore.ts
│       │   ├── agentStore.ts
│       │   └── uiStore.ts            # Theme, sidebar, active page
│       │
│       └── hooks/                    # Custom React hooks
│           ├── useIpc.ts             # Generic typed IPC hook
│           ├── useAccounts.ts
│           ├── useTransactions.ts
│           ├── usePortfolio.ts
│           └── useAgent.ts
│
├── resources/                        # Electron app icons, static assets
│   ├── icon.png
│   ├── icon.icns                     # macOS
│   └── icon.ico                      # Windows
│
└── tests/                            # 18 test files, 399 tests (all passing)
    ├── services/                     # Main process service tests
    │   ├── banking.test.ts
    │   ├── bankingConnections.test.ts
    │   ├── agent.test.ts
    │   ├── assetInsight.test.ts
    │   ├── categories.test.ts
    │   ├── groups.test.ts
    │   ├── goals.test.ts
    │   └── web3.test.ts
    │
    ├── logic/                        # Pure business logic tests
    │   ├── expenseSplitting.test.ts
    │   ├── liquidityForecast.test.ts
    │   ├── goalThresholds.test.ts
    │   └── categoryMatching.test.ts
    │
    └── components/                   # React component tests
        ├── Accounts.test.tsx
        ├── CategoryPicker.test.tsx
        ├── Dashboard.test.tsx
        ├── Goals.test.tsx
        ├── GroupBalanceCard.test.tsx
        └── stores.test.ts
```

---

## 6. Core Patterns & Code Conventions

### 6.1 Typed IPC (Main ↔ Renderer Communication)

The entire IPC surface is defined in a single type. This is the **most important file** in the project — it defines every operation the renderer can request.

```typescript
// src/shared/ipc.ts
import type {
  BankAccount, ConnectBankInput, Transaction,
  Portfolio, ConnectPortfolioInput, Asset,
  Group, CreateGroupInput, GroupExpense, AddExpenseInput, MemberBalance,
  NonLiquidAsset, AddAssetInput, PriceComparison, PriceCheckInput,
  AgentInput, AgentResponse,
  NewsArticle,
  Goal, CreateGoalInput,
  Category, AssignCategoryInput, CreateCategoryInput,
  SupportFormInput,
} from './schema';

export type IpcAPI = {
  // ── Banking (UC8, UC9) ──────────────────────────────
  'bank:list':             () => Promise<BankAccount[]>;
  'bank:connect':          (data: ConnectBankInput) => Promise<BankAccount>;
  'bank:transactions':     (accountId: string) => Promise<Transaction[]>;
  'bank:sync':             (accountId: string) => Promise<Transaction[]>;
  'bank:totalBalance':     () => Promise<number>;

  // ── Portfolios (UC2) ───────────────────────────────
  'portfolio:list':        () => Promise<Portfolio[]>;
  'portfolio:connect':     (data: ConnectPortfolioInput) => Promise<Portfolio>;
  'portfolio:assets':      (portfolioId: string) => Promise<Asset[]>;
  'portfolio:connectWallet': (address: string, chain: string) => Promise<Portfolio>;

  // ── Groups (UC1) ───────────────────────────────────
  'group:create':          (data: CreateGroupInput) => Promise<Group>;
  'group:list':            () => Promise<Group[]>;
  'group:addMember':       (groupId: string, name: string, isDummy: boolean) => Promise<void>;
  'group:addExpense':      (data: AddExpenseInput) => Promise<GroupExpense>;
  'group:balances':        (groupId: string) => Promise<MemberBalance[]>;
  'group:linkTransaction': (groupId: string, transactionId: string, memberIds: string[]) => Promise<GroupExpense>;

  // ── Non-Liquid Assets (UC4) ────────────────────────
  'asset:add':             (data: AddAssetInput) => Promise<NonLiquidAsset>;
  'asset:list':            () => Promise<NonLiquidAsset[]>;
  'asset:priceCheck':      (data: PriceCheckInput) => Promise<PriceComparison>;

  // ── AI Agent (UC7) ─────────────────────────────────
  'agent:process':         (data: AgentInput) => Promise<AgentResponse>;

  // ── News Feed (UC3) ────────────────────────────────
  'news:feed':             (tags?: string[]) => Promise<NewsArticle[]>;
  'news:autoTags':         () => Promise<string[]>;
  'news:savePreferences':  (tags: string[]) => Promise<void>;

  // ── Goals (UC5, UC11) ──────────────────────────────
  'goal:create':           (data: CreateGoalInput) => Promise<Goal>;
  'goal:list':             () => Promise<Goal[]>;
  'goal:delete':           (goalId: string) => Promise<void>;

  // ── Categories (UC10) ──────────────────────────────
  'category:list':         () => Promise<Category[]>;
  'category:assign':       (data: AssignCategoryInput) => Promise<void>;
  'category:create':       (data: CreateCategoryInput) => Promise<Category>;
  'category:bulkReassign': (merchant: string, categoryId: string) => Promise<number>;

  // ── Support (UC6) ──────────────────────────────────
  'support:submit':        (data: SupportFormInput) => Promise<void>;

  // ── Forecasting (UC8) ──────────────────────────────
  'forecast:liquidity':    (period: '1w' | '1m' | '1y') => Promise<ForecastPoint[]>;
  'forecast:netWorth':     () => Promise<number>;
};
```

**Main process — handler registration:**

```typescript
// src/main/ipc.ts
import { ipcMain } from 'electron';
import type { IpcAPI } from '../shared/ipc';

// Type-safe handler registration helper
function handle<K extends keyof IpcAPI>(
  channel: K,
  handler: (...args: Parameters<IpcAPI[K]>) => ReturnType<IpcAPI[K]>
) {
  ipcMain.handle(channel, (_event, ...args) => handler(...(args as any)));
}

export function registerAllHandlers(deps: ServiceDependencies) {
  // Banking
  handle('bank:list', () => deps.bankingService.getAccounts());
  handle('bank:connect', (data) => deps.bankingService.connect(data));
  handle('bank:transactions', (accountId) => deps.bankingService.getTransactions(accountId));
  handle('bank:sync', (accountId) => deps.bankingService.sync(accountId));
  handle('bank:totalBalance', () => deps.bankingService.getTotalBalance());

  // Groups
  handle('group:create', (data) => deps.groupService.create(data));
  handle('group:addExpense', (data) => deps.groupService.addExpense(data));
  handle('group:balances', (groupId) => deps.groupService.calculateBalances(groupId));

  // ... register all other handlers
}
```

**Preload — expose to renderer:**

> ⚠️ **Current implementation note:** `contextBridge` cannot clone a `Proxy`, so the real `src/preload/index.ts` is **not** a Proxy — it is an **explicit allowlist** object mapping every channel name to `ipc(channel)`. When you add a new IPC channel you must add it in **three** places: `src/shared/ipc.ts` (type), `src/main/ipc.ts` (handler), **and** `src/preload/index.ts` (allowlist entry). The Proxy snippet below is illustrative only.

```typescript
// src/preload/index.ts (actual shape)
import { contextBridge, ipcRenderer } from 'electron'

function ipc(channel: string) {
  return (...args: unknown[]) => ipcRenderer.invoke(channel, ...args)
}

const api = {
  'bank:list':             ipc('bank:list'),
  'bank:checkConnections': ipc('bank:checkConnections'),
  // …one entry per channel in IpcAPI…
}

contextBridge.exposeInMainWorld('api', api)
```

**Renderer — usage in components:**

```typescript
// src/renderer/hooks/useAccounts.ts
import { useEffect } from 'react';
import { useAccountStore } from '../stores/accountStore';

export function useAccounts() {
  const { accounts, setAccounts, isLoading, setLoading } = useAccountStore();

  useEffect(() => {
    setLoading(true);
    window.api['bank:list']()
      .then(setAccounts)
      .finally(() => setLoading(false));
  }, []);

  const sync = async (accountId: string) => {
    await window.api['bank:sync'](accountId);
    const updated = await window.api['bank:list']();
    setAccounts(updated);
  };

  return { accounts, isLoading, sync };
}
```

### 6.2 Zustand Store Pattern

```typescript
// src/renderer/stores/accountStore.ts
import { create } from 'zustand';
import type { BankAccount } from '../../shared/schema';

interface AccountState {
  accounts: BankAccount[];
  selectedAccountId: string | null;
  isLoading: boolean;
  setAccounts: (accounts: BankAccount[]) => void;
  selectAccount: (id: string | null) => void;
  setLoading: (loading: boolean) => void;
}

export const useAccountStore = create<AccountState>((set) => ({
  accounts: [],
  selectedAccountId: null,
  isLoading: false,
  setAccounts: (accounts) => set({ accounts }),
  selectAccount: (id) => set({ selectedAccountId: id }),
  setLoading: (isLoading) => set({ isLoading }),
}));
```

### 6.3 Zod Schema + Drizzle Table Pattern

Every domain entity has a co-located Drizzle table definition and Zod validation schema:

```typescript
// src/shared/schema/transaction.ts
import { mysqlTable, varchar, double, boolean, timestamp, text } from 'drizzle-orm/mysql-core';
import { createId } from '@paralleldrive/cuid2';
import { z } from 'zod';
import { bankAccounts } from './bank';

// ── Drizzle Table ─────────────────────────────
export const transactions = mysqlTable('transactions', {
  id:          varchar('id', { length: 36 }).primaryKey().$defaultFn(() => createId()),
  accountId:   varchar('account_id', { length: 36 }).notNull().references(() => bankAccounts.id),
  amount:      double('amount').notNull(),
  currency:    varchar('currency', { length: 8 }).notNull().default('EUR'),
  merchant:    varchar('merchant', { length: 255 }).notNull(),
  description: text('description'),
  categoryId:  varchar('category_id', { length: 36 }).references(() => categories.id),
  date:        timestamp('date').notNull(),
  createdAt:   timestamp('created_at').notNull().defaultNow(),
});

export const categories = mysqlTable('categories', {
  id:       varchar('id', { length: 36 }).primaryKey().$defaultFn(() => createId()),
  name:     varchar('name', { length: 100 }).notNull().unique(),
  icon:     varchar('icon', { length: 64 }),
  isCustom: boolean('is_custom').notNull().default(false),
});

// ── Zod Schemas (validation + types) ──────────
export const TransactionSchema = z.object({
  id:          z.string(),
  accountId:   z.string(),
  amount:      z.number(),
  currency:    z.string().default('EUR'),
  merchant:    z.string().min(1),
  description: z.string().optional(),
  categoryId:  z.string().optional(),
  date:        z.date(),
});

export const CreateCategoryInput = z.object({
  name: z.string().min(1).max(50),
  icon: z.string().optional(),
});

// ── Inferred Types ────────────────────────────
export type Transaction = z.infer<typeof TransactionSchema>;
export type CreateCategoryInput = z.infer<typeof CreateCategoryInput>;
```

### 6.4 Service Interface Pattern

Each domain has one service file in `src/main/services/<feature>.ts` that exports the interface and a single `Database<Feature>Service` class. The class talks to MariaDB through the shared pool exported by `src/main/database.ts`:

```typescript
// src/main/services/banking.ts
import { eq } from 'drizzle-orm'
import { createId } from '@paralleldrive/cuid2'
import { db } from '../database'
import { bankAccounts } from '../../shared/schema/bank'
import type { BankAccount, ConnectBankInput, Transaction } from '../../shared/schema'

export interface BankingService {
  connect(input: ConnectBankInput): Promise<BankAccount>
  getAccounts(): Promise<BankAccount[]>
  getTransactions(accountId: string): Promise<Transaction[]>
  sync(accountId: string): Promise<Transaction[]>
  getTotalBalance(): Promise<number>
}

export class DatabaseBankingService implements BankingService {
  async connect(input: ConnectBankInput): Promise<BankAccount> {
    const id = createId()
    await db.insert(bankAccounts).values({ id, bankName: input.bankName, iban: input.iban, balance: 0, currency: 'EUR' })
    return { id, bankName: input.bankName, iban: input.iban, balance: 0, currency: 'EUR' }
  }
  async getAccounts(): Promise<BankAccount[]> { /* db.select().from(bankAccounts) */ }
  // …getTransactions, sync, getTotalBalance — all hit MariaDB
}
```

`src/main/index.ts` instantiates each `Database<Feature>Service` once and passes the bundle to `registerAllHandlers` in `src/main/ipc.ts`. To plug in an external source (open-banking, brokerage, etc.) add a sync method that upserts into the same tables — no swap of the class is needed, since the renderer reads from MariaDB either way.

### 6.5 React Hook Form + Zod Pattern

```typescript
// src/renderer/components/domain/AssetForm.tsx
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AddAssetInput } from '../../../shared/schema';

export function AssetForm({ onSubmit }: { onSubmit: (data: AddAssetInput) => void }) {
  const form = useForm<AddAssetInput>({
    resolver: zodResolver(AddAssetInput),
    defaultValues: { category: 'real_estate', currency: 'EUR' },
  });

  return (
    <form onSubmit={form.handleSubmit(onSubmit)}>
      {/* form fields using form.register() */}
    </form>
  );
}
```

---

## 7. Database Schema (Domain Model)

```
User
 ├── BankAccount (1:N)
 │    └── Transaction (1:N)
 │         └── TransactionCategory (N:1)
 │
 ├── Portfolio (1:N)
 │    └── InvestmentAsset (1:N)
 │
 ├── DeWallet (1:N)              # Blockchain wallets
 │    └── WalletAsset (1:N)
 │
 ├── NonLiquidAsset (1:N)        # Real estate, vehicles
 │
 ├── Group (N:M via GroupMember)
 │    ├── GroupMember (1:N)
 │    └── GroupExpense (1:N)
 │         └── ExpenseSplit (1:N)
 │
 ├── SavingsGoal (1:N)           # UC11: obligation planning
 ├── ExpenseGoal (1:N)           # UC5: expense reduction
 │
 ├── NewsPreference (1:N)        # Tag-based news filtering
 │
 └── SupportTicket (1:N)
```

### MySQL / MariaDB Configuration

The database is a MariaDB 11 instance provisioned by `docker-compose.yml`. The main process connects through a `mysql2` connection pool wrapped by Drizzle. Because the Docker container often boots after Electron, `waitForDatabase()` retries the connection before migrations run.

```typescript
// src/main/database.ts
import mysql from 'mysql2/promise';
import { drizzle, type MySql2Database } from 'drizzle-orm/mysql2';
import { migrate } from 'drizzle-orm/mysql2/migrator';
import { app } from 'electron';
import path from 'path';
import * as schema from '../shared/schema';

const dbConfig = {
  host:     process.env['DB_HOST'] ?? '127.0.0.1',
  port:     Number(process.env['DB_PORT'] ?? 3310),
  user:     requireEnv('DB_USER'),
  password: requireEnv('DB_PASS'),
  database: requireEnv('DB_NAME'),
};

const pool = mysql.createPool({ ...dbConfig, waitForConnections: true, connectionLimit: 8 });

export const db: MySql2Database<typeof schema> = drizzle(pool, { schema, mode: 'default' });

// Migrations are applied automatically on startup (after waitForDatabase()):
export async function runMigrations() {
  await migrate(db, { migrationsFolder: path.join(app.getAppPath(), 'drizzle') });
}
```

---

## 8. AI Agent Implementation (UC7)

The agent uses the **`openai` SDK pointed at OpenRouter** (an OpenAI-compatible gateway), not the Anthropic SDK. The default model is a free OpenRouter model; set `OPENROUTER_API_KEY` to enable the real agent, otherwise a `MockAgentService` is used.

### Entity Extraction via LLM Structured Output (OpenRouter)

```typescript
// src/main/services/agent.ts
import OpenAI from 'openai';

const OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1';
const DEFAULT_MODEL = 'nvidia/nemotron-3-super-120b-a12b:free';

const ENTITY_EXTRACTION_TOOL: OpenAI.Chat.Completions.ChatCompletionTool = {
  type: 'function',
  function: {
    name: 'extract_financial_entity',
    description: 'Extract a financial entity from natural language. Set missing or unclear fields to null.',
    parameters: {
      type: 'object',
      properties: {
        entityType:  { type: 'string', enum: ['expense', 'income', 'goal', 'investment', 'asset', 'group_expense'] },
        amount:      { type: 'number',  description: 'Primary monetary amount (positive)' },
        currency:    { type: 'string',  description: 'ISO currency code, default EUR' },
        merchant:    { type: 'string',  description: 'Merchant, payee, or what the money was for' },
        description: { type: 'string',  description: 'Free-text description or note' },
        date:        { type: 'string',  description: 'Date YYYY-MM-DD, null if not mentioned' },
        category:    { type: 'string',  description: 'Category name or asset category' },
        // …name, goalType, symbol, quantity, assetType …
      },
    },
  },
};

export class AgentService {
  private client: OpenAI;
  private model: string;

  constructor(apiKey: string, model = DEFAULT_MODEL) {
    this.client = new OpenAI({ baseURL: OPENROUTER_BASE_URL, apiKey });
    this.model = model;
  }

  // Step 1: Extract entities from natural language (OpenAI-style function/tool call)
  async extractEntities(userInput: string) {
    const response = await this.client.chat.completions.create({
      model: this.model,
      messages: [{ role: 'user', content: userInput }],
      tools: [ENTITY_EXTRACTION_TOOL],
      tool_choice: { type: 'function', function: { name: 'extract_financial_entity' } },
    });
    // Parse tool_calls[0].function.arguments (JSON) from response
    return response;
  }

  // Step 2: Generate advice using context from MySQL
  async generateAdvice(context: AgentContext): Promise<string> {
    const response = await this.client.chat.completions.create({
      model: this.model,
      messages: [
        { role: 'system', content: 'You are a personal financial advisor. If spending would cause a negative balance, issue a WARNING. Provide brief, actionable advice in the user\'s language.' },
        { role: 'user', content: JSON.stringify(context) },
      ],
    });
    return response.choices[0]?.message?.content ?? '';
  }
}

interface AgentContext {
  action: 'ADD' | 'DELETE';
  entity: Record<string, unknown>;
  currentBalance: number;
  recentSpendingInCategory: number;
  activeGoals: Array<{ name: string; target: number; current: number }>;
  monthlyIncome: number;
}
```

### Context Injection (replaces RAG/vector search)

```typescript
// In the IPC handler for 'agent:process'
async function handleAgentProcess(input: AgentInput): Promise<AgentResponse> {
  // 1. Extract entities
  const entities = await agentService.extractEntities(input.text);

  // 2. Check for incomplete entities
  if (!entities.amount || !entities.category) {
    return { type: 'clarification_needed', missing: ['amount', 'category'] };
  }

  // 3. Write to DB (mysql2 has no .returning(); read back by id after insert)
  await db.insert(transactions).values({ ... });

  // 4. Query relevant context from MySQL (this IS our "retrieval" — no vector DB)
  const [recentInCategory, balance, goals] = await Promise.all([
    db.select({ total: sum(transactions.amount) })
      .from(transactions)
      .where(and(
        eq(transactions.category, entities.category),
        gte(transactions.date, subMonths(new Date(), 3)),
      )),
    bankingService.getTotalBalance(),
    db.query.goals.findMany({ where: eq(goals.status, 'active') }),
  ]);

  // 5. Generate advice (or warning if negative balance risk)
  const advice = await agentService.generateAdvice({
    action: input.action,
    entity: entities,
    currentBalance: balance,
    recentSpendingInCategory: recentInCategory,
    activeGoals: goals,
    monthlyIncome: await calculateMonthlyIncome(),
  });

  return { type: 'success', entity: entities, advice };
}
```

---

## 9. Cross-Platform Development

### 9.1 Known Issues & Solutions

| Issue | Cause | Fix |
|---|---|---|
| MariaDB not ready at startup | Docker container boots after the Electron main process | `waitForDatabase()` retries the connection (~30s) before running migrations |
| Path separator differences | Windows uses `\`, Unix uses `/` | Always use `path.join()` — never hardcode paths |
| Case sensitivity | macOS/Windows: case-insensitive; Linux: case-sensitive | ESLint rule to enforce exact import casing; consistent naming conventions |
| Line ending conflicts | Windows Git defaults to CRLF | `.gitattributes` with `* text=auto eol=lf` |
| Environment variable syntax | `export` vs `set` vs `$env:` | Use `dotenv` + `.env` file; `cross-env` for npm scripts |

### 9.2 Prerequisites Per Platform

There are no native C++ modules to compile (`mysql2` is pure JavaScript), so no platform build toolchain is required. The only external prerequisite is **Docker** (Docker Desktop on macOS/Windows, Docker Engine on Linux), used to run the MariaDB container defined in `docker-compose.yml`.

### 9.3 Critical Config Files

**.gitattributes** (commit on day 1):
```gitattributes
* text=auto eol=lf
*.png binary
*.ico binary
*.icns binary
*.jpg binary
*.jpeg binary
*.gif binary
*.woff binary
*.woff2 binary
```

**package.json** scripts:
```json
{
  "scripts": {
    "dev": "electron-vite dev",
    "build": "electron-vite build",
    "preview": "electron-vite preview",
    "test": "vitest",
    "test:coverage": "vitest --coverage",
    "lint": "eslint --cache .",
    "typecheck:node": "tsc --noEmit -p tsconfig.node.json --composite false",
    "typecheck:web": "tsc --noEmit -p tsconfig.web.json --composite false",
    "typecheck": "npm run typecheck:node && npm run typecheck:web",
    "format": "prettier --write .",
    "build:win": "...", "build:mac": "...", "build:linux": "..."
  }
}
```

**.env.example** (copy to `.env`, never commit `.env`). The DB vars are
required — both `docker-compose.yml` (via `${VAR:?...}`) and
`src/main/database.ts` (via `requireEnv`) refuse to start with the placeholder
values, so a fresh clone won't accidentally boot against unset/weak credentials.

```env
# MariaDB — provisioned by docker-compose.yml on first start
DB_HOST=127.0.0.1
DB_PORT=3310
DB_USER=<your-db-user>
DB_PASS=<your-db-password>
DB_NAME=<your-db-name>
DB_ROOT_PASSWORD=<your-root-password>

# API keys (optional — services fall back to mock mode without them)
OPENROUTER_API_KEY=sk-or-...
OPENROUTER_MODEL=
FINNHUB_API_KEY=
```

### 9.4 App Data Paths (Electron resolves automatically)

| Platform | `app.getPath('userData')` |
|---|---|
| macOS | `~/Library/Application Support/OmniFin/` |
| Windows | `C:\Users\<user>\AppData\Roaming\OmniFin\` |
| Linux | `~/.config/OmniFin/` |

---

## 10. Coding Conventions

| Convention | Rule |
|---|---|
| File naming | `PascalCase.tsx` for components, `camelCase.ts` for everything else |
| Component files | One exported component per file, named same as file |
| Schema files | Co-locate Drizzle table + Zod schema + inferred types in same file |
| Imports | Absolute paths via `@/` alias (e.g., `@/shared/schema`) |
| State | All async/server data flows through Zustand stores; no prop drilling past 2 levels |
| IPC channels | Namespaced strings: `'domain:action'` (e.g., `'bank:list'`, `'group:create'`) |
| Error handling | Services throw typed errors; IPC handlers catch and return `{ error }` objects |
| Types | Never use `any`; prefer `unknown` + type narrowing; strict mode enforced |
| CSS | Tailwind utilities only; no inline styles; extract repeated patterns to `@apply` in `globals.css` |

---

## 11. Development Workflow

### Quick Start (all platforms)

```bash
# 1. Clone
git clone <repo-url> && cd omnifin/apps/desktop

# 2. Install dependencies
npm install

# 3. Set up environment
cp .env.example .env
# Edit .env with your DB credentials (and optional API keys)

# 4. Start the MariaDB database (Docker)
docker compose up -d

# 5. Run in development (Vite HMR + Electron — migrations auto-apply on start)
npm run dev

# 6. Run tests
npm test

# 7. Type-check
npm run typecheck

# 8. Build for current platform
npm run build
```

### CI/CD (GitHub Actions)

```yaml
name: CI
on: [push, pull_request]
jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 20 }
      - run: npm ci
      - run: npm run lint
      - run: npm run typecheck
      - run: npm test
```

---

## 12. Agent Prompting Guide

When using this document to prompt an AI coding agent, include these key instructions:

> **Project context:** You are working on OmniFin, an Electron desktop app. The codebase is 100% TypeScript. There is NO separate backend server — the Electron main process handles all business logic, database access, and API calls. The renderer communicates via typed IPC through contextBridge.
>
> **Key files to reference:**
> - `src/shared/ipc.ts` — IPC channel type definitions (the API contract)
> - `src/shared/schema/` — Drizzle tables + Zod schemas (the domain model)
> - `src/main/ipc.ts` — IPC handler implementations
> - `src/main/services/` — Business logic layer
> - `src/renderer/stores/` — Zustand stores
> - `src/renderer/pages/` — Page components (one per use case)
>
> **Rules:**
> - All database access goes through Drizzle ORM in the main process
> - All renderer↔main communication uses the typed IPC pattern (never raw `ipcRenderer.send`)
> - All form validation uses Zod schemas from `src/shared/schema/`
> - All state in the renderer flows through Zustand stores
> - Style with Tailwind CSS utility classes
> - Use Radix UI primitives for modals, dropdowns, selects, tabs, toasts
> - Use Recharts for all data visualization
> - External API calls (OpenRouter LLM, news, Web3) happen ONLY in the main process
# OmniFin — Ground-Up Development Guide

> **Who this is for:** The 6-person team building OmniFin. Follow these phases in order. Each phase ends with a checkpoint you can verify before moving on.

> ⚠️ **This guide describes the original build phases (SQLite + Mock-then-Real swap pattern).** The current codebase has since migrated to **MariaDB (Docker)** and a **single-file-per-service** layout — every domain has one `src/main/services/<feature>.ts` exporting an interface + `Database<Feature>Service`. There are no `bankingDb.ts` / `Mock*Service` swap classes anymore, and no `USE_REAL_*` env flags. **The AI agent (UC7) also changed:** it now uses the **`openai` SDK pointed at OpenRouter** (env var `OPENROUTER_API_KEY`, default model `nvidia/nemotron-3-super-120b-a12b:free`) — the `@anthropic-ai/sdk` / `ANTHROPIC_API_KEY` / `claude-*` references in the Phase narrative below are historical. For the current architecture see `docs/technicalReference.md` and `docs/HANDOFF.md`; for the current changelog see `docs/projectStage.md`. The phase ordering and overall workflow below are still useful as a build narrative.

---

## Prerequisites

Before touching code, every team member must install:

| Platform | Required tools |
|---|---|
| **macOS** | `xcode-select --install`, Node.js 20+, Git |
| **Windows** | Visual Studio Build Tools ("Desktop development with C++" workload), Node.js 20+, Git |
| **Linux (Ubuntu/Debian)** | `sudo apt install build-essential python3`, Node.js 20+, Git |

> **Why?** `better-sqlite3` is a native C++ module. Without platform build tools, `npm install` will fail.

Also obtain (optional — both features run in mock mode without a key):
- An **OpenRouter API key** (for UC7 — the AI agent; OpenAI-compatible)
- A **Finnhub API key** (for UC3 — news feed)

---

## Phase 0 — Repository Setup (Day 1, everyone together)

This phase is done once by one person, then everyone clones.

### 0.1 — Initialize the project

```bash
# Create project directory
mkdir omnifin && cd omnifin

# Initialize with electron-vite (React + TypeScript template)
npm create @quick-start/electron@latest apps/desktop -- --template react-ts
cd apps/desktop

# Verify it opens:
npm install
npm run dev
```

You should see an Electron window open with a default page.

### 0.2 — Commit the `.gitattributes` immediately (CRITICAL)

Create `.gitattributes` in the root **before any other file is committed** to prevent CRLF/LF conflicts across Windows/macOS/Linux:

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

```bash
git init
git add .gitattributes
git commit -m "chore: add gitattributes (enforce LF line endings)"
git add .
git commit -m "chore: initial electron-vite scaffold"
```

### 0.3 — Install all dependencies

```bash
npm install \
  react-router-dom \
  zustand \
  react-hook-form @hookform/resolvers \
  zod \
  @radix-ui/react-dialog \
  @radix-ui/react-dropdown-menu \
  @radix-ui/react-select \
  @radix-ui/react-popover \
  @radix-ui/react-tabs \
  @radix-ui/react-toast \
  recharts \
  better-sqlite3 \
  drizzle-orm \
  @paralleldrive/cuid2 \
  @anthropic-ai/sdk \
  viem \
  dotenv \
  cross-env

npm install -D \
  drizzle-kit \
  electron-rebuild \
  @types/better-sqlite3 \
  @types/react \
  @types/react-dom \
  vitest \
  @testing-library/react \
  @testing-library/jest-dom \
  eslint \
  prettier \
  tailwindcss \
  @tailwindcss/vite
```

### 0.4 — Configure `package.json` scripts

Replace the `scripts` block in `package.json`:

```json
{
  "scripts": {
    "dev": "electron-vite dev",
    "build": "electron-vite build",
    "preview": "electron-vite preview",
    "postinstall": "electron-rebuild",
    "test": "vitest",
    "test:coverage": "vitest --coverage",
    "lint": "eslint src/",
    "typecheck": "tsc --noEmit",
    "format": "prettier --write src/"
  }
}
```

The `postinstall` hook ensures `better-sqlite3` is rebuilt against Electron's Node headers automatically after every `npm install`.

### 0.5 — Environment file

```bash
cp .env.example .env
```

Create `.env.example` with placeholder values only — real credentials live in
`.env` (gitignored). Both `docker-compose.yml` and `src/main/database.ts`
require the DB vars to be set, so the app and the DB container fail-fast if a
fresh checkout still has the placeholders.

```env
# MariaDB — provisioned by docker-compose.yml on first start
DB_HOST=127.0.0.1
DB_PORT=3310
DB_USER=<your-db-user>
DB_PASS=<your-db-password>
DB_NAME=<your-db-name>
DB_ROOT_PASSWORD=<your-root-password>

# API keys
# UC7 AI agent — OpenRouter (OpenAI-compatible). Leave blank to run the agent
# in mock mode. Optional OPENROUTER_MODEL overrides the default model.
OPENROUTER_API_KEY=sk-or-...
OPENROUTER_MODEL=
FINNHUB_API_KEY=
```

Add `.env` to `.gitignore`. **Never commit `.env`.**

### 0.6 — TypeScript: enable strict mode

In `tsconfig.json`:

```json
{
  "compilerOptions": {
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "paths": {
      "@/*": ["./src/*"]
    }
  }
}
```

### ✅ Phase 0 Checkpoint

- `npm run dev` opens an Electron window
- `npm run typecheck` exits with 0 errors
- `.gitattributes` is the first committed file

---

## Phase 1 — Shared Layer: Schemas & IPC Types

> **Who:** 1–2 people. This is the foundation every other piece depends on. Nothing else should be built until this is done.

The shared layer lives in `src/shared/` and is imported by both the main process and the renderer. It has zero runtime dependencies — only types and schemas.

### 1.1 — Create the folder structure

```
src/shared/
├── ipc.ts           ← The API contract (most important file)
├── constants.ts     ← App-wide constants
└── schema/
    ├── index.ts     ← Re-exports everything
    ├── user.ts
    ├── bank.ts
    ├── transaction.ts
    ├── portfolio.ts
    ├── wallet.ts
    ├── group.ts
    ├── asset.ts
    ├── goal.ts
    ├── news.ts
    └── support.ts
```

### 1.2 — Write each schema file

Each schema file follows the same pattern: **Drizzle table definition + Zod schema + inferred TypeScript types**, all in the same file.

Example for `src/shared/schema/transaction.ts`:

```typescript
import { sqliteTable, text, integer, real } from 'drizzle-orm/sqlite-core';
import { createId } from '@paralleldrive/cuid2';
import { z } from 'zod';
import { bankAccounts } from './bank';

// ── Drizzle Tables ────────────────────────────
export const transactions = sqliteTable('transactions', {
  id:          text('id').primaryKey().$defaultFn(() => createId()),
  accountId:   text('account_id').notNull().references(() => bankAccounts.id),
  amount:      real('amount').notNull(),
  currency:    text('currency').notNull().default('EUR'),
  merchant:    text('merchant').notNull(),
  description: text('description'),
  categoryId:  text('category_id'),
  date:        integer('date', { mode: 'timestamp' }).notNull(),
  createdAt:   integer('created_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
});

export const categories = sqliteTable('categories', {
  id:       text('id').primaryKey().$defaultFn(() => createId()),
  name:     text('name').notNull().unique(),
  icon:     text('icon'),
  isCustom: integer('is_custom', { mode: 'boolean' }).notNull().default(false),
});

// ── Zod Schemas ───────────────────────────────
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

export const AssignCategoryInput = z.object({
  transactionId: z.string(),
  categoryId:    z.string(),
  bulkByMerchant: z.boolean().optional(),
});

export const CreateCategoryInput = z.object({
  name: z.string().min(1).max(50),
  icon: z.string().optional(),
});

// ── Inferred Types ────────────────────────────
export type Transaction = z.infer<typeof TransactionSchema>;
export type AssignCategoryInput = z.infer<typeof AssignCategoryInput>;
export type CreateCategoryInput = z.infer<typeof CreateCategoryInput>;
export type Category = typeof categories.$inferSelect;
```

Follow this pattern for every schema file. The domain entities to cover are (cross-referenced from the class diagram):

| Schema file | Drizzle tables to define |
|---|---|
| `user.ts` | `users`, `userPreferences` |
| `bank.ts` | `bankAccounts` |
| `transaction.ts` | `transactions`, `categories` |
| `portfolio.ts` | `portfolios`, `investmentAssets` |
| `wallet.ts` | `deWallets` |
| `group.ts` | `groups`, `groupMembers`, `groupExpenses`, `expenseSplits` |
| `asset.ts` | `nonLiquidAssets` |
| `goal.ts` | `savingsGoals`, `expenseGoals`, `savingsPlans` |
| `news.ts` | `newsPreferences` |
| `support.ts` | `supportTickets` |

### 1.3 — Write `src/shared/schema/index.ts`

```typescript
export * from './user';
export * from './bank';
export * from './transaction';
export * from './portfolio';
export * from './wallet';
export * from './group';
export * from './asset';
export * from './goal';
export * from './news';
export * from './support';
```

### 1.4 — Write `src/shared/ipc.ts` (The API Contract)

This file defines every operation the renderer can request from the main process. **Do not implement anything here — only types.**

```typescript
// src/shared/ipc.ts
import type {
  BankAccount, ConnectBankInput, Transaction,
  Portfolio, ConnectPortfolioInput, Asset,
  Group, CreateGroupInput, GroupExpense, AddExpenseInput, MemberBalance,
  NonLiquidAsset, AddAssetInput, PriceComparison, PriceCheckInput,
  AgentInput, AgentResponse,
  NewsArticle, NewsPreference,
  Goal, CreateGoalInput, SavingsGoal,
  Category, AssignCategoryInput, CreateCategoryInput,
  SupportFormInput,
  ForecastPoint,
} from './schema';

export type IpcAPI = {
  // ── Banking (UC8, UC9) ──────────────────────────────
  'bank:list':              () => Promise<BankAccount[]>;
  'bank:connect':           (data: ConnectBankInput) => Promise<BankAccount>;
  'bank:transactions':      (accountId: string) => Promise<Transaction[]>;
  'bank:sync':              (accountId: string) => Promise<Transaction[]>;
  'bank:totalBalance':      () => Promise<number>;

  // ── Portfolios (UC2) ───────────────────────────────
  'portfolio:list':         () => Promise<Portfolio[]>;
  'portfolio:connect':      (data: ConnectPortfolioInput) => Promise<Portfolio>;
  'portfolio:assets':       (portfolioId: string) => Promise<Asset[]>;
  'portfolio:connectWallet':(address: string, chain: string) => Promise<Portfolio>;

  // ── Groups (UC1) ───────────────────────────────────
  'group:create':           (data: CreateGroupInput) => Promise<Group>;
  'group:list':             () => Promise<Group[]>;
  'group:addMember':        (groupId: string, name: string, isDummy: boolean) => Promise<void>;
  'group:addExpense':       (data: AddExpenseInput) => Promise<GroupExpense>;
  'group:balances':         (groupId: string) => Promise<MemberBalance[]>;
  'group:linkTransaction':  (groupId: string, transactionId: string, memberIds: string[]) => Promise<GroupExpense>;

  // ── Non-Liquid Assets (UC4) ────────────────────────
  'asset:add':              (data: AddAssetInput) => Promise<NonLiquidAsset>;
  'asset:list':             () => Promise<NonLiquidAsset[]>;
  'asset:priceCheck':       (data: PriceCheckInput) => Promise<PriceComparison>;

  // ── AI Agent (UC7) ─────────────────────────────────
  'agent:process':          (data: AgentInput) => Promise<AgentResponse>;

  // ── News Feed (UC3) ────────────────────────────────
  'news:feed':              (tags?: string[]) => Promise<NewsArticle[]>;
  'news:autoTags':          () => Promise<string[]>;
  'news:savePreferences':   (tags: string[]) => Promise<void>;

  // ── Goals (UC5, UC11) ──────────────────────────────
  'goal:create':            (data: CreateGoalInput) => Promise<Goal>;
  'goal:list':              () => Promise<Goal[]>;
  'goal:delete':            (goalId: string) => Promise<void>;

  // ── Categories (UC10) ──────────────────────────────
  'category:list':          () => Promise<Category[]>;
  'category:assign':        (data: AssignCategoryInput) => Promise<void>;
  'category:create':        (data: CreateCategoryInput) => Promise<Category>;
  'category:bulkReassign':  (merchant: string, categoryId: string) => Promise<number>;

  // ── Support (UC6) ──────────────────────────────────
  'support:submit':         (data: SupportFormInput) => Promise<void>;

  // ── Forecasting (UC8) ──────────────────────────────
  'forecast:liquidity':     (period: '1w' | '1m' | '1y') => Promise<ForecastPoint[]>;
  'forecast:netWorth':      () => Promise<number>;
};
```

### ✅ Phase 1 Checkpoint

- `npm run typecheck` passes with 0 errors
- All schema files export their Drizzle tables and Zod schemas
- `src/shared/ipc.ts` compiles cleanly — all types it references exist in schema

---

## Phase 2 — Main Process: Database & IPC Infrastructure

> **Who:** 1–2 people. This sets up everything the renderer will call into.

### 2.1 — Database initialization (`src/main/database.ts`)

```typescript
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { app } from 'electron';
import path from 'path';
import * as schema from '../shared/schema';

const dbPath = path.join(app.getPath('userData'), 'omnifin.db');
const sqlite = new Database(dbPath);

// Performance and correctness settings
sqlite.pragma('journal_mode = WAL');   // concurrent reads during sync
sqlite.pragma('foreign_keys = ON');    // enforce referential integrity

export const db = drizzle(sqlite, { schema });
export type DB = typeof db;
```

> **Where is the DB file?**
> - macOS: `~/Library/Application Support/OmniFin/omnifin.db`
> - Windows: `C:\Users\<user>\AppData\Roaming\OmniFin\omnifin.db`
> - Linux: `~/.config/OmniFin/omnifin.db`

### 2.2 — Run initial migration

Set up `drizzle.config.ts` in project root:

```typescript
import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  schema: './src/shared/schema/index.ts',
  out: './drizzle',
  dialect: 'sqlite',
});
```

Generate and apply migrations:

```bash
npx drizzle-kit generate
npx drizzle-kit migrate
```

Add migration runner to `src/main/database.ts` using `migrate()` from `drizzle-orm/better-sqlite3/migrator`.

### 2.3 — Service interface pattern

For every external integration, write an **interface** first, then a **mock implementation**. Real implementations come later.

Example — `src/main/services/banking.ts`:

```typescript
import type { BankAccount, Transaction, ConnectBankInput } from '../../shared/schema';

// ── Interface (the contract) ──────────────────
export interface BankingService {
  connect(input: ConnectBankInput): Promise<BankAccount>;
  getAccounts(): Promise<BankAccount[]>;
  getTransactions(accountId: string): Promise<Transaction[]>;
  sync(accountId: string): Promise<Transaction[]>;
  getTotalBalance(): Promise<number>;
}

// ── Mock implementation (used during development) ─
export class MockBankingService implements BankingService {
  async getAccounts(): Promise<BankAccount[]> {
    return [
      { id: '1', bankName: 'Eurobank',     iban: 'GR16...', balance: 4250.80,  currency: 'EUR' },
      { id: '2', bankName: 'Alpha Bank',   iban: 'GR72...', balance: 1890.35,  currency: 'EUR' },
      { id: '3', bankName: 'Piraeus Bank', iban: 'GR55...', balance: 12500.00, currency: 'EUR' },
    ];
  }
  async getTransactions(_accountId: string): Promise<Transaction[]> { return []; }
  async sync(accountId: string): Promise<Transaction[]> { return this.getTransactions(accountId); }
  async connect(_input: ConnectBankInput): Promise<BankAccount> { throw new Error('Not implemented'); }
  async getTotalBalance(): Promise<number> {
    const accounts = await this.getAccounts();
    return accounts.reduce((sum, a) => sum + a.balance, 0);
  }
}
```

Write mock implementations for all services:

| Service file | Interface covers |
|---|---|
| `banking.ts` | UC8, UC9 — bank accounts & transactions |
| `web3.ts` | UC2 — blockchain wallet validation (use `viem`) |
| `agent.ts` | UC7 — OpenRouter (OpenAI-compatible SDK) entity extraction + advice |
| `news.ts` | UC3 — news fetching + tag filtering |
| `categories.ts` | UC10 — merchant→category auto-matching |
| `groupCalc.ts` | UC1 — group expense balance calculation |
| `goals.ts` | UC5, UC11 — savings goal tracking |
| `liquidity.ts` | UC8 — liquidity forecasting |
| `priceCheck.ts` | UC4 — non-liquid asset market comparison |

### 2.4 — IPC handler registration (`src/main/ipc.ts`)

```typescript
import { ipcMain } from 'electron';
import type { IpcAPI } from '../shared/ipc';

// Type-safe handler registration
function handle<K extends keyof IpcAPI>(
  channel: K,
  handler: (...args: Parameters<IpcAPI[K]>) => ReturnType<IpcAPI[K]>
) {
  ipcMain.handle(channel, (_event, ...args) => handler(...(args as Parameters<IpcAPI[K]>)));
}

export interface ServiceDependencies {
  bankingService: BankingService;
  agentService:   AgentService;
  newsService:    NewsService;
  // ... rest of services
}

export function registerAllHandlers(deps: ServiceDependencies) {
  handle('bank:list',         ()           => deps.bankingService.getAccounts());
  handle('bank:connect',      (data)       => deps.bankingService.connect(data));
  handle('bank:transactions', (accountId)  => deps.bankingService.getTransactions(accountId));
  handle('bank:sync',         (accountId)  => deps.bankingService.sync(accountId));
  handle('bank:totalBalance', ()           => deps.bankingService.getTotalBalance());

  handle('group:create',      (data)       => deps.groupService.create(data));
  handle('group:addExpense',  (data)       => deps.groupService.addExpense(data));
  handle('group:balances',    (groupId)    => deps.groupService.calculateBalances(groupId));

  // Register ALL channels from IpcAPI here
  // ...
}
```

### 2.5 — Preload script (`src/preload/index.ts`)

The preload script is the bridge. It exposes the typed API object to the renderer via `contextBridge`:

```typescript
import { contextBridge, ipcRenderer } from 'electron';
import type { IpcAPI } from '../shared/ipc';

const api = new Proxy({} as { [K in keyof IpcAPI]: IpcAPI[K] }, {
  get: (_, channel: string) =>
    (...args: unknown[]) => ipcRenderer.invoke(channel, ...args),
});

contextBridge.exposeInMainWorld('api', api);

// Type augmentation so TypeScript knows about window.api in the renderer
declare global {
  interface Window {
    api: { [K in keyof IpcAPI]: IpcAPI[K] };
  }
}
```

### 2.6 — Wire everything in `src/main/index.ts`

```typescript
import { app, BrowserWindow } from 'electron';
import { join } from 'path';
import dotenv from 'dotenv';
import { db } from './database';
import { registerAllHandlers } from './ipc';
import { MockBankingService } from './services/banking';
import { AgentService } from './services/agent';
// ... other services

dotenv.config();

function createWindow() {
  const win = new BrowserWindow({
    width: 1280, height: 800, minWidth: 900, minHeight: 600,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,  // NEVER true — security requirement
    },
  });

  registerAllHandlers({
    bankingService: new MockBankingService(),
    agentService:   new AgentService(process.env.ANTHROPIC_API_KEY!),
    // ...
  });

  if (process.env.NODE_ENV === 'development') {
    win.loadURL('http://localhost:5173');
  } else {
    win.loadFile(join(__dirname, '../renderer/index.html'));
  }
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
```

### ✅ Phase 2 Checkpoint

- `npm run dev` opens Electron with no console errors
- You can call `window.api['bank:list']()` from DevTools and get mock data back
- All IPC channels in `IpcAPI` are registered in `registerAllHandlers`

---

## Phase 3 — Renderer Foundation: Layout, Routing & Stores

> **Who:** 1–2 people. Sets up the skeleton the feature pages will slot into.

### 3.1 — Tailwind CSS setup

In `src/renderer/globals.css`:

```css
@import "tailwindcss";

:root {
  --color-bg:       #0f1117;
  --color-surface:  #1a1d27;
  --color-border:   #2a2d3a;
  --color-accent:   #00c896;       /* OmniFin green (from mockup) */
  --color-accent-2: #6c63ff;
  --color-text:     #e8eaf0;
  --color-muted:    #6b7280;
  --color-danger:   #ef4444;
  --color-warning:  #f59e0b;
  --color-positive: #10b981;
  --color-negative: #ef4444;
}
```

### 3.2 — React Router setup (`src/renderer/main.tsx`)

```tsx
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import App from './App';
import './globals.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HashRouter>
      <App />
    </HashRouter>
  </StrictMode>
);
```

Use `HashRouter` (not `BrowserRouter`) — Electron loads via `file://` protocol, which doesn't support HTML5 history.

### 3.3 — Route definitions (`src/renderer/App.tsx`)

```tsx
import { Routes, Route, Navigate } from 'react-router-dom';
import MainLayout from './components/layout/MainLayout';
import Dashboard from './pages/Dashboard';
import Accounts from './pages/Accounts';
import Transactions from './pages/Transactions';
import Portfolio from './pages/Portfolio';
import Assets from './pages/Assets';
import Groups from './pages/Groups';
import Goals from './pages/Goals';
import NewsFeed from './pages/NewsFeed';
import Agent from './pages/Agent';
import Support from './pages/Support';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<MainLayout />}>
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="dashboard"    element={<Dashboard />} />
        <Route path="accounts"     element={<Accounts />} />
        <Route path="transactions" element={<Transactions />} />
        <Route path="portfolio"    element={<Portfolio />} />
        <Route path="assets"       element={<Assets />} />
        <Route path="groups"       element={<Groups />} />
        <Route path="goals"        element={<Goals />} />
        <Route path="news"         element={<NewsFeed />} />
        <Route path="agent"        element={<Agent />} />
        <Route path="support"      element={<Support />} />
      </Route>
    </Routes>
  );
}
```

### 3.4 — Layout components

Create `src/renderer/components/layout/`:

**`Sidebar.tsx`** — Navigation matching the mockup (Dashboard, Accounts, Expense Groups, Market News, Goals, AI Agent):

```tsx
import { NavLink } from 'react-router-dom';

const links = [
  { to: '/dashboard',    label: 'Dashboard' },
  { to: '/accounts',     label: 'Accounts' },
  { to: '/groups',       label: 'Expense Groups' },
  { to: '/news',         label: 'Market News' },
  { to: '/goals',        label: 'Goals' },
  { to: '/portfolio',    label: 'Portfolio' },
  { to: '/assets',       label: 'Assets' },
  { to: '/agent',        label: 'AI Agent' },
  { to: '/support',      label: 'Help Center' },
];

export default function Sidebar() {
  return (
    <nav className="...">
      {links.map(l => (
        <NavLink key={l.to} to={l.to} className={({ isActive }) => isActive ? '...' : '...'}>
          {l.label}
        </NavLink>
      ))}
    </nav>
  );
}
```

**`MainLayout.tsx`** — The shell with Sidebar + `<Outlet />`:

```tsx
import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import Header from './Header';

export default function MainLayout() {
  return (
    <div className="flex h-screen bg-[var(--color-bg)]">
      <Sidebar />
      <div className="flex flex-col flex-1 overflow-hidden">
        <Header />
        <main className="flex-1 overflow-y-auto p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
```

### 3.5 — Zustand stores

Create one store per domain. Follow this pattern for every store:

```typescript
// src/renderer/stores/accountStore.ts
import { create } from 'zustand';
import type { BankAccount } from '../../shared/schema';

interface AccountState {
  accounts:          BankAccount[];
  selectedAccountId: string | null;
  isLoading:         boolean;
  setAccounts:       (accounts: BankAccount[]) => void;
  selectAccount:     (id: string | null) => void;
  setLoading:        (loading: boolean) => void;
}

export const useAccountStore = create<AccountState>((set) => ({
  accounts:          [],
  selectedAccountId: null,
  isLoading:         false,
  setAccounts:       (accounts) => set({ accounts }),
  selectAccount:     (id)       => set({ selectedAccountId: id }),
  setLoading:        (isLoading) => set({ isLoading }),
}));
```

Stores to create:

| Store file | State it holds |
|---|---|
| `accountStore.ts` | Bank accounts list, selected account |
| `transactionStore.ts` | Transactions, categories |
| `portfolioStore.ts` | Portfolios, assets |
| `groupStore.ts` | Groups, members, expenses, balances |
| `assetStore.ts` | Non-liquid assets |
| `goalStore.ts` | Savings goals, expense goals |
| `newsStore.ts` | News articles, tag preferences |
| `agentStore.ts` | Chat history, loading state |
| `uiStore.ts` | Theme, sidebar state, active toasts |

### 3.6 — Custom IPC hook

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
      .catch(console.error)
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

Create a `useIpc.ts` generic hook, and specific hooks for each domain (`useTransactions.ts`, `usePortfolio.ts`, `useGroups.ts`, `useAgent.ts`).

### 3.7 — Stub all 10 page components

Create a stub for every page so routing works immediately:

```tsx
// src/renderer/pages/Dashboard.tsx
export default function Dashboard() {
  return <div className="text-[var(--color-text)]">Dashboard — coming soon</div>;
}
```

Repeat for: `Accounts`, `Transactions`, `Portfolio`, `Assets`, `Groups`, `Goals`, `NewsFeed`, `Agent`, `Support`.

### ✅ Phase 3 Checkpoint

- All routes navigate without errors
- Sidebar links work
- Zustand stores are importable with correct types
- `useAccounts()` hook fetches mock data and renders it in the Dashboard stub

---

## Phase 4 — Feature Implementation (Parallel Work)

> **Who:** Full team, working in parallel by feature. Each developer takes 1–2 use cases.

At this point the foundation is solid. Features can be developed independently because the IPC types, stores, and routing are already defined. Use the assignment below as a starting point.

### Suggested task split

| Developer | Use Cases | Key files |
|---|---|---|
| Dev A | UC8 Dashboard, UC9 Bank Accounts | `Dashboard.tsx`, `Accounts.tsx`, banking service |
| Dev B | UC1 Group Expenses | `Groups.tsx`, `groupCalc.ts`, group schema |
| Dev C | UC2 Investment Portfolios, UC4 Non-Liquid Assets | `Portfolio.tsx`, `Assets.tsx`, `web3.ts`, `priceCheck.ts` |
| Dev D | UC10 Transaction Categorization, UC11 Obligations | `Transactions.tsx`, `Goals.tsx` (obligations tab), `categories.ts` |
| Dev E | UC7 AI Agent, UC6 Support | `Agent.tsx`, `Support.tsx`, `agent.ts` service |
| Dev F | UC3 News Feed, UC5 Expense Goals | `NewsFeed.tsx`, `Goals.tsx` (goals tab), `news.ts` |

### Implementation order within each feature

For each use case, follow this order:

1. **Service layer first** — implement or flesh out the service in `src/main/services/`
2. **IPC handler** — wire the service into `registerAllHandlers` in `src/main/ipc.ts`
3. **Store** — add any missing state/actions to the relevant Zustand store
4. **Hook** — write or extend the custom hook that calls `window.api`
5. **Components** — build UI components bottom-up (small reusable → page-level)
6. **Page** — assemble components into the page

### Feature-specific implementation notes

#### UC1 — Group Expense Splitting
The core is the balance calculation algorithm. Implement `groupCalc.ts` first and test it in isolation:
- Build the debt-simplification algorithm (who owes whom, net amounts)
- Handle dummy members (they can owe but not pay via app)
- Support linking existing bank transactions as group expenses (Alternative Flow 2)

#### UC2 — Investment Portfolios
- Use `viem` to validate EVM wallet addresses: `isAddress(address)` from `viem`
- For brokerage platforms: mock with realistic Greek/EU investment data during development
- Alternative Flow: "request new platform" → just creates a `SupportTicket` with category `'platform_request'`

#### UC4 — Non-Liquid Assets
- Price check: call a mock service that returns a `PriceComparison` with `{ suggestedPrice, delta, deltaPercent, isOutOfRange }`
- If `isOutOfRange` is true, show the warning UI (Alternative Flow 1)
- The `AssetForm` uses React Hook Form + Zod — validate category, name, price, characteristics map

#### UC7 — AI Agent (NER-driven)
This is the most complex feature. Implement in this order:

1. Entity extraction via Claude's tool use (structured output):

```typescript
// In agent.ts — Step 1
const response = await this.client.messages.create({
  model: 'claude-sonnet-4-20250514',
  max_tokens: 1024,
  system: 'Extract financial entities from natural language. If information is missing, set the field to null.',
  messages: [{ role: 'user', content: userInput }],
  tools: [ENTITY_EXTRACTION_TOOL],
  tool_choice: { type: 'tool', name: 'extract_financial_entity' },
});
```

2. Check for missing fields → return `{ type: 'clarification_needed', missing: [...] }`
3. Write entity to SQLite
4. Query relevant context (recent spending in same category, current balance, active goals)
5. Generate advice/warning via second Claude call
6. Return `AgentResponse` to renderer

The Agent page UI follows the flow from UC7: action selector (ADD/DELETE) → entity type → free-text input → confirmation.

#### UC10 — Transaction Categorization
- On every `bank:sync`, run `categories.ts` auto-matcher against merchant names
- Store merchant→category mappings in a lookup table in SQLite
- "Bulk reassign" updates all past transactions from same merchant

#### UC11 — Financial Obligation Planning
- `SavingsPlan` is the entity: `{ amount, startDate, dueDate, monthlyAmount, reservedAmount, progress, recurring }`
- On creation: calculate `monthlyAmount = (amount - reservedAmount) / monthsUntilDue`
- Monthly: `goals.ts` service checks progress and triggers notifications

### UI component library

Build these shared components in `src/renderer/components/ui/` before starting page work:

```
Button.tsx     — variant: primary, secondary, ghost, danger
Card.tsx       — standard container with optional header
Input.tsx      — controlled input with error state
Badge.tsx      — status badges (positive/negative/neutral)
Spinner.tsx    — loading indicator
Modal.tsx      — wraps Radix Dialog
Select.tsx     — wraps Radix Select
Tabs.tsx       — wraps Radix Tabs
Toast.tsx      — wraps Radix Toast (used for success/error notifications)
DataTable.tsx  — sortable table with optional filtering
```

Charts in `src/renderer/components/charts/` (all use Recharts):

```
BalanceLineChart.tsx      — account balance over time
AllocationPieChart.tsx    — asset allocation donut
ExpenseBarChart.tsx       — monthly expenses by category
NetWorthAreaChart.tsx     — net worth over time
LiquidityForecast.tsx     — 1w/1m/1y projected balance
```

---

## Phase 5 — Testing

> **Who:** Each developer tests their own features. Write tests alongside implementation, not after.

### Unit tests: pure business logic

These should be written first — they don't need Electron running:

```
tests/logic/expenseSplitting.test.ts    ← UC1: debt calculation correctness
tests/logic/liquidityForecast.test.ts   ← UC8: projection algorithm
tests/logic/goalThresholds.test.ts      ← UC5: threshold detection
tests/logic/categoryMatching.test.ts    ← UC10: merchant matching
```

Example:

```typescript
// tests/logic/expenseSplitting.test.ts
import { describe, it, expect } from 'vitest';
import { calculateBalances } from '../../src/main/services/groupCalc';

describe('Group expense splitting', () => {
  it('splits evenly among 3 members', () => {
    const expenses = [{ amount: 90, paidBy: 'alice', splitAmong: ['alice', 'bob', 'carol'] }];
    const result = calculateBalances(expenses);
    expect(result.find(r => r.member === 'bob')?.owes).toEqual([{ to: 'alice', amount: 30 }]);
  });

  it('handles dummy members correctly', () => { /* ... */ });
  it('simplifies multi-party debts', () => { /* ... */ });
});
```

### Service tests: mocked dependencies

```
tests/services/banking.test.ts   ← mock service returns expected shapes
tests/services/agent.test.ts     ← entity extraction parses correctly
tests/services/categories.test.ts
tests/services/goals.test.ts
```

### Component tests

```
tests/components/Dashboard.test.tsx    ← renders with mock store data
tests/components/AgentChat.test.tsx    ← message flow works
```

Run all tests:

```bash
npm test               # run once
npm test -- --watch    # watch mode during development
npm run test:coverage  # coverage report
```

---

## Phase 6 — CI/CD & Code Quality

### GitHub Actions

Create `.github/workflows/ci.yml`:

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
      - run: sudo apt install build-essential python3 -y
      - run: npm ci
      - run: npm run lint
      - run: npm run typecheck
      - run: npm test
```

### ESLint configuration (`.eslintrc.js`)

Enforce:
- No `any` types
- Exact import casing (critical on case-insensitive macOS/Windows vs case-sensitive Linux)
- No unused variables

### Daily workflow for every developer

```bash
# Start of day
git pull origin main
npm install           # in case new deps were added

# During development
npm run dev           # Electron with HMR

# Before committing
npm run typecheck     # zero errors required
npm run lint          # zero warnings required
npm test              # all tests pass
npm run format        # auto-format
git add . && git commit -m "feat(uc1): add group expense balance calculation"
```

---

## Quick Reference: Key File Locations

| What you're looking for | Where it lives |
|---|---|
| All IPC channel types | `src/shared/ipc.ts` |
| Domain entity schemas | `src/shared/schema/` |
| Database initialization | `src/main/database.ts` |
| IPC handler registration | `src/main/ipc.ts` |
| All business logic | `src/main/services/` |
| Preload (bridge) | `src/preload/index.ts` |
| React routes | `src/renderer/App.tsx` |
| Global styles + CSS vars | `src/renderer/globals.css` |
| Zustand stores | `src/renderer/stores/` |
| Custom hooks | `src/renderer/hooks/` |
| Reusable UI components | `src/renderer/components/ui/` |
| Chart components | `src/renderer/components/charts/` |
| Page components | `src/renderer/pages/` |
| Tests | `tests/` |

---

## Coding Rules (Non-Negotiable)

1. **No `any`** — use `unknown` + type narrowing
2. **No `nodeIntegration: true`** — security risk in Electron
3. **All DB access in main process only** — never import the `db`/`mysql2` pool in the renderer
4. **All external API calls in main process only** — OpenRouter LLM, news API, Web3 calls never in renderer
5. **No raw `ipcRenderer.send`** — always use `window.api['channel:name']()`
6. **No prop drilling past 2 levels** — use Zustand stores
7. **File naming:** `PascalCase.tsx` for components, `camelCase.ts` for everything else
8. **IPC channel naming:** `'domain:action'` (e.g., `'bank:list'`, `'group:create'`)
9. **Always use `path.join()`** — never hardcode path separators
10. **Tailwind utilities only** — no inline styles, no CSS modules

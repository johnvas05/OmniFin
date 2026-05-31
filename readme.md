# OmniFin

> Personal finance hub — Electron + React + TypeScript desktop application backed by **MariaDB** in Docker.

---

## Table of Contents

- [Prerequisites](#prerequisites)
- [Quick Start](#quick-start)
- [Environment Variables](#environment-variables)
- [Available Scripts](#available-scripts)
- [Project Structure](#project-structure)
- [Cross-Platform Notes](#cross-platform-notes)
- [Building for Production](#building-for-production)
- [Database](#database)
- [Troubleshooting](#troubleshooting)

---

## Prerequisites

| Requirement | Minimum Version | Recommended | Notes |
|---|---|---|---|
| **Node.js** | 20.x | **22.x LTS** | Managed via [nvm](https://github.com/nvm-sh/nvm) (macOS/Linux) or [nvm-windows](https://github.com/coreybutler/nvm-windows) |
| **npm** | 10.x | 10.x | Bundled with Node.js 22 |
| **Docker Desktop** | 4.x | Latest | Hosts the MariaDB container. Install from [docker.com/products/docker-desktop](https://www.docker.com/products/docker-desktop) |
| **Git** | 2.x | Latest | For version control |

> **Note:** OmniFin no longer needs Python or a C/C++ toolchain — the previous SQLite backend was native (`better-sqlite3`), but the current MariaDB backend uses the pure-JS `mysql2` driver.

### Platform-Specific Setup

<details>
<summary><strong>🍎 macOS</strong></summary>

1. **Install Docker Desktop** from [docker.com/products/docker-desktop](https://www.docker.com/products/docker-desktop) and start it.

2. **Install Node.js via nvm:**
   ```bash
   curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.3/install.sh | bash
   # Restart your terminal, then:
   nvm install 22
   nvm use 22
   node --version   # should print v22.x.x
   ```

</details>

<details>
<summary><strong>🪟 Windows</strong></summary>

1. **Install Docker Desktop** (requires WSL 2) from [docker.com/products/docker-desktop](https://www.docker.com/products/docker-desktop).

2. **Install Node.js via nvm-windows:**
   - Download [nvm-windows](https://github.com/coreybutler/nvm-windows/releases) and run the installer
   - In a **new** PowerShell window:
     ```powershell
     nvm install 22
     nvm use 22
     ```

</details>

<details>
<summary><strong>🐧 Linux (Ubuntu/Debian)</strong></summary>

1. **Install Docker Engine + Compose plugin:** follow [docs.docker.com/engine/install](https://docs.docker.com/engine/install/) for your distro.

2. **Install Node.js via nvm:**
   ```bash
   curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.3/install.sh | bash
   nvm install 22
   nvm use 22
   ```

</details>

---

## Quick Start

```bash
# 1. Clone the repository
git clone <repository-url>
cd OmniFin

# 2. Navigate to the desktop app
cd apps/desktop

# 3. Set up environment variables (first time only)
cp .env.example .env
# Edit .env to fill in DB credentials and (optionally) API keys.
# The DB_USER / DB_PASS / DB_NAME / DB_ROOT_PASSWORD values in .env.example are
# placeholders — both docker-compose and the Electron app will refuse to start
# until you replace them. See "Environment Variables" below.

# 4. Create the persistent volume (first time only — required before compose up)
docker volume create desktop_omnifin-mariadb-data

# 5. Start MariaDB
docker compose up -d

# 6. Install dependencies (first time, or after pulling new changes)
npm install

# 7. Start the development server (Electron + Vite HMR)
npm run dev
```

The app waits ~30s for MariaDB to become reachable, then runs migrations and opens the window. The renderer supports hot module replacement, so UI changes reflect instantly.

To stop the database when you're done:
```bash
docker compose down          # stops the container, keeps data
docker compose down -v       # also removes the volume (full reset)
```

---

## Environment Variables

Copy `.env.example` to `.env` in `apps/desktop/` and configure:

### Database

The DB credentials are **required** — `docker-compose.yml` and the Electron main process both refuse to start if any of `DB_USER` / `DB_PASS` / `DB_NAME` / `DB_ROOT_PASSWORD` are missing. The `.env.example` ships with `<your-…>` placeholders; pick your own values before the first `docker compose up -d`. The container provisions the user/database from these vars on first boot, so the values you choose are the values you'll use forever (or until you `docker compose down -v` to wipe the volume).

| Variable | Required | Description |
|---|---|---|
| `DB_HOST` | Optional (defaults to `127.0.0.1`) | MariaDB host. Leave as `127.0.0.1` when running the container locally. |
| `DB_PORT` | Optional (defaults to `3310`) | Host port the container publishes. Change here AND in `docker-compose.yml` if 3310 is in use. |
| `DB_USER` | **Yes** | App-level user provisioned by the container on first start. |
| `DB_PASS` | **Yes** | Password for `DB_USER`. |
| `DB_NAME` | **Yes** | Database created on first container start. |
| `DB_ROOT_PASSWORD` | **Yes** | MariaDB root password (used by the container, not by the app). |

### API keys

| Variable | Required | Description |
|---|---|---|
| `OPENROUTER_API_KEY` | Optional | Enables the real AI Agent (UC7) via OpenRouter (OpenAI-compatible). Without it, a mock agent is used. |
| `OPENROUTER_MODEL` | Optional | Overrides the default agent model (`nvidia/nemotron-3-super-120b-a12b:free`). |
| `FINNHUB_API_KEY` | Optional | API key for live news feed (UC3). Without it, the mock feed is used. |

> **⚠️ Important:** Never commit `.env` — it is already in `.gitignore`.

---

## Available Scripts

All scripts are run from `apps/desktop/`:

| Script | Description |
|---|---|
| `npm run dev` | Start Electron in development mode with Vite HMR |
| `npm run build` | Build the application (main + renderer) |
| `npm run preview` | Preview the built application locally |
| `npm run lint` | Run ESLint across the codebase |
| `npm run typecheck` | Run TypeScript checks (both main and renderer) |
| `npm run typecheck:node` | TypeScript check — main process only |
| `npm run typecheck:web` | TypeScript check — renderer only |
| `npm test` | Run unit tests with Vitest |
| `npm run test:coverage` | Run tests with coverage report |
| `npx vitest run <path>` | Run a specific test file |
| `npm run format` | Format code with Prettier |
| `npm run build:mac` | Build a distributable macOS package (.dmg) |
| `npm run build:win` | Build a distributable Windows package (.exe) |
| `npm run build:linux` | Build distributable Linux packages (.AppImage, .snap, .deb) |

---

## Testing

OmniFin's unit test suite spans **18 test files** (Vitest 4 + @testing-library/react 16, jsdom environment). All tests live in `apps/desktop/tests/` and run with no external services — no DB, no Docker required.

```bash
cd apps/desktop

# Run all tests once
npm test

# Watch mode (re-runs on file change)
npx vitest

# Coverage report
npm run test:coverage

# Single file
npx vitest run tests/services/goals.test.ts
```

### Test layout

| Layer | Path | What is tested |
|-------|------|----------------|
| **1 — Logic** | `tests/logic/categoryMatching.test.ts` | Category matching logic |
| **1 — Logic** | `tests/logic/expenseSplitting.test.ts` | Expense splitting logic |
| **1 — Logic** | `tests/logic/goalThresholds.test.ts` | Goal threshold logic |
| **1 — Logic** | `tests/logic/liquidityForecast.test.ts` | Liquidity forecast logic |
| **2 — Services** | `tests/services/goals.test.ts` | `DatabaseGoalsService` |
| **2 — Services** | `tests/services/web3.test.ts` | `Viem3Service` |
| **2 — Services** | `tests/services/agent.test.ts` | `AgentService` / `MockAgentService` |
| **2 — Services** | `tests/services/banking.test.ts` | Banking service |
| **2 — Services** | `tests/services/bankingConnections.test.ts` | Banking connections |
| **2 — Services** | `tests/services/groups.test.ts` | Groups service |
| **2 — Services** | `tests/services/categories.test.ts` | Categories service |
| **2 — Services** | `tests/services/assetInsight.test.ts` | Asset insight calc |
| **3 — Stores** | `tests/components/stores.test.ts` | Zustand stores |
| **4 — Components** | `tests/components/Accounts.test.tsx` | Accounts page |
| **4 — Components** | `tests/components/CategoryPicker.test.tsx` | CategoryPicker |
| **4 — Components** | `tests/components/Dashboard.test.tsx` | Dashboard page |
| **4 — Components** | `tests/components/Goals.test.tsx` | Goals page |
| **4 — Components** | `tests/components/GroupBalanceCard.test.tsx` | GroupBalanceCard |

See [`docs/unit_tests_reference.md`](docs/unit_tests_reference.md) for mock patterns, per-file breakdowns, and edge-case documentation.

---

## Project Structure

```
OmniFin/
├── apps/
│   └── desktop/                   # Electron desktop application
│       ├── docker-compose.yml     # MariaDB container (port 3310 → 3306)
│       ├── drizzle/               # Database migration files (MySQL dialect)
│       ├── seeds/                 # Optional SQL fixtures (mock-data.sql)
│       ├── resources/             # App icons & static assets
│       ├── src/
│       │   ├── main/              # Electron main process
│       │   │   ├── index.ts       # App entry point & service wiring
│       │   │   ├── ipc.ts         # IPC handler registration
│       │   │   ├── database.ts    # MariaDB connection, health-check retry & migration runner
│       │   │   └── services/      # Backend services (banking, portfolio, etc.)
│       │   ├── preload/           # Electron preload scripts
│       │   ├── renderer/          # React frontend (Vite-powered)
│       │   │   └── src/
│       │   │       ├── components/
│       │   │       │   ├── ui/        # Reusable UI primitives (Button, Card, Modal…)
│       │   │       │   ├── domain/    # Domain-specific components
│       │   │       │   └── layout/    # App shell (Sidebar, Layout)
│       │   │       ├── hooks/         # Custom React hooks (IPC + store glue)
│       │   │       ├── pages/         # Route-level page components
│       │   │       ├── stores/        # Zustand state stores
│       │   │       └── globals.css    # CSS variables & design tokens
│       │   └── shared/            # Shared types, schemas, IPC contract
│       │       ├── ipc.ts         # Typed IPC channel definitions
│       │       └── schema/        # Drizzle table definitions + Zod schemas
│       ├── tests/                     # Vitest unit test suite (18 test files)
│       │   ├── setup.ts               # Global bootstrap + window.api stub
│       │   ├── logic/                 # Layer 1: pure logic tests
│       │   ├── services/              # Layer 2: service class tests
│       │   └── components/            # Layer 3–4: store & component tests
│       ├── vitest.config.ts           # Vitest config (jsdom, path aliases)
│       ├── package.json
│       ├── electron.vite.config.ts
│       ├── electron-builder.yml       # Packaging config for all platforms
│       └── tsconfig.*.json
├── docs/
│   ├── HANDOFF.md                 # Detailed implementation guide per use case
│   ├── omnifin_dev_guide.md       # Step-by-step build guide
│   ├── technicalReference.md      # Architecture deep-dive
│   └── unit_tests_reference.md    # Unit test architecture & per-file breakdown
└── readme.md                      # ← You are here
```

---

## Cross-Platform Notes

### Database Location

OmniFin data lives in a Docker volume named **`desktop_omnifin-mariadb-data`** (Docker prepends the compose project name `desktop` because the compose file is in `apps/desktop/`). The volume persists across `docker compose down` / restarts. Inspect it with:

```bash
docker volume inspect desktop_omnifin-mariadb-data
```

To reset to a fresh state (drops all tables and data):
```bash
cd apps/desktop
docker compose down -v
docker volume create desktop_omnifin-mariadb-data   # re-create external volume
docker compose up -d
# Next `npm run dev` will re-apply migrations into the empty database.
```

> **Volume note:** `docker-compose.yml` declares a managed named volume (`omnifin-mariadb-data`), so Docker Compose auto-creates it on first `docker compose up -d` — no manual `docker volume create` needed. `docker compose down -v` wipes it; the next `up -d` recreates it empty and migrations re-run on app launch.

### Optional: load mock data

The app boots fine against an empty DB — each `Database*Service` in `src/main/services/` simply returns empty result sets, so the dashboard, accounts, and categories render their empty states. If you'd rather explore a populated UI, import the seed file:

```bash
cd apps/desktop
docker exec -i omnifin-mariadb \
  mariadb -u"$DB_USER" -p"$DB_PASS" "$DB_NAME" < seeds/mock-data.sql
```

> Per-user note: rows in `seeds/mock-data.sql` are not tied to a specific account. To make them appear for a logged-in user, either connect via the in-app flows or set `user_id` on the user-owned tables to that user's id. To test the bank-connect / re-auth flows (UC9/UC8), also seed the mock external bank: `docker exec -i omnifin-mariadb mariadb -u root -p"$DB_ROOT_PASSWORD" "$DB_NAME" < seeds/seed_mock_bank.sql`.

What you'll get and what you won't:

- ✅ **Bank accounts, transactions, categories, merchant mappings, portfolios, investment assets, savings/expense goals, non-liquid assets, groups, support tickets** are all read directly from MariaDB by the `Database*Service` in each `src/main/services/<feature>.ts`, so importing the seed populates the matching UI immediately on next reload.
- ❌ **News articles** have no DB table — they come live from Finnhub when `FINNHUB_API_KEY` is set; the previously-inlined fallback headlines live as a commented reference at the bottom of `seeds/mock-data.sql`.

The script uses `INSERT … ON DUPLICATE KEY UPDATE id=id`, so re-running it is a no-op. To start over: `docker compose down -v && docker compose up -d` (full wipe), then re-import.

### No Native Module Compilation

The MariaDB backend uses [`mysql2`](https://github.com/sidorares/node-mysql2), a pure-JavaScript driver — no C/C++ toolchain or `node-gyp` required. `npm install` is just an `npm install`.

### Line Endings

The repository includes a `.gitattributes` file to normalize line endings. No manual configuration is needed — Git will handle `LF` vs `CRLF` automatically.

### Path Separators

All internal file path handling uses Node.js `path` module, which resolves `/` vs `\` automatically. No developer action required.

---

## Building for Production

From `apps/desktop/`:

```bash
# macOS (.dmg)
npm run build:mac

# Windows (.exe installer via NSIS)
npm run build:win

# Linux (.AppImage, .snap, .deb)
npm run build:linux
```

> **Note:** Cross-compilation is limited. To build a Windows installer, you generally need to build on Windows (or use CI with a Windows runner). Same for macOS `.dmg` — build on macOS.

---

## Database

OmniFin uses **MariaDB 11** via **Drizzle ORM** with the **`mysql2`** driver. The container is managed by `docker-compose.yml` (see `apps/desktop/`). Migrations are applied automatically when the Electron main process starts, after a connection retry loop that tolerates Docker still warming up.

### Connecting from outside the app

```bash
# Quick shell
docker exec -it omnifin-mariadb mariadb -uomnifin -pomnifin omnifin

# Or from a host MySQL/MariaDB client
mariadb -h 127.0.0.1 -P 3310 -u omnifin -pomnifin omnifin
```

### Adding a New Table

1. Define the Drizzle table in `src/shared/schema/yourDomain.ts` using `mysqlTable` and the MySQL column types (`varchar`, `double`, `boolean`, `timestamp`, `mysqlEnum`, etc.).
2. Export it from `src/shared/schema/index.ts`.
3. Generate the migration (no DB connection required for `generate`):
   ```bash
   cd apps/desktop
   npx drizzle-kit generate
   ```
4. Commit the generated migration file from `drizzle/`.

The next time the app starts, the new migration is applied automatically.

### MariaDB-specific notes for Drizzle

| SQLite (old)                       | MariaDB equivalent in this project              |
|---                                 |---                                              |
| `text('id').primaryKey()`          | `varchar('id', { length: 32 }).primaryKey()`    |
| `real('amount')`                   | `double('amount')`                              |
| `integer('x', { mode: 'boolean' })`| `boolean('x')` (stored as `tinyint(1)`)         |
| `integer('x', { mode: 'timestamp' })` | `timestamp('x', { fsp: 3 })`                 |
| `text('x', { enum: [...] })`       | `mysqlEnum('x', [...])`                         |
| `.onConflictDoNothing()`           | `.ignore()` (chained **before** `.values(...)`) |
| `.onConflictDoUpdate({ target, set })` | `.onDuplicateKeyUpdate({ set })` (no target) |
| `.returning()`                     | Not supported — generate the ID via `createId()` at the call site and construct the return value yourself. |

---

## Troubleshooting

<details>
<summary><strong><code>Could not reach MariaDB at 127.0.0.1:3310</code> on app start</strong></summary>

The Electron main process retries for ~30s before giving up. Check:

```bash
docker compose ps                 # is the container Up & healthy?
docker compose logs mariadb       # what does MariaDB say?
docker exec omnifin-mariadb mariadb -u"$DB_USER" -p"$DB_PASS" "$DB_NAME" -e "SELECT 1;"
```

If the container is missing, `docker compose up -d`. If port 3310 is already in use on your machine (e.g. an existing MariaDB), change `DB_PORT` in `.env` **and** in `docker-compose.yml`, then `docker compose up -d`.

</details>

<details>
<summary><strong>Electron shows a white/blank window</strong></summary>

- Check the terminal for errors
- Make sure `.env` exists and DB credentials are filled in (not the `<your-…>` placeholders): `cp .env.example .env` then edit
- Make sure MariaDB is running: `docker compose up -d`
- Reset to a clean DB: `docker compose down -v && docker compose up -d`

</details>

<details>
<summary><strong>TypeScript errors after pulling new changes</strong></summary>

Run `npm install` to pick up any new dependencies, then:

```bash
npm run typecheck
```

If errors persist, try deleting the TypeScript build cache:

```bash
rm -f *.tsbuildinfo
```

</details>

<details>
<summary><strong>Database schema changes not reflected</strong></summary>

If you pulled new migrations and they didn't apply: stop the app, `docker compose down -v && docker compose up -d` for a fresh DB, then `npm run dev` — migrations re-apply from `drizzle/`.

</details>

---

## Additional Documentation

| Document | Description |
|---|---|
| [`docs/HANDOFF.md`](docs/HANDOFF.md) | Implementation guide per use case (UC1–UC12), mock→real swap instructions |
| [`docs/omnifin_dev_guide.md`](docs/omnifin_dev_guide.md) | Step-by-step build guide (phases 0–6) |
| [`docs/technicalReference.md`](docs/technicalReference.md) | Full architecture reference |
| [`docs/unit_tests_reference.md`](docs/unit_tests_reference.md) | Unit test architecture, mock patterns, per-file test breakdown |

---

## License

Private — OmniFin Team.

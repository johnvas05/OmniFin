# OmniFin

> Personal finance hub — Electron + React + TypeScript desktop application.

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
| **Node.js** | 22.12.0 | **22.x LTS** | `@electron/rebuild` requires ≥ 22.12.0. Managed via [nvm](https://github.com/nvm-sh/nvm) (macOS/Linux) or [nvm-windows](https://github.com/coreybutler/nvm-windows) |
| **npm** | 10.x | 10.x | Bundled with Node.js 22 |
| **Python** | 3.8+ | 3.10+ | Required by `node-gyp` for building native modules (`better-sqlite3`) |
| **C/C++ compiler** | — | — | See [platform-specific instructions](#platform-specific-setup) below |
| **Git** | 2.x | Latest | For version control |

### Platform-Specific Setup

<details>
<summary><strong>🍎 macOS</strong></summary>

1. **Install Xcode Command Line Tools** (provides `clang` C/C++ compiler):
   ```bash
   xcode-select --install
   ```
   > If already installed, this will print an error — that's fine.

2. **Install Node.js via nvm:**
   ```bash
   # Install nvm (if not already installed)
   curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.3/install.sh | bash

   # Restart your terminal, then:
   nvm install 22
   nvm use 22

   # Verify
   node --version   # should print v22.x.x
   npm --version    # should print 10.x.x
   ```

3. **Python 3** ships with macOS. Verify with:
   ```bash
   python3 --version
   ```

</details>

<details>
<summary><strong>🪟 Windows</strong></summary>

1. **Install the Visual Studio Build Tools** (provides the MSVC C/C++ compiler needed by `node-gyp`):
   - Download [Visual Studio Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/)
   - In the installer, select **"Desktop development with C++"**
   - Alternatively, install via npm after installing Node:
     ```powershell
     npm install --global windows-build-tools
     ```

2. **Install Node.js via nvm-windows:**
   - Download [nvm-windows](https://github.com/coreybutler/nvm-windows/releases) and run the installer
   - Open a **new** PowerShell/cmd window:
     ```powershell
     nvm install 22
     nvm use 22

     # Verify
     node --version
     npm --version
     ```

3. **Install Python 3:**
   - Download from [python.org](https://www.python.org/downloads/)
   - ✅ Check **"Add Python to PATH"** during installation
   - Verify:
     ```powershell
     python --version
     ```

4. **Set npm's Python path** (if `node-gyp` can't find it):
   ```powershell
   npm config set python "C:\Path\To\python.exe"
   ```

</details>

<details>
<summary><strong>🐧 Linux (Ubuntu/Debian)</strong></summary>

1. **Install build essentials** (provides `gcc`/`g++` and `make`):
   ```bash
   sudo apt update
   sudo apt install -y build-essential python3 python3-pip
   ```

2. **Install Node.js via nvm:**
   ```bash
   # Install nvm
   curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.3/install.sh | bash

   # Restart your terminal, then:
   nvm install 22
   nvm use 22

   # Verify
   node --version
   npm --version
   ```

3. **(Optional) For building `.deb`/`.snap` packages:**
   ```bash
   sudo apt install -y dpkg fakeroot snapcraft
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
# Edit .env to add your API keys (see section below)

# 4. Install dependencies (first time, or after pulling new changes)
npm install

# 5. Start the development server (Electron + Vite HMR)
npm run dev
```

The app window should open automatically. The renderer supports hot module replacement, so UI changes will reflect instantly.

---

## Environment Variables

Copy `.env.example` to `.env` in `apps/desktop/` and configure:

| Variable | Required | Description |
|---|---|---|
| `ANTHROPIC_API_KEY` | Optional | Enables the real AI Agent (UC7). Without it, a mock agent is used. |
| `NEWS_API_KEY` | Optional | API key for live news feed (UC3). |
| `USE_REAL_BANKING` | No | Set to `true` to use a live open-banking client instead of the mock (UC9). Default: `false` |
| `USE_REAL_PORTFOLIO` | No | Set to `true` to use a real brokerage API instead of the mock (UC2). Default: `false` |
| `USE_REAL_NEWS` | No | Set to `true` to use a live news feed instead of the mock (UC3). Default: `false` |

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
| `npm run format` | Format code with Prettier |
| `npm run build:mac` | Build a distributable macOS package (.dmg) |
| `npm run build:win` | Build a distributable Windows package (.exe) |
| `npm run build:linux` | Build distributable Linux packages (.AppImage, .snap, .deb) |

---

## Project Structure

```
OmniFin/
├── apps/
│   └── desktop/                   # Electron desktop application
│       ├── drizzle/               # Database migration files
│       ├── resources/             # App icons & static assets
│       ├── src/
│       │   ├── main/              # Electron main process
│       │   │   ├── index.ts       # App entry point & service wiring
│       │   │   ├── ipc.ts         # IPC handler registration
│       │   │   ├── database.ts    # SQLite setup & migration runner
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
│       ├── package.json
│       ├── electron.vite.config.ts
│       ├── electron-builder.yml    # Packaging config for all platforms
│       └── tsconfig.*.json
├── HANDOFF.md                     # Detailed implementation guide per use case
├── omnifin_dev_guide.md           # Step-by-step build guide
├── technicalReference.md          # Architecture deep-dive
└── readme.md                      # ← You are here
```

---

## Cross-Platform Notes

### Database Location

The SQLite database (`omnifin.db`) is stored in the OS-specific application data directory:

| OS | Path |
|---|---|
| macOS | `~/Library/Application Support/OmniFin/omnifin.db` |
| Windows | `%APPDATA%/OmniFin/omnifin.db` |
| Linux | `~/.config/OmniFin/omnifin.db` |

> **Tip:** Delete the database file to reset to a fresh state (useful during development).

### Native Module Compilation (`better-sqlite3`)

This project uses [`better-sqlite3`](https://github.com/WiseLibs/better-sqlite3), which is a native Node.js addon. It must be compiled for your OS and architecture during `npm install`. The `postinstall` script runs `electron-rebuild` automatically to compile it against Electron's version of Node.

**If `npm install` fails on native module compilation:**

- **macOS:** Make sure Xcode Command Line Tools are installed (`xcode-select --install`)
- **Windows:** Make sure Visual Studio Build Tools with C++ are installed
- **Linux:** Make sure `build-essential` is installed (`sudo apt install build-essential`)
- **All platforms:** Make sure Python 3 is installed and discoverable by `node-gyp`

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

OmniFin uses **SQLite** via **Drizzle ORM**. Migrations are applied automatically at app startup.

### Adding a New Table

1. Define the Drizzle table in `src/shared/schema/yourDomain.ts`
2. Export it from `src/shared/schema/index.ts`
3. Generate the migration:
   ```bash
   cd apps/desktop
   npx drizzle-kit generate
   ```
4. Commit the generated migration file from `drizzle/`

Migrations run automatically on app launch — no manual `migrate` command is needed.

---

## Troubleshooting

<details>
<summary><strong>npm install fails with <code>node-gyp</code> errors</strong></summary>

This usually means the C/C++ build toolchain is missing.

- **macOS:** `xcode-select --install`
- **Windows:** Install Visual Studio Build Tools with the "Desktop development with C++" workload
- **Linux:** `sudo apt install build-essential`

Then delete `node_modules` and `package-lock.json` and run `npm install` again.

</details>

<details>
<summary><strong>npm command not found / EPERM error on npm</strong></summary>

If using `nvm`, your Node installation may be corrupted. Reinstall:

```bash
nvm install 20 --reinstall-packages-from=current
nvm use 20
```

</details>

<details>
<summary><strong>Electron shows a white/blank window</strong></summary>

- Check the terminal for errors
- Make sure `.env` exists (even if empty): `cp .env.example .env`
- Try deleting the database file and restarting:
  - macOS: `rm ~/Library/Application\ Support/OmniFin/omnifin.db`
  - Windows: Delete `%APPDATA%/OmniFin/omnifin.db`
  - Linux: `rm ~/.config/OmniFin/omnifin.db`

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

Delete the database file (see paths above) and restart the app. Migrations will run fresh from the generated files in `drizzle/`.

</details>

---

## Additional Documentation

| Document | Description |
|---|---|
| [`HANDOFF.md`](HANDOFF.md) | Implementation guide per use case (UC1–UC12), mock→real swap instructions |
| [`omnifin_dev_guide.md`](omnifin_dev_guide.md) | Step-by-step build guide (phases 0–6) |
| [`technicalReference.md`](technicalReference.md) | Full architecture reference |

---

## License

Private — OmniFin Team.

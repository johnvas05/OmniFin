// Load .env BEFORE any module that reads process.env at import time (database.ts).
// ESM hoists imports, so side-effect import runs before subsequent imports execute.
import 'dotenv/config'

import { app, shell, BrowserWindow } from 'electron'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'

import { runMigrations, waitForDatabase } from './database'
import { registerAllHandlers } from './ipc'

// ── UC9 / UC10 — Banking & Categories (DB-backed, owned by this team) ─────────
import { MockBankingService }    from './services/banking'
import { DatabaseBankingService } from './services/bankingDb'
import { DatabaseCategoryService } from './services/categoriesDb'

// ── Other UCs — swap Mock → Real when the owning team is ready ────────────────
// UC2  Portfolio:   replace MockPortfolioService  with a real brokerage API client
// UC3  News:        replace MockNewsService        with a real RSS / news API client
// UC4  Assets:      replace MockAssetService       with a real valuation service
// UC5  Goals:       replace MockGoalsService       with a DB-backed goals service
// UC6  Support:     DatabaseSupportService — tickets persisted in SQLite
// UC7  Agent:       already real when ANTHROPIC_API_KEY is set (see below)
// UC8  Forecasting: replace MockLiquidityService   with a real forecast engine
import { MockPortfolioService } from './services/portfolio'
import { DatabaseGroupService } from './services/groupsDb'
import { AgentService, MockAgentService } from './services/agent'
import { MockNewsService, FinnhubNewsService } from './services/news'
import { DatabaseGoalsService } from './services/goalsDb'
import { MockLiquidityService } from './services/liquidity'
import { MockPriceCheckService } from './services/priceCheck'
import { MockAssetService }     from './services/assets'
import { DatabaseSupportService } from './services/supportDb'
import { ReportExportService }  from './services/export'

// ── Service selection ─────────────────────────────────────────────────────────
// Each flag can be set in the .env file at the repo root.
// The pattern is always the same:
//   1. Implement the service interface (e.g. BankingService in services/banking.ts)
//   2. Set the .env flag to 'true'
//   3. Import your implementation and swap it in below — nothing else changes.
//
// Flag                   Controls
// USE_REAL_BANKING=true  → swap DatabaseBankingService for a live open-banking client
// USE_REAL_PORTFOLIO=true → swap MockPortfolioService   for a brokerage API client
// USE_REAL_NEWS=true      → swap MockNewsService         for a live RSS/news feed
//
const env = {
  useRealBanking:   process.env['USE_REAL_BANKING']   === 'true',
  useRealPortfolio: process.env['USE_REAL_PORTFOLIO'] === 'true',
  useRealNews:      process.env['USE_REAL_NEWS']       === 'true',
  anthropicApiKey:  process.env['ANTHROPIC_API_KEY'],
  finnhubApiKey:    process.env['FINNHUB_API_KEY'],
}

function createWindow(): void {
  const mainWindow = new BrowserWindow({
    width:           1280,
    height:          800,
    minWidth:        900,
    minHeight:       600,
    show:            false,
    autoHideMenuBar: true,
    ...(process.platform === 'linux' ? { icon } : {}),
    webPreferences: {
      preload:          join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration:  false,   // NEVER true — security requirement
      sandbox:          false,
    },
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow.show()
    if (is.dev) mainWindow.webContents.openDevTools()
  })

  // Surface renderer errors in terminal during dev
  if (is.dev) {
    mainWindow.webContents.on('console-message', (_e, level, message, line, source) => {
      if (level >= 2) console.error(`[renderer] ${message}  (${source}:${line})`)
    })
  }

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(async () => {
  electronApp.setAppUserModelId('com.omnifin')

  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  // Wait for MariaDB (Docker may still be coming up), then migrate.
  try {
    console.log('[DB] waiting for MariaDB...')
    await waitForDatabase()
    console.log('[DB] connected; running migrations')
    await runMigrations()
    console.log('[DB] migrations applied')
  } catch (err) {
    console.error('[DB] startup failed:', err)
    app.quit()
    return
  }

  // ── Wire up services ────────────────────────────────────────────────────────
  // DatabaseBankingService is the default — accounts persist in SQLite and
  // transactions are generated deterministically from accountId.
  // Set USE_REAL_BANKING=true in .env to swap in a live open-banking client.
  const banking = env.useRealBanking
    ? (() => { throw new Error('Real banking service not yet implemented — see services/banking.ts') })()
    : new DatabaseBankingService()

  if (is.dev) {
    console.log('[services] banking   =', env.useRealBanking   ? 'REAL' : 'DB mock')
    console.log('[services] portfolio =', env.useRealPortfolio ? 'REAL' : 'mock')
    console.log('[services] news      =', env.finnhubApiKey     ? 'Finnhub' : 'mock')
    console.log('[services] agent     =', env.anthropicApiKey   ? 'REAL' : 'mock')
  }

  const portfolio  = new MockPortfolioService()
  const goals      = new DatabaseGoalsService()
  const assets     = new MockAssetService()

  registerAllHandlers({
    banking,
    portfolio,
    groups:     new DatabaseGroupService(),
    agent:      env.anthropicApiKey ? new AgentService(env.anthropicApiKey) : new MockAgentService(),
    news:       env.finnhubApiKey ? new FinnhubNewsService(env.finnhubApiKey) : new MockNewsService(),
    categories: new DatabaseCategoryService(),
    goals,
    liquidity:  new MockLiquidityService(new MockBankingService()),
    priceCheck: new MockPriceCheckService(),
    assets,
    support:    new DatabaseSupportService(),
    export:     new ReportExportService(banking, portfolio, assets, goals),
  })

  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

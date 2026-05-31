// Load .env BEFORE any module that reads process.env at import time (database.ts).
// ESM hoists imports, so side-effect import runs before subsequent imports execute.
import 'dotenv/config'

import { app, shell, BrowserWindow } from 'electron'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'

import { runMigrations, waitForDatabase } from './database'
import { registerAllHandlers } from './ipc'

// ── Auth ─────────────────────────────────────────────────────────────────────
import { AuthService } from './services/auth'

// ── DB-backed services (one per feature; all share the pool in database.ts) ──
import { DatabaseBankingService }   from './services/banking'
import { DatabaseCategoryService }  from './services/categories'
import { DatabaseGroupService }     from './services/groups'
import { DatabasePortfolioService } from './services/portfolio'
import { DatabaseGoalsService }     from './services/goals'
import { DatabaseAssetService }     from './services/assets'
import { DatabaseSupportService }   from './services/support'
import { DatabaseCashService }      from './services/cash'

// ── Non-DB services ──────────────────────────────────────────────────────────
// UC3 News        — fed by Finnhub API; MockNewsService is the offline fallback.
// UC7 Agent       — OpenRouter-backed (free NVIDIA model) when OPENROUTER_API_KEY is set; mock otherwise.
// UC8 Forecasting — procedural; reads real balances via DatabaseBankingService.
// UC4 Price check — procedural (synthetic comparisons).
import { MockBankApiService }                               from './services/mockBankApi'
import { MockBrokerageApiService }                          from './services/mockBrokerageApi'
import { RealBrokerageApiService }                          from './services/realBrokerageApi'
import { AgentService, MockAgentService }                   from './services/agent'
import { MockNewsService, FinnhubNewsService, DatabaseNewsService } from './services/news'
import { DatabaseLiquidityService }                         from './services/liquidity'
import { RealPriceCheckService }                            from './services/realPriceCheckService'
import { ReportExportService }                              from './services/export'

const env = {
  openrouterApiKey: process.env['OPENROUTER_API_KEY'],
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
    // Use the new event-object form (the positional-arg form is deprecated in Electron 34+)
    mainWindow.webContents.on('console-message', (event) => {
      if (event.level === 'warning' || event.level === 'error')
        console.error(`[renderer] ${event.message}  (${event.sourceId}:${event.lineNumber})`)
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

  // ── Auth & seed ──────────────────────────────────────────────────────────────
  const auth = new AuthService()
  try {
    await auth.seedTestUsers()
  } catch (err) {
    console.warn('[auth] seed skipped:', (err as Error).message)
  }

  // ── Wire up services ────────────────────────────────────────────────────────
  const mockBankApi      = new MockBankApiService()
  const brokerageApi     = new RealBrokerageApiService(new MockBrokerageApiService())
  const banking          = new DatabaseBankingService(auth, mockBankApi)
  const portfolio        = new DatabasePortfolioService(auth, brokerageApi, env.finnhubApiKey)
  const goals     = new DatabaseGoalsService(auth)
  const assets    = new DatabaseAssetService(auth)
  const cash      = new DatabaseCashService(auth)

  if (is.dev) {
    console.log('[services] banking   = DB')
    console.log('[services] portfolio = DB')
    console.log('[services] goals     = DB')
    console.log('[services] assets    = DB')
    console.log('[services] support   = DB')
    console.log('[services] news      =', env.finnhubApiKey   ? 'Finnhub' : 'mock')
    console.log('[services] agent     =', env.openrouterApiKey ? 'OpenRouter' : 'mock')
    console.log('[services] brokerage = Alpaca + Trading212 + Binance (real) + mock fallback')
    console.log('[services] priceCheck= NHTSA depreciation (real) + AutoScout24 links')
  }

  registerAllHandlers({
    auth,
    banking,
    portfolio,
    groups:     new DatabaseGroupService(banking, auth),
    agent:      env.openrouterApiKey ? new AgentService(env.openrouterApiKey, auth) : new MockAgentService(),
    news:       new DatabaseNewsService(
                  env.finnhubApiKey ? new FinnhubNewsService(env.finnhubApiKey) : new MockNewsService(),
                  auth,
                ),
    categories: new DatabaseCategoryService(),
    goals,
    liquidity:  new DatabaseLiquidityService(auth),
    priceCheck: new RealPriceCheckService(),
    assets,
    support:    new DatabaseSupportService(auth),
    export:     new ReportExportService(auth, banking, portfolio, assets, goals),
    cash,
  })

  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

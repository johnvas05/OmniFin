import { app, shell, BrowserWindow } from 'electron'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import dotenv from 'dotenv'
import icon from '../../resources/icon.png?asset'

import { runMigrations } from './database'
import { registerAllHandlers } from './ipc'
import { MockBankingService } from './services/banking'
import { MockPortfolioService } from './services/portfolio'
import { MockGroupService } from './services/groupCalc'
import { AgentService, MockAgentService } from './services/agent'
import { MockNewsService } from './services/news'
import { MockCategoryService } from './services/categories'
import { MockGoalsService } from './services/goals'
import { MockLiquidityService } from './services/liquidity'
import { MockPriceCheckService } from './services/priceCheck'
import { MockAssetService } from './services/assets'
import { MockSupportService } from './services/support'

dotenv.config()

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

  mainWindow.on('ready-to-show', () => { mainWindow.show() })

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

app.whenReady().then(() => {
  electronApp.setAppUserModelId('com.omnifin')

  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  // Run DB migrations before registering handlers
  try {
    runMigrations()
  } catch (err) {
    console.warn('[DB] Migration warning (safe to ignore on first run if drizzle folder missing):', err)
  }

  // Wire services — use real AgentService if API key is present, mock otherwise
  const apiKey   = process.env['ANTHROPIC_API_KEY']
  const banking  = new MockBankingService()

  registerAllHandlers({
    banking,
    portfolio:  new MockPortfolioService(),
    groups:     new MockGroupService(),
    agent:      apiKey ? new AgentService(apiKey) : new MockAgentService(),
    news:       new MockNewsService(),
    categories: new MockCategoryService(),
    goals:      new MockGoalsService(),
    liquidity:  new MockLiquidityService(banking),
    priceCheck: new MockPriceCheckService(),
    assets:     new MockAssetService(),
    support:    new MockSupportService(),
  })

  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

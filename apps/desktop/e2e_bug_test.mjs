/**
 * OmniFin Full Bug Test — Playwright E2E
 * Covers: Auth, Dashboard, Accounts/Transactions, Portfolio, News,
 *         Assets, Goals, Groups, Agent, Export, Support
 *
 * Run: node e2e_bug_test.mjs
 */

import { _electron as electron } from 'playwright-core'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'
import { cpSync, existsSync } from 'fs'

const __dirname = dirname(fileURLToPath(import.meta.url))

// ── helpers ────────────────────────────────────────────────────────────────

const results = []
let page, app

function log(msg) { console.log(`  ${msg}`) }

function pass(name, detail = '') {
  results.push({ status: 'PASS', name, detail })
  console.log(`✅ PASS  ${name}${detail ? ' — ' + detail : ''}`)
}

function fail(name, detail = '') {
  results.push({ status: 'FAIL', name, detail })
  console.log(`❌ FAIL  ${name}${detail ? ' — ' + detail : ''}`)
}

function warn(name, detail = '') {
  results.push({ status: 'WARN', name, detail })
  console.log(`⚠️  WARN  ${name}${detail ? ' — ' + detail : ''}`)
}

async function shot(name) {
  try { await page.screenshot({ path: `bug-${name}.png`, fullPage: false }) } catch {}
}

/** Fill a React-controlled input via fiber internals (works under contextIsolation) */
async function fillReact(selector, value) {
  await page.waitForSelector(selector, { state: 'visible', timeout: 10000 })
  await page.evaluate(({ sel, val }) => {
    const node = document.querySelector(sel)
    if (!node) return
    const key = Object.keys(node).find(k => k.startsWith('__reactFiber'))
    if (!key) return
    let fiber = node[key]
    while (fiber) {
      const op = fiber.memoizedProps?.onChange
      if (typeof op === 'function') { op({ target: { value: val } }); return }
      fiber = fiber.return
    }
  }, { sel: selector, val: value })
  await page.waitForTimeout(150)
}

/** Navigate sidebar — clicks the first element matching text */
async function nav(label) {
  await page.locator(`nav a, nav button, aside a, aside button, [role="navigation"] a`)
    .filter({ hasText: label }).first().click()
  await page.waitForTimeout(600)
}

/** Check that the current page has no JS error modal / crash overlay */
async function noErrorOverlay(section) {
  const overlay = page.locator('text=/Something went wrong|Unhandled error|Cannot read|TypeError/')
  const visible = await overlay.isVisible().catch(() => false)
  if (visible) fail(`${section} — error overlay visible`)
  return !visible
}

// ── launch ─────────────────────────────────────────────────────────────────

async function launch() {
  // Ensure migrations folder is in the build output
  const src = join(__dirname, 'drizzle')
  const dst = join(__dirname, 'out', 'main', 'drizzle')
  if (existsSync(src) && !existsSync(dst)) {
    log('Copying drizzle migrations to build output…')
    cpSync(src, dst, { recursive: true })
  }

  log('Launching Electron…')
  app = await electron.launch({
    args: [join(__dirname, 'out', 'main', 'index.js')],
    env: { ...process.env, NODE_ENV: 'production' },
  })
  page = await app.firstWindow()
  await page.waitForLoadState('domcontentloaded')
  await page.waitForTimeout(2500)
  log('App launched')
}

// ── AUTH ───────────────────────────────────────────────────────────────────

async function testAuth() {
  console.log('\n── AUTH ──────────────────────────────────────────────────')

  // Should show login page
  const loginVisible = await page.locator('input[type="password"]').isVisible().catch(() => false)
  if (!loginVisible) { fail('Auth — login page renders'); return false }
  pass('Auth — login page renders')
  await shot('01-login')

  // Wrong password
  await fillReact('input[type="email"]', 'alice@test.com')
  await fillReact('input[type="password"]', 'wrongpassword')
  await page.locator('button[type="submit"]').first().click()
  await page.waitForTimeout(2000)
  const errMsg = await page.locator('text=/invalid|incorrect|wrong|error/i').isVisible().catch(() => false)
  if (errMsg) pass('Auth — wrong password shows error')
  else warn('Auth — wrong password error message not detected')

  // Correct credentials (seeded test user) — just update the password field
  await fillReact('input[type="password"]', 'alice123')
  await page.locator('button[type="submit"]').first().click()
  await page.waitForTimeout(3500)
  await shot('01b-after-login')

  // Check we left the login page (input[type="email"] no longer visible = we navigated away)
  const stillOnLogin = await page.locator('input[type="email"]').isVisible().catch(() => false)
  if (!stillOnLogin) { pass('Auth — login succeeds'); return true }

  fail('Auth — login did not navigate to dashboard')
  return false
}

// ── DASHBOARD ──────────────────────────────────────────────────────────────

async function testDashboard() {
  console.log('\n── DASHBOARD ─────────────────────────────────────────────')
  await shot('02-dashboard')

  // Net worth / balance card
  const netWorth = await page.locator('text=/net worth|total balance|€|balance/i').first().isVisible().catch(() => false)
  netWorth ? pass('Dashboard — balance/net worth widget visible') : fail('Dashboard — balance/net worth widget missing')

  // Chart present (recharts renders an svg)
  const chart = await page.locator('svg').first().isVisible().catch(() => false)
  chart ? pass('Dashboard — chart renders (SVG present)') : warn('Dashboard — no SVG chart found')

  await noErrorOverlay('Dashboard')
}

// ── ACCOUNTS (Banking) ─────────────────────────────────────────────────────

async function testAccounts() {
  console.log('\n── ACCOUNTS ──────────────────────────────────────────────')
  await nav('Accounts')
  await shot('03-accounts')
  await noErrorOverlay('Accounts')

  // Page heading or "add account" button
  const heading = await page.locator('text=/accounts|bank/i').first().isVisible().catch(() => false)
  heading ? pass('Accounts — page renders') : fail('Accounts — page heading missing')

  // "Add" or "Connect" button
  const addBtn = await page.locator('button').filter({ hasText: /add|connect/i }).first().isVisible().catch(() => false)
  addBtn ? pass('Accounts — add/connect button present') : fail('Accounts — add/connect button missing')

  // Open add account modal
  if (addBtn) {
    await page.locator('button').filter({ hasText: /add|connect/i }).first().click()
    await page.waitForTimeout(600)
    const modal = await page.locator('[role="dialog"]').isVisible().catch(() => false)
    modal ? pass('Accounts — connect modal opens') : fail('Accounts — connect modal did not open')
    await shot('03b-accounts-modal')

    // Close modal
    const closeBtn = page.locator('[role="dialog"] button').filter({ hasText: /cancel|close|✕/i })
    if (await closeBtn.isVisible().catch(() => false)) await closeBtn.first().click()
    else await page.keyboard.press('Escape')
    await page.waitForTimeout(400)
  }
}

// ── TRANSACTIONS ───────────────────────────────────────────────────────────

async function testTransactions() {
  console.log('\n── TRANSACTIONS ──────────────────────────────────────────')
  await nav('Transactions')
  await shot('04-transactions')
  await noErrorOverlay('Transactions')

  const hasContent = await page.locator('text=/transactions|no transactions|select an account|date/i').first().isVisible().catch(() => false)
  hasContent ? pass('Transactions — page renders') : fail('Transactions — page empty or broken')

  // Account selector should be present even with no data
  const accountSelector = await page.locator('[role="combobox"], select').first().isVisible().catch(() => false)
  accountSelector ? pass('Transactions — account selector present') : warn('Transactions — no account selector found')

  // No search input is expected when no accounts are connected
  const noAccounts = await page.locator('text=/no accounts connected|select an account/i').isVisible().catch(() => false)
  if (noAccounts) pass('Transactions — correctly shows empty state (no accounts connected)')
}

// ── PORTFOLIO ──────────────────────────────────────────────────────────────

async function testPortfolio() {
  console.log('\n── PORTFOLIO ─────────────────────────────────────────────')
  await nav('Portfolio')
  await shot('05-portfolio')
  await noErrorOverlay('Portfolio')

  const heading = await page.locator('text=/portfolio|holdings|brokerage/i').first().isVisible().catch(() => false)
  heading ? pass('Portfolio — page renders') : fail('Portfolio — page missing')

  // Connect wizard button
  const connectBtn = await page.locator('button').filter({ hasText: /connect|add/i }).first().isVisible().catch(() => false)
  if (connectBtn) {
    pass('Portfolio — connect button present')
    await page.locator('button').filter({ hasText: /connect|add/i }).first().click()
    await page.waitForTimeout(600)
    const modal = await page.locator('[role="dialog"]').isVisible().catch(() => false)
    modal ? pass('Portfolio — connect wizard opens') : fail('Portfolio — connect wizard did not open')
    await shot('05b-portfolio-wizard')

    // Step 1: select Brokerage Account to advance wizard
    const brokerageBtn = await page.locator('text=/Brokerage Account/').first().isVisible().catch(() => false)
    brokerageBtn ? pass('Portfolio — wizard step 1 shows type selection') : fail('Portfolio — wizard step 1 missing type selection')

    if (brokerageBtn) {
      await page.locator('text=/Brokerage Account/').first().click()
      await page.waitForTimeout(600)
      await shot('05c-portfolio-step2')

      // Step 2: platform combobox should now appear
      const combo = await page.locator('[role="combobox"]').first().isVisible().catch(() => false)
      combo ? pass('Portfolio — platform selector present on step 2') : fail('Portfolio — platform selector missing on step 2')

      if (combo) {
        await page.locator('[role="combobox"]').first().click()
        await page.waitForTimeout(400)
        const alpacaOption = await page.locator('[role="option"]').filter({ hasText: 'Alpaca' }).isVisible().catch(() => false)
        alpacaOption ? pass('Portfolio — Alpaca option in dropdown') : fail('Portfolio — Alpaca option missing')

        if (alpacaOption) {
          await page.locator('[role="option"]').filter({ hasText: 'Alpaca' }).click()
          await page.waitForTimeout(400)
          const apiKeyLabel = await page.locator('text=/API Key/').isVisible().catch(() => false)
          const realBadge = await page.locator('text=/Real API/').isVisible().catch(() => false)
          apiKeyLabel ? pass('Portfolio — Alpaca shows API Key label') : fail('Portfolio — Alpaca API Key label missing')
          realBadge ? pass('Portfolio — Alpaca shows Real API badge') : warn('Portfolio — Real API badge not visible')
          await shot('05d-portfolio-alpaca')
        }
      }
    }

    // Close wizard
    await page.keyboard.press('Escape')
    await page.waitForTimeout(400)
  } else {
    warn('Portfolio — connect button not found (may have existing portfolios)')
  }
}

// ── NEWS FEED ──────────────────────────────────────────────────────────────

async function testNewsFeed() {
  console.log('\n── NEWS FEED ─────────────────────────────────────────────')
  await nav('Market News')
  await page.waitForTimeout(1500) // news may load async
  await shot('06-news')
  await noErrorOverlay('News')

  const heading = await page.locator('text=/news|articles|feed|personalize/i').first().isVisible().catch(() => false)
  heading ? pass('News — page renders') : fail('News — page missing')

  // First-time onboarding prompt or articles
  const onboarding = await page.locator('text=/personalize your news feed/i').isVisible().catch(() => false)
  const article = await page.locator('article, [class*="article"], [class*="news-item"]').first().isVisible().catch(() => false)

  if (onboarding) {
    pass('News — first-run onboarding prompt visible (Personalize your feed)')
    // Skip onboarding to see articles
    const skipBtn = await page.locator('text=/skip for now/i').first().isVisible().catch(() => false)
    if (skipBtn) {
      await page.locator('text=/skip for now/i').first().click()
      await page.waitForTimeout(2000)
      await shot('06b-news-after-skip')
      const articles = await page.locator('article, [class*="card"], h3, h4').count().catch(() => 0)
      articles > 0 ? pass('News — articles render after skip') : warn('News — no articles after skip (may need Finnhub key, mock news used)')
      // Tag/filter buttons
      const tagBtn = await page.locator('button').filter({ hasText: /all|stocks|crypto|macro|bonds/i }).first().isVisible().catch(() => false)
      tagBtn ? pass('News — topic filter buttons present') : warn('News — topic filter buttons not found')
    }
  } else if (article) {
    pass('News — articles rendered')
  } else {
    warn('News — neither onboarding nor articles visible')
  }
}

// ── ASSETS (Non-liquid) ────────────────────────────────────────────────────

async function testAssets() {
  console.log('\n── ASSETS ────────────────────────────────────────────────')
  await nav('Assets')
  await shot('07-assets')
  await noErrorOverlay('Assets')

  const heading = await page.locator('text=/assets|non-liquid|property|vehicle/i').first().isVisible().catch(() => false)
  heading ? pass('Assets — page renders') : fail('Assets — page missing')

  // Add asset button
  const addBtn = await page.locator('button').filter({ hasText: /add|new/i }).first().isVisible().catch(() => false)
  if (addBtn) {
    pass('Assets — add button present')
    await page.locator('button').filter({ hasText: /add|new/i }).first().click()
    await page.waitForTimeout(600)
    const modal = await page.locator('[role="dialog"]').isVisible().catch(() => false)
    modal ? pass('Assets — add modal opens') : fail('Assets — add modal did not open')
    await shot('07b-assets-modal')

    if (modal) {
      // Category dropdown
      const combo = await page.locator('[role="combobox"]').first().isVisible().catch(() => false)
      combo ? pass('Assets — category selector present') : fail('Assets — category selector missing')

      if (combo) {
        await page.locator('[role="combobox"]').first().click()
        await page.waitForTimeout(400)
        const vehicleOpt = await page.locator('[role="option"]').filter({ hasText: /vehicle|car/i }).first().isVisible().catch(() => false)
        vehicleOpt ? pass('Assets — Vehicle option in category dropdown') : fail('Assets — Vehicle category missing')

        if (vehicleOpt) {
          await page.locator('[role="option"]').filter({ hasText: /vehicle|car/i }).first().click()
          await page.waitForTimeout(400)
          const vinField = await page.locator('input[placeholder*="VIN" i], label:has-text("VIN")').first().isVisible().catch(() => false)
          vinField ? pass('Assets — VIN field appears for Vehicle category') : fail('Assets — VIN field not shown for Vehicle')
          await shot('07c-assets-vehicle')
        }
      }

      await page.keyboard.press('Escape')
      await page.waitForTimeout(400)
    }
  } else {
    fail('Assets — add button not found')
  }
}

// ── GOALS ──────────────────────────────────────────────────────────────────

async function testGoals() {
  console.log('\n── GOALS ─────────────────────────────────────────────────')
  await nav('Goals')
  await shot('08-goals')
  await noErrorOverlay('Goals')

  const heading = await page.locator('text=/goals|savings|target/i').first().isVisible().catch(() => false)
  heading ? pass('Goals — page renders') : fail('Goals — page missing')

  const addBtn = await page.locator('button').filter({ hasText: /add|create|new/i }).first().isVisible().catch(() => false)
  if (addBtn) {
    pass('Goals — create button present')
    await page.locator('button').filter({ hasText: /add|create|new/i }).first().click()
    await page.waitForTimeout(600)
    const modal = await page.locator('[role="dialog"]').isVisible().catch(() => false)
    modal ? pass('Goals — create modal opens') : fail('Goals — create modal did not open')
    await shot('08b-goals-modal')
    if (modal) {
      await page.keyboard.press('Escape')
      await page.waitForTimeout(400)
    }
  } else {
    warn('Goals — create button not found')
  }
}

// ── GROUPS ─────────────────────────────────────────────────────────────────

async function testGroups() {
  console.log('\n── GROUPS ────────────────────────────────────────────────')
  await nav('Expense Groups')
  await shot('09-groups')
  await noErrorOverlay('Groups')

  const heading = await page.locator('text=/groups|split|expenses/i').first().isVisible().catch(() => false)
  heading ? pass('Groups — page renders') : fail('Groups — page missing')

  const createBtn = await page.locator('button').filter({ hasText: /create|new|add/i }).first().isVisible().catch(() => false)
  if (createBtn) {
    pass('Groups — create button present')
    await page.locator('button').filter({ hasText: /create|new|add/i }).first().click()
    await page.waitForTimeout(600)
    const modal = await page.locator('[role="dialog"]').isVisible().catch(() => false)
    modal ? pass('Groups — create modal opens') : fail('Groups — create modal did not open')
    await shot('09b-groups-modal')
    if (modal) {
      await page.keyboard.press('Escape')
      await page.waitForTimeout(400)
    }
  } else {
    warn('Groups — create button not found')
  }
}

// ── AI AGENT ───────────────────────────────────────────────────────────────

async function testAgent() {
  console.log('\n── AI AGENT ──────────────────────────────────────────────')
  await nav('AI Agent')
  await shot('10-agent')
  await noErrorOverlay('Agent')

  const heading = await page.locator('text=/AI Financial Agent|AI Agent/i').first().isVisible().catch(() => false)
  heading ? pass('Agent — page renders') : fail('Agent — page missing')

  // Agent is a 4-step wizard (Action → Category → Describe → Result)
  const step1 = await page.locator('text=/What would you like to do/i').first().isVisible().catch(() => false)
  step1 ? pass('Agent — step 1 wizard visible') : fail('Agent — step 1 wizard missing')

  // Should show ADD and DELETE cards
  const addCard = await page.locator('text=/ADD/').first().isVisible().catch(() => false)
  const delCard = await page.locator('text=/DELETE/').first().isVisible().catch(() => false)
  addCard ? pass('Agent — ADD action card present') : fail('Agent — ADD action card missing')
  delCard ? pass('Agent — DELETE action card present') : warn('Agent — DELETE action card not found')

  // Click ADD to advance to step 2
  if (addCard) {
    await page.locator('text=/ADD/').first().click()
    await page.waitForTimeout(600)
    await shot('10b-agent-step2')
    const step2 = await page.locator('text=/Category|step 2/i').first().isVisible().catch(() => false)
    step2 ? pass('Agent — wizard advances to step 2') : warn('Agent — step 2 advance unclear')
  }
}

// ── EXPORT ─────────────────────────────────────────────────────────────────

async function testExport() {
  console.log('\n── EXPORT ────────────────────────────────────────────────')
  await nav('Export Report')
  await shot('11-export')
  await noErrorOverlay('Export')

  const heading = await page.locator('text=/export|report|download/i').first().isVisible().catch(() => false)
  heading ? pass('Export — page renders') : fail('Export — page missing')

  // Format selection (PDF / CSV)
  const pdfOpt = await page.locator('text=/PDF/').first().isVisible().catch(() => false)
  const csvOpt = await page.locator('text=/CSV/').first().isVisible().catch(() => false)
  ;(pdfOpt && csvOpt) ? pass('Export — PDF and CSV format options present') : fail('Export — format options missing')

  // Delivery options
  const saveFile = await page.locator('text=/Save to file/i').isVisible().catch(() => false)
  saveFile ? pass('Export — Save to file delivery option present') : warn('Export — save to file option missing')

  // What to Include section
  const bankSection = await page.locator('text=/Bank Accounts/i').isVisible().catch(() => false)
  bankSection ? pass('Export — Bank Accounts section in include list') : warn('Export — content sections missing')

  // Generate button (may require scrolling)
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  await page.waitForTimeout(400)
  const genBtn = await page.locator('button').filter({ hasText: /generate|export|download/i }).first().isVisible().catch(() => false)
  genBtn ? pass('Export — generate button present') : warn('Export — generate button not found (may need scroll)')
  await shot('11b-export-bottom')
  await page.evaluate(() => window.scrollTo(0, 0))
}

// ── SUPPORT ────────────────────────────────────────────────────────────────

async function testSupport() {
  console.log('\n── SUPPORT ───────────────────────────────────────────────')
  await nav('Help Center')
  await shot('12-support')
  await noErrorOverlay('Support')

  const heading = await page.locator('text=/help center|support|ticket/i').first().isVisible().catch(() => false)
  heading ? pass('Support — page renders') : fail('Support — page missing')

  // Step 1: category picker (General Question, Bug Report, Platform Request, etc.)
  const bugCard = await page.locator('text=/Bug Report/').first().isVisible().catch(() => false)
  const genCard = await page.locator('text=/General Question/').first().isVisible().catch(() => false)
  ;(bugCard || genCard) ? pass('Support — category cards visible') : fail('Support — category cards missing')

  // Click Bug Report → AI offer screen → Contact Support directly → textarea form
  if (bugCard) {
    await page.locator('text=/Bug Report/').first().click()
    await page.waitForTimeout(600)
    await shot('12b-support-ai-offer')

    // Step 2: AI offer — click "Contact Support directly"
    const directBtn = await page.locator('text=/Contact Support directly/i').first().isVisible().catch(() => false)
    directBtn ? pass('Support — AI offer step visible (Contact Support directly button)') : fail('Support — AI offer step missing')

    if (directBtn) {
      await page.locator('text=/Contact Support directly/i').first().click()
      await page.waitForTimeout(600)
      await shot('12c-support-form')
      const textarea = await page.locator('textarea').first().isVisible().catch(() => false)
      textarea ? pass('Support — message textarea appears on form step') : fail('Support — textarea missing on form step')
      if (textarea) {
        await fillReact('textarea', 'This is an automated bug test message')
        await page.waitForTimeout(300)
        const submitBtn = await page.locator('button[type="submit"], button').filter({ hasText: /submit|send/i }).first().isVisible().catch(() => false)
        submitBtn ? pass('Support — submit button present') : warn('Support — submit button not found')
        await shot('12d-support-filled')
      }
    }
  }
}

// ── LOGOUT ─────────────────────────────────────────────────────────────────

async function testLogout() {
  console.log('\n── LOGOUT ────────────────────────────────────────────────')
  // Look for user menu / avatar / logout button
  const userMenu = await page.locator('button[aria-label*="user" i], button[aria-label*="account" i], [class*="avatar"], [class*="user-menu"]').first().isVisible().catch(() => false)
  if (userMenu) {
    await page.locator('button[aria-label*="user" i], button[aria-label*="account" i], [class*="avatar"], [class*="user-menu"]').first().click()
    await page.waitForTimeout(400)
  }
  const logoutBtn = await page.locator('button, a, [role="menuitem"]').filter({ hasText: /logout|sign out/i }).first().isVisible().catch(() => false)
  if (logoutBtn) {
    await page.locator('button, a, [role="menuitem"]').filter({ hasText: /logout|sign out/i }).first().click()
    await page.waitForTimeout(1500)
    const loginBack = await page.locator('input[type="password"]').isVisible().catch(() => false)
    loginBack ? pass('Logout — returns to login page') : fail('Logout — did not return to login')
    await shot('13-after-logout')
  } else {
    warn('Logout — logout button not found')
  }
}

// ── MAIN ───────────────────────────────────────────────────────────────────

async function run() {
  console.log('═══════════════════════════════════════════════════════════')
  console.log('  OmniFin Full Bug Test')
  console.log('═══════════════════════════════════════════════════════════')

  try {
    await launch()

    const loggedIn = await testAuth()
    if (!loggedIn) {
      fail('Cannot continue — login failed')
    } else {
      await testDashboard()
      await testAccounts()
      await testTransactions()
      await testPortfolio()
      await testNewsFeed()
      await testAssets()
      await testGoals()
      await testGroups()
      await testAgent()
      await testExport()
      await testSupport()
      await testLogout()
    }
  } catch (err) {
    console.error('\n💥 Test runner crashed:', err.message)
    try { await shot('CRASH') } catch {}
  } finally {
    if (app) await app.close().catch(() => {})
  }

  // ── Summary ──────────────────────────────────────────────────────────────
  const passes = results.filter(r => r.status === 'PASS').length
  const fails  = results.filter(r => r.status === 'FAIL').length
  const warns  = results.filter(r => r.status === 'WARN').length

  console.log('\n═══════════════════════════════════════════════════════════')
  console.log(`  RESULTS: ${passes} PASS  ${fails} FAIL  ${warns} WARN  (${results.length} total)`)
  console.log('═══════════════════════════════════════════════════════════')

  if (fails > 0) {
    console.log('\nFailed tests:')
    results.filter(r => r.status === 'FAIL').forEach(r => console.log(`  ❌ ${r.name}${r.detail ? ' — ' + r.detail : ''}`))
  }
  if (warns > 0) {
    console.log('\nWarnings:')
    results.filter(r => r.status === 'WARN').forEach(r => console.log(`  ⚠️  ${r.name}${r.detail ? ' — ' + r.detail : ''}`))
  }
}

run()

import { ipcMain, Notification } from 'electron'

const faviconCache = new Map<string, string>()

async function fetchFavicon(domain: string): Promise<string> {
  const cached = faviconCache.get(domain)
  if (cached !== undefined) return cached
  try {
    const res = await fetch(`https://www.google.com/s2/favicons?domain=${domain}&sz=64`)
    if (!res.ok) {
      faviconCache.set(domain, '')
      return ''
    }
    const mime = res.headers.get('content-type') ?? 'image/png'
    const base64 = Buffer.from(await res.arrayBuffer()).toString('base64')
    const dataUrl = `data:${mime};base64,${base64}`
    faviconCache.set(domain, dataUrl)
    return dataUrl
  } catch {
    faviconCache.set(domain, '')
    return ''
  }
}
import type { IpcAPI } from '../shared/ipc'
import type { BankingService } from './services/banking'
import type { PortfolioService } from './services/portfolio'
import { buildAssetInsight } from './services/assetInsightCalc'
import type { GroupService } from './services/groups'
import type { AgentServiceInterface } from './services/agent'
import type { NewsService } from './services/news'
import type { CategoryService } from './services/categories'
import type { GoalsService } from './services/goals'
import type { LiquidityService } from './services/liquidity'
import type { PriceCheckService } from './services/priceCheck'
import type { AssetService } from './services/assets'
import type { SupportService } from './services/support'
import type { ExportService } from './services/export'
import type { AuthService } from './services/auth'
import type { CashService } from './services/cash'

// Type-safe IPC handler wrapper
function handle<K extends keyof IpcAPI>(
  channel: K,
  handler: (...args: Parameters<IpcAPI[K] extends (...a: never[]) => unknown ? IpcAPI[K] : never>) => ReturnType<IpcAPI[K] extends (...a: never[]) => unknown ? IpcAPI[K] : never>
): void {
  ipcMain.handle(channel as string, (_event, ...args: unknown[]) =>
    (handler as (...a: unknown[]) => unknown)(...args)
  )
}

export interface ServiceDependencies {
  auth:       AuthService
  banking:    BankingService
  portfolio:  PortfolioService
  groups:     GroupService
  agent:      AgentServiceInterface
  news:       NewsService
  categories: CategoryService
  goals:      GoalsService
  liquidity:  LiquidityService
  priceCheck: PriceCheckService
  assets:     AssetService
  support:    SupportService
  export:     ExportService
  cash:       CashService
}

export function registerAllHandlers(deps: ServiceDependencies): void {
  // ── Auth ─────────────────────────────────────────────────────────────────
  handle('auth:login',       (email, password)       => deps.auth.login(email as string, password as string))
  handle('auth:register',    (name, email, password) => deps.auth.register(name as string, email as string, password as string))
  handle('auth:logout',      ()                      => { deps.auth.logout(); return Promise.resolve() })
  handle('auth:currentUser', ()                      => deps.auth.getCurrentUser())

  // ── Banking ──────────────────────────────────────────────────────────────
  handle('bank:list',             ()           => deps.banking.getAccounts())
  handle('bank:connect', async (data) => {
    const account      = await deps.banking.connect(data)
    const txs          = await deps.banking.getTransactions(account.id)
    const uncategorized = txs.filter((t) => t.status === 'pending' && !t.categoryId).length
    if (uncategorized > 0 && Notification.isSupported()) {
      new Notification({
        title: 'Account connected',
        body:  `${uncategorized} transaction${uncategorized !== 1 ? 's' : ''} couldn't be auto-categorized — review them in Transactions.`,
      }).show()
    }
    return account
  })
  handle('bank:delete',           (accountId)  => deps.banking.delete(accountId as string))
  handle('bank:transactions',     (accountId)  => deps.banking.getTransactions(accountId as string))
  handle('bank:allTransactions',  ()           => deps.banking.getAllTransactions())
  handle('bank:sync', async (accountId) => {
    const txs = await deps.banking.sync(accountId as string)
    // UC10 Alt Flow 1 Step 2 — notify when transactions can't be auto-categorized
    const uncategorized = txs.filter((t) => t.status === 'pending' && !t.categoryId).length
    if (uncategorized > 0 && Notification.isSupported()) {
      new Notification({
        title: 'Transactions need categorization',
        body:  `${uncategorized} transaction${uncategorized !== 1 ? 's' : ''} could not be automatically categorized.`,
      }).show()
    }
    return txs
  })
  handle('bank:totalBalance',     ()           => deps.banking.getTotalBalance())
  handle('bank:checkConnections', ()           => deps.banking.checkConnections())
  handle('bank:reauth',           (accountId, username, password) =>
    deps.banking.reauth(accountId as string, username as string, password as string))
  handle('bank:expireSession',    (accountId)  => deps.banking.expireSession(accountId as string))

  // ── Portfolios ────────────────────────────────────────────────────────────
  handle('portfolio:list',          ()               => deps.portfolio.list())
  handle('portfolio:connect',       (data)           => deps.portfolio.connect(data))
  handle('portfolio:delete',        (portfolioId)    => deps.portfolio.delete(portfolioId as string))
  handle('portfolio:assets',        (portfolioId)    => deps.portfolio.getAssets(portfolioId as string))
  handle('portfolio:connectWallet', (address, chain) => deps.portfolio.connectWallet(address as string, chain as string))
  handle('portfolio:lookup',        (platform, username, password) => deps.portfolio.lookup(platform as string, username as string, password as string))
  handle('portfolio:assetInsight', async (assetId) => {
    const asset = await deps.portfolio.getAssetById(assetId as string)
    if (!asset) throw new Error('Asset not found.')
    return buildAssetInsight(asset)
  })
  handle('portfolio:refreshPrices', (portfolioId) => deps.portfolio.refreshPrices(portfolioId as string))

  // ── Groups ────────────────────────────────────────────────────────────────
  handle('group:create',             (data)                              => deps.groups.create(data))
  handle('group:list',               ()                                  => deps.groups.list())
  handle('group:delete',             (groupId)                           => deps.groups.delete(groupId as string))
  handle('group:addMember',          (groupId, name, isDummy)            => deps.groups.addMember(groupId as string, name as string, isDummy as boolean))
  handle('group:removeMember',       (memberId)                          => deps.groups.removeMember(memberId as string))
  handle('group:getMembers',         (groupId)                           => deps.groups.getMembers(groupId as string))
  handle('group:addExpense',         (data)                              => deps.groups.addExpense(data))
  handle('group:getExpensesDetail',  (groupId)                           => deps.groups.getExpensesDetail(groupId as string))
  handle('group:balances',           (groupId)                           => deps.groups.getBalances(groupId as string))
  handle('group:linkTransaction',    (groupId, transactionId, paidById, splitAmong) =>
    deps.groups.linkTransaction(groupId as string, transactionId as string, paidById as string, splitAmong as string[])
  )
  handle('group:createInvite', (groupId, targetUserId) =>
    deps.groups.createInvite(groupId as string, targetUserId as string | undefined)
  )
  handle('group:listInvites',  (groupId)            => deps.groups.listInvites(groupId as string))
  handle('group:acceptInvite', (token, memberName)  => deps.groups.acceptInvite(token as string, memberName as string))
  handle('group:revokeInvite',              (inviteId)          => deps.groups.revokeInvite(inviteId as string))
  handle('group:listPendingInvitesForUser', ()                  => deps.groups.listPendingInvitesForUser())
  handle('group:respondToInvite',           (inviteId, accept)  => deps.groups.respondToInvite(inviteId as string, accept as boolean))

  // ── Non-Liquid Assets ─────────────────────────────────────────────────────
  handle('asset:add',        (data)          => deps.assets.add(data))
  handle('asset:list',       ()              => deps.assets.list())
  handle('asset:get',        (assetId)       => deps.assets.get(assetId as string))
  handle('asset:update',     (assetId, data) => {
    const input = data as { estimatedValue: number }
    return deps.assets.update(assetId as string, input.estimatedValue)
  })
  handle('asset:delete',     (assetId)       => deps.assets.delete(assetId as string))
  handle('asset:priceCheck', async (data)    => {
    const asset = await deps.assets.get((data as { assetId: string }).assetId)
    return deps.priceCheck.check(data, asset)
  })
  handle('asset:vinLookup',  (vin) => deps.priceCheck.vinLookup(vin as string))

  // ── AI Agent ──────────────────────────────────────────────────────────────
  handle('agent:process',  (data) => deps.agent.process(data))
  handle('agent:advise',   (data) => deps.agent.advise(data))
  handle('agent:bulkCash', (data) => deps.agent.processBulkCash(data as { userInput: string }))

  // ── News ──────────────────────────────────────────────────────────────────
  handle('news:feed',            (tags)    => deps.news.getFeed(tags as string[] | undefined))
  handle('news:autoTags',        ()        => deps.news.getAutoTags())
  handle('news:savePreferences', (tags)    => deps.news.savePreferences(tags as string[]))
  handle('news:preferences',     ()        => deps.news.getPreferences())
  handle('news:favicon',         (domain)  => fetchFavicon(domain as string))

  // ── Goals ─────────────────────────────────────────────────────────────────
  handle('goal:create',      (data)   => deps.goals.create(data))
  handle('goal:list',        ()       => deps.goals.list())
  handle('goal:delete',      (goalId) => deps.goals.delete(goalId as string))
  handle('goal:spending',    (goalId) => deps.goals.getSpending(goalId as string))
  handle('goal:savingsPlan', (goalId) => deps.goals.getSavingsPlan(goalId as string))

  // UC5 Alt Flow 2 — sweep expired expense goals, fire native notification per expired goal
  handle('goal:sweepExpired', async () => {
    const expired = await deps.goals.sweepExpiredGoals()
    if (!Notification.isSupported()) return
    for (const g of expired) {
      new Notification({
        title: `Budget period ended: ${g.name}`,
        body:  `Your ${g.period} expense budget "${g.name}" has expired and been removed.`,
      }).show()
    }
  })

  handle('goal:addSavings', (goalId, amount) => deps.goals.addSavings(goalId as string, amount as number))

  // ── Obligations (UC11) ────────────────────────────────────────────────────
  handle('obligation:create',  (data)           => deps.goals.createObligation(data))
  handle('obligation:list',    ()               => deps.goals.listObligations())
  handle('obligation:listAll', ()               => deps.goals.listAllObligations())
  handle('obligation:reserve', (planId, amount) => deps.goals.reserveAmount(planId as string, amount as number))
  handle('obligation:delete',  (planId)         => deps.goals.deleteObligation(planId as string))

  handle('obligation:update', (planId, name, amount, startDate, dueDate, recurring) =>
    deps.goals.updateObligation(
      planId as string, name as string, amount as number,
      new Date(startDate as string | Date), new Date(dueDate as string | Date),
      recurring as boolean,
    )
  )

  handle('obligation:markPaid', (planId, rescheduleToDate) =>
    deps.goals.markObligationPaid(
      planId as string,
      rescheduleToDate ? new Date(rescheduleToDate as string | Date) : undefined,
    )
  )

  // UC11 Steps 5–7 — fire native notifications for due-date alerts and completion
  handle('obligation:checkAlerts', async () => {
    const { dueSoon, fullyFunded, overdue } = await deps.goals.getObligationAlerts()
    if (!Notification.isSupported()) return
    for (const name of fullyFunded) {
      new Notification({ title: 'Obligation Fully Funded 🎉', body: `"${name}" is fully reserved — ready to pay!` }).show()
    }
    for (const { name, daysLeft } of dueSoon) {
      new Notification({ title: 'Payment Due Soon', body: `"${name}" is due in ${daysLeft} day${daysLeft !== 1 ? 's' : ''}.` }).show()
    }
    for (const name of overdue) {
      new Notification({ title: 'Missed Payment', body: `"${name}" payment is overdue. Consider rescheduling.` }).show()
    }
  })

  // ── Categories ────────────────────────────────────────────────────────────
  handle('category:list',         ()                     => deps.categories.list())
  handle('category:assign',       (data)                 => deps.categories.assign(data))
  handle('category:create',       (data)                 => deps.categories.create(data))
  handle('category:bulkReassign', (merchant, categoryId) => deps.categories.bulkReassign(merchant as string, categoryId as string))

  // UC10 Alt Flow 1 Step 2 — startup reminder for any pending uncategorized transactions
  handle('transaction:checkUncategorized', async () => {
    const count = await deps.banking.countUncategorized()
    if (count > 0 && Notification.isSupported()) {
      new Notification({
        title: 'Transactions need categorization',
        body:  `${count} transaction${count !== 1 ? 's' : ''} couldn't be automatically categorized. Open Transactions to review.`,
      }).show()
    }
  })

  // ── Support ───────────────────────────────────────────────────────────────
  handle('support:submit', (data) => deps.support.submit(data))
  handle('support:list',   ()     => deps.support.list())

  // ── Forecasting ───────────────────────────────────────────────────────────
  handle('forecast:liquidity', (period) => deps.liquidity.forecast(period as '1w' | '1m' | '1y'))
  handle('forecast:netWorth',  ()       => deps.liquidity.getNetWorth())

  // ── Export ────────────────────────────────────────────────────────────────
  handle('export:generate', (options) => deps.export.generate(options))
  handle('export:history',  ()        => deps.export.listHistory())

  // ── Cash Transactions ─────────────────────────────────────────────────────
  handle('cash:add', (input) => {
    const raw = input as { amount: number; description?: string; categoryId?: string; date: string | Date }
    return deps.cash.add({ ...raw, date: new Date(raw.date) })
  })
  handle('cash:list',   ()   => deps.cash.list())
  handle('cash:delete', (id) => deps.cash.delete(id as string))
}

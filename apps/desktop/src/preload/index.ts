import { contextBridge, ipcRenderer } from 'electron'

// contextBridge cannot clone Proxy objects — expose explicit functions instead
function ipc(channel: string) {
  return (...args: unknown[]) => ipcRenderer.invoke(channel, ...args)
}

const api = {
  // ── Auth ─────────────────────────────────────────────────────────────
  'auth:login':              ipc('auth:login'),
  'auth:register':           ipc('auth:register'),
  'auth:logout':             ipc('auth:logout'),
  'auth:currentUser':        ipc('auth:currentUser'),

  // ── Banking ──────────────────────────────────────────────────────────
  'bank:list':               ipc('bank:list'),
  'bank:connect':            ipc('bank:connect'),
  'bank:delete':             ipc('bank:delete'),
  'bank:transactions':       ipc('bank:transactions'),
  'bank:allTransactions':    ipc('bank:allTransactions'),
  'bank:sync':               ipc('bank:sync'),
  'bank:totalBalance':       ipc('bank:totalBalance'),
  'bank:checkConnections':   ipc('bank:checkConnections'),
  'bank:reauth':             ipc('bank:reauth'),
  'bank:expireSession':      ipc('bank:expireSession'),

  // ── Portfolios ────────────────────────────────────────────────────────
  'portfolio:list':          ipc('portfolio:list'),
  'portfolio:connect':       ipc('portfolio:connect'),
  'portfolio:delete':        ipc('portfolio:delete'),
  'portfolio:assets':        ipc('portfolio:assets'),
  'portfolio:connectWallet': ipc('portfolio:connectWallet'),
  'portfolio:lookup':        ipc('portfolio:lookup'),
  'portfolio:assetInsight':  ipc('portfolio:assetInsight'),
  'portfolio:refreshPrices': ipc('portfolio:refreshPrices'),

  // ── Groups ────────────────────────────────────────────────────────────
  'group:create':              ipc('group:create'),
  'group:list':                ipc('group:list'),
  'group:delete':              ipc('group:delete'),
  'group:addMember':           ipc('group:addMember'),
  'group:removeMember':        ipc('group:removeMember'),
  'group:getMembers':          ipc('group:getMembers'),
  'group:addExpense':          ipc('group:addExpense'),
  'group:getExpensesDetail':   ipc('group:getExpensesDetail'),
  'group:balances':            ipc('group:balances'),
  'group:linkTransaction':     ipc('group:linkTransaction'),
  'group:createInvite':        ipc('group:createInvite'),
  'group:listInvites':         ipc('group:listInvites'),
  'group:acceptInvite':        ipc('group:acceptInvite'),
  'group:revokeInvite':                ipc('group:revokeInvite'),
  'group:listPendingInvitesForUser':   ipc('group:listPendingInvitesForUser'),
  'group:respondToInvite':             ipc('group:respondToInvite'),

  // ── Non-Liquid Assets ─────────────────────────────────────────────────
  'asset:add':               ipc('asset:add'),
  'asset:list':              ipc('asset:list'),
  'asset:get':               ipc('asset:get'),
  'asset:update':            ipc('asset:update'),
  'asset:delete':            ipc('asset:delete'),
  'asset:priceCheck':        ipc('asset:priceCheck'),
  'asset:vinLookup':         ipc('asset:vinLookup'),

  // ── AI Agent ──────────────────────────────────────────────────────────
  'agent:process':           ipc('agent:process'),
  'agent:advise':            ipc('agent:advise'),
  'agent:bulkCash':          ipc('agent:bulkCash'),

  // ── News ──────────────────────────────────────────────────────────────
  'news:feed':               ipc('news:feed'),
  'news:autoTags':           ipc('news:autoTags'),
  'news:savePreferences':    ipc('news:savePreferences'),
  'news:preferences':        ipc('news:preferences'),
  'news:favicon':            ipc('news:favicon'),

  // ── Goals ─────────────────────────────────────────────────────────────
  'goal:create':             ipc('goal:create'),
  'goal:list':               ipc('goal:list'),
  'goal:delete':             ipc('goal:delete'),
  'goal:spending':           ipc('goal:spending'),
  'goal:savingsPlan':        ipc('goal:savingsPlan'),
  'goal:sweepExpired':       ipc('goal:sweepExpired'),
  'goal:addSavings':         ipc('goal:addSavings'),

  // ── Obligations (UC11) ────────────────────────────────────────────────
  'obligation:create':       ipc('obligation:create'),
  'obligation:list':         ipc('obligation:list'),
  'obligation:listAll':      ipc('obligation:listAll'),
  'obligation:reserve':      ipc('obligation:reserve'),
  'obligation:delete':       ipc('obligation:delete'),
  'obligation:update':       ipc('obligation:update'),
  'obligation:markPaid':     ipc('obligation:markPaid'),
  'obligation:checkAlerts':  ipc('obligation:checkAlerts'),

  // ── Categories ────────────────────────────────────────────────────────
  'category:list':                    ipc('category:list'),
  'category:assign':                  ipc('category:assign'),
  'category:create':                  ipc('category:create'),
  'category:bulkReassign':            ipc('category:bulkReassign'),
  'transaction:checkUncategorized':   ipc('transaction:checkUncategorized'),

  // ── Support ───────────────────────────────────────────────────────────
  'support:submit':          ipc('support:submit'),
  'support:list':            ipc('support:list'),

  // ── Forecasting ───────────────────────────────────────────────────────
  'forecast:liquidity':      ipc('forecast:liquidity'),
  'forecast:netWorth':       ipc('forecast:netWorth'),

  // ── Export ────────────────────────────────────────────────────────────
  'export:generate':         ipc('export:generate'),
  'export:history':          ipc('export:history'),

  // ── Cash Transactions ─────────────────────────────────────────────────
  'cash:add':                ipc('cash:add'),
  'cash:list':               ipc('cash:list'),
  'cash:delete':             ipc('cash:delete'),
}

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('api', api)
  } catch (err) {
    console.error('[preload]', err)
  }
} else {
  // @ts-expect-error non-isolated context (dev only)
  window.api = api
}

import type {
  User,
  LoginResult,
  ExportHistoryRecord,
  BankAccount,
  BankConnectionStatus,
  ConnectBankInput,
  Transaction,
  Portfolio,
  ConnectPortfolioInput,
  PortfolioLookupResult,
  Asset,
  AssetInsight,
  Group,
  CreateGroupInput,
  GroupExpense,
  GroupExpenseDetail,
  GroupMember,
  GroupInvite,
  GroupInviteWithGroup,
  AddExpenseInput,
  MemberBalance,
  NonLiquidAsset,
  AddAssetInput,
  UpdateAssetInput,
  PriceComparison,
  PriceCheckInput,
  AgentInput,
  AgentAdviceInput,
  AgentResponse,
  BulkCashInput,
  NewsArticle,
  NewsPreference,
  Goal,
  CreateGoalInput,
  SavingsGoal,
  CreateObligationInput,
  Category,
  AssignCategoryInput,
  CreateCategoryInput,
  SupportFormInput,
  SupportTicket,
  ForecastPoint,
  CashTransaction,
  AddCashTransactionInput,
} from './schema'

// ── Export types (UC12) ────────────────────────────────────────────────────────
export type ExportSection  = 'transactions' | 'portfolio' | 'assets' | 'goals'
export type ExportPeriod   = '1m' | '3m' | '6m' | '1y' | 'all'
export type ReportPreset   = 'full' | 'tax' | 'investment' | 'custom'

export type ExportOptions = {
  format:     'pdf' | 'csv'
  sections:   ExportSection[]
  period:     ExportPeriod
  preset:     ReportPreset
  accountIds: string[]       // empty array = all accounts
}

export type ExportResult = {
  path:        string
  cancelled?:  boolean
  checksum?:   string        // SHA-256 hex of the generated file
  warnings?:   string[]      // sections that had partial data failures
  splitPaths?: string[]      // set when file was too large and split into multiple files
}

export type { ExportHistoryRecord }

export type IpcAPI = {
  // ── Auth ───────────────────────────────────────────
  'auth:login':       (email: string, password: string) => Promise<LoginResult>
  'auth:register':    (name: string, email: string, password: string) => Promise<LoginResult>
  'auth:logout':      () => Promise<void>
  'auth:currentUser': () => Promise<User | null>

  // ── Banking (UC8, UC9) ──────────────────────────────
  'bank:list':             () => Promise<BankAccount[]>
  'bank:connect':          (data: ConnectBankInput) => Promise<BankAccount>
  'bank:delete':           (accountId: string) => Promise<void>
  'bank:transactions':     (accountId: string) => Promise<Transaction[]>
  'bank:allTransactions':  () => Promise<Transaction[]>
  'bank:sync':             (accountId: string) => Promise<Transaction[]>
  'bank:totalBalance':     () => Promise<number>
  'bank:checkConnections': () => Promise<BankConnectionStatus[]>
  'bank:reauth':           (accountId: string, username: string, password: string) => Promise<BankAccount>
  'bank:expireSession':    (accountId: string) => Promise<void>

  // ── Portfolios (UC2) ───────────────────────────────
  'portfolio:list':          () => Promise<Portfolio[]>
  'portfolio:connect':       (data: ConnectPortfolioInput) => Promise<Portfolio>
  'portfolio:delete':        (portfolioId: string) => Promise<void>
  'portfolio:assets':        (portfolioId: string) => Promise<Asset[]>
  'portfolio:connectWallet': (address: string, chain: string) => Promise<Portfolio>
  'portfolio:lookup':        (platform: string, username: string, password: string) => Promise<PortfolioLookupResult>
  'portfolio:assetInsight':  (assetId: string) => Promise<AssetInsight>
  'portfolio:refreshPrices': (portfolioId: string) => Promise<Asset[]>

  // ── Groups (UC1) ───────────────────────────────────
  'group:create':          (data: CreateGroupInput) => Promise<Group>
  'group:list':            () => Promise<Group[]>
  'group:delete':          (groupId: string) => Promise<void>
  'group:addMember':       (groupId: string, name: string, isDummy: boolean) => Promise<GroupMember>
  'group:removeMember':    (memberId: string) => Promise<void>
  'group:getMembers':      (groupId: string) => Promise<GroupMember[]>
  'group:addExpense':      (data: AddExpenseInput) => Promise<GroupExpense>
  'group:getExpensesDetail': (groupId: string) => Promise<GroupExpenseDetail[]>
  'group:balances':        (groupId: string) => Promise<MemberBalance[]>
  'group:linkTransaction': (groupId: string, transactionId: string, paidById: string, splitAmong: string[]) => Promise<GroupExpense>
  'group:createInvite':              (groupId: string, targetUserId?: string) => Promise<GroupInvite>
  'group:listInvites':               (groupId: string) => Promise<GroupInvite[]>
  'group:acceptInvite':              (token: string, memberName: string) => Promise<{ member: GroupMember; groupId: string }>
  'group:revokeInvite':              (inviteId: string) => Promise<void>
  'group:listPendingInvitesForUser': () => Promise<GroupInviteWithGroup[]>
  'group:respondToInvite':           (inviteId: string, accept: boolean) => Promise<{ member: GroupMember; groupId: string } | null>

  // ── Non-Liquid Assets (UC4) ────────────────────────
  'asset:add':        (data: AddAssetInput) => Promise<NonLiquidAsset>
  'asset:list':       () => Promise<NonLiquidAsset[]>
  'asset:get':        (assetId: string) => Promise<NonLiquidAsset | null>
  'asset:update':     (assetId: string, data: UpdateAssetInput) => Promise<NonLiquidAsset>
  'asset:delete':     (assetId: string) => Promise<void>
  'asset:priceCheck': (data: PriceCheckInput) => Promise<PriceComparison>
  'asset:vinLookup':  (vin: string) => Promise<{ make: string; model: string; year: number } | null>

  // ── AI Agent (UC7) ─────────────────────────────────
  'agent:process':  (data: AgentInput) => Promise<AgentResponse>
  'agent:advise':   (data: AgentAdviceInput) => Promise<AgentResponse>
  'agent:bulkCash': (data: BulkCashInput) => Promise<AgentResponse>

  // ── News Feed (UC3) ────────────────────────────────
  'news:feed':            (tags?: string[]) => Promise<NewsArticle[]>
  'news:autoTags':        () => Promise<string[]>
  'news:savePreferences': (tags: string[]) => Promise<void>
  'news:preferences':     () => Promise<NewsPreference>
  'news:favicon':         (domain: string) => Promise<string>

  // ── Goals (UC5) ────────────────────────────────────
  'goal:create':       (data: CreateGoalInput) => Promise<Goal>
  'goal:list':         () => Promise<Goal[]>
  'goal:delete':       (goalId: string) => Promise<void>
  'goal:spending':     (goalId: string) => Promise<number>
  'goal:savingsPlan':  (goalId: string) => Promise<SavingsGoal | null>
  'goal:sweepExpired': () => Promise<void>
  'goal:addSavings':   (goalId: string, amount: number) => Promise<void>

  // ── Obligations (UC11) ─────────────────────────────
  'obligation:create':      (data: CreateObligationInput) => Promise<SavingsGoal>
  'obligation:list':        () => Promise<SavingsGoal[]>
  'obligation:listAll':     () => Promise<SavingsGoal[]>
  'obligation:reserve':     (planId: string, amount: number) => Promise<void>
  'obligation:delete':      (planId: string) => Promise<void>
  'obligation:update':      (planId: string, name: string, amount: number, startDate: Date, dueDate: Date, recurring: boolean) => Promise<SavingsGoal>
  'obligation:markPaid':    (planId: string, rescheduleToDate?: Date) => Promise<void>
  'obligation:checkAlerts': () => Promise<void>

  // ── Categories (UC10) ──────────────────────────────
  'category:list':              () => Promise<Category[]>
  'category:assign':            (data: AssignCategoryInput) => Promise<void>
  'category:create':            (data: CreateCategoryInput) => Promise<Category>
  'category:bulkReassign':      (merchant: string, categoryId: string) => Promise<number>
  'transaction:checkUncategorized': () => Promise<void>

  // ── Support (UC6) ──────────────────────────────────
  'support:submit': (data: SupportFormInput) => Promise<void>
  'support:list':   () => Promise<SupportTicket[]>

  // ── Forecasting (UC8) ──────────────────────────────
  'forecast:liquidity': (period: '1w' | '1m' | '1y') => Promise<ForecastPoint[]>
  'forecast:netWorth':  () => Promise<number>

  // ── Export (UC12) ──────────────────────────────────
  'export:generate': (options: ExportOptions) => Promise<ExportResult>
  'export:history':  () => Promise<ExportHistoryRecord[]>

  // ── Cash Transactions ───────────────────────────────
  'cash:add':    (input: AddCashTransactionInput) => Promise<CashTransaction>
  'cash:list':   () => Promise<CashTransaction[]>
  'cash:delete': (id: string) => Promise<void>
}

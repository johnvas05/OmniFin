import type {
  BankAccount,
  ConnectBankInput,
  Transaction,
  Portfolio,
  ConnectPortfolioInput,
  Asset,
  Group,
  GroupMember,
  CreateGroupInput,
  GroupExpense,
  AddExpenseInput,
  MemberBalance,
  NonLiquidAsset,
  AddAssetInput,
  PriceComparison,
  PriceCheckInput,
  AgentInput,
  AgentResponse,
  NewsArticle,
  NewsPreference,
  Goal,
  CreateGoalInput,
  SavingsGoal,
  Obligation,
  CreateObligationInput,
  Category,
  AssignCategoryInput,
  CreateCategoryInput,
  SupportFormInput,
  ForecastPoint,
} from './schema'

export type IpcAPI = {
  // ── Banking (UC8, UC9) ──────────────────────────────
  'bank:list':         () => Promise<BankAccount[]>
  'bank:connect':      (data: ConnectBankInput) => Promise<BankAccount>
  'bank:transactions': (accountId: string) => Promise<Transaction[]>
  'bank:sync':         (accountId: string) => Promise<Transaction[]>
  'bank:totalBalance': () => Promise<number>

  // ── Portfolios (UC2) ───────────────────────────────
  'portfolio:list':          () => Promise<Portfolio[]>
  'portfolio:connect':       (data: ConnectPortfolioInput) => Promise<Portfolio>
  'portfolio:assets':        (portfolioId: string) => Promise<Asset[]>
  'portfolio:connectWallet': (address: string, chain: string) => Promise<Portfolio>

  // ── Groups (UC1) ───────────────────────────────────
  'group:create':          (data: CreateGroupInput) => Promise<Group>
  'group:list':            () => Promise<Group[]>
  'group:addMember':       (groupId: string, name: string, isDummy: boolean) => Promise<void>
  'group:addExpense':      (data: AddExpenseInput) => Promise<GroupExpense>
  'group:balances':        (groupId: string) => Promise<MemberBalance[]>
  'group:members':         (groupId: string) => Promise<GroupMember[]>
  'group:expenses':        (groupId: string) => Promise<GroupExpense[]>
  'group:delete':          (groupId: string) => Promise<void>
  'group:linkTransaction': (groupId: string, transactionId: string, memberIds: string[]) => Promise<GroupExpense>

  // ── Non-Liquid Assets (UC4) ────────────────────────
  'asset:add':        (data: AddAssetInput) => Promise<NonLiquidAsset>
  'asset:list':       () => Promise<NonLiquidAsset[]>
  'asset:priceCheck': (data: PriceCheckInput) => Promise<PriceComparison>

  // ── AI Agent (UC7) ─────────────────────────────────
  'agent:process': (data: AgentInput) => Promise<AgentResponse>

  // ── News Feed (UC3) ────────────────────────────────
  'news:feed':           (tags?: string[]) => Promise<NewsArticle[]>
  'news:autoTags':       () => Promise<string[]>
  'news:savePreferences': (tags: string[]) => Promise<void>

  // ── Goals (UC5, UC11) ──────────────────────────────
  'goal:create': (data: CreateGoalInput) => Promise<Goal>
  'goal:list':   () => Promise<Goal[]>
  'goal:delete': (goalId: string) => Promise<void>

  // ── Obligations (UC11) ─────────────────────────────
  'obligation:create':     (data: CreateObligationInput) => Promise<Obligation>
  'obligation:list':       () => Promise<Obligation[]>
  'obligation:delete':     (id: string) => Promise<void>
  'obligation:contribute': (id: string, amount: number) => Promise<Obligation>
  'obligation:reschedule': (id: string, newDueDate: string) => Promise<Obligation>

  // ── Categories (UC10) ──────────────────────────────
  'category:list':         () => Promise<Category[]>
  'category:assign':       (data: AssignCategoryInput) => Promise<void>
  'category:create':       (data: CreateCategoryInput) => Promise<Category>
  'category:bulkReassign': (merchant: string, categoryId: string) => Promise<number>

  // ── Support (UC6) ──────────────────────────────────
  'support:submit': (data: SupportFormInput) => Promise<void>

  // ── Forecasting (UC8) ──────────────────────────────
  'forecast:liquidity': (period: '1w' | '1m' | '1y') => Promise<ForecastPoint[]>
  'forecast:netWorth':  () => Promise<number>

  // ── News preferences (UC3) ─────────────────────────
  'news:preferences': () => Promise<NewsPreference>

  // ── Savings plans (UC11) ───────────────────────────
  'goal:savingsPlan': (goalId: string) => Promise<SavingsGoal | null>
}

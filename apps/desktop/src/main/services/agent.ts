import OpenAI from 'openai'
import { eq, and, like, or, inArray, desc, sql } from 'drizzle-orm'
import { createId } from '@paralleldrive/cuid2'
import { db } from '../database'
import { bankAccounts } from '../../shared/schema/bank'
import { transactions, cashTransactions, categories } from '../../shared/schema/transaction'
import { expenseGoals, savingsGoals, savingsPlans } from '../../shared/schema/goal'
import { nonLiquidAssets } from '../../shared/schema/asset'
import { investmentAssets, portfolios } from '../../shared/schema/portfolio'
import type { AgentInput, AgentAdviceInput, AgentResponse, BulkCashInput } from '../../shared/schema'
import type { AuthService } from './auth'

// ── LLM provider: OpenRouter (OpenAI-compatible) ───────────────────────────────
const OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1'
const DEFAULT_MODEL = 'nvidia/nemotron-3-super-120b-a12b:free'

const EXTRACTION_JSON_SYSTEM =
  'You are a financial entity extractor. Respond with ONLY a JSON object (no prose, no markdown fences) ' +
  'with keys: entityType, amount, currency, merchant, description, date (YYYY-MM-DD), category, name, ' +
  'goalType (expense_budget|savings), symbol, quantity, assetType (stock|etf|bond|crypto|other). ' +
  'Keep entityType exactly as given by the user. Use null for any field you cannot infer.'

const BULK_CASH_JSON_SYSTEM =
  'You are a financial transaction extractor. Respond with ONLY a JSON object (no prose, no markdown fences) ' +
  'with a single key "transactions" containing an array. Each item: ' +
  '{"type":"expense"|"income","amount":number,"description":string|null,"category":string|null,"date":"YYYY-MM-DD"|null}. ' +
  'Use today\'s date if no date is mentioned. Amount is always positive.'

// ── NER tool — single entity ──────────────────────────────────────────────────

const ENTITY_EXTRACTION_TOOL: OpenAI.Chat.Completions.ChatCompletionTool = {
  type: 'function',
  function: {
    name:        'extract_financial_entity',
    description: 'Extract a financial entity from natural language. Set missing or unclear fields to null.',
    parameters: {
      type: 'object',
      properties: {
        entityType:  {
          type:        'string',
          enum:        ['expense', 'income', 'goal', 'investment', 'asset', 'group_expense'],
          description: 'Type pre-selected by the user — keep it as-is unless clearly wrong',
        },
        amount:      { type: 'number',  description: 'Primary monetary amount (positive)' },
        currency:    { type: 'string',  description: 'ISO currency code, default EUR' },
        merchant:    { type: 'string',  description: 'Merchant, payee, or what the money was for' },
        description: { type: 'string',  description: 'Free-text description or note' },
        date:        { type: 'string',  description: 'Date YYYY-MM-DD, null if not mentioned' },
        category:    { type: 'string',  description: 'Category name or asset category' },
        name:        { type: 'string',  description: 'Name for goals, assets, or investments' },
        goalType:    {
          type:        'string',
          enum:        ['expense_budget', 'savings'],
          description: 'expense_budget = spending limit; savings = accumulate money toward a target',
        },
        symbol:      { type: 'string',  description: 'Ticker symbol for investments (e.g. AAPL, BTC)' },
        quantity:    { type: 'number',  description: 'Number of units (investments)' },
        assetType:   {
          type:        'string',
          enum:        ['stock', 'etf', 'bond', 'crypto', 'other'],
          description: 'Asset class for investments',
        },
      },
      required: ['entityType'],
    },
  },
}

// ── NER tool — bulk cash ──────────────────────────────────────────────────────

const BULK_CASH_TOOL: OpenAI.Chat.Completions.ChatCompletionTool = {
  type: 'function',
  function: {
    name:        'extract_cash_transactions',
    description: 'Extract one or more cash transactions from natural language. Each is an expense or income.',
    parameters: {
      type: 'object',
      properties: {
        transactions: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              type:        { type: 'string', enum: ['expense', 'income'] },
              amount:      { type: 'number', description: 'Positive amount' },
              description: { type: 'string', description: 'What it was for or who paid/received' },
              category:    { type: 'string', description: 'Category name if mentioned, otherwise null' },
              date:        { type: 'string', description: 'YYYY-MM-DD — use today if not specified' },
            },
            required: ['type', 'amount'],
          },
          description: 'All cash transactions mentioned by the user',
        },
      },
      required: ['transactions'],
    },
  },
}

// ── Extracted entity shapes ───────────────────────────────────────────────────

interface ExtractedEntity {
  entityType:   string
  amount?:      number | null
  currency?:    string | null
  merchant?:    string | null
  description?: string | null
  date?:        string | null
  category?:    string | null
  name?:        string | null
  goalType?:    'expense_budget' | 'savings' | null
  symbol?:      string | null
  quantity?:    number | null
  assetType?:   string | null
}

interface ExtractedCashTx {
  type:        'expense' | 'income'
  amount:      number
  description?: string | null
  category?:   string | null
  date?:       string | null
}

// ── Reasoning-model helpers ───────────────────────────────────────────────────

function stripReasoning(text: string): string {
  return text.replace(/<think>[\s\S]*?<\/think>/gi, '').trim()
}

function firstJsonObject(text: string): string | null {
  const start = text.indexOf('{')
  if (start === -1) return null
  let depth = 0
  for (let i = start; i < text.length; i++) {
    if (text[i] === '{') depth++
    else if (text[i] === '}') {
      depth--
      if (depth === 0) return text.slice(start, i + 1)
    }
  }
  return null
}

function parseExtraction(completion: OpenAI.Chat.Completions.ChatCompletion): ExtractedEntity | null {
  const message = completion.choices[0]?.message
  const call    = message?.tool_calls?.find((c) => c.type === 'function')
  if (call && call.type === 'function') {
    try { return JSON.parse(call.function.arguments) as ExtractedEntity } catch { /* fall through */ }
  }
  const content = typeof message?.content === 'string' ? stripReasoning(message.content) : ''
  const json    = content ? firstJsonObject(content) : null
  if (json) {
    try { return JSON.parse(json) as ExtractedEntity } catch { /* ignore */ }
  }
  return null
}

function parseBulkExtraction(completion: OpenAI.Chat.Completions.ChatCompletion): ExtractedCashTx[] | null {
  const message = completion.choices[0]?.message
  const call    = message?.tool_calls?.find((c) => c.type === 'function')
  if (call && call.type === 'function') {
    try {
      const parsed = JSON.parse(call.function.arguments) as { transactions?: ExtractedCashTx[] }
      if (Array.isArray(parsed.transactions)) return parsed.transactions
    } catch { /* fall through */ }
  }
  const content = typeof message?.content === 'string' ? stripReasoning(message.content) : ''
  const json    = content ? firstJsonObject(content) : null
  if (json) {
    try {
      const parsed = JSON.parse(json) as { transactions?: ExtractedCashTx[] }
      if (Array.isArray(parsed.transactions)) return parsed.transactions
    } catch { /* ignore */ }
  }
  return null
}

// ── Per-entity display field allowlists ──────────────────────────────────────

const ENTITY_DISPLAY_KEYS: Record<string, string[]> = {
  expense:    ['entityType', 'amount', 'currency', 'merchant', 'description', 'date', 'category'],
  income:     ['entityType', 'amount', 'currency', 'merchant', 'description', 'date', 'category'],
  goal:       ['entityType', 'name', 'goalType', 'amount', 'currency', 'date'],
  investment: ['entityType', 'name', 'symbol', 'quantity', 'amount', 'currency', 'assetType'],
  asset:      ['entityType', 'name', 'category', 'amount', 'currency', 'date'],
}

// ── Field validation ──────────────────────────────────────────────────────────

function getMissingFields(entity: ExtractedEntity, action: string): string[] {
  if (action === 'DELETE') {
    if (!entity.name && !entity.merchant && !entity.description) return ['name or description of what to delete']
    return []
  }
  const m: string[] = []
  switch (entity.entityType) {
    case 'expense':
    case 'income':
      if (!entity.amount) m.push('amount')
      break
    case 'goal':
      if (!entity.name)   m.push('goal name')
      if (!entity.amount) m.push('target / limit amount')
      break
    case 'investment':
      if (!entity.name && !entity.symbol) m.push('investment name or ticker')
      if (!entity.amount && !entity.quantity) m.push('price or quantity')
      break
    case 'asset':
      if (!entity.name)   m.push('asset name')
      if (!entity.amount) m.push('estimated value')
      break
  }
  return m
}

// ── Category lookup helper ────────────────────────────────────────────────────

async function findCategoryId(name: string | null | undefined): Promise<string | null> {
  if (!name) return null
  const [cat] = await db.select({ id: categories.id })
    .from(categories)
    .where(like(categories.name, `%${name}%`))
    .limit(1)
  return cat?.id ?? null
}

// ── Service interface ─────────────────────────────────────────────────────────

export interface AgentServiceInterface {
  process(input: AgentInput): Promise<AgentResponse>
  advise(input: AgentAdviceInput): Promise<AgentResponse>
  processBulkCash(input: BulkCashInput): Promise<AgentResponse>
}

// ── Real agent (OpenRouter LLM + DB) ───────────────────────────────────────────

export class AgentService implements AgentServiceInterface {
  private readonly client: OpenAI
  private readonly model:  string

  constructor(
    apiKey: string,
    private readonly auth: AuthService,
    model: string = process.env['OPENROUTER_MODEL'] ?? DEFAULT_MODEL,
  ) {
    this.client = new OpenAI({
      baseURL: OPENROUTER_BASE_URL,
      apiKey,
      defaultHeaders: {
        'HTTP-Referer': 'https://omnifin.app',
        'X-Title':      'OmniFin',
      },
    })
    this.model = model
  }

  // ── RAG context builder ───────────────────────────────────────────────────

  private async buildUserContext(userId: string): Promise<{ text: string; balance: number }> {
    const accounts = await db.select().from(bankAccounts).where(eq(bankAccounts.userId, userId))
    const [balRow] = await db.execute<{ total: number }>(
      sql`SELECT COALESCE(SUM(mba.balance), 0) AS total
          FROM bank_accounts ba
          LEFT JOIN mock_bank_accounts mba ON mba.iban = ba.iban
          WHERE ba.user_id = ${userId}`
    )
    const balance = Number((balRow as { total: number } | undefined)?.total ?? 0)

    const accountIds = accounts.map((a) => a.id)
    const recentTxs  = accountIds.length > 0
      ? await db.select({ merchant: transactions.merchant, amount: transactions.amount, date: transactions.date })
          .from(transactions)
          .where(inArray(transactions.accountId, accountIds))
          .orderBy(desc(transactions.date))
          .limit(10)
      : []

    const recentCash = await db.select({ description: cashTransactions.description, amount: cashTransactions.amount, date: cashTransactions.date })
      .from(cashTransactions)
      .where(eq(cashTransactions.userId, userId))
      .orderBy(desc(cashTransactions.date))
      .limit(5)

    const [expGoals, savGoals, obligations, nlAssets, invAssets] = await Promise.all([
      db.select({ name: expenseGoals.name, limitAmount: expenseGoals.limitAmount, period: expenseGoals.period })
        .from(expenseGoals).where(eq(expenseGoals.userId, userId)),
      db.select({ name: savingsGoals.name, targetAmount: savingsGoals.targetAmount, currentAmount: savingsGoals.currentAmount })
        .from(savingsGoals).where(eq(savingsGoals.userId, userId)),
      db.select({ name: savingsPlans.name, amount: savingsPlans.amount, reservedAmount: savingsPlans.reservedAmount, dueDate: savingsPlans.dueDate })
        .from(savingsPlans).where(eq(savingsPlans.userId, userId)),
      db.select({ name: nonLiquidAssets.name, category: nonLiquidAssets.category, estimatedValue: nonLiquidAssets.estimatedValue })
        .from(nonLiquidAssets).where(eq(nonLiquidAssets.userId, userId)),
      db.select({ symbol: investmentAssets.symbol, name: investmentAssets.name, quantity: investmentAssets.quantity, currentPrice: investmentAssets.currentPrice, assetType: investmentAssets.assetType })
        .from(investmentAssets).innerJoin(portfolios, eq(investmentAssets.portfolioId, portfolios.id)).where(eq(portfolios.userId, userId)),
    ])

    const txLine   = recentTxs.length > 0
      ? recentTxs.map((t) => `${t.merchant} €${Math.abs(t.amount).toFixed(2)} (${t.amount < 0 ? 'out' : 'in'})`).join('; ')
      : 'none'
    const cashLine = recentCash.length > 0
      ? recentCash.map((t) => `${t.description ?? 'cash'} €${Math.abs(t.amount).toFixed(2)} (${t.amount < 0 ? 'out' : 'in'})`).join('; ')
      : 'none'
    const expLine  = expGoals.length > 0
      ? expGoals.map((g) => `${g.name}: limit €${g.limitAmount}/${g.period}`).join(', ')
      : 'none'
    const savLine  = savGoals.length > 0
      ? savGoals.map((g) => `${g.name}: €${g.currentAmount}/€${g.targetAmount}`).join(', ')
      : 'none'
    const obLine   = obligations.length > 0
      ? obligations.map((o) => `${o.name}: €${o.reservedAmount}/€${o.amount}`).join(', ')
      : 'none'
    const invLine  = invAssets.length > 0
      ? invAssets.map((a) => `${a.name} (${a.symbol}, ${a.assetType}): ${a.quantity} @ €${a.currentPrice} = €${(a.quantity * a.currentPrice).toFixed(2)}`).join('; ')
      : 'none'
    const nlLine   = nlAssets.length > 0
      ? nlAssets.map((a) => `${a.name} (${a.category}): €${a.estimatedValue.toFixed(2)}`).join('; ')
      : 'none'

    const text = [
      `Bank balance: €${balance.toFixed(2)} (${accounts.length} account${accounts.length !== 1 ? 's' : ''})`,
      `Recent bank transactions: ${txLine}`,
      `Recent cash transactions: ${cashLine}`,
      `Expense budgets: ${expLine}`,
      `Savings goals: ${savLine}`,
      `Obligations: ${obLine}`,
      `Investments: ${invLine}`,
      `Other assets: ${nlLine}`,
    ].join('\n')

    return { text, balance }
  }

  // ── Entity persistence — ADD and DELETE ───────────────────────────────────

  private async persistEntity(entity: ExtractedEntity, action: 'ADD' | 'DELETE', userId: string): Promise<string> {
    const search = entity.name ?? entity.merchant ?? entity.description ?? ''

    // ── ADD ────────────────────────────────────────────────────────────────
    if (action === 'ADD') {
      switch (entity.entityType) {

        // expense and income → cash_transactions (no bank account needed)
        case 'expense':
        case 'income': {
          const id     = createId()
          const amount = entity.entityType === 'expense'
            ? -Math.abs(entity.amount!)
            :  Math.abs(entity.amount!)
          const categoryId = await findCategoryId(entity.category)
          await db.insert(cashTransactions).values({
            id,
            userId,
            amount,
            description: entity.merchant ?? entity.description ?? null,
            categoryId,
            date:      entity.date ? new Date(entity.date) : new Date(),
            createdAt: new Date(),
          })
          return id
        }

        case 'goal': {
          const id = createId()
          if (entity.goalType === 'expense_budget') {
            await db.insert(expenseGoals).values({
              id, userId,
              name:                  entity.name!,
              limitAmount:           entity.amount!,
              period:                'monthly',
              categoryId:            null,
              notificationThreshold: 80,
            })
          } else {
            await db.insert(savingsGoals).values({
              id, userId,
              name:          entity.name!,
              targetAmount:  entity.amount!,
              currentAmount: 0,
              dueDate:       entity.date ? new Date(entity.date) : null,
            })
          }
          return id
        }

        case 'investment': {
          let [portfolio] = await db.select({ id: portfolios.id })
            .from(portfolios).where(eq(portfolios.userId, userId)).limit(1)
          if (!portfolio) {
            const pid = createId()
            await db.insert(portfolios).values({
              id: pid, userId,
              name: 'My Portfolio', platform: 'Manual',
              type: 'brokerage', totalValue: 0, currency: 'EUR',
            })
            portfolio = { id: pid }
          }
          const id    = createId()
          const qty   = entity.quantity ?? 1
          const price = entity.amount   ?? 0
          await db.insert(investmentAssets).values({
            id,
            portfolioId:  portfolio.id,
            symbol:       entity.symbol ?? (entity.name ?? 'UNK').slice(0, 5).toUpperCase(),
            name:         entity.name ?? entity.description ?? 'Investment',
            quantity:     qty,
            currentPrice: price,
            currency:     entity.currency ?? 'EUR',
            assetType:    (entity.assetType as typeof investmentAssets.$inferInsert['assetType']) ?? 'other',
          })
          await db.update(portfolios)
            .set({ totalValue: sql`${portfolios.totalValue} + ${price * qty}` })
            .where(eq(portfolios.id, portfolio.id))
          return id
        }

        case 'asset': {
          const id = createId()
          await db.insert(nonLiquidAssets).values({
            id, userId,
            name:            entity.name ?? entity.description ?? 'Asset',
            category:        entity.category ?? 'Other',
            estimatedValue:  entity.amount ?? 0,
            purchasePrice:   null,
            purchaseDate:    entity.date ? new Date(entity.date) : null,
            characteristics: null,
          })
          return id
        }

        case 'group_expense':
          throw new Error('Group expenses require a group context. Please use the Groups page to add them directly.')

        default:
          throw new Error(`ADD not supported for entity type: ${entity.entityType}`)
      }
    }

    // ── DELETE ─────────────────────────────────────────────────────────────
    if (!search) throw new Error('Please describe what you want to delete.')

    switch (entity.entityType) {

      // expense and income → search cash_transactions
      case 'expense':
      case 'income': {
        const [tx] = await db.select({ id: cashTransactions.id })
          .from(cashTransactions)
          .where(and(
            eq(cashTransactions.userId, userId),
            like(cashTransactions.description, `%${search}%`),
          ))
          .orderBy(desc(cashTransactions.date))
          .limit(1)
        if (!tx) throw new Error(`No cash transaction matching "${search}" found.`)
        await db.delete(cashTransactions).where(eq(cashTransactions.id, tx.id))
        return 'deleted'
      }

      case 'goal': {
        const [eg] = await db.select({ id: expenseGoals.id })
          .from(expenseGoals)
          .where(and(eq(expenseGoals.userId, userId), like(expenseGoals.name, `%${search}%`)))
          .limit(1)
        if (eg) { await db.delete(expenseGoals).where(eq(expenseGoals.id, eg.id)); return 'deleted' }
        const [sg] = await db.select({ id: savingsGoals.id })
          .from(savingsGoals)
          .where(and(eq(savingsGoals.userId, userId), like(savingsGoals.name, `%${search}%`)))
          .limit(1)
        if (sg) { await db.delete(savingsGoals).where(eq(savingsGoals.id, sg.id)); return 'deleted' }
        throw new Error(`No goal matching "${search}" found.`)
      }

      case 'investment': {
        const userPortfolios = await db.select({ id: portfolios.id })
          .from(portfolios).where(eq(portfolios.userId, userId))
        if (userPortfolios.length === 0) throw new Error('No portfolios connected.')
        const pids = userPortfolios.map((p) => p.id)
        const [inv] = await db
          .select({ id: investmentAssets.id, portfolioId: investmentAssets.portfolioId, currentPrice: investmentAssets.currentPrice, quantity: investmentAssets.quantity })
          .from(investmentAssets)
          .where(and(
            inArray(investmentAssets.portfolioId, pids),
            or(like(investmentAssets.name, `%${search}%`), like(investmentAssets.symbol, `%${search.toUpperCase()}%`)),
          ))
          .limit(1)
        if (!inv) throw new Error(`No investment matching "${search}" found.`)
        await db.update(portfolios)
          .set({ totalValue: sql`GREATEST(0, ${portfolios.totalValue} - ${inv.currentPrice * inv.quantity})` })
          .where(eq(portfolios.id, inv.portfolioId))
        await db.delete(investmentAssets).where(eq(investmentAssets.id, inv.id))
        return 'deleted'
      }

      case 'asset': {
        const [a] = await db.select({ id: nonLiquidAssets.id })
          .from(nonLiquidAssets)
          .where(and(eq(nonLiquidAssets.userId, userId), like(nonLiquidAssets.name, `%${search}%`)))
          .limit(1)
        if (!a) throw new Error(`No asset matching "${search}" found.`)
        await db.delete(nonLiquidAssets).where(eq(nonLiquidAssets.id, a.id))
        return 'deleted'
      }

      default:
        throw new Error(`DELETE not supported for entity type: ${entity.entityType}`)
    }
  }

  // ── NER extraction — single entity ───────────────────────────────────────

  private async extractEntity(input: AgentInput): Promise<ExtractedEntity | null> {
    const user = {
      role:    'user' as const,
      content: `Action: ${input.action}\nEntity type: ${input.entityType}\nUser says: "${input.userInput}"`,
    }
    try {
      const completion = await this.client.chat.completions.create({
        model:       this.model,
        max_tokens:  1024,
        messages:    [
          { role: 'system', content: 'You are a financial entity extractor. Call the extract_financial_entity tool with the fields you can infer from the user message. The entityType is pre-selected by the user — keep it as-is. Set unknown fields to null.' },
          user,
        ],
        tools:       [ENTITY_EXTRACTION_TOOL],
        tool_choice: { type: 'function', function: { name: 'extract_financial_entity' } },
      })
      const parsed = parseExtraction(completion)
      if (parsed) return parsed
    } catch { /* model/endpoint may not support tools — fall through */ }

    const fallback = await this.client.chat.completions.create({
      model:      this.model,
      max_tokens: 1024,
      messages:   [{ role: 'system', content: EXTRACTION_JSON_SYSTEM }, user],
    })
    return parseExtraction(fallback)
  }

  // ── NER extraction — bulk cash ────────────────────────────────────────────

  private async extractBulkCash(userInput: string): Promise<ExtractedCashTx[] | null> {
    const today = new Date().toISOString().slice(0, 10)
    const user  = {
      role:    'user' as const,
      content: `Today is ${today}. User says: "${userInput}"`,
    }
    try {
      const completion = await this.client.chat.completions.create({
        model:       this.model,
        max_tokens:  1024,
        messages:    [
          { role: 'system', content: 'You are a cash transaction extractor. Call extract_cash_transactions with every expense or income mentioned. If no date is given, use today. Amount is always positive.' },
          user,
        ],
        tools:       [BULK_CASH_TOOL],
        tool_choice: { type: 'function', function: { name: 'extract_cash_transactions' } },
      })
      const parsed = parseBulkExtraction(completion)
      if (parsed) return parsed
    } catch { /* fall through */ }

    const fallback = await this.client.chat.completions.create({
      model:      this.model,
      max_tokens: 1024,
      messages:   [{ role: 'system', content: BULK_CASH_JSON_SYSTEM }, user],
    })
    return parseBulkExtraction(fallback)
  }

  // ── Main process — single entity ──────────────────────────────────────────

  async process(input: AgentInput): Promise<AgentResponse> {
    const userId = this.auth.requireUserId()

    let entity: ExtractedEntity
    try {
      const parsed = await this.extractEntity(input)
      if (!parsed) return { type: 'error', message: 'Entity extraction failed — the model returned no usable output.' }
      entity = { ...parsed, entityType: input.entityType }
    } catch (err) {
      return { type: 'error', message: `Extraction failed: ${err instanceof Error ? err.message : String(err)}` }
    }

    const missing = getMissingFields(entity, input.action)
    if (missing.length > 0) {
      return { type: 'clarification_needed', message: `Please provide: ${missing.join(', ')}.`, missing }
    }

    let context = { text: 'No financial data available yet.', balance: 0 }
    try { context = await this.buildUserContext(userId) } catch { /* proceed without context */ }

    let balanceWarning = ''
    if (input.action === 'ADD' && input.entityType === 'expense' && entity.amount) {
      const after = context.balance - entity.amount
      if (after < 0) {
        balanceWarning = ` IMPORTANT: This €${entity.amount} expense would push the user's bank balance negative (current: €${context.balance.toFixed(2)}). Warn them.`
      }
    }

    let persistedId: string
    try {
      persistedId = await this.persistEntity(entity, input.action, userId)
    } catch (err) {
      return { type: 'error', message: err instanceof Error ? err.message : 'Failed to save to database.' }
    }

    let advice = ''
    try {
      const adviceResp = await this.client.chat.completions.create({
        model:      this.model,
        max_tokens: 512,
        messages:   [
          { role: 'system', content: `You are a personal finance assistant. Give 2-3 sentences of specific, personalised advice based on the user's actual financial data. Be direct and practical. Reply with plain prose only — no markdown, no preamble.${balanceWarning}` },
          { role: 'user',   content: `User's financial profile:\n${context.text}\n\nAction: ${input.action === 'ADD' ? 'Added' : 'Deleted'} ${input.entityType}: ${JSON.stringify(
            Object.fromEntries(Object.entries(entity).filter(([, v]) => v !== null && v !== undefined))
          )}.\n\nGive personalised advice.` },
        ],
      })
      const content = adviceResp.choices[0]?.message?.content
      advice = typeof content === 'string' ? stripReasoning(content) : ''
    } catch { /* advice is optional */ }

    const isDeleted  = persistedId === 'deleted'
    const allowKeys  = ENTITY_DISPLAY_KEYS[entity.entityType] ?? Object.keys(entity)
    const displayData = Object.fromEntries(
      Object.entries(entity).filter(([k, v]) => allowKeys.includes(k) && v !== null && v !== undefined && v !== 0),
    )
    return {
      type:    'success',
      message: advice || (isDeleted ? 'Entry removed from your records.' : 'Saved to your records.'),
      data:    {
        ...displayData,
        _persisted: !isDeleted,
        _deleted:   isDeleted,
        ...(isDeleted ? {} : { _id: persistedId }),
      },
    }
  }

  // ── Bulk cash entry ───────────────────────────────────────────────────────

  async processBulkCash(input: BulkCashInput): Promise<AgentResponse> {
    const userId = this.auth.requireUserId()

    let extracted: ExtractedCashTx[]
    try {
      const result = await this.extractBulkCash(input.userInput)
      if (!result || result.length === 0) {
        return { type: 'error', message: 'Could not find any transactions in your message. Try: "coffee 3, lunch 12, bus 2 today".' }
      }
      extracted = result.filter((t) => t.amount > 0)
    } catch (err) {
      return { type: 'error', message: `Extraction failed: ${err instanceof Error ? err.message : String(err)}` }
    }

    const today = new Date()
    const saved: ExtractedCashTx[] = []
    for (const tx of extracted) {
      try {
        const categoryId = await findCategoryId(tx.category)
        await db.insert(cashTransactions).values({
          id:          createId(),
          userId,
          amount:      tx.type === 'expense' ? -Math.abs(tx.amount) : Math.abs(tx.amount),
          description: tx.description ?? null,
          categoryId,
          date:        tx.date ? new Date(tx.date) : today,
          createdAt:   today,
        })
        saved.push(tx)
      } catch { /* skip individual failures, continue with the rest */ }
    }

    if (saved.length === 0) {
      return { type: 'error', message: 'Failed to save any transactions. Please try again.' }
    }

    const netAmount = saved.reduce((s, t) => t.type === 'expense' ? s - t.amount : s + t.amount, 0)
    const expenseCount = saved.filter((t) => t.type === 'expense').length
    const incomeCount  = saved.filter((t) => t.type === 'income').length

    const parts: string[] = []
    if (expenseCount > 0) parts.push(`${expenseCount} expense${expenseCount !== 1 ? 's' : ''}`)
    if (incomeCount  > 0) parts.push(`${incomeCount} income${incomeCount !== 1 ? 's' : ''}`)
    const summary = `Saved ${parts.join(' and ')}. Net: ${netAmount >= 0 ? '+' : ''}€${Math.abs(netAmount).toFixed(2)}.`

    return {
      type:    'success',
      message: summary,
      data:    {
        _bulk:        true,
        _persisted:   true,
        count:        saved.length,
        transactions: saved,
      },
    }
  }

  // ── Advice on a specific existing asset ───────────────────────────────────

  async advise(input: AgentAdviceInput): Promise<AgentResponse> {
    const userId = this.auth.requireUserId()

    let assetDetail: string
    let assetLabel:  string
    let data: Record<string, unknown>
    try {
      if (input.assetKind === 'non_liquid') {
        const [a] = await db.select()
          .from(nonLiquidAssets)
          .where(and(eq(nonLiquidAssets.id, input.assetId), eq(nonLiquidAssets.userId, userId)))
          .limit(1)
        if (!a) return { type: 'error', message: 'Asset not found in your records.' }
        assetLabel  = a.name
        assetDetail = `Non-liquid asset "${a.name}" — category ${a.category}, estimated value €${a.estimatedValue.toFixed(2)}` +
          `${a.purchasePrice != null ? `, purchased for €${a.purchasePrice.toFixed(2)}` : ''}` +
          `${a.purchaseDate ? ` on ${new Date(a.purchaseDate).toISOString().slice(0, 10)}` : ''}.`
        data = { name: a.name, category: a.category, estimatedValue: a.estimatedValue }
      } else {
        const [a] = await db.select({
            symbol: investmentAssets.symbol, name: investmentAssets.name,
            quantity: investmentAssets.quantity, currentPrice: investmentAssets.currentPrice,
            currency: investmentAssets.currency, assetType: investmentAssets.assetType,
          })
          .from(investmentAssets)
          .innerJoin(portfolios, eq(investmentAssets.portfolioId, portfolios.id))
          .where(and(eq(investmentAssets.id, input.assetId), eq(portfolios.userId, userId)))
          .limit(1)
        if (!a) return { type: 'error', message: 'Investment not found in your portfolios.' }
        const value = a.quantity * a.currentPrice
        assetLabel  = `${a.name} (${a.symbol})`
        assetDetail = `Investment ${a.name} (${a.symbol}) — ${a.assetType}, ${a.quantity} units at €${a.currentPrice.toFixed(2)} = €${value.toFixed(2)} total holding.`
        data = { symbol: a.symbol, name: a.name, quantity: a.quantity, currentPrice: a.currentPrice, value }
      }
    } catch (err) {
      return { type: 'error', message: `Could not load the asset: ${err instanceof Error ? err.message : String(err)}` }
    }

    let context = { text: 'No financial data available yet.', balance: 0 }
    try { context = await this.buildUserContext(userId) } catch { /* proceed without context */ }

    const ask = input.question?.trim()
      ? `The user asks: "${input.question.trim()}"`
      : 'The user wants advice on whether to hold, sell, or grow this asset.'

    try {
      const resp = await this.client.chat.completions.create({
        model:      this.model,
        max_tokens: 512,
        messages:   [
          { role: 'system', content: 'You are a personal finance assistant. Give specific, practical advice (3-5 sentences) about ONE asset, grounded in the user\'s overall financial picture. Consider diversification, liquidity, and the asset\'s share of the user\'s net worth. Reply with plain prose only — no markdown, no preamble.' },
          { role: 'user',   content: `User's financial profile:\n${context.text}\n\nAsset in focus: ${assetDetail}\n\n${ask}\n\nGive your advice.` },
        ],
      })
      const content = resp.choices[0]?.message?.content
      const advice  = typeof content === 'string' ? stripReasoning(content) : ''
      if (!advice) return { type: 'error', message: 'The model returned no advice — please try again.' }
      return { type: 'success', message: advice, data: { ...data, _advice: true, _asset: assetLabel } }
    } catch (err) {
      return { type: 'error', message: `Advice generation failed: ${err instanceof Error ? err.message : String(err)}` }
    }
  }
}

// ── Mock agent (no API key) ───────────────────────────────────────────────────

export class MockAgentService implements AgentServiceInterface {
  async process(input: AgentInput): Promise<AgentResponse> {
    return {
      type:    'success',
      message: `[Mock] ${input.action} ${input.entityType} noted. Set OPENROUTER_API_KEY to enable real AI processing.`,
      data:    { entityType: input.entityType, userInput: input.userInput, _persisted: false },
    }
  }

  async advise(input: AgentAdviceInput): Promise<AgentResponse> {
    return {
      type:    'success',
      message: `[Mock] Advice for your ${input.assetKind === 'investment' ? 'investment' : 'asset'} would appear here. Set OPENROUTER_API_KEY to enable real AI advice.`,
      data:    { _advice: true, assetId: input.assetId },
    }
  }

  async processBulkCash(input: BulkCashInput): Promise<AgentResponse> {
    return {
      type:    'success',
      message: `[Mock] Bulk cash entry noted: "${input.userInput.slice(0, 60)}…". Set OPENROUTER_API_KEY to enable real extraction.`,
      data:    { _bulk: true, _persisted: false, count: 0, transactions: [] },
    }
  }
}

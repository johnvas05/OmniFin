import OpenAI from 'openai'
import { eq, and, like, or, inArray, desc, sql } from 'drizzle-orm'
import { createId } from '@paralleldrive/cuid2'
import { db } from '../database'
import { bankAccounts } from '../../shared/schema/bank'
import { transactions } from '../../shared/schema/transaction'
import { expenseGoals, savingsGoals, savingsPlans } from '../../shared/schema/goal'
import { nonLiquidAssets } from '../../shared/schema/asset'
import { investmentAssets, portfolios } from '../../shared/schema/portfolio'
import type { AgentInput, AgentAdviceInput, AgentResponse } from '../../shared/schema'
import type { AuthService } from './auth'

// ── LLM provider: OpenRouter (OpenAI-compatible) ───────────────────────────────
// Free NVIDIA reasoning model by default — no credits required. Override the
// model with OPENROUTER_MODEL. Other free options:
//   nvidia/llama-3.3-nemotron-super-49b-v1:free   (faster)
//   nvidia/llama-3.1-nemotron-nano-8b-v1:free     (lightweight)
const OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1'
const DEFAULT_MODEL = 'nvidia/nemotron-3-super-120b-a12b:free'

// Fallback prompt for models/endpoints that don't support forced tool_choice —
// asks for the same fields as ENTITY_EXTRACTION_TOOL but as a bare JSON object.
const EXTRACTION_JSON_SYSTEM =
  'You are a financial entity extractor. Respond with ONLY a JSON object (no prose, no markdown fences) ' +
  'with keys: entityType, amount, currency, merchant, description, date (YYYY-MM-DD), category, name, ' +
  'goalType (expense_budget|savings), symbol, quantity, assetType (stock|etf|bond|crypto|other). ' +
  'Keep entityType exactly as given by the user. Use null for any field you cannot infer.'

// ── NER tool ──────────────────────────────────────────────────────────────────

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
        merchant:    { type: 'string',  description: 'Merchant or payee name (expenses/income)' },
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

// ── Extracted entity shape ────────────────────────────────────────────────────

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

// ── Reasoning-model helpers ─────────────────────────────────────────────────────

// Strip an inline <think>…</think> trace some reasoning models prepend to content.
function stripReasoning(text: string): string {
  return text.replace(/<think>[\s\S]*?<\/think>/gi, '').trim()
}

// Pull the first balanced JSON object out of free text — fallback for when a
// model ignores tool_choice and answers in prose instead of a tool call.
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

// Tool call is the happy path; JSON-in-content is the fallback for models that
// don't honour forced tool calls.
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
      if (!entity.amount)   m.push('amount')
      if (!entity.merchant) m.push('merchant or source')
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

// ── Service interface ─────────────────────────────────────────────────────────

export interface AgentServiceInterface {
  process(input: AgentInput): Promise<AgentResponse>
  advise(input: AgentAdviceInput): Promise<AgentResponse>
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
        // Required/recommended by OpenRouter for attribution.
        'HTTP-Referer': 'https://omnifin.app',
        'X-Title':      'OmniFin',
      },
    })
    this.model = model
  }

  // ── RAG context builder — reads real user data from DB ──────────────────────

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

    const txLine  = recentTxs.length > 0
      ? recentTxs.map((t) => `${t.merchant} €${Math.abs(t.amount).toFixed(2)} (${t.amount < 0 ? 'out' : 'in'})`).join('; ')
      : 'none'

    const expLine = expGoals.length > 0
      ? expGoals.map((g) => `${g.name}: limit €${g.limitAmount}/${g.period}`).join(', ')
      : 'none'

    const savLine = savGoals.length > 0
      ? savGoals.map((g) => `${g.name}: €${g.currentAmount}/€${g.targetAmount}`).join(', ')
      : 'none'

    const obLine  = obligations.length > 0
      ? obligations.map((o) => `${o.name}: €${o.reservedAmount}/€${o.amount}`).join(', ')
      : 'none'

    const invLine = invAssets.length > 0
      ? invAssets.map((a) => `${a.name} (${a.symbol}, ${a.assetType}): ${a.quantity} @ €${a.currentPrice} = €${(a.quantity * a.currentPrice).toFixed(2)}`).join('; ')
      : 'none'

    const nlLine  = nlAssets.length > 0
      ? nlAssets.map((a) => `${a.name} (${a.category}): €${a.estimatedValue.toFixed(2)}`).join('; ')
      : 'none'

    const text = [
      `Bank balance: €${balance.toFixed(2)} (${accounts.length} account${accounts.length !== 1 ? 's' : ''})`,
      `Recent transactions: ${txLine}`,
      `Expense budgets: ${expLine}`,
      `Savings goals: ${savLine}`,
      `Obligations: ${obLine}`,
      `Investments: ${invLine}`,
      `Other assets: ${nlLine}`,
    ].join('\n')

    return { text, balance }
  }

  // ── Entity persistence — ADD and DELETE paths ───────────────────────────────

  private async persistEntity(entity: ExtractedEntity, action: 'ADD' | 'DELETE', userId: string): Promise<string> {
    const search = entity.name ?? entity.merchant ?? entity.description ?? ''

    // ── ADD ──────────────────────────────────────────────────────────────────
    if (action === 'ADD') {
      switch (entity.entityType) {

        case 'expense':
        case 'income': {
          const [account] = await db.select({ id: bankAccounts.id })
            .from(bankAccounts).where(eq(bankAccounts.userId, userId)).limit(1)
          if (!account) throw new Error('No bank account connected. Please connect an account first.')
          const id = createId()
          const amount = entity.entityType === 'expense'
            ? -Math.abs(entity.amount!)
            :  Math.abs(entity.amount!)
          await db.insert(transactions).values({
            id,
            accountId:   account.id,
            amount,
            currency:    entity.currency ?? 'EUR',
            merchant:    entity.merchant ?? entity.description ?? (entity.entityType === 'income' ? 'Income' : 'Expense'),
            description: entity.description ?? null,
            categoryId:  null,
            status:      'pending',
            date:        entity.date ? new Date(entity.date) : new Date(),
            createdAt:   new Date(),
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
          const id  = createId()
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

    // ── DELETE ───────────────────────────────────────────────────────────────
    if (!search) throw new Error('Please describe what you want to delete.')

    switch (entity.entityType) {

      case 'expense':
      case 'income': {
        const [account] = await db.select({ id: bankAccounts.id })
          .from(bankAccounts).where(eq(bankAccounts.userId, userId)).limit(1)
        if (!account) throw new Error('No bank account connected.')
        const [tx] = await db.select({ id: transactions.id })
          .from(transactions)
          .where(and(eq(transactions.accountId, account.id), like(transactions.merchant, `%${search}%`)))
          .orderBy(desc(transactions.date))
          .limit(1)
        if (!tx) throw new Error(`No transaction matching "${search}" found.`)
        await db.delete(transactions).where(eq(transactions.id, tx.id))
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

  // ── NER extraction — forced tool call with a no-tools JSON fallback ─────────
  // Free reasoning models vary: some honour forced tool_choice, some reject it
  // outright (HTTP 404). Try the tool path first, then fall back to plain JSON.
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
    } catch { /* model/endpoint may not support tools or tool_choice — fall through */ }

    const fallback = await this.client.chat.completions.create({
      model:      this.model,
      max_tokens: 1024,
      messages:   [{ role: 'system', content: EXTRACTION_JSON_SYSTEM }, user],
    })
    return parseExtraction(fallback)
  }

  // ── Main process ──────────────────────────────────────────────────────────────

  async process(input: AgentInput): Promise<AgentResponse> {
    const userId = this.auth.requireUserId()

    // Step 1: NER extraction
    let entity: ExtractedEntity
    try {
      const parsed = await this.extractEntity(input)
      if (!parsed) return { type: 'error', message: 'Entity extraction failed — the model returned no usable output.' }
      entity = { ...parsed, entityType: input.entityType }
    } catch (err) {
      return { type: 'error', message: `Extraction failed: ${err instanceof Error ? err.message : String(err)}` }
    }

    // Step 2: Validate required fields
    const missing = getMissingFields(entity, input.action)
    if (missing.length > 0) {
      return { type: 'clarification_needed', message: `Please provide: ${missing.join(', ')}.`, missing }
    }

    // Step 3: Build RAG context from real DB data
    let context = { text: 'No financial data available yet.', balance: 0 }
    try { context = await this.buildUserContext(userId) } catch { /* proceed without context */ }

    // Step 3b: Alt Flow 2 — low-balance warning for expenses
    let balanceWarning = ''
    if (input.action === 'ADD' && input.entityType === 'expense' && entity.amount) {
      const after = context.balance - entity.amount
      if (after < 0) {
        balanceWarning = ` IMPORTANT: This €${entity.amount} expense would push the user's balance negative (current: €${context.balance.toFixed(2)}). Warn them strongly.`
      }
    }

    // Step 4: Persist to DB (with implicit rollback — no partial state)
    let persistedId: string
    try {
      persistedId = await this.persistEntity(entity, input.action, userId)
    } catch (err) {
      return { type: 'error', message: err instanceof Error ? err.message : 'Failed to save to database.' }
    }

    // Step 5: Generate personalized advice using real context
    let advice = ''
    try {
      const adviceResp = await this.client.chat.completions.create({
        model:      this.model,
        max_tokens: 512,
        messages:   [
          { role: 'system', content: `You are a personal finance assistant. Give 2-3 sentences of specific, personalized advice based on the user's actual financial data. Be direct and practical. Reply with plain prose only — no markdown, no preamble.${balanceWarning}` },
          { role: 'user',   content: `User's financial profile:\n${context.text}\n\nAction: ${input.action === 'ADD' ? 'Added' : 'Deleted'} ${input.entityType}: ${JSON.stringify(
            Object.fromEntries(Object.entries(entity).filter(([, v]) => v !== null && v !== undefined))
          )}.\n\nGive personalized advice.` },
        ],
      })
      const content = adviceResp.choices[0]?.message?.content
      advice = typeof content === 'string' ? stripReasoning(content) : ''
    } catch { /* advice is optional */ }

    const isDeleted = persistedId === 'deleted'
    return {
      type:    'success',
      message: advice || (isDeleted ? 'Entry removed from your records.' : 'Saved to your records.'),
      data:    {
        ...Object.fromEntries(Object.entries(entity).filter(([, v]) => v !== null && v !== undefined)),
        _persisted: !isDeleted,
        _deleted:   isDeleted,
        ...(isDeleted ? {} : { _id: persistedId }),
      },
    }
  }

  // ── Advice on a specific existing asset (UC7) ───────────────────────────────

  async advise(input: AgentAdviceInput): Promise<AgentResponse> {
    const userId = this.auth.requireUserId()

    // Look up the chosen asset, scoped to the current user.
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

    // Ground the advice in the user's full financial picture.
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
      message: `[Mock] ${input.action} ${input.entityType} noted. Set OPENROUTER_API_KEY to enable real AI processing and database writes.`,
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
}
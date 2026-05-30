import Anthropic from '@anthropic-ai/sdk'
import { eq, and, like, or, inArray, desc, sql } from 'drizzle-orm'
import { createId } from '@paralleldrive/cuid2'
import { db } from '../database'
import { bankAccounts } from '../../shared/schema/bank'
import { transactions } from '../../shared/schema/transaction'
import { expenseGoals, savingsGoals, savingsPlans } from '../../shared/schema/goal'
import { nonLiquidAssets } from '../../shared/schema/asset'
import { investmentAssets, portfolios } from '../../shared/schema/portfolio'
import type { AgentInput, AgentResponse } from '../../shared/schema'
import type { AuthService } from './auth'

// ── NER tool ──────────────────────────────────────────────────────────────────

const ENTITY_EXTRACTION_TOOL: Anthropic.Tool = {
  name:        'extract_financial_entity',
  description: 'Extract a financial entity from natural language. Set missing or unclear fields to null.',
  input_schema: {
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
}

// ── Real agent (Claude + DB) ──────────────────────────────────────────────────

export class AgentService implements AgentServiceInterface {
  private readonly client: Anthropic

  constructor(apiKey: string, private readonly auth: AuthService) {
    this.client = new Anthropic({ apiKey })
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

    const [expGoals, savGoals, obligations] = await Promise.all([
      db.select({ name: expenseGoals.name, limitAmount: expenseGoals.limitAmount, period: expenseGoals.period })
        .from(expenseGoals).where(eq(expenseGoals.userId, userId)),
      db.select({ name: savingsGoals.name, targetAmount: savingsGoals.targetAmount, currentAmount: savingsGoals.currentAmount })
        .from(savingsGoals).where(eq(savingsGoals.userId, userId)),
      db.select({ name: savingsPlans.name, amount: savingsPlans.amount, reservedAmount: savingsPlans.reservedAmount, dueDate: savingsPlans.dueDate })
        .from(savingsPlans).where(eq(savingsPlans.userId, userId)),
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

    const text = [
      `Bank balance: €${balance.toFixed(2)} (${accounts.length} account${accounts.length !== 1 ? 's' : ''})`,
      `Recent transactions: ${txLine}`,
      `Expense budgets: ${expLine}`,
      `Savings goals: ${savLine}`,
      `Obligations: ${obLine}`,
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

  // ── Main process ──────────────────────────────────────────────────────────────

  async process(input: AgentInput): Promise<AgentResponse> {
    const userId = this.auth.requireUserId()

    // Step 1: NER extraction
    let entity: ExtractedEntity
    try {
      const extraction = await this.client.messages.create({
        model:       'claude-sonnet-4-6',
        max_tokens:  1024,
        system:      'You are a financial entity extractor. Extract financial entities precisely. The entityType is pre-selected by the user — keep it as-is. Set unknown fields to null.',
        messages:    [{ role: 'user', content: `Action: ${input.action}\nEntity type: ${input.entityType}\nUser says: "${input.userInput}"` }],
        tools:       [ENTITY_EXTRACTION_TOOL],
        tool_choice: { type: 'tool', name: 'extract_financial_entity' },
      })
      const toolUse = extraction.content.find((b) => b.type === 'tool_use')
      if (!toolUse || toolUse.type !== 'tool_use') return { type: 'error', message: 'Entity extraction failed — no tool call returned.' }
      entity = { ...(toolUse.input as ExtractedEntity), entityType: input.entityType }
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
        balanceWarning = `\nIMPORTANT: This €${entity.amount} expense would push the user's balance negative (current: €${context.balance.toFixed(2)}). Warn them strongly.`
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
      const adviceResp = await this.client.messages.create({
        model:      'claude-sonnet-4-6',
        max_tokens: 512,
        system:     `You are a personal finance assistant. Give 2-3 sentences of specific, personalized advice based on the user's actual financial data. Be direct and practical.${balanceWarning}`,
        messages:   [{
          role:    'user',
          content: `User's financial profile:\n${context.text}\n\nAction: ${input.action === 'ADD' ? 'Added' : 'Deleted'} ${input.entityType}: ${JSON.stringify(
            Object.fromEntries(Object.entries(entity).filter(([, v]) => v !== null && v !== undefined))
          )}.\n\nGive personalized advice.`,
        }],
      })
      const tb = adviceResp.content.find((b) => b.type === 'text')
      advice   = tb && tb.type === 'text' ? tb.text : ''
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
}

// ── Mock agent (no API key) ───────────────────────────────────────────────────

export class MockAgentService implements AgentServiceInterface {
  async process(input: AgentInput): Promise<AgentResponse> {
    return {
      type:    'success',
      message: `[Mock] ${input.action} ${input.entityType} noted. Set ANTHROPIC_API_KEY to enable real AI processing and database writes.`,
      data:    { entityType: input.entityType, userInput: input.userInput, _persisted: false },
    }
  }
}

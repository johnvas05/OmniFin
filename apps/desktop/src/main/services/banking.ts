import { eq, sql, desc, inArray, and, isNull } from 'drizzle-orm'
import { createId } from '@paralleldrive/cuid2'
import { db } from '../database'
import { bankAccounts } from '../../shared/schema/bank'
import { merchantMappings, transactions } from '../../shared/schema/transaction'
import type { BankAccount, ConnectBankInput, Transaction } from '../../shared/schema'
import type { AuthService } from './auth'
import type { MockBankApiService } from './mockBankApi'

export interface BankingService {
  connect(input: ConnectBankInput): Promise<BankAccount>
  getAccounts(): Promise<BankAccount[]>
  delete(accountId: string): Promise<void>
  getTransactions(accountId: string): Promise<Transaction[]>
  getAllTransactions(): Promise<Transaction[]>
  getTransactionById(id: string): Promise<Transaction | null>
  sync(accountId: string): Promise<Transaction[]>
  getTotalBalance(): Promise<number>
  countUncategorized(): Promise<number>
}

type TxRow = typeof transactions.$inferSelect

function mapRow(row: TxRow): Transaction {
  return {
    id:          row.id,
    accountId:   row.accountId,
    amount:      row.amount,
    currency:    row.currency,
    merchant:    row.merchant,
    description: row.description ?? undefined,
    categoryId:  row.categoryId ?? undefined,
    status:      row.status as 'pending' | 'categorized',
    date:        row.date,
  }
}

// Apply auto-category from merchant_mappings — only to uncategorized pending rows
async function withAutoCategory(rows: TxRow[]): Promise<Transaction[]> {
  const mappings = await db.select().from(merchantMappings)
  const map = new Map(mappings.map((m) => [m.merchantKey, m.categoryId]))
  return rows.map((row) => {
    const t = mapRow(row)
    if (t.status === 'categorized' || t.categoryId) return t
    const key = t.merchant.toLowerCase().split(' ')[0] ?? ''
    const categoryId = map.get(key)
    return categoryId ? { ...t, categoryId, status: 'pending' as const } : t
  })
}

// Returns all bank account IDs that belong to the given user
async function getUserAccountIds(userId: string): Promise<string[]> {
  const rows = await db.select({ id: bankAccounts.id }).from(bankAccounts).where(eq(bankAccounts.userId, userId))
  return rows.map((r) => r.id)
}

// Deterministic small balance drift used by sync() in place of a real bank API.
// When a real open-banking client lands, replace this with the live fetch.
function pseudoRandomDelta(accountId: string): number {
  let h = 0
  const s = `${accountId}:${Date.now()}`
  for (let i = 0; i < s.length; i++) h = Math.imul(31, h) + s.charCodeAt(i) | 0
  const x = Math.sin(Math.abs(h) + 1) * 10000
  const rand = Math.floor((x - Math.floor(x)) * 200)
  return (rand - 100) * 0.5
}

export class DatabaseBankingService implements BankingService {
  constructor(
    private authService:  AuthService,
    private mockBankApi:  MockBankApiService,
  ) {}

  async getAccounts(): Promise<BankAccount[]> {
    const userId = this.authService.requireUserId()
    const rows = await db
      .select()
      .from(bankAccounts)
      .where(eq(bankAccounts.userId, userId))
      .orderBy(bankAccounts.createdAt)
    return rows.map((r) => ({
      id:       r.id,
      bankName: r.bankName,
      iban:     r.iban,
      balance:  r.balance,
      currency: r.currency,
      label:    r.label ?? undefined,
    }))
  }

  async connect(input: ConnectBankInput): Promise<BankAccount> {
    const userId = this.authService.requireUserId()

    // Authenticate against mock bank and fetch account + transactions
    const bankData = await this.mockBankApi.authenticate(input.bankName, input.username, input.password)

    const id = createId()
    try {
      await db.insert(bankAccounts).values({
        id,
        userId,
        bankName: input.bankName,
        iban:     bankData.account.iban,
        balance:  bankData.account.balance,
        currency: bankData.account.currency,
        label:    input.label ?? null,
      })
    } catch (err: unknown) {
      if ((err as { errno?: number }).errno === 1062) {
        throw new Error('An account with this IBAN is already connected.')
      }
      throw err
    }

    // Bulk-import transactions from the bank
    if (bankData.transactions.length > 0) {
      const catRows = await db.select().from(merchantMappings)
      const catMap  = new Map(catRows.map((m) => [m.merchantKey, m.categoryId]))

      await db.insert(transactions).values(
        bankData.transactions.map((tx) => {
          const key        = tx.merchant.toLowerCase().split(' ')[0] ?? ''
          const categoryId = catMap.get(key) ?? null
          return {
            id:          createId(),
            accountId:   id,
            amount:      tx.amount,
            currency:    tx.currency,
            merchant:    tx.merchant,
            description: tx.description || null,
            categoryId,
            status:      (categoryId ? 'categorized' : 'pending') as 'pending' | 'categorized',
            date:        tx.date,
            createdAt:   new Date(),
          }
        }),
      )
    }
    return {
      id,
      bankName: input.bankName,
      iban:     bankData.account.iban,
      balance:  bankData.account.balance,
      currency: bankData.account.currency,
      label:    input.label,
    }
  }

  async getTransactions(accountId: string): Promise<Transaction[]> {
    this.authService.requireUserId()
    const rows = await db
      .select()
      .from(transactions)
      .where(eq(transactions.accountId, accountId))
      .orderBy(desc(transactions.date))
    return withAutoCategory(rows)
  }

  async getAllTransactions(): Promise<Transaction[]> {
    const userId = this.authService.requireUserId()
    const accountIds = await getUserAccountIds(userId)
    if (accountIds.length === 0) return []
    const rows = await db
      .select()
      .from(transactions)
      .where(inArray(transactions.accountId, accountIds))
      .orderBy(desc(transactions.date))
    return withAutoCategory(rows)
  }

  async getTransactionById(id: string): Promise<Transaction | null> {
    this.authService.requireUserId()
    const rows = await db
      .select()
      .from(transactions)
      .where(eq(transactions.id, id))
    if (rows.length === 0) return null
    const mapped = await withAutoCategory(rows)
    return mapped[0] ?? null
  }

  async delete(accountId: string): Promise<void> {
    await db.delete(transactions).where(eq(transactions.accountId, accountId))
    await db.delete(bankAccounts).where(eq(bankAccounts.id, accountId))
  }

  async sync(accountId: string): Promise<Transaction[]> {
    await db
      .update(bankAccounts)
      .set({ balance: sql`balance + ${pseudoRandomDelta(accountId)}` })
      .where(eq(bankAccounts.id, accountId))
    return this.getTransactions(accountId)
  }

  async getTotalBalance(): Promise<number> {
    const userId = this.authService.requireUserId()
    const rows = await db
      .select({ balance: bankAccounts.balance })
      .from(bankAccounts)
      .where(eq(bankAccounts.userId, userId))
    return rows.reduce((sum, r) => sum + r.balance, 0)
  }

  async countUncategorized(): Promise<number> {
    const userId     = this.authService.requireUserId()
    const accountIds = await getUserAccountIds(userId)
    if (accountIds.length === 0) return 0
    const [row] = await db
      .select({ n: sql<number>`COUNT(*)` })
      .from(transactions)
      .where(and(
        inArray(transactions.accountId, accountIds),
        eq(transactions.status, 'pending'),
        isNull(transactions.categoryId),
      ))
    return Number(row?.n ?? 0)
  }
}

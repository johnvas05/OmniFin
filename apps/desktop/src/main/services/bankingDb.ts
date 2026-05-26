import { eq, sql, desc } from 'drizzle-orm'
import { db } from '../database'
import { bankAccounts } from '../../shared/schema/bank'
import { merchantMappings, transactions } from '../../shared/schema/transaction'
import type { BankAccount, ConnectBankInput, Transaction } from '../../shared/schema'
import type { BankingService } from './banking'

// ── Deterministic mock transaction data ───────────────────────────────────────
const MOCK_MERCHANTS: Array<{
  name: string
  amounts: number[]
  description?: string
}> = [
  { name: 'Sklavenitis',            amounts: [-45.20, -62.80, -38.10, -91.50] },
  { name: 'METRO',                  amounts: [-32.50, -48.00, -27.90] },
  { name: 'AB Vassilopoulos',       amounts: [-55.30, -43.70, -61.20] },
  { name: 'DEI',                    amounts: [-89.00, -95.40, -72.30],   description: 'Electricity' },
  { name: 'EYDAP',                  amounts: [-22.50, -19.80],           description: 'Water' },
  { name: 'Cosmote',                amounts: [-35.00, -35.00],           description: 'Mobile plan' },
  { name: 'Shell',                  amounts: [-58.60, -47.20, -63.10] },
  { name: 'BP',                     amounts: [-44.80, -52.30] },
  { name: 'Πλατεία',               amounts: [-18.40, -22.60, -15.80] },
  { name: 'Εstiatório Acropolis',  amounts: [-32.00, -45.50, -28.90] },
  { name: 'Netflix',                amounts: [-13.99, -13.99],           description: 'Streaming subscription' },
  { name: 'Spotify',                amounts: [-9.99, -9.99],             description: 'Music subscription' },
  { name: 'Kotsovolos',             amounts: [-149.00, -220.00] },
  { name: 'Employer',               amounts: [1500.00, 1500.00, 1500.00], description: 'Monthly salary' },
  { name: 'Freelance Client',       amounts: [350.00, 500.00],            description: 'Project payment' },
  { name: 'Rent',                   amounts: [-550.00, -550.00],          description: 'Monthly rent' },
  { name: 'Pharma Express',         amounts: [-28.70, -14.30],            description: 'Pharmacy' },
  { name: 'ΟΑΣΑ',                   amounts: [-30.00, -30.00],            description: 'Transit card top-up' },
]

// Simple seeded pseudo-random — deterministic per accountId so syncs are idempotent
function seededInt(seed: number, max: number): number {
  const x = Math.sin(seed + 1) * 10000
  return Math.floor((x - Math.floor(x)) * max)
}

function hashString(s: string): number {
  let h = 0
  for (let i = 0; i < s.length; i++) {
    h = Math.imul(31, h) + s.charCodeAt(i) | 0
  }
  return Math.abs(h)
}

function generateMockTransactions(accountId: string): Transaction[] {
  const seed = hashString(accountId)
  const count = 8 + seededInt(seed, 8) // 8–15 transactions per account
  const txns: Transaction[] = []
  const now = Date.now()

  for (let i = 0; i < count; i++) {
    const merchantIdx = seededInt(seed + i * 7, MOCK_MERCHANTS.length)
    const m = MOCK_MERCHANTS[merchantIdx]!
    const amountIdx = seededInt(seed + i * 3, m.amounts.length)
    const daysAgo = seededInt(seed + i * 11, 60)
    const date = new Date(now - daysAgo * 86_400_000)
    date.setHours(0, 0, 0, 0)

    txns.push({
      id:          `mock-${accountId}-${i}`,
      accountId,
      amount:      m.amounts[amountIdx]!,
      currency:    'EUR',
      merchant:    m.name,
      description: m.description,
      categoryId:  undefined,
      status:      'pending',
      date,
    })
  }

  // Sort descending by date (newest first)
  return txns.sort((a, b) => b.date.getTime() - a.date.getTime())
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

// Seed generated transactions into the DB — preserves any existing categoryId/status
async function seedTransactions(generated: Transaction[]): Promise<void> {
  for (const t of generated) {
    await db.insert(transactions).values({
      id:          t.id,
      accountId:   t.accountId,
      amount:      t.amount,
      currency:    t.currency,
      merchant:    t.merchant,
      description: t.description ?? null,
      status:      'pending',
      date:        t.date,
    }).onConflictDoNothing()
  }
}

// Apply auto-category from merchant_mappings — only to uncategorized pending rows
async function withAutoCategory(rows: TxRow[]): Promise<Transaction[]> {
  const mappings = await db.select().from(merchantMappings)
  const map = new Map(mappings.map((m) => [m.merchantKey, m.categoryId]))
  return rows.map((row) => {
    const t = mapRow(row)
    // Skip rows that already have a category or are fully categorized
    if (t.status === 'categorized' || t.categoryId) return t
    const key = t.merchant.toLowerCase().split(' ')[0] ?? ''
    const categoryId = map.get(key)
    return categoryId ? { ...t, categoryId, status: 'pending' as const } : t
  })
}

// ── DB-backed BankingService ──────────────────────────────────────────────────
export class DatabaseBankingService implements BankingService {
  async getAccounts(): Promise<BankAccount[]> {
    const rows = await db.select().from(bankAccounts).orderBy(bankAccounts.createdAt)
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
    const [row] = await db
      .insert(bankAccounts)
      .values({
        bankName: input.bankName,
        iban:     input.iban,
        balance:  input.initialBalance ?? 0,
        currency: input.currency ?? 'EUR',
        label:    input.label ?? null,
      })
      .returning()
    if (!row) throw new Error('Failed to insert bank account')
    return {
      id:       row.id,
      bankName: row.bankName,
      iban:     row.iban,
      balance:  row.balance,
      currency: row.currency,
      label:    row.label ?? undefined,
    }
  }

  async getTransactions(accountId: string): Promise<Transaction[]> {
    // Seed deterministic mock transactions — onConflictDoNothing preserves existing state
    await seedTransactions(generateMockTransactions(accountId))
    const rows = await db
      .select()
      .from(transactions)
      .where(eq(transactions.accountId, accountId))
      .orderBy(desc(transactions.date))
    return withAutoCategory(rows)
  }

  async sync(accountId: string): Promise<Transaction[]> {
    const delta = (seededInt(hashString(accountId + Date.now()), 200) - 100) * 0.5
    await db
      .update(bankAccounts)
      .set({ balance: sql`balance + ${delta}` })
      .where(eq(bankAccounts.id, accountId))
    await seedTransactions(generateMockTransactions(accountId))
    const rows = await db
      .select()
      .from(transactions)
      .where(eq(transactions.accountId, accountId))
      .orderBy(desc(transactions.date))
    return withAutoCategory(rows)
  }

  async getTotalBalance(): Promise<number> {
    const rows = await db.select({ balance: bankAccounts.balance }).from(bankAccounts)
    return rows.reduce((sum, r) => sum + r.balance, 0)
  }
}

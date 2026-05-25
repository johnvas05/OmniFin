import { eq } from 'drizzle-orm'
import { db } from '../database'
import { categories, merchantMappings, transactions } from '../../shared/schema/transaction'
import type { Category, AssignCategoryInput, CreateCategoryInput } from '../../shared/schema'
import type { CategoryService } from './categories'

const DEFAULT_CATEGORIES: Array<{ name: string; icon: string; merchantKeys: string[] }> = [
  { name: 'Groceries',  icon: '🛒', merchantKeys: ['sklavenitis', 'metro', 'ab', 'lidl', 'masoutis', 'my market'] },
  { name: 'Utilities',  icon: '💡', merchantKeys: ['dei', 'eydap', 'cosmote', 'wind', 'nova', 'vodafone'] },
  { name: 'Transport',  icon: '🚗', merchantKeys: ['shell', 'bp', 'avin', 'eko', 'οασα', 'oasa'] },
  { name: 'Income',     icon: '💰', merchantKeys: ['employer', 'salary', 'freelance', 'μισθός'] },
  { name: 'Housing',    icon: '🏠', merchantKeys: ['rent', 'ενοίκιο'] },
  { name: 'Dining',     icon: '🍽️', merchantKeys: ['πλατεία', 'estiatorio', 'εστιατόριο', 'delivery'] },
  { name: 'Health',     icon: '🏥', merchantKeys: ['pharma', 'pharmacy', 'φαρμακείο', 'ιατρος'] },
  { name: 'Subscriptions', icon: '📺', merchantKeys: ['netflix', 'spotify', 'apple', 'google'] },
  { name: 'Shopping',   icon: '🛍️', merchantKeys: ['kotsovolos', 'public', 'ikea', 'zara'] },
  { name: 'Other',      icon: '📦', merchantKeys: [] },
]

async function seedDefaults(): Promise<void> {
  const existing = await db.select({ id: categories.id }).from(categories).limit(1)
  if (existing.length > 0) return

  for (const cat of DEFAULT_CATEGORIES) {
    const [inserted] = await db
      .insert(categories)
      .values({ name: cat.name, icon: cat.icon, isCustom: false })
      .returning()
    if (!inserted) continue

    for (const key of cat.merchantKeys) {
      await db
        .insert(merchantMappings)
        .values({ merchantKey: key, categoryId: inserted.id })
        .onConflictDoNothing()
    }
  }
}

// ── DB-backed CategoryService ─────────────────────────────────────────────────
export class DatabaseCategoryService implements CategoryService {
  private seeded = false

  private async ensureSeeded(): Promise<void> {
    if (this.seeded) return
    await seedDefaults()
    this.seeded = true
  }

  async list(): Promise<Category[]> {
    await this.ensureSeeded()
    return db.select().from(categories)
  }

  async assign(input: AssignCategoryInput): Promise<void> {
    await this.ensureSeeded()

    if (input.bulkByMerchant) {
      // Find merchant name from the transaction, then update all matching rows
      const [txRow] = await db
        .select({ merchant: transactions.merchant })
        .from(transactions)
        .where(eq(transactions.id, input.transactionId))
        .limit(1)
      if (txRow) {
        const key = txRow.merchant.toLowerCase().split(' ')[0] ?? txRow.merchant.toLowerCase()
        await db
          .insert(merchantMappings)
          .values({ merchantKey: key, categoryId: input.categoryId })
          .onConflictDoUpdate({ target: merchantMappings.merchantKey, set: { categoryId: input.categoryId } })
        await db
          .update(transactions)
          .set({ categoryId: input.categoryId, status: 'categorized' })
          .where(eq(transactions.merchant, txRow.merchant))
      }
      return
    }

    await db
      .update(transactions)
      .set({ categoryId: input.categoryId, status: 'categorized' })
      .where(eq(transactions.id, input.transactionId))
  }

  async create(input: CreateCategoryInput): Promise<Category> {
    await this.ensureSeeded()
    const [row] = await db
      .insert(categories)
      .values({ name: input.name, icon: input.icon ?? null, isCustom: true })
      .returning()
    if (!row) throw new Error('Failed to create category')
    return row
  }

  async bulkReassign(merchant: string, categoryId: string): Promise<number> {
    await this.ensureSeeded()
    const key = merchant.toLowerCase().split(' ')[0] ?? merchant.toLowerCase()
    await db
      .insert(merchantMappings)
      .values({ merchantKey: key, categoryId })
      .onConflictDoUpdate({ target: merchantMappings.merchantKey, set: { categoryId } })
    const result = await db
      .update(transactions)
      .set({ categoryId, status: 'categorized' })
      .where(eq(transactions.merchant, merchant))
    return result.changes ?? 1
  }

  autoMatch(_merchant: string): string | null {
    // Sync lookup is not viable for the DB service; the banking service handles
    // async auto-match via withAutoCategory() using the merchant_mappings table.
    return null
  }

  async autoMatchAsync(merchant: string): Promise<string | null> {
    await this.ensureSeeded()
    const key = merchant.toLowerCase().split(' ')[0] ?? ''
    const [row] = await db
      .select()
      .from(merchantMappings)
      .where(eq(merchantMappings.merchantKey, key))
      .limit(1)
    return row?.categoryId ?? null
  }
}

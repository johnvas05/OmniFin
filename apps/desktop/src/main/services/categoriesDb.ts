import { eq, sql } from 'drizzle-orm'
import { createId } from '@paralleldrive/cuid2'
import { db } from '../database'
import { categories, merchantMappings, transactions } from '../../shared/schema/transaction'
import type { Category, AssignCategoryInput, CreateCategoryInput } from '../../shared/schema'
import type { CategoryService } from './categories'

// Default categories + merchant mappings previously inlined here now live in
// apps/desktop/seeds/mock-data.sql. With this array empty, `seedDefaults()`
// becomes a no-op and a fresh DB has no categories until the dev imports
// the SQL file. The function below is kept so a future refactor can plug
// product defaults back in without re-wiring the call site.
const DEFAULT_CATEGORIES: Array<{ name: string; icon: string; merchantKeys: string[] }> = []

async function seedDefaults(): Promise<void> {
  const existing = await db.select({ id: categories.id }).from(categories).limit(1)
  if (existing.length > 0) return

  for (const cat of DEFAULT_CATEGORIES) {
    const id = createId()
    await db.insert(categories).values({ id, name: cat.name, icon: cat.icon, isCustom: false })

    for (const key of cat.merchantKeys) {
      await db
        .insert(merchantMappings)
        .ignore()
        .values({ id: createId(), merchantKey: key, categoryId: id })
    }
  }
}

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
      const [txRow] = await db
        .select({ merchant: transactions.merchant })
        .from(transactions)
        .where(eq(transactions.id, input.transactionId))
        .limit(1)
      if (txRow) {
        const key = txRow.merchant.toLowerCase().split(' ')[0] ?? txRow.merchant.toLowerCase()
        await db
          .insert(merchantMappings)
          .values({ id: createId(), merchantKey: key, categoryId: input.categoryId })
          .onDuplicateKeyUpdate({ set: { categoryId: input.categoryId } })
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
    const id = createId()
    await db
      .insert(categories)
      .values({ id, name: input.name, icon: input.icon ?? null, isCustom: true })
    const [row] = await db.select().from(categories).where(eq(categories.id, id)).limit(1)
    if (!row) throw new Error('Failed to create category')
    return row
  }

  async bulkReassign(merchant: string, categoryId: string): Promise<number> {
    await this.ensureSeeded()
    const key = merchant.toLowerCase().split(' ')[0] ?? merchant.toLowerCase()
    await db
      .insert(merchantMappings)
      .values({ id: createId(), merchantKey: key, categoryId })
      .onDuplicateKeyUpdate({ set: { categoryId } })
    const [row] = await db
      .select({ n: sql<number>`COUNT(*)` })
      .from(transactions)
      .where(eq(transactions.merchant, merchant))
    await db
      .update(transactions)
      .set({ categoryId, status: 'categorized' })
      .where(eq(transactions.merchant, merchant))
    return Number(row?.n ?? 0)
  }

  autoMatch(_merchant: string): string | null {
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

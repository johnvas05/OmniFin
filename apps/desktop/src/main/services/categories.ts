import { eq, sql } from 'drizzle-orm'
import { createId } from '@paralleldrive/cuid2'
import { db } from '../database'
import { categories, merchantMappings, transactions } from '../../shared/schema/transaction'
import type { Category, AssignCategoryInput, CreateCategoryInput } from '../../shared/schema'
import { extractMerchantKey, autoMatch } from './categoryCalc'

export interface CategoryService {
  list(): Promise<Category[]>
  assign(input: AssignCategoryInput): Promise<void>
  create(input: CreateCategoryInput): Promise<Category>
  bulkReassign(merchant: string, categoryId: string): Promise<number>
  autoMatch(merchant: string): string | null
}

export class DatabaseCategoryService implements CategoryService {
  async list(): Promise<Category[]> {
    return db.select().from(categories)
  }

  async assign(input: AssignCategoryInput): Promise<void> {
    if (input.bulkByMerchant) {
      const [txRow] = await db
        .select({ merchant: transactions.merchant })
        .from(transactions)
        .where(eq(transactions.id, input.transactionId))
        .limit(1)
      if (txRow) {
        const key = extractMerchantKey(txRow.merchant)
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
    const id = createId()
    await db
      .insert(categories)
      .values({ id, name: input.name, icon: input.icon ?? null, isCustom: true })
    const [row] = await db.select().from(categories).where(eq(categories.id, id)).limit(1)
    if (!row) throw new Error('Failed to create category')
    return row
  }

  async bulkReassign(merchant: string, categoryId: string): Promise<number> {
    const key = extractMerchantKey(merchant)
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

  autoMatch(merchant: string): string | null {
    return autoMatch(merchant, new Map())
  }
}

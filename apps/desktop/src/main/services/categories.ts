import { eq, sql } from 'drizzle-orm'
import { createId } from '@paralleldrive/cuid2'
import { db } from '../database'
import { categories, merchantMappings, transactions } from '../../shared/schema/transaction'
import type { Category, AssignCategoryInput, CreateCategoryInput } from '../../shared/schema'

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
    const id = createId()
    await db
      .insert(categories)
      .values({ id, name: input.name, icon: input.icon ?? null, isCustom: true })
    const [row] = await db.select().from(categories).where(eq(categories.id, id)).limit(1)
    if (!row) throw new Error('Failed to create category')
    return row
  }

  async bulkReassign(merchant: string, categoryId: string): Promise<number> {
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

  // The async variant lives in `assign` / `bulkReassign` paths; the sync
  // interface method exists for legacy callers that don't await mappings.
  autoMatch(_merchant: string): string | null {
    return null
  }
}

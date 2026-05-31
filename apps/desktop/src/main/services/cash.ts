import { eq, desc, and } from 'drizzle-orm'
import { createId } from '@paralleldrive/cuid2'
import { db } from '../database'
import { cashTransactions } from '../../shared/schema/transaction'
import type { CashTransaction, AddCashTransactionInput } from '../../shared/schema'
import type { AuthService } from './auth'

export interface CashService {
  add(input: AddCashTransactionInput): Promise<CashTransaction>
  list(): Promise<CashTransaction[]>
  delete(id: string): Promise<void>
}

export class DatabaseCashService implements CashService {
  constructor(private authService: AuthService) {}

  async add(input: AddCashTransactionInput): Promise<CashTransaction> {
    const userId = this.authService.requireUserId()
    const id = createId()
    await db.insert(cashTransactions).values({
      id,
      userId,
      amount:      input.amount,
      description: input.description ?? null,
      categoryId:  input.categoryId ?? null,
      date:        input.date,
      createdAt:   new Date(),
    })
    return {
      id,
      userId,
      amount:      input.amount,
      description: input.description,
      categoryId:  input.categoryId,
      date:        input.date,
    }
  }

  async list(): Promise<CashTransaction[]> {
    const userId = this.authService.requireUserId()
    const rows = await db
      .select()
      .from(cashTransactions)
      .where(eq(cashTransactions.userId, userId))
      .orderBy(desc(cashTransactions.date))
    return rows.map((r) => ({
      id:          r.id,
      userId:      r.userId,
      amount:      r.amount,
      description: r.description ?? undefined,
      categoryId:  r.categoryId ?? undefined,
      date:        r.date,
    }))
  }

  async delete(id: string): Promise<void> {
    const userId = this.authService.requireUserId()
    await db
      .delete(cashTransactions)
      .where(and(eq(cashTransactions.id, id), eq(cashTransactions.userId, userId)))
  }
}

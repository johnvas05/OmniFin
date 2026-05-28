import { eq, inArray } from 'drizzle-orm'
import { createId } from '@paralleldrive/cuid2'
import { db } from '../database'
import { groups, groupMembers, groupExpenses, expenseSplits } from '../../shared/schema/group'
import type {
  Group,
  GroupMember,
  GroupExpense,
  GroupExpenseDetail,
  MemberBalance,
  CreateGroupInput,
  AddExpenseInput,
} from '../../shared/schema'
import type { BankingService } from './banking'
import type { AuthService } from './auth'

export interface GroupService {
  create(input: CreateGroupInput): Promise<Group>
  list(): Promise<Group[]>
  delete(groupId: string): Promise<void>
  addMember(groupId: string, name: string, isDummy: boolean): Promise<GroupMember>
  removeMember(memberId: string): Promise<void>
  getMembers(groupId: string): Promise<GroupMember[]>
  addExpense(input: AddExpenseInput): Promise<GroupExpense>
  getExpensesDetail(groupId: string): Promise<GroupExpenseDetail[]>
  getBalances(groupId: string): Promise<MemberBalance[]>
  linkTransaction(groupId: string, transactionId: string, paidById: string, splitAmong: string[]): Promise<GroupExpense>
}

interface MemberMeta { id: string; name: string }
interface InternalExpense {
  id:            string
  groupId:       string
  paidById:      string
  amount:        number
  currency:      string
  description:   string
  date:          Date
  transactionId?: string
  splits:        Array<{ memberId: string; amount: number }>
}

// Greedy debt-simplification: O(n log n), minimises number of transactions.
function simplifyDebts(
  expenses: InternalExpense[],
  members:  MemberMeta[],
): Array<{ from: string; to: string; amount: number }> {
  const net = new Map<string, number>()
  for (const m of members) net.set(m.id, 0)

  for (const exp of expenses) {
    net.set(exp.paidById, (net.get(exp.paidById) ?? 0) + exp.amount)
    for (const split of exp.splits) {
      net.set(split.memberId, (net.get(split.memberId) ?? 0) - split.amount)
    }
  }

  const creditors = [...net.entries()]
    .filter(([, v]) => v > 0.01)
    .map(([id, amount]) => ({ id, amount }))
    .sort((a, b) => b.amount - a.amount)

  const debtors = [...net.entries()]
    .filter(([, v]) => v < -0.01)
    .map(([id, amount]) => ({ id, amount: -amount }))
    .sort((a, b) => b.amount - a.amount)

  const settlements: Array<{ from: string; to: string; amount: number }> = []
  let i = 0
  let j = 0

  while (i < creditors.length && j < debtors.length) {
    const cred = creditors[i]!
    const debt = debtors[j]!
    const amount = Math.round(Math.min(cred.amount, debt.amount) * 100) / 100

    settlements.push({ from: debt.id, to: cred.id, amount })
    cred.amount -= amount
    debt.amount -= amount

    if (cred.amount < 0.01) i++
    if (debt.amount < 0.01) j++
  }

  return settlements
}

function toGroup(row: typeof groups.$inferSelect): Group {
  return {
    id:          row.id,
    name:        row.name,
    description: row.description ?? undefined,
  }
}

export class DatabaseGroupService implements GroupService {
  private bankingService: BankingService
  private authService: AuthService

  constructor(bankingService: BankingService, authService: AuthService) {
    this.bankingService = bankingService
    this.authService    = authService
  }

  async create(input: CreateGroupInput): Promise<Group> {
    const userId = this.authService.requireUserId()
    const id = createId()
    await db.insert(groups).values({
      id,
      userId,
      name:        input.name,
      description: input.description ?? null,
    })
    return { id, name: input.name, description: input.description }
  }

  async list(): Promise<Group[]> {
    const userId = this.authService.requireUserId()
    const rows = await db.select().from(groups).where(eq(groups.userId, userId))
    return rows.map(toGroup)
  }

  async delete(groupId: string): Promise<void> {
    const expRows = await db.select({ id: groupExpenses.id }).from(groupExpenses).where(eq(groupExpenses.groupId, groupId))
    if (expRows.length > 0) {
      await db.delete(expenseSplits).where(inArray(expenseSplits.expenseId, expRows.map((r) => r.id)))
    }
    await db.delete(groupExpenses).where(eq(groupExpenses.groupId, groupId))
    await db.delete(groupMembers).where(eq(groupMembers.groupId, groupId))
    await db.delete(groups).where(eq(groups.id, groupId))
  }

  async addMember(groupId: string, name: string, isDummy: boolean): Promise<GroupMember> {
    const id = createId()
    await db.insert(groupMembers).values({ id, groupId, name, isDummy })
    return { id, name, isDummy }
  }

  async removeMember(memberId: string): Promise<void> {
    // Check if the member has paid for any expenses
    const paidExpenses = await db
      .select({ id: groupExpenses.id })
      .from(groupExpenses)
      .where(eq(groupExpenses.paidById, memberId))
    if (paidExpenses.length > 0) {
      throw new Error("This person has paid for one or more group expenses. Before you can remove them, you'll need to delete those expenses first.")
    }
    // Remove any expense splits referencing this member
    await db.delete(expenseSplits).where(eq(expenseSplits.memberId, memberId))
    // Remove the member
    await db.delete(groupMembers).where(eq(groupMembers.id, memberId))
  }

  async getMembers(groupId: string): Promise<GroupMember[]> {
    const rows = await db
      .select()
      .from(groupMembers)
      .where(eq(groupMembers.groupId, groupId))
    return rows.map((r) => ({ id: r.id, name: r.name, isDummy: r.isDummy }))
  }

  async addExpense(input: AddExpenseInput): Promise<GroupExpense> {
    const perHead = Math.round((input.amount / input.splitAmong.length) * 100) / 100
    const currency = input.currency ?? 'EUR'
    const date     = input.date ?? new Date()
    const id       = createId()

    await db.insert(groupExpenses).values({
      id,
      groupId:       input.groupId,
      paidById:      input.paidById,
      amount:        input.amount,
      currency,
      description:   input.description,
      date,
      transactionId: input.transactionId ?? null,
    })

    if (input.splitAmong.length > 0) {
      await db.insert(expenseSplits).values(
        input.splitAmong.map((memberId) => ({
          id:        createId(),
          expenseId: id,
          memberId,
          amount:    perHead,
          isPaid:    false,
        })),
      )
    }

    return {
      id,
      groupId:       input.groupId,
      paidById:      input.paidById,
      amount:        input.amount,
      currency,
      description:   input.description,
      date,
      transactionId: input.transactionId,
    }
  }

  async getExpensesDetail(groupId: string): Promise<GroupExpenseDetail[]> {
    const [members, expenses] = await Promise.all([
      db.select().from(groupMembers).where(eq(groupMembers.groupId, groupId)),
      db.select().from(groupExpenses).where(eq(groupExpenses.groupId, groupId)),
    ])

    if (expenses.length === 0) return []

    const splits = await db
      .select()
      .from(expenseSplits)
      .where(inArray(expenseSplits.expenseId, expenses.map((e) => e.id)))

    const memberName = new Map(members.map((m) => [m.id, m.name]))
    const splitsByExpense = new Map<string, typeof splits>()
    for (const s of splits) {
      const list = splitsByExpense.get(s.expenseId) ?? []
      list.push(s)
      splitsByExpense.set(s.expenseId, list)
    }

    return expenses.map((exp) => ({
      id:            exp.id,
      groupId:       exp.groupId,
      paidById:      exp.paidById,
      paidByName:    memberName.get(exp.paidById) ?? exp.paidById,
      amount:        exp.amount,
      currency:      exp.currency,
      description:   exp.description,
      date:          exp.date,
      transactionId: exp.transactionId ?? undefined,
      splitAmong:    (splitsByExpense.get(exp.id) ?? []).map((s) => ({
        memberId:   s.memberId,
        memberName: memberName.get(s.memberId) ?? s.memberId,
        amount:     s.amount,
      })),
    }))
  }

  async getBalances(groupId: string): Promise<MemberBalance[]> {
    const [members, expenses] = await Promise.all([
      db.select().from(groupMembers).where(eq(groupMembers.groupId, groupId)),
      db.select().from(groupExpenses).where(eq(groupExpenses.groupId, groupId)),
    ])

    const splits = expenses.length === 0
      ? []
      : await db
          .select()
          .from(expenseSplits)
          .where(inArray(expenseSplits.expenseId, expenses.map((e) => e.id)))

    const splitsByExpense = new Map<string, Array<{ memberId: string; amount: number }>>()
    for (const s of splits) {
      const list = splitsByExpense.get(s.expenseId) ?? []
      list.push({ memberId: s.memberId, amount: s.amount })
      splitsByExpense.set(s.expenseId, list)
    }

    const memberMeta: MemberMeta[] = members.map((m) => ({ id: m.id, name: m.name }))
    const internal: InternalExpense[] = expenses.map((exp) => ({
      id:            exp.id,
      groupId:       exp.groupId,
      paidById:      exp.paidById,
      amount:        exp.amount,
      currency:      exp.currency,
      description:   exp.description,
      date:          exp.date,
      transactionId: exp.transactionId ?? undefined,
      splits:        splitsByExpense.get(exp.id) ?? [],
    }))

    const debts = simplifyDebts(internal, memberMeta)

    return memberMeta.map((m) => {
      const owes = debts
        .filter((d) => d.from === m.id)
        .map((d) => ({
          to:     d.to,
          toName: memberMeta.find((x) => x.id === d.to)?.name ?? d.to,
          amount: d.amount,
        }))
      const isOwed = debts
        .filter((d) => d.to === m.id)
        .map((d) => ({
          from:     d.from,
          fromName: memberMeta.find((x) => x.id === d.from)?.name ?? d.from,
          amount:   d.amount,
        }))
      const netBalance =
        isOwed.reduce((s, x) => s + x.amount, 0) -
        owes.reduce((s, x) => s + x.amount, 0)

      return { memberId: m.id, memberName: m.name, owes, isOwed, netBalance }
    })
  }

  async linkTransaction(
    groupId: string,
    transactionId: string,
    paidById: string,
    splitAmong: string[],
  ): Promise<GroupExpense> {
    const tx = await this.bankingService.getTransactionById(transactionId)
    if (!tx) throw new Error('Transaction not found')

    return this.addExpense({
      groupId,
      paidById,
      amount:        Math.abs(tx.amount),
      currency:      tx.currency,
      description:   tx.merchant + (tx.description ? ` — ${tx.description}` : ''),
      date:          tx.date instanceof Date ? tx.date : new Date(tx.date as unknown as string),
      splitAmong,
      transactionId,
    })
  }
}

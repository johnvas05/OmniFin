import { vi, describe, it, expect, beforeEach } from 'vitest'
import { DatabaseGroupService } from '../../src/main/services/groups'
import { db } from '../../src/main/database'
import type { BankingService } from '../../src/main/services/banking'
import type { Transaction } from '../../src/shared/schema'

// ── Module mocks ──────────────────────────────────────────────────────────────

vi.mock('../../src/main/database', () => ({
  db: {
    select: vi.fn(),
    insert: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
}))

vi.mock('@paralleldrive/cuid2', () => ({
  createId: vi.fn(() => 'mock-id'),
}))

// ── Drizzle chain stub ────────────────────────────────────────────────────────

function q(result: unknown = []) {
  const chain: any = {}
  for (const m of ['from', 'where', 'orderBy', 'limit', 'set', 'values', 'onDuplicateKeyUpdate', 'innerJoin', 'leftJoin']) {
    chain[m] = vi.fn().mockReturnValue(chain)
  }
  chain.then = (
    resolve: (v: unknown) => unknown,
    reject?: (e: unknown) => unknown,
  ) => Promise.resolve(result).then(resolve, reject)
  return chain
}

// ── Banking service stub ──────────────────────────────────────────────────────

const mockBankingService = {
  connect:              vi.fn(),
  getAccounts:          vi.fn(),
  delete:               vi.fn(),
  getTransactions:      vi.fn(),
  getAllTransactions:    vi.fn(),
  getTransactionById:   vi.fn(),
  sync:                 vi.fn(),
  getTotalBalance:      vi.fn(),
} as unknown as BankingService

// ── Auth service stub ─────────────────────────────────────────────────────────
// create()/list() resolve the current user via authService; everything else is
// user-agnostic. requireUserId is fixed to a single owner for these tests.

const mockAuthService = {
  requireUserId:  vi.fn(() => 'user-1'),
  getCurrentUser: vi.fn(async () => ({ id: 'user-1', name: 'Owner' })),
} as any

// ── Row helpers ───────────────────────────────────────────────────────────────

function memberRow(id: string, name: string, isDummy = false) {
  return { id, name, isDummy }
}

function expenseRow(id: string, paidById: string, amount: number) {
  return {
    id, groupId: 'g1', paidById, amount,
    currency: 'EUR', description: 'Test expense', date: new Date(2024, 0, 15),
    transactionId: null, createdAt: new Date(),
  }
}

function splitRow(expenseId: string, memberId: string, amount: number) {
  return { id: `split-${memberId}`, expenseId, memberId, amount, isPaid: false }
}

function txFixture(overrides: Partial<Transaction> = {}): Transaction {
  return {
    id: 'tx-1', accountId: 'a1', amount: -60, currency: 'EUR',
    merchant: 'Netflix', description: undefined, categoryId: undefined,
    status: 'pending', date: new Date(2024, 0, 15),
    ...overrides,
  }
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('DatabaseGroupService', () => {
  let svc: DatabaseGroupService

  beforeEach(() => {
    vi.clearAllMocks()
    mockAuthService.requireUserId.mockReturnValue('user-1')
    mockAuthService.getCurrentUser.mockResolvedValue({ id: 'user-1', name: 'Owner' })
    svc = new DatabaseGroupService(mockBankingService, mockAuthService)
  })

  // ── create ──────────────────────────────────────────────────────────────────

  describe('create', () => {
    it('returns a group with the generated id and name', async () => {
      vi.mocked(db.insert).mockReturnValue(q() as any)
      const result = await svc.create({ name: 'Trip to Paris' })
      expect(result).toMatchObject({ id: 'mock-id', name: 'Trip to Paris' })
    })

    it('includes description when provided', async () => {
      vi.mocked(db.insert).mockReturnValue(q() as any)
      const result = await svc.create({ name: 'Roommates', description: 'Monthly rent' })
      expect(result.description).toBe('Monthly rent')
    })

    it('description is undefined when not provided', async () => {
      vi.mocked(db.insert).mockReturnValue(q() as any)
      const result = await svc.create({ name: 'Trip' })
      expect(result.description).toBeUndefined()
    })

    it('calls db.insert twice (group row + creator as first member)', async () => {
      vi.mocked(db.insert).mockReturnValue(q() as any)
      await svc.create({ name: 'Test' })
      expect(vi.mocked(db.insert)).toHaveBeenCalledTimes(2)
    })
  })

  // ── list ────────────────────────────────────────────────────────────────────

  describe('list', () => {
    it('returns all groups', async () => {
      vi.mocked(db.select).mockReturnValue(q([
        { id: 'g1', name: 'Roommates', description: null },
        { id: 'g2', name: 'Trip',      description: 'Paris 2024' },
      ]) as any)
      const result = await svc.list()
      expect(result).toHaveLength(2)
      expect(result[0]?.name).toBe('Roommates')
    })

    it('maps description: null to undefined', async () => {
      vi.mocked(db.select).mockReturnValue(
        q([{ id: 'g1', name: 'Solo', description: null }]) as any,
      )
      const [g] = await svc.list()
      expect(g?.description).toBeUndefined()
    })

    it('preserves a non-null description', async () => {
      vi.mocked(db.select).mockReturnValue(
        q([{ id: 'g1', name: 'Trip', description: 'Paris 2024' }]) as any,
      )
      const [g] = await svc.list()
      expect(g?.description).toBe('Paris 2024')
    })

    it('returns empty array when no groups exist', async () => {
      vi.mocked(db.select).mockReturnValue(q([]) as any)
      expect(await svc.list()).toEqual([])
    })
  })

  // ── delete ───────────────────────────────────────────────────────────────────

  describe('delete', () => {
    it('issues 5 deletes when the group has expenses (invites+splits+expenses+members+group)', async () => {
      vi.mocked(db.select).mockReturnValue(q([{ id: 'exp-1' }]) as any)
      vi.mocked(db.delete).mockReturnValue(q() as any)
      await svc.delete('g1')
      expect(vi.mocked(db.delete)).toHaveBeenCalledTimes(5)
    })

    it('issues 4 deletes when the group has no expenses (invites+expenses+members+group)', async () => {
      vi.mocked(db.select).mockReturnValue(q([]) as any)
      vi.mocked(db.delete).mockReturnValue(q() as any)
      await svc.delete('g1')
      expect(vi.mocked(db.delete)).toHaveBeenCalledTimes(4)
    })

    it('resolves without error', async () => {
      vi.mocked(db.select).mockReturnValue(q([]) as any)
      vi.mocked(db.delete).mockReturnValue(q() as any)
      await expect(svc.delete('g1')).resolves.toBeUndefined()
    })
  })

  // ── addMember ────────────────────────────────────────────────────────────────

  describe('addMember', () => {
    it('returns the new member with generated id', async () => {
      vi.mocked(db.insert).mockReturnValue(q() as any)
      const result = await svc.addMember('g1', 'Alice', false)
      expect(result).toMatchObject({ id: 'mock-id', name: 'Alice', isDummy: false })
    })

    it('supports dummy members (isDummy: true)', async () => {
      vi.mocked(db.insert).mockReturnValue(q() as any)
      const result = await svc.addMember('g1', 'Placeholder', true)
      expect(result.isDummy).toBe(true)
    })

    it('calls db.insert exactly once', async () => {
      vi.mocked(db.insert).mockReturnValue(q() as any)
      await svc.addMember('g1', 'Bob', false)
      expect(vi.mocked(db.insert)).toHaveBeenCalledTimes(1)
    })
  })

  // ── removeMember ─────────────────────────────────────────────────────────────

  describe('removeMember', () => {
    it('throws when the member has paid for one or more expenses', async () => {
      vi.mocked(db.select).mockReturnValue(q([{ id: 'exp-1' }]) as any)
      await expect(svc.removeMember('m1')).rejects.toThrow(
        "you'll need to delete those expenses first",
      )
    })

    it('issues 2 deletes (splits then member) when no paid expenses', async () => {
      vi.mocked(db.select).mockReturnValue(q([]) as any)
      vi.mocked(db.delete).mockReturnValue(q() as any)
      await svc.removeMember('m1')
      expect(vi.mocked(db.delete)).toHaveBeenCalledTimes(2)
    })

    it('resolves without error when no paid expenses', async () => {
      vi.mocked(db.select).mockReturnValue(q([]) as any)
      vi.mocked(db.delete).mockReturnValue(q() as any)
      await expect(svc.removeMember('m1')).resolves.toBeUndefined()
    })
  })

  // ── getMembers ───────────────────────────────────────────────────────────────

  describe('getMembers', () => {
    it('returns members mapped from DB rows', async () => {
      vi.mocked(db.select).mockReturnValue(
        q([memberRow('m1', 'Alice'), memberRow('m2', 'Bob', true)]) as any,
      )
      const result = await svc.getMembers('g1')
      expect(result).toHaveLength(2)
      expect(result[0]).toMatchObject({ id: 'm1', name: 'Alice', isDummy: false })
      expect(result[1]).toMatchObject({ id: 'm2', name: 'Bob', isDummy: true })
    })

    it('returns empty array when group has no members', async () => {
      vi.mocked(db.select).mockReturnValue(q([]) as any)
      expect(await svc.getMembers('g1')).toEqual([])
    })
  })

  // ── addExpense ───────────────────────────────────────────────────────────────

  describe('addExpense', () => {
    it('returns the expense with generated id', async () => {
      vi.mocked(db.insert).mockReturnValue(q() as any)
      const result = await svc.addExpense({
        groupId: 'g1', paidById: 'm1', amount: 30,
        description: 'Dinner', splitAmong: ['m1', 'm2', 'm3'],
      })
      expect(result.id).toBe('mock-id')
      expect(result.amount).toBe(30)
    })

    it('calls db.insert twice (expense + splits)', async () => {
      vi.mocked(db.insert).mockReturnValue(q() as any)
      await svc.addExpense({
        groupId: 'g1', paidById: 'm1', amount: 30,
        description: 'Dinner', splitAmong: ['m1', 'm2'],
      })
      expect(vi.mocked(db.insert)).toHaveBeenCalledTimes(2)
    })

    it('defaults currency to EUR', async () => {
      vi.mocked(db.insert).mockReturnValue(q() as any)
      const result = await svc.addExpense({
        groupId: 'g1', paidById: 'm1', amount: 10,
        description: 'Coffee', splitAmong: ['m1'],
      })
      expect(result.currency).toBe('EUR')
    })

    it('uses provided currency', async () => {
      vi.mocked(db.insert).mockReturnValue(q() as any)
      const result = await svc.addExpense({
        groupId: 'g1', paidById: 'm1', amount: 50,
        currency: 'USD', description: 'Hotel', splitAmong: ['m1', 'm2'],
      })
      expect(result.currency).toBe('USD')
    })

    it('uses the supplied date when provided', async () => {
      vi.mocked(db.insert).mockReturnValue(q() as any)
      const date = new Date(2024, 2, 20)
      const result = await svc.addExpense({
        groupId: 'g1', paidById: 'm1', amount: 20,
        description: 'Lunch', splitAmong: ['m1'], date,
      })
      expect(result.date).toStrictEqual(date)
    })

    it('passes transactionId through when supplied', async () => {
      vi.mocked(db.insert).mockReturnValue(q() as any)
      const result = await svc.addExpense({
        groupId: 'g1', paidById: 'm1', amount: 10,
        description: 'Linked', splitAmong: ['m1'], transactionId: 'tx-99',
      })
      expect(result.transactionId).toBe('tx-99')
    })

    it('transactionId is undefined when not supplied', async () => {
      vi.mocked(db.insert).mockReturnValue(q() as any)
      const result = await svc.addExpense({
        groupId: 'g1', paidById: 'm1', amount: 10,
        description: 'Unlinked', splitAmong: ['m1'],
      })
      expect(result.transactionId).toBeUndefined()
    })
  })

  // ── getExpensesDetail ────────────────────────────────────────────────────────

  describe('getExpensesDetail', () => {
    it('returns empty array when no expenses exist', async () => {
      vi.mocked(db.select)
        .mockReturnValueOnce(q([memberRow('m1', 'Alice')]) as any)  // members
        .mockReturnValueOnce(q([]) as any)                           // expenses
      expect(await svc.getExpensesDetail('g1')).toEqual([])
    })

    it('resolves paidByName from member list', async () => {
      vi.mocked(db.select)
        .mockReturnValueOnce(q([memberRow('m1', 'Alice')]) as any)
        .mockReturnValueOnce(q([expenseRow('exp-1', 'm1', 30)]) as any)
        .mockReturnValueOnce(q([splitRow('exp-1', 'm1', 15), splitRow('exp-1', 'm2', 15)]) as any)
      const [detail] = await svc.getExpensesDetail('g1')
      expect(detail?.paidByName).toBe('Alice')
    })

    it('returns splitAmong list with member amounts', async () => {
      vi.mocked(db.select)
        .mockReturnValueOnce(q([memberRow('m1', 'Alice'), memberRow('m2', 'Bob')]) as any)
        .mockReturnValueOnce(q([expenseRow('exp-1', 'm1', 20)]) as any)
        .mockReturnValueOnce(q([splitRow('exp-1', 'm1', 10), splitRow('exp-1', 'm2', 10)]) as any)
      const [detail] = await svc.getExpensesDetail('g1')
      expect(detail?.splitAmong).toHaveLength(2)
      expect(detail?.splitAmong[0]).toMatchObject({ memberId: 'm1', memberName: 'Alice', amount: 10 })
    })

    it('falls back to memberId when name is not in member list', async () => {
      vi.mocked(db.select)
        .mockReturnValueOnce(q([]) as any)                                    // no members
        .mockReturnValueOnce(q([expenseRow('exp-1', 'm-unknown', 10)]) as any)
        .mockReturnValueOnce(q([splitRow('exp-1', 'm-unknown', 10)]) as any)
      const [detail] = await svc.getExpensesDetail('g1')
      expect(detail?.paidByName).toBe('m-unknown')
    })

    it('maps transactionId: null to undefined', async () => {
      vi.mocked(db.select)
        .mockReturnValueOnce(q([memberRow('m1', 'Alice')]) as any)
        .mockReturnValueOnce(q([{ ...expenseRow('exp-1', 'm1', 10), transactionId: null }]) as any)
        .mockReturnValueOnce(q([]) as any)
      const [detail] = await svc.getExpensesDetail('g1')
      expect(detail?.transactionId).toBeUndefined()
    })
  })

  // ── getBalances ──────────────────────────────────────────────────────────────

  describe('getBalances', () => {
    it('returns zero-balance entries when no expenses exist', async () => {
      vi.mocked(db.select)
        .mockReturnValueOnce(q([memberRow('m1', 'Alice'), memberRow('m2', 'Bob')]) as any)
        .mockReturnValueOnce(q([]) as any)
      const result = await svc.getBalances('g1')
      expect(result).toHaveLength(2)
      result.forEach((b) => {
        expect(b.owes).toHaveLength(0)
        expect(b.isOwed).toHaveLength(0)
        expect(b.netBalance).toBe(0)
      })
    })

    it('does not issue a third select when expenses are empty', async () => {
      vi.mocked(db.select)
        .mockReturnValueOnce(q([memberRow('m1', 'Alice')]) as any)
        .mockReturnValueOnce(q([]) as any)
      await svc.getBalances('g1')
      expect(vi.mocked(db.select)).toHaveBeenCalledTimes(2)
    })

    it('Alice paid for all — she is owed, Bob owes', async () => {
      vi.mocked(db.select)
        .mockReturnValueOnce(q([memberRow('m1', 'Alice'), memberRow('m2', 'Bob')]) as any)
        .mockReturnValueOnce(q([expenseRow('exp-1', 'm1', 10)]) as any)
        .mockReturnValueOnce(q([splitRow('exp-1', 'm1', 5), splitRow('exp-1', 'm2', 5)]) as any)
      const result = await svc.getBalances('g1')
      const alice = result.find((r) => r.memberId === 'm1')!
      const bob   = result.find((r) => r.memberId === 'm2')!
      expect(alice.netBalance).toBeGreaterThan(0)
      expect(bob.netBalance).toBeLessThan(0)
      expect(alice.isOwed).toHaveLength(1)
      expect(bob.owes).toHaveLength(1)
    })

    it('all members paid equally — no settlements', async () => {
      vi.mocked(db.select)
        .mockReturnValueOnce(q([memberRow('m1', 'Alice'), memberRow('m2', 'Bob')]) as any)
        .mockReturnValueOnce(q([
          expenseRow('exp-1', 'm1', 10),
          expenseRow('exp-2', 'm2', 10),
        ]) as any)
        .mockReturnValueOnce(q([
          splitRow('exp-1', 'm1', 5), splitRow('exp-1', 'm2', 5),
          splitRow('exp-2', 'm1', 5), splitRow('exp-2', 'm2', 5),
        ]) as any)
      const result = await svc.getBalances('g1')
      result.forEach((b) => expect(b.netBalance).toBe(0))
    })
  })

  // ── linkTransaction ──────────────────────────────────────────────────────────

  describe('linkTransaction', () => {
    it('throws "Transaction not found" when banking service returns null', async () => {
      vi.mocked(mockBankingService.getTransactionById).mockResolvedValue(null)
      await expect(
        svc.linkTransaction('g1', 'tx-missing', 'm1', ['m1', 'm2']),
      ).rejects.toThrow('Transaction not found')
    })

    it('returns expense derived from the bank transaction', async () => {
      vi.mocked(mockBankingService.getTransactionById).mockResolvedValue(txFixture())
      vi.mocked(db.insert).mockReturnValue(q() as any)
      const result = await svc.linkTransaction('g1', 'tx-1', 'm1', ['m1', 'm2'])
      expect(result.amount).toBe(60)       // Math.abs(-60)
      expect(result.currency).toBe('EUR')
    })

    it('uses absolute value when tx.amount is negative', async () => {
      vi.mocked(mockBankingService.getTransactionById).mockResolvedValue(txFixture({ amount: -75.50 }))
      vi.mocked(db.insert).mockReturnValue(q() as any)
      const result = await svc.linkTransaction('g1', 'tx-1', 'm1', ['m1'])
      expect(result.amount).toBe(75.50)
    })

    it('description is merchant name only when tx.description is undefined', async () => {
      vi.mocked(mockBankingService.getTransactionById).mockResolvedValue(
        txFixture({ merchant: 'Starbucks', description: undefined }),
      )
      vi.mocked(db.insert).mockReturnValue(q() as any)
      const result = await svc.linkTransaction('g1', 'tx-1', 'm1', ['m1'])
      expect(result.description).toBe('Starbucks')
    })

    it('appends tx.description with em-dash separator when present', async () => {
      vi.mocked(mockBankingService.getTransactionById).mockResolvedValue(
        txFixture({ merchant: 'Amazon', description: 'Order #123' }),
      )
      vi.mocked(db.insert).mockReturnValue(q() as any)
      const result = await svc.linkTransaction('g1', 'tx-1', 'm1', ['m1'])
      expect(result.description).toBe('Amazon — Order #123')
    })

    it('attaches the transactionId to the created expense', async () => {
      vi.mocked(mockBankingService.getTransactionById).mockResolvedValue(txFixture({ id: 'tx-77' }))
      vi.mocked(db.insert).mockReturnValue(q() as any)
      const result = await svc.linkTransaction('g1', 'tx-77', 'm1', ['m1'])
      expect(result.transactionId).toBe('tx-77')
    })

    it('does not call db at all when transaction is not found', async () => {
      vi.mocked(mockBankingService.getTransactionById).mockResolvedValue(null)
      await expect(svc.linkTransaction('g1', 'tx-x', 'm1', ['m1'])).rejects.toThrow()
      expect(vi.mocked(db.insert)).not.toHaveBeenCalled()
    })
  })
})

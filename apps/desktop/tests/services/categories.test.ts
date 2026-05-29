import { vi, describe, it, expect, beforeEach } from 'vitest'
import { DatabaseCategoryService } from '../../src/main/services/categories'
import { db } from '../../src/main/database'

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
  createId: vi.fn(() => 'mock-cat-id'),
}))

// ── Drizzle chain stub ────────────────────────────────────────────────────────

function q(result: unknown = []) {
  const chain: any = {}
  for (const m of ['from', 'where', 'orderBy', 'limit', 'set', 'values', 'onDuplicateKeyUpdate']) {
    chain[m] = vi.fn().mockReturnValue(chain)
  }
  chain.then = (
    resolve: (v: unknown) => unknown,
    reject?: (e: unknown) => unknown,
  ) => Promise.resolve(result).then(resolve, reject)
  return chain
}

// ── Row helpers ───────────────────────────────────────────────────────────────

function catRow(o: Record<string, unknown> = {}) {
  return { id: 'cat-1', name: 'Food', icon: '🍕', isCustom: false, ...o }
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('DatabaseCategoryService', () => {
  let svc: DatabaseCategoryService

  beforeEach(() => {
    vi.clearAllMocks()
    svc = new DatabaseCategoryService()
  })

  // ── list ─────────────────────────────────────────────────────────────────────

  describe('list', () => {
    it('returns all categories from the DB', async () => {
      vi.mocked(db.select).mockReturnValue(
        q([catRow(), catRow({ id: 'cat-2', name: 'Transport', icon: '🚗' })]) as any,
      )
      const result = await svc.list()
      expect(result).toHaveLength(2)
      expect(result[0].name).toBe('Food')
      expect(result[1].name).toBe('Transport')
    })

    it('returns an empty array when no categories exist', async () => {
      vi.mocked(db.select).mockReturnValue(q([]) as any)
      expect(await svc.list()).toEqual([])
    })

    it('calls db.select exactly once', async () => {
      vi.mocked(db.select).mockReturnValue(q([catRow()]) as any)
      await svc.list()
      expect(vi.mocked(db.select)).toHaveBeenCalledTimes(1)
    })
  })

  // ── assign — single transaction mode ─────────────────────────────────────────

  describe('assign — single-transaction mode', () => {
    it('calls db.update exactly once', async () => {
      vi.mocked(db.update).mockReturnValue(q() as any)
      await svc.assign({ transactionId: 'tx-1', categoryId: 'cat-1' })
      expect(vi.mocked(db.update)).toHaveBeenCalledTimes(1)
    })

    it('does not call db.select or db.insert in single-tx mode', async () => {
      vi.mocked(db.update).mockReturnValue(q() as any)
      await svc.assign({ transactionId: 'tx-1', categoryId: 'cat-1' })
      expect(vi.mocked(db.select)).not.toHaveBeenCalled()
      expect(vi.mocked(db.insert)).not.toHaveBeenCalled()
    })

    it('resolves to undefined', async () => {
      vi.mocked(db.update).mockReturnValue(q() as any)
      await expect(svc.assign({ transactionId: 'tx-1', categoryId: 'cat-1' })).resolves.toBeUndefined()
    })
  })

  // ── assign — bulkByMerchant mode (tx found) ───────────────────────────────────

  describe('assign — bulkByMerchant mode, transaction found', () => {
    beforeEach(() => {
      vi.mocked(db.select).mockReturnValue(q([{ merchant: 'Netflix' }]) as any)
      vi.mocked(db.insert).mockReturnValue(q() as any)
      vi.mocked(db.update).mockReturnValue(q() as any)
    })

    it('queries the transaction to retrieve merchant name', async () => {
      await svc.assign({ transactionId: 'tx-1', categoryId: 'cat-subs', bulkByMerchant: true })
      expect(vi.mocked(db.select)).toHaveBeenCalledTimes(1)
    })

    it('inserts a merchant mapping', async () => {
      await svc.assign({ transactionId: 'tx-1', categoryId: 'cat-subs', bulkByMerchant: true })
      expect(vi.mocked(db.insert)).toHaveBeenCalledTimes(1)
    })

    it('bulk-updates all transactions with that merchant', async () => {
      await svc.assign({ transactionId: 'tx-1', categoryId: 'cat-subs', bulkByMerchant: true })
      expect(vi.mocked(db.update)).toHaveBeenCalledTimes(1)
    })

    it('resolves to undefined', async () => {
      await expect(
        svc.assign({ transactionId: 'tx-1', categoryId: 'cat-subs', bulkByMerchant: true }),
      ).resolves.toBeUndefined()
    })
  })

  // ── assign — bulkByMerchant mode (tx NOT found) ───────────────────────────────

  describe('assign — bulkByMerchant mode, transaction not found', () => {
    it('does not call db.insert or db.update when tx is missing', async () => {
      vi.mocked(db.select).mockReturnValue(q([]) as any)
      await svc.assign({ transactionId: 'tx-missing', categoryId: 'cat-1', bulkByMerchant: true })
      expect(vi.mocked(db.insert)).not.toHaveBeenCalled()
      expect(vi.mocked(db.update)).not.toHaveBeenCalled()
    })

    it('still resolves without error', async () => {
      vi.mocked(db.select).mockReturnValue(q([]) as any)
      await expect(
        svc.assign({ transactionId: 'tx-missing', categoryId: 'cat-1', bulkByMerchant: true }),
      ).resolves.toBeUndefined()
    })
  })

  // ── create ────────────────────────────────────────────────────────────────────

  describe('create', () => {
    it('returns the newly created category row', async () => {
      const row = catRow({ id: 'mock-cat-id', name: 'Fitness', icon: '💪', isCustom: true })
      vi.mocked(db.insert).mockReturnValue(q() as any)
      vi.mocked(db.select).mockReturnValue(q([row]) as any)

      const result = await svc.create({ name: 'Fitness', icon: '💪' })
      expect(result).toMatchObject({ id: 'mock-cat-id', name: 'Fitness', icon: '💪', isCustom: true })
    })

    it('creates a category without icon (icon: null)', async () => {
      const row = catRow({ id: 'mock-cat-id', name: 'Misc', icon: null, isCustom: true })
      vi.mocked(db.insert).mockReturnValue(q() as any)
      vi.mocked(db.select).mockReturnValue(q([row]) as any)

      const result = await svc.create({ name: 'Misc' })
      expect(result.icon).toBeNull()
    })

    it('calls db.insert once and db.select once', async () => {
      const row = catRow({ id: 'mock-cat-id', isCustom: true })
      vi.mocked(db.insert).mockReturnValue(q() as any)
      vi.mocked(db.select).mockReturnValue(q([row]) as any)

      await svc.create({ name: 'Food' })
      expect(vi.mocked(db.insert)).toHaveBeenCalledTimes(1)
      expect(vi.mocked(db.select)).toHaveBeenCalledTimes(1)
    })

    it('throws "Failed to create category" when re-fetch returns empty', async () => {
      vi.mocked(db.insert).mockReturnValue(q() as any)
      vi.mocked(db.select).mockReturnValue(q([]) as any)

      await expect(svc.create({ name: 'Ghost' })).rejects.toThrow('Failed to create category')
    })
  })

  // ── bulkReassign ──────────────────────────────────────────────────────────────

  describe('bulkReassign', () => {
    it('returns the count of affected transactions', async () => {
      vi.mocked(db.insert).mockReturnValue(q() as any)
      vi.mocked(db.select).mockReturnValue(q([{ n: 7 }]) as any)
      vi.mocked(db.update).mockReturnValue(q() as any)

      expect(await svc.bulkReassign('Netflix Monthly', 'cat-subs')).toBe(7)
    })

    it('returns 0 when no transactions match the merchant', async () => {
      vi.mocked(db.insert).mockReturnValue(q() as any)
      vi.mocked(db.select).mockReturnValue(q([{ n: 0 }]) as any)
      vi.mocked(db.update).mockReturnValue(q() as any)

      expect(await svc.bulkReassign('UnknownCorp', 'cat-1')).toBe(0)
    })

    it('returns 0 gracefully when count row is missing', async () => {
      vi.mocked(db.insert).mockReturnValue(q() as any)
      vi.mocked(db.select).mockReturnValue(q([]) as any)
      vi.mocked(db.update).mockReturnValue(q() as any)

      expect(await svc.bulkReassign('Ghost', 'cat-1')).toBe(0)
    })

    it('calls db.insert and db.update exactly once each', async () => {
      vi.mocked(db.insert).mockReturnValue(q() as any)
      vi.mocked(db.select).mockReturnValue(q([{ n: 2 }]) as any)
      vi.mocked(db.update).mockReturnValue(q() as any)

      await svc.bulkReassign('Lidl Athens', 'cat-grocery')
      expect(vi.mocked(db.insert)).toHaveBeenCalledTimes(1)
      expect(vi.mocked(db.update)).toHaveBeenCalledTimes(1)
    })

    it('coerces numeric string count to number', async () => {
      vi.mocked(db.insert).mockReturnValue(q() as any)
      vi.mocked(db.select).mockReturnValue(q([{ n: '4' }]) as any)
      vi.mocked(db.update).mockReturnValue(q() as any)

      expect(await svc.bulkReassign('Shell', 'cat-transport')).toBe(4)
    })
  })

  // ── autoMatch ─────────────────────────────────────────────────────────────────
  // Synchronous — delegates to categoryCalc, no DB calls.

  describe('autoMatch', () => {
    it('returns null for an unrecognised merchant', () => {
      expect(svc.autoMatch('UnknownCorp XYZ')).toBeNull()
    })

    it('returns a heuristic category for a known streaming service', () => {
      expect(svc.autoMatch('Netflix')).toBe('subscriptions')
    })

    it('returns a heuristic category for a grocery store', () => {
      expect(svc.autoMatch('Lidl Supermarket')).toBe('groceries')
    })

    it('is case-insensitive', () => {
      expect(svc.autoMatch('SPOTIFY Premium')).toBe('subscriptions')
    })

    it('does not call any DB method', () => {
      svc.autoMatch('Netflix')
      expect(vi.mocked(db.select)).not.toHaveBeenCalled()
      expect(vi.mocked(db.insert)).not.toHaveBeenCalled()
    })
  })
})

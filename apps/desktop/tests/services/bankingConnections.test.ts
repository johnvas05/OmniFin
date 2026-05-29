import { vi, describe, it, expect, beforeEach } from 'vitest'
import { DatabaseBankingService } from '../../src/main/services/banking'
import { db } from '../../src/main/database'

// ── Module mocks ──────────────────────────────────────────────────────────────
vi.mock('../../src/main/database', () => ({
  db: { select: vi.fn(), insert: vi.fn(), update: vi.fn(), delete: vi.fn() },
}))
vi.mock('@paralleldrive/cuid2', () => ({ createId: vi.fn(() => 'mock-cuid-001') }))

// Fluent drizzle chain stub — every method returns self; awaiting yields `result`.
function q(result: unknown = []) {
  const chain: any = {}
  for (const m of ['from', 'where', 'orderBy', 'limit', 'set', 'values', 'onDuplicateKeyUpdate']) {
    chain[m] = vi.fn().mockReturnValue(chain)
  }
  chain.then = (resolve: (v: unknown) => unknown, reject?: (e: unknown) => unknown) =>
    Promise.resolve(result).then(resolve, reject)
  return chain
}

function bankRow(o: Record<string, unknown> = {}) {
  return {
    id: 'acct-1', userId: 'user-1', bankName: 'Alpha Bank',
    iban: 'GR1601101250000000012300695', balance: 1000, currency: 'EUR',
    label: null, createdAt: new Date(), ...o,
  }
}

// ── UC8 connection status + auth-error flow ───────────────────────────────────
describe('DatabaseBankingService — connections & re-auth (UC8)', () => {
  const authService = { requireUserId: vi.fn(() => 'user-1') } as any
  const mockBankApi = { authenticate: vi.fn() } as any
  let svc: DatabaseBankingService

  beforeEach(() => {
    vi.clearAllMocks()
    authService.requireUserId.mockReturnValue('user-1')
    svc = new DatabaseBankingService(authService, mockBankApi)
  })

  describe('checkConnections', () => {
    it('reports every account as connected by default', async () => {
      vi.mocked(db.select).mockReturnValue(q([bankRow({ id: 'a1' }), bankRow({ id: 'a2' })]) as any)
      const result = await svc.checkConnections()
      expect(result).toHaveLength(2)
      expect(result.every((c) => c.status === 'connected')).toBe(true)
    })

    it('flags an account as auth_error after its session is expired', async () => {
      // expireSession does an ownership lookup first…
      vi.mocked(db.select).mockReturnValueOnce(q([{ id: 'acct-1' }]) as any)
      await svc.expireSession('acct-1')
      // …then checkConnections reads the account list.
      vi.mocked(db.select).mockReturnValueOnce(q([bankRow({ id: 'acct-1' })]) as any)
      const [conn] = await svc.checkConnections()
      expect(conn?.status).toBe('auth_error')
    })
  })

  describe('sync auth guard', () => {
    it('throws AUTH_ERROR once the session is expired', async () => {
      vi.mocked(db.select).mockReturnValueOnce(q([{ id: 'acct-1' }]) as any)
      await svc.expireSession('acct-1')
      await expect(svc.sync('acct-1')).rejects.toThrow(/AUTH_ERROR/)
      expect(vi.mocked(db.update)).not.toHaveBeenCalled()
    })

    it('syncs normally when the session is healthy', async () => {
      vi.mocked(db.update).mockReturnValue(q() as any)
      vi.mocked(db.select)
        .mockReturnValueOnce(q([]) as any)  // getTransactions rows
        .mockReturnValueOnce(q([]) as any)  // merchant mappings
      await svc.sync('acct-1')
      expect(vi.mocked(db.update)).toHaveBeenCalledTimes(1)
    })
  })

  describe('reauth', () => {
    it('clears the expired flag on valid credentials', async () => {
      // expire it first
      vi.mocked(db.select).mockReturnValueOnce(q([{ id: 'acct-1' }]) as any)
      await svc.expireSession('acct-1')

      // reauth: ownership lookup returns the account row; authenticate succeeds
      vi.mocked(db.select).mockReturnValueOnce(q([bankRow()]) as any)
      mockBankApi.authenticate.mockResolvedValueOnce({ account: bankRow(), transactions: [] })
      const acct = await svc.reauth('acct-1', 'alice_alpha', 'alpha123')
      expect(acct.id).toBe('acct-1')

      // session is healthy again → sync no longer throws
      vi.mocked(db.update).mockReturnValue(q() as any)
      vi.mocked(db.select).mockReturnValueOnce(q([]) as any).mockReturnValueOnce(q([]) as any)
      await expect(svc.sync('acct-1')).resolves.toBeDefined()
    })

    it('propagates the bank error on bad credentials', async () => {
      vi.mocked(db.select).mockReturnValueOnce(q([bankRow()]) as any)
      mockBankApi.authenticate.mockRejectedValueOnce(new Error('Invalid username or password.'))
      await expect(svc.reauth('acct-1', 'alice_alpha', 'wrong')).rejects.toThrow(/Invalid username or password/)
    })

    it('throws when the account does not belong to the user', async () => {
      vi.mocked(db.select).mockReturnValueOnce(q([]) as any) // no matching row
      await expect(svc.reauth('ghost', 'u', 'p')).rejects.toThrow(/not found/i)
    })
  })
})

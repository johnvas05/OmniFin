import { vi, describe, it, expect, beforeEach } from 'vitest'
import { DatabaseBankingService } from '../../src/main/services/banking'
import { validateIbanChecksum } from '../../src/shared/schema/bank'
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
  createId: vi.fn(() => 'mock-cuid-001'),
}))

// ── Drizzle chain stub ────────────────────────────────────────────────────────
// Builds a fluent query-builder stub. Every named method returns `self`,
// making the entire chain await-able via the attached `.then()`.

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

// ── Row / live-data builders ──────────────────────────────────────────────────
// `bankRow` is a row from the local `bank_accounts` table (only id/iban/label are
// read by the service). `live` is what the mock open-banking API returns.

function bankRow(o: Record<string, unknown> = {}) {
  return { id: 'acct-1', userId: 'user-1', iban: 'GR1601101250000000012300695', label: null, createdAt: new Date(), ...o }
}

function live(o: Record<string, unknown> = {}) {
  return {
    account: {
      id: 'bank-1', bankName: 'Alpha Bank', iban: 'GR1601101250000000012300695',
      balance: 1000, currency: 'EUR', fullName: 'Alice',
      ...o,
    },
    transactions: [] as unknown[],
  }
}

function txRow(o: Record<string, unknown> = {}) {
  return {
    id: 'tx-1', accountId: 'acct-1', amount: -50, currency: 'EUR',
    merchant: 'Netflix', description: null, categoryId: null,
    status: 'pending', date: new Date(), createdAt: new Date(),
    ...o,
  }
}

// ── validateIbanChecksum (pure — no mocks needed; Layer-1 boundary cases) ──────

describe('validateIbanChecksum', () => {
  it('accepts a valid UK IBAN', () => {
    expect(validateIbanChecksum('GB29NWBK60161331926819')).toBe(true)
  })

  it('accepts a valid German IBAN', () => {
    expect(validateIbanChecksum('DE89370400440532013000')).toBe(true)
  })

  it('strips spaces and still validates', () => {
    expect(validateIbanChecksum('GB29 NWBK 6016 1331 9268 19')).toBe(true)
  })

  it('is case-insensitive', () => {
    expect(validateIbanChecksum('gb29nwbk60161331926819')).toBe(true)
  })

  it('rejects incorrect check digits (GB00…)', () => {
    expect(validateIbanChecksum('GB00NWBK60161331926819')).toBe(false)
  })

  it('rejects a string that is too short', () => {
    expect(validateIbanChecksum('GR1601')).toBe(false)
  })

  it('rejects an empty string', () => {
    expect(validateIbanChecksum('')).toBe(false)
  })

  it('rejects a string that starts with digits (no country code)', () => {
    expect(validateIbanChecksum('123456789012345678')).toBe(false)
  })
})

// ── DatabaseBankingService ────────────────────────────────────────────────────

describe('DatabaseBankingService', () => {
  const authService = { requireUserId: vi.fn(() => 'user-1') } as any
  const mockBankApi = { authenticate: vi.fn(), getByIban: vi.fn() } as any
  let svc: DatabaseBankingService

  beforeEach(() => {
    vi.clearAllMocks()
    authService.requireUserId.mockReturnValue('user-1')
    mockBankApi.getByIban.mockResolvedValue(live())
    svc = new DatabaseBankingService(authService, mockBankApi)
  })

  // ── getAccounts ─────────────────────────────────────────────────────────────

  describe('getAccounts', () => {
    it('returns mapped accounts (live bank data merged with local row)', async () => {
      vi.mocked(db.select).mockReturnValue(q([bankRow()]) as any)
      const result = await svc.getAccounts()
      expect(result).toHaveLength(1)
      expect(result[0]).toMatchObject({ bankName: 'Alpha Bank', balance: 1000, currency: 'EUR' })
    })

    it('maps label: null to undefined', async () => {
      vi.mocked(db.select).mockReturnValue(q([bankRow({ label: null })]) as any)
      const [acct] = await svc.getAccounts()
      expect(acct?.label).toBeUndefined()
    })

    it('preserves a non-null label', async () => {
      vi.mocked(db.select).mockReturnValue(q([bankRow({ label: 'Savings' })]) as any)
      const [acct] = await svc.getAccounts()
      expect(acct?.label).toBe('Savings')
    })

    it('falls back to defaults when the bank has no live data', async () => {
      vi.mocked(db.select).mockReturnValue(q([bankRow()]) as any)
      mockBankApi.getByIban.mockResolvedValueOnce(null)
      const [acct] = await svc.getAccounts()
      expect(acct).toMatchObject({ bankName: '', balance: 0, currency: 'EUR' })
    })

    it('returns empty array when no accounts exist', async () => {
      vi.mocked(db.select).mockReturnValue(q([]) as any)
      expect(await svc.getAccounts()).toEqual([])
    })

    it('returns multiple accounts in row order', async () => {
      const rows = [bankRow({ id: 'a1' }), bankRow({ id: 'a2' })]
      vi.mocked(db.select).mockReturnValue(q(rows) as any)
      const result = await svc.getAccounts()
      expect(result.map((r) => r.id)).toEqual(['a1', 'a2'])
    })
  })

  // ── connect ─────────────────────────────────────────────────────────────────

  describe('connect', () => {
    it('returns a new account with the generated cuid and live data', async () => {
      mockBankApi.authenticate.mockResolvedValueOnce(live({ bankName: 'Eurobank', balance: 2500 }))
      vi.mocked(db.select).mockReturnValueOnce(q([]) as any) // no existing connection
      vi.mocked(db.insert).mockReturnValue(q() as any)
      const result = await svc.connect({ bankName: 'Eurobank', username: 'u', password: 'p' })
      expect(result.id).toBe('mock-cuid-001')
      expect(result.bankName).toBe('Eurobank')
      expect(result.balance).toBe(2500)
    })

    it('passes label through when supplied', async () => {
      mockBankApi.authenticate.mockResolvedValueOnce(live())
      vi.mocked(db.select).mockReturnValueOnce(q([]) as any)
      vi.mocked(db.insert).mockReturnValue(q() as any)
      const result = await svc.connect({ bankName: 'Alpha Bank', username: 'u', password: 'p', label: 'Main' })
      expect(result.label).toBe('Main')
    })

    it('label is undefined when omitted', async () => {
      mockBankApi.authenticate.mockResolvedValueOnce(live())
      vi.mocked(db.select).mockReturnValueOnce(q([]) as any)
      vi.mocked(db.insert).mockReturnValue(q() as any)
      const result = await svc.connect({ bankName: 'Alpha Bank', username: 'u', password: 'p' })
      expect(result.label).toBeUndefined()
    })

    it('throws when an account with the same IBAN is already connected', async () => {
      mockBankApi.authenticate.mockResolvedValueOnce(live())
      vi.mocked(db.select).mockReturnValueOnce(q([{ id: 'existing' }]) as any) // existing connection
      await expect(svc.connect({ bankName: 'Alpha Bank', username: 'u', password: 'p' }))
        .rejects.toThrow(/already connected/i)
      expect(vi.mocked(db.insert)).not.toHaveBeenCalled()
    })

    it('bulk-imports transactions and auto-categorises by merchant mapping', async () => {
      mockBankApi.authenticate.mockResolvedValueOnce({
        account: live().account,
        transactions: [{ amount: -12, currency: 'EUR', merchant: 'Netflix', description: '', date: new Date() }],
      })
      vi.mocked(db.select)
        .mockReturnValueOnce(q([]) as any)                                         // existing check
        .mockReturnValueOnce(q([{ merchantKey: 'netflix', categoryId: 'cat-subs' }]) as any) // mappings
      vi.mocked(db.insert).mockReturnValue(q() as any)
      await svc.connect({ bankName: 'Alpha Bank', username: 'u', password: 'p' })
      // one insert for the transactions batch, one for the account row
      expect(vi.mocked(db.insert)).toHaveBeenCalledTimes(2)
    })
  })

  // ── getTransactions ──────────────────────────────────────────────────────────

  describe('getTransactions', () => {
    it('returns transactions for the given account', async () => {
      vi.mocked(db.select)
        .mockReturnValueOnce(q([txRow()]) as any)
        .mockReturnValueOnce(q([]) as any)   // merchant mappings
      const result = await svc.getTransactions('acct-1')
      expect(result).toHaveLength(1)
      expect(result[0].merchant).toBe('Netflix')
    })

    it('applies auto-category from mappings on pending uncategorized tx', async () => {
      vi.mocked(db.select)
        .mockReturnValueOnce(q([txRow({ merchant: 'Netflix', status: 'pending', categoryId: null })]) as any)
        .mockReturnValueOnce(q([{ merchantKey: 'netflix', categoryId: 'cat-subs' }]) as any)
      const [tx] = await svc.getTransactions('acct-1')
      expect(tx?.categoryId).toBe('cat-subs')
    })

    it('does NOT overwrite categoryId on a categorized transaction', async () => {
      vi.mocked(db.select)
        .mockReturnValueOnce(q([txRow({ status: 'categorized', categoryId: 'cat-food' })]) as any)
        .mockReturnValueOnce(q([{ merchantKey: 'netflix', categoryId: 'cat-subs' }]) as any)
      const [tx] = await svc.getTransactions('acct-1')
      expect(tx?.categoryId).toBe('cat-food')
    })

    it('leaves categoryId undefined when no mapping matches', async () => {
      vi.mocked(db.select)
        .mockReturnValueOnce(q([txRow({ status: 'pending', categoryId: null })]) as any)
        .mockReturnValueOnce(q([]) as any)
      const [tx] = await svc.getTransactions('acct-1')
      expect(tx?.categoryId).toBeUndefined()
    })

    it('maps description: null to undefined', async () => {
      vi.mocked(db.select)
        .mockReturnValueOnce(q([txRow({ description: null })]) as any)
        .mockReturnValueOnce(q([]) as any)
      const [tx] = await svc.getTransactions('acct-1')
      expect(tx?.description).toBeUndefined()
    })

    it('returns empty array when no transactions exist', async () => {
      vi.mocked(db.select)
        .mockReturnValueOnce(q([]) as any)
        .mockReturnValueOnce(q([]) as any)
      expect(await svc.getTransactions('acct-1')).toEqual([])
    })
  })

  // ── getTransactionById ───────────────────────────────────────────────────────

  describe('getTransactionById', () => {
    it('returns the transaction when found', async () => {
      vi.mocked(db.select)
        .mockReturnValueOnce(q([txRow({ id: 'tx-42' })]) as any)
        .mockReturnValueOnce(q([]) as any)
      const tx = await svc.getTransactionById('tx-42')
      expect(tx?.id).toBe('tx-42')
    })

    it('returns null when no match exists', async () => {
      vi.mocked(db.select).mockReturnValueOnce(q([]) as any)
      expect(await svc.getTransactionById('missing')).toBeNull()
    })
  })

  // ── getTotalBalance (derived from getAccounts → live balances) ────────────────

  describe('getTotalBalance', () => {
    it('sums balances across all accounts', async () => {
      vi.mocked(db.select).mockReturnValue(
        q([bankRow({ id: 'a1' }), bankRow({ id: 'a2' }), bankRow({ id: 'a3' })]) as any,
      )
      mockBankApi.getByIban
        .mockResolvedValueOnce(live({ balance: 1000 }))
        .mockResolvedValueOnce(live({ balance: 2500 }))
        .mockResolvedValueOnce(live({ balance: 500 }))
      expect(await svc.getTotalBalance()).toBe(4000)
    })

    it('returns 0 when no accounts exist', async () => {
      vi.mocked(db.select).mockReturnValue(q([]) as any)
      expect(await svc.getTotalBalance()).toBe(0)
    })

    it('handles negative balances (overdraft)', async () => {
      vi.mocked(db.select).mockReturnValue(q([bankRow({ id: 'a1' }), bankRow({ id: 'a2' })]) as any)
      mockBankApi.getByIban
        .mockResolvedValueOnce(live({ balance: 3000 }))
        .mockResolvedValueOnce(live({ balance: -500 }))
      expect(await svc.getTotalBalance()).toBe(2500)
    })
  })

  // ── delete ───────────────────────────────────────────────────────────────────

  describe('delete', () => {
    it('issues two delete calls (transactions then account)', async () => {
      vi.mocked(db.delete).mockReturnValue(q() as any)
      await svc.delete('acct-1')
      expect(vi.mocked(db.delete)).toHaveBeenCalledTimes(2)
    })
  })

  // ── sync ─────────────────────────────────────────────────────────────────────

  describe('sync', () => {
    it('returns transactions when the session is healthy', async () => {
      vi.mocked(db.select)
        .mockReturnValueOnce(q([txRow()]) as any)
        .mockReturnValueOnce(q([]) as any)
      const result = await svc.sync('acct-1')
      expect(result).toHaveLength(1)
    })

    it('throws AUTH_ERROR once the session has been expired', async () => {
      vi.mocked(db.select).mockReturnValueOnce(q([{ id: 'acct-1' }]) as any) // expireSession ownership lookup
      await svc.expireSession('acct-1')
      await expect(svc.sync('acct-1')).rejects.toThrow(/AUTH_ERROR/)
    })
  })
})

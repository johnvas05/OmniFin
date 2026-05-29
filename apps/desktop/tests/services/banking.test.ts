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

// ── Row-builder helpers ───────────────────────────────────────────────────────

function bankRow(o: Record<string, unknown> = {}) {
  return {
    id: 'acct-1', bankName: 'Alpha Bank', iban: 'GR1601101250000000012300695',
    balance: 1000, currency: 'EUR', label: null, createdAt: new Date(),
    ...o,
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

// ── validateIbanChecksum (pure — no mocks needed) ─────────────────────────────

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
  let svc: DatabaseBankingService

  beforeEach(() => {
    vi.clearAllMocks()
    svc = new DatabaseBankingService()
  })

  // ── getAccounts ─────────────────────────────────────────────────────────────

  describe('getAccounts', () => {
    it('returns mapped accounts', async () => {
      vi.mocked(db.select).mockReturnValue(q([bankRow()]) as any)
      const result = await svc.getAccounts()
      expect(result).toHaveLength(1)
      expect(result[0]).toMatchObject({ bankName: 'Alpha Bank', balance: 1000 })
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

    it('returns empty array when no accounts exist', async () => {
      vi.mocked(db.select).mockReturnValue(q([]) as any)
      expect(await svc.getAccounts()).toEqual([])
    })

    it('returns multiple accounts in insertion order', async () => {
      const rows = [bankRow({ id: 'a1' }), bankRow({ id: 'a2' })]
      vi.mocked(db.select).mockReturnValue(q(rows) as any)
      const result = await svc.getAccounts()
      expect(result.map((r) => r.id)).toEqual(['a1', 'a2'])
    })
  })

  // ── connect ─────────────────────────────────────────────────────────────────

  describe('connect', () => {
    it('returns new account with the generated cuid', async () => {
      vi.mocked(db.insert).mockReturnValue(q() as any)
      const result = await svc.connect({ bankName: 'Eurobank', iban: 'GB29NWBK60161331926819', initialBalance: 2500 })
      expect(result.id).toBe('mock-cuid-001')
      expect(result.bankName).toBe('Eurobank')
      expect(result.balance).toBe(2500)
    })

    it('defaults balance to 0 when initialBalance is omitted', async () => {
      vi.mocked(db.insert).mockReturnValue(q() as any)
      const result = await svc.connect({ bankName: 'Test', iban: 'GB29NWBK60161331926819' })
      expect(result.balance).toBe(0)
    })

    it('defaults currency to EUR when not supplied', async () => {
      vi.mocked(db.insert).mockReturnValue(q() as any)
      const result = await svc.connect({ bankName: 'Test', iban: 'GB29NWBK60161331926819' })
      expect(result.currency).toBe('EUR')
    })

    it('passes explicit currency through', async () => {
      vi.mocked(db.insert).mockReturnValue(q() as any)
      const result = await svc.connect({ bankName: 'Test', iban: 'GB29NWBK60161331926819', currency: 'USD' })
      expect(result.currency).toBe('USD')
    })

    it('passes label through when supplied', async () => {
      vi.mocked(db.insert).mockReturnValue(q() as any)
      const result = await svc.connect({ bankName: 'Test', iban: 'GB29NWBK60161331926819', label: 'Main' })
      expect(result.label).toBe('Main')
    })

    it('label is undefined when omitted', async () => {
      vi.mocked(db.insert).mockReturnValue(q() as any)
      const result = await svc.connect({ bankName: 'Test', iban: 'GB29NWBK60161331926819' })
      expect(result.label).toBeUndefined()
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

  // ── getTotalBalance ──────────────────────────────────────────────────────────

  describe('getTotalBalance', () => {
    it('sums balances across all accounts', async () => {
      vi.mocked(db.select).mockReturnValue(
        q([{ balance: 1000 }, { balance: 2500 }, { balance: 500 }]) as any,
      )
      expect(await svc.getTotalBalance()).toBe(4000)
    })

    it('returns 0 when no accounts exist', async () => {
      vi.mocked(db.select).mockReturnValue(q([]) as any)
      expect(await svc.getTotalBalance()).toBe(0)
    })

    it('handles negative balances (overdraft)', async () => {
      vi.mocked(db.select).mockReturnValue(
        q([{ balance: 3000 }, { balance: -500 }]) as any,
      )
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
    it('calls db.update and then returns transactions', async () => {
      vi.mocked(db.update).mockReturnValue(q() as any)
      vi.mocked(db.select)
        .mockReturnValueOnce(q([txRow()]) as any)
        .mockReturnValueOnce(q([]) as any)
      const result = await svc.sync('acct-1')
      expect(vi.mocked(db.update)).toHaveBeenCalledTimes(1)
      expect(result).toHaveLength(1)
    })
  })
})

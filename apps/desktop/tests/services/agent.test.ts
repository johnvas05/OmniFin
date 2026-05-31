import { describe, it, expect, vi, beforeEach } from 'vitest'

// ── Mock the database BEFORE importing the service ────────────────────────────
// agent.ts imports `db` from ../database, whose module-load asserts DB_* env vars.
// Mocking it keeps these unit tests hermetic (no MySQL, no env required).
vi.mock('../../src/main/database', () => ({
  db: {
    select:  vi.fn(),
    insert:  vi.fn(),
    update:  vi.fn(),
    delete:  vi.fn(),
    execute: vi.fn(),
  },
}))

vi.mock('@paralleldrive/cuid2', () => ({ createId: vi.fn(() => 'agent-id-1') }))

// ── Mock the OpenAI SDK (the agent now talks to OpenRouter via the openai pkg) ──
const { createMock, OpenAIMock } = vi.hoisted(() => {
  const createMock = vi.fn()
  // Regular function so `new OpenAI()` works as a constructor.
  // eslint-disable-next-line prefer-arrow-callback
  const OpenAIMock = vi.fn(function (this: { chat: { completions: { create: typeof createMock } } }) {
    this.chat = { completions: { create: createMock } }
  })
  return { createMock, OpenAIMock }
})

vi.mock('openai', () => ({ default: OpenAIMock }))

import { AgentService, MockAgentService } from '../../src/main/services/agent'
import { db } from '../../src/main/database'

// ── Drizzle chain stub ────────────────────────────────────────────────────────
function q(result: unknown = []) {
  const chain: any = {}
  for (const m of ['from', 'where', 'orderBy', 'limit', 'set', 'values', 'innerJoin', 'leftJoin']) {
    chain[m] = vi.fn().mockReturnValue(chain)
  }
  chain.then = (resolve: (v: unknown) => unknown, reject?: (e: unknown) => unknown) =>
    Promise.resolve(result).then(resolve, reject)
  return chain
}

// ── OpenAI completion builders ────────────────────────────────────────────────
function toolResp(input: Record<string, unknown>, name = 'extract_financial_entity') {
  return {
    choices: [{ message: { tool_calls: [{ id: 'call-1', type: 'function', function: { name, arguments: JSON.stringify(input) } }] } }],
  }
}
function bulkToolResp(transactions: unknown[]) {
  return toolResp({ transactions } as Record<string, unknown>, 'extract_cash_transactions')
}
function textResp(text: string) {
  return { choices: [{ message: { content: text } }] }
}

// ─────────────────────────────────────────────────────────────────────────────

describe('AgentService', () => {
  const auth = { requireUserId: vi.fn(() => 'user-1') } as any
  let svc: AgentService

  beforeEach(() => {
    vi.clearAllMocks()
    auth.requireUserId.mockReturnValue('user-1')
    vi.mocked(db.select).mockReturnValue(q([]) as any)
    vi.mocked(db.insert).mockReturnValue(q() as any)
    vi.mocked(db.update).mockReturnValue(q() as any)
    vi.mocked(db.delete).mockReturnValue(q() as any)
    vi.mocked(db.execute as any).mockResolvedValue([{ total: 0 }])
    svc = new AgentService('test-api-key', auth)
  })

  it('instantiates the OpenAI client against OpenRouter with the provided key', () => {
    expect(OpenAIMock).toHaveBeenCalledWith(
      expect.objectContaining({ apiKey: 'test-api-key', baseURL: 'https://openrouter.ai/api/v1' }),
    )
  })

  // ── process() — clarification branch ──────────────────────────────────────────
  describe('process() — clarification', () => {
    it('asks for the amount when an expense has none', async () => {
      createMock.mockResolvedValueOnce(toolResp({ entityType: 'expense' })) // no amount
      const result = await svc.process({ action: 'ADD', entityType: 'expense', userInput: 'I bought coffee' })
      expect(result.type).toBe('clarification_needed')
      expect((result as any).missing).toContain('amount')
    })
  })

  // ── process() — extraction failure branch ─────────────────────────────────────
  describe('process() — extraction failure', () => {
    it('returns an error when the model produces no usable output', async () => {
      createMock
        .mockRejectedValueOnce(new Error('tools unsupported')) // tool-call path throws
        .mockResolvedValueOnce(textResp('I cannot help with that — no JSON here.')) // fallback, no JSON
      const result = await svc.process({ action: 'ADD', entityType: 'expense', userInput: 'gibberish' })
      expect(result.type).toBe('error')
      expect(result.message).toMatch(/extraction failed/i)
    })
  })

  // ── process() — happy path ────────────────────────────────────────────────────
  describe('process() — happy path', () => {
    it('persists the entity and returns success with advice + filtered data', async () => {
      createMock
        .mockResolvedValueOnce(toolResp({ entityType: 'expense', amount: 45, merchant: 'Starbucks', currency: 'EUR' }))
        .mockResolvedValueOnce(textResp('Consider reducing coffee spending.'))
      const result = await svc.process({ action: 'ADD', entityType: 'expense', userInput: 'I spent 45 at Starbucks' })
      expect(result.type).toBe('success')
      expect(result.message).toBe('Consider reducing coffee spending.')
      expect(result.data).toMatchObject({ amount: 45, merchant: 'Starbucks', _persisted: true })
    })

    it('calls the LLM twice (extraction + advice) on the happy path', async () => {
      createMock
        .mockResolvedValueOnce(toolResp({ entityType: 'income', amount: 1000, merchant: 'Salary' }))
        .mockResolvedValueOnce(textResp('Nice — set some aside.'))
      await svc.process({ action: 'ADD', entityType: 'income', userInput: 'got paid 1000' })
      expect(createMock).toHaveBeenCalledTimes(2)
    })
  })

  // ── processBulkCash() — empty branch ──────────────────────────────────────────
  describe('processBulkCash()', () => {
    it('errors when no transactions can be extracted', async () => {
      createMock.mockResolvedValueOnce(bulkToolResp([]))
      const result = await svc.processBulkCash({ userInput: 'nothing parseable' })
      expect(result.type).toBe('error')
      expect(result.message).toMatch(/could not find any transactions/i)
    })

    it('persists positive-amount transactions and reports the count', async () => {
      createMock.mockResolvedValueOnce(bulkToolResp([
        { type: 'expense', amount: 3,  description: 'coffee' },
        { type: 'expense', amount: 0,  description: 'free sample' }, // filtered out (amount <= 0)
        { type: 'income',  amount: 12, description: 'refund' },
      ]))
      const result = await svc.processBulkCash({ userInput: 'coffee 3, refund 12' })
      expect(result.type).toBe('success')
      expect((result.data as any).count).toBe(2)
    })
  })

  // ── advise() ──────────────────────────────────────────────────────────────────
  describe('advise()', () => {
    it('returns an error when the non-liquid asset is not found', async () => {
      vi.mocked(db.select).mockReturnValue(q([]) as any)
      const result = await svc.advise({ assetKind: 'non_liquid', assetId: 'missing' })
      expect(result.type).toBe('error')
      expect(result.message).toMatch(/asset not found/i)
      expect(createMock).not.toHaveBeenCalled()
    })

    it('returns advice for an existing non-liquid asset', async () => {
      vi.mocked(db.select)
        .mockReturnValueOnce(q([{ name: 'Rolex', category: 'Watch', estimatedValue: 5000, purchasePrice: null, purchaseDate: null }]) as any)
        .mockReturnValue(q([]) as any) // buildUserContext selects
      createMock.mockResolvedValueOnce(textResp('Hold it; it is a small share of your net worth.'))
      const result = await svc.advise({ assetKind: 'non_liquid', assetId: 'a1' })
      expect(result.type).toBe('success')
      expect(result.message).toMatch(/hold it/i)
      expect((result.data as any)._asset).toBe('Rolex')
    })

    it('returns an error when the model yields empty advice', async () => {
      vi.mocked(db.select)
        .mockReturnValueOnce(q([{ name: 'Gold', category: 'Metal', estimatedValue: 100, purchasePrice: null, purchaseDate: null }]) as any)
        .mockReturnValue(q([]) as any)
      createMock.mockResolvedValueOnce(textResp('')) // blank advice
      const result = await svc.advise({ assetKind: 'non_liquid', assetId: 'a1' })
      expect(result.type).toBe('error')
      expect(result.message).toMatch(/no advice/i)
    })
  })
})

// ── MockAgentService (no API key — canned responses, no LLM/DB) ────────────────
describe('MockAgentService', () => {
  const svc = new MockAgentService()

  it('process() returns a canned success response echoing the action', async () => {
    const r = await svc.process({ action: 'ADD', entityType: 'expense', userInput: 'coffee' })
    expect(r.type).toBe('success')
    expect(r.message).toMatch(/\[Mock\]/)
    expect(r.data).toMatchObject({ entityType: 'expense', _persisted: false })
  })

  it('advise() distinguishes investment vs asset wording', async () => {
    const inv = await svc.advise({ assetKind: 'investment', assetId: 'x' })
    expect(inv.message).toMatch(/investment/i)
    const asset = await svc.advise({ assetKind: 'non_liquid', assetId: 'y' })
    expect(asset.message).toMatch(/asset/i)
  })

  it('processBulkCash() returns an empty canned batch', async () => {
    const r = await svc.processBulkCash({ userInput: 'coffee 3, lunch 12' })
    expect(r.type).toBe('success')
    expect((r.data as any).count).toBe(0)
  })
})

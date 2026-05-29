import { describe, it, expect, vi, beforeEach } from 'vitest'
import { AgentService, MockAgentService } from '../../src/main/services/agent'

// ── Mock @anthropic-ai/sdk ────────────────────────────────────────────────────
const { createMsgMock, AnthropicMock } = vi.hoisted(() => {
  const createMsgMock = vi.fn()
  // Must use a regular function (not arrow) so `new Anthropic()` works as a constructor
  // eslint-disable-next-line prefer-arrow-callback
  const AnthropicMock = vi.fn(function (this: { messages: { create: typeof createMsgMock } }) {
    this.messages = { create: createMsgMock }
  })
  return { createMsgMock, AnthropicMock }
})

vi.mock('@anthropic-ai/sdk', () => ({ default: AnthropicMock }))

// ── Helpers ───────────────────────────────────────────────────────────────────
function makeToolUseResponse(input: Record<string, unknown>) {
  return {
    content: [
      { type: 'tool_use', id: 'call-1', name: 'extract_financial_entity', input },
    ],
  }
}

function makeTextResponse(text: string) {
  return { content: [{ type: 'text', text }] }
}

// ─────────────────────────────────────────────────────────────────────────────

describe('AgentService', () => {
  let svc: AgentService

  beforeEach(() => {
    vi.clearAllMocks()
    svc = new AgentService('test-api-key')
  })

  it('instantiates Anthropic with the provided API key', () => {
    expect(AnthropicMock).toHaveBeenCalledWith({ apiKey: 'test-api-key' })
  })

  // ── Successful flow ──────────────────────────────────────────────────────────
  describe('process() — happy path', () => {
    it('returns success with extracted entity and advice text', async () => {
      const entity = { entityType: 'transaction', amount: 45, merchant: 'Starbucks', currency: 'EUR' }
      createMsgMock
        .mockResolvedValueOnce(makeToolUseResponse(entity))   // extraction call
        .mockResolvedValueOnce(makeTextResponse('Consider reducing coffee spending.'))  // advice call

      const result = await svc.process({ action: 'ADD', entityType: 'transaction', userInput: 'I spent 45 at Starbucks' })

      expect(result.type).toBe('success')
      expect(result.message).toBe('Consider reducing coffee spending.')
      expect(result.data).toMatchObject({ entityType: 'transaction', amount: 45, merchant: 'Starbucks' })
    })

    it('calls Anthropic messages.create twice (extraction + advice)', async () => {
      createMsgMock
        .mockResolvedValueOnce(makeToolUseResponse({ entityType: 'goal', name: 'Vacation' }))
        .mockResolvedValueOnce(makeTextResponse('Good savings habit.'))

      await svc.process({ action: 'ADD', entityType: 'goal', userInput: 'Save for vacation' })
      expect(createMsgMock).toHaveBeenCalledTimes(2)
    })

    it('uses a fallback success message when advice response has no text block', async () => {
      createMsgMock
        .mockResolvedValueOnce(makeToolUseResponse({ entityType: 'transaction', amount: 10, merchant: 'Shop' }))
        .mockResolvedValueOnce({ content: [{ type: 'tool_use', id: 'x', name: 'y', input: {} }] })

      const result = await svc.process({ action: 'ADD', entityType: 'transaction', userInput: 'bought something' })
      expect(result.type).toBe('success')
      expect(result.message).toContain('ADD recorded successfully')
    })
  })

  // ── Extraction failure ────────────────────────────────────────────────────────
  describe('process() — extraction failure', () => {
    it('returns error when extraction produces no tool_use block', async () => {
      createMsgMock.mockResolvedValueOnce(makeTextResponse('I could not understand that.'))

      const result = await svc.process({ action: 'ADD', entityType: 'transaction', userInput: 'blah' })
      expect(result.type).toBe('error')
      expect(result.message).toContain('Entity extraction produced no tool call')
    })

    it('returns error when Anthropic API throws during extraction', async () => {
      createMsgMock.mockRejectedValueOnce(new Error('rate limit exceeded'))

      const result = await svc.process({ action: 'ADD', entityType: 'transaction', userInput: 'test' })
      expect(result.type).toBe('error')
      expect(result.message).toContain('rate limit exceeded')
    })

    it('returns error with stringified message for non-Error throws', async () => {
      createMsgMock.mockRejectedValueOnce('network error')

      const result = await svc.process({ action: 'ADD', entityType: 'transaction', userInput: 'test' })
      expect(result.type).toBe('error')
      expect(result.message).toContain('network error')
    })
  })

  // ── Clarification needed ──────────────────────────────────────────────────────
  describe('process() — clarification_needed', () => {
    it('returns clarification_needed when transaction is missing amount', async () => {
      createMsgMock.mockResolvedValueOnce(
        makeToolUseResponse({ entityType: 'transaction', amount: null, merchant: 'Cafe' }),
      )

      const result = await svc.process({ action: 'ADD', entityType: 'transaction', userInput: 'bought coffee' })
      expect(result.type).toBe('clarification_needed')
      expect(result.missing).toContain('amount')
    })

    it('returns clarification_needed when transaction is missing merchant', async () => {
      createMsgMock.mockResolvedValueOnce(
        makeToolUseResponse({ entityType: 'transaction', amount: 20, merchant: null }),
      )

      const result = await svc.process({ action: 'ADD', entityType: 'transaction', userInput: 'spent 20' })
      expect(result.type).toBe('clarification_needed')
      expect(result.missing).toContain('merchant')
    })

    it('lists all missing fields when both amount and merchant are absent', async () => {
      createMsgMock.mockResolvedValueOnce(
        makeToolUseResponse({ entityType: 'transaction', amount: null, merchant: null }),
      )

      const result = await svc.process({ action: 'ADD', entityType: 'transaction', userInput: 'something' })
      expect(result.type).toBe('clarification_needed')
      expect(result.missing).toContain('amount')
      expect(result.missing).toContain('merchant')
    })

    it('does NOT require amount/merchant for non-transaction entity types', async () => {
      createMsgMock
        .mockResolvedValueOnce(makeToolUseResponse({ entityType: 'goal', amount: null, merchant: null }))
        .mockResolvedValueOnce(makeTextResponse('Good goal.'))

      const result = await svc.process({ action: 'ADD', entityType: 'goal', userInput: 'create a savings goal' })
      expect(result.type).toBe('success')
    })
  })

  // ── Advice failure silently ignored ──────────────────────────────────────────
  describe('process() — advice API failure', () => {
    it('still returns success even when advice call throws', async () => {
      createMsgMock
        .mockResolvedValueOnce(makeToolUseResponse({ entityType: 'transaction', amount: 50, merchant: 'Gym' }))
        .mockRejectedValueOnce(new Error('advice timeout'))

      const result = await svc.process({ action: 'ADD', entityType: 'transaction', userInput: 'gym membership' })
      expect(result.type).toBe('success')
      // Falls back to default message
      expect(result.message).toContain('ADD recorded successfully')
    })
  })
})

// ── MockAgentService ──────────────────────────────────────────────────────────
describe('MockAgentService', () => {
  it('always returns success with a mock message', async () => {
    const mock = new MockAgentService()
    const result = await mock.process({ action: 'ADD', entityType: 'transaction', userInput: 'buy coffee' })
    expect(result.type).toBe('success')
    expect(result.message).toContain('[Mock]')
  })

  it('echoes entityType in the response data', async () => {
    const mock = new MockAgentService()
    const result = await mock.process({ action: 'DELETE', entityType: 'goal', userInput: 'remove vacation goal' })
    expect((result.data as Record<string, unknown>)?.entityType).toBe('goal')
  })
})

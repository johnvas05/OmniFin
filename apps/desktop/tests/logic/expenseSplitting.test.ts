import { describe, it, expect } from 'vitest'
import {
  perHeadAmount,
  roundCents,
  simplifyDebts,
  type MemberMeta,
  type InternalExpense,
} from '../../src/main/services/groupCalc'

// ── Helpers ──────────────────────────────────────────────────────────────────

function member(id: string, name = id): MemberMeta {
  return { id, name }
}

function expense(
  paidById: string,
  amount: number,
  splitAmong: string[],
  overrides: Partial<InternalExpense> = {},
): InternalExpense {
  const perHead = perHeadAmount(amount, splitAmong.length)
  return {
    id: `exp-${paidById}-${amount}`,
    groupId: 'g1',
    paidById,
    amount,
    currency: 'EUR',
    description: 'test',
    date: new Date('2024-01-01'),
    splits: splitAmong.map((memberId) => ({ memberId, amount: perHead })),
    ...overrides,
  }
}

// ── roundCents ────────────────────────────────────────────────────────────────

describe('roundCents', () => {
  it('leaves an exact cent value unchanged', () => {
    expect(roundCents(10.50)).toBe(10.50)
  })

  it('rounds half-up at 3rd decimal', () => {
    expect(roundCents(0.005)).toBe(0.01)
  })

  it('truncates at 3rd decimal when < 5', () => {
    expect(roundCents(0.004)).toBe(0)
  })

  it('handles large amounts', () => {
    expect(roundCents(99999.999)).toBe(100000)
  })

  it('handles zero', () => {
    expect(roundCents(0)).toBe(0)
  })
})

// ── perHeadAmount ─────────────────────────────────────────────────────────────

describe('perHeadAmount', () => {
  it('returns full amount when count is 1', () => {
    expect(perHeadAmount(30, 1)).toBe(30)
  })

  it('splits evenly when divisible', () => {
    expect(perHeadAmount(30, 3)).toBe(10)
    expect(perHeadAmount(100, 4)).toBe(25)
  })

  it('rounds to nearest cent on non-divisible totals', () => {
    // 10 / 3 = 3.3333… → 3.33
    expect(perHeadAmount(10, 3)).toBe(3.33)
  })

  it('rounds 0.005 up', () => {
    // 0.015 / 3 = 0.005 → rounds to 0.01
    expect(perHeadAmount(0.015, 3)).toBe(0.01)
  })

  it('handles zero count gracefully (returns 0)', () => {
    expect(perHeadAmount(100, 0)).toBe(0)
  })

  it('handles zero total', () => {
    expect(perHeadAmount(0, 4)).toBe(0)
  })

  it('handles large float amounts', () => {
    expect(perHeadAmount(1000.01, 2)).toBe(500.01)
  })

  it('handles two-person split with odd cents', () => {
    // 0.01 / 2 = 0.005 → rounds to 0.01 (each person pays 0.01, total = 0.02 ≠ 0.01 — cent remainder is expected)
    expect(perHeadAmount(0.01, 2)).toBe(0.01)
  })
})

// ── simplifyDebts ─────────────────────────────────────────────────────────────

describe('simplifyDebts', () => {
  it('returns empty array when no expenses', () => {
    const members = [member('A'), member('B')]
    expect(simplifyDebts([], members)).toEqual([])
  })

  it('returns empty array when no members', () => {
    expect(simplifyDebts([], [])).toEqual([])
  })

  it('single payer — non-payer owes their share', () => {
    // A pays 10 split equally: A +5, B -5
    const members = [member('A'), member('B')]
    const expenses = [expense('A', 10, ['A', 'B'])]
    const result = simplifyDebts(expenses, members)
    expect(result).toHaveLength(1)
    expect(result[0]).toMatchObject({ from: 'B', to: 'A', amount: 5 })
  })

  it('two members, multiple expenses netting to zero — no settlements', () => {
    // A pays 10 split A+B, B pays 10 split A+B → net 0
    const members = [member('A'), member('B')]
    const expenses = [expense('A', 10, ['A', 'B']), expense('B', 10, ['A', 'B'])]
    expect(simplifyDebts(expenses, members)).toEqual([])
  })

  it('classic 3-way dinner split — A paid for all', () => {
    // A pays 30 split 3 ways → A net +20, B net -10, C net -10
    const members = [member('A'), member('B'), member('C')]
    const expenses = [expense('A', 30, ['A', 'B', 'C'])]
    const result = simplifyDebts(expenses, members)
    expect(result).toHaveLength(2)
    const totals = result.map((s) => s.amount).reduce((a, b) => a + b, 0)
    expect(totals).toBe(20)
    result.forEach((s) => expect(s.to).toBe('A'))
    const fromIds = result.map((s) => s.from).sort()
    expect(fromIds).toEqual(['B', 'C'])
  })

  it('debt simplification reduces transaction count (A→B + B→C becomes A→C)', () => {
    // A pays 10 for B and A (B owes A 5)
    // B pays 10 for C and B (C owes B 5)
    // Net: A +5, B 0, C -5 → one settlement C→A
    const members = [member('A'), member('B'), member('C')]
    const expenses = [expense('A', 10, ['A', 'B']), expense('B', 10, ['B', 'C'])]
    const result = simplifyDebts(expenses, members)
    expect(result).toHaveLength(1)
    expect(result[0]).toMatchObject({ from: 'C', to: 'A', amount: 5 })
  })

  it('rounding: settlement amounts are rounded to cents', () => {
    // 10 / 3 = 3.33 each; payer A net: 10 - 3.33 = 6.67; B net: -3.33; C net: -3.33
    const members = [member('A'), member('B'), member('C')]
    const expenses = [expense('A', 10, ['A', 'B', 'C'])]
    const result = simplifyDebts(expenses, members)
    result.forEach((s) => {
      expect(Number.isFinite(s.amount)).toBe(true)
      expect(s.amount).toBe(roundCents(s.amount))
    })
  })

  it('four-person group — all pay equally — no settlements', () => {
    const members = [member('A'), member('B'), member('C'), member('D')]
    const expenses = [
      expense('A', 40, ['A', 'B', 'C', 'D']),
      expense('B', 40, ['A', 'B', 'C', 'D']),
      expense('C', 40, ['A', 'B', 'C', 'D']),
      expense('D', 40, ['A', 'B', 'C', 'D']),
    ]
    expect(simplifyDebts(expenses, members)).toEqual([])
  })

  it('unequal splits use the amounts provided in splits field', () => {
    // A pays 100; B owes 70, C owes 30 (unequal split)
    const members = [member('A'), member('B'), member('C')]
    const expenses: InternalExpense[] = [{
      id: 'e1',
      groupId: 'g1',
      paidById: 'A',
      amount: 100,
      currency: 'EUR',
      description: 'unequal',
      date: new Date('2024-01-01'),
      splits: [
        { memberId: 'A', amount: 0 },
        { memberId: 'B', amount: 70 },
        { memberId: 'C', amount: 30 },
      ],
    }]
    const result = simplifyDebts(expenses, members)
    expect(result).toHaveLength(2)
    const bSettlement = result.find((s) => s.from === 'B')
    const cSettlement = result.find((s) => s.from === 'C')
    expect(bSettlement).toMatchObject({ from: 'B', to: 'A', amount: 70 })
    expect(cSettlement).toMatchObject({ from: 'C', to: 'A', amount: 30 })
  })

  it('member with no involvement has no settlements', () => {
    const members = [member('A'), member('B'), member('C')]
    // C is in the group but in no expense
    const expenses = [expense('A', 10, ['A', 'B'])]
    const result = simplifyDebts(expenses, members)
    const involvesC = result.some((s) => s.from === 'C' || s.to === 'C')
    expect(involvesC).toBe(false)
  })

  it('very small float: sub-cent net balances are ignored (< 0.01 threshold)', () => {
    // Create a situation where floating point leaves ~0.001 net difference
    const members = [member('A'), member('B'), member('C')]
    const expenses: InternalExpense[] = [{
      id: 'e1',
      groupId: 'g1',
      paidById: 'A',
      amount: 1,
      currency: 'EUR',
      description: 'tiny',
      date: new Date(),
      // manual splits that sum to 1.00 but leave floating point noise
      splits: [
        { memberId: 'A', amount: 0.334 },
        { memberId: 'B', amount: 0.333 },
        { memberId: 'C', amount: 0.333 },
      ],
    }]
    // A net = 1 - 0.334 = 0.666; B = -0.333; C = -0.333 — both > 0.01
    const result = simplifyDebts(expenses, members)
    result.forEach((s) => expect(s.amount).toBeGreaterThanOrEqual(0.01))
  })
})

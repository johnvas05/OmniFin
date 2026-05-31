export interface MemberMeta { id: string; name: string }

export interface ExpenseSplit { memberId: string; amount: number }

export interface InternalExpense {
  id: string
  groupId: string
  paidById: string
  amount: number
  currency: string
  description: string
  date: Date
  transactionId?: string
  splits: ExpenseSplit[]
}

export interface Settlement { from: string; to: string; amount: number }

/** Round to nearest cent. */
export function roundCents(value: number): number {
  return Math.round(value * 100) / 100
}

/** Per-head share of a total, rounded to cents. */
export function perHeadAmount(total: number, count: number): number {
  if (count <= 0) return 0
  return roundCents(total / count)
}

/**
 * Greedy debt-simplification: O(n log n), minimises number of transactions.
 * Exported for unit testing — groups.ts delegates to this function.
 */
export function simplifyDebts(
  expenses: InternalExpense[],
  members: MemberMeta[],
): Settlement[] {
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

  const settlements: Settlement[] = []
  let i = 0
  let j = 0

  while (i < creditors.length && j < debtors.length) {
    const cred = creditors[i]!
    const debt = debtors[j]!
    const amount = roundCents(Math.min(cred.amount, debt.amount))

    settlements.push({ from: debt.id, to: cred.id, amount })
    cred.amount -= amount
    debt.amount -= amount

    if (cred.amount < 0.01) i++
    if (debt.amount < 0.01) j++
  }

  return settlements
}

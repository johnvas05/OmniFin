import type { Group, GroupExpense, GroupMember, CreateGroupInput, AddExpenseInput, MemberBalance } from '../../shared/schema'

export interface GroupService {
  create(input: CreateGroupInput): Promise<Group>
  list(): Promise<Group[]>
  addMember(groupId: string, name: string, isDummy: boolean): Promise<void>
  addExpense(input: AddExpenseInput): Promise<GroupExpense>
  getBalances(groupId: string): Promise<MemberBalance[]>
  getMembers(groupId: string): Promise<GroupMember[]>
  getExpenses(groupId: string): Promise<GroupExpense[]>
  deleteGroup(groupId: string): Promise<void>
  linkTransaction(groupId: string, transactionId: string, memberIds: string[]): Promise<GroupExpense>
}

interface MemberMeta { id: string; name: string; isDummy: boolean }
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
export function simplifyDebts(
  expenses: InternalExpense[],
  members:  MemberMeta[]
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

// ── Seeded data for development ─────────────────────────────────────────────
function createSeededData() {
  const groups: Group[] = [
    { id: 'g-rent', name: 'Apartment Rent', description: 'Monthly shared rent and utilities' },
    { id: 'g-trip', name: 'Crete Trip 2025', description: 'Summer holiday expenses' },
  ]

  const members = new Map<string, MemberMeta[]>([
    ['g-rent', [
      { id: 'm-alice', name: 'Alice', isDummy: false },
      { id: 'm-bob', name: 'Bob', isDummy: false },
      { id: 'm-carol', name: 'Carol', isDummy: true },
    ]],
    ['g-trip', [
      { id: 'm-alice2', name: 'Alice', isDummy: false },
      { id: 'm-dimitris', name: 'Dimitris', isDummy: false },
      { id: 'm-elena', name: 'Elena', isDummy: false },
    ]],
  ])

  const expenses = new Map<string, InternalExpense[]>([
    ['g-rent', [
      {
        id: 'e-rent1', groupId: 'g-rent', paidById: 'm-alice',
        amount: 900, currency: 'EUR', description: 'May rent',
        date: new Date('2025-05-01'),
        splits: [
          { memberId: 'm-alice', amount: 300 },
          { memberId: 'm-bob', amount: 300 },
          { memberId: 'm-carol', amount: 300 },
        ],
      },
      {
        id: 'e-util1', groupId: 'g-rent', paidById: 'm-bob',
        amount: 120, currency: 'EUR', description: 'Electricity bill',
        date: new Date('2025-05-10'),
        splits: [
          { memberId: 'm-alice', amount: 40 },
          { memberId: 'm-bob', amount: 40 },
          { memberId: 'm-carol', amount: 40 },
        ],
      },
    ]],
    ['g-trip', [
      {
        id: 'e-hotel', groupId: 'g-trip', paidById: 'm-dimitris',
        amount: 450, currency: 'EUR', description: 'Hotel (3 nights)',
        date: new Date('2025-07-15'),
        splits: [
          { memberId: 'm-alice2', amount: 150 },
          { memberId: 'm-dimitris', amount: 150 },
          { memberId: 'm-elena', amount: 150 },
        ],
      },
      {
        id: 'e-dinner', groupId: 'g-trip', paidById: 'm-elena',
        amount: 90, currency: 'EUR', description: 'Dinner at taverna',
        date: new Date('2025-07-16'),
        splits: [
          { memberId: 'm-alice2', amount: 30 },
          { memberId: 'm-dimitris', amount: 30 },
          { memberId: 'm-elena', amount: 30 },
        ],
      },
      {
        id: 'e-fuel', groupId: 'g-trip', paidById: 'm-alice2',
        amount: 75, currency: 'EUR', description: 'Gas for rental car',
        date: new Date('2025-07-17'),
        splits: [
          { memberId: 'm-alice2', amount: 25 },
          { memberId: 'm-dimitris', amount: 25 },
          { memberId: 'm-elena', amount: 25 },
        ],
      },
    ]],
  ])

  return { groups, members, expenses }
}

export class MockGroupService implements GroupService {
  private groups:   Group[]
  private members:  Map<string, MemberMeta[]>
  private expenses: Map<string, InternalExpense[]>

  constructor() {
    const seeded = createSeededData()
    this.groups   = seeded.groups
    this.members  = seeded.members
    this.expenses = seeded.expenses
  }

  async create(input: CreateGroupInput): Promise<Group> {
    const g: Group = { id: `g${Date.now()}`, name: input.name, description: input.description }
    this.groups.push(g)
    this.members.set(g.id, [])
    this.expenses.set(g.id, [])
    return g
  }

  async list(): Promise<Group[]> { return this.groups }

  async addMember(groupId: string, name: string, isDummy: boolean): Promise<void> {
    const list = this.members.get(groupId) ?? []
    list.push({ id: `m${Date.now()}`, name, isDummy })
    this.members.set(groupId, list)
  }

  async getMembers(groupId: string): Promise<GroupMember[]> {
    const list = this.members.get(groupId) ?? []
    return list.map((m) => ({
      id:      m.id,
      groupId,
      name:    m.name,
      userId:  null,
      isDummy: m.isDummy,
    }))
  }

  async getExpenses(groupId: string): Promise<GroupExpense[]> {
    const list = this.expenses.get(groupId) ?? []
    return list.map((e) => ({
      id:            e.id,
      groupId:       e.groupId,
      paidById:      e.paidById,
      amount:        e.amount,
      currency:      e.currency,
      description:   e.description,
      date:          e.date,
      transactionId: e.transactionId,
    }))
  }

  async deleteGroup(groupId: string): Promise<void> {
    this.groups = this.groups.filter((g) => g.id !== groupId)
    this.members.delete(groupId)
    this.expenses.delete(groupId)
  }

  async addExpense(input: AddExpenseInput): Promise<GroupExpense> {
    const perHead = Math.round((input.amount / input.splitAmong.length) * 100) / 100
    const splits  = input.splitAmong.map((memberId) => ({ memberId, amount: perHead }))
    const exp: InternalExpense = {
      id:            `e${Date.now()}`,
      groupId:       input.groupId,
      paidById:      input.paidById,
      amount:        input.amount,
      currency:      input.currency ?? 'EUR',
      description:   input.description,
      date:          input.date ?? new Date(),
      transactionId: input.transactionId,
      splits,
    }
    const list = this.expenses.get(input.groupId) ?? []
    list.push(exp)
    this.expenses.set(input.groupId, list)

    return {
      id:            exp.id,
      groupId:       exp.groupId,
      paidById:      exp.paidById,
      amount:        exp.amount,
      currency:      exp.currency,
      description:   exp.description,
      date:          exp.date,
      transactionId: exp.transactionId,
    }
  }

  async getBalances(groupId: string): Promise<MemberBalance[]> {
    const members  = this.members.get(groupId) ?? []
    const expenses = this.expenses.get(groupId) ?? []
    const debts    = simplifyDebts(expenses, members)

    return members.map((m) => {
      const owes = debts
        .filter((d) => d.from === m.id)
        .map((d) => ({
          to:     d.to,
          toName: members.find((x) => x.id === d.to)?.name ?? d.to,
          amount: d.amount,
        }))
      const isOwed = debts
        .filter((d) => d.to === m.id)
        .map((d) => ({
          from:     d.from,
          fromName: members.find((x) => x.id === d.from)?.name ?? d.from,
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
    memberIds: string[]
  ): Promise<GroupExpense> {
    return this.addExpense({
      groupId,
      paidById:      memberIds[0] ?? '',
      amount:        0,
      currency:      'EUR',
      description:   'Linked transaction',
      splitAmong:    memberIds,
      transactionId,
    })
  }
}

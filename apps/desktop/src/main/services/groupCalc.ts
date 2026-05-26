import type { Group, GroupExpense, CreateGroupInput, AddExpenseInput, MemberBalance, GroupMember, GroupExpenseDetail } from '../../shared/schema'

export interface GroupService {
  create(input: CreateGroupInput): Promise<Group>
  list(): Promise<Group[]>
  addMember(groupId: string, name: string, isDummy: boolean): Promise<GroupMember>
  getMembers(groupId: string): Promise<GroupMember[]>
  addExpense(input: AddExpenseInput): Promise<GroupExpense>
  getExpensesDetail(groupId: string): Promise<GroupExpenseDetail[]>
  getBalances(groupId: string): Promise<MemberBalance[]>
  linkTransaction(groupId: string, transactionId: string, memberIds: string[]): Promise<GroupExpense>
}

export interface MemberMeta { id: string; name: string }
export interface InternalExpense {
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

export class MockGroupService implements GroupService {
  private groups:   Group[] = []
  private members:  Map<string, MemberMeta[]>  = new Map()
  private expenses: Map<string, InternalExpense[]> = new Map()

  async create(input: CreateGroupInput): Promise<Group> {
    const g: Group = { id: `g${Date.now()}`, name: input.name, description: input.description }
    this.groups.push(g)
    this.members.set(g.id, [])
    this.expenses.set(g.id, [])
    return g
  }

  async list(): Promise<Group[]> { return this.groups }

  async addMember(groupId: string, name: string, isDummy: boolean): Promise<GroupMember> {
    const list = this.members.get(groupId) ?? []
    const member: MemberMeta = { id: `m${Date.now()}`, name }
    list.push(member)
    this.members.set(groupId, list)
    return { id: member.id, name: member.name, isDummy }
  }

  async getMembers(groupId: string): Promise<GroupMember[]> {
    return (this.members.get(groupId) ?? []).map((m) => ({ id: m.id, name: m.name, isDummy: false }))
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

  async getExpensesDetail(groupId: string): Promise<GroupExpenseDetail[]> {
    const members  = this.members.get(groupId) ?? []
    const expenses = this.expenses.get(groupId) ?? []
    return expenses.map((exp) => ({
      id:            exp.id,
      groupId:       exp.groupId,
      paidById:      exp.paidById,
      paidByName:    members.find((m) => m.id === exp.paidById)?.name ?? exp.paidById,
      amount:        exp.amount,
      currency:      exp.currency,
      description:   exp.description,
      date:          exp.date,
      transactionId: exp.transactionId,
      splitAmong:    exp.splits.map((s) => ({
        memberId:   s.memberId,
        memberName: members.find((m) => m.id === s.memberId)?.name ?? s.memberId,
        amount:     s.amount,
      })),
    }))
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

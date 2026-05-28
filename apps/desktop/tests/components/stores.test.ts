/**
 * Layer 3 — Zustand store unit tests.
 * No mocks required: stores are pure in-memory state machines.
 */
import { describe, it, expect, beforeEach } from 'vitest'
import { useAccountStore } from '../../src/renderer/src/stores/accountStore'
import { useGoalStore }   from '../../src/renderer/src/stores/goalStore'
import { useGroupStore }  from '../../src/renderer/src/stores/groupStore'

// ── Helper: reset a Zustand store to its initial state ────────────────────────
function resetAccountStore() {
  useAccountStore.setState({
    accounts: [], selectedAccountId: null, totalBalance: 0, isLoading: false,
  })
}

function resetGoalStore() {
  useGoalStore.setState({
    goals: [], spending: {}, isLoading: false,
  })
}

function resetGroupStore() {
  useGroupStore.setState({
    groups: [], selectedGroupId: null, members: [], expenses: [], balances: [], isLoading: false,
  })
}

// ─────────────────────────────────────────────────────────────────────────────

describe('accountStore', () => {
  beforeEach(resetAccountStore)

  it('starts with empty accounts and zero balance', () => {
    const { accounts, totalBalance, isLoading, selectedAccountId } = useAccountStore.getState()
    expect(accounts).toEqual([])
    expect(totalBalance).toBe(0)
    expect(isLoading).toBe(false)
    expect(selectedAccountId).toBeNull()
  })

  it('setAccounts replaces the accounts array', () => {
    const accs = [
      { id: 'a1', bankName: 'Eurobank', iban: 'GR1234', balance: 1000, currency: 'EUR' },
      { id: 'a2', bankName: 'Alpha',    iban: 'GR5678', balance: 2000, currency: 'EUR' },
    ]
    useAccountStore.getState().setAccounts(accs)
    expect(useAccountStore.getState().accounts).toHaveLength(2)
    expect(useAccountStore.getState().accounts[0]!.bankName).toBe('Eurobank')
  })

  it('setAccounts with an empty array clears existing accounts', () => {
    useAccountStore.getState().setAccounts([{ id: 'a1', bankName: 'Bank', iban: 'X', balance: 0, currency: 'EUR' }])
    useAccountStore.getState().setAccounts([])
    expect(useAccountStore.getState().accounts).toHaveLength(0)
  })

  it('selectAccount sets selectedAccountId', () => {
    useAccountStore.getState().selectAccount('a1')
    expect(useAccountStore.getState().selectedAccountId).toBe('a1')
  })

  it('selectAccount(null) clears selection', () => {
    useAccountStore.getState().selectAccount('a1')
    useAccountStore.getState().selectAccount(null)
    expect(useAccountStore.getState().selectedAccountId).toBeNull()
  })

  it('setTotalBalance updates totalBalance', () => {
    useAccountStore.getState().setTotalBalance(4250.80)
    expect(useAccountStore.getState().totalBalance).toBeCloseTo(4250.80, 2)
  })

  it('setLoading toggles isLoading', () => {
    useAccountStore.getState().setLoading(true)
    expect(useAccountStore.getState().isLoading).toBe(true)
    useAccountStore.getState().setLoading(false)
    expect(useAccountStore.getState().isLoading).toBe(false)
  })
})

// ─────────────────────────────────────────────────────────────────────────────

describe('goalStore', () => {
  beforeEach(resetGoalStore)

  const savingsGoal = { type: 'savings' as const, id: 'g1', name: 'Emergency Fund', targetAmount: 5000, currentAmount: 1000 }
  const expenseGoal = { type: 'expense' as const, id: 'g2', name: 'Food Budget', limitAmount: 400, period: 'monthly' as const, notificationThreshold: 80 }

  it('starts with empty goals and no spending', () => {
    const state = useGoalStore.getState()
    expect(state.goals).toEqual([])
    expect(state.spending).toEqual({})
    expect(state.isLoading).toBe(false)
  })

  it('setGoals replaces all goals', () => {
    useGoalStore.getState().setGoals([savingsGoal, expenseGoal])
    expect(useGoalStore.getState().goals).toHaveLength(2)
  })

  it('addGoal appends to the goals array', () => {
    useGoalStore.getState().addGoal(savingsGoal)
    useGoalStore.getState().addGoal(expenseGoal)
    expect(useGoalStore.getState().goals).toHaveLength(2)
    expect(useGoalStore.getState().goals[1]!.id).toBe('g2')
  })

  it('removeGoal removes by id and leaves others intact', () => {
    useGoalStore.getState().setGoals([savingsGoal, expenseGoal])
    useGoalStore.getState().removeGoal('g1')
    const { goals } = useGoalStore.getState()
    expect(goals).toHaveLength(1)
    expect(goals[0]!.id).toBe('g2')
  })

  it('removeGoal is a no-op when id is not found', () => {
    useGoalStore.getState().setGoals([savingsGoal])
    useGoalStore.getState().removeGoal('does-not-exist')
    expect(useGoalStore.getState().goals).toHaveLength(1)
  })

  it('setSpending stores spending amount per goalId', () => {
    useGoalStore.getState().setSpending('g1', 247.50)
    useGoalStore.getState().setSpending('g2', 100)
    const { spending } = useGoalStore.getState()
    expect(spending['g1']).toBeCloseTo(247.50, 2)
    expect(spending['g2']).toBe(100)
  })

  it('setSpending updates an existing entry without affecting others', () => {
    useGoalStore.getState().setSpending('g1', 100)
    useGoalStore.getState().setSpending('g2', 50)
    useGoalStore.getState().setSpending('g1', 200)
    const { spending } = useGoalStore.getState()
    expect(spending['g1']).toBe(200)
    expect(spending['g2']).toBe(50)
  })

  it('setLoading toggles isLoading', () => {
    useGoalStore.getState().setLoading(true)
    expect(useGoalStore.getState().isLoading).toBe(true)
    useGoalStore.getState().setLoading(false)
    expect(useGoalStore.getState().isLoading).toBe(false)
  })
})

// ─────────────────────────────────────────────────────────────────────────────

describe('groupStore', () => {
  beforeEach(resetGroupStore)

  const grp  = { id: 'grp1', name: 'Roommates' }
  const mbr  = { id: 'm1',   name: 'Alice', isDummy: false }
  const bal: import('@shared/schema').MemberBalance = {
    memberId: 'm1', memberName: 'Alice',
    owes: [{ to: 'm2', toName: 'Bob', amount: 30 }],
    isOwed: [],
    netBalance: -30,
  }

  it('starts with all collections empty', () => {
    const state = useGroupStore.getState()
    expect(state.groups).toEqual([])
    expect(state.members).toEqual([])
    expect(state.expenses).toEqual([])
    expect(state.balances).toEqual([])
    expect(state.selectedGroupId).toBeNull()
  })

  it('setGroups replaces groups', () => {
    useGroupStore.getState().setGroups([grp])
    expect(useGroupStore.getState().groups[0]!.name).toBe('Roommates')
  })

  it('selectGroup sets selectedGroupId', () => {
    useGroupStore.getState().selectGroup('grp1')
    expect(useGroupStore.getState().selectedGroupId).toBe('grp1')
  })

  it('selectGroup(null) clears selection', () => {
    useGroupStore.getState().selectGroup('grp1')
    useGroupStore.getState().selectGroup(null)
    expect(useGroupStore.getState().selectedGroupId).toBeNull()
  })

  it('setMembers replaces members', () => {
    useGroupStore.getState().setMembers([mbr])
    expect(useGroupStore.getState().members).toHaveLength(1)
    expect(useGroupStore.getState().members[0]!.name).toBe('Alice')
  })

  it('setBalances stores member balance objects', () => {
    useGroupStore.getState().setBalances([bal])
    const stored = useGroupStore.getState().balances[0]!
    expect(stored.netBalance).toBe(-30)
    expect(stored.owes[0]!.amount).toBe(30)
  })

  it('setLoading toggles isLoading', () => {
    useGroupStore.getState().setLoading(true)
    expect(useGroupStore.getState().isLoading).toBe(true)
  })
})

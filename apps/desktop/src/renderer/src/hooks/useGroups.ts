import { useEffect, useCallback } from 'react'
import { useGroupStore } from '../stores/groupStore'
import type { CreateGroupInput, AddExpenseInput } from '@shared/schema'

export function useGroups() {
  const {
    groups, setGroups,
    selectedGroupId, selectGroup,
    members, setMembers,
    expenses, setExpenses,
    balances, setBalances,
    isLoading, setLoading,
  } = useGroupStore()

  // Load groups on mount
  useEffect(() => {
    setLoading(true)
    window.api['group:list']()
      .then((gs) => { setGroups(gs); setLoading(false) })
      .catch((err) => { console.error(err); setLoading(false) })
  }, [setGroups, setLoading])

  // Load group detail when selection changes
  const loadGroupDetail = useCallback(async (groupId: string) => {
    selectGroup(groupId)
    const [m, e, b] = await Promise.all([
      window.api['group:members'](groupId),
      window.api['group:expenses'](groupId),
      window.api['group:balances'](groupId),
    ])
    setMembers(m)
    setExpenses(e.map((ex) => ({ ...ex, date: new Date(ex.date as unknown as string) })))
    setBalances(b)
  }, [selectGroup, setMembers, setExpenses, setBalances])

  const createGroup = async (input: CreateGroupInput) => {
    const g = await window.api['group:create'](input)
    setGroups([...groups, g])
    return g
  }

  const deleteGroup = async (groupId: string) => {
    await window.api['group:delete'](groupId)
    setGroups(groups.filter((g) => g.id !== groupId))
    if (selectedGroupId === groupId) selectGroup(null)
  }

  const addMember = async (groupId: string, name: string, isDummy: boolean) => {
    await window.api['group:addMember'](groupId, name, isDummy)
    // Reload members + balances
    const [m, b] = await Promise.all([
      window.api['group:members'](groupId),
      window.api['group:balances'](groupId),
    ])
    setMembers(m)
    setBalances(b)
  }

  const addExpense = async (input: AddExpenseInput) => {
    const exp = await window.api['group:addExpense'](input)
    // Reload expenses + balances
    const [e, b] = await Promise.all([
      window.api['group:expenses'](input.groupId),
      window.api['group:balances'](input.groupId),
    ])
    setExpenses(e.map((ex) => ({ ...ex, date: new Date(ex.date as unknown as string) })))
    setBalances(b)
    return exp
  }

  const linkTransaction = async (groupId: string, transactionId: string, memberIds: string[]) => {
    const exp = await window.api['group:linkTransaction'](groupId, transactionId, memberIds)
    // Reload
    const [e, b] = await Promise.all([
      window.api['group:expenses'](groupId),
      window.api['group:balances'](groupId),
    ])
    setExpenses(e.map((ex) => ({ ...ex, date: new Date(ex.date as unknown as string) })))
    setBalances(b)
    return exp
  }

  return {
    groups, isLoading, selectedGroupId,
    members, expenses, balances,
    createGroup, deleteGroup,
    addMember, addExpense,
    loadGroupDetail, linkTransaction,
  }
}

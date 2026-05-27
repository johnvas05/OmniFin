import { useEffect } from 'react'
import { useGroupStore } from '../stores/groupStore'
import type { CreateGroupInput, AddExpenseInput } from '@shared/schema'

export function useGroups() {
  const {
    groups, setGroups,
    members, setMembers,
    expenses, setExpenses,
    balances, setBalances,
    isLoading, setLoading,
    selectedGroupId, selectGroup,
  } = useGroupStore()

  useEffect(() => {
    setLoading(true)
    window.api['group:list']()
      .then((gs) => { setGroups(gs); setLoading(false) })
      .catch((err) => { console.error(err); setLoading(false) })
  }, [setGroups, setLoading])

  const createGroup = async (input: CreateGroupInput) => {
    const g = await window.api['group:create'](input)
    setGroups([...groups, g])
    return g
  }

  const addMember = async (groupId: string, name: string) => {
    const m = await window.api['group:addMember'](groupId, name, true)
    setMembers([...members, m])
    return m
  }

  const removeMember = async (memberId: string) => {
    await window.api['group:removeMember'](memberId)
    if (selectedGroupId) {
      const [ms, exps, bs] = await Promise.all([
        window.api['group:getMembers'](selectedGroupId),
        window.api['group:getExpensesDetail'](selectedGroupId),
        window.api['group:balances'](selectedGroupId),
      ])
      setMembers(ms)
      setExpenses(exps)
      setBalances(bs)
    }
  }

  const loadGroup = async (groupId: string) => {
    selectGroup(groupId)
    const [ms, exps, bs] = await Promise.all([
      window.api['group:getMembers'](groupId),
      window.api['group:getExpensesDetail'](groupId),
      window.api['group:balances'](groupId),
    ])
    setMembers(ms)
    setExpenses(exps)
    setBalances(bs)
  }

  const addExpense = async (input: AddExpenseInput) => {
    const exp = await window.api['group:addExpense'](input)
    if (selectedGroupId) {
      const [exps, bs] = await Promise.all([
        window.api['group:getExpensesDetail'](selectedGroupId),
        window.api['group:balances'](selectedGroupId),
      ])
      setExpenses(exps)
      setBalances(bs)
    }
    return exp
  }

  const linkTransaction = async (groupId: string, transactionId: string, paidById: string, splitAmong: string[]) => {
    const exp = await window.api['group:linkTransaction'](groupId, transactionId, paidById, splitAmong)
    if (selectedGroupId) {
      const [exps, bs] = await Promise.all([
        window.api['group:getExpensesDetail'](selectedGroupId),
        window.api['group:balances'](selectedGroupId),
      ])
      setExpenses(exps)
      setBalances(bs)
    }
    return exp
  }

  const deleteGroup = async (groupId: string): Promise<void> => {
    await window.api['group:delete'](groupId)
    const gs = await window.api['group:list']()
    setGroups(gs)
  }

  return {
    groups, members, expenses, balances,
    isLoading, selectedGroupId,
    createGroup, addMember, removeMember, loadGroup, addExpense, linkTransaction, deleteGroup,
  }
}

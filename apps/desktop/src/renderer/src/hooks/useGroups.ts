import { useEffect } from 'react'
import { useGroupStore } from '../stores/groupStore'
import type { CreateGroupInput, AddExpenseInput } from '@shared/schema'

export function useGroups() {
  const {
    groups, setGroups,
    members, setMembers,
    expenses, setExpenses,
    balances, setBalances,
    pendingInvites, setPendingInvites,
    isLoading, setLoading,
    selectedGroupId, selectGroup,
  } = useGroupStore()

  useEffect(() => {
    setLoading(true)
    Promise.all([
      window.api['group:list'](),
      window.api['group:listPendingInvitesForUser'](),
    ])
      .then(([gs, invites]) => { setGroups(gs); setPendingInvites(invites); setLoading(false) })
      .catch((err) => { console.error(err); setLoading(false) })
  }, [setGroups, setPendingInvites, setLoading])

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

  const createInvite = async (groupId: string, targetUserId?: string) => {
    return window.api['group:createInvite'](groupId, targetUserId)
  }

  const listInvites = async (groupId: string) => {
    return window.api['group:listInvites'](groupId)
  }

  const acceptInvite = async (token: string, memberName: string) => {
    const result = await window.api['group:acceptInvite'](token, memberName)
    const gs = await window.api['group:list']()
    setGroups(gs)
    if (selectedGroupId === result.groupId) {
      const [ms, exps, bs] = await Promise.all([
        window.api['group:getMembers'](result.groupId),
        window.api['group:getExpensesDetail'](result.groupId),
        window.api['group:balances'](result.groupId),
      ])
      setMembers(ms)
      setExpenses(exps)
      setBalances(bs)
    }
    return result
  }

  const revokeInvite = async (inviteId: string) => {
    return window.api['group:revokeInvite'](inviteId)
  }

  const respondToInvite = async (inviteId: string, accept: boolean) => {
    const result = await window.api['group:respondToInvite'](inviteId, accept)
    // Refresh groups list and clear this invite from pending
    const [gs, invites] = await Promise.all([
      window.api['group:list'](),
      window.api['group:listPendingInvitesForUser'](),
    ])
    setGroups(gs)
    setPendingInvites(invites)
    // If accepted, load that group's details
    if (result) {
      selectGroup(result.groupId)
      const [ms, exps, bs] = await Promise.all([
        window.api['group:getMembers'](result.groupId),
        window.api['group:getExpensesDetail'](result.groupId),
        window.api['group:balances'](result.groupId),
      ])
      setMembers(ms)
      setExpenses(exps)
      setBalances(bs)
    }
    return result
  }

  return {
    groups, members, expenses, balances, pendingInvites,
    isLoading, selectedGroupId,
    createGroup, addMember, removeMember, loadGroup, addExpense, linkTransaction, deleteGroup,
    createInvite, listInvites, acceptInvite, revokeInvite, respondToInvite,
  }
}

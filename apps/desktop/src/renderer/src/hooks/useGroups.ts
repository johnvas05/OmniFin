import { useEffect } from 'react'
import { useGroupStore } from '../stores/groupStore'
import type { CreateGroupInput, AddExpenseInput } from '@shared/schema'

export function useGroups() {
  const { groups, setGroups, balances, setBalances, isLoading, setLoading, selectedGroupId, selectGroup } =
    useGroupStore()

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

  const addExpense = async (input: AddExpenseInput) => {
    const exp = await window.api['group:addExpense'](input)
    if (selectedGroupId) {
      const b = await window.api['group:balances'](selectedGroupId)
      setBalances(b)
    }
    return exp
  }

  const loadBalances = async (groupId: string) => {
    selectGroup(groupId)
    const b = await window.api['group:balances'](groupId)
    setBalances(b)
  }

  return { groups, balances, isLoading, selectedGroupId, createGroup, addExpense, loadBalances }
}

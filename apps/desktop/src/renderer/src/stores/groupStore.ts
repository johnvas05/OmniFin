import { create } from 'zustand'
import type { Group, GroupExpense, MemberBalance } from '@shared/schema'

interface GroupState {
  groups:          Group[]
  selectedGroupId: string | null
  expenses:        GroupExpense[]
  balances:        MemberBalance[]
  isLoading:       boolean
  setGroups:       (groups: Group[]) => void
  selectGroup:     (id: string | null) => void
  setExpenses:     (expenses: GroupExpense[]) => void
  setBalances:     (balances: MemberBalance[]) => void
  setLoading:      (loading: boolean) => void
}

export const useGroupStore = create<GroupState>((set) => ({
  groups:          [],
  selectedGroupId: null,
  expenses:        [],
  balances:        [],
  isLoading:       false,
  setGroups:       (groups)          => set({ groups }),
  selectGroup:     (selectedGroupId) => set({ selectedGroupId }),
  setExpenses:     (expenses)        => set({ expenses }),
  setBalances:     (balances)        => set({ balances }),
  setLoading:      (isLoading)       => set({ isLoading }),
}))

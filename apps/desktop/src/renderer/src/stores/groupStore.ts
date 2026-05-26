import { create } from 'zustand'
import type { Group, GroupExpenseDetail, GroupMember, MemberBalance } from '@shared/schema'

interface GroupState {
  groups:          Group[]
  selectedGroupId: string | null
  members:         GroupMember[]
  expenses:        GroupExpenseDetail[]
  balances:        MemberBalance[]
  isLoading:       boolean
  setGroups:       (groups: Group[]) => void
  selectGroup:     (id: string | null) => void
  setMembers:      (members: GroupMember[]) => void
  setExpenses:     (expenses: GroupExpenseDetail[]) => void
  setBalances:     (balances: MemberBalance[]) => void
  setLoading:      (loading: boolean) => void
}

export const useGroupStore = create<GroupState>((set) => ({
  groups:          [],
  selectedGroupId: null,
  members:         [],
  expenses:        [],
  balances:        [],
  isLoading:       false,
  setGroups:       (groups)          => set({ groups }),
  selectGroup:     (selectedGroupId) => set({ selectedGroupId }),
  setMembers:      (members)         => set({ members }),
  setExpenses:     (expenses)        => set({ expenses }),
  setBalances:     (balances)        => set({ balances }),
  setLoading:      (isLoading)       => set({ isLoading }),
}))

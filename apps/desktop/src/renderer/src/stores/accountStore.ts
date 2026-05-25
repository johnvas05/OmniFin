import { create } from 'zustand'
import type { BankAccount } from '@shared/schema'

interface AccountState {
  accounts:          BankAccount[]
  selectedAccountId: string | null
  totalBalance:      number
  isLoading:         boolean
  setAccounts:       (accounts: BankAccount[]) => void
  selectAccount:     (id: string | null) => void
  setTotalBalance:   (total: number) => void
  setLoading:        (loading: boolean) => void
}

export const useAccountStore = create<AccountState>((set) => ({
  accounts:          [],
  selectedAccountId: null,
  totalBalance:      0,
  isLoading:         false,
  setAccounts:       (accounts)    => set({ accounts }),
  selectAccount:     (id)          => set({ selectedAccountId: id }),
  setTotalBalance:   (totalBalance) => set({ totalBalance }),
  setLoading:        (isLoading)   => set({ isLoading }),
}))

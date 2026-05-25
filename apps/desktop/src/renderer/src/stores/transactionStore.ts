import { create } from 'zustand'
import type { Transaction, Category } from '@shared/schema'

interface TransactionState {
  transactions:         Transaction[]
  categories:           Category[]
  selectedCategoryId:   string | null
  isLoading:            boolean
  setTransactions:      (txns: Transaction[]) => void
  setCategories:        (cats: Category[]) => void
  selectCategory:       (id: string | null) => void
  setLoading:           (loading: boolean) => void
}

export const useTransactionStore = create<TransactionState>((set) => ({
  transactions:       [],
  categories:         [],
  selectedCategoryId: null,
  isLoading:          false,
  setTransactions:    (transactions)       => set({ transactions }),
  setCategories:      (categories)         => set({ categories }),
  selectCategory:     (selectedCategoryId) => set({ selectedCategoryId }),
  setLoading:         (isLoading)          => set({ isLoading }),
}))

import { create } from 'zustand'
import type { Transaction, Category } from '@shared/schema'

interface TransactionState {
  transactions:               Transaction[]
  categories:                 Category[]
  selectedCategoryId:         string | null
  isLoading:                  boolean
  setTransactions:            (txns: Transaction[]) => void
  setCategories:              (cats: Category[]) => void
  selectCategory:             (id: string | null) => void
  setLoading:                 (loading: boolean) => void
  updateTransactionCategory:  (transactionId: string, categoryId: string) => void
  confirmCategory:            (transactionId: string) => void
  addCategory:                (cat: Category) => void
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
  updateTransactionCategory: (transactionId, categoryId) =>
    set((state) => ({
      transactions: state.transactions.map((t) =>
        t.id === transactionId ? { ...t, categoryId, status: 'categorized' as const } : t
      ),
    })),
  confirmCategory: (transactionId) =>
    set((state) => ({
      transactions: state.transactions.map((t) =>
        t.id === transactionId ? { ...t, status: 'categorized' as const } : t
      ),
    })),
  addCategory: (cat) =>
    set((state) => ({ categories: [...state.categories, cat] })),
}))

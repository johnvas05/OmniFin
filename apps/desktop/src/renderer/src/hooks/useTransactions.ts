import { useEffect, useCallback } from 'react'
import { useTransactionStore } from '../stores/transactionStore'
import type { AssignCategoryInput, CreateCategoryInput, Category, Transaction } from '@shared/schema'

function normalizeDates(txns: unknown[]): Transaction[] {
  return (txns as Transaction[]).map((t) => ({
    ...t,
    date: t.date instanceof Date ? t.date : new Date(t.date as unknown as string),
  }))
}

export function useTransactions(accountId: string | null) {
  const {
    transactions,
    setTransactions,
    categories,
    setCategories,
    isLoading,
    setLoading,
    updateTransactionCategory,
    confirmCategory,
    addCategory,
  } = useTransactionStore()

  // Load categories once
  useEffect(() => {
    window.api['category:list']()
      .then(setCategories)
      .catch(console.error)
  }, [setCategories])

  // Load transactions whenever the selected account changes
  useEffect(() => {
    if (!accountId) {
      setTransactions([])
      setLoading(false)
      return
    }
    setLoading(true)
    window.api['bank:transactions'](accountId)
      .then((txns) => {
        setTransactions(normalizeDates(txns))
        setLoading(false)
      })
      .catch((err) => {
        console.error(err)
        setLoading(false)
      })
  }, [accountId, setTransactions, setLoading])

  const reload = useCallback(async (): Promise<void> => {
    if (!accountId) return
    setLoading(true)
    try {
      const txns = await window.api['bank:transactions'](accountId)
      setTransactions(normalizeDates(txns))
    } finally {
      setLoading(false)
    }
  }, [accountId, setTransactions, setLoading])

  async function assignCategory(input: AssignCategoryInput): Promise<void> {
    await window.api['category:assign'](input)
    if (input.bulkByMerchant) {
      const merchant = transactions.find((t) => t.id === input.transactionId)?.merchant
      if (merchant) {
        transactions
          .filter((t) => t.merchant === merchant)
          .forEach((t) => updateTransactionCategory(t.id, input.categoryId))
        return
      }
    }
    updateTransactionCategory(input.transactionId, input.categoryId)
  }

  async function confirmAutoCategory(transactionId: string): Promise<void> {
    const tx = transactions.find((t) => t.id === transactionId)
    if (!tx?.categoryId) return
    await window.api['category:assign']({ transactionId, categoryId: tx.categoryId })
    confirmCategory(transactionId)
  }

  async function bulkReassign(merchant: string, categoryId: string): Promise<void> {
    await window.api['category:bulkReassign'](merchant, categoryId)
    transactions
      .filter((t) => t.merchant === merchant)
      .forEach((t) => updateTransactionCategory(t.id, categoryId))
  }

  async function createCategory(input: CreateCategoryInput): Promise<Category> {
    const cat = await window.api['category:create'](input)
    addCategory(cat)
    return cat
  }

  return { transactions, categories, isLoading, reload, assignCategory, confirmAutoCategory, bulkReassign, createCategory }
}

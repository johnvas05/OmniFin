import { useEffect } from 'react'
import { useTransactionStore } from '../stores/transactionStore'

export function useTransactions(accountId: string | null) {
  const { transactions, setTransactions, categories, setCategories, isLoading, setLoading } =
    useTransactionStore()

  useEffect(() => {
    setLoading(true)
    window.api['category:list']()
      .then(setCategories)
      .catch(console.error)
  }, [setCategories, setLoading])

  useEffect(() => {
    if (!accountId) { setTransactions([]); setLoading(false); return }
    setLoading(true)
    window.api['bank:transactions'](accountId)
      .then((txns) => { setTransactions(txns); setLoading(false) })
      .catch((err) => { console.error(err); setLoading(false) })
  }, [accountId, setTransactions, setLoading])

  return { transactions, categories, isLoading }
}

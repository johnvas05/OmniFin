import { useEffect } from 'react'
import { useAccountStore } from '../stores/accountStore'

export function useAccounts() {
  const { accounts, setAccounts, isLoading, setLoading, setTotalBalance } = useAccountStore()

  useEffect(() => {
    setLoading(true)
    Promise.all([
      window.api['bank:list'](),
      window.api['bank:totalBalance'](),
    ])
      .then(([accs, total]) => {
        setAccounts(accs)
        setTotalBalance(total)
      })
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [setAccounts, setLoading, setTotalBalance])

  const sync = async (accountId: string) => {
    await window.api['bank:sync'](accountId)
    const [accs, total] = await Promise.all([
      window.api['bank:list'](),
      window.api['bank:totalBalance'](),
    ])
    setAccounts(accs)
    setTotalBalance(total)
  }

  return { accounts, isLoading, sync }
}

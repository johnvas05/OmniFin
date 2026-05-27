import { useEffect } from 'react'
import { useAccountStore } from '../stores/accountStore'
import type { ConnectBankInput } from '@shared/schema'

export function useAccounts() {
  const { accounts, setAccounts, isLoading, setLoading, setTotalBalance } = useAccountStore()

  useEffect(() => {
    setLoading(true)
    Promise.all([window.api['bank:list'](), window.api['bank:totalBalance']()])
      .then(([accs, total]) => {
        setAccounts(accs)
        setTotalBalance(total)
      })
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [setAccounts, setLoading, setTotalBalance])

  async function sync(accountId: string): Promise<void> {
    await window.api['bank:sync'](accountId)
    const [accs, total] = await Promise.all([
      window.api['bank:list'](),
      window.api['bank:totalBalance'](),
    ])
    setAccounts(accs)
    setTotalBalance(total)
  }

  async function connect(input: ConnectBankInput): Promise<void> {
    await window.api['bank:connect'](input)
    const [accs, total] = await Promise.all([
      window.api['bank:list'](),
      window.api['bank:totalBalance'](),
    ])
    setAccounts(accs)
    setTotalBalance(total)
  }

  async function deleteAccount(accountId: string): Promise<void> {
    await window.api['bank:delete'](accountId)
    const [accs, total] = await Promise.all([
      window.api['bank:list'](),
      window.api['bank:totalBalance'](),
    ])
    setAccounts(accs)
    setTotalBalance(total)
  }

  return { accounts, isLoading, sync, connect, deleteAccount }
}

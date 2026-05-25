import { useState, useEffect, useCallback } from 'react'
import type { IpcAPI } from '@shared/ipc'

type ApiKey = keyof IpcAPI
type ApiArgs<K extends ApiKey> = Parameters<IpcAPI[K] extends (...a: never[]) => unknown ? IpcAPI[K] : never>
type ApiReturn<K extends ApiKey> = Awaited<ReturnType<IpcAPI[K] extends (...a: never[]) => unknown ? IpcAPI[K] : never>>

interface UseIpcResult<T> {
  data:    T | null
  loading: boolean
  error:   Error | null
  refetch: () => void
}

export function useIpc<K extends ApiKey>(
  channel: K,
  ...args: ApiArgs<K>
): UseIpcResult<ApiReturn<K>> {
  const [data,    setData]    = useState<ApiReturn<K> | null>(null)
  const [loading, setLoading] = useState(true)
  const [error,   setError]   = useState<Error | null>(null)

  const fetch = useCallback(() => {
    setLoading(true)
    setError(null)
    ;(window.api[channel] as (...a: unknown[]) => Promise<ApiReturn<K>>)(...(args as unknown[]))
      .then((result) => { setData(result); setLoading(false) })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err : new Error(String(err)))
        setLoading(false)
      })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [channel, JSON.stringify(args)])

  useEffect(() => { fetch() }, [fetch])

  return { data, loading, error, refetch: fetch }
}

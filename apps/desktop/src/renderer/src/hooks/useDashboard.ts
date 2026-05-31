import { useState, useEffect, useCallback } from 'react'
import type { ForecastPoint, Portfolio, Asset, Goal, NewsArticle, BankConnectionStatus } from '@shared/schema'

export interface DashboardData {
  forecastPoints:      ForecastPoint[]
  netWorth:            number
  portfolios:          Portfolio[]
  allAssets:           Asset[]
  goals:               Goal[]
  newsArticles:        NewsArticle[]
  obligationReserved:  number
  connections:         BankConnectionStatus[]
  isLoading:           boolean
  forecastPeriod:      '1w' | '1m' | '1y'
  setForecastPeriod:   (p: '1w' | '1m' | '1y') => void
  reload:              () => Promise<void>
  refreshConnections:  () => Promise<void>
}

function convertGoalDates(g: Goal): Goal {
  if (g.type === 'savings' && g.dueDate) {
    return { ...g, dueDate: new Date(g.dueDate as unknown as string) }
  }
  return g
}

export function useDashboard(): DashboardData {
  const [forecastPoints,      setForecastPoints]      = useState<ForecastPoint[]>([])
  const [netWorth,            setNetWorth]            = useState(0)
  const [portfolios,          setPortfolios]          = useState<Portfolio[]>([])
  const [allAssets,           setAllAssets]           = useState<Asset[]>([])
  const [goals,               setGoals]               = useState<Goal[]>([])
  const [newsArticles,        setNewsArticles]        = useState<NewsArticle[]>([])
  const [obligationReserved,  setObligationReserved]  = useState(0)
  const [connections,         setConnections]         = useState<BankConnectionStatus[]>([])
  const [isLoading,           setIsLoading]           = useState(true)
  const [forecastPeriod,      setForecastPeriod]      = useState<'1w' | '1m' | '1y'>('1m')

  const refreshConnections = useCallback(async () => {
    try {
      setConnections(await window.api['bank:checkConnections']())
    } catch (err) {
      console.error(err)
    }
  }, [])

  const load = useCallback(async () => {
    setIsLoading(true)
    try {
      const [nw, portfs, goalList, articles, obligations, conns] = await Promise.all([
        window.api['forecast:netWorth'](),
        window.api['portfolio:list'](),
        window.api['goal:list'](),
        window.api['news:feed'](),
        window.api['obligation:listAll'](),
        window.api['bank:checkConnections'](),
      ])
      setNetWorth(nw)
      setPortfolios(portfs)
      setGoals(goalList.map(convertGoalDates))
      setNewsArticles(
        articles.map((a) => ({ ...a, publishedAt: new Date(a.publishedAt as unknown as string) }))
      )
      setObligationReserved(obligations.reduce((s, o) => s + o.reservedAmount, 0))
      setConnections(conns)
      // Fetch all portfolio assets in parallel
      const assetArrays = await Promise.all(portfs.map((p) => window.api['portfolio:assets'](p.id)))
      setAllAssets(assetArrays.flat())
    } catch (err) {
      console.error(err)
    } finally {
      setIsLoading(false)
    }
  }, [])

  // Load static data on mount
  useEffect(() => { void load() }, [load])

  // Re-fetch forecast when period changes
  useEffect(() => {
    window.api['forecast:liquidity'](forecastPeriod)
      .then((pts) =>
        setForecastPoints(pts.map((p) => ({ ...p, date: new Date(p.date as unknown as string) })))
      )
      .catch(console.error)
  }, [forecastPeriod])

  return {
    forecastPoints,
    netWorth,
    portfolios,
    allAssets,
    goals,
    newsArticles,
    obligationReserved,
    connections,
    isLoading,
    forecastPeriod,
    setForecastPeriod,
    reload: load,
    refreshConnections,
  }
}

import { useState, useEffect } from 'react'
import type { ForecastPoint, Portfolio, Asset, Goal, NewsArticle } from '@shared/schema'

export interface DashboardData {
  forecastPoints:      ForecastPoint[]
  netWorth:            number
  portfolios:          Portfolio[]
  allAssets:           Asset[]
  goals:               Goal[]
  newsArticles:        NewsArticle[]
  obligationReserved:  number
  isLoading:           boolean
  forecastPeriod:      '1w' | '1m' | '1y'
  setForecastPeriod:   (p: '1w' | '1m' | '1y') => void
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
  const [isLoading,           setIsLoading]           = useState(true)
  const [forecastPeriod,      setForecastPeriod]      = useState<'1w' | '1m' | '1y'>('1m')

  // Load static data on mount
  useEffect(() => {
    setIsLoading(true)
    Promise.all([
      window.api['forecast:netWorth'](),
      window.api['portfolio:list'](),
      window.api['goal:list'](),
      window.api['news:feed'](),
      window.api['obligation:listAll'](),
    ])
      .then(async ([nw, portfs, goalList, articles, obligations]) => {
        setNetWorth(nw)
        setPortfolios(portfs)
        setGoals(goalList.map(convertGoalDates))
        setNewsArticles(
          articles.map((a) => ({ ...a, publishedAt: new Date(a.publishedAt as unknown as string) }))
        )
        setObligationReserved(obligations.reduce((s, o) => s + o.reservedAmount, 0))
        // Fetch all portfolio assets in parallel
        const assetArrays = await Promise.all(portfs.map((p) => window.api['portfolio:assets'](p.id)))
        setAllAssets(assetArrays.flat())
      })
      .catch(console.error)
      .finally(() => setIsLoading(false))
  }, [])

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
    isLoading,
    forecastPeriod,
    setForecastPeriod,
  }
}

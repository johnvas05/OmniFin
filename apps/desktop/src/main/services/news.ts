import type { NewsArticle, NewsPreference } from '../../shared/schema'

export interface NewsService {
  getFeed(tags?: string[]): Promise<NewsArticle[]>
  getAutoTags(): Promise<string[]>
  savePreferences(tags: string[]): Promise<void>
  getPreferences(): Promise<NewsPreference>
}

// ── Keyword → tag mapping used by FinnhubNewsService ─────────────────────────
const TAG_KEYWORDS: Record<string, string[]> = {
  crypto:    ['bitcoin', 'btc', 'ethereum', 'eth', 'crypto', 'blockchain', 'defi', 'nft', 'web3', 'coinbase', 'binance'],
  etf:       ['etf', 'fund', 'vanguard', 'blackrock', 'ishares'],
  greece:    ['greece', 'greek', 'athex', 'alpha bank', 'eurobank', 'piraeus'],
  economy:   ['ecb', 'european central bank', 'eurozone', 'inflation', 'gdp', 'recession', 'federal reserve', 'interest rate', 'fomc'],
  stocks:    ['stock', 'equity', 's&p', 'nasdaq', 'nyse', 'dow jones', 'earnings', 'ipo'],
  investing: ['investing', 'portfolio', 'dividend', 'yield', 'hedge fund'],
  forex:     ['forex', 'currency', 'exchange rate', 'dollar', 'euro', 'sterling'],
}

const FINNHUB_BASE  = 'https://finnhub.io/api/v1'
const CACHE_TTL_MS  = 15 * 60 * 1000

interface FinnhubArticle {
  id:       number
  headline: string
  summary:  string
  url:      string
  datetime: number
  source:   string
}

function tagArticle(headline: string, summary: string): string[] {
  const text = `${headline} ${summary}`.toLowerCase()
  const tags = Object.entries(TAG_KEYWORDS)
    .filter(([, keywords]) => keywords.some((kw) => text.includes(kw)))
    .map(([tag]) => tag)
  return tags.length > 0 ? tags : ['general']
}

// ── Real Finnhub implementation ───────────────────────────────────────────────
export class FinnhubNewsService implements NewsService {
  private cache: { articles: NewsArticle[]; expiresAt: number } | null = null
  private savedTags: string[] = ['crypto', 'investing', 'economy']

  constructor(private readonly apiKey: string) {}

  private async fetchCategory(category: string): Promise<NewsArticle[]> {
    const res = await fetch(`${FINNHUB_BASE}/news?category=${category}&token=${this.apiKey}`)
    if (!res.ok) throw new Error(`Finnhub ${category} news request failed: ${res.status}`)
    const data = (await res.json()) as FinnhubArticle[]
    return data.slice(0, 25).map((a) => ({
      id:          String(a.id),
      title:       a.headline,
      description: a.summary || undefined,
      url:         a.url,
      publishedAt: new Date(a.datetime * 1000),
      source:      a.source,
      tags:        tagArticle(a.headline, a.summary ?? ''),
    }))
  }

  async getFeed(tags?: string[]): Promise<NewsArticle[]> {
    if (!this.cache || Date.now() >= this.cache.expiresAt) {
      const [general, crypto] = await Promise.all([
        this.fetchCategory('general'),
        this.fetchCategory('crypto'),
      ])

      const seen = new Set<string>()
      const merged: NewsArticle[] = []
      for (const a of [...general, ...crypto]) {
        if (!seen.has(a.id)) { seen.add(a.id); merged.push(a) }
      }
      merged.sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime())

      this.cache = { articles: merged, expiresAt: Date.now() + CACHE_TTL_MS }
    }

    const { articles } = this.cache
    if (!tags || tags.length === 0) return articles
    return articles.filter((a) => a.tags.some((t) => tags.includes(t)))
  }

  async getAutoTags(): Promise<string[]> {
    return Object.keys(TAG_KEYWORDS)
  }

  async savePreferences(tags: string[]): Promise<void> {
    this.savedTags = tags
  }

  async getPreferences(): Promise<NewsPreference> {
    return { id: 'np1', tags: this.savedTags }
  }
}

// ── Mock (fallback when no API key is configured) ─────────────────────────────
export class MockNewsService implements NewsService {
  private savedTags: string[] = ['crypto', 'investing', 'economy']

  private articles: NewsArticle[] = [
    {
      id:          'n1',
      title:       'European Central Bank holds rates amid inflation concerns',
      description: 'The ECB kept benchmark rates unchanged at its latest meeting.',
      url:         'https://example.com/ecb-rates',
      publishedAt: new Date('2025-05-24'),
      source:      'Reuters',
      tags:        ['economy', 'ecb'],
    },
    {
      id:          'n2',
      title:       'Bitcoin surpasses $100k milestone again',
      description: 'BTC crossed the six-figure mark for the third time this year.',
      url:         'https://example.com/btc-100k',
      publishedAt: new Date('2025-05-23'),
      source:      'CoinDesk',
      tags:        ['crypto', 'bitcoin'],
    },
    {
      id:          'n3',
      title:       'Greek stock market posts best week since 2021',
      description: 'ATHEX composite index gained 4.2% on strong banking results.',
      url:         'https://example.com/athex-rally',
      publishedAt: new Date('2025-05-22'),
      source:      'Kathimerini',
      tags:        ['investing', 'greece', 'stocks'],
    },
    {
      id:          'n4',
      title:       'DEGIRO expands ETF commission-free list',
      description: 'The broker added 200 new ETFs to its zero-commission offering.',
      url:         'https://example.com/degiro-etf',
      publishedAt: new Date('2025-05-21'),
      source:      'Finanzfluss',
      tags:        ['investing', 'etf'],
    },
  ]

  async getFeed(tags?: string[]): Promise<NewsArticle[]> {
    if (!tags || tags.length === 0) return this.articles
    return this.articles.filter((a) => a.tags.some((t) => tags.includes(t)))
  }

  async getAutoTags(): Promise<string[]> {
    return Object.keys(TAG_KEYWORDS)
  }

  async savePreferences(tags: string[]): Promise<void> {
    this.savedTags = tags
  }

  async getPreferences(): Promise<NewsPreference> {
    return { id: 'np1', tags: this.savedTags }
  }
}

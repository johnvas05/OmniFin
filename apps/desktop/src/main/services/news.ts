import { eq } from 'drizzle-orm'
import { createId } from '@paralleldrive/cuid2'
import { db } from '../database'
import { newsPreferences } from '../../shared/schema/news'
import { investmentAssets } from '../../shared/schema/portfolio'
import { portfolios } from '../../shared/schema/portfolio'
import type { NewsArticle, NewsPreference } from '../../shared/schema'
import type { AuthService } from './auth'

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

// ── Asset type → news tag mapping ────────────────────────────────────────────
const ASSET_TAG_MAP: Record<string, string[]> = {
  crypto: ['crypto'],
  etf:    ['etf', 'investing'],
  stock:  ['stocks', 'investing'],
  bond:   ['economy', 'investing'],
  other:  ['investing'],
}

const GREEK_TICKERS = new Set(['ALPHA', 'EUROB', 'TPEIR', 'ETE', 'OPAP', 'HTO', 'LAMP', 'AEGN', 'ADMIE'])

// ── DB-backed news service wrapper ────────────────────────────────────────────
// Delegates getFeed() to Finnhub or Mock; persists preferences in MariaDB;
// derives auto-tags from the user's actual portfolio holdings.
export class DatabaseNewsService implements NewsService {
  constructor(
    private readonly delegate: NewsService,
    private readonly authService: AuthService,
  ) {}

  getFeed(tags?: string[]): Promise<NewsArticle[]> {
    return this.delegate.getFeed(tags)
  }

  async getAutoTags(): Promise<string[]> {
    try {
      const userId = this.authService.requireUserId()
      const rows = await db
        .select({ assetType: investmentAssets.assetType, symbol: investmentAssets.symbol })
        .from(investmentAssets)
        .innerJoin(portfolios, eq(investmentAssets.portfolioId, portfolios.id))
        .where(eq(portfolios.userId, userId))

      if (rows.length === 0) return this.delegate.getAutoTags()

      const tags = new Set<string>(['investing'])
      for (const { assetType, symbol } of rows) {
        for (const t of (ASSET_TAG_MAP[assetType] ?? ['investing'])) tags.add(t)
        if (GREEK_TICKERS.has(symbol.toUpperCase())) tags.add('greece')
      }
      return Array.from(tags).sort()
    } catch {
      return this.delegate.getAutoTags()
    }
  }

  async savePreferences(tags: string[]): Promise<void> {
    const userId = this.authService.requireUserId()
    const serialized = JSON.stringify(tags)
    const existing = await db
      .select({ id: newsPreferences.id })
      .from(newsPreferences)
      .where(eq(newsPreferences.userId, userId))
      .limit(1)

    if (existing.length > 0) {
      await db
        .update(newsPreferences)
        .set({ tags: serialized, updatedAt: new Date() })
        .where(eq(newsPreferences.userId, userId))
    } else {
      await db.insert(newsPreferences).values({ id: createId(), userId, tags: serialized, updatedAt: new Date() })
    }
  }

  async getPreferences(): Promise<NewsPreference> {
    try {
      const userId = this.authService.requireUserId()
      const rows = await db
        .select()
        .from(newsPreferences)
        .where(eq(newsPreferences.userId, userId))
        .limit(1)
      if (rows.length === 0) return { id: '', tags: [] }
      return { id: rows[0]!.id, tags: JSON.parse(rows[0]!.tags) as string[] }
    } catch {
      return { id: '', tags: [] }
    }
  }
}

// ── Mock (fallback when no API key is configured) ─────────────────────────────
export class MockNewsService implements NewsService {
  private savedTags: string[] = ['crypto', 'investing', 'economy']

  // Seed articles previously inlined here live in apps/desktop/seeds/mock-data.sql
  // (commented section — there is no `news_articles` table yet, so they aren't
  // imported by default).
  private articles: NewsArticle[] = []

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

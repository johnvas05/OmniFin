import type { NewsArticle, NewsPreference } from '../../shared/schema'

export interface NewsService {
  getFeed(tags?: string[]): Promise<NewsArticle[]>
  getAutoTags(): Promise<string[]>
  savePreferences(tags: string[]): Promise<void>
  getPreferences(): Promise<NewsPreference>
}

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
      tags:        ['economy', 'euro', 'ecb'],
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
    return ['crypto', 'investing', 'etf', 'economy', 'greece', 'ecb', 'stocks', 'bitcoin']
  }

  async savePreferences(tags: string[]): Promise<void> {
    this.savedTags = tags
  }

  async getPreferences(): Promise<NewsPreference> {
    return { id: 'np1', tags: this.savedTags }
  }
}

import { useEffect } from 'react'
import { useNewsStore } from '../stores/newsStore'
import type { NewsArticle } from '@shared/schema'

function convertArticleDates(a: NewsArticle): NewsArticle {
  return { ...a, publishedAt: new Date(a.publishedAt as unknown as string) }
}

export function useNews() {
  const {
    articles, setArticles,
    tagPrefs, setTagPrefs,
    autoTags, setAutoTags,
    activeTags, setActiveTags, toggleActiveTag,
    isLoading, setLoading,
  } = useNewsStore()

  useEffect(() => {
    setLoading(true)
    Promise.all([
      window.api['news:preferences'](),
      window.api['news:autoTags'](),
      window.api['news:feed'](),          // load all articles once; filter locally
    ])
      .then(([prefs, tags, allArticles]) => {
        const converted = allArticles.map(convertArticleDates)
        setArticles(converted)
        setTagPrefs(prefs.tags)
        setAutoTags(tags)
        // Seed active filter from saved prefs; fall back to first 3 auto-tags
        setActiveTags(prefs.tags.length > 0 ? prefs.tags : tags.slice(0, 3))
      })
      .catch(console.error)
      .finally(() => setLoading(false))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function savePreferences(tags: string[]): Promise<void> {
    await window.api['news:savePreferences'](tags)
    setTagPrefs(tags)
  }

  async function applyAutoTags(): Promise<void> {
    const tags = await window.api['news:autoTags']()
    setAutoTags(tags)
    setActiveTags(tags)
  }

  return {
    articles,
    tagPrefs,
    autoTags,
    activeTags,
    isLoading,
    toggleActiveTag,
    setActiveTags,
    savePreferences,
    applyAutoTags,
  }
}

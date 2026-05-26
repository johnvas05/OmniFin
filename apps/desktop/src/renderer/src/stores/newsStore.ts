import { create } from 'zustand'
import type { NewsArticle } from '@shared/schema'

interface NewsState {
  articles:        NewsArticle[]
  tagPrefs:        string[]
  autoTags:        string[]
  activeTags:      string[]
  isLoading:       boolean
  setArticles:     (articles: NewsArticle[]) => void
  setTagPrefs:     (tags: string[]) => void
  setAutoTags:     (tags: string[]) => void
  setActiveTags:   (tags: string[]) => void
  toggleActiveTag: (tag: string) => void
  setLoading:      (loading: boolean) => void
}

export const useNewsStore = create<NewsState>((set) => ({
  articles:        [],
  tagPrefs:        [],
  autoTags:        [],
  activeTags:      [],
  isLoading:       false,
  setArticles:     (articles)   => set({ articles }),
  setTagPrefs:     (tagPrefs)   => set({ tagPrefs }),
  setAutoTags:     (autoTags)   => set({ autoTags }),
  setActiveTags:   (activeTags) => set({ activeTags }),
  toggleActiveTag: (tag)        => set((s) => ({
    activeTags: s.activeTags.includes(tag)
      ? s.activeTags.filter((t) => t !== tag)
      : [...s.activeTags, tag],
  })),
  setLoading:      (isLoading)  => set({ isLoading }),
}))

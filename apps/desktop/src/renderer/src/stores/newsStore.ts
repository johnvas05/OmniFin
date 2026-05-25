import { create } from 'zustand'
import type { NewsArticle } from '@shared/schema'

interface NewsState {
  articles:    NewsArticle[]
  tagPrefs:    string[]
  isLoading:   boolean
  setArticles: (articles: NewsArticle[]) => void
  setTagPrefs: (tags: string[]) => void
  setLoading:  (loading: boolean) => void
}

export const useNewsStore = create<NewsState>((set) => ({
  articles:    [],
  tagPrefs:    [],
  isLoading:   false,
  setArticles: (articles)  => set({ articles }),
  setTagPrefs: (tagPrefs)  => set({ tagPrefs }),
  setLoading:  (isLoading) => set({ isLoading }),
}))

import { create } from 'zustand'
import type { Goal } from '@shared/schema'

interface GoalState {
  goals:     Goal[]
  isLoading: boolean
  setGoals:  (goals: Goal[]) => void
  setLoading: (loading: boolean) => void
}

export const useGoalStore = create<GoalState>((set) => ({
  goals:     [],
  isLoading: false,
  setGoals:   (goals)     => set({ goals }),
  setLoading: (isLoading) => set({ isLoading }),
}))

import { create } from 'zustand'
import type { Goal } from '@shared/schema'

interface GoalState {
  goals:      Goal[]
  spending:   Record<string, number>
  isLoading:  boolean
  setGoals:   (goals: Goal[]) => void
  addGoal:    (goal: Goal) => void
  removeGoal: (goalId: string) => void
  setSpending:(goalId: string, amount: number) => void
  setLoading: (loading: boolean) => void
}

export const useGoalStore = create<GoalState>((set) => ({
  goals:      [],
  spending:   {},
  isLoading:  false,
  setGoals:   (goals)     => set({ goals }),
  addGoal:    (goal)      => set((s) => ({ goals: [...s.goals, goal] })),
  removeGoal: (goalId)    => set((s) => ({ goals: s.goals.filter((g) => g.id !== goalId) })),
  setSpending:(goalId, amount) => set((s) => ({ spending: { ...s.spending, [goalId]: amount } })),
  setLoading: (isLoading) => set({ isLoading }),
}))

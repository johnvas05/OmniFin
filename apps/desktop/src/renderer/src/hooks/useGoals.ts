import { useEffect } from 'react'
import { useGoalStore } from '../stores/goalStore'
import type { CreateGoalInput, Goal } from '@shared/schema'

function convertGoalDates(g: Goal): Goal {
  if (g.type === 'savings' && g.dueDate) {
    return { ...g, dueDate: new Date(g.dueDate as unknown as string) }
  }
  return g
}

export function useGoals() {
  const { goals, setGoals, addGoal, removeGoal, spending, setSpending, isLoading, setLoading } =
    useGoalStore()

  useEffect(() => {
    setLoading(true)
    window.api['goal:list']()
      .then((list) => setGoals(list.map(convertGoalDates)))
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [setGoals, setLoading])

  // Fetch current-period spending for every expense goal after they load
  useEffect(() => {
    goals
      .filter((g) => g.type === 'expense')
      .forEach((g) => {
        window.api['goal:spending'](g.id)
          .then((amount) => setSpending(g.id, amount))
          .catch(console.error)
      })
  }, [goals, setSpending])

  async function create(input: CreateGoalInput): Promise<void> {
    const goal = await window.api['goal:create'](input)
    addGoal(convertGoalDates(goal))
  }

  async function deleteGoal(goalId: string): Promise<void> {
    await window.api['goal:delete'](goalId)
    removeGoal(goalId)
  }

  async function reloadGoals(): Promise<void> {
    const list = await window.api['goal:list']()
    setGoals(list.map(convertGoalDates))
  }

  return { goals, spending, isLoading, create, deleteGoal, reloadGoals }
}

import type { Goal, CreateGoalInput, SavingsGoal } from '../../shared/schema'

export interface GoalsService {
  create(input: CreateGoalInput): Promise<Goal>
  list(): Promise<Goal[]>
  delete(goalId: string): Promise<void>
  getSavingsPlan(goalId: string): Promise<SavingsGoal | null>
  getSpending(goalId: string): Promise<number>
}

export class MockGoalsService implements GoalsService {
  private goals: Goal[] = [
    {
      type:          'savings',
      id:            'goal1',
      name:          'Emergency Fund',
      targetAmount:  5000,
      currentAmount: 1800,
      dueDate:       new Date('2025-12-31'),
    },
    {
      type:        'expense',
      id:          'goal2',
      name:        'Monthly Groceries Budget',
      limitAmount: 400,
      period:      'monthly',
    },
    {
      type:        'expense',
      id:          'goal3',
      name:        'Dining Out',
      limitAmount: 200,
      period:      'monthly',
    },
  ]

  private spending: Record<string, number> = {
    goal2: 280,
    goal3: 215,
  }

  async create(input: CreateGoalInput): Promise<Goal> {
    const base = { id: `goal${Date.now()}` }
    const goal: Goal =
      input.type === 'savings'
        ? { ...base, type: 'savings', name: input.name, targetAmount: input.targetAmount, currentAmount: 0, dueDate: input.dueDate }
        : { ...base, type: 'expense', name: input.name, limitAmount: input.limitAmount, period: input.period ?? 'monthly', categoryId: input.categoryId }
    this.goals.push(goal)
    return goal
  }

  async list(): Promise<Goal[]> { return this.goals }

  async delete(goalId: string): Promise<void> {
    this.goals = this.goals.filter((g) => g.id !== goalId)
  }

  async getSpending(goalId: string): Promise<number> {
    return this.spending[goalId] ?? 0
  }

  async getSavingsPlan(goalId: string): Promise<SavingsGoal | null> {
    const goal = this.goals.find((g) => g.id === goalId && g.type === 'savings')
    if (!goal || goal.type !== 'savings') return null

    const start = new Date()
    const due   = goal.dueDate ?? new Date(start.getFullYear() + 1, start.getMonth(), start.getDate())
    const months = Math.max(
      1,
      (due.getFullYear() - start.getFullYear()) * 12 + (due.getMonth() - start.getMonth())
    )
    const remaining      = goal.targetAmount - goal.currentAmount
    const monthlyAmount  = Math.round((remaining / months) * 100) / 100
    const progress       = Math.round((goal.currentAmount / goal.targetAmount) * 100)

    return {
      id:             `sp-${goalId}`,
      goalId,
      amount:         goal.targetAmount,
      startDate:      start,
      dueDate:        due,
      monthlyAmount,
      reservedAmount: goal.currentAmount,
      progress,
      recurring:      false,
    }
  }
}

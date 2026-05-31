/**
 * Layer 4 — Goals page component tests.
 * Mocks: useGoals hook, window.api (for obligation IPC calls).
 */
import React from 'react'
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, it, expect, vi, beforeEach } from 'vitest'

// ── Mocks ─────────────────────────────────────────────────────────────────────
vi.mock('../../src/renderer/src/hooks/useGoals', () => ({ useGoals: vi.fn() }))

import { useGoals } from '../../src/renderer/src/hooks/useGoals'
import Goals from '../../src/renderer/src/pages/Goals'

const mockUseGoals = vi.mocked(useGoals)

// ── Fixture data ──────────────────────────────────────────────────────────────
const EXPENSE_GOAL = {
  type: 'expense' as const,
  id: 'eg1',
  name: 'Food Budget',
  limitAmount: 400,
  period: 'monthly' as const,
  notificationThreshold: 80,
}
const SAVINGS_GOAL = {
  type: 'savings' as const,
  id: 'sg1',
  name: 'Emergency Fund',
  targetAmount: 5000,
  currentAmount: 2000,
}

const OBLIGATION = {
  id: 'ob1',
  name:           'Car Purchase',
  amount:         8000,
  startDate:      new Date('2026-01-01'),
  dueDate:        new Date('2026-12-01'),
  monthlyAmount:  727.27,
  reservedAmount: 1000,
  progress:       12.5,
  recurring:      false,
}

function defaultUseGoals(overrides = {}) {
  return {
    goals:      [EXPENSE_GOAL, SAVINGS_GOAL],
    spending:   { eg1: 250 },
    isLoading:  false,
    create:     vi.fn().mockResolvedValue(undefined),
    deleteGoal: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  }
}

// window.api obligation methods
function setupWindowApi(obligationList = [OBLIGATION]) {
  Object.defineProperty(window, 'api', {
    value: {
      'obligation:listAll': vi.fn().mockResolvedValue(obligationList),
      'obligation:create':  vi.fn().mockResolvedValue(OBLIGATION),
      'obligation:reserve': vi.fn().mockResolvedValue(undefined),
      'obligation:delete':  vi.fn().mockResolvedValue(undefined),
      // Startup side-effects fired from a mount effect (UC: expired-goal sweep + alerts)
      'goal:sweepExpired':       vi.fn().mockResolvedValue(undefined),
      'obligation:checkAlerts':  vi.fn().mockResolvedValue([]),
    },
    writable:     true,
    configurable: true,
  })
}

// Render and flush the obligation:listAll effect that fires on mount
async function renderGoals() {
  let result: ReturnType<typeof render>
  await act(async () => {
    result = render(<Goals />)
  })
  return result!
}

// ─────────────────────────────────────────────────────────────────────────────

describe('Goals page', () => {
  let user: ReturnType<typeof userEvent.setup>

  beforeEach(() => {
    vi.clearAllMocks()
    user = userEvent.setup()
    mockUseGoals.mockReturnValue(defaultUseGoals())
    setupWindowApi()
  })

  // ── Loading ───────────────────────────────────────────────────────────────────
  it('renders a spinner while loading', async () => {
    mockUseGoals.mockReturnValue(defaultUseGoals({ isLoading: true }))
    await renderGoals()
    // When loading, goal cards are not rendered
    expect(screen.queryByText('Food Budget')).toBeNull()
  })

  // ── Header ────────────────────────────────────────────────────────────────────
  it('shows the "Goals & Budgets" heading', async () => {
    await renderGoals()
    expect(screen.getByText(/goals & budgets/i)).toBeInTheDocument()
  })

  it('shows counts in the header subtitle', async () => {
    await renderGoals()
    // "2 goals · 1 budgets · 1 savings · 1 obligations"
    expect(screen.getByText(/2 goal/i)).toBeInTheDocument()
  })

  // ── Tab navigation ────────────────────────────────────────────────────────────
  it('shows the three tab triggers', async () => {
    await renderGoals()
    // Use getByRole('tab') to avoid matching "obligations" in the subtitle paragraph
    expect(screen.getByRole('tab', { name: /expense budgets/i })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: /savings goals/i })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: /obligations/i })).toBeInTheDocument()
  })

  // ── Expense budgets tab ───────────────────────────────────────────────────────
  it('renders expense goal card with name and budget info', async () => {
    await renderGoals()
    expect(screen.getByText('Food Budget')).toBeInTheDocument()
    // 250/400 = 62.5% — should be shown as "On track" since below 80%
    expect(screen.getByText(/on track/i)).toBeInTheDocument()
  })

  it('shows "Over budget" badge when spending exceeds limit', async () => {
    mockUseGoals.mockReturnValue(defaultUseGoals({ spending: { eg1: 450 } }))
    await renderGoals()
    expect(screen.getByText(/over budget/i)).toBeInTheDocument()
  })

  it('shows "Approaching limit" badge when spending is at/above threshold', async () => {
    mockUseGoals.mockReturnValue(defaultUseGoals({ spending: { eg1: 350 } })) // 87.5% — above 80%
    await renderGoals()
    expect(screen.getByText(/approaching limit/i)).toBeInTheDocument()
  })

  it('shows empty-state when there are no expense goals', async () => {
    mockUseGoals.mockReturnValue(defaultUseGoals({ goals: [SAVINGS_GOAL] }))
    await renderGoals()
    expect(screen.getByText(/no expense budgets yet/i)).toBeInTheDocument()
  })

  // ── Create goal modal ──────────────────────────────────────────────────────────
  it('opens the create goal modal when "+ New Goal" is clicked', async () => {
    await renderGoals()
    await user.click(screen.getByRole('button', { name: /new goal/i }))
    // Dialog.Title renders as a heading; use getByRole to avoid matching the submit button
    await waitFor(() => expect(screen.getByRole('heading', { name: /create goal/i })).toBeInTheDocument())
  })

  it('shows an error if name is empty and submit is attempted', async () => {
    await renderGoals()
    await user.click(screen.getByRole('button', { name: /new goal/i }))
    await waitFor(() => screen.getByRole('heading', { name: /create goal/i }))
    await user.click(screen.getByRole('button', { name: /create goal/i }))
    await waitFor(() => expect(screen.getByText(/name is required/i)).toBeInTheDocument())
  })

  // ── Savings goals tab ─────────────────────────────────────────────────────────
  it('shows savings goal card after switching to Savings Goals tab', async () => {
    await renderGoals()
    await user.click(screen.getByRole('tab', { name: /savings goals/i }))
    await waitFor(() => expect(screen.getByText('Emergency Fund')).toBeInTheDocument())
  })

  it('shows "40%" progress for 2000/5000 savings goal', async () => {
    await renderGoals()
    await user.click(screen.getByRole('tab', { name: /savings goals/i }))
    await waitFor(() => {
      const text = document.body.textContent ?? ''
      expect(text).toContain('40%')
    })
  })

  // ── Obligations tab ───────────────────────────────────────────────────────────
  it('shows obligation name after switching to Obligations tab', async () => {
    await renderGoals()
    await user.click(screen.getByRole('tab', { name: /obligations/i }))
    await waitFor(() => expect(screen.getByText(/car purchase/i)).toBeInTheDocument())
  })

  it('shows the "New Obligation" button on the obligations tab', async () => {
    await renderGoals()
    await user.click(screen.getByRole('tab', { name: /obligations/i }))
    await waitFor(() => expect(screen.getByRole('button', { name: /new obligation/i })).toBeInTheDocument())
  })
})

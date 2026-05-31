/**
 * Layer 4 — Dashboard page component tests.
 * Mocks: useDashboard hook, useAccounts hook, useAccountStore, react-router-dom.
 */
import React from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { MemoryRouter } from 'react-router-dom'

// ── Mocks ─────────────────────────────────────────────────────────────────────
vi.mock('../../src/renderer/src/hooks/useDashboard', () => ({ useDashboard: vi.fn() }))
vi.mock('../../src/renderer/src/hooks/useAccounts',  () => ({ useAccounts:  vi.fn() }))
vi.mock('../../src/renderer/src/stores/accountStore', () => ({ useAccountStore: vi.fn() }))

import { useDashboard }   from '../../src/renderer/src/hooks/useDashboard'
import { useAccounts }    from '../../src/renderer/src/hooks/useAccounts'
import { useAccountStore } from '../../src/renderer/src/stores/accountStore'
import Dashboard from '../../src/renderer/src/pages/Dashboard'

const mockUseDashboard   = vi.mocked(useDashboard)
const mockUseAccounts    = vi.mocked(useAccounts)
const mockUseAccountStore = vi.mocked(useAccountStore)

// ── Fixture data ──────────────────────────────────────────────────────────────
const ACCOUNTS = [
  { id: 'a1', bankName: 'Eurobank',   iban: 'GR001', balance: 4250.80, currency: 'EUR' },
  { id: 'a2', bankName: 'Alpha Bank', iban: 'GR002', balance: 1890.35, currency: 'EUR' },
]

const FORECAST_POINTS = [
  { date: new Date('2026-05-01'), balance: 6000 },
  { date: new Date('2026-05-15'), balance: 6200 },
  { date: new Date('2026-05-28'), balance: 6100 },
]

const PORTFOLIOS = [
  { id: 'p1', name: 'Stocks', platform: 'Degiro', totalValue: 12000, currency: 'EUR', type: 'brokerage' as const },
]

const GOALS = [
  { type: 'savings' as const, id: 'g1', name: 'Emergency Fund', targetAmount: 5000, currentAmount: 2000 },
  { type: 'expense' as const, id: 'g2', name: 'Food Budget',    limitAmount: 400, period: 'monthly' as const, notificationThreshold: 80 },
]

const NEWS = [
  { id: 'n1', title: 'Markets rally on positive data', source: 'Reuters', url: 'http://x.com', publishedAt: new Date('2026-05-28T10:00:00'), tags: ['markets'] },
]

function defaultDashboard(overrides = {}) {
  return {
    forecastPoints:     FORECAST_POINTS,
    netWorth:           18141.15,
    portfolios:         PORTFOLIOS,
    allAssets:          [],
    goals:              GOALS,
    newsArticles:       NEWS,
    obligationReserved: 0,
    connections:        [],
    isLoading:          false,
    forecastPeriod:     '1m' as const,
    setForecastPeriod:  vi.fn(),
    reload:             vi.fn(),
    refreshConnections: vi.fn(),
    ...overrides,
  }
}

function renderDashboard() {
  return render(
    <MemoryRouter>
      <Dashboard />
    </MemoryRouter>,
  )
}

// ─────────────────────────────────────────────────────────────────────────────

describe('Dashboard page', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockUseDashboard.mockReturnValue(defaultDashboard())
    mockUseAccounts.mockReturnValue({ accounts: ACCOUNTS, isLoading: false, sync: vi.fn(), connect: vi.fn(), deleteAccount: vi.fn() })
    mockUseAccountStore.mockReturnValue({ accounts: ACCOUNTS, selectedAccountId: null, totalBalance: 6141.15, isLoading: false, setAccounts: vi.fn(), selectAccount: vi.fn(), setTotalBalance: vi.fn(), setLoading: vi.fn() } as ReturnType<typeof useAccountStore>)
  })

  // ── Loading ───────────────────────────────────────────────────────────────────
  it('renders a spinner when loading', () => {
    mockUseDashboard.mockReturnValue(defaultDashboard({ isLoading: true }))
    mockUseAccounts.mockReturnValue({ accounts: [], isLoading: true, sync: vi.fn(), connect: vi.fn(), deleteAccount: vi.fn() })
    const { container } = renderDashboard()
    // Should NOT show account data
    expect(container.textContent).not.toContain('Eurobank')
  })

  // ── Net worth / balances ──────────────────────────────────────────────────────
  it('shows EUR total balance in the hero section', () => {
    renderDashboard()
    // 4250.80 + 1890.35 = 6141.15 EUR — formatted in el-GR locale
    const text = document.body.textContent ?? ''
    expect(text).toContain('6.141')
  })

  it('renders account bank names in the accounts strip', () => {
    renderDashboard()
    expect(screen.getByText('Eurobank')).toBeInTheDocument()
    expect(screen.getByText('Alpha Bank')).toBeInTheDocument()
  })

  // ── Goals sidebar ─────────────────────────────────────────────────────────────
  it('shows the goals section heading', () => {
    renderDashboard()
    expect(screen.getByText(/financial goals/i)).toBeInTheDocument()
  })

  it('renders goal names', () => {
    renderDashboard()
    expect(screen.getByText('Emergency Fund')).toBeInTheDocument()
    expect(screen.getByText('Food Budget')).toBeInTheDocument()
  })

  it('shows "No goals set yet" when goals list is empty', () => {
    mockUseDashboard.mockReturnValue(defaultDashboard({ goals: [] }))
    renderDashboard()
    expect(screen.getByText(/no goals set yet/i)).toBeInTheDocument()
  })

  // ── News section ──────────────────────────────────────────────────────────────
  it('renders the latest news article title', () => {
    renderDashboard()
    expect(screen.getByText(/markets rally/i)).toBeInTheDocument()
  })

  it('shows "No news available" when newsArticles is empty', () => {
    mockUseDashboard.mockReturnValue(defaultDashboard({ newsArticles: [] }))
    renderDashboard()
    expect(screen.getByText(/no news available/i)).toBeInTheDocument()
  })

  // ── Forecast chart ────────────────────────────────────────────────────────────
  it('renders period selector buttons (1w, 1m, 1y)', () => {
    renderDashboard()
    expect(screen.getByText('1w')).toBeInTheDocument()
    expect(screen.getByText('1m')).toBeInTheDocument()
    expect(screen.getByText('1y')).toBeInTheDocument()
  })

  it('calls setForecastPeriod when a period button is clicked', () => {
    const setForecastPeriod = vi.fn()
    mockUseDashboard.mockReturnValue(defaultDashboard({ setForecastPeriod }))
    renderDashboard()
    fireEvent.click(screen.getByText('1w'))
    expect(setForecastPeriod).toHaveBeenCalledWith('1w')
  })

  // ── AI widget ─────────────────────────────────────────────────────────────────
  it('renders the AI widget with "Ask AI anything" CTA', () => {
    renderDashboard()
    expect(screen.getByText(/ask ai anything/i)).toBeInTheDocument()
  })

  // ── Portfolio ─────────────────────────────────────────────────────────────────
  it('renders portfolio platform names in the allocation chart', () => {
    renderDashboard()
    expect(screen.getByText('Degiro')).toBeInTheDocument()
  })

  it('shows "No portfolios connected" when portfolios is empty', () => {
    mockUseDashboard.mockReturnValue(defaultDashboard({ portfolios: [] }))
    renderDashboard()
    expect(screen.getByText(/no portfolios connected/i)).toBeInTheDocument()
  })
})

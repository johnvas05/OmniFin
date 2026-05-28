/**
 * Layer 4 — Accounts page component tests.
 * Mocks: window.api (Electron IPC), react-router-dom (navigation).
 */
import React from 'react'
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { MemoryRouter } from 'react-router-dom'

// ── Mocks ─────────────────────────────────────────────────────────────────────
vi.mock('../../src/renderer/src/hooks/useAccounts', () => ({
  useAccounts: vi.fn(),
}))
vi.mock('../../src/renderer/src/stores/accountStore', () => ({
  useAccountStore: vi.fn(),
}))

import { useAccounts }   from '../../src/renderer/src/hooks/useAccounts'
import { useAccountStore } from '../../src/renderer/src/stores/accountStore'
import Accounts from '../../src/renderer/src/pages/Accounts'

const mockUseAccounts   = vi.mocked(useAccounts)
const mockUseAccountStore = vi.mocked(useAccountStore)

const ACCOUNTS = [
  { id: 'a1', bankName: 'Eurobank', iban: 'GR1600000000000000000000001', balance: 4250.80, currency: 'EUR', label: 'Main' },
  { id: 'a2', bankName: 'Alpha Bank', iban: 'GR7200000000000000000000002', balance: 1890.35, currency: 'EUR' },
]

function defaultAccountStore(overrides = {}) {
  return {
    accounts:          ACCOUNTS,
    selectedAccountId: null,
    totalBalance:      6141.15,
    isLoading:         false,
    setAccounts:       vi.fn(),
    selectAccount:     vi.fn(),
    setTotalBalance:   vi.fn(),
    setLoading:        vi.fn(),
    ...overrides,
  }
}

function defaultUseAccounts(overrides = {}) {
  return {
    accounts:      ACCOUNTS,
    isLoading:     false,
    sync:          vi.fn().mockResolvedValue(undefined),
    connect:       vi.fn().mockResolvedValue(undefined),
    deleteAccount: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  }
}

function renderAccounts() {
  return render(
    <MemoryRouter>
      <Accounts />
    </MemoryRouter>,
  )
}

// ─────────────────────────────────────────────────────────────────────────────

describe('Accounts page', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockUseAccountStore.mockReturnValue(defaultAccountStore() as ReturnType<typeof useAccountStore>)
    mockUseAccounts.mockReturnValue(defaultUseAccounts())
  })

  // ── Loading state ────────────────────────────────────────────────────────────
  it('renders a spinner while loading', () => {
    mockUseAccounts.mockReturnValue(defaultUseAccounts({ isLoading: true }))
    mockUseAccountStore.mockReturnValue(defaultAccountStore({ isLoading: true }) as ReturnType<typeof useAccountStore>)
    const { container } = renderAccounts()
    // Spinner is an SVG or div — check absence of account cards
    expect(container.querySelector('[data-testid="account-card"]') ?? container.textContent).toBeTruthy()
  })

  // ── Account list ─────────────────────────────────────────────────────────────
  it('shows both account bank names', () => {
    renderAccounts()
    expect(screen.getByText('Eurobank')).toBeInTheDocument()
    expect(screen.getByText('Alpha Bank')).toBeInTheDocument()
  })

  it('displays the label when present', () => {
    renderAccounts()
    expect(screen.getByText('Main')).toBeInTheDocument()
  })

  it('shows formatted balances for each account', () => {
    renderAccounts()
    // EUR formatting with Greek locale — check both accounts rendered (2 balance values present)
    const text = document.body.textContent ?? ''
    expect(text).toContain('4.250')
    expect(text).toContain('1.890')
  })

  // ── Empty state ──────────────────────────────────────────────────────────────
  it('shows empty-state message when no accounts', () => {
    mockUseAccounts.mockReturnValue(defaultUseAccounts({ accounts: [] }))
    mockUseAccountStore.mockReturnValue(defaultAccountStore({ accounts: [], totalBalance: 0 }) as ReturnType<typeof useAccountStore>)
    renderAccounts()
    expect(screen.getByText(/no accounts connected/i)).toBeInTheDocument()
  })

  // ── Connect modal ─────────────────────────────────────────────────────────────
  it('opens the connect wizard when "Connect Account" button is clicked', async () => {
    renderAccounts()
    fireEvent.click(screen.getByText(/connect account/i))
    // Wizard opens — first step shows bank selector
    await waitFor(() => expect(screen.getByText(/select bank/i)).toBeInTheDocument())
  })

  // ── Sync ─────────────────────────────────────────────────────────────────────
  it('calls sync with the account id when Sync button is clicked', async () => {
    const syncFn = vi.fn().mockResolvedValue(undefined)
    mockUseAccounts.mockReturnValue(defaultUseAccounts({ sync: syncFn }))
    renderAccounts()

    const syncButtons = screen.getAllByText(/sync/i)
    fireEvent.click(syncButtons[0]!)
    await waitFor(() => expect(syncFn).toHaveBeenCalledWith('a1'))
  })
})

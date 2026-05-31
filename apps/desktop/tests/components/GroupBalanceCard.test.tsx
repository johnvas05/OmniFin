/**
 * Layer 4 — GroupBalanceCard component tests.
 * Pure props-based component — no mocks required.
 */
import React from 'react'
import { render, screen } from '@testing-library/react'
import { describe, it, expect } from 'vitest'
import GroupBalanceCard from '../../src/renderer/src/components/domain/GroupBalanceCard'
import type { MemberBalance } from '@shared/schema'

// ── Fixtures ──────────────────────────────────────────────────────────────────
const SETTLED: MemberBalance = {
  memberId:   'm1',
  memberName: 'Alice',
  owes:       [],
  isOwed:     [],
  netBalance: 0,
}

const DEBTOR: MemberBalance = {
  memberId:   'm2',
  memberName: 'Bob',
  owes: [
    { to: 'm1', toName: 'Alice', amount: 30 },
    { to: 'm3', toName: 'Carol', amount: 20 },
  ],
  isOwed:     [],
  netBalance: -50,
}

const CREDITOR: MemberBalance = {
  memberId:   'm3',
  memberName: 'Carol',
  owes:       [],
  isOwed: [
    { from: 'm2', fromName: 'Bob',   amount: 20 },
    { from: 'm4', fromName: 'Dave',  amount: 10 },
  ],
  netBalance: 30,
}

// ─────────────────────────────────────────────────────────────────────────────

describe('GroupBalanceCard', () => {

  // ── Member name ───────────────────────────────────────────────────────────────
  it('renders the member name', () => {
    render(<GroupBalanceCard balance={SETTLED} />)
    expect(screen.getByText('Alice')).toBeInTheDocument()
  })

  // ── Settled state ─────────────────────────────────────────────────────────────
  it('shows "Settled" badge when netBalance is zero', () => {
    render(<GroupBalanceCard balance={SETTLED} />)
    expect(screen.getByText('Settled')).toBeInTheDocument()
  })

  it('does not show net balance footer when settled', () => {
    render(<GroupBalanceCard balance={SETTLED} />)
    expect(screen.queryByText(/net balance/i)).toBeNull()
  })

  it('does not render owes or is-owed sections when both are empty', () => {
    render(<GroupBalanceCard balance={SETTLED} />)
    expect(screen.queryByText(/owes/i)).toBeNull()
    expect(screen.queryByText(/is owed/i)).toBeNull()
  })

  // ── Debtor state ──────────────────────────────────────────────────────────────
  it('shows "Owes" badge for negative net balance', () => {
    render(<GroupBalanceCard balance={DEBTOR} />)
    // badge and section header both contain "owes"
    expect(screen.getAllByText(/owes/i).length).toBeGreaterThan(0)
  })

  it('renders member name for debtor', () => {
    render(<GroupBalanceCard balance={DEBTOR} />)
    expect(screen.getByText('Bob')).toBeInTheDocument()
  })

  it('lists each debt recipient name', () => {
    render(<GroupBalanceCard balance={DEBTOR} />)
    expect(screen.getByText(/→ Alice/)).toBeInTheDocument()
    expect(screen.getByText(/→ Carol/)).toBeInTheDocument()
  })

  it('shows net balance footer for debtor', () => {
    render(<GroupBalanceCard balance={DEBTOR} />)
    expect(screen.getByText(/net balance/i)).toBeInTheDocument()
  })

  it('does not show is-owed section when owes array is empty', () => {
    render(<GroupBalanceCard balance={DEBTOR} />)
    // The badge says "Owes ..." and the section header would say "Owes" too
    // but "Is owed" section should not appear
    expect(screen.queryByText(/← /)).toBeNull()
  })

  // ── Creditor state ────────────────────────────────────────────────────────────
  it('shows "Is owed" badge for positive net balance', () => {
    render(<GroupBalanceCard balance={CREDITOR} />)
    // badge and section header both contain "is owed"
    expect(screen.getAllByText(/is owed/i).length).toBeGreaterThan(0)
  })

  it('renders member name for creditor', () => {
    render(<GroupBalanceCard balance={CREDITOR} />)
    expect(screen.getByText('Carol')).toBeInTheDocument()
  })

  it('lists each creditor source name', () => {
    render(<GroupBalanceCard balance={CREDITOR} />)
    expect(screen.getByText(/← Bob/)).toBeInTheDocument()
    expect(screen.getByText(/← Dave/)).toBeInTheDocument()
  })

  it('shows net balance footer for creditor', () => {
    render(<GroupBalanceCard balance={CREDITOR} />)
    expect(screen.getByText(/net balance/i)).toBeInTheDocument()
  })

  it('does not show owes section when owes array is empty', () => {
    render(<GroupBalanceCard balance={CREDITOR} />)
    expect(screen.queryByText(/→ /)).toBeNull()
  })

  // ── Near-zero precision boundary ──────────────────────────────────────────────
  it('treats netBalance of 0.001 (below threshold) as settled', () => {
    const nearlySame: MemberBalance = { ...SETTLED, netBalance: 0.001 }
    render(<GroupBalanceCard balance={nearlySame} />)
    expect(screen.getByText('Settled')).toBeInTheDocument()
  })

  it('treats netBalance of 0.01 (above threshold) as owed', () => {
    const justAbove: MemberBalance = { ...SETTLED, netBalance: 0.01 }
    render(<GroupBalanceCard balance={justAbove} />)
    expect(screen.getByText(/is owed/i)).toBeInTheDocument()
  })

  it('treats netBalance of -0.01 (above negative threshold) as owes', () => {
    const justBelow: MemberBalance = { ...SETTLED, netBalance: -0.01 }
    render(<GroupBalanceCard balance={justBelow} />)
    expect(screen.getAllByText(/owes/i).length).toBeGreaterThan(0)
  })
})

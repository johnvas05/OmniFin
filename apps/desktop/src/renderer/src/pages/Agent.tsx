import React, { useState, useRef, useEffect } from 'react'
import Spinner from '../components/ui/Spinner'
import Button from '../components/ui/Button'
import type { AgentInput, AgentResponse } from '@shared/schema'
import {
  useAgentStore,
  type AgentAction as Action,
  type AgentEntityType as EntityType,
  type AdvisableAsset,
  type HistoryEntry,
  type AgentStep as Step,
} from '../stores/agentStore'

const NL_CATEGORY_ICONS: Record<string, string> = {
  'Vehicle':     '🚗',
  'Real Estate': '🏠',
  'Jewelry':     '💎',
  'Art':         '🎨',
  'Electronics': '💻',
  'Other':       '📦',
}

const ENTITY_TYPES: EntityType[] = [
  { value: 'expense',       label: 'Expense',       icon: '💸' },
  { value: 'income',        label: 'Income',        icon: '💰' },
  { value: 'goal',          label: 'Goal',          icon: '🎯' },
  { value: 'investment',    label: 'Investment',    icon: '📊' },
  { value: 'asset',         label: 'Asset',         icon: '🏠' },
  { value: 'group_expense', label: 'Group Expense', icon: '👥' },
]

const ENTITY_TYPES_DELETE: EntityType[] = [
  { value: 'expense',    label: 'Expense',    icon: '💸' },
  { value: 'income',     label: 'Income',     icon: '💰' },
  { value: 'goal',       label: 'Goal',       icon: '🎯' },
  { value: 'investment', label: 'Investment', icon: '📊' },
  { value: 'asset',      label: 'Asset',      icon: '🏠' },
]

function ChatBubble({ entry }: { entry: HistoryEntry }) {
  const isUser = entry.role === 'user'
  return (
    <div style={{ display: 'flex', flexDirection: isUser ? 'row-reverse' : 'row', gap: '0.6rem', alignItems: 'flex-start' }}>
      <div style={{
        width: 32, height: 32, borderRadius: '50%', flexShrink: 0,
        background: isUser ? 'var(--color-accent)' : 'var(--color-surface)',
        border: '1px solid var(--color-border)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: '0.85rem',
      }}>
        {isUser ? '👤' : '🤖'}
      </div>
      <div style={{
        maxWidth: '72%',
        padding: '0.65rem 0.9rem',
        borderRadius: isUser ? '1rem 1rem 0.2rem 1rem' : '1rem 1rem 1rem 0.2rem',
        background: isUser
          ? 'rgba(0,200,150,0.12)'
          : entry.type === 'error'
          ? 'rgba(239,68,68,0.1)'
          : entry.type === 'clarification_needed'
          ? 'rgba(245,158,11,0.1)'
          : 'var(--color-surface)',
        border: `1px solid ${
          entry.type === 'error'
            ? 'rgba(239,68,68,0.3)'
            : entry.type === 'clarification_needed'
            ? 'rgba(245,158,11,0.3)'
            : isUser
            ? 'rgba(0,200,150,0.3)'
            : 'var(--color-border)'
        }`,
        fontSize: '0.875rem',
        color: 'var(--color-text)',
        lineHeight: 1.55,
        whiteSpace: 'pre-wrap',
      }}>
        {entry.content}
      </div>
    </div>
  )
}

function StepHeader({ step, action, entityLabel }: { step: Step; action: Action | null; entityLabel: string | null }) {
  const steps: { key: Step; label: string }[] = action === 'ADVICE'
    ? [
        { key: 'action', label: 'Action' },
        { key: 'asset',  label: 'Asset' },
        { key: 'result', label: 'Result' },
      ]
    : [
        { key: 'action', label: 'Action' },
        { key: 'entity', label: 'Category' },
        { key: 'input',  label: 'Describe' },
        { key: 'result', label: 'Result' },
      ]
  const inputKey = action === 'ADVICE' ? 'asset' : 'input'
  const active = steps.findIndex((s) => s.key === step || (step === 'processing' && s.key === inputKey))

  return (
    <div style={{ display: 'flex', gap: 0, marginBottom: '1.5rem' }}>
      {steps.map((s, i) => {
        const done    = i < active
        const current = i === active
        return (
          <React.Fragment key={s.key}>
            {i > 0 && (
              <div style={{
                flex: 1, height: 2, marginTop: '0.9rem',
                background: done ? 'var(--color-accent)' : 'var(--color-border)',
                transition: 'background 0.2s',
              }} />
            )}
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.3rem', minWidth: 60 }}>
              <div style={{
                width: 28, height: 28, borderRadius: '50%',
                border: `2px solid ${done || current ? 'var(--color-accent)' : 'var(--color-border)'}`,
                background: done ? 'var(--color-accent)' : 'transparent',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '0.75rem', fontWeight: 700,
                color: done ? '#0f1117' : current ? 'var(--color-accent)' : 'var(--color-muted)',
                transition: 'all 0.2s',
              }}>
                {done ? '✓' : i + 1}
              </div>
              <div style={{
                fontSize: '0.7rem', fontWeight: current ? 600 : 400,
                color: current ? 'var(--color-accent)' : done ? 'var(--color-text)' : 'var(--color-muted)',
                whiteSpace: 'nowrap',
              }}>
                {s.label}
                {s.key === 'action' && done && action && (
                  <span style={{ color: 'var(--color-accent)', marginLeft: '0.2rem' }}>{action}</span>
                )}
                {s.key === 'entity' && done && entityLabel && (
                  <span style={{ color: 'var(--color-accent)', marginLeft: '0.2rem' }}>{entityLabel}</span>
                )}
              </div>
            </div>
          </React.Fragment>
        )
      })}
    </div>
  )
}

export default function Agent(): React.JSX.Element {
  // Conversation + wizard state lives in a Zustand store so it survives tab
  // switches (this page unmounts on navigation). Session-scoped only.
  const {
    step,           setStep,
    action,         setAction,
    selectedEntity, setSelectedEntity,
    selectedAsset,  setSelectedAsset,
    userInput,      setUserInput,
    history,        setHistory,
    lastResponse,   setLastResponse,
    isProcessing,   setIsProcessing,
    resetWizard,
  } = useAgentStore()

  // Transient (re-fetched on demand) — no need to persist the asset list.
  const [assets,        setAssets]        = useState<AdvisableAsset[]>([])
  const [assetsLoading, setAssetsLoading] = useState(false)
  const textareaRef  = useRef<HTMLTextAreaElement>(null)
  const bottomRef    = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (step === 'input') textareaRef.current?.focus()
  }, [step])

  // Re-hydrate the asset list if we return to the asset step after a tab switch
  // (the list itself is transient and not persisted in the store).
  useEffect(() => {
    if (action === 'ADVICE' && step === 'asset' && assets.length === 0 && !assetsLoading) {
      void loadAssets()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, action])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [history, step])

  function reset() {
    resetWizard()
  }

  function pickAction(a: Action) {
    setAction(a)
    if (a === 'ADVICE') {
      setStep('asset')
      void loadAssets()
    } else if (a === 'CASH') {
      setStep('input')
    } else {
      setStep('entity')
    }
  }

  function pickEntity(e: EntityType) {
    setSelectedEntity(e)
    setStep('input')
  }

  async function loadAssets() {
    setAssetsLoading(true)
    try {
      const [nl, portfolios] = await Promise.all([
        window.api['asset:list'](),
        window.api['portfolio:list'](),
      ])
      const invLists = await Promise.all(portfolios.map((p) => window.api['portfolio:assets'](p.id)))
      const combined: AdvisableAsset[] = [
        ...invLists.flat().map((a) => ({
          assetKind: 'investment' as const,
          id:        a.id,
          label:     `${a.name} (${a.symbol})`,
          sub:       `${a.quantity} × €${a.currentPrice.toFixed(2)} · ${a.assetType}`,
          icon:      '📊',
        })),
        ...nl.map((a) => ({
          assetKind: 'non_liquid' as const,
          id:        a.id,
          label:     a.name,
          sub:       `${a.category} · €${a.estimatedValue.toFixed(2)}`,
          icon:      NL_CATEGORY_ICONS[a.category] ?? '📦',
        })),
      ]
      setAssets(combined)
    } catch (err) {
      console.error(err)
      setAssets([])
    } finally {
      setAssetsLoading(false)
    }
  }

  // Shared response handling for both process() and advise().
  function handleResponse(response: AgentResponse) {
    setLastResponse(response)
    setHistory((h) => [...h, {
      role:    'agent',
      content: response.message,
      type:    response.type,
      data:    response.type === 'success' ? response.data : undefined,
    }])
    setStep('result')
  }

  function handleError(err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unexpected error — please try again.'
    setHistory((h) => [...h, { role: 'agent', content: msg, type: 'error' }])
    setStep('result')
  }

  async function submitAdvice() {
    if (!selectedAsset) return
    const question = userInput.trim()
    setHistory((h) => [...h, {
      role:    'user',
      content: `Advice on ${selectedAsset.label}${question ? `: "${question}"` : ''}`,
    }])
    setUserInput('')
    setStep('processing')
    setIsProcessing(true)
    try {
      const response = await window.api['agent:advise']({
        assetKind: selectedAsset.assetKind,
        assetId:   selectedAsset.id,
        question:  question || undefined,
      })
      handleResponse(response)
    } catch (err) {
      handleError(err)
    } finally {
      setIsProcessing(false)
    }
  }

  async function submitBulkCash() {
    if (!userInput.trim()) return
    setHistory((h) => [...h, { role: 'user', content: userInput.trim() }])
    setUserInput('')
    setStep('processing')
    setIsProcessing(true)
    try {
      const response = await window.api['agent:bulkCash']({ userInput: userInput.trim() })
      handleResponse(response)
    } catch (err) {
      handleError(err)
    } finally {
      setIsProcessing(false)
    }
  }

  async function submit() {
    if (action === 'ADVICE') return submitAdvice()
    if (action === 'CASH')   return submitBulkCash()
    if (!action || !selectedEntity || !userInput.trim()) return
    const input: AgentInput = {
      action,
      entityType: selectedEntity.value,
      userInput:  userInput.trim(),
    }

    setHistory((h) => [...h, {
      role:    'user',
      content: `${action} ${selectedEntity.label}: "${userInput.trim()}"`,
    }])
    setUserInput('')
    setStep('processing')
    setIsProcessing(true)

    try {
      const response = await window.api['agent:process'](input)
      handleResponse(response)
    } catch (err) {
      handleError(err)
    } finally {
      setIsProcessing(false)
    }
  }

  const entityOptions = action === 'ADD' ? ENTITY_TYPES : ENTITY_TYPES_DELETE

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', maxWidth: 700, margin: '0 auto' }}>

      {/* Page header */}
      <div>
        <h1 style={{ fontSize: '1.4rem', fontWeight: 700, color: 'var(--color-text)' }}>AI Financial Agent</h1>
        <p style={{ fontSize: '0.85rem', color: 'var(--color-muted)', marginTop: '0.2rem' }}>
          Describe a financial action in natural language — the agent extracts the details and provides personalised advice.
        </p>
      </div>

      {/* Step progress */}
      {history.length === 0 && (
        <StepHeader step={step} action={action} entityLabel={selectedEntity?.label ?? null} />
      )}

      {/* Chat history */}
      {history.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          {history.map((entry, i) => (
            <ChatBubble key={i} entry={entry} />
          ))}
          {isProcessing && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <div style={{
                width: 32, height: 32, borderRadius: '50%',
                background: 'var(--color-surface)', border: '1px solid var(--color-border)',
                display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.85rem',
              }}>
                🤖
              </div>
              <div style={{
                padding: '0.65rem 0.9rem',
                background: 'var(--color-surface)', border: '1px solid var(--color-border)',
                borderRadius: '1rem 1rem 1rem 0.2rem',
                display: 'flex', alignItems: 'center', gap: '0.5rem',
                color: 'var(--color-muted)', fontSize: '0.875rem',
              }}>
                <Spinner size={14} />
                Analysing…
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>
      )}

      {/* ── Step panels ── */}
      <div style={{
        background: 'var(--color-surface)', border: '1px solid var(--color-border)',
        borderRadius: '0.75rem', padding: '1.5rem',
      }}>

        {/* Step 1: Action */}
        {step === 'action' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <p style={{ fontSize: '0.875rem', color: 'var(--color-muted)', textAlign: 'center' }}>
              What would you like to do?
            </p>
            <div style={{ display: 'flex', gap: '1rem' }}>
              {([
                { value: 'CASH',   icon: '💵',  color: 'var(--color-positive)', desc: 'Log cash expenses or income fast — type multiple at once' },
                { value: 'ADD',    icon: '➕',  color: 'var(--color-accent)',   desc: 'Record a goal, investment, or asset' },
                { value: 'DELETE', icon: '🗑️', color: 'var(--color-negative)', desc: 'Remove an existing entry' },
                { value: 'ADVICE', icon: '💡',  color: 'var(--color-accent)',   desc: 'Get advice on an asset you own' },
              ] as { value: Action; icon: string; color: string; desc: string }[]).map((a) => (
                <button
                  key={a.value}
                  onClick={() => pickAction(a.value)}
                  style={{
                    flex: 1, padding: '1.5rem 1rem',
                    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem',
                    background: 'var(--color-bg)', border: '2px solid var(--color-border)',
                    borderRadius: '0.625rem', cursor: 'pointer', fontFamily: 'inherit',
                    color: 'var(--color-text)', transition: 'border-color 0.15s',
                  }}
                  onMouseEnter={(e) => { e.currentTarget.style.borderColor = 'var(--color-accent)' }}
                  onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'var(--color-border)' }}
                >
                  <span style={{ fontSize: '2rem' }}>{a.icon}</span>
                  <span style={{ fontWeight: 700, fontSize: '1rem', color: a.color }}>{a.value}</span>
                  <span style={{ fontSize: '0.78rem', color: 'var(--color-muted)', textAlign: 'center' }}>
                    {a.desc}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Step 2: Entity type */}
        {step === 'entity' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <p style={{ fontSize: '0.875rem', color: 'var(--color-muted)', textAlign: 'center' }}>
              What type of entry?
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.6rem' }}>
              {entityOptions.map((e, i) => (
                <button
                  key={i}
                  onClick={() => pickEntity(e)}
                  style={{
                    padding: '0.85rem 0.5rem',
                    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.3rem',
                    background: 'var(--color-bg)', border: '2px solid var(--color-border)',
                    borderRadius: '0.5rem', cursor: 'pointer', fontFamily: 'inherit',
                    transition: 'border-color 0.15s',
                  }}
                  onMouseEnter={(el) => { el.currentTarget.style.borderColor = 'var(--color-accent)' }}
                  onMouseLeave={(el) => { el.currentTarget.style.borderColor = 'var(--color-border)' }}
                >
                  <span style={{ fontSize: '1.35rem' }}>{e.icon}</span>
                  <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--color-text)' }}>{e.label}</span>
                </button>
              ))}
            </div>
            <Button variant="ghost" size="sm" onClick={() => setStep('action')}>← Back</Button>
          </div>
        )}

        {/* Step (advice): Asset selection */}
        {step === 'asset' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <p style={{ fontSize: '0.875rem', color: 'var(--color-muted)', textAlign: 'center' }}>
              Which asset would you like advice on?
            </p>

            {assetsLoading ? (
              <div style={{ display: 'flex', justifyContent: 'center', padding: '1.5rem' }}>
                <Spinner size={24} />
              </div>
            ) : assets.length === 0 ? (
              <div style={{ textAlign: 'center', color: 'var(--color-muted)', fontSize: '0.85rem', padding: '1rem' }}>
                You don&apos;t have any investments or assets yet. Add some first, then come back for advice.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', maxHeight: 280, overflowY: 'auto' }}>
                {assets.map((a) => {
                  const selected = selectedAsset?.id === a.id && selectedAsset?.assetKind === a.assetKind
                  return (
                    <button
                      key={`${a.assetKind}-${a.id}`}
                      onClick={() => setSelectedAsset(a)}
                      style={{
                        display: 'flex', alignItems: 'center', gap: '0.75rem', textAlign: 'left',
                        padding: '0.7rem 0.85rem', borderRadius: '0.5rem', cursor: 'pointer', fontFamily: 'inherit',
                        background: selected ? 'rgba(0,200,150,0.08)' : 'var(--color-bg)',
                        border: `2px solid ${selected ? 'var(--color-accent)' : 'var(--color-border)'}`,
                        transition: 'border-color 0.15s',
                      }}
                      onMouseEnter={(el) => { if (!selected) el.currentTarget.style.borderColor = 'var(--color-accent)' }}
                      onMouseLeave={(el) => { if (!selected) el.currentTarget.style.borderColor = 'var(--color-border)' }}
                    >
                      <span style={{ fontSize: '1.4rem' }}>{a.icon}</span>
                      <span style={{ display: 'flex', flexDirection: 'column', gap: '0.1rem', minWidth: 0 }}>
                        <span style={{ fontWeight: 600, fontSize: '0.85rem', color: 'var(--color-text)' }}>{a.label}</span>
                        <span style={{ fontSize: '0.75rem', color: 'var(--color-muted)' }}>{a.sub}</span>
                      </span>
                      <span style={{ marginLeft: 'auto', fontSize: '0.68rem', color: 'var(--color-muted)', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                        {a.assetKind === 'investment' ? 'Investment' : 'Asset'}
                      </span>
                    </button>
                  )
                })}
              </div>
            )}

            <textarea
              value={userInput}
              onChange={(e) => setUserInput(e.target.value)}
              placeholder="Optional: ask a specific question, e.g. “Should I sell this?”"
              rows={2}
              style={{
                width: '100%', padding: '0.75rem',
                background: 'var(--color-bg)', border: '1px solid var(--color-border)',
                borderRadius: '0.5rem', color: 'var(--color-text)', fontSize: '0.875rem',
                resize: 'vertical', fontFamily: 'inherit', lineHeight: 1.55, boxSizing: 'border-box',
              }}
            />

            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'space-between', alignItems: 'center' }}>
              <Button variant="ghost" size="sm" onClick={() => setStep('action')}>← Back</Button>
              <Button variant="primary" onClick={() => void submit()} disabled={!selectedAsset}>
                Get advice →
              </Button>
            </div>
          </div>
        )}

        {/* Step 3: Natural language input */}
        {step === 'input' && (action === 'CASH' || selectedEntity) && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{
              display: 'flex', alignItems: 'center', gap: '0.5rem',
              padding: '0.5rem 0.75rem', borderRadius: '0.375rem',
              background: action === 'CASH' ? 'rgba(0,200,100,0.06)' : 'rgba(0,200,150,0.06)',
              border: `1px solid ${action === 'CASH' ? 'rgba(0,200,100,0.2)' : 'rgba(0,200,150,0.2)'}`,
              fontSize: '0.82rem', color: action === 'CASH' ? 'var(--color-positive)' : 'var(--color-accent)',
            }}>
              {action === 'CASH' ? (
                <span>💵 Cash Entry — describe as many transactions as you like</span>
              ) : (
                <>
                  <span>{action === 'ADD' ? '➕' : '🗑️'} {action}</span>
                  <span style={{ color: 'var(--color-border)' }}>·</span>
                  <span>{selectedEntity!.icon} {selectedEntity!.label}</span>
                </>
              )}
            </div>
            <textarea
              ref={textareaRef}
              value={userInput}
              onChange={(e) => setUserInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                  e.preventDefault()
                  if (userInput.trim()) void submit()
                }
              }}
              placeholder={
                action === 'CASH'
                  ? 'e.g. "coffee 3, lunch 12.50, bus 2, groceries 45 — all today"'
                  : action === 'ADD'
                  ? selectedEntity!.label === 'Goal'
                    ? 'e.g. "Save €5000 for a holiday by December"'
                    : selectedEntity!.label === 'Investment'
                    ? 'e.g. "Bought 10 shares of Apple at €180 each"'
                    : selectedEntity!.label === 'Asset'
                    ? 'e.g. "My car, a 2020 Toyota Corolla, worth about €14000"'
                    : `Describe the ${selectedEntity!.label.toLowerCase()} you want to add…`
                  : `Describe the ${selectedEntity!.label.toLowerCase()} you want to remove…`
              }
              rows={action === 'CASH' ? 3 : 4}
              style={{
                width: '100%', padding: '0.75rem',
                background: 'var(--color-bg)', border: '1px solid var(--color-border)',
                borderRadius: '0.5rem', color: 'var(--color-text)', fontSize: '0.875rem',
                resize: 'vertical', fontFamily: 'inherit', lineHeight: 1.55, boxSizing: 'border-box',
              }}
            />
            <p style={{ fontSize: '0.72rem', color: 'var(--color-muted)', marginTop: '-0.5rem' }}>
              Press Ctrl+Enter to submit
            </p>
            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'space-between', alignItems: 'center' }}>
              <Button variant="ghost" size="sm" onClick={() => setStep(action === 'CASH' ? 'action' : 'entity')}>← Back</Button>
              <Button
                variant="primary"
                onClick={() => void submit()}
                disabled={!userInput.trim()}
              >
                {action === 'CASH' ? 'Save transactions →' : 'Send to Agent →'}
              </Button>
            </div>
          </div>
        )}

        {/* Processing */}
        {step === 'processing' && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem', padding: '1.5rem' }}>
            <Spinner size={28} />
            <p style={{ color: 'var(--color-muted)', fontSize: '0.875rem' }}>Extracting entities and generating advice…</p>
          </div>
        )}

        {/* Step 4: Result */}
        {step === 'result' && lastResponse && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {lastResponse.type === 'success' && (
              <>
                {(() => {
                  const d        = lastResponse.data as Record<string, unknown> | undefined
                  const persisted = d?.['_persisted'] === true
                  const deleted   = d?.['_deleted']   === true
                  const advice    = d?.['_advice']    === true
                  const bulk      = d?.['_bulk']      === true
                  const count     = bulk ? Number(d?.['count'] ?? 0) : 0
                  return (
                    <div style={{
                      display: 'flex', alignItems: 'center', gap: '0.5rem',
                      padding: '0.6rem 0.85rem', borderRadius: '0.375rem',
                      background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.25)',
                      color: 'var(--color-positive)', fontSize: '0.875rem', fontWeight: 600,
                    }}>
                      {advice
                        ? `💡 Advice on ${String(d?.['_asset'] ?? 'your asset')}`
                        : bulk
                        ? `✓ ${count} cash transaction${count !== 1 ? 's' : ''} saved`
                        : persisted
                        ? '✓ Saved to your financial records'
                        : deleted
                        ? '✓ Entry removed from your records'
                        : '✓ Entry processed'}
                    </div>
                  )
                })()}
                {lastResponse.data && typeof lastResponse.data === 'object'
                  && (lastResponse.data as Record<string, unknown>)['_advice'] !== true && (() => {
                    const d    = lastResponse.data as Record<string, unknown>
                    const bulk = d['_bulk'] === true
                    if (bulk) {
                      const txs = (d['transactions'] as { type: string; amount: number; description?: string | null; date?: string | null }[]) ?? []
                      return txs.length > 0 ? (
                        <div style={{
                          background: 'var(--color-bg)', border: '1px solid var(--color-border)',
                          borderRadius: '0.5rem', overflow: 'hidden',
                        }}>
                          {txs.map((t, i) => (
                            <div key={i} style={{
                              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                              padding: '0.5rem 0.85rem',
                              borderBottom: i < txs.length - 1 ? '1px solid var(--color-border)' : 'none',
                              fontSize: '0.82rem',
                            }}>
                              <span style={{ color: 'var(--color-muted)' }}>{t.description ?? '—'}</span>
                              <span style={{ fontWeight: 600, color: t.type === 'expense' ? 'var(--color-negative)' : 'var(--color-positive)' }}>
                                {t.type === 'expense' ? '−' : '+'}€{Math.abs(t.amount).toFixed(2)}
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : null
                    }
                    return (
                      <div style={{
                        background: 'var(--color-bg)', border: '1px solid var(--color-border)',
                        borderRadius: '0.5rem', padding: '0.85rem',
                        fontSize: '0.8rem', color: 'var(--color-muted)',
                      }}>
                        <div style={{ fontWeight: 600, color: 'var(--color-text)', marginBottom: '0.5rem', fontSize: '0.82rem' }}>
                          Extracted Data
                        </div>
                        {Object.entries(d)
                          .filter(([k, v]) => v !== null && v !== undefined && !k.startsWith('_'))
                          .map(([k, v]) => (
                            <div key={k} style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.2rem' }}>
                              <span style={{ fontWeight: 500, minWidth: 90, color: 'var(--color-muted)' }}>
                                {k.replace(/([A-Z])/g, ' $1').toLowerCase()}:
                              </span>
                              <span style={{ color: 'var(--color-text)' }}>{String(v)}</span>
                            </div>
                          ))}
                      </div>
                    )
                  })()}
              </>
            )}

            {lastResponse.type === 'clarification_needed' && (
              <div style={{
                padding: '0.75rem', borderRadius: '0.5rem',
                background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.25)',
                color: 'var(--color-warning)', fontSize: '0.875rem',
              }}>
                <div style={{ fontWeight: 600, marginBottom: '0.3rem' }}>More information needed</div>
                <div style={{ color: 'var(--color-muted)', fontSize: '0.82rem' }}>
                  Missing: {lastResponse.missing.join(', ')}
                </div>
              </div>
            )}

            {lastResponse.type === 'error' && (
              <div style={{
                padding: '0.75rem', borderRadius: '0.5rem',
                background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.25)',
                color: 'var(--color-negative)', fontSize: '0.875rem',
              }}>
                {lastResponse.message}
              </div>
            )}

            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'space-between' }}>
              <Button
                variant="ghost"
                onClick={() => {
                  setStep(action === 'ADVICE' ? 'asset' : 'input')
                  setLastResponse(null)
                  setHistory((h) => h.slice(0, -1))
                  if (action === 'CASH') setUserInput('')
                }}
              >
                ← Try again
              </Button>
              <Button variant="primary" onClick={reset}>
                New action
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* History clear button */}
      {history.length > 0 && step !== 'processing' && (
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <Button variant="ghost" size="sm" onClick={() => { reset(); setHistory([]) }}>
            Clear history
          </Button>
        </div>
      )}
    </div>
  )
}

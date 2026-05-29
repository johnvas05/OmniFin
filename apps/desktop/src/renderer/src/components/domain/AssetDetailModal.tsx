import { useState, useEffect } from 'react'
import type { Asset, AssetInsight, NewsArticle } from '@shared/schema'
import Modal from '../ui/Modal'
import Button from '../ui/Button'
import Badge from '../ui/Badge'
import Spinner from '../ui/Spinner'

const fmt = (n: number, currency = 'EUR') =>
  new Intl.NumberFormat('el-GR', { style: 'currency', currency }).format(n)

// Mirror of ASSET_TAG_MAP in main/services/news.ts — maps an asset class to the
// news tags used to filter the feed (UC8 alt-flow 1 step 6: per-asset news).
const ASSET_TAG_MAP: Record<Asset['assetType'], string[]> = {
  crypto: ['crypto'],
  etf:    ['etf', 'investing'],
  stock:  ['stocks', 'investing'],
  bond:   ['economy', 'investing'],
  other:  ['investing'],
}

const RISK_VARIANT: Record<AssetInsight['risk'], 'positive' | 'warning' | 'negative'> = {
  low:    'positive',
  medium: 'warning',
  high:   'negative',
}

// ── Sparkline (same visual idiom as the dashboard ForecastChart) ──────────────
function Sparkline({ insight }: { insight: AssetInsight }): React.JSX.Element {
  const prices = insight.history.map((p) => p.price)
  const max = Math.max(...prices)
  const min = Math.min(...prices)
  const range = max - min || 1
  const up = insight.changePct >= 0
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: '2px', height: 72 }}>
      {insight.history.map((pt, i) => {
        const h = Math.max(((pt.price - min) / range) * 100, 3)
        return (
          <div key={i} style={{ flex: 1 }}>
            <div style={{
              width: '100%', height: `${h}%`, minHeight: 3, borderRadius: '2px 2px 0 0',
              background: up ? 'var(--color-accent)' : 'var(--color-negative)',
              opacity: 0.4 + (i / insight.history.length) * 0.6,
            }} />
          </div>
        )
      })}
    </div>
  )
}

// UC8 alt-flow 1 steps 4–7: drill into a specific asset to see its price chart,
// risk, and related news; closing the modal returns to the summary.
export default function AssetDetailModal({
  open,
  asset,
  onClose,
}: {
  open:    boolean
  asset:   Asset | null
  onClose: () => void
}): React.JSX.Element | null {
  const [insight, setInsight] = useState<AssetInsight | null>(null)
  const [news,    setNews]    = useState<NewsArticle[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!open || !asset) return
    let cancelled = false
    setLoading(true)
    setInsight(null)
    setNews([])
    const tags = ASSET_TAG_MAP[asset.assetType] ?? ['investing']
    Promise.all([
      window.api['portfolio:assetInsight'](asset.id),
      window.api['news:feed'](tags),
    ])
      .then(([ins, articles]) => {
        if (cancelled) return
        setInsight({
          ...ins,
          history: ins.history.map((p) => ({ ...p, date: new Date(p.date as unknown as string) })),
        })
        setNews(articles.slice(0, 4))
      })
      .catch(console.error)
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [open, asset])

  if (!asset) return null

  const value = asset.currentPrice * asset.quantity
  const up    = (insight?.changePct ?? 0) >= 0

  return (
    <Modal open={open} onClose={onClose} title={`${asset.symbol} · ${asset.name}`} width={560}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.75rem' }}>
        <div>
          <div style={{ fontSize: '1.6rem', fontWeight: 700, color: 'var(--color-text)' }}>{fmt(asset.currentPrice)}</div>
          <div style={{ fontSize: '0.75rem', color: 'var(--color-muted)' }}>
            {asset.assetType} · ×{asset.quantity} · holding {fmt(value)}
          </div>
        </div>
        {insight && (
          <div style={{ textAlign: 'right' }}>
            <Badge variant={RISK_VARIANT[insight.risk]}>{insight.risk.toUpperCase()} RISK</Badge>
            <div style={{ fontSize: '0.8rem', fontWeight: 600, marginTop: '0.3rem', color: up ? 'var(--color-positive)' : 'var(--color-negative)' }}>
              {up ? '▲' : '▼'} {Math.abs(insight.changePct).toFixed(1)}% · vol {insight.volatilityPct.toFixed(1)}%
            </div>
          </div>
        )}
      </div>

      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '2rem' }}><Spinner size={24} /></div>
      ) : (
        <>
          <div style={{ fontSize: '0.68rem', fontWeight: 600, color: 'var(--color-muted)', letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: '0.4rem' }}>
            Price (last {insight?.history.length ?? 0} days · simulated)
          </div>
          {insight && <Sparkline insight={insight} />}

          <div style={{ fontSize: '0.68rem', fontWeight: 600, color: 'var(--color-muted)', letterSpacing: '0.06em', textTransform: 'uppercase', margin: '1.2rem 0 0.5rem' }}>
            Related News
          </div>
          {news.length === 0 ? (
            <div style={{ fontSize: '0.8rem', color: 'var(--color-muted)' }}>No related news right now.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              {news.map((a) => (
                <button
                  key={a.id}
                  onClick={() => window.open(a.url, '_blank')}
                  style={{
                    textAlign: 'left', background: 'var(--color-bg)', border: '1px solid var(--color-border)',
                    borderRadius: '0.5rem', padding: '0.6rem 0.75rem', cursor: 'pointer', fontFamily: 'inherit',
                  }}
                >
                  <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--color-text)', lineHeight: 1.35 }}>{a.title}</div>
                  <div style={{ fontSize: '0.68rem', color: 'var(--color-muted)', marginTop: '0.2rem' }}>{a.source} · {a.tags[0] ?? 'news'}</div>
                </button>
              ))}
            </div>
          )}
        </>
      )}

      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1.25rem' }}>
        <Button variant="secondary" size="sm" onClick={onClose}>← Back to summary</Button>
      </div>
    </Modal>
  )
}

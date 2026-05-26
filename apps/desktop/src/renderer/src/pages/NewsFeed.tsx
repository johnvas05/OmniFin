import { useMemo, useState, useEffect, useCallback } from 'react'
import { useNews } from '../hooks/useNews'
import Spinner from '../components/ui/Spinner'
import Button from '../components/ui/Button'
import type { NewsArticle } from '@shared/schema'

function timeAgo(date: Date): string {
  const diffMs = Date.now() - date.getTime()
  const h = Math.floor(diffMs / 3_600_000)
  if (h < 1)  return 'just now'
  if (h < 24) return `${h}h ago`
  return `${Math.floor(h / 24)}d ago`
}

function SourceLogo({ url, source, size = 18 }: { url: string; source: string; size?: number }): React.JSX.Element {
  const [logoSrc, setLogoSrc] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    let domain = ''
    try { domain = new URL(url).hostname.replace(/^www\./, '') } catch { /* keep empty */ }
    if (!domain) return
    window.api['news:favicon'](domain)
      .then(dataUrl => { if (!cancelled && dataUrl) setLogoSrc(dataUrl) })
      .catch(() => {})
    return () => { cancelled = true }
  }, [url])

  if (logoSrc) {
    return (
      <img
        src={logoSrc}
        alt={source}
        width={size}
        height={size}
        style={{ borderRadius: '3px', objectFit: 'contain', flexShrink: 0 }}
      />
    )
  }

  return (
    <span style={{
      fontSize: '0.72rem', fontWeight: 700, color: 'var(--color-accent)',
      textTransform: 'uppercase', letterSpacing: '0.05em',
    }}>
      {source}
    </span>
  )
}

// ── Article modal ─────────────────────────────────────────────────────────────
function ArticleModal({ article, activeTags, onClose }: {
  article: NewsArticle
  activeTags: string[]
  onClose: () => void
}): React.JSX.Element {

  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose])

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, zIndex: 1000,
        background: 'rgba(0,0,0,0.6)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: '2rem',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: 'var(--color-surface)',
          border: '1px solid var(--color-border)',
          borderRadius: '0.75rem',
          width: '100%', maxWidth: '640px',
          maxHeight: '80vh',
          display: 'flex', flexDirection: 'column',
          boxShadow: '0 24px 64px rgba(0,0,0,0.5)',
        }}
      >
        {/* Modal header */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '1rem 1.25rem',
          borderBottom: '1px solid var(--color-border)',
          flexShrink: 0,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <SourceLogo url={article.url} source={article.source} size={20} />
            <span style={{ color: 'var(--color-border)' }}>·</span>
            <span style={{ fontSize: '0.72rem', color: 'var(--color-muted)' }}>
              {timeAgo(article.publishedAt)}
            </span>
          </div>
          <button
            onClick={onClose}
            style={{
              background: 'none', border: 'none', cursor: 'pointer',
              color: 'var(--color-muted)', fontSize: '1.2rem', lineHeight: 1,
              padding: '0.2rem 0.4rem', borderRadius: '0.25rem',
              fontFamily: 'inherit',
            }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = 'var(--color-text)' }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = 'var(--color-muted)' }}
          >
            ✕
          </button>
        </div>

        {/* Scrollable body */}
        <div style={{ overflowY: 'auto', padding: '1.5rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <h2 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--color-text)', lineHeight: 1.4, margin: 0 }}>
            {article.title}
          </h2>

          {article.description && (
            <p style={{ fontSize: '0.9rem', color: 'var(--color-muted)', lineHeight: 1.7, margin: 0 }}>
              {article.description}
            </p>
          )}

          {/* Tags */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
            {article.tags.map((t) => (
              <span
                key={t}
                style={{
                  fontSize: '0.7rem', fontWeight: 600, padding: '0.2rem 0.6rem',
                  borderRadius: '9999px',
                  background: activeTags.includes(t) ? 'rgba(0,200,150,0.12)' : 'var(--color-bg)',
                  color:      activeTags.includes(t) ? 'var(--color-accent)' : 'var(--color-muted)',
                  border: '1px solid var(--color-border)',
                }}
              >
                #{t}
              </span>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div style={{
          padding: '1rem 1.25rem',
          borderTop: '1px solid var(--color-border)',
          flexShrink: 0,
          display: 'flex', justifyContent: 'flex-end', gap: '0.5rem',
        }}>
          <Button variant="ghost" size="sm" onClick={onClose}>Close</Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => window.open(article.url, '_blank')}
          >
            Read full article →
          </Button>
        </div>
      </div>
    </div>
  )
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function NewsFeed(): React.JSX.Element {
  const {
    articles,
    tagPrefs,
    autoTags,
    activeTags,
    isLoading,
    toggleActiveTag,
    setActiveTags,
    savePreferences,
    applyAutoTags,
  } = useNews()

  const [selectedArticle, setSelectedArticle] = useState<NewsArticle | null>(null)
  const closeModal = useCallback(() => setSelectedArticle(null), [])

  const filtered = useMemo(() => {
    if (activeTags.length === 0) return articles
    return articles.filter((a) => a.tags.some((t) => activeTags.includes(t)))
  }, [articles, activeTags])

  const allTags = useMemo(() => {
    const s = new Set<string>()
    articles.forEach((a) => a.tags.forEach((t) => s.add(t)))
    autoTags.forEach((t) => s.add(t))
    return Array.from(s).sort()
  }, [articles, autoTags])

  const prefsChanged = JSON.stringify([...activeTags].sort()) !== JSON.stringify([...tagPrefs].sort())

  if (isLoading) {
    return <div style={{ display: 'flex', justifyContent: 'center', padding: '4rem' }}><Spinner size={28} /></div>
  }

  return (
    <>
      {selectedArticle && (
        <ArticleModal
          article={selectedArticle}
          activeTags={activeTags}
          onClose={closeModal}
        />
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <h1 style={{ fontSize: '1.4rem', fontWeight: 700, color: 'var(--color-text)' }}>Market News</h1>
            <p style={{ fontSize: '0.85rem', color: 'var(--color-muted)', marginTop: '0.2rem' }}>
              {filtered.length} article{filtered.length !== 1 ? 's' : ''} · personalised for your portfolio
            </p>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <Button variant="ghost" size="sm" onClick={applyAutoTags}>
              ✦ Auto-detect tags
            </Button>
            {prefsChanged && (
              <Button variant="primary" size="sm" onClick={() => savePreferences(activeTags)}>
                Save preferences
              </Button>
            )}
          </div>
        </div>

        {/* Tag filter chips */}
        {allTags.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
            <button
              onClick={() => setActiveTags([])}
              style={{
                padding: '0.3rem 0.75rem', fontSize: '0.75rem', fontWeight: 600,
                borderRadius: '9999px', border: '1px solid var(--color-border)', cursor: 'pointer',
                background: activeTags.length === 0 ? 'var(--color-accent)' : 'var(--color-bg)',
                color:      activeTags.length === 0 ? '#0f1117' : 'var(--color-muted)',
                fontFamily: 'inherit',
              }}
            >
              All
            </button>
            {allTags.map((tag) => {
              const active = activeTags.includes(tag)
              return (
                <button
                  key={tag}
                  onClick={() => toggleActiveTag(tag)}
                  style={{
                    padding: '0.3rem 0.75rem', fontSize: '0.75rem', fontWeight: 600,
                    borderRadius: '9999px', cursor: 'pointer', fontFamily: 'inherit',
                    border: `1px solid ${active ? 'var(--color-accent)' : 'var(--color-border)'}`,
                    background: active ? 'rgba(0,200,150,0.12)' : 'var(--color-bg)',
                    color:      active ? 'var(--color-accent)' : 'var(--color-muted)',
                  }}
                >
                  #{tag}
                </button>
              )
            })}
          </div>
        )}

        {/* Article grid */}
        {filtered.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '4rem 1rem', color: 'var(--color-muted)' }}>
            <div style={{ fontSize: '2rem', marginBottom: '0.75rem' }}>📰</div>
            <p style={{ fontSize: '0.9rem' }}>No articles match your current filters</p>
            <Button variant="ghost" size="sm" style={{ marginTop: '1rem' }} onClick={() => setActiveTags([])}>
              Show all articles
            </Button>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: '1rem' }}>
            {filtered.map((article) => (
              <div
                key={article.id}
                onClick={() => setSelectedArticle(article)}
                style={{
                  background: 'var(--color-surface)', border: '1px solid var(--color-border)',
                  borderRadius: '0.625rem', padding: '1.25rem', display: 'flex', flexDirection: 'column',
                  gap: '0.6rem', cursor: 'pointer', transition: 'border-color 0.15s',
                }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--color-accent)' }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--color-border)' }}
              >
                {/* Source + time */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <SourceLogo url={article.url} source={article.source} size={18} />
                  <span style={{ color: 'var(--color-border)' }}>·</span>
                  <span style={{ fontSize: '0.72rem', color: 'var(--color-muted)' }}>{timeAgo(article.publishedAt)}</span>
                </div>

                {/* Title */}
                <h3 style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--color-text)', lineHeight: 1.4, margin: 0 }}>
                  {article.title}
                </h3>

                {/* Description */}
                {article.description && (
                  <p style={{
                    fontSize: '0.8rem', color: 'var(--color-muted)', lineHeight: 1.5, margin: 0,
                    overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical',
                  }}>
                    {article.description}
                  </p>
                )}

                {/* Tags */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem', marginTop: 'auto' }}>
                  {article.tags.map((t) => (
                    <span
                      key={t}
                      style={{
                        fontSize: '0.65rem', fontWeight: 600, padding: '0.15rem 0.5rem',
                        borderRadius: '9999px',
                        background: activeTags.includes(t) ? 'rgba(0,200,150,0.12)' : 'var(--color-bg)',
                        color:      activeTags.includes(t) ? 'var(--color-accent)' : 'var(--color-muted)',
                        border: '1px solid var(--color-border)',
                      }}
                    >
                      #{t}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  )
}

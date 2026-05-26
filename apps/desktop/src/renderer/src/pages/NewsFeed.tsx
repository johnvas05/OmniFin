import { useMemo } from 'react'
import { useNews } from '../hooks/useNews'
import Spinner from '../components/ui/Spinner'
import Button from '../components/ui/Button'

function timeAgo(date: Date): string {
  const diffMs = Date.now() - date.getTime()
  const h = Math.floor(diffMs / 3_600_000)
  if (h < 1)  return 'just now'
  if (h < 24) return `${h}h ago`
  return `${Math.floor(h / 24)}d ago`
}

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
              onClick={() => { /* open in system browser via Electron shell — will be wired up */ }}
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
                <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--color-accent)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  {article.source}
                </span>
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
  )
}

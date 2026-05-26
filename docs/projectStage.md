# OmniFin — Project Stage

> Last updated: 2026-05-26

---

## Current Stage: Late Feature Development

The core application shell and all foundational infrastructure are complete. Two use cases (UC9, UC10) are fully implemented with real database persistence. The remaining use cases have functional UI stubs, full IPC wiring, and mock services that return realistic data — they are ready to be swapped for real implementations. Most recently, the news feed (UC3) was upgraded from a static mock to a live Finnhub API integration.

---

## Latest Changes (session — 2026-05-26)

### UC3 — Live News Feed (Finnhub API)

| Change | Detail |
|---|---|
| `FinnhubNewsService` added | Replaces `MockNewsService` when `FINNHUB_API_KEY` is set in `.env` |
| Live data source | Fetches `general` + `crypto` categories from `finnhub.io/api/v1/news` in parallel |
| Keyword tagging | Articles are tagged locally using a keyword→tag map covering: `crypto`, `etf`, `greece`, `economy`, `stocks`, `investing`, `forex` |
| Deduplication + sort | Articles from both categories are merged, deduplicated by ID, and sorted newest-first |
| 15-minute cache | Results are cached in the main process to avoid burning API quota on every navigation |
| Graceful fallback | If no API key is set, `MockNewsService` is used automatically — no crash |
| Article modal | Clicking any article card opens an overlay showing the full summary, source, timestamp, and tags |
| Modal UX | Closes on: ✕ button, backdrop click, or Escape key. "Read full article →" opens the URL in the system browser |
| `.env.example` updated | `NEWS_API_KEY` renamed to `FINNHUB_API_KEY` |

**Files changed:**
- `src/main/services/news.ts` — added `FinnhubNewsService`, unified `TAG_KEYWORDS`
- `src/main/index.ts` — wires Finnhub when `FINNHUB_API_KEY` env var is present
- `src/renderer/src/pages/NewsFeed.tsx` — added `ArticleModal` component, wired card `onClick`
- `.env.example` — updated key name
- `.env` — created (gitignored) with real API key

### Session — 2026-05-26 (cont.)

| Change | Detail |
|---|---|
| Repo reorganized | Created `docs/` and moved `HANDOFF.md`, `omnifin_dev_guide.md`, `projectStage.md`, `technicalReference.md`, `1o Παραδοτέο ΤΛ.pdf`, `omnifin_class_diagram.png`, and `useCases.txt` into it via `git mv` (history preserved). `readme.md` stays at repo root |
| Favicon cache | Added an in-memory `Map<domain, dataUrl>` in `src/main/ipc.ts` so each publisher domain is fetched from Google's s2 endpoint once per process lifetime. Previously every news-card mount triggered a fresh IPC + network round-trip for the same handful of domains |

**Files changed:**
- repo root → `docs/` (7 files moved)
- `src/main/ipc.ts` — added `faviconCache` Map around `fetchFavicon`

---

## Use Case Status

| UC | Name | Status | Backend | UI |
|---|---|---|---|---|
| UC1 | Group Expense Splitting | Done | Mock service (full calculation logic) | Complete |
| UC2 | Investment Portfolios | Stub | Mock service | Stub page |
| UC3 | Personalized News Feed | **Live** | **Finnhub API** (real) | Complete + article modal |
| UC4 | Non-Liquid Assets | Stub | Mock service | Stub page |
| UC5 | Expense Reduction Goals | Stub | Mock service | Stub page |
| UC6 | Support / Help Center | Stub | Mock service | Form UI exists |
| UC7 | AI Agent (NER) | Functional | Real (Claude API when key set) | Complete |
| UC8 | Financial Profile / Dashboard | Partial | Mock forecast + real banking | Layout complete, some real data |
| UC9 | Bank Account Connection | **Complete** | SQLite (real) | 4-step wizard complete |
| UC10 | Transaction Categorization | **Complete** | SQLite (real) | Full category/confirm/bulk UI |
| UC11 | Financial Obligation Planning | Stub | Mock service | Stub page |
| UC12 | Export Financial Report | **Complete** | PDF + CSV export service | Export page complete |

---

## What Is Fully Real (persists, survives restart)

- Bank accounts — stored in SQLite
- Transactions — generated deterministically and stored in SQLite
- Transaction categories and merchant mappings — stored in SQLite
- News preferences (saved tags) — stored in memory for now (SQLite table exists but not yet wired)
- Group expenses and balances — mock service (in-memory, resets on restart)

---

## What Needs Doing to Reach Production

### High priority
- **UC1 Groups** — persist groups, members, and expenses to SQLite (schema and service exist, data is in-memory)
- **UC5 Goals** — wire spending threshold checks against real transaction data
- **UC8 Dashboard** — replace mock liquidity forecast with real calculation from actual transactions
- **UC11 Obligations** — implement savings plan CRUD and virtual balance reservation

### Medium priority
- **UC2 Portfolio** — connect real brokerage API or expand MetaMask/EVM wallet fetching
- **UC3 News** — news tag preferences currently save to in-memory; wire to the existing `news_preferences` SQLite table so preferences survive restarts
- **UC4 Assets** — implement real price comparison logic (currently returns mock comparison data)

### Low priority / polish
- **UC6 Support** — route support tickets to a real backend (Zendesk, email, etc.)
- **IBAN validation** — currently length-only; add checksum verification (ISO 7064 MOD-97-10)
- **Error boundaries** — renderer has no global error boundary; unhandled IPC rejections surface as blank screens

---

## How to Run

```bash
cd apps/desktop
cp .env.example .env      # first time — add FINNHUB_API_KEY and optionally ANTHROPIC_API_KEY
npm install               # first time
npm run dev               # Electron + Vite HMR
```

TypeScript check before committing:
```bash
npm run typecheck
```

Build for distribution:
```bash
npm run build
```

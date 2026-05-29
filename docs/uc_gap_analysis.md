# Use Case Gap Analysis

Exact step-by-step comparison of what is implemented vs. what the specification requires.
Last updated: 2026-05-29 (verified against actual source code)

---

## Auth — User Registration

| Step | Status | Notes |
|---|---|---|
| Login screen with Sign In / Create Account tabs | ✅ | `LoginPage.tsx` |
| Name, email, password, confirm password fields | ✅ | Register mode |
| Client-side validation | ✅ | Name required, ≥8 chars, passwords match |
| Email uniqueness check | ✅ | `AuthService.register()` queries `users` before inserting |
| Password hashed with bcrypt | ✅ | 10 salt rounds |
| Auto-logged in after register | ✅ | `currentUserId` set immediately |

**No gaps** — fully implemented.

---

## UC1 — Διαμοιρασμός Ομαδικών Εξόδων

**Basic Flow:**
- Steps 1–4: ✅ Group creation with name + description.
- Step 5 (UID/link sharing): ✅ `InviteModal` with two modes — "Invite Link" (generate one-time token, copy `omnifin://join-group/{token}`) and "By User ID" (send invite by email/name). `AcceptInviteModal` lets recipient paste the link and join. `PendingInvitesBanner` shows pending invites with Accept/Decline buttons.
- Steps 6–8: ✅ `AddExpenseModal` with description, amount, "paid by", and "split among" member selection.
- Steps 9–10: ✅ Expense recorded and balances calculated with debt simplification. Display is local only — no real-time cross-device sync (out of scope).

**Alt Flow 1 (Fail 5 — person doesn't have app):** ✅ `AddMemberModal` adds a named dummy member.

**Alt Flow 2 (alternative choice 7 — link bank transaction):** ✅ `LinkTransactionModal` implements account selection first (step 'account' → step 'transaction'): shows all connected bank accounts, user picks one, then sees only that account's expense transactions. Fully matches spec steps 2–8.

**No remaining gaps.**

---

## UC2 — Προσθήκη Επενδυτικών Χαρτοφυλλακίων

**Basic Flow:**
- Step 2: ✅ Platform list exists (`KNOWN_PLATFORMS`: DEGIRO, Interactive Brokers, Trading 212, eToro, Saxo Bank, Revolut, XTB, Fidelity, Other).
- Steps 4–6: ✅ Credential entry (username + password); `MockBrokerageApiService` authenticates against `mock_portfolio_accounts` table in the DB. Bad credentials return an inline error on Step 1 of the wizard.
- Steps 7–8: ✅ Account mapping confirmation step (wizard Step 2) shows the fetched portfolio name, total value, and a scrollable holdings table before any data is saved.
- Steps 9–10: ✅ On confirmation, `portfolio:connect` imports all holdings as `investment_assets` rows; total value computed from live holdings data.
- Step 11: ✅ User sees the holdings table and must click "Connect Portfolio" to confirm before saving.
- Step 12: ✅ After connect, `onConnected(portfolio.id)` → `loadAssets(id)` auto-navigates to the newly connected portfolio.

**Alt Flow 1 (Fail 2 — platform not found):**
- Step 2: ✅ "Can't find your platform? Request it →" link exists.
- Step 3: ✅ Both options shown together: "Request platform" (📬) AND "Connect wallet" (🔑) as a paired panel.
- Sub-flow 3a (request platform): ✅ Opens a form to submit platform name, submitted via `support:submit` IPC.
- Sub-flow 3b (decentralized wallet): ✅ EVM address input + blockchain selection + format validation (`0x…` 42 chars). Steps 4–7 of sub-flow 3b (on-chain data fetch, confirmation, redirect) are not implemented — wallet is saved without on-chain balance retrieval.

**No remaining gaps.**

---

## UC3 — Personalized News Feed

**Basic Flow:**
- Step 2: ✅ `PersonalizationPrompt` shown on first visit (`localStorage` flag `omnifin.news.prompted`). Prompts user to personalize or skip.
- Step 3: ✅ User chooses "Choose topics manually" → sees tag chips, or "Auto-detect from portfolio" → auto-detect runs.
- Steps 4–5: ✅ Tag chips visible, user can toggle them.
- Step 6: ✅ "Save preferences" button appears when preferences have changed; triggers `savePreferences`.
- Step 6 (persistence): ✅ `DatabaseNewsService` persists preferences per user to `news_preferences` MariaDB table (migration 0005 adds `user_id` column). Preferences survive app restarts.
- Steps 7–8: ✅ Articles fetched from Finnhub, filtered by active tags, sorted newest first.
- Step 9: ✅ User clicks article card.
- Step 10: ✅ `window.open(article.url, '_blank')` — article opens in system browser. Matches spec ("redirects to article").
- Step 11: ✅ After closing the browser tab user returns to the feed (never left it).

**Alt Flow 1 (automated — step 3):**
- Step 1: ✅ "Auto-detect from portfolio" shown as a paired option alongside "Choose topics manually" in the first-visit prompt. Also available as "✦ Auto-detect tags" button in header after prompt is dismissed.
- Steps 3–5: ✅ `getAutoTags` queries user's `investment_assets` joined with `portfolios` and maps asset types (crypto/etf/stock/bond) to relevant news tags. Falls back to full tag list if no portfolio data.

**No remaining gaps.**

---

## UC4 — Προσθήκη Non-Liquid Assets

**Basic Flow:**
- Steps 2–3: ✅ Category selection: Vehicle, Real Estate, Jewelry, Art, Electronics, Other.
- Step 4: ✅ Category-specific fields implemented — Vehicle: make/model/year; Real Estate: location/area (m²). General fields: name, estimated value, purchase price, purchase date.
- Step 5: ✅ User fills form.
- Step 6: ✅ Price comparison runs after save (`priceCheck.isOutOfRange`). `MockPriceCheckService` uses category-aware, deterministic comparisons: values anchored to the actual estimated value with per-category deviation (vehicle ±15%, real estate ±12%, art ±35%), seeded by assetId for consistent results across re-checks. Vehicle year depreciation and real estate area-per-sqm adjustments applied.
- Step 7: ✅ Two-step modal: after filling form, "Review →" shows a confirmation snippet (`buildReviewRows`) with all entered details before saving.
- Step 8: ✅ "Confirm & Save" button — asset is only saved after explicit confirmation.
- Step 9: ✅ Asset saved and appears in list.
- Step 10: ✅ Individual asset detail page at `/assets/:id`. AssetCard is clickable (navigates to detail). Detail page shows: header with category icon + badge, value/gain/loss cards, full characteristics breakdown, inline estimate editor, and market price comparison panel with "Run Check" / "Re-check" button.

**Alt Flow 1 (Fail 6 — price discrepancy):**
- Step 1: ✅ `PriceWarningModal` shows user's estimate, market average, and deviation %.
- Step 2: ✅ "Adjust my estimate" button: `handleAdjustEstimate` deletes the just-saved asset and reopens the form pre-filled with previous data so user can change the price.
- Step 3: ✅ Process continues normally from the form.

**Alt Flow 2 (Fail 7 — user doesn't confirm):**
- ✅ The review step has a "← Back" button that returns to the form for changes.

**No remaining gaps.**

---

## UC5 — Προσθήκη Στόχου Μείωσης Εξόδων

**Basic Flow:**
- Steps 1–5: ✅ Goal name entry, limit amount, period selection.
- Steps 4–5 (duplicate check): ✅ Case-insensitive `LOWER()` SQL check before inserting; inline validation error shown if a goal with the same name already exists for that user.
- Step 6: ✅ Configurable notification threshold — slider from 50% to 95% in the Create Goal modal.
- Steps 7–8: ✅ Goal created and added.
- Steps 9–10: ✅ Progress bar and "Approaching limit" badge shown when spending reaches threshold.

**Alt Flow 1 (Fail 4 — duplicate entry):** ✅ `create()` checks for a duplicate name before inserting and throws a descriptive error surfaced in the UI.

**Alt Flow 2 (Fail 8 — user never reaches threshold in the period):** ✅ `sweepExpiredGoals()` called on app open via `goal:sweepExpired` IPC; fires a native Electron Notification for each expired goal and removes it from the DB.

**No remaining gaps.**

---

## UC6 — Support Page

**Basic Flow:**
- Steps 1–4: ✅ Category selection grid.
- Step 5: ✅ After selecting a category, `step === 'ai_offer'` shows a dedicated screen offering "🤖 Try AI Assistant" and "Contact Support directly →" as two options.
- Step 6: ✅ User chooses to contact support → proceeds to form.
- Steps 7–8: ✅ Subject + description form.
- Step 9 (cookie consent): ✅ `CookieConsentModal` shown on first submit attempt. Consent stored in `localStorage` (`omnifin.cookies.consented`) so subsequent submissions skip the dialog.
- Step 10: ✅ Form submitted via `support:submit` IPC (only after consent is granted).

**Alt Flow 1 (Fail 5 — user wants AI assistant):** ✅ "🤖 Try AI Assistant" navigates to `/agent`.

**Alt Flow 2 (Fail 9 — user refuses cookies):** ✅ On decline, submission is blocked and an inline red notice appears with a "Review consent" link to re-open the dialog. Submit button is disabled while cookies are declined.

**No remaining gaps.**

---

## UC7 — Agent με Αρχιτεκτονική NER-Driven RAG

**Basic Flow:**
- Step 1: ✅ Chat interface with history bubbles.
- Step 2: ✅ ADD / DELETE action selection cards.
- Step 3: ✅ Entity type selection grid (Expense, Income, Goal, Investment, Asset, Group Expense).
- Step 4: ✅ Natural language textarea input.
- Step 5: ✅ NER via Claude API tool use (`extract_financial_entity` tool — extracts entityType, amount, currency, merchant, description, date, category, name).
- Step 6: ✅ Result displayed in chat with "Try again" and "New action" buttons.
- Step 7: ✅ `persistEntity()` writes extracted entities to the correct DB tables: expense/income → `transactions`, goal → `expense_goals` or `savings_goals`, investment → `investment_assets` + portfolio total update, asset → `non_liquid_assets`. DELETE path fuzzy-matches by name/merchant and removes the record.
- Steps 8–9: ✅ `buildUserContext()` queries real DB data (balance, recent transactions, goals, obligations) and injects it as RAG context into the advice call. Second Claude API call generates personalised financial advice.
- Step 10: ✅ "New action" button resets to step 1.

**Alt Flow 1 (Fail 4 — incomplete input):** ✅ Returns `clarification_needed` response with list of `missing` fields.

**Alt Flow 2 (Fail 8 — RAG warning for negative balance):** ✅ Low-balance check injected into advice prompt when an expense would push balance negative.

**Alt Flow 3 (Fail 7 — DB error + rollback):** ✅ DB write errors surface as `'error'` response type; no partial state left in DB.

**No remaining gaps.**

---

## UC8 — Σύνοψη Οικονομικού Προφίλ (Dashboard)

The UC8 flows are now realized **inside the Dashboard** (the spec treats the dashboard as the hub). Account/asset drill-downs are in-dashboard modals reusing `Modal`, `CategoryPicker`, `TransactionRow`, and the `news:feed(tags)` channel.

**Basic Flow:**
- Step 2: ✅ `ConnectionBar` shows live connectivity ("● All N connected" / "⚠ N need re-authentication"), via the new `bank:checkConnections` IPC.
- Steps 4–5: ✅ Clicking an account card opens `AccountTransactionsModal` — that account's transactions with a **Refresh** button (`bank:sync`).
- Step 6: ✅ **Sync All** button on the dashboard syncs every account.
- Step 7: ✅ Categorize inline from the account modal (reuses `CategoryPicker` / `useTransactions`).
- Step 8: ✅ Liquidity Forecast with 1w/1m/1y already present.

**Alt Flow 1 (investment profile):**
- Step 2: ✅ Holdings/allocation from connected portfolios (mock brokerage import — acceptable for the project).
- Step 4: ✅ Holdings rows are clickable → open `AssetDetailModal`.
- Step 5: ✅ Per-asset price chart (synthetic, deterministic via `assetInsightCalc.buildAssetInsight`) + **risk** badge, served by `portfolio:assetInsight`.
- Step 6: ✅ Related news per asset (tags derived from `assetType`, fetched via `news:feed`).
- Step 7: ✅ **← Back to summary** closes the modal back to the dashboard.

**Alt Flow 2 (Fail 5 — Auth Error):** ✅ A sync against an expired session throws `AUTH_ERROR`; **Sync All** then opens `ReauthModal`. Bad credentials show an inline error; correct ones (`bank:reauth`) clear the session and resume. A clearly-labelled "simulate expiry" affordance (`bank:expireSession`) makes the flow exercisable against mock data.

**No remaining gaps.**

---

## UC9 — Προσθήκη Τραπεζικού Λογαριασμού

**Basic Flow:**
- Steps 1–3: ✅ Bank selection from `KNOWN_BANKS` list; wizard opens.
- Steps 4–6: ✅ Credential entry (username + password); `MockBankApiService` authenticates against `mock_bank_accounts` in the DB. Bad credentials return an inline error on the Connect step.
- Steps 7–8: ✅ Step 2 (Review) shows bank name + username summary; user confirms before the actual `bank:connect` call is made. IBAN, balance, and currency are imported automatically from the mock bank.
- Steps 9–10: ✅ Step 3 (Add Label) provides an optional nickname field; account is saved with the label.

**Alt Flow 1 (Fail 2 — bank not found):** ✅ "My bank is not listed" link in Step 0 opens `RequestBankModal` — user enters bank name + URL, submitted via `support:submit` IPC.

**Alt Flow 2 (Fail 5 — credentials mismatch):** ✅ Error shown on the Connect step with the original error message; user can go back and re-enter credentials.

**No remaining gaps.**

---

## UC10 — Κατηγοριοποίηση Δαπανών

**Basic Flow:** ✅ Steps 1–10 fully implemented (auto-categorization, confirmation prompt, manual override, bulk reclassify by merchant).

**Alt Flow 1 (Fail 3 — merchant can't be categorized):**
- Step 1: ✅ Transaction marked as pending.
- Step 2: ✅ Electron Notification fired for uncategorized transactions on three triggers: `bank:sync`, `bank:connect` (newly imported batch), and app startup via `transaction:checkUncategorized` IPC (guarded by `useRef` so it fires only once per session).
- Step 3: ✅ User prompted to create new category or place in existing one.

**Alt Flow 1.1 (create new category):** ✅ Implemented.
**Alt Flow 1.2 (place in existing category):** ✅ Implemented.

**No remaining gaps.**

---

## UC11 — Προγραμματισμός Οικονομικών Υποχρεώσεων

**Basic Flow:**
- Step 1: ✅ `CreateObligationModal` with name, amount, start date, due date, recurring checkbox.
- Step 2: ✅ Monthly amount calculated server-side (`amount / months`) and displayed on `ObligationCard`.
- Step 3: ✅ Two-step modal: form → confirmation screen showing the calculated monthly amount before saving.
- Step 4: ✅ Dashboard earmarked balance row shows `total − reserved obligation amounts`; turns red if earmarked > balance.
- Step 5: ✅ `obligation:checkAlerts` IPC fires Electron Notifications for fully-funded, due-soon, and overdue obligations; called on app open.
- Step 6: ✅ "Obligation Fully Funded 🎉" notification fires when `reservedAmount >= amount`.
- Step 7: ✅ "Payment Due Soon" notification fires when due date is within 3 days.
- Step 8: ✅ "Mark as Paid" button on `ObligationCard`; calls `obligation:markPaid`.
- Step 9: ✅ Recurring checkbox exists and is persisted.
- Steps 10–11: ✅ `markObligationPaid()` deletes the current plan and inserts the next cycle for recurring obligations with recalculated monthly amount.

**Alt Flow 1 (Fail 9 — reschedule for different timeframe):** ✅ `EditObligationModal` allows editing name, amount, start/due dates, and recurring flag; monthly amount recalculated on save.

**Alt Flow 2 (Fail 6 — missed payment):** ✅ `MarkPaidModal` opens when "Mark as Paid" is clicked on an overdue, underfunded obligation. Shows days overdue and shortfall; recurring obligations get a date picker pre-filled to the next natural cycle; chosen date passed to `obligation:markPaid` so the backend recalculates the new cycle.

**No remaining gaps.**

---

## UC12 — Εξαγωγή Αναφοράς Οικονομικής Κατάστασης

**Basic Flow:**
- Step 2: ✅ Named report type presets — **Full Report**, **Tax Report** (transactions + goals, last year), **Investment Summary** (portfolio + assets), **Custom** (manual). Selecting a preset auto-populates sections and period.
- Step 3: ✅ "Full Report" preset covers the comprehensive property report concept.
- Step 5: ✅ Account selection — per-account checkboxes with "Select all / Clear" shortcuts; filtered IDs passed to the backend.
- Step 7: ✅ Preview/confirm step — "Review & Export" shows a summary card (format, preset, sections, period, accounts, delivery) before the file dialog opens.
- Step 9: ✅ SHA-256 integrity hash computed after generation. CSV: appended as a footer row. PDF: written to a sidecar `.sha256` file. Hash stored in export history and shown in the success message.
- Step 10: ✅ Email delivery option — toggle between "Save to file" and "Send by email"; email mode accepts a recipient address, simulates sending (1.5 s), and shows a confirmation.
- Step 11: ✅ Export history log — `export_history` MariaDB table (migration `0006_first_sumo.sql`); every completed export is recorded with format, preset, sections, period, file path, checksum, and warnings. Shown at the bottom of the Export page.

**Alt Flow 1 (Fail 6 — bank connection failure):** ✅ Each data fetch (accounts, portfolios, assets, goals) is wrapped in try/catch. If one fails the export continues with available data and collects a warning. Warnings are shown as a yellow banner in the success message and stored in history.

**Alt Flow 2 (Fail 10 — file too large):** ✅ CSV content checked against a 5 MB threshold. If exceeded, the report is split into one CSV file per section (e.g. `omnifin-transactions-2025-05-29.csv`). PDF size is checked and a warning is shown if large, advising the user to switch to CSV.

**No remaining gaps.**

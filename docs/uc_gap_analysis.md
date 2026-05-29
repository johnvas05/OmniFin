# Use Case Gap Analysis

Exact step-by-step comparison of what is implemented vs. what the specification requires for each use case.

---

## Auth — User Registration

Not a formal UC in the spec, but required for the app to be usable by new users.

| Step | Status | Notes |
|---|---|---|
| User opens app and sees login screen | ✅ | `LoginPage.tsx` — tab switcher between Sign In / Create Account |
| User enters name, email, password, confirm password | ✅ | Register mode adds Name + Confirm password fields |
| Client-side validation | ✅ | Name required, password ≥ 8 chars, passwords must match |
| Email uniqueness check | ✅ | `AuthService.register()` queries `users` table before inserting |
| Password hashed with bcrypt | ✅ | 10 salt rounds via `bcryptjs` |
| User created and auto-logged in | ✅ | `currentUserId` set immediately after insert; user lands directly in app |

**No gaps** — fully implemented.

---

## UC1 — Group Expense Sharing

**Basic flow gaps:**
- ~~Step 5: No UID/link sharing mechanism.~~ **Fixed.** Members can now be invited via a generated link (`omnifin://join-group/{token}`) or by entering their user ID / email. Invited users see a pending-invite notification banner and can Accept or Decline. Accepted members are added to the group and the group appears in their groups list.
- Step 9: "Shown to all group members" — now partially supported. Members who joined via invite share the same group view. True real-time sync across devices is out of scope.

**Alt Flow 2 (link bank transaction) gaps:**
- Steps 2–3: The Link Transaction modal loads ALL transactions from all accounts with no account-selection step. The spec requires: pick account → see that account's transactions.

---

## UC2 — Investment Portfolios

**Basic flow gaps:**
- Steps 4–6: The wizard asks for portfolio name only — no credential entry, no verification step.
- Steps 7–8: The "Review" step shows type/platform/name. "Account mapping" (confirming which portfolio accounts correspond to what) is absent.
- Step 11: After seeing holdings, user should confirm portfolio is correct — no such confirmation step exists.
- Step 12: After confirmation, system should redirect to the connected accounts list — wizard just closes.

**Alt Flow 1 (can't find platform) gaps:**
- Step 3: Spec says system presents **two options together**: "Submit platform request" AND "Connect decentralized wallet." These are never shown as a pair — crypto wallet is on step 0 (type selection), platform request is a small link under the dropdown. They're split across completely different paths.

---

## UC3 — News Feed

**Basic flow gaps:**
- Step 2: System should ask the user whether they want to personalize on first visit — the page immediately renders the feed with no prompt.
- Step 3: No user choice for personalization — tag chips are always visible with no guided flow.
- Step 6: "Save preferences" only appears when preferences have changed, not as a step in a guided personalization flow.
- Step 10: The spec says system "redirects" to the article. The app opens a modal with article text and a "Read full article" button. The spec specifies navigation to the article itself, not a modal preview.

**Alt Flow 1 (auto-adapt) gaps:**
- Step 1: "Auto-detect tags" button is always visible in the header — it is not presented as an initial option alongside manual personalization.

---

## UC4 — Non-Liquid Assets

**Basic flow gaps:**
- Step 4: The form has name, price, purchase price, date — no category-specific characteristics (e.g. for Real Estate: area/location; for Vehicle: make/model/year).
- Step 7: When price is acceptable, system should show a **confirmation snippet** before saving. Currently the asset is saved immediately on submit — no pre-save review step.
- Step 8: No user confirmation step before the asset is persisted.
- Step 10: System should redirect to the **specific asset's page**. There is no individual asset detail page — only the assets list.

**Alt Flow 1 (price discrepancy) gaps:**
- Step 2: After the warning, user should be able to **change their price**. The warning modal only has "Got it" — the asset is already saved at that point with no edit path from the warning.

**Alt Flow 2 (user doesn't confirm at step 7):**
- Entirely missing — the confirmation step does not exist, so the "go back to form" path has nowhere to come from.

---

## UC5 — Expense Goal

**Basic flow gaps:**
- Step 6: The form captures limit amount and period, but "when to start showing notifications" (configurable notification timing) is not a separate field — notifications always trigger at 80%.

**Alt Flow 2 (user never reaches threshold in the period):**
- Step 1: Goals have no expiry tracking. There is no scheduled job that fires when a goal's period ends to notify the user and auto-delete the goal.

---

## UC6 — Support

**Basic flow gaps:**
- Step 5: After selecting a category, system should offer the **AI assistant as an option** before showing the contact form. This step is entirely absent — the form is shown immediately.
- Step 9: No confirmation dialog before sending, and no cookie consent request.

**Alt Flow 1 (AI assistant):**
- Entirely missing — depends on UC7 which is not implemented.

**Alt Flow 2 (cookies refused):**
- Entirely missing — no cookie consent step exists.

---

## UC7 — AI Agent (NER-Driven RAG)

The `Agent.tsx` page is a single-line placeholder. The entire use case is not implemented:
- No predefined action options (ADD, DELETE, etc.)
- No secondary category selection (Expense, Income, Goal)
- No natural language input processing
- No NER / entity extraction
- No validation process
- No confirmation/cancel flow
- No database write
- No RAG component or financial advice generation
- No warning system for negative balance risk
- No database rollback on error

---

## UC8 — Financial Profile Summary (Dashboard)

**Basic flow gaps:**
- Steps 4–7: Viewing a specific account's transactions, refreshing, and categorizing a transaction are handled by separate pages (Accounts, Transactions). The UC describes all of this happening within the Dashboard/profile summary view, not as cross-page navigation.
- Step 6: No refresh button on the Dashboard to sync latest bank moves.
- Step 7: No transaction categorization in the Dashboard.

**Alt Flow 1 (investment profile view) gaps:**
- Step 4: Asset allocation donut is shown but assets are not clickable — cannot drill into a specific asset from the Dashboard.
- Step 5: No real-time price chart or risk display per asset in Dashboard.
- Step 6: No per-asset news filtering from Dashboard.
- Step 7: No "return to central investment summary" path since drill-down does not exist.

**Alt Flow 2 (Auth Error):**
- Entirely missing — no auth error handling or bank reconnect flow.

---

## UC9 — Bank Account

**Alt Flow 2 (credentials mismatch) gap:**
- ~~Error shown one step late.~~ **Fixed.** The wizard now collects username + password at step 1 ("Log In"). Authentication against the mock bank happens at the final "Connect Account" press; a credential mismatch shows a clear error on that step, matching the spec's intent. The IBAN is fetched from the bank — users no longer enter it manually.

**Mock bank API wiring:**
- ~~`bank:connect` failed with "Access denied" because `mockBankApi.ts` pointed to a separate `omnifin_bank` database that did not exist.~~ **Fixed.** The mock bank API now reads from `mock_bank_accounts` and `mock_bank_transactions` tables inside the main `omnifin` database. Seed data is in `docs/seed_mock_bank.sql`. Three test accounts are available: `alice_alpha / alpha123` (Alpha Bank), `bob_nbg / nbg456` (National Bank of Greece), `charlie_piraeus / piraeus789` (Piraeus Bank).

---

## UC10 — Transaction Categorization

**Alt Flow 1 (merchant can't be categorized) gap:**
- Step 2: User should receive a **push notification** for the failed categorization. This does not happen — the transaction simply appears as pending in the list with no notification.

---

## UC11 — Financial Obligations Scheduling

The "Obligations" tab in the Goals page is a stub. Nothing is implemented:
- No future expense definition
- No monthly savings calculation based on deadline
- No virtual earmarking of funds (reducing displayed available balance)
- No monthly progress monitoring and notifications
- No due-date alert
- No repeat cycle setup
- No alternative flow for missed payment or rescheduling

---

## UC12 — Report Export

**Basic flow gaps:**
- Step 3: No named report type (e.g. "Comprehensive Property Report") — only individual section checkboxes.
- Step 5: No account selection — all accounts are always included in the export.
- Step 7: No preview of the report contents before generating.
- Step 9: No encryption or digital watermarking applied to the output file.
- Step 10: File is saved locally via a native dialog. No email delivery option.
- Step 11: No export history log.

**Alt Flow 1 (bank connection failure during export):**
- Entirely missing — no handling for partial data failures, no "use cached data?" prompt.

**Alt Flow 2 (file too large):**
- Entirely missing — no size detection, no split-by-month suggestion.

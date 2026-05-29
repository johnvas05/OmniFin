# Use Case Gap Analysis

Exact step-by-step comparison of what is implemented vs. what the specification requires.
Last updated: 2026-05-29 (synced against 1ο Παραδοτέο ΤΛ.pdf)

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

## UC1 — Διαμοιρασμός Ομαδικών Εξόδων

**Basic Flow gaps:**
- ~~Step 5: No UID/link sharing mechanism.~~ **Fixed.** Members can now be invited via a generated link (`omnifin://join-group/{token}`) or by entering their user ID / email. Invited users see a pending-invite notification banner and can Accept or Decline.
- Step 9: "Shown to all group members" — partially supported. True real-time sync across devices is out of scope.

**Alt Flow 1 (Fail 5 — person doesn't have app):** ✅ Fully implemented (custom/dummy member creation).

**Alt Flow 2 (alternative choice 7 — link bank transaction) gaps:**
- Steps 2–3: The Link Transaction modal loads ALL transactions from all accounts with no account-selection step. The spec requires: pick account → see that account's transactions → pick one.

---

## UC2 — Προσθήκη Επενδυτικών Χαρτοφυλλακίων

**Basic Flow gaps:**
- Steps 2–3: No list of investment platforms. Wizard only asks for portfolio name and type — no real platform selection.
- Steps 4–6: No credential entry, no credential verification step.
- Steps 7–8: No account mapping confirmation step.
- Steps 9–10: System does not retrieve live data from a brokerage — holdings are entered manually.
- Step 11: No confirmation step for the portfolio after viewing it.
- Step 12: Wizard just closes after creation, no redirect to connected accounts list.

**Alt Flow 1 (Fail 2 — platform not found) gaps:**
- Step 2: "Can't find my platform" option does not exist in the wizard.
- Step 3: The two options ("Submit platform request" and "Connect decentralized wallet") are never presented together. Crypto wallet is a separate type selection on step 0; platform request does not exist.
- Sub-flow 3a (submit platform request): Entirely missing.
- Sub-flow 3b (connect decentralized wallet): Partially present (MetaMask/EVM address input exists) but not reachable via the correct alt-flow path.

---

## UC3 — Personalized News Feed

**Basic Flow gaps:**
- Step 2: System should ask whether user wants to personalize on first visit. The page renders the feed immediately with no prompt.
- Step 3: No guided personalization choice — tag chips are always visible.
- Step 6: Preferences are saved to in-memory only, not persisted to MariaDB (`news_preferences` table exists but is not wired).
- Step 10: Spec says system "redirects" to the article. The app opens an in-app modal with a summary and a "Read full article" link. Navigation to the article itself does not happen inside the app.

**Alt Flow 1 (automated — step 3) gaps:**
- Step 1: Auto-adapt button is always visible in the header, not presented as a paired option alongside manual personalization at the start of the flow.
- Steps 3–5: System does not analyze connected portfolios to detect matching tags — no portfolio-based logic exists behind the button.

---

## UC4 — Προσθήκη Non-Liquid Assets

**Basic Flow gaps:**
- Step 4: The form has name, price, and purchase price only. No category-specific characteristics: Real Estate needs area/location; Vehicle needs make/model/year.
- Step 6: Price comparison against market is not real — returns synthetic/mock data regardless of category.
- Step 7: Confirmation snippet is missing. If price is acceptable, asset is saved immediately with no pre-save review step shown to the user.
- Step 8: No user confirmation step before persisting.
- Step 10: No individual asset detail page. System stays on the assets list after creation.

**Alt Flow 1 (Fail 6 — price discrepancy) gaps:**
- Step 2: The warning modal only has "Got it" — no option to change the price. The asset is already saved at the point the warning appears.
- Steps 2–3: No path from the warning back to the form to correct the price.

**Alt Flow 2 (Fail 7 — user doesn't confirm) gaps:**
- Entirely missing. The confirmation step (step 7/8) does not exist, so "go back to form" has nowhere to come from.

---

## UC5 — Προσθήκη Στόχου Μείωσης Εξόδων

**Basic Flow gaps:**
- Steps 4–5: No duplicate name check. The system does not verify whether a goal with the same name already exists.
- Step 6: "When to start showing notifications" is not a configurable field. The threshold is hardcoded at 80% — the user cannot set a custom notification timing.

**Alt Flow 1 (Fail 4 — duplicate entry) gaps:**
- Entirely missing — no duplicate detection exists.

**Alt Flow 2 (Fail 8 — user never reaches threshold in the period) gaps:**
- Entirely missing. Goals have no expiry tracking. There is no scheduled job that fires at period end to notify the user and auto-delete the goal.

---

## UC6 — Support Page

**Basic Flow gaps:**
- Step 5: After selecting a category, the system should offer the AI assistant as an option before showing the contact form. This step is absent — the form is shown immediately after category selection.
- Step 9: No cookie consent request before form submission.

**Alt Flow 1 (Fail 5 — user wants AI assistant) gaps:**
- Entirely missing. Redirecting to the agent is not implemented (depends on UC7).

**Alt Flow 2 (Fail 9 — user refuses cookies) gaps:**
- Entirely missing. No cookie consent step exists so this path can never be triggered.

---

## UC7 — Agent με Αρχιτεκτονική NER-Driven RAG

`Agent.tsx` is a placeholder. The entire use case is unimplemented:

**Basic Flow gaps:**
- Step 1: No chat interface.
- Step 2: No predefined action options (ADD, DELETE, etc.).
- Step 3: No secondary category selection (Expense, Income, Goal).
- Step 4: No natural language input field.
- Step 5: No NER / entity extraction or validation process.
- Step 6: No confirmation/cancel summary shown to user.
- Step 7: No database write triggered by agent.
- Step 8: No RAG retrieval of user data.
- Step 9: No comparison or advice generation.
- Step 10: No "continue or quit" prompt.

**Alt Flow 1 (Fail 4 — incomplete input):** Entirely missing.

**Alt Flow 2 (Fail 8 — RAG warning for negative balance):** Entirely missing.

**Alt Flow 3 (Fail 7 — DB error + rollback):** Entirely missing.

---

## UC8 — Σύνοψη Οικονομικού Προφίλ (Dashboard)

**Basic Flow gaps:**
- Step 2: System does not check bank connection status when opening the dashboard.
- Steps 4–5: Selecting a specific bank account and refreshing its transactions happens on the Accounts page, not within the Dashboard. The UC describes this as part of the dashboard flow.
- Step 6: No refresh button on the Dashboard.
- Step 7: Transaction categorization is on the Transactions page, not the Dashboard.

**Alt Flow 1 (investment profile) gaps:**
- Step 2: Investment data comes from manual entries, not live brokerage APIs.
- Step 4: Asset allocation donut is shown but individual assets are not clickable — no drill-down from the Dashboard.
- Step 5: No real-time price chart or risk display per asset.
- Step 6: No per-asset news filtering from the Dashboard.
- Step 7: No "return to central investment summary" since drill-down doesn't exist.

**Alt Flow 2 (Fail 5 — Auth Error):** Entirely missing — no auth error handling or bank reconnect flow.

---

## UC9 — Προσθήκη Τραπεζικού Λογαριασμού

**Basic Flow gaps:**
- Steps 7–8: No explicit account mapping confirmation step shown to the user.
- Steps 9–10: No notes/name field for the account after connection.

**Alt Flow 1 (Fail 2 — bank not found) gaps:**
- Entirely missing. There is no "submit request for missing bank" option.

**Alt Flow 2 (Fail 5 — credentials mismatch):**
- ~~Error shown one step late.~~ **Fixed.** The wizard now collects username + password at step 1. A credential mismatch shows a clear error on the final "Connect Account" step, matching the spec's intent.

**Mock bank API wiring:**
- ~~`bank:connect` failed with "Access denied".~~ **Fixed.** The mock bank API now reads from `mock_bank_accounts` and `mock_bank_transactions` tables inside the main `omnifin` database. Seed data is in `docs/seed_mock_bank.sql`. Test accounts: `alice_alpha / alpha123` (Alpha Bank), `bob_nbg / nbg456` (NBG), `charlie_piraeus / piraeus789` (Piraeus Bank).

---

## UC10 — Κατηγοριοποίηση Δαπανών

**Basic Flow:** ✅ Steps 1–10 substantially implemented (auto-categorization, confirmation, manual override, bulk reclassify by merchant).

**Alt Flow 1 (Fail 3 — merchant can't be categorized) gaps:**
- Step 2: User should receive a push notification for the failed categorization. Currently the transaction appears as pending with no notification.

**Alt Flow 1.1 (create new category):** ✅ Implemented.

**Alt Flow 1.2 (place in existing category):** ✅ Implemented.

---

## UC11 — Προγραμματισμός Οικονομικών Υποχρεώσεων

Basic CRUD (create/list/delete obligation) is implemented. The financial logic is not:

**Basic Flow gaps:**
- Step 3: No confirmation step — obligation is saved immediately on submit with no proposal shown to the user.
- Step 4: Virtual earmarking not implemented — the obligation amount is not deducted from the displayed available balance anywhere in the app.
- Step 5: No monthly monitoring of cash flows or progress notifications to the user.
- Step 6: No notification when the saved amount is fully collected.
- Step 7: No due-date alert when the payment date arrives.
- Step 8: No "user pays" action in the app.
- Step 9: Recurring flag exists but no actual repeat cycle is triggered by the system.
- Steps 10–11: No automatic repetition of the saving process.

**Alt Flow 1 (Fail 9 — reschedule for different timeframe) gaps:**
- Entirely missing. No edit UI for changing an obligation's due date or period.

**Alt Flow 2 (Fail 6 — missed payment) gaps:**
- Entirely missing. No detection of missed payments, no new-date prompt, no recalculation of required monthly savings.

---

## UC12 — Εξαγωγή Αναφοράς Οικονομικής Κατάστασης

**Basic Flow gaps:**
- Step 2: No named report types ("Φορολογική Χρήση", "Ανάλυση Δαπανών", "Κατάσταση Επενδύσεων") — only individual section checkboxes.
- Step 3: No "Συγκεντρωτική Αναφορά Περιουσίας" type selection.
- Step 5: No account selection — all accounts are always included.
- Step 7: No preview of report contents before generating.
- Step 9: No encryption or digital watermarking applied to the output.
- Step 10: File is saved locally via a native dialog only — no email delivery option.
- Step 11: No export history log.

**Alt Flow 1 (Fail 6 — bank connection failure during export):** Entirely missing — no partial data handling, no "use cached data?" prompt.

**Alt Flow 2 (Fail 10 — file too large):** Entirely missing — no size detection, no split-by-month suggestion.

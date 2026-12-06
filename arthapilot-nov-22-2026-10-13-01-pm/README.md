# ARTHAPILOT

**Your AI-Powered Financial Co-Pilot for Indian Small Businesses**  
*"Know Your Numbers. Predict Your Future. Make Smarter Decisions."*

ArthaPilot is a full-stack fintech intelligence web application purpose-built for Indian small business owners, retail and wholesale traders, local shops, small manufacturers, freelancers, and startups. Designed around Indian Rupees (`₹` with Indian numbering such as `₹2,42,800` / `₹5.00 L`), Indian GST rules (`CGST + SGST` vs `IGST`), and real-world workflows like **TallyPrime Day Book** and **Indian bank CSV imports**, ArthaPilot transforms raw transaction ledgers into actionable cash-flow forecasts, expense anomaly alerts, loan affordability models, GST invoices, and plain-English AI guidance.

---

## Table of Contents

1. [AI Models & Intelligence Architecture](#1-ai-models--intelligence-architecture)
2. [How ArthaPilot Works (End-to-End Flow)](#2-how-arthapilot-works-end-to-end-flow)
3. [Tech Stack](#3-tech-stack)
4. [Application Modules & Features](#4-application-modules--features)
5. [Detailed Function & API Reference](#5-detailed-function--api-reference)
6. [Cloud Database Schema & Security Architecture](#6-cloud-database-schema--security-architecture)
7. [Project Structure](#7-project-structure)
8. [Local Setup & Running the Project](#8-local-setup--running-the-project)
9. [Privacy & Financial Disclaimers](#9-privacy--financial-disclaimers)

---

## 1. AI Models & Intelligence Architecture

ArthaPilot combines a **Generative LLM (Google Gemini)** for conversational reasoning with a **deterministic financial computation engine** so every number cited to the business owner is mathematically exact and never hallucinated.

### Generative AI Model Used
| Layer | Model / Technology | SDK / Location | Purpose |
|---|---|---|---|
| **Conversational AI Financial Advisor** | **`gemini-4-hydrogen`** (Google Gemini API) | `@google/genai` (`^3.6.1`) in `/server.ts` (`POST /api/advisor`) | Answers plain-English SME finance questions (cash crunch causes, expense spikes, loan affordability, overdue invoice recovery, revenue trends) strictly grounded in live business data. |
| **Offline Grounded Fallback Engine** | Deterministic TypeScript Rules Engine | `generateOfflineFallbackAnswer()` in `/src/utils/financeEngine.ts` | Automatically takes over if `GEMINI_API_KEY` is unconfigured or the upstream API is unreachable, returning mathematically verified INR answers from the live ledger. |
| **Expense Categorization & Anomaly Detection** | Pattern-based Indian Merchant Classifier + Statistical Baseline Detector | `autoCategorizeDescription()` in `/src/utils/format.ts` & `computeExpenseIntelligence()` in `/src/utils/financeEngine.ts` | Categorizes UPI/NEFT/Tally narrations into 11 Indian business categories and flags any transaction exceeding **1.32×** its historical category average. |

### How AI Grounding Works
1. **Server-Side Proxy Only**: The browser never touches `GEMINI_API_KEY`. Client chat messages from `AiAdvisorPage.tsx` are posted to `POST /api/advisor` on the Express server.
2. **Live Financial Snapshot Injection**: Before calling `ai.models.generateContent({ model: 'gemini-4-hydrogen', ... })`, `buildAdvisorContext(state)` compiles a real-time JSON snapshot (up to 24 KB) containing:
   - Business profile, location, GSTIN, and reference date
   - Live available cash, 6-month and current-month P&L totals, and average monthly operating surplus
   - Full month-by-month revenue, expense, net profit, and closing cash history
   - Top expense categories with month-over-month deltas and flagged unusual transactions
   - All GST invoices with exact CGST/SGST/IGST breakdowns and Overdue/Pending statuses
   - Expected and Conservative next-month cash-flow forecasts (including weekly low-balance dips)
   - Active business loans and the 6-pillar Financial Health Score
3. **Strict System Prompt Guardrails**: `server.ts` enforces Indian Rupee formatting, transparent step-by-step reasoning (*Direct Answer → Why It Matters → Practical Next Steps → Caveat*), multi-turn conversation memory (last 8 messages), and strict prohibitions against inventing numbers, guaranteeing loans, or claiming statutory GST filings.

---

## 2. How ArthaPilot Works (End-to-End Flow)

ArthaPilot operates in **two seamless persistence modes**:

### Mode A: Instant Local Demo / Browser Mode (Zero Friction)
- On launch, the app opens directly into the live **Dashboard** pre-loaded with **Shree Lakshmi Traders** (a coherent 6-month Pune retail/wholesale trading dataset from June 2026 to November 2026).
- All edits (new transactions, GST invoices, marked-paid settlements, CSV imports, onboarding changes) persist immediately to `localStorage` (`arthapilot_state_v1`).
- Users can also run the **3-step Onboarding Wizard** locally to create a clean workspace for their own business without signing in.

### Mode B: Google Sign-In & Real-Time Cloud Sync (Firebase Auth + Firestore)
- Clicking **Google Cloud Sync** in the sidebar (or **Settings → Sign in with Google**) authenticates via Firebase Google `signInWithPopup`.
- **First-Time Cloud Setup**: If no Firestore workspace exists yet at `/users/{uid}`, a setup modal prompts the user to choose:
  1. **Start Fresh for My Real Business** → Opens Onboarding with an empty ledger and editable Opening Cash Balance.
  2. **Copy Shree Lakshmi Traders Demo to Cloud** → Writes the parent workspace document first, then batch-seeds all 7 subcollections into Firestore.
- **Real-Time Sync**: Once initialized, `FinanceContext.tsx` attaches live `onSnapshot` listeners to `/users/{uid}` and all 7 owner-scoped subcollections (`where('ownerId', '==', uid)`). Any change on mobile or desktop syncs instantly across devices.

### Connected Business Data Loop
```
Opening Cash Balance (Onboarding / Settings)
        +
Manual Entries / TallyPrime CSV / Indian Bank CSV (Transactions)
        +
Mark GST Invoice Paid ──► Auto-creates linked Income Transaction
        │
        ▼
Live Ledger State (LocalStorage or Firebase Firestore)
        │
        ├──► Dashboard KPIs, 6-Month Cash & P&L Charts, AI Insights
        ├──► Expense Intelligence (Category Breakdown + 1.32x Anomaly Flags)
        ├──► 3-Scenario Cash-Flow Forecasting (+ Recurring Bills from Settings)
        ├──► Loan & EMI Affordability Planner (+ Existing Loans from Settings)
        ├──► 6-Pillar Financial Health Score & PDF Report
        └──► Gemini AI Financial Advisor (Grounded JSON Context)
```

---

## 3. Tech Stack

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4 (`@tailwindcss/vite`)
- **Charts & Visualization**: Recharts (`recharts`)
- **Icons & Motion**: Lucide React (`lucide-react`), Motion (`motion`)
- **PDF Generation**: `jspdf` + `jspdf-autotable` (GST Tax Invoices, Financial Health Reports, P&L / Tax / Cash Flow exports)
- **Backend Server**: Node.js + Express (`server.ts`, executed via `tsx` in dev) serving both `/api/*` routes and the Vite SPA
- **AI SDK**: `@google/genai` (`gemini-4-hydrogen`)
- **Authentication & Cloud Database**: Firebase SDK v13 (`firebase/auth` Google Sign-In + `firebase/firestore` named database)
- **Security Rules Validation**: ESLint + `@firebase/eslint-plugin-security-rules`

---

## 4. Application Modules & Features

| Module | File | Key Capabilities |
|---|---|---|
| **App Shell & Navigation** | `src/components/Layout.tsx` | Full-viewport `h-[100dvh]` app layout, collapsible desktop sidebar, workspace switcher, Google Cloud Sync widget, global command search (modules, invoices, transactions), date-range selector (`This week` → `This year`), live financial alerts bell, mobile bottom tab bar, mobile drawer, and **7-Step Guided App Tour**. |
| **Overview Dashboard** | `src/pages/DashboardPage.tsx` | Live KPI cards (Available Cash, Revenue, Expenses, Net Profit & Margin, Outstanding/Overdue Invoices, Upcoming 30-Day Bills), 6-month Revenue vs Expenses & Closing Cash charts, Expense Category Donut, Grounded AI Insights strip, and Recent Transactions list. |
| **Smart Transaction Manager** | `src/pages/TransactionsPage.tsx` | Searchable/filterable/sortable ledger, Add/Edit/Delete modal with real-time auto-categorization, CSV export (formula-injection protected), and **Upgraded TallyPrime & Indian Bank CSV Importer** with 6 format presets (`Auto-Detect`, `TallyPrime`, `HDFC Bank`, `ICICI Bank`, `SBI`, `Axis Bank`), Indian date/INR parsing, optional single-column `Dr/Cr` mapping, duplicate skipping, sample Tally/Bank CSV loaders, and full multi-row batch import. |
| **GST Invoice Manager** | `src/pages/InvoicesPage.tsx` | Three tabs: **Invoices**, **Customers**, and **Products & HSN**. Auto-switches between **CGST + SGST** (intra-state) and **IGST** (inter-state) by comparing Seller State and Buyer State. One-click **Mark Paid** automatically logs a Sales income transaction and locks the paid invoice against edits. Generates print-ready **GST Tax Invoice PDFs**. |
| **Cash Flow Intelligence** | `src/pages/CashFlowPage.tsx` | Deterministic 3-scenario forecasting (**Optimistic**, **Expected**, **Conservative**) in both **Weekly (8 weeks)** and **Monthly (3 months)** views, interactive What-If sliders (Extra Monthly Income, Extra Monthly Expense, Overdue Collection Rate %), shortfall/tight-cash warnings, 35-day chronological cash timeline, and transparent Assumptions & Limitations panels. |
| **Expense Intelligence** | `src/pages/ExpenseIntelligencePage.tsx` | Category-wise spending breakdown, Month-over-Month comparison bar chart, automatic detection of recurring expenses, **Flagged Unusual Transactions** table (`>= 1.32×` category average), and severity-tagged insights. |
| **Loan & EMI Planner** | `src/pages/LoanPlannerPage.tsx` | Reducing-balance EMI calculator supporting monthly/quarterly schedules, 0%-interest handling, optional one-time early prepayment modeling (calculates exact interest & months saved), affordability gauge (`Comfortable` ≤25%, `Moderate` ≤40%, `Stretched` >40% of pre-debt operating surplus), full amortization schedule table, and side-by-side Saved Scenario Comparison (up to 4). |
| **AI Financial Advisor** | `src/pages/AiAdvisorPage.tsx` | Mobile-optimized full-height chat interface powered by `gemini-4-hydrogen`, suggested Indian SME prompts, live collapsible **Data Context** panel/drawer showing exact numbers sent to Gemini, markdown-lite rendering, and automatic offline grounded fallback. |
| **Financial Health Report** | `src/pages/FinancialHealthPage.tsx` | Weighted **0–100 Financial Health Indicator** across 6 transparent pillars: Revenue Stability (20%), Profitability (20%), Expense Management (15%), Cash-Flow Stability (20%), Outstanding Receivables (15%), and Debt Obligations (10%). Includes positive indicators, areas needing attention, concrete action plan, and **Download Health Report PDF**. |
| **Reports & Analytics** | `src/pages/ReportsPage.tsx` | Multi-tab management reporting suite: Profit & Loss Statement, Cash Flow Summary, Expense Category Report, GST Output Tax Summary, and Receivables Aging — each exportable to **PDF** and **CSV**. |
| **Settings & Business Profile** | `src/pages/SettingsPage.tsx` | Google Cloud Account & Sync card, editable Business/GSTIN/Bank/UPI details, editable **Opening Cash & Bank Balance (₹)**, **Recurring Monthly Bills & Obligations Manager** (add, pause/activate, delete), **Existing Active Business Loans Manager** (add/delete), and Reset Demo Dataset confirmation. |
| **Guided Onboarding Wizard** | `src/pages/OnboardingPage.tsx` | 3-step setup collecting Business Identity, GST Registration & Location, Monthly Revenue/Expense estimates, **Opening Cash & Bank Balance**, Financial Goals, and option to start empty or pre-load sample Indian SME data. |

---

## 5. Detailed Function & API Reference

### A. Backend Express Server (`/server.ts`)
- **`GET /api/health`**: Returns `{ status: "ok", aiConfigured: boolean }` indicating server readiness and whether `GEMINI_API_KEY` is configured.
- **`POST /api/advisor`**:
  - Validates `question` (1–2,000 chars), truncates `financialContext` (max 24,000 chars), and sanitizes `history` (last 8 user/assistant turns, max 2,000 chars each).
  - Initializes `GoogleGenAI` with `process.env.GEMINI_API_KEY` and invokes `ai.models.generateContent` using **`gemini-4-hydrogen`** with strict grounding system instructions.
  - Returns `{ answer, mode: "gemini", model: "gemini-4-hydrogen" }`, or structured HTTP `400`/`502`/`503` responses so the client can seamlessly engage its grounded offline assistant.
- **`startServer()`**: Mounts Vite in middleware mode during development and serves static `dist/` with SPA fallback in production on `PORT` (default `3000`).

### B. Financial Computation Engine (`/src/utils/financeEngine.ts`)
- **`getReferenceDate(transactions)`**: Anchors relative date filters to the latest recorded transaction date (or `2026-11-20` in Demo Mode) so demo metrics stay consistent regardless of wall-clock date.
- **`computeInvoiceTotals(invoice, sellerState)`**: Computes line-item gross, discounts, taxable value, intra-state `CGST`/`SGST` split vs inter-state `IGST`, total tax, and grand total.
- **`filterTransactionsByRange(transactions, range)`**: Filters ledger entries for `week`, `month`, `quarter`, `half_year`, or `year`.
- **`computeAvailableCash(transactions, openingCashBalance)`**: Computes exact liquid cash = `openingCashBalance + Σ(income) - Σ(expense)`.
- **`computeMonthlySeries(transactions, openingCashBalance)`**: Aggregates month-by-month revenue, expenses, net profit, and running closing cash balance.
- **`computeDashboardSummary(state, range)`**: Computes all top-level KPIs, profit margin %, overdue/pending invoice counts and totals, 30-day scheduled recurring obligations, MoM deltas, and average monthly operating surplus.
- **`computeExpenseIntelligence(transactions, range)`**: Produces category shares, MoM category deltas, recurring expense groups, expense-to-revenue ratio, statistical anomaly flags (`amount / priorCategoryAvg >= 1.32`), and narrative insights.
- **`computeCashFlowForecast(state, scenario, adjustments)`**: Generates 3-month monthly projections and 8-week lumpy outflow projections across `optimistic`, `expected`, and `conservative` scenarios, detects shortfalls (`< ₹0`) and tight-cash warnings (`< ₹1,00,000`), and builds a 35-day chronological event timeline.
- **`calculateLoanEMI(principal, annualRatePct, tenureMonths, frequency, prepaymentAmount, avgMonthlySurplus, existingMonthlyEmi)`**: Runs reducing-balance amortization (handling 0% interest safely), simulates early prepayment at installment #6 (or midpoint), computes interest/months saved, and classifies affordability (`Comfortable` / `Moderate` / `Stretched`).
- **`computeFinancialHealthScore(state)`**: Calculates the weighted 6-pillar health score (0–100), grade label, executive summary, positive indicators, risk callouts, and prioritized recommended actions.
- **`buildAdvisorContext(state)`**: Serializes the complete live financial state into structured JSON for Gemini grounding.
- **`generateOfflineFallbackAnswer(question, state)`**: Deterministic intent-routed grounded fallback assistant covering overdue invoices, loan affordability, cash-flow outlook, expense increases, revenue comparison, and overall financial health.

### C. Formatting, Categorization & CSV Utilities (`/src/utils/format.ts`)
- **`formatINR(amount, showDecimals?)`**: Formats numbers using `en-IN` locale (`₹1,25,400`).
- **`formatINRCompact(amount)`**: Compact Indian units (`₹2.42 L`, `₹1.15 Cr`, `₹18.5k`).
- **`formatDateIN(isoDate)` / `formatMonthShort(yyyyMm)`**: Human-readable Indian dates (`20 Nov 2026`, `Nov 26`).
- **`isValidGSTIN(gstin)`**: Regex validator for 15-character Indian GSTIN structure.
- **`autoCategorizeDescription(description, type)`**: Keyword classifier mapping Indian narrations (e.g. MSEDCL, Finolex, Porter, VRL, TallyPrime, GST challan, salaries, rent) to `ExpenseCategory`.
- **`escapeCsvCell(value)` / `downloadCsvFile(filename, headers, rows)`**: Generates downloadable CSVs with spreadsheet formula-injection neutralization (`=`, `+`, `-`, `@`).
- **`parseCsvText(csvText)`**: Lightweight RFC-4180 CSV parser supporting quoted commas and escaped quotes.
- **`parseIndianDate(raw)`**: Normalizes `YYYY-MM-DD`, `DD/MM/YYYY`, `DD-MM-YYYY`, `DD/MM/YY`, `DD-MMM-YYYY` (TallyPrime), and `DD MMM YYYY` (SBI) into ISO `YYYY-MM-DD`.
- **`parseIndianAmount(raw)`**: Parses Indian currency strings (`₹1,25,400.00`, `Rs. 42,000 Cr`, `64,000.50 Dr`) into clean numbers.

### D. PDF Export Generators (`/src/utils/pdfExport.ts`)
- **`downloadInvoicePDF(invoice, business)`**: Generates an A4 Tax Invoice PDF with dark header banner, Seller/Buyer GSTIN blocks, Place of Supply & Tax Regime, HSN line-item table, Bank/UPI payment details, CGST/SGST or IGST tax summary, and preparation disclaimer.
- **`downloadHealthReportPDF(health, business, summary)`**: Generates an executive Financial Health Report PDF with overall score, 6-pillar table, 6-month figures, and recommended actions.
- **`downloadFinancialReportPDF(title, periodLabel, headers, rows, summaryLines, business)`**: Reusable A4 management report PDF generator used across Reports & Analytics tabs.

### E. Firebase Client & Data Sanitizers (`/src/lib/firebase.ts`)
- Initializes Firebase App, Google Auth Provider (`prompt: 'select_account'`), and named Firestore instance (`getFirestore(app, firebaseConfig.firestoreDatabaseId)`).
- **`testConnection()`**: Verifies Firestore connectivity on app boot via `getDocFromServer`.
- **`handleFirestoreError(error, operationType, path)`**: Logs structured diagnostic JSON (`OperationType`, path, auth metadata) and detects Firestore quota exhaustion cleanly.
- **Schema-Enforcing Payload Builders**: `buildWorkspacePayload`, `buildTransactionPayload`, `buildInvoicePayload`, `buildCustomerPayload`, `buildProductPayload`, `buildRecurringPayload`, `buildLoanPayload`, and `buildScenarioPayload` clamp string lengths, validate enums/dates/numbers, attach `ownerId` + `serverTimestamp()`, and strip `undefined` optional fields to match Firestore security rules.

### F. State Management & Cloud Sync (`/src/context/FinanceContext.tsx`)
- **`FinanceProvider` / `useFinance()`**: Manages app state, active page, date filter, global search, toast queue, guided tour state, Firebase Auth state (`user`, `authReady`, `cloudSyncStatus`, `cloudBusy`), and dual-mode CRUD actions:
  - Auth & Workspace: `signInWithGoogle`, `signOutUser`, `initializeCloudWorkspace`, `updateProfile`, `completeOnboarding`, `enterDemoMode`, `resetDemoData`
  - Transactions: `addTransaction`, `addTransactionsBulk` (400-doc chunked Firestore `writeBatch` + duplicate detection), `updateTransaction`, `deleteTransaction`
  - Invoices, Customers & Products: `addInvoice`, `updateInvoice`, `deleteInvoice`, `markInvoicePaid`, `getNextInvoiceNumber`, `addCustomer`, `deleteCustomer`, `addProduct`, `deleteProduct`
  - Recurring & Loans: `addRecurringItem`, `updateRecurringItem`, `deleteRecurringItem`, `addLoanObligation`, `deleteLoanObligation`, `saveLoanScenario`, `deleteLoanScenario`

---

## 6. Cloud Database Schema & Security Architecture

Defined in `/firebase-blueprint.json`, enforced in `/firestore.rules`, and audited via `/security_spec.md` & `/firestore.rules.test.ts`.

### Collections
- `/users/{userId}` — Business profile, GSTIN, bank/UPI details, opening cash balance, onboarding flags
- `/users/{userId}/transactions/{transactionId}` — Income & expense ledger entries
- `/users/{userId}/invoices/{invoiceId}` — GST tax invoices with line items
- `/users/{userId}/customers/{customerId}` — B2B & retail customer directory
- `/users/{userId}/products/{productId}` — Product/service catalog with HSN codes & GST rates
- `/users/{userId}/recurringItems/{recurringId}` — Monthly recurring bills & obligations
- `/users/{userId}/loans/{loanId}` — Existing business loans & EMIs
- `/users/{userId}/loanScenarios/{scenarioId}` — Saved loan comparison scenarios

### Key Security Safeguards in `firestore.rules`
- **Default Deny**: Global `match /{document=**} { allow read, write: if false; }`.
- **Verified Owner-Only Access**: Requires `request.auth != null && request.auth.token.email_verified == true && request.auth.uid == userId`; root `/users` listing is disabled to prevent enumeration.
- **Query-Scoped Subcollection Reads**: All subcollection `list` queries enforce `resource.data.ownerId == request.auth.uid`.
- **Master Gate**: Subcollection writes verify that the parent `/users/{userId}` workspace exists.
- **Strict Schema & Immutability**: Enforces `hasAll` / `hasOnly` allowlists, type/range/length checks, server-validated `createdAt`/`updatedAt == request.time`, immutable `ownerId` and `createdAt`, and **terminal state locking** on `Paid` invoices (cannot be edited once marked Paid).

---

## 7. Project Structure

```text
.
├── server.ts                         # Express backend + Gemini API proxy (/api/advisor, /api/health)
├── index.html                        # App entry HTML & typography/meta tags
├── package.json                      # Dependencies & scripts
├── vite.config.ts                    # Vite + React + Tailwind v4 configuration
├── firebase-applet-config.json       # Provisioned Firebase client configuration
├── firebase-blueprint.json           # Firestore entity & collection schema blueprint
├── firestore.rules                   # Hardened Firestore security rules
├── firestore.rules.test.ts           # Adversarial security test matrix ("Dirty Dozen")
├── security_spec.md                  # Security invariants specification
├── eslint.config.mjs                 # ESLint flat config for Firebase security rules
└── src/
    ├── main.tsx                      # React root mount
    ├── App.tsx                       # ErrorBoundary + FinanceProvider + Page router
    ├── index.css                     # Tailwind CSS v4 entry & typography rules
    ├── lib/
    │   └── firebase.ts               # Firebase Auth/Firestore init, error handler & payload sanitizers
    ├── context/
    │   └── FinanceContext.tsx        # Dual-mode state engine (Local Demo + Real-Time Firestore Sync)
    ├── types/
    │   └── finance.ts                # Core TypeScript domain interfaces
    ├── data/
    │   └── demoData.ts               # Shree Lakshmi Traders 6-month dataset + Sample Bank/Tally CSVs
    ├── utils/
    │   ├── financeEngine.ts          # Core financial analytics, forecasting, EMI, health & AI context
    │   ├── format.ts                 # INR formatting, GSTIN validation, Indian date/amount & CSV parsers
    │   └── pdfExport.ts              # jsPDF generators for GST Invoices, Health & Financial Reports
    ├── components/
    │   ├── Layout.tsx                # App shell, sidebar, cloud sync UI, search, alerts, tour & mobile nav
    │   ├── ErrorBoundary.tsx         # Global React + Firestore error recovery boundary
    │   ├── ConfirmModal.tsx          # Accessible destructive-action confirmation modal
    │   └── ToastContainer.tsx        # Live toast notification stack
    └── pages/
        ├── DashboardPage.tsx
        ├── TransactionsPage.tsx
        ├── InvoicesPage.tsx
        ├── CashFlowPage.tsx
        ├── ExpenseIntelligencePage.tsx
        ├── LoanPlannerPage.tsx
        ├── AiAdvisorPage.tsx
        ├── FinancialHealthPage.tsx
        ├── ReportsPage.tsx
        ├── SettingsPage.tsx
        └── OnboardingPage.tsx
```

---

## 8. Local Setup & Running the Project

### Prerequisites
- **Node.js** v20+ (or Bun)
- A **Google Gemini API Key** (for live AI Financial Advisor responses; without it, the grounded Offline Demo Assistant still runs seamlessly)

### Installation & Development
```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables
cp .env.example .env
# Edit .env and set:
# GEMINI_API_KEY="your_actual_gemini_api_key"

# 3. Start full-stack dev server (Express + Vite on http://localhost:3000)
npm run dev
```

### Available Scripts
| Command | Description |
|---|---|
| `npm run dev` | Starts `tsx server.ts` serving API routes and Vite frontend on port `3000`. |
| `npm run build` | Builds the production React bundle into `dist/`. |
| `npm run start` | Runs `node server.ts` in production mode serving `dist/` and `/api/*`. |
| `npm run lint` | Runs TypeScript type checking (`tsc --noEmit`). |
| `npx eslint firestore.rules` | Lints Firestore security rules with `@firebase/eslint-plugin-security-rules`. |

> **Deploying to a Custom Domain with Google Sign-In**: Add your deployment domain under **Firebase Console → Authentication → Settings → Authorized domains** so `signInWithPopup` works outside localhost.

---

## 9. Privacy & Financial Disclaimers

- **Zero Banking Credentials**: ArthaPilot never asks for net-banking passwords, PINs, or OTPs. Bank and Tally data are imported via user-controlled CSV files or manual entry.
- **Analytical & Preparation Tool**: GST calculations, cash-flow forecasts, EMI affordability ratios, Financial Health Scores, and AI Financial Advisor guidance are analytical tools for business owners. They do **not** constitute certified Chartered Accountant (CA) advice, official credit ratings, loan approvals, or direct government GST portal filings. Always verify statutory filings and borrowing terms with a qualified professional.

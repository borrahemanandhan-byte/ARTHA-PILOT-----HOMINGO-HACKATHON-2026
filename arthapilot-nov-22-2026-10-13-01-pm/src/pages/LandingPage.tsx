import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  ShieldCheck,
  ChevronDown,
  FileSpreadsheet,
  TrendingUp,
  Calculator,
  MessageSquareText,
  ReceiptIndianRupee,
  HeartPulse,
  Lock,
  CheckCircle2,
  PlayCircle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { useFinance } from '../context/FinanceContext';
import { DEMO_AVATAR_URL, DEMO_WORKSPACE_IMAGE_URL } from '../data/demoData';
import { computeDashboardSummary, computeMonthlySeries, computeFinancialHealthScore } from '../utils/financeEngine';
import { formatINR, formatINRCompact } from '../utils/format';

const FAQS = [
  {
    q: 'Do I need to connect my real bank password or OTP to explore ArthaPilot?',
    a: 'No. ArthaPilot never asks for net-banking passwords or OTPs. You can immediately explore the full platform with the pre-loaded Shree Lakshmi Traders dataset or import any standard CSV bank statement.',
  },
  {
    q: 'Does ArthaPilot file my GST returns directly with the government GST portal?',
    a: 'No. ArthaPilot is a GST invoice preparation and tax calculation tool supporting intra-state (CGST + SGST) and inter-state (IGST) invoices with configurable slabs (0%, 5%, 12%, 18%, 28%). Always verify figures with your Chartered Accountant before portal filing.',
  },
  {
    q: 'How does the AI Financial Advisor avoid hallucinating numbers?',
    a: 'Every question sent to Gemini is grounded in a structured live snapshot of your exact ledger, invoices, recurring bills, and EMI schedule. When data is missing or uncertain, the advisor states its assumptions explicitly.',
  },
  {
    q: 'Is the Financial Health Score a CIBIL or credit bureau rating?',
    a: 'No. The 0–100 score is a transparent analytical indicator built from 6 observable business metrics (revenue stability, profitability, expense discipline, cash cover, overdue receivables, and debt ratio).',
  },
];

export const LandingPage: React.FC = () => {
  const { state, setActivePage, enterDemoMode, startTour } = useFinance();
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [workspaceImgFailed, setWorkspaceImgFailed] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const summary = useMemo(() => computeDashboardSummary(state, 'half_year'), [state]);
  const monthly = useMemo(
    () => computeMonthlySeries(state.transactions, state.profile.openingCashBalance),
    [state]
  );
  const health = useMemo(() => computeFinancialHealthScore(state), [state]);

  return (
    <div className="min-h-screen bg-[#0B1220] text-[#F8FAFC]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-[#0B1220]/90 backdrop-blur-md border-b border-slate-800/80">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-lg font-extrabold tracking-tight text-[#F8FAFC] whitespace-nowrap shrink-0"
          >
            ARTHAPILOT
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#94A3B8]">
            <a href="#features" className="hover:text-[#F8FAFC] transition-colors whitespace-nowrap shrink-0">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-[#F8FAFC] transition-colors whitespace-nowrap shrink-0">
              How It Works
            </a>
            <a href="#security" className="hover:text-[#F8FAFC] transition-colors whitespace-nowrap shrink-0">
              Security
            </a>
            <a href="#faq" className="hover:text-[#F8FAFC] transition-colors whitespace-nowrap shrink-0">
              FAQ
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={enterDemoMode}
              className="px-4 py-2 rounded-lg text-sm font-semibold bg-[#19C37D] hover:bg-[#15ad6e] text-[#0B1220] transition-colors whitespace-nowrap shrink-0"
            >
              Explore Demo
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section id="top" className="relative overflow-hidden border-b border-slate-800/60">
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(ellipse 70% 50% at 50% -10%, rgba(25, 195, 125, 0.14), transparent 70%)',
          }}
        />
        <div className="max-w-7xl mx-auto px-6 pt-16 pb-20 lg:pt-20 lg:pb-24 relative">
          <div className="max-w-3xl">
            <p className="text-sm font-medium text-[#19C37D] mb-4">
              AI-Powered Financial Co-Pilot for Indian Small Businesses
            </p>
            <h1 className="font-display font-bold tracking-tight text-[#F8FAFC] leading-[1.12] text-[clamp(2.25rem,4.4vw,3.75rem)]">
              Your Business Deserves Smarter Financial Decisions.
            </h1>
            <p className="text-base lg:text-lg text-[#94A3B8] mt-5 max-w-2xl leading-relaxed">
              Manage invoices, understand expenses, predict cash flow, and make confident financial decisions with AI. Built for Indian traders, retail shops, service studios, and growing SMEs.
            </p>

            <div className="flex flex-wrap items-center gap-3.5 mt-8">
              <button
                type="button"
                onClick={() => setActivePage('onboarding')}
                className="px-6 py-3 rounded-lg text-sm font-semibold bg-[#19C37D] hover:bg-[#15ad6e] text-[#0B1220] transition-colors flex items-center gap-2 whitespace-nowrap"
              >
                Get Started
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={enterDemoMode}
                className="px-6 py-3 rounded-lg text-sm font-semibold bg-[#172438] hover:bg-[#1e2f48] text-[#F8FAFC] border border-slate-700/80 transition-colors whitespace-nowrap"
              >
                Explore Dashboard
              </button>
              <button
                type="button"
                onClick={() => {
                  enterDemoMode();
                  window.setTimeout(() => startTour(), 60);
                }}
                className="px-4 py-3 rounded-lg text-sm font-medium text-[#38BDF8] hover:text-sky-300 transition-colors flex items-center gap-2 whitespace-nowrap"
              >
                <PlayCircle className="w-4 h-4" />
                Launch 2-Min Guided Tour
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 mt-7 text-xs text-[#94A3B8]">
              <span>INR (₹) & Indian GST Ready</span>
              <span aria-hidden="true">·</span>
              <span>No Bank Passwords Required</span>
              <span aria-hidden="true">·</span>
              <span>Grounded Gemini Financial AI</span>
            </div>
          </div>

          {/* Live Interactive Dashboard Preview */}
          <div className="mt-14 rounded-2xl bg-[#111C2F] border border-slate-800/90 overflow-hidden shadow-2xl">
            <div className="px-5 py-3.5 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-3 bg-[#172438]/60">
              <div className="flex items-center gap-3 text-xs text-[#94A3B8]">
                <span className="font-semibold text-[#F8FAFC]">Live Preview · Shree Lakshmi Traders</span>
                <span aria-hidden="true">·</span>
                <span>Pune, Maharashtra (GSTIN 27AABCS1429B1Z5)</span>
              </div>
              <button
                type="button"
                onClick={enterDemoMode}
                className="text-xs font-semibold text-[#19C37D] hover:text-emerald-300 flex items-center gap-1 whitespace-nowrap"
              >
                Open Full Interactive Workspace
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="p-5 lg:p-6 space-y-6">
              {/* 4 KPI Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-4 rounded-xl bg-[#172438] border border-slate-800/80">
                  <p className="text-xs text-[#94A3B8]">6-Month Revenue</p>
                  <p className="font-mono tabular-nums text-xl lg:text-2xl font-bold text-[#F8FAFC] mt-1">
                    {formatINR(summary.totalRevenue)}
                  </p>
                  <p className="text-xs text-[#19C37D] mt-1">Steady B2B + UPI inflows</p>
                </div>
                <div className="p-4 rounded-xl bg-[#172438] border border-slate-800/80">
                  <p className="text-xs text-[#94A3B8]">Available Cash</p>
                  <p className="font-mono tabular-nums text-xl lg:text-2xl font-bold text-[#38BDF8] mt-1">
                    {formatINR(summary.availableCash)}
                  </p>
                  <p className="text-xs text-[#94A3B8] mt-1">Live reconciled balance</p>
                </div>
                <div className="p-4 rounded-xl bg-[#172438] border border-slate-800/80">
                  <p className="text-xs text-[#94A3B8]">Overdue GST Invoices</p>
                  <p className="font-mono tabular-nums text-xl lg:text-2xl font-bold text-[#F59E0B] mt-1">
                    {formatINR(summary.overdueInvoicesTotal)}
                  </p>
                  <p className="text-xs text-[#F59E0B] mt-1">
                    {summary.overdueInvoicesCount} invoices require follow-up
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-[#172438] border border-slate-800/80">
                  <p className="text-xs text-[#94A3B8]">Financial Health Score</p>
                  <p className="font-mono tabular-nums text-xl lg:text-2xl font-bold text-[#19C37D] mt-1">
                    {health.overallScore} / 100
                  </p>
                  <p className="text-xs text-[#94A3B8] mt-1">{health.gradeLabel}</p>
                </div>
              </div>

              {/* Chart + AI Insight Split */}
              <div className="grid lg:grid-cols-3 gap-5 items-stretch">
                <div className="lg:col-span-2 p-4 rounded-xl bg-[#172438] border border-slate-800/80">
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <h3 className="text-sm font-semibold text-[#F8FAFC]">
                        6-Month Revenue vs Operating Expenses
                      </h3>
                      <p className="text-xs text-[#94A3B8]">Jun 2026 – Nov 2026 (INR)</p>
                    </div>
                    <div className="flex items-center gap-4 text-xs text-[#94A3B8]">
                      <span className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-xs bg-[#19C37D]" /> Revenue
                      </span>
                      <span className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-xs bg-[#38BDF8]" /> Expenses
                      </span>
                    </div>
                  </div>
                  <div className="h-56 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={monthly} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
                        <defs>
                          <linearGradient id="landRevGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#19C37D" stopOpacity={0.32} />
                            <stop offset="95%" stopColor="#19C37D" stopOpacity={0} />
                          </linearGradient>
                          <linearGradient id="landExpGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#38BDF8" stopOpacity={0.22} />
                            <stop offset="95%" stopColor="#38BDF8" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
                        <XAxis dataKey="label" stroke="#64748B" fontSize={11} tickLine={false} axisLine={false} />
                        <YAxis
                          stroke="#64748B"
                          fontSize={11}
                          tickLine={false}
                          axisLine={false}
                          tickFormatter={(v) => formatINRCompact(Number(v))}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#0B1220',
                            borderColor: '#334155',
                            borderRadius: '10px',
                            fontSize: '12px',
                          }}
                          formatter={(val: unknown) => formatINR(Number(val))}
                        />
                        <Area
                          type="monotone"
                          dataKey="revenue"
                          name="Revenue"
                          stroke="#19C37D"
                          strokeWidth={2}
                          fill="url(#landRevGrad)"
                        />
                        <Area
                          type="monotone"
                          dataKey="expenses"
                          name="Expenses"
                          stroke="#38BDF8"
                          strokeWidth={2}
                          fill="url(#landExpGrad)"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[#172438] border border-slate-800/80 flex flex-col justify-between">
                  <div>
                    <p className="text-xs font-semibold text-[#19C37D]">ArthaPilot AI Co-Pilot Alert</p>
                    <h3 className="text-sm font-semibold text-[#F8FAFC] mt-1.5">
                      November expenses rose +{summary.momExpenseChangePct}% month-over-month
                    </h3>
                    <p className="text-xs text-[#94A3B8] mt-2 leading-relaxed">
                      Emergency interstate freight (₹46,500) and peak commercial electricity (₹15,800) pushed monthly outflow up while ₹1,99,838 stays tied in 3 overdue GST invoices.
                    </p>
                  </div>
                  <div className="pt-4 mt-4 border-t border-slate-800/80 space-y-2.5">
                    <p className="text-xs text-slate-300">
                      Recommended: Review Cash Flow scenarios before committing to a ₹5,00,000 working-capital loan.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        enterDemoMode();
                        setActivePage('advisor');
                      }}
                      className="w-full py-2 px-3 rounded-lg bg-[#111C2F] hover:bg-[#0B1220] border border-slate-700 text-xs font-semibold text-[#38BDF8] transition-colors"
                    >
                      Ask AI Advisor About This
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Core Capabilities — Asymmetric Bento Grid */}
      <section id="features" className="max-w-7xl mx-auto px-6 py-20">
        <div className="max-w-2xl mb-12">
          <p className="text-xs font-semibold text-[#19C37D] mb-2">Built for Financial Clarity</p>
          <h2 className="font-display text-2xl lg:text-3xl font-bold tracking-tight text-[#F8FAFC]">
            Seven connected financial modules running on one consistent ledger.
          </h2>
        </div>

        <div className="grid md:grid-cols-6 gap-5">
          <div className="md:col-span-4 p-6 rounded-xl bg-[#172438] border border-slate-800/80 flex flex-col justify-between">
            <div>
              <TrendingUp className="w-5 h-5 text-[#19C37D] mb-3" />
              <h3 className="text-lg font-semibold text-[#F8FAFC]">
                01. AI Cash Flow Intelligence & Shortfall Radar
              </h3>
              <p className="text-sm text-[#94A3B8] mt-2 leading-relaxed max-w-xl">
                Compare Optimistic, Expected, and Conservative weekly and monthly cash trajectories. Combine historical sales patterns, recurring rent/payroll obligations, and overdue GST invoice due dates to spot cash squeezes weeks before they happen.
              </p>
            </div>
            <div className="mt-6 pt-4 border-t border-slate-800/70 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
              <span>Deterministic assumptions · Configurable collection rate · Timeline breakdown</span>
              <button
                type="button"
                onClick={() => {
                  enterDemoMode();
                  setActivePage('cashflow');
                }}
                className="text-[#19C37D] font-semibold hover:underline"
              >
                Inspect Cash Flow →
              </button>
            </div>
          </div>

          <div className="md:col-span-2 p-6 rounded-xl bg-[#172438] border border-slate-800/80 flex flex-col justify-between">
            <div>
              <ReceiptIndianRupee className="w-5 h-5 text-[#38BDF8] mb-3" />
              <h3 className="text-lg font-semibold text-[#F8FAFC]">02. GST Invoice Generator</h3>
              <p className="text-sm text-[#94A3B8] mt-2 leading-relaxed">
                Automatic intra-state CGST + SGST or inter-state IGST calculation across configurable slabs, customer directory, overdue tracking, and clean downloadable PDFs.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                enterDemoMode();
                setActivePage('invoices');
              }}
              className="mt-6 text-left text-xs font-semibold text-[#38BDF8] hover:underline"
            >
              Open Invoice Manager →
            </button>
          </div>

          <div className="md:col-span-2 p-6 rounded-xl bg-[#172438] border border-slate-800/80 flex flex-col justify-between">
            <div>
              <FileSpreadsheet className="w-5 h-5 text-[#F59E0B] mb-3" />
              <h3 className="text-lg font-semibold text-[#F8FAFC]">03. Expense Intelligence & CSV Import</h3>
              <p className="text-sm text-[#94A3B8] mt-2 leading-relaxed">
                Upload bank statement CSVs with duplicate detection, automatic categorization, recurring cost detection, and unusual spending spike alerts.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                enterDemoMode();
                setActivePage('expenses');
              }}
              className="mt-6 text-left text-xs font-semibold text-[#F59E0B] hover:underline"
            >
              Analyze Expenses →
            </button>
          </div>

          <div className="md:col-span-2 p-6 rounded-xl bg-[#172438] border border-slate-800/80 flex flex-col justify-between">
            <div>
              <Calculator className="w-5 h-5 text-[#19C37D] mb-3" />
              <h3 className="text-lg font-semibold text-[#F8FAFC]">04. Loan & EMI Affordability Planner</h3>
              <p className="text-sm text-[#94A3B8] mt-2 leading-relaxed">
                Reducing-balance EMI calculator, early prepayment savings simulator, full amortization schedule, and affordability measured against real operating surplus.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                enterDemoMode();
                setActivePage('loans');
              }}
              className="mt-6 text-left text-xs font-semibold text-[#19C37D] hover:underline"
            >
              Plan Loan & EMI →
            </button>
          </div>

          <div className="md:col-span-2 p-6 rounded-xl bg-[#172438] border border-slate-800/80 flex flex-col justify-between">
            <div>
              <MessageSquareText className="w-5 h-5 text-[#38BDF8] mb-3" />
              <h3 className="text-lg font-semibold text-[#F8FAFC]">05. Grounded AI Financial Advisor</h3>
              <p className="text-sm text-[#94A3B8] mt-2 leading-relaxed">
                Conversational analysis powered by Gemini API that explains your real numbers in plain language without fabricating balances or guarantees.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                enterDemoMode();
                setActivePage('advisor');
              }}
              className="mt-6 text-left text-xs font-semibold text-[#38BDF8] hover:underline"
            >
              Ask AI Advisor →
            </button>
          </div>
        </div>
      </section>

      {/* How It Works — Complete Decision Journey */}
      <section id="how-it-works" className="bg-[#111C2F] border-y border-slate-800/70 py-20">
        <div className="max-w-7xl mx-auto px-6">
          <div className="max-w-2xl mb-12">
            <p className="text-xs font-semibold text-[#38BDF8] mb-2">How It Works</p>
            <h2 className="font-display text-2xl lg:text-3xl font-bold tracking-tight">
              From scattered records to confident business decisions in four steps.
            </h2>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                step: '01',
                title: 'Capture & Import Cleanly',
                desc: 'Log daily UPI/NEFT entries, raise GST-ready invoices, or upload CSV bank statements with instant duplicate checks.',
              },
              {
                step: '02',
                title: 'Spot Hidden Cost Leaks',
                desc: 'Expense Intelligence flags category spikes and compares monthly ratios against your 6-month baseline.',
              },
              {
                step: '03',
                title: 'Forecast & Stress-Test Cash',
                desc: 'Project weekly liquidity across three scenarios and verify whether a new equipment or working-capital EMI fits safely.',
              },
              {
                step: '04',
                title: 'Act with AI & Health Reports',
                desc: 'Query ArthaPilot AI for root-cause explanations and export print-ready PDF financial health reports.',
              },
            ].map((item) => (
              <div key={item.step} className="space-y-2.5">
                <p className="font-mono text-sm font-semibold text-[#19C37D]">{item.step}.</p>
                <h3 className="text-base font-semibold text-[#F8FAFC]">{item.title}</h3>
                <p className="text-sm text-[#94A3B8] leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Editorial Merchant Proof + Security & Responsible AI */}
      <section id="security" className="max-w-7xl mx-auto px-6 py-20">
        <div className="grid lg:grid-cols-2 gap-10 items-stretch">
          <div className="rounded-2xl overflow-hidden border border-slate-800/90 bg-[#172438] relative min-h-[320px]">
            {!workspaceImgFailed ? (
              <img
                src={DEMO_WORKSPACE_IMAGE_URL}
                alt="Modern Indian wholesale and retail business finance workspace"
                referrerPolicy="no-referrer"
                onError={() => setWorkspaceImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center p-10 bg-gradient-to-br from-[#172438] to-[#0B1220]">
                <HeartPulse className="w-12 h-12 text-[#19C37D]" />
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#0B1220]/90 via-[#0B1220]/30 to-transparent flex flex-col justify-end p-6">
              <div className="flex items-center gap-3.5">
                {!avatarFailed && (
                  <img
                    src={DEMO_AVATAR_URL}
                    alt="Rajesh Sharma"
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarFailed(true)}
                    className="w-11 h-11 rounded-full object-cover border border-slate-600 shrink-0"
                  />
                )}
                <div>
                  <p className="text-sm font-medium text-[#F8FAFC] leading-snug">
                    “Seeing our overdue GST invoices alongside December’s rent and inventory outflows prevented a cash crunch before it happened.”
                  </p>
                  <p className="text-xs text-[#94A3B8] mt-1">
                    Rajesh Sharma · Proprietor, Shree Lakshmi Traders (Demo Case Study)
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-between p-7 rounded-2xl bg-[#172438] border border-slate-800/80">
            <div>
              <div className="flex items-center gap-2 text-[#19C37D] text-xs font-semibold mb-2">
                <ShieldCheck className="w-4 h-4" />
                <span>Trust, Privacy & Financial Responsibility</span>
              </div>
              <h2 className="font-display text-2xl font-bold text-[#F8FAFC]">
                Built for safe, transparent financial intelligence.
              </h2>
              <p className="text-sm text-[#94A3B8] mt-3 leading-relaxed">
                Small business financial software should inform decisions transparently — never hide assumptions or request sensitive banking credentials.
              </p>

              <ul className="mt-6 space-y-3.5 text-sm text-slate-200">
                <li className="flex items-start gap-2.5">
                  <Lock className="w-4 h-4 text-[#19C37D] shrink-0 mt-0.5" />
                  <span>Zero bank passwords or OTP collection — works with CSV imports and structured ledgers.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#19C37D] shrink-0 mt-0.5" />
                  <span>Server-side Gemini API integration — private keys never touch client browsers.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#19C37D] shrink-0 mt-0.5" />
                  <span>Transparent deterministic math — every forecast, EMI, and health score explains its exact formula.</span>
                </li>
              </ul>
            </div>

            <div className="mt-8 pt-5 border-t border-slate-800/80 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={enterDemoMode}
                className="px-5 py-2.5 rounded-lg text-sm font-semibold bg-[#19C37D] hover:bg-[#15ad6e] text-[#0B1220] transition-colors whitespace-nowrap"
              >
                Explore Demo Business
              </button>
              <button
                type="button"
                onClick={() => setActivePage('onboarding')}
                className="px-5 py-2.5 rounded-lg text-sm font-medium text-[#F8FAFC] bg-[#111C2F] hover:bg-[#0B1220] border border-slate-700 transition-colors whitespace-nowrap"
              >
                Set Up My Business
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="max-w-4xl mx-auto px-6 pb-20">
        <h2 className="font-display text-2xl font-bold text-[#F8FAFC] mb-6">
          Frequently Asked Questions
        </h2>
        <div className="divide-y divide-slate-800 border-y border-slate-800">
          {FAQS.map((item, idx) => {
            const open = openFaq === idx;
            return (
              <div key={item.q} className="py-4">
                <button
                  type="button"
                  onClick={() => setOpenFaq(open ? null : idx)}
                  className="w-full flex items-center justify-between gap-4 text-left"
                >
                  <span className="text-sm font-semibold text-[#F8FAFC]">{item.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                      open ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {open && (
                  <p className="text-sm text-[#94A3B8] mt-2.5 leading-relaxed pr-8">{item.a}</p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-800/80 bg-[#111C2F]">
        <div className="max-w-7xl mx-auto px-6 py-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <p className="font-display font-bold text-base text-[#F8FAFC]">ARTHAPILOT</p>
            <p className="text-xs text-[#94A3B8] mt-1 max-w-xl leading-relaxed">
              Know Your Numbers. Predict Your Future. Make Smarter Decisions. Financial projections are estimates; tax calculations should be verified against current Indian GST rules and do not replace qualified financial or CA advice.
            </p>
          </div>
          <div className="flex items-center gap-6 text-xs text-[#94A3B8] shrink-0">
            <button type="button" onClick={enterDemoMode} className="hover:text-white">
              Demo Dashboard
            </button>
            <button type="button" onClick={() => setActivePage('onboarding')} className="hover:text-white">
              Onboarding
            </button>
            <span>© 2026 ArthaPilot</span>
          </div>
        </div>
      </footer>
    </div>
  );
};

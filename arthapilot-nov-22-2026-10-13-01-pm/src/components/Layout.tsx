import React, { useMemo, useState } from 'react';
import {
  LayoutDashboard,
  ArrowLeftRight,
  FileText,
  TrendingUp,
  PieChart,
  Calculator,
  MessageSquareText,
  HeartPulse,
  BarChart3,
  Settings,
  Search,
  Bell,
  Calendar,
  PanelLeftClose,
  PanelLeftOpen,
  Compass,
  Menu,
  X,
  ChevronRight,
  ChevronLeft,
  Building2,
  PlusCircle,
  Cloud,
  LogIn,
  LogOut,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import type { DateFilterKey, PageKey } from '../types/finance';
import { DEMO_AVATAR_URL } from '../data/demoData';
import { computeDashboardSummary, computeExpenseIntelligence, computeInvoiceTotals } from '../utils/financeEngine';
import { formatINR } from '../utils/format';
import { BrandLogo } from './BrandLogo';

interface NavItem {
  key: PageKey;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { key: 'dashboard', label: 'Overview', shortLabel: 'Home', icon: LayoutDashboard },
  { key: 'transactions', label: 'Transactions', shortLabel: 'Ledger', icon: ArrowLeftRight },
  { key: 'invoices', label: 'GST Invoices', shortLabel: 'Invoices', icon: FileText },
  { key: 'cashflow', label: 'Cash Flow', shortLabel: 'Cash Flow', icon: TrendingUp },
  { key: 'expenses', label: 'Expense Intelligence', shortLabel: 'Expenses', icon: PieChart },
  { key: 'loans', label: 'Loan Planner', shortLabel: 'Loans', icon: Calculator },
  { key: 'advisor', label: 'AI Advisor', shortLabel: 'AI Pilot', icon: MessageSquareText },
  { key: 'health', label: 'Financial Health', shortLabel: 'Health', icon: HeartPulse },
  { key: 'reports', label: 'Reports', shortLabel: 'Reports', icon: BarChart3 },
  { key: 'settings', label: 'Settings', shortLabel: 'Settings', icon: Settings },
];

const MOBILE_BOTTOM_TABS: NavItem[] = [
  NAV_ITEMS[0], // Overview
  NAV_ITEMS[1], // Transactions
  NAV_ITEMS[2], // GST Invoices
  NAV_ITEMS[3], // Cash Flow
  NAV_ITEMS[6], // AI Advisor
];

const DATE_OPTIONS: { value: DateFilterKey; label: string }[] = [
  { value: 'week', label: 'This week' },
  { value: 'month', label: 'This month' },
  { value: 'quarter', label: 'Last 3 months' },
  { value: 'half_year', label: 'Last 6 months' },
  { value: 'year', label: 'This year' },
];

interface TourStepConfig {
  page: PageKey;
  stepNumber: number;
  title: string;
  narrative: string;
  actionHint: string;
}

const TOUR_STEPS: TourStepConfig[] = [
  {
    page: 'dashboard',
    stepNumber: 1,
    title: 'Business Financial Overview',
    narrative:
      'Welcome to Shree Lakshmi Traders. Notice the live KPI cards and grounded AI Insights: November expenses jumped +13.7% while 3 GST invoices remain overdue.',
    actionHint: 'Review the AI Insights strip and 6-month Revenue vs Expenses trend.',
  },
  {
    page: 'invoices',
    stepNumber: 2,
    title: 'GST Invoice Manager (CGST/SGST & IGST)',
    narrative:
      'Intra-state Maharashtra bills split CGST + SGST automatically, while Karnataka & Gujarat dispatches apply IGST. Three overdue invoices tie up ₹1,99,838.',
    actionHint: 'Try clicking PDF on any invoice or Mark Paid to watch Cash Balance update live.',
  },
  {
    page: 'expenses',
    stepNumber: 3,
    title: 'Expense Intelligence & Anomaly Detection',
    narrative:
      'ArthaPilot automatically flags why spending spiked: an unusual ₹46,500 emergency interstate freight charter (+107% MoM) and a ₹15,800 commercial electricity surge.',
    actionHint: 'Inspect the Flagged Unusual Transactions table and MoM comparison chart.',
  },
  {
    page: 'cashflow',
    stepNumber: 4,
    title: 'AI Cash Flow Intelligence (3 Scenarios)',
    narrative:
      'Switch to the Conservative scenario to uncover a potential December cash squeeze when ₹42,000 rent and ₹2,55,000 restocking collide with delayed collections.',
    actionHint: 'Adjust the Overdue Collection slider or switch between Weekly and Monthly views.',
  },
  {
    page: 'loans',
    stepNumber: 5,
    title: 'Loan & EMI Affordability Planner',
    narrative:
      'Before taking a ₹5,00,000 working-capital loan, test the exact reducing-balance EMI and see what % of Shree Lakshmi Traders’ operating surplus it consumes.',
    actionHint: 'Try toggling early prepayment or saving scenarios to compare side-by-side.',
  },
  {
    page: 'advisor',
    stepNumber: 6,
    title: 'ArthaPilot AI Financial Advisor',
    narrative:
      'Ask plain-English questions powered by Gemini API grounded strictly in your live ledger — e.g. "Why did my expenses increase?" or "Can my business afford a ₹5 lakh loan?"',
    actionHint: 'Click any suggested prompt chip to see grounded, transparent reasoning.',
  },
  {
    page: 'health',
    stepNumber: 7,
    title: 'Business Financial Health Report',
    narrative:
      'Finally, ArthaPilot synthesizes all 6 financial pillars into a transparent score out of 100 with an exportable executive PDF report.',
    actionHint: 'Click "Download Health Report PDF" to export the complete summary.',
  },
];

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    state,
    activePage,
    setActivePage,
    dateFilter,
    setDateFilter,
    globalSearch,
    setGlobalSearch,
    tourActive,
    tourStep,
    startTour,
    stopTour,
    setTourStep,
    user,
    cloudSyncStatus,
    cloudBusy,
    signInWithGoogle,
    signOutUser,
    initializeCloudWorkspace,
  } = useFinance();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const summary = useMemo(() => computeDashboardSummary(state, dateFilter), [state, dateFilter]);
  const expenseIntel = useMemo(
    () => computeExpenseIntelligence(state.transactions, dateFilter),
    [state.transactions, dateFilter]
  );

  const notifications = useMemo(() => {
    const items: {
      id: string;
      title: string;
      detail: string;
      page: PageKey;
      severity: 'danger' | 'warning' | 'info';
    }[] = [];
    if (summary.overdueInvoicesCount > 0) {
      items.push({
        id: 'n-overdue',
        title: `${summary.overdueInvoicesCount} GST invoices are overdue`,
        detail: `${formatINR(summary.overdueInvoicesTotal)} awaiting collection — review receivables.`,
        page: 'invoices',
        severity: 'danger',
      });
    }
    if (expenseIntel.momDeltaPct > 8) {
      items.push({
        id: 'n-exp',
        title: `Operating expenses rose +${expenseIntel.momDeltaPct}%`,
        detail: `${expenseIntel.unusualTransactions.length} unusual transactions flagged in ${expenseIntel.latestMonthLabel}.`,
        page: 'expenses',
        severity: 'warning',
      });
    }
    items.push({
      id: 'n-cf',
      title: 'December cash-flow review recommended',
      detail: `Upcoming scheduled obligations total ${formatINR(summary.upcomingPayments30d)}.`,
      page: 'cashflow',
      severity: 'info',
    });
    return items;
  }, [summary, expenseIntel]);

  const searchResults = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return { pages: [], transactions: [], invoices: [] };
    const pages = NAV_ITEMS.filter((n) => n.label.toLowerCase().includes(q)).slice(0, 3);
    const transactions = state.transactions
      .filter(
        (t) =>
          t.description.toLowerCase().includes(q) ||
          t.category.toLowerCase().includes(q) ||
          String(t.amount).includes(q)
      )
      .slice(0, 4);
    const invoices = state.invoices
      .filter(
        (inv) =>
          inv.invoiceNumber.toLowerCase().includes(q) ||
          inv.customerName.toLowerCase().includes(q)
      )
      .slice(0, 3);
    return { pages, transactions, invoices };
  }, [globalSearch, state.transactions, state.invoices]);

  const activeTourConfig = TOUR_STEPS[tourStep];

  const handleTourNav = (nextIdx: number) => {
    if (nextIdx < 0 || nextIdx >= TOUR_STEPS.length) {
      stopTour();
      return;
    }
    setTourStep(nextIdx);
    setActivePage(TOUR_STEPS[nextIdx].page);
  };

  const currentNavLabel = NAV_ITEMS.find((n) => n.key === activePage)?.label || 'Overview';

  return (
    <div className="h-[100dvh] w-full overflow-hidden bg-[#0B1220] text-[#F8FAFC] flex">
      {/* Desktop App Sidebar (Fixed Height Rail) */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 h-full bg-[#111C2F] border-r border-slate-800/80 transition-[width] duration-200 no-print ${
          collapsed ? 'w-[74px]' : 'w-[248px]'
        }`}
      >
        <div className="h-14 px-3.5 flex items-center justify-between border-b border-slate-800/80 shrink-0">
          <button
            type="button"
            onClick={() => setActivePage('dashboard')}
            className="flex items-center text-left min-w-0"
            title="ArthaPilot"
          >
            <BrandLogo showWordmark={!collapsed} showSubtitle={!collapsed} size="sm" />
          </button>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/70 transition-colors"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
        </div>

        {/* Workspace Switcher Tile */}
        {!collapsed && (
          <div className="px-3 pt-3 pb-1 shrink-0">
            <div className="p-2.5 rounded-xl bg-[#0B1220] border border-slate-800/90 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-7 h-7 rounded-lg bg-[#172438] text-[#19C37D] flex items-center justify-center shrink-0">
                  <Building2 className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0 leading-tight">
                  <p className="text-xs font-semibold text-[#F8FAFC] truncate">
                    {state.profile.businessName}
                  </p>
                  <p className="text-[11px] text-[#94A3B8] truncate">
                    {state.profile.city || 'India'} ·{' '}
                    {cloudSyncStatus === 'synced'
                      ? 'Cloud Synced'
                      : state.profile.isDemo
                      ? 'Local Demo'
                      : 'Local'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActivePage('onboarding')}
                title="Set up another business profile"
                className="p-1.5 rounded-md text-slate-400 hover:text-[#19C37D] hover:bg-[#172438] transition-colors shrink-0"
                aria-label="New business setup"
              >
                <PlusCircle className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        <nav
          className="flex-1 py-3 px-2.5 space-y-0.5 overflow-y-auto"
          aria-label="App Navigation"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActivePage(item.key)}
                title={collapsed ? item.label : undefined}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#19C37D]/15 text-[#19C37D]'
                    : 'text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#172438]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-800/80 shrink-0 space-y-2">
          {user ? (
            <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-[#0B1220] border border-slate-800">
              <div className="flex items-center gap-2 min-w-0">
                <Cloud className="w-3.5 h-3.5 text-[#19C37D] shrink-0" />
                {!collapsed && (
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold text-[#F8FAFC] truncate">
                      {cloudSyncStatus === 'synced' ? 'Cloud Synced' : 'Connecting...'}
                    </p>
                    <p className="text-[10px] text-[#94A3B8] truncate">{user.email}</p>
                  </div>
                )}
              </div>
              {!collapsed && (
                <button
                  type="button"
                  onClick={() => void signOutUser()}
                  disabled={cloudBusy}
                  title="Sign out"
                  className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 shrink-0"
                  aria-label="Sign out"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              disabled={cloudBusy}
              title="Sign in with Google to save your business data in the cloud"
              className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold bg-[#19C37D]/15 hover:bg-[#19C37D]/25 text-[#19C37D] border border-[#19C37D]/30 transition-colors whitespace-nowrap disabled:opacity-50"
            >
              {cloudBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" /> : <LogIn className="w-3.5 h-3.5 shrink-0" />}
              {!collapsed && <span>Google Cloud Sync</span>}
            </button>
          )}
          <button
            type="button"
            onClick={startTour}
            title="Start Guided Demo Walkthrough"
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold bg-[#172438] hover:bg-[#1f304a] text-[#38BDF8] border border-slate-700/70 transition-colors whitespace-nowrap"
          >
            <Compass className="w-4 h-4 shrink-0" />
            {!collapsed && <span>Guided App Tour</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Full App Navigation Sheet */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/65 backdrop-blur-xs" onClick={() => setMobileMenuOpen(false)} />
          <aside className="relative w-72 max-w-[82vw] bg-[#111C2F] border-r border-slate-800 flex flex-col z-10 h-full">
            <div className="h-14 px-4 flex items-center justify-between border-b border-slate-800">
              <BrandLogo showWordmark showSubtitle size="sm" />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-white"
                aria-label="Close navigation menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activePage === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      setActivePage(item.key);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full min-h-[44px] flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium ${
                      active
                        ? 'bg-[#19C37D]/15 text-[#19C37D]'
                        : 'text-[#94A3B8] hover:text-white hover:bg-[#172438]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-3 border-t border-slate-800 space-y-2">
              {user ? (
                <div className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-[#0B1220] border border-slate-800">
                  <div className="flex items-center gap-2 min-w-0">
                    <Cloud className="w-4 h-4 text-[#19C37D] shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#F8FAFC] truncate">Cloud Synced</p>
                      <p className="text-[11px] text-[#94A3B8] truncate">{user.email}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      void signOutUser();
                    }}
                    className="p-2 text-slate-400 hover:text-white"
                    aria-label="Sign out"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    void signInWithGoogle();
                  }}
                  disabled={cloudBusy}
                  className="w-full min-h-[44px] flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold bg-[#19C37D] text-[#0B1220]"
                >
                  <LogIn className="w-4 h-4" />
                  <span>Sign in with Google (Cloud Sync)</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setActivePage('onboarding');
                }}
                className="w-full min-h-[44px] flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-medium bg-[#0B1220] text-slate-200 border border-slate-700"
              >
                <PlusCircle className="w-4 h-4 text-[#19C37D]" />
                <span>New Business Profile</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  startTour();
                }}
                className="w-full min-h-[44px] flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold bg-[#172438] text-[#38BDF8] border border-slate-700"
              >
                <Compass className="w-4 h-4" />
                <span>Guided App Tour</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main App Window */}
      <div className="flex-1 min-w-0 h-full flex flex-col overflow-hidden">
        {/* Compact Top App Bar (56px) */}
        <header className="h-14 bg-[#111C2F]/95 backdrop-blur-md border-b border-slate-800/80 px-3 sm:px-5 flex items-center justify-between gap-3 shrink-0 z-30 no-print">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden min-h-[44px] min-w-[44px] -ml-1.5 flex items-center justify-center rounded-lg text-slate-300 hover:bg-slate-800"
              aria-label="Open all modules"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="font-display font-bold text-[#F8FAFC] truncate">
                {currentNavLabel}
              </span>
              <span className="hidden md:inline text-slate-600">·</span>
              <span className="hidden md:inline text-xs text-[#94A3B8] truncate max-w-[200px]">
                {state.profile.businessName}
              </span>
            </div>
          </div>

          {/* App Command Search */}
          <div className="relative flex-1 max-w-md hidden md:block">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => window.setTimeout(() => setSearchFocused(false), 180)}
              placeholder="Jump to transactions, GST invoices, or tools..."
              className="w-full bg-[#0B1220] border border-slate-800 focus:border-[#38BDF8] rounded-lg pl-8 pr-3 py-1.5 text-xs text-[#F8FAFC] placeholder:text-slate-500 outline-none transition-colors"
            />
            {searchFocused && globalSearch.trim().length > 0 && (
              <div className="absolute left-0 right-0 top-full mt-2 bg-[#172438] border border-slate-700/80 rounded-xl shadow-2xl p-2 z-50 max-h-80 overflow-y-auto">
                {searchResults.pages.length === 0 &&
                searchResults.transactions.length === 0 &&
                searchResults.invoices.length === 0 ? (
                  <p className="text-xs text-[#94A3B8] p-3 text-center">No matching records found.</p>
                ) : (
                  <div className="space-y-2">
                    {searchResults.pages.length > 0 && (
                      <div>
                        <p className="px-2 py-1 text-[11px] font-medium text-slate-400">Modules</p>
                        {searchResults.pages.map((p) => (
                          <button
                            key={p.key}
                            type="button"
                            onMouseDown={() => {
                              setActivePage(p.key);
                              setGlobalSearch('');
                            }}
                            className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs text-[#F8FAFC] hover:bg-[#111C2F] flex items-center justify-between"
                          >
                            <span>{p.label}</span>
                            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                          </button>
                        ))}
                      </div>
                    )}
                    {searchResults.invoices.length > 0 && (
                      <div>
                        <p className="px-2 py-1 text-[11px] font-medium text-slate-400">GST Invoices</p>
                        {searchResults.invoices.map((inv) => {
                          const tot = computeInvoiceTotals(inv, state.profile.state);
                          return (
                            <button
                              key={inv.id}
                              type="button"
                              onMouseDown={() => {
                                setActivePage('invoices');
                                setGlobalSearch('');
                              }}
                              className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs hover:bg-[#111C2F] flex items-center justify-between gap-2"
                            >
                              <span className="truncate text-[#F8FAFC]">
                                {inv.invoiceNumber} · {inv.customerName}
                              </span>
                              <span className="font-mono tabular-nums text-[#38BDF8] shrink-0">
                                {formatINR(tot.grandTotal)}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                    {searchResults.transactions.length > 0 && (
                      <div>
                        <p className="px-2 py-1 text-[11px] font-medium text-slate-400">Transactions</p>
                        {searchResults.transactions.map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            onMouseDown={() => {
                              setActivePage('transactions');
                              setGlobalSearch('');
                            }}
                            className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs hover:bg-[#111C2F] flex items-center justify-between gap-2"
                          >
                            <span className="truncate text-[#F8FAFC]">{t.description}</span>
                            <span
                              className={`font-mono tabular-nums shrink-0 ${
                                t.type === 'income' ? 'text-[#19C37D]' : 'text-slate-300'
                              }`}
                            >
                              {t.type === 'income' ? '+' : '-'}
                              {formatINR(t.amount)}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right App Controls */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="relative flex items-center">
              <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 pointer-events-none" />
              <select
                aria-label="Select reporting date range"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value as DateFilterKey)}
                className="bg-[#0B1220] border border-slate-800 hover:border-slate-700 text-xs font-medium text-[#F8FAFC] rounded-lg pl-8 pr-6 py-1.5 outline-none cursor-pointer"
              >
                {DATE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                className="relative min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg bg-[#0B1220] border border-slate-800 hover:border-slate-700 text-slate-300 hover:text-white transition-colors"
                aria-label="View financial alerts"
              >
                <Bell className="w-4 h-4" />
                {notifications.length > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#EF4444] text-[10px] font-bold text-white flex items-center justify-center">
                    {notifications.length}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-[#172438] border border-slate-700/80 rounded-xl shadow-2xl p-3 z-50">
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-800">
                    <span className="text-xs font-semibold text-[#F8FAFC]">Financial Alerts</span>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-xs text-slate-400 hover:text-white"
                    >
                      Close
                    </button>
                  </div>
                  <div className="space-y-2">
                    {notifications.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          setActivePage(n.page);
                          setNotifOpen(false);
                        }}
                        className="w-full text-left p-2.5 rounded-lg bg-[#111C2F] hover:bg-[#0B1220] transition-colors"
                      >
                        <p
                          className={`text-xs font-semibold ${
                            n.severity === 'danger'
                              ? 'text-[#EF4444]'
                              : n.severity === 'warning'
                              ? 'text-[#F59E0B]'
                              : 'text-[#38BDF8]'
                          }`}
                        >
                          {n.title}
                        </p>
                        <p className="text-xs text-[#94A3B8] mt-0.5 leading-relaxed">{n.detail}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setActivePage('settings')}
              className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-lg hover:bg-[#172438] transition-colors"
              title="Business Profile & Settings"
            >
              {!avatarFailed ? (
                <img
                  src={user?.photoURL || DEMO_AVATAR_URL}
                  alt={user?.displayName || state.profile.ownerName}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="w-7 h-7 rounded-full object-cover border border-slate-700"
                />
              ) : (
                <div className="w-7 h-7 rounded-full bg-[#19C37D]/20 text-[#19C37D] flex items-center justify-center text-xs font-bold">
                  {(user?.displayName || state.profile.ownerName).slice(0, 1).toUpperCase()}
                </div>
              )}
              <span className="hidden xl:inline text-xs font-semibold text-[#F8FAFC] whitespace-nowrap">
                {user?.displayName || state.profile.ownerName}
              </span>
            </button>
          </div>
        </header>

        {/* Guided App Walkthrough Bar */}
        {tourActive && activeTourConfig && (
          <div className="bg-[#172438] border-b border-[#38BDF8]/40 px-4 lg:px-6 py-3 shrink-0 no-print">
            <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2 text-[11px] text-[#38BDF8] font-semibold">
                  <span>Guided App Tour</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Step {activeTourConfig.stepNumber} of {TOUR_STEPS.length}
                  </span>
                </div>
                <p className="text-xs font-semibold text-[#F8FAFC]">{activeTourConfig.title}</p>
                <p className="text-xs text-[#94A3B8] max-w-3xl leading-relaxed">
                  {activeTourConfig.narrative}{' '}
                  <span className="text-[#19C37D] font-medium">{activeTourConfig.actionHint}</span>
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={tourStep === 0}
                  onClick={() => handleTourNav(tourStep - 1)}
                  className="px-3 py-1.5 text-xs font-medium rounded-lg bg-[#111C2F] text-slate-300 hover:text-white disabled:opacity-40 border border-slate-700 flex items-center gap-1 whitespace-nowrap"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  Prev
                </button>
                <button
                  type="button"
                  onClick={() => handleTourNav(tourStep + 1)}
                  className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#19C37D] hover:bg-[#15ad6e] text-[#0B1220] flex items-center gap-1 whitespace-nowrap"
                >
                  {tourStep === TOUR_STEPS.length - 1 ? 'Done' : 'Next'}
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={stopTour}
                  className="p-1.5 text-slate-400 hover:text-white rounded-lg"
                  aria-label="Exit guided tour"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Scrollable App Canvas */}
        <main className="flex-1 overflow-y-auto px-4 lg:px-6 pt-5 pb-20 lg:pb-8">
          <div className="max-w-[1400px] w-full mx-auto">{children}</div>
        </main>

        {/* Mobile Native-Style Bottom Tab Bar */}
        <nav
          aria-label="Mobile Primary Tabs"
          className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-[#111C2F]/95 backdrop-blur-md border-t border-slate-800/90 grid grid-cols-5 items-center no-print"
        >
          {MOBILE_BOTTOM_TABS.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActivePage(item.key)}
                className={`h-full min-h-[44px] flex flex-col items-center justify-center gap-1 transition-colors ${
                  active ? 'text-[#19C37D]' : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-medium tracking-tight leading-none">
                  {item.shortLabel}
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* First-Time Cloud Workspace Setup Modal */}
      {user && cloudSyncStatus === 'needs_setup' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg rounded-2xl bg-[#172438] border border-slate-700/80 p-6 shadow-2xl space-y-5">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#19C37D]/15 text-[#19C37D] flex items-center justify-center shrink-0">
                <Cloud className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-[#F8FAFC]">
                  Welcome to ArthaPilot Cloud
                </h2>
                <p className="text-xs text-[#94A3B8] mt-1 leading-relaxed">
                  Signed in as <span className="text-[#F8FAFC] font-medium">{user.email}</span>. Choose how you want to initialize your private, encrypted Firestore workspace:
                </p>
              </div>
            </div>

            <div className="grid gap-3">
              <button
                type="button"
                disabled={cloudBusy}
                onClick={() => void initializeCloudWorkspace('fresh')}
                className="w-full text-left p-4 rounded-xl bg-[#111C2F] hover:bg-[#0B1220] border border-[#19C37D]/40 hover:border-[#19C37D] transition-colors flex items-start gap-3 disabled:opacity-50"
              >
                <Building2 className="w-5 h-5 text-[#19C37D] shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-[#F8FAFC]">Start Fresh for My Real Business</p>
                  <p className="text-xs text-[#94A3B8] mt-1 leading-relaxed">
                    Enter your business name, GSTIN, and opening cash balance, then upload TallyPrime or Indian bank CSV statements.
                  </p>
                </div>
              </button>

              <button
                type="button"
                disabled={cloudBusy}
                onClick={() => void initializeCloudWorkspace('copy_demo')}
                className="w-full text-left p-4 rounded-xl bg-[#111C2F] hover:bg-[#0B1220] border border-slate-700 hover:border-[#38BDF8] transition-colors flex items-start gap-3 disabled:opacity-50"
              >
                <Sparkles className="w-5 h-5 text-[#38BDF8] shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-[#F8FAFC]">
                    {cloudBusy ? 'Syncing Demo Business...' : 'Copy Shree Lakshmi Traders Demo to Cloud'}
                  </p>
                  <p className="text-xs text-[#94A3B8] mt-1 leading-relaxed">
                    Pre-populate your cloud database with 6 months of coherent INR transactions, GST invoices, and forecasts to explore across devices.
                  </p>
                </div>
              </button>
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-800">
              <button
                type="button"
                disabled={cloudBusy}
                onClick={() => void signOutUser()}
                className="text-xs text-slate-400 hover:text-white"
              >
                Sign out and continue in local mode
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

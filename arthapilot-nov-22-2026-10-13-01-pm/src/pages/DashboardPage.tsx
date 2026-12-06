import React, { useMemo } from 'react';
import {
  ArrowRight,
  AlertTriangle,
  TrendingUp,
  TrendingDown,
  Wallet,
  FileWarning,
  CalendarClock,
  IndianRupee,
  Compass,
  Plus,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { useFinance } from '../context/FinanceContext';
import {
  computeDashboardSummary,
  computeExpenseIntelligence,
  computeInvoiceTotals,
  computeMonthlySeries,
  filterTransactionsByRange,
} from '../utils/financeEngine';
import { formatDateIN, formatINR, formatINRCompact } from '../utils/format';
import type { DateFilterKey, PageKey } from '../types/finance';

const CHART_COLORS = ['#19C37D', '#38BDF8', '#F59E0B', '#A78BFA', '#FB7185', '#2DD4BF', '#94A3B8'];

const RANGE_BUTTONS: { key: DateFilterKey; label: string }[] = [
  { key: 'week', label: 'This week' },
  { key: 'month', label: 'This month' },
  { key: 'quarter', label: 'Last 3 months' },
  { key: 'half_year', label: 'Last 6 months' },
  { key: 'year', label: 'This year' },
];

export const DashboardPage: React.FC = () => {
  const { state, dateFilter, setDateFilter, setActivePage, startTour } = useFinance();

  const summary = useMemo(() => computeDashboardSummary(state, dateFilter), [state, dateFilter]);
  const monthlySeries = useMemo(
    () => computeMonthlySeries(state.transactions, state.profile.openingCashBalance),
    [state.transactions, state.profile.openingCashBalance]
  );
  const expenseIntel = useMemo(
    () => computeExpenseIntelligence(state.transactions, dateFilter),
    [state.transactions, dateFilter]
  );
  const filteredTx = useMemo(
    () => filterTransactionsByRange(state.transactions, dateFilter),
    [state.transactions, dateFilter]
  );

  // Income distribution by payment method
  const incomeDistribution = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of filteredTx) {
      if (t.type !== 'income') continue;
      map.set(t.paymentMethod, (map.get(t.paymentMethod) || 0) + t.amount);
    }
    return Array.from(map.entries())
      .map(([name, value]) => ({ name, value: Math.round(value) }))
      .sort((a, b) => b.value - a.value);
  }, [filteredTx]);

  const outstandingInvoices = useMemo(
    () =>
      state.invoices
        .filter((i) => i.status === 'Overdue' || i.status === 'Pending')
        .map((inv) => ({
          inv,
          totals: computeInvoiceTotals(inv, state.profile.state),
        }))
        .sort((a, b) => a.inv.dueDate.localeCompare(b.inv.dueDate)),
    [state.invoices, state.profile.state]
  );

  const aiInsights = useMemo(() => {
    const list: {
      id: string;
      headline: string;
      explanation: string;
      actionLabel: string;
      targetPage: PageKey;
      tone: 'warning' | 'danger' | 'info';
    }[] = [];

    if (expenseIntel.momDeltaPct > 5) {
      list.push({
        id: 'ins-exp',
        headline: `Your operating expenses increased by ${expenseIntel.momDeltaPct}% compared to ${expenseIntel.previousMonthLabel}.`,
        explanation: `Spending reached ${formatINR(expenseIntel.latestMonthTotal)} vs ${formatINR(expenseIntel.previousMonthTotal)} previously, driven by ${expenseIntel.unusualTransactions[0]?.transaction.category.toLowerCase() || 'bulk inventory'} and electricity surges.`,
        actionLabel: 'Inspect Expense Drivers',
        targetPage: 'expenses',
        tone: 'warning',
      });
    }

    if (summary.overdueInvoicesCount > 0) {
      list.push({
        id: 'ins-inv',
        headline: `${summary.overdueInvoicesCount} GST invoices are overdue (${formatINR(summary.overdueInvoicesTotal)}).`,
        explanation: `Delayed B2B settlements are holding back cash reserves. Collecting these accounts immediately restores liquidity ahead of December obligations.`,
        actionLabel: 'Review Unpaid Invoices',
        targetPage: 'invoices',
        tone: 'danger',
      });
    }

    list.push({
      id: 'ins-cf',
      headline: `Scheduled monthly obligations (${formatINR(summary.upcomingPayments30d)}) may tighten cash next month.`,
      explanation: `With ${formatINR(summary.availableCash)} available today, rent and inventory restocking in Week 1 require timely receivable collections to maintain a ₹1,00,000 buffer.`,
      actionLabel: 'Open Cash Flow Forecast',
      targetPage: 'cashflow',
      tone: 'info',
    });

    return list;
  }, [expenseIntel, summary]);

  return (
    <div className="space-y-6">
      {/* Page Header & Range Filter */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#F8FAFC]">
            Financial Overview
          </h1>
          <p className="text-sm text-[#94A3B8] mt-1">
            {state.profile.businessName} · {state.profile.city}, {state.profile.state}
            {state.profile.gstin ? ` · GSTIN ${state.profile.gstin}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#111C2F] border border-slate-800 overflow-x-auto">
            {RANGE_BUTTONS.map((btn) => (
              <button
                key={btn.key}
                type="button"
                onClick={() => setDateFilter(btn.key)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  dateFilter === btn.key
                    ? 'bg-[#172438] text-[#19C37D]'
                    : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={startTour}
            className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#172438] hover:bg-[#1f304a] text-[#38BDF8] border border-slate-700/80 flex items-center gap-1.5 whitespace-nowrap"
          >
            <Compass className="w-3.5 h-3.5" />
            2-Min Tour
          </button>

          <button
            type="button"
            onClick={() => setActivePage('invoices')}
            className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#19C37D] hover:bg-[#15ad6e] text-[#0B1220] flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            New GST Invoice
          </button>
        </div>
      </div>

      {/* 6 Top Financial KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-6 gap-4">
        <div className="p-4 rounded-xl bg-[#172438] border border-slate-800/80">
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span>Total Revenue</span>
            <IndianRupee className="w-3.5 h-3.5 text-[#19C37D]" />
          </div>
          <p className="font-mono tabular-nums text-xl font-bold text-[#F8FAFC] mt-2">
            {formatINR(summary.totalRevenue)}
          </p>
          <p className="text-xs text-[#94A3B8] mt-1">
            {filteredTx.filter((t) => t.type === 'income').length} inflow entries
          </p>
        </div>

        <div className="p-4 rounded-xl bg-[#172438] border border-slate-800/80">
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span>Total Expenses</span>
            <TrendingDown className="w-3.5 h-3.5 text-[#38BDF8]" />
          </div>
          <p className="font-mono tabular-nums text-xl font-bold text-[#F8FAFC] mt-2">
            {formatINR(summary.totalExpenses)}
          </p>
          <p
            className={`text-xs mt-1 ${
              summary.momExpenseChangePct > 5 ? 'text-[#F59E0B]' : 'text-[#94A3B8]'
            }`}
          >
            {summary.momExpenseChangePct > 0 ? '+' : ''}
            {summary.momExpenseChangePct}% latest MoM
          </p>
        </div>

        <div className="p-4 rounded-xl bg-[#172438] border border-slate-800/80">
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span>Net Profit</span>
            <TrendingUp className="w-3.5 h-3.5 text-[#19C37D]" />
          </div>
          <p
            className={`font-mono tabular-nums text-xl font-bold mt-2 ${
              summary.netProfit >= 0 ? 'text-[#19C37D]' : 'text-[#EF4444]'
            }`}
          >
            {formatINR(summary.netProfit)}
          </p>
          <p className="text-xs text-[#94A3B8] mt-1">
            {summary.profitMarginPct}% net margin
          </p>
        </div>

        <div className="p-4 rounded-xl bg-[#172438] border border-slate-800/80">
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span>Available Cash</span>
            <Wallet className="w-3.5 h-3.5 text-[#38BDF8]" />
          </div>
          <p className="font-mono tabular-nums text-xl font-bold text-[#38BDF8] mt-2">
            {formatINR(summary.availableCash)}
          </p>
          <p className="text-xs text-[#94A3B8] mt-1">Live reconciled balance</p>
        </div>

        <div className="p-4 rounded-xl bg-[#172438] border border-slate-800/80">
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span>Outstanding Invoices</span>
            <FileWarning className="w-3.5 h-3.5 text-[#F59E0B]" />
          </div>
          <p className="font-mono tabular-nums text-xl font-bold text-[#F59E0B] mt-2">
            {formatINR(summary.outstandingInvoicesTotal)}
          </p>
          <p className="text-xs text-[#EF4444] mt-1">
            {summary.overdueInvoicesCount} overdue · {summary.pendingInvoicesCount} pending
          </p>
        </div>

        <div className="p-4 rounded-xl bg-[#172438] border border-slate-800/80">
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span>Upcoming Payments</span>
            <CalendarClock className="w-3.5 h-3.5 text-slate-400" />
          </div>
          <p className="font-mono tabular-nums text-xl font-bold text-[#F8FAFC] mt-2">
            {formatINR(summary.upcomingPayments30d)}
          </p>
          <p className="text-xs text-[#94A3B8] mt-1">Next 30-day cycle</p>
        </div>
      </div>

      {/* AI-Generated Grounded Insights Strip */}
      <section className="rounded-xl bg-[#111C2F] border border-slate-800/80 p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-sm font-semibold text-[#F8FAFC]">ArthaPilot AI Financial Insights</h2>
            <p className="text-xs text-[#94A3B8]">
              Derived automatically from your recorded transactions, GST invoices, and recurring schedule.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActivePage('advisor')}
            className="text-xs font-semibold text-[#38BDF8] hover:text-sky-300 flex items-center gap-1 whitespace-nowrap"
          >
            Ask AI Advisor for Deeper Analysis
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid md:grid-cols-3 gap-4 divide-y md:divide-y-0 md:divide-x divide-slate-800/80">
          {aiInsights.map((ins, idx) => (
            <div key={ins.id} className={`${idx > 0 ? 'pt-4 md:pt-0 md:pl-4' : ''} flex flex-col justify-between gap-3`}>
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold mb-1.5">
                  <AlertTriangle
                    className={`w-3.5 h-3.5 shrink-0 ${
                      ins.tone === 'danger'
                        ? 'text-[#EF4444]'
                        : ins.tone === 'warning'
                        ? 'text-[#F59E0B]'
                        : 'text-[#38BDF8]'
                    }`}
                  />
                  <span
                    className={
                      ins.tone === 'danger'
                        ? 'text-[#EF4444]'
                        : ins.tone === 'warning'
                        ? 'text-[#F59E0B]'
                        : 'text-[#38BDF8]'
                    }
                  >
                    {ins.tone === 'danger' ? 'Receivables Alert' : ins.tone === 'warning' ? 'Cost Alert' : 'Liquidity Watch'}
                  </span>
                </div>
                <p className="text-sm font-semibold text-[#F8FAFC] leading-snug">{ins.headline}</p>
                <p className="text-xs text-[#94A3B8] mt-1.5 leading-relaxed">{ins.explanation}</p>
              </div>
              <button
                type="button"
                onClick={() => setActivePage(ins.targetPage)}
                className="self-start text-xs font-semibold text-[#19C37D] hover:text-emerald-300 flex items-center gap-1"
              >
                {ins.actionLabel}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Primary Charts Row: Revenue vs Expenses + Monthly Cash Flow */}
      <div className="grid lg:grid-cols-2 gap-5">
        <div className="p-5 rounded-xl bg-[#172438] border border-slate-800/80">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-[#F8FAFC]">Revenue vs Expenses</h2>
              <p className="text-xs text-[#94A3B8]">Monthly comparison across recorded ledger</p>
            </div>
            <div className="flex items-center gap-3 text-xs text-[#94A3B8]">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#19C37D]" /> Revenue
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#38BDF8]" /> Expenses
              </span>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlySeries} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#223149" vertical={false} />
                <XAxis dataKey="label" stroke="#94A3B8" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis
                  stroke="#94A3B8"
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
                <Bar dataKey="revenue" name="Revenue" fill="#19C37D" radius={[4, 4, 0, 0]} maxBarSize={28} />
                <Bar dataKey="expenses" name="Expenses" fill="#38BDF8" radius={[4, 4, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="p-5 rounded-xl bg-[#172438] border border-slate-800/80">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-[#F8FAFC]">Monthly Closing Cash Trajectory</h2>
              <p className="text-xs text-[#94A3B8]">Cumulative liquid balance after monthly net flows</p>
            </div>
            <button
              type="button"
              onClick={() => setActivePage('cashflow')}
              className="text-xs font-medium text-[#38BDF8] hover:underline"
            >
              View 3-Month Forecast →
            </button>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={monthlySeries} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#223149" vertical={false} />
                <XAxis dataKey="label" stroke="#94A3B8" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis
                  stroke="#94A3B8"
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
                <Line
                  type="monotone"
                  dataKey="closingCash"
                  name="Closing Cash"
                  stroke="#38BDF8"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: '#38BDF8', strokeWidth: 0 }}
                />
                <Line
                  type="monotone"
                  dataKey="netProfit"
                  name="Monthly Net Flow"
                  stroke="#19C37D"
                  strokeWidth={2}
                  strokeDasharray="4 4"
                  dot={{ r: 3, fill: '#19C37D', strokeWidth: 0 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Secondary Charts: Expense Category Breakdown + Income Distribution */}
      <div className="grid lg:grid-cols-2 gap-5">
        <div className="p-5 rounded-xl bg-[#172438] border border-slate-800/80">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-[#F8FAFC]">Expense Category Breakdown</h2>
              <p className="text-xs text-[#94A3B8]">Share of total operating spend for selected period</p>
            </div>
            <button
              type="button"
              onClick={() => setActivePage('expenses')}
              className="text-xs font-medium text-[#19C37D] hover:underline"
            >
              Deep Analysis →
            </button>
          </div>
          {expenseIntel.categories.length === 0 ? (
            <p className="text-xs text-[#94A3B8] py-16 text-center">No expenses recorded in this period.</p>
          ) : (
            <div className="grid sm:grid-cols-2 gap-4 items-center">
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={expenseIntel.categories.slice(0, 7)}
                      dataKey="totalRange"
                      nameKey="category"
                      innerRadius={52}
                      outerRadius={80}
                      paddingAngle={2}
                    >
                      {expenseIntel.categories.slice(0, 7).map((entry, idx) => (
                        <Cell key={entry.category} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0B1220',
                        borderColor: '#334155',
                        borderRadius: '10px',
                        fontSize: '12px',
                      }}
                      formatter={(val: unknown) => formatINR(Number(val))}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2.5">
                {expenseIntel.categories.slice(0, 6).map((cat, idx) => (
                  <div key={cat.category} className="flex items-center justify-between text-xs gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                      />
                      <span className="text-slate-200 truncate">{cat.category}</span>
                    </div>
                    <div className="font-mono tabular-nums text-right shrink-0">
                      <span className="text-[#F8FAFC]">{formatINR(cat.totalRange)}</span>
                      <span className="text-[#94A3B8] ml-1.5">({cat.sharePct}%)</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="p-5 rounded-xl bg-[#172438] border border-slate-800/80">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-[#F8FAFC]">Income Distribution by Channel</h2>
              <p className="text-xs text-[#94A3B8]">How customers settle payments in selected period</p>
            </div>
          </div>
          {incomeDistribution.length === 0 ? (
            <p className="text-xs text-[#94A3B8] py-16 text-center">No income entries in this period.</p>
          ) : (
            <div className="space-y-4 mt-2">
              {incomeDistribution.map((item, idx) => {
                const pct =
                  summary.totalRevenue > 0
                    ? Math.round((item.value / summary.totalRevenue) * 1000) / 10
                    : 0;
                return (
                  <div key={item.name} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-200">{item.name}</span>
                      <span className="font-mono tabular-nums text-[#F8FAFC]">
                        {formatINR(item.value)}{' '}
                        <span className="text-[#94A3B8]">({pct}%)</span>
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[#0B1220] overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.min(100, pct)}%`,
                          backgroundColor: CHART_COLORS[idx % CHART_COLORS.length],
                        }}
                      />
                    </div>
                  </div>
                );
              })}

              <div className="pt-4 mt-4 border-t border-slate-800/80 grid grid-cols-2 gap-4 text-xs">
                <div>
                  <p className="text-[#94A3B8]">Average Monthly Surplus</p>
                  <p className="font-mono tabular-nums text-base font-semibold text-[#19C37D] mt-0.5">
                    {formatINR(summary.averageMonthlyOperatingSurplus)}
                  </p>
                </div>
                <div>
                  <p className="text-[#94A3B8]">Expense-to-Revenue Ratio</p>
                  <p className="font-mono tabular-nums text-base font-semibold text-[#F8FAFC] mt-0.5">
                    {expenseIntel.expenseToRevenueRatio}%
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Operational Tables: Recent Transactions + Outstanding Invoices + Upcoming Obligations */}
      <div className="grid xl:grid-cols-3 gap-5">
        {/* Recent Transactions */}
        <div className="p-5 rounded-xl bg-[#172438] border border-slate-800/80">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-[#F8FAFC]">Recent Transactions</h2>
            <button
              type="button"
              onClick={() => setActivePage('transactions')}
              className="text-xs font-medium text-[#38BDF8] hover:underline"
            >
              View All
            </button>
          </div>
          {filteredTx.length === 0 ? (
            <p className="text-xs text-[#94A3B8] py-8 text-center">No transactions found.</p>
          ) : (
            <div className="divide-y divide-slate-800/70">
              {filteredTx.slice(0, 6).map((tx) => (
                <div key={tx.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#F8FAFC] truncate">{tx.description}</p>
                    <p className="text-[11px] text-[#94A3B8] mt-0.5">
                      {formatDateIN(tx.date)} · {tx.category} · {tx.paymentMethod}
                    </p>
                  </div>
                  <span
                    className={`font-mono tabular-nums text-xs font-semibold shrink-0 ${
                      tx.type === 'income' ? 'text-[#19C37D]' : 'text-slate-200'
                    }`}
                  >
                    {tx.type === 'income' ? '+' : '-'}
                    {formatINR(tx.amount)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Outstanding Invoices */}
        <div className="p-5 rounded-xl bg-[#172438] border border-slate-800/80">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-[#F8FAFC]">Outstanding GST Invoices</h2>
            <button
              type="button"
              onClick={() => setActivePage('invoices')}
              className="text-xs font-medium text-[#38BDF8] hover:underline"
            >
              Manage
            </button>
          </div>
          {outstandingInvoices.length === 0 ? (
            <p className="text-xs text-[#19C37D] py-8 text-center">
              All GST invoices are settled.
            </p>
          ) : (
            <div className="divide-y divide-slate-800/70">
              {outstandingInvoices.map(({ inv, totals }) => (
                <div key={inv.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#F8FAFC] truncate">{inv.customerName}</p>
                    <p className="text-[11px] text-[#94A3B8] mt-0.5">
                      <span className="font-mono">{inv.invoiceNumber}</span> · Due {formatDateIN(inv.dueDate)} ·{' '}
                      <span
                        className={
                          inv.status === 'Overdue' ? 'text-[#EF4444] font-semibold' : 'text-[#F59E0B] font-medium'
                        }
                      >
                        {inv.status}
                      </span>
                    </p>
                  </div>
                  <span className="font-mono tabular-nums text-xs font-semibold text-[#F8FAFC] shrink-0">
                    {formatINR(totals.grandTotal)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Upcoming Financial Obligations */}
        <div className="p-5 rounded-xl bg-[#172438] border border-slate-800/80">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-[#F8FAFC]">Upcoming Monthly Obligations</h2>
            <button
              type="button"
              onClick={() => setActivePage('cashflow')}
              className="text-xs font-medium text-[#38BDF8] hover:underline"
            >
              Timeline
            </button>
          </div>
          <div className="divide-y divide-slate-800/70">
            {state.recurringItems
              .filter((r) => r.active && r.type === 'expense')
              .slice(0, 6)
              .map((rec) => (
                <div key={rec.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#F8FAFC] truncate">{rec.title}</p>
                    <p className="text-[11px] text-[#94A3B8] mt-0.5">
                      Day {rec.dayOfMonth} of month · {rec.category}
                    </p>
                  </div>
                  <span className="font-mono tabular-nums text-xs font-semibold text-slate-200 shrink-0">
                    {formatINR(rec.amount)}
                  </span>
                </div>
              ))}
          </div>
        </div>
      </div>
    </div>
  );
};

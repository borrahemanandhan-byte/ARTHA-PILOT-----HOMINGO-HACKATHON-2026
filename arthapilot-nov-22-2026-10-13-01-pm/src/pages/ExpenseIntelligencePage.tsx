import React, { useMemo } from 'react';
import { AlertTriangle, Repeat, TrendingUp, ArrowRight } from 'lucide-react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { useFinance } from '../context/FinanceContext';
import { computeExpenseIntelligence, computeMonthlySeries } from '../utils/financeEngine';
import { formatDateIN, formatINR, formatINRCompact } from '../utils/format';

const COLORS = ['#19C37D', '#38BDF8', '#F59E0B', '#A78BFA', '#FB7185', '#2DD4BF', '#818CF8', '#94A3B8'];

export const ExpenseIntelligencePage: React.FC = () => {
  const { state, dateFilter, setActivePage } = useFinance();

  const intel = useMemo(
    () => computeExpenseIntelligence(state.transactions, dateFilter),
    [state.transactions, dateFilter]
  );

  const monthlySeries = useMemo(
    () => computeMonthlySeries(state.transactions, state.profile.openingCashBalance),
    [state.transactions, state.profile.openingCashBalance]
  );

  const totalRangeSpend = useMemo(
    () => intel.categories.reduce((s, c) => s + c.totalRange, 0),
    [intel.categories]
  );

  const recurringTotalMonthly = useMemo(
    () => intel.recurringExpenses.reduce((s, r) => s + r.monthlyAmount, 0),
    [intel.recurringExpenses]
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#F8FAFC]">
            Expense Intelligence
          </h1>
          <p className="text-sm text-[#94A3B8] mt-1">
            Category concentration, month-over-month drift, recurring cost commitments, and unusual transaction detection.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setActivePage('advisor')}
          className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#172438] hover:bg-[#1e2f48] text-[#38BDF8] border border-slate-700/80 flex items-center gap-1.5 self-start lg:self-auto whitespace-nowrap"
        >
          Ask AI Why Expenses Increased
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Top Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-[#172438] border border-slate-800/80">
          <p className="text-xs text-[#94A3B8]">Latest Month Spend ({intel.latestMonthLabel})</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-[#F8FAFC] mt-1.5">
            {formatINR(intel.latestMonthTotal)}
          </p>
          <p
            className={`text-xs mt-1 ${
              intel.momDeltaPct > 5 ? 'text-[#F59E0B]' : 'text-[#19C37D]'
            }`}
          >
            {intel.momDeltaPct > 0 ? '+' : ''}
            {intel.momDeltaPct}% vs {intel.previousMonthLabel} ({formatINR(intel.previousMonthTotal)})
          </p>
        </div>

        <div className="p-4 rounded-xl bg-[#172438] border border-slate-800/80">
          <p className="text-xs text-[#94A3B8]">Expense-to-Revenue Ratio</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-[#38BDF8] mt-1.5">
            {intel.expenseToRevenueRatio}%
          </p>
          <p className="text-xs text-[#94A3B8] mt-1">Selected date range spend / revenue</p>
        </div>

        <div className="p-4 rounded-xl bg-[#172438] border border-slate-800/80">
          <p className="text-xs text-[#94A3B8]">Identified Recurring Baseline</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-[#F8FAFC] mt-1.5">
            {formatINR(recurringTotalMonthly)}
          </p>
          <p className="text-xs text-[#94A3B8] mt-1">
            {intel.recurringExpenses.length} fixed monthly cost lines
          </p>
        </div>

        <div className="p-4 rounded-xl bg-[#172438] border border-slate-800/80">
          <p className="text-xs text-[#94A3B8]">Unusual Spikes Flagged</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-[#EF4444] mt-1.5">
            {intel.unusualTransactions.length}
          </p>
          <p className="text-xs text-[#94A3B8] mt-1">Transactions &gt;32% above category avg</p>
        </div>
      </div>

      {/* Grounded Expense Insights */}
      {intel.insights.length > 0 && (
        <div className="grid md:grid-cols-3 gap-4">
          {intel.insights.map((item) => (
            <div
              key={item.title}
              className="p-4 rounded-xl bg-[#111C2F] border border-slate-800/80 space-y-1.5"
            >
              <div className="flex items-center gap-2 text-xs font-semibold">
                <TrendingUp
                  className={`w-3.5 h-3.5 ${
                    item.severity === 'danger'
                      ? 'text-[#EF4444]'
                      : item.severity === 'warning'
                      ? 'text-[#F59E0B]'
                      : 'text-[#38BDF8]'
                  }`}
                />
                <span
                  className={
                    item.severity === 'danger'
                      ? 'text-[#EF4444]'
                      : item.severity === 'warning'
                      ? 'text-[#F59E0B]'
                      : 'text-[#38BDF8]'
                  }
                >
                  Data-Grounded Finding
                </span>
              </div>
              <p className="text-sm font-semibold text-[#F8FAFC]">{item.title}</p>
              <p className="text-xs text-[#94A3B8] leading-relaxed">{item.detail}</p>
            </div>
          ))}
        </div>
      )}

      {/* Charts Row: Donut + Category MoM Bar Comparison */}
      <div className="grid lg:grid-cols-2 gap-5">
        <div className="p-5 rounded-xl bg-[#172438] border border-slate-800/80">
          <h2 className="text-sm font-semibold text-[#F8FAFC]">Category Share of Expenditure</h2>
          <p className="text-xs text-[#94A3B8] mb-4">
            Total selected-period expenses: {formatINR(totalRangeSpend)}
          </p>
          <div className="grid sm:grid-cols-2 gap-4 items-center">
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={intel.categories}
                    dataKey="totalRange"
                    nameKey="category"
                    innerRadius={52}
                    outerRadius={84}
                    paddingAngle={2}
                  >
                    {intel.categories.map((c, idx) => (
                      <Cell key={c.category} fill={COLORS[idx % COLORS.length]} />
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
            <div className="space-y-2">
              {intel.categories.slice(0, 7).map((c, idx) => (
                <div key={c.category} className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-2 text-slate-200">
                    <span
                      className="w-2.5 h-2.5 rounded-xs shrink-0"
                      style={{ backgroundColor: COLORS[idx % COLORS.length] }}
                    />
                    {c.category}
                  </span>
                  <span className="font-mono tabular-nums text-[#F8FAFC]">
                    {c.sharePct}%
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="p-5 rounded-xl bg-[#172438] border border-slate-800/80">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-[#F8FAFC]">
                Category Comparison: {intel.previousMonthLabel} vs {intel.latestMonthLabel}
              </h2>
              <p className="text-xs text-[#94A3B8]">Side-by-side category spend change</p>
            </div>
            <div className="flex items-center gap-3 text-xs text-[#94A3B8]">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-slate-500" /> {intel.previousMonthLabel}
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#F59E0B]" /> {intel.latestMonthLabel}
              </span>
            </div>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={intel.categories.slice(0, 6)}
                margin={{ top: 6, right: 8, left: 0, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#223149" vertical={false} />
                <XAxis dataKey="category" stroke="#94A3B8" fontSize={11} tickLine={false} axisLine={false} />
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
                <Bar dataKey="previousMonth" name={intel.previousMonthLabel} fill="#64748B" radius={[4, 4, 0, 0]} maxBarSize={22} />
                <Bar dataKey="currentMonth" name={intel.latestMonthLabel} fill="#F59E0B" radius={[4, 4, 0, 0]} maxBarSize={22} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Monthly Total Expense Trend */}
      <div className="p-5 rounded-xl bg-[#172438] border border-slate-800/80">
        <h2 className="text-sm font-semibold text-[#F8FAFC]">6-Month Operating Expense Trend</h2>
        <p className="text-xs text-[#94A3B8] mb-4">Total recorded monthly outflows across all categories</p>
        <div className="h-52 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={monthlySeries} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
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
              <Bar dataKey="expenses" name="Monthly Expenses" fill="#38BDF8" radius={[5, 5, 0, 0]} maxBarSize={42} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Unusual Transactions + Recurring Detection */}
      <div className="grid lg:grid-cols-2 gap-5">
        <div className="p-5 rounded-xl bg-[#172438] border border-slate-800/80">
          <div className="flex items-center gap-2 mb-3">
            <AlertTriangle className="w-4 h-4 text-[#EF4444]" />
            <h2 className="text-sm font-semibold text-[#F8FAFC]">Flagged Unusual Transactions</h2>
          </div>
          {intel.unusualTransactions.length === 0 ? (
            <p className="text-xs text-[#94A3B8] py-8 text-center">
              No abnormal single-transaction spending spikes detected this month.
            </p>
          ) : (
            <div className="divide-y divide-slate-800/70">
              {intel.unusualTransactions.map((u) => (
                <div key={u.transaction.id} className="py-3 flex items-start justify-between gap-3 text-xs">
                  <div>
                    <p className="font-semibold text-[#F8FAFC]">{u.transaction.description}</p>
                    <p className="text-[11px] text-[#94A3B8] mt-0.5">
                      {formatDateIN(u.transaction.date)} · {u.transaction.category}
                    </p>
                    <p className="text-[11px] text-[#F59E0B] mt-1">{u.reason}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono tabular-nums font-bold text-[#EF4444]">
                      {formatINR(u.transaction.amount)}
                    </p>
                    <p className="font-mono text-[11px] text-[#94A3B8]">{u.ratioToAverage}x avg</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="p-5 rounded-xl bg-[#172438] border border-slate-800/80">
          <div className="flex items-center gap-2 mb-3">
            <Repeat className="w-4 h-4 text-[#38BDF8]" />
            <h2 className="text-sm font-semibold text-[#F8FAFC]">Identified Recurring Expenses</h2>
          </div>
          <div className="divide-y divide-slate-800/70">
            {intel.recurringExpenses.map((rec) => (
              <div key={rec.category} className="py-3 flex items-center justify-between gap-3 text-xs">
                <div>
                  <p className="font-medium text-[#F8FAFC]">{rec.description}</p>
                  <p className="text-[11px] text-[#94A3B8]">
                    {rec.category} · Observed {rec.occurrences} times
                  </p>
                </div>
                <span className="font-mono tabular-nums font-semibold text-[#F8FAFC]">
                  {formatINR(rec.monthlyAmount)}/mo
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Category Breakdown Table */}
      <div className="rounded-xl bg-[#172438] border border-slate-800/80 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800">
          <h2 className="text-sm font-semibold text-[#F8FAFC]">Complete Category Breakdown</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-[#111C2F]/70 text-[11px] text-[#94A3B8]">
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4 text-right">Transactions</th>
                <th className="py-3 px-4 text-right">{intel.previousMonthLabel}</th>
                <th className="py-3 px-4 text-right">{intel.latestMonthLabel}</th>
                <th className="py-3 px-4 text-right">MoM Change</th>
                <th className="py-3 px-4 text-right">Period Total</th>
                <th className="py-3 px-4 text-right">Share</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {intel.categories.map((c) => (
                <tr key={c.category} className="hover:bg-[#111C2F]/40">
                  <td className="py-3 px-4 font-medium text-[#F8FAFC]">{c.category}</td>
                  <td className="py-3 px-4 text-right font-mono text-[#94A3B8]">{c.txCount}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-300">
                    {formatINR(c.previousMonth)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-[#F8FAFC]">
                    {formatINR(c.currentMonth)}
                  </td>
                  <td
                    className={`py-3 px-4 text-right font-mono tabular-nums font-semibold ${
                      c.momChangePct > 15
                        ? 'text-[#EF4444]'
                        : c.momChangePct > 5
                        ? 'text-[#F59E0B]'
                        : 'text-[#19C37D]'
                    }`}
                  >
                    {c.momChangePct > 0 ? '+' : ''}
                    {c.momChangePct}%
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-[#F8FAFC]">
                    {formatINR(c.totalRange)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-[#94A3B8]">{c.sharePct}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

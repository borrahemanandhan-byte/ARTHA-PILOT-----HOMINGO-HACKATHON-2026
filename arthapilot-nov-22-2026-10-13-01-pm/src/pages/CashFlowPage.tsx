import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Info,
  SlidersHorizontal,
  TrendingUp,
  RotateCcw,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
} from 'recharts';
import { useFinance } from '../context/FinanceContext';
import type { CashFlowScenarioKey } from '../types/finance';
import { computeCashFlowForecast } from '../utils/financeEngine';
import { formatDateIN, formatINR, formatINRCompact } from '../utils/format';

export const CashFlowPage: React.FC = () => {
  const { state, setActivePage } = useFinance();

  const [scenario, setScenario] = useState<CashFlowScenarioKey>('expected');
  const [horizon, setHorizon] = useState<'weekly' | 'monthly'>('weekly');
  const [extraMonthlyIncome, setExtraMonthlyIncome] = useState(0);
  const [extraMonthlyExpense, setExtraMonthlyExpense] = useState(0);
  const [overdueCollectionRatePct, setOverdueCollectionRatePct] = useState(65);

  const forecast = useMemo(
    () =>
      computeCashFlowForecast(state, scenario, {
        extraMonthlyIncome,
        extraMonthlyExpense,
        overdueCollectionRatePct,
      }),
    [state, scenario, extraMonthlyIncome, extraMonthlyExpense, overdueCollectionRatePct]
  );

  const activeSeries = horizon === 'weekly' ? forecast.weeklySeries : forecast.monthlySeries;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#F8FAFC]">
            AI Cash Flow Intelligence
          </h1>
          <p className="text-sm text-[#94A3B8] mt-1">
            Transparent multi-scenario liquidity forecasting driven by your historical sales, recurring obligations, and invoice due dates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Scenario Selector */}
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#111C2F] border border-slate-800">
            {(
              [
                { key: 'optimistic', label: 'Optimistic' },
                { key: 'expected', label: 'Expected' },
                { key: 'conservative', label: 'Conservative' },
              ] as { key: CashFlowScenarioKey; label: string }[]
            ).map((sc) => (
              <button
                key={sc.key}
                type="button"
                onClick={() => setScenario(sc.key)}
                className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                  scenario === sc.key
                    ? sc.key === 'conservative'
                      ? 'bg-[#EF4444]/20 text-[#EF4444]'
                      : sc.key === 'optimistic'
                      ? 'bg-[#19C37D]/20 text-[#19C37D]'
                      : 'bg-[#38BDF8]/20 text-[#38BDF8]'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                {sc.label}
              </button>
            ))}
          </div>

          {/* Horizon Toggle */}
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#111C2F] border border-slate-800">
            <button
              type="button"
              onClick={() => setHorizon('weekly')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium ${
                horizon === 'weekly' ? 'bg-[#172438] text-[#F8FAFC]' : 'text-[#94A3B8]'
              }`}
            >
              Weekly (8W)
            </button>
            <button
              type="button"
              onClick={() => setHorizon('monthly')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium ${
                horizon === 'monthly' ? 'bg-[#172438] text-[#F8FAFC]' : 'text-[#94A3B8]'
              }`}
            >
              Monthly (3M)
            </button>
          </div>
        </div>
      </div>

      {/* Cash Shortfall / Tight Liquidity Warning Banner */}
      {(forecast.shortfallDetected || forecast.tightCashWarning) && (
        <div
          className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
            forecast.shortfallDetected
              ? 'bg-[#EF4444]/10 border-[#EF4444]/40'
              : 'bg-[#F59E0B]/10 border-[#F59E0B]/40'
          }`}
        >
          <div className="flex items-start gap-3">
            <AlertTriangle
              className={`w-5 h-5 shrink-0 mt-0.5 ${
                forecast.shortfallDetected ? 'text-[#EF4444]' : 'text-[#F59E0B]'
              }`}
            />
            <div>
              <p
                className={`text-sm font-semibold ${
                  forecast.shortfallDetected ? 'text-[#EF4444]' : 'text-[#F59E0B]'
                }`}
              >
                {forecast.shortfallDetected
                  ? `Projected Cash Shortfall Detected (${formatINR(forecast.lowestProjectedBalance)})`
                  : `Tight Cash Liquidity Window Ahead (Low Point: ${formatINR(forecast.lowestProjectedBalance)})`}
              </p>
              <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
                Early-month shop rent and bulk inventory restocking outpace inflows if overdue GST invoices remain uncollected. Consider accelerating receivables or testing working-capital EMI options.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setActivePage('invoices')}
              className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#172438] text-[#F8FAFC] border border-slate-700 whitespace-nowrap"
            >
              Collect Overdue Invoices
            </button>
            <button
              type="button"
              onClick={() => setActivePage('loans')}
              className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#19C37D] text-[#0B1220] whitespace-nowrap"
            >
              Test Working-Capital EMI
            </button>
          </div>
        </div>
      )}

      {/* 4 Forecast KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-[#172438] border border-slate-800/80">
          <p className="text-xs text-[#94A3B8]">Current Cash Position</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-[#38BDF8] mt-1.5">
            {formatINR(forecast.currentCash)}
          </p>
          <p className="text-xs text-[#94A3B8] mt-1">Available liquid balance today</p>
        </div>

        <div className="p-4 rounded-xl bg-[#172438] border border-slate-800/80">
          <p className="text-xs text-[#94A3B8]">Expected Incoming (Next 30d)</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-[#19C37D] mt-1.5">
            +{formatINR(forecast.totalIncoming30d)}
          </p>
          <p className="text-xs text-[#94A3B8] mt-1">Counter sales + invoice collections</p>
        </div>

        <div className="p-4 rounded-xl bg-[#172438] border border-slate-800/80">
          <p className="text-xs text-[#94A3B8]">Expected Outgoing (Next 30d)</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-[#F8FAFC] mt-1.5">
            -{formatINR(forecast.totalOutgoing30d)}
          </p>
          <p className="text-xs text-[#94A3B8] mt-1">Rent, payroll, stock, GST & EMI</p>
        </div>

        <div className="p-4 rounded-xl bg-[#172438] border border-slate-800/80">
          <p className="text-xs text-[#94A3B8]">Projected Closing Balance (Dec)</p>
          <p
            className={`font-mono tabular-nums text-2xl font-bold mt-1.5 ${
              forecast.projectedClosing30d < 0
                ? 'text-[#EF4444]'
                : forecast.projectedClosing30d < 100000
                ? 'text-[#F59E0B]'
                : 'text-[#19C37D]'
            }`}
          >
            {formatINR(forecast.projectedClosing30d)}
          </p>
          <p className="text-xs text-[#94A3B8] mt-1 capitalize">{scenario} scenario</p>
        </div>
      </div>

      {/* AI Plain-Language Explanation */}
      <div className="p-5 rounded-xl bg-[#111C2F] border border-slate-800/80 flex items-start gap-3.5">
        <TrendingUp className="w-5 h-5 text-[#19C37D] shrink-0 mt-0.5" />
        <div>
          <h2 className="text-sm font-semibold text-[#F8FAFC]">AI Forecast Interpretation</h2>
          <p className="text-sm text-slate-300 mt-1.5 leading-relaxed">{forecast.explanation}</p>
        </div>
      </div>

      {/* Main Forecast Charts + Interactive What-If Controls */}
      <div className="grid xl:grid-cols-3 gap-5">
        <div className="xl:col-span-2 space-y-5">
          {/* 3-Scenario Closing Balance Trajectory */}
          <div className="p-5 rounded-xl bg-[#172438] border border-slate-800/80">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-sm font-semibold text-[#F8FAFC]">
                  3-Scenario Closing Cash Trajectory ({horizon === 'weekly' ? 'Next 8 Weeks' : 'Next 3 Months'})
                </h2>
                <p className="text-xs text-[#94A3B8]">
                  Compare Optimistic, Expected, and Conservative paths against a ₹1,00,000 safety buffer
                </p>
              </div>
              <div className="flex items-center gap-3 text-xs text-[#94A3B8]">
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#19C37D]" /> Optimistic
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#38BDF8]" /> Expected
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#EF4444]" /> Conservative
                </span>
              </div>
            </div>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={activeSeries} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#223149" vertical={false} />
                  <XAxis dataKey="periodLabel" stroke="#94A3B8" fontSize={11} tickLine={false} axisLine={false} />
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
                  <ReferenceLine y={100000} stroke="#F59E0B" strokeDasharray="4 4" label={{ value: '₹1L Buffer', fill: '#F59E0B', fontSize: 10, position: 'insideTopRight' }} />
                  <ReferenceLine y={0} stroke="#EF4444" strokeOpacity={0.5} />
                  <Line type="monotone" dataKey="optimisticBalance" name="Optimistic" stroke="#19C37D" strokeWidth={2} dot={{ r: 3 }} />
                  <Line type="monotone" dataKey="expectedBalance" name="Expected" stroke="#38BDF8" strokeWidth={2.5} dot={{ r: 3.5 }} />
                  <Line type="monotone" dataKey="conservativeBalance" name="Conservative" stroke="#EF4444" strokeWidth={2} strokeDasharray="5 3" dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Period Inflows vs Outflows */}
          <div className="p-5 rounded-xl bg-[#172438] border border-slate-800/80">
            <div className="mb-4">
              <h2 className="text-sm font-semibold text-[#F8FAFC]">
                Projected Inflows vs Outflows ({scenario.charAt(0).toUpperCase() + scenario.slice(1)} Scenario)
              </h2>
              <p className="text-xs text-[#94A3B8]">Pinpoint exact weeks where scheduled expenses exceed incoming collections</p>
            </div>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={activeSeries} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#223149" vertical={false} />
                  <XAxis dataKey="periodLabel" stroke="#94A3B8" fontSize={11} tickLine={false} axisLine={false} />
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
                  <Bar dataKey="inflows" name="Expected Inflows" fill="#19C37D" radius={[4, 4, 0, 0]} maxBarSize={26} />
                  <Bar dataKey="outflows" name="Expected Outflows" fill="#F59E0B" radius={[4, 4, 0, 0]} maxBarSize={26} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Right Column: What-If Controls + Assumptions */}
        <div className="space-y-5">
          <div className="p-5 rounded-xl bg-[#172438] border border-slate-800/80 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-[#38BDF8]" />
                <h2 className="text-sm font-semibold text-[#F8FAFC]">Configure Forecast Inputs</h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setExtraMonthlyIncome(0);
                  setExtraMonthlyExpense(0);
                  setOverdueCollectionRatePct(65);
                }}
                className="text-xs text-[#94A3B8] hover:text-white flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" /> Reset
              </button>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-slate-300">Overdue Invoice Collection Rate</span>
                <span className="font-mono text-[#19C37D]">{overdueCollectionRatePct}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={overdueCollectionRatePct}
                onChange={(e) => setOverdueCollectionRatePct(Number(e.target.value))}
                className="w-full accent-[#19C37D]"
              />
              <p className="text-[11px] text-[#94A3B8] mt-1">
                Applies to Expected scenario receivables collection.
              </p>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-slate-300">Extra Expected Monthly Income</span>
                <span className="font-mono text-[#19C37D]">+{formatINR(extraMonthlyIncome)}</span>
              </div>
              <input
                type="range"
                min={0}
                max={250000}
                step={10000}
                value={extraMonthlyIncome}
                onChange={(e) => setExtraMonthlyIncome(Number(e.target.value))}
                className="w-full accent-[#19C37D]"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-slate-300">Extra Planned Monthly Expense</span>
                <span className="font-mono text-[#F59E0B]">+{formatINR(extraMonthlyExpense)}</span>
              </div>
              <input
                type="range"
                min={0}
                max={250000}
                step={10000}
                value={extraMonthlyExpense}
                onChange={(e) => setExtraMonthlyExpense(Number(e.target.value))}
                className="w-full accent-[#F59E0B]"
              />
            </div>
          </div>

          <div className="p-5 rounded-xl bg-[#111C2F] border border-slate-800/80 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#F8FAFC]">
              <Info className="w-4 h-4 text-[#38BDF8]" />
              <span>Model Assumptions & Confidence Limits</span>
            </div>
            <ul className="space-y-2 text-xs text-[#94A3B8] list-disc pl-4 leading-relaxed">
              {forecast.assumptions.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
            <div className="pt-3 border-t border-slate-800 space-y-1.5">
              <p className="text-[11px] font-semibold text-[#F59E0B]">Confidence Limitations</p>
              {forecast.limitations.map((l) => (
                <p key={l} className="text-[11px] text-[#94A3B8] leading-relaxed">
                  {l}
                </p>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Visual Cash-Flow Schedule Timeline */}
      <div className="p-5 rounded-xl bg-[#172438] border border-slate-800/80">
        <div className="mb-4">
          <h2 className="text-sm font-semibold text-[#F8FAFC]">
            Upcoming Cash-Flow Timeline (Collections, Recurring Bills & EMIs)
          </h2>
          <p className="text-xs text-[#94A3B8]">Chronological schedule for the next 35 days</p>
        </div>
        <div className="divide-y divide-slate-800/60">
          {forecast.timeline.map((ev) => (
            <div key={ev.id} className="py-3 flex items-center justify-between gap-4 text-xs">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                    ev.direction === 'in'
                      ? 'bg-[#19C37D]/15 text-[#19C37D]'
                      : 'bg-[#F59E0B]/15 text-[#F59E0B]'
                  }`}
                >
                  {ev.direction === 'in' ? (
                    <ArrowDownLeft className="w-4 h-4" />
                  ) : (
                    <ArrowUpRight className="w-4 h-4" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="font-medium text-[#F8FAFC] truncate">{ev.title}</p>
                  <p className="text-[11px] text-[#94A3B8]">
                    {formatDateIN(ev.date)} ·{' '}
                    {ev.kind === 'invoice_collection'
                      ? 'GST Receivable'
                      : ev.kind === 'expected_income'
                      ? 'Expected Sales'
                      : ev.kind === 'loan_emi'
                      ? 'Loan EMI'
                      : 'Recurring Outflow'}
                  </p>
                </div>
              </div>
              <span
                className={`font-mono tabular-nums font-semibold shrink-0 ${
                  ev.direction === 'in' ? 'text-[#19C37D]' : 'text-slate-200'
                }`}
              >
                {ev.direction === 'in' ? '+' : '-'}
                {formatINR(ev.amount)}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

import React, { useMemo, useState } from 'react';
import { BookmarkPlus, Trash2, Info, ShieldAlert, CheckCircle2 } from 'lucide-react';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from 'recharts';
import { useFinance } from '../context/FinanceContext';
import { calculateLoanEMI, computeDashboardSummary } from '../utils/financeEngine';
import { formatINR } from '../utils/format';

const LOAN_TYPES = [
  'Working Capital Loan',
  'Equipment / Machinery Finance',
  'Business Expansion Term Loan',
  'MSME Mudra / CGTMSE Facility',
  'Commercial Vehicle Loan',
];

export const LoanPlannerPage: React.FC = () => {
  const { state, saveLoanScenario, deleteLoanScenario } = useFinance();

  const [amount, setAmount] = useState(500000);
  const [annualRate, setAnnualRate] = useState(12);
  const [tenureMonths, setTenureMonths] = useState(36);
  const [loanType, setLoanType] = useState(LOAN_TYPES[0]);
  const [frequency, setFrequency] = useState<'monthly' | 'quarterly'>('monthly');
  const [prepaymentAmount, setPrepaymentAmount] = useState(0);
  const [scenarioName, setScenarioName] = useState('');
  const [showFullSchedule, setShowFullSchedule] = useState(false);

  const summary = useMemo(() => computeDashboardSummary(state, 'half_year'), [state]);
  const existingMonthlyEmi = useMemo(
    () => state.loans.reduce((s, l) => s + l.monthlyEmi, 0),
    [state.loans]
  );

  const calc = useMemo(
    () =>
      calculateLoanEMI(
        amount,
        annualRate,
        tenureMonths,
        frequency,
        prepaymentAmount,
        summary.averageMonthlyOperatingSurplus,
        existingMonthlyEmi
      ),
    [
      amount,
      annualRate,
      tenureMonths,
      frequency,
      prepaymentAmount,
      summary.averageMonthlyOperatingSurplus,
      existingMonthlyEmi,
    ]
  );

  const combinedEmi = existingMonthlyEmi + calc.monthlyEquivalentEmi;
  const operatingSurplusBeforeDebt = Math.max(1, summary.averageMonthlyOperatingSurplus + existingMonthlyEmi);
  const combinedDebtPct = Math.round((combinedEmi / operatingSurplusBeforeDebt) * 1000) / 10;

  const pieData = [
    { name: 'Principal Amount', value: amount },
    { name: 'Total Interest', value: calc.totalInterest },
  ];

  const handleSaveScenario = () => {
    const label =
      scenarioName.trim() ||
      `${loanType.split(' ')[0]} ${formatINR(amount)} (${tenureMonths}m @ ${annualRate}%)`;
    saveLoanScenario({
      name: label,
      loanType,
      amount,
      annualRate,
      tenureMonths,
      frequency,
      prepaymentAmount,
      monthlyEmi: calc.monthlyEquivalentEmi,
      totalInterest: calc.totalInterest,
      totalRepayment: calc.totalRepayment,
    });
    setScenarioName('');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#F8FAFC]">
          Loan & EMI Affordability Planner
        </h1>
        <p className="text-sm text-[#94A3B8] mt-1">
          Standard reducing-balance EMI calculator paired with real business cash-flow affordability analysis.
        </p>
      </div>

      {/* Main Split: Inputs (Left) + Results & Affordability (Right) */}
      <div className="grid xl:grid-cols-12 gap-5">
        {/* Calculator Inputs */}
        <div className="xl:col-span-5 p-5 rounded-xl bg-[#172438] border border-slate-800/80 space-y-5">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Loan Type</label>
              <select
                value={loanType}
                onChange={(e) => setLoanType(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-slate-700 text-xs text-[#F8FAFC] outline-none"
              >
                {LOAN_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Repayment Frequency
              </label>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#0B1220] border border-slate-700">
                <button
                  type="button"
                  onClick={() => setFrequency('monthly')}
                  className={`py-1 text-xs font-medium rounded-md ${
                    frequency === 'monthly' ? 'bg-[#19C37D] text-[#0B1220]' : 'text-slate-400'
                  }`}
                >
                  Monthly
                </button>
                <button
                  type="button"
                  onClick={() => setFrequency('quarterly')}
                  className={`py-1 text-xs font-medium rounded-md ${
                    frequency === 'quarterly' ? 'bg-[#19C37D] text-[#0B1220]' : 'text-slate-400'
                  }`}
                >
                  Quarterly
                </button>
              </div>
            </div>
          </div>

          {/* Loan Amount */}
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label className="font-medium text-slate-300">Loan Amount (₹)</label>
              <input
                type="number"
                min={50000}
                max={10000000}
                step={25000}
                value={amount}
                onChange={(e) => setAmount(Math.max(0, Number(e.target.value)))}
                className="w-32 text-right px-2.5 py-1 rounded-md bg-[#0B1220] border border-slate-700 font-mono text-xs text-[#19C37D]"
              />
            </div>
            <input
              type="range"
              min={100000}
              max={5000000}
              step={50000}
              value={Math.min(5000000, amount)}
              onChange={(e) => setAmount(Number(e.target.value))}
              className="w-full accent-[#19C37D]"
            />
            <div className="flex justify-between text-[11px] text-[#94A3B8] font-mono mt-1">
              <span>₹1L</span>
              <span>₹5L</span>
              <span>₹25L</span>
              <span>₹50L</span>
            </div>
          </div>

          {/* Interest Rate (Supports 0%) */}
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label className="font-medium text-slate-300">Annual Interest Rate (% p.a.)</label>
              <input
                type="number"
                min={0}
                max={30}
                step={0.25}
                value={annualRate}
                onChange={(e) => setAnnualRate(Math.min(36, Math.max(0, Number(e.target.value))))}
                className="w-24 text-right px-2.5 py-1 rounded-md bg-[#0B1220] border border-slate-700 font-mono text-xs text-[#38BDF8]"
              />
            </div>
            <input
              type="range"
              min={0}
              max={24}
              step={0.25}
              value={Math.min(24, annualRate)}
              onChange={(e) => setAnnualRate(Number(e.target.value))}
              className="w-full accent-[#38BDF8]"
            />
            <div className="flex justify-between text-[11px] text-[#94A3B8] font-mono mt-1">
              <span>0% (Zero-Int)</span>
              <span>12%</span>
              <span>24%</span>
            </div>
          </div>

          {/* Tenure */}
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label className="font-medium text-slate-300">Loan Duration (Months)</label>
              <span className="font-mono text-[#F8FAFC]">
                {tenureMonths} months ({(tenureMonths / 12).toFixed(1)} yrs)
              </span>
            </div>
            <input
              type="range"
              min={6}
              max={84}
              step={6}
              value={tenureMonths}
              onChange={(e) => setTenureMonths(Number(e.target.value))}
              className="w-full accent-[#19C37D]"
            />
          </div>

          {/* Early Prepayment Simulation */}
          <div className="pt-4 border-t border-slate-800 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <label className="font-medium text-slate-300">
                Early Prepayment Simulation (at Month 6)
              </label>
              <span className="font-mono text-[#19C37D]">{formatINR(prepaymentAmount)}</span>
            </div>
            <input
              type="range"
              min={0}
              max={Math.round(amount * 0.5)}
              step={25000}
              value={Math.min(Math.round(amount * 0.5), prepaymentAmount)}
              onChange={(e) => setPrepaymentAmount(Number(e.target.value))}
              className="w-full accent-[#19C37D]"
            />
            {prepaymentAmount > 0 && (
              <p className="text-xs text-[#19C37D]">
                Prepaying {formatINR(prepaymentAmount)} saves{' '}
                <strong className="font-mono">{formatINR(calc.interestSavedWithPrepayment)}</strong> in interest and cuts tenure by{' '}
                <strong className="font-mono">{calc.monthsSavedWithPrepayment} months</strong>.
              </p>
            )}
          </div>

          {/* Save for Scenario Comparison */}
          <div className="pt-4 border-t border-slate-800 flex items-center gap-2">
            <input
              type="text"
              value={scenarioName}
              onChange={(e) => setScenarioName(e.target.value)}
              placeholder="Name scenario (optional)..."
              className="flex-1 px-3 py-2 rounded-lg bg-[#0B1220] border border-slate-700 text-xs text-[#F8FAFC] outline-none"
            />
            <button
              type="button"
              onClick={handleSaveScenario}
              className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#19C37D] hover:bg-[#15ad6e] text-[#0B1220] flex items-center gap-1.5 whitespace-nowrap"
            >
              <BookmarkPlus className="w-3.5 h-3.5" />
              Save to Compare
            </button>
          </div>
        </div>

        {/* Right: Results, Pie Chart & Cash-Flow Affordability */}
        <div className="xl:col-span-7 space-y-5">
          {/* Result KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-[#172438] border border-slate-800/80">
              <p className="text-xs text-[#94A3B8]">
                {frequency === 'quarterly' ? 'Quarterly Installment' : 'Monthly EMI'}
              </p>
              <p className="font-mono tabular-nums text-2xl font-bold text-[#19C37D] mt-1.5">
                {formatINR(calc.periodicPayment)}
              </p>
              {frequency === 'quarterly' && (
                <p className="text-[11px] text-[#94A3B8] mt-0.5 font-mono">
                  ≈ {formatINR(calc.monthlyEquivalentEmi)} / mo eq.
                </p>
              )}
            </div>

            <div className="p-4 rounded-xl bg-[#172438] border border-slate-800/80">
              <p className="text-xs text-[#94A3B8]">Total Interest Payable</p>
              <p className="font-mono tabular-nums text-2xl font-bold text-[#F59E0B] mt-1.5">
                {formatINR(calc.totalInterest)}
              </p>
              <p className="text-[11px] text-[#94A3B8] mt-0.5">
                {annualRate === 0 ? 'Zero-interest structure' : `${annualRate}% reducing balance`}
              </p>
            </div>

            <div className="p-4 rounded-xl bg-[#172438] border border-slate-800/80">
              <p className="text-xs text-[#94A3B8]">Total Repayment</p>
              <p className="font-mono tabular-nums text-2xl font-bold text-[#F8FAFC] mt-1.5">
                {formatINR(calc.totalRepayment)}
              </p>
              <p className="text-[11px] text-[#94A3B8] mt-0.5">
                Principal {formatINR(amount)} + Interest
              </p>
            </div>
          </div>

          {/* Business Cash-Flow Affordability Analysis */}
          <div className="p-5 rounded-xl bg-[#111C2F] border border-slate-800/80 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-sm font-semibold text-[#F8FAFC]">
                  Business Cash-Flow Affordability Analysis
                </h2>
                <p className="text-xs text-[#94A3B8] mt-1 leading-relaxed">
                  Your estimated monthly EMI (<strong className="text-[#F8FAFC] font-mono">{formatINR(calc.monthlyEquivalentEmi)}</strong>) represents{' '}
                  <strong
                    className={`font-mono ${
                      calc.affordabilityStatus === 'Comfortable'
                        ? 'text-[#19C37D]'
                        : calc.affordabilityStatus === 'Moderate'
                        ? 'text-[#F59E0B]'
                        : 'text-[#EF4444]'
                    }`}
                  >
                    {calc.affordabilityPct}%
                  </strong>{' '}
                  of your average monthly operating cash surplus ({formatINR(operatingSurplusBeforeDebt)} before debt).
                </p>
              </div>
              <span
                className={`text-xs font-semibold shrink-0 flex items-center gap-1 ${
                  calc.affordabilityStatus === 'Comfortable'
                    ? 'text-[#19C37D]'
                    : calc.affordabilityStatus === 'Moderate'
                    ? 'text-[#F59E0B]'
                    : 'text-[#EF4444]'
                }`}
              >
                {calc.affordabilityStatus === 'Comfortable' ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : (
                  <ShieldAlert className="w-4 h-4" />
                )}
                {calc.affordabilityStatus}
              </span>
            </div>

            {/* Combined Debt Burden Bar */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-[#94A3B8]">
                  Combined EMI with existing HDFC Loan ({formatINR(existingMonthlyEmi)}/mo)
                </span>
                <span className="font-mono text-[#F8FAFC]">
                  {formatINR(combinedEmi)}/mo ({combinedDebtPct}% of surplus)
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-[#0B1220] overflow-hidden">
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${Math.min(100, combinedDebtPct)}%`,
                    backgroundColor:
                      combinedDebtPct <= 35
                        ? '#19C37D'
                        : combinedDebtPct <= 50
                        ? '#F59E0B'
                        : '#EF4444',
                  }}
                />
              </div>
            </div>

            <div className="flex items-start gap-2 text-[11px] text-[#94A3B8] pt-1">
              <Info className="w-3.5 h-3.5 text-[#38BDF8] shrink-0 mt-0.5" />
              <span>
                Illustrative affordability estimate only — ArthaPilot does not approve loans or guarantee bank credit eligibility.
              </span>
            </div>
          </div>

          {/* Principal vs Interest Donut */}
          <div className="p-5 rounded-xl bg-[#172438] border border-slate-800/80 grid sm:grid-cols-2 gap-4 items-center">
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={48}
                    outerRadius={76}
                    paddingAngle={2}
                  >
                    <Cell fill="#19C37D" />
                    <Cell fill="#F59E0B" />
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
            <div className="space-y-3 text-xs">
              <h3 className="text-sm font-semibold text-[#F8FAFC]">Principal vs Interest Split</h3>
              <div className="flex justify-between">
                <span className="flex items-center gap-2 text-slate-300">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#19C37D]" /> Principal
                </span>
                <span className="font-mono text-[#F8FAFC]">{formatINR(amount)}</span>
              </div>
              <div className="flex justify-between">
                <span className="flex items-center gap-2 text-slate-300">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#F59E0B]" /> Total Interest
                </span>
                <span className="font-mono text-[#F59E0B]">{formatINR(calc.totalInterest)}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-slate-800 font-semibold">
                <span className="text-slate-200">Interest-to-Principal Ratio</span>
                <span className="font-mono text-[#38BDF8]">
                  {amount > 0 ? ((calc.totalInterest / amount) * 100).toFixed(1) : '0.0'}%
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Saved Scenarios Side-by-Side Comparison */}
      <div className="p-5 rounded-xl bg-[#172438] border border-slate-800/80">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-sm font-semibold text-[#F8FAFC]">Saved Scenario Comparison</h2>
            <p className="text-xs text-[#94A3B8]">Compare borrowing structures side by side</p>
          </div>
        </div>
        {state.savedLoanScenarios.length === 0 ? (
          <p className="text-xs text-[#94A3B8] py-4">
            Save any loan configuration above to compare options side by side.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-[11px] text-[#94A3B8]">
                  <th className="py-2.5 px-3">Scenario</th>
                  <th className="py-2.5 px-3 text-right">Amount</th>
                  <th className="py-2.5 px-3 text-right">Rate</th>
                  <th className="py-2.5 px-3 text-right">Tenure</th>
                  <th className="py-2.5 px-3 text-right">Monthly Eq. EMI</th>
                  <th className="py-2.5 px-3 text-right">Total Interest</th>
                  <th className="py-2.5 px-3 text-right">Total Repayment</th>
                  <th className="py-2.5 px-3 text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {state.savedLoanScenarios.map((sc) => (
                  <tr key={sc.id} className="hover:bg-[#111C2F]/40">
                    <td className="py-2.5 px-3 font-medium text-[#F8FAFC]">{sc.name}</td>
                    <td className="py-2.5 px-3 text-right font-mono">{formatINR(sc.amount)}</td>
                    <td className="py-2.5 px-3 text-right font-mono text-[#38BDF8]">{sc.annualRate}%</td>
                    <td className="py-2.5 px-3 text-right font-mono">{sc.tenureMonths}m</td>
                    <td className="py-2.5 px-3 text-right font-mono font-semibold text-[#19C37D]">
                      {formatINR(sc.monthlyEmi)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-[#F59E0B]">
                      {formatINR(sc.totalInterest)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-[#F8FAFC]">
                      {formatINR(sc.totalRepayment)}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => deleteLoanScenario(sc.id)}
                        className="p-1 text-slate-400 hover:text-[#EF4444]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Loan Repayment Amortization Schedule */}
      <div className="rounded-xl bg-[#172438] border border-slate-800/80 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-[#F8FAFC]">
              Repayment Schedule ({calc.schedule.length} {frequency === 'quarterly' ? 'Quarters' : 'Months'})
            </h2>
            <p className="text-xs text-[#94A3B8]">Reducing-balance principal and interest amortization</p>
          </div>
          {calc.schedule.length > 12 && (
            <button
              type="button"
              onClick={() => setShowFullSchedule((s) => !s)}
              className="text-xs font-semibold text-[#38BDF8] hover:underline"
            >
              {showFullSchedule ? 'Show First 12 Installments' : `Show All ${calc.schedule.length} Installments`}
            </button>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-[#111C2F]/70 text-[11px] text-[#94A3B8]">
                <th className="py-2.5 px-4">#</th>
                <th className="py-2.5 px-4 text-right">Opening Balance</th>
                <th className="py-2.5 px-4 text-right">Installment</th>
                <th className="py-2.5 px-4 text-right">Principal</th>
                <th className="py-2.5 px-4 text-right">Interest</th>
                <th className="py-2.5 px-4 text-right">Closing Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
              {(showFullSchedule ? calc.schedule : calc.schedule.slice(0, 12)).map((row) => (
                <tr key={row.installment} className="hover:bg-[#111C2F]/40">
                  <td className="py-2.5 px-4 text-[#94A3B8]">{row.installment}</td>
                  <td className="py-2.5 px-4 text-right text-slate-300">{formatINR(row.openingBalance)}</td>
                  <td className="py-2.5 px-4 text-right font-semibold text-[#F8FAFC]">
                    {formatINR(row.payment)}
                  </td>
                  <td className="py-2.5 px-4 text-right text-[#19C37D]">{formatINR(row.principalPaid)}</td>
                  <td className="py-2.5 px-4 text-right text-[#F59E0B]">{formatINR(row.interestPaid)}</td>
                  <td className="py-2.5 px-4 text-right text-[#38BDF8]">{formatINR(row.closingBalance)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

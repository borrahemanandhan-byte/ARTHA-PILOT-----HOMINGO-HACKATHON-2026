import React, { useMemo } from 'react';
import { Download, CheckCircle2, AlertTriangle, ArrowRight, Info } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { computeDashboardSummary, computeFinancialHealthScore } from '../utils/financeEngine';
import { downloadHealthReportPDF } from '../utils/pdfExport';

export const FinancialHealthPage: React.FC = () => {
  const { state, addToast, setActivePage } = useFinance();

  const health = useMemo(() => computeFinancialHealthScore(state), [state]);
  const summary = useMemo(() => computeDashboardSummary(state, 'half_year'), [state]);

  // SVG Radial Score Ring math
  const radius = 64;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (health.overallScore / 100) * circumference;

  const scoreColor =
    health.overallScore >= 75
      ? '#19C37D'
      : health.overallScore >= 55
      ? '#F59E0B'
      : '#EF4444';

  const handleDownloadPdf = () => {
    downloadHealthReportPDF(health, state.profile, summary);
    addToast('Financial Health Report PDF downloaded', 'success');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#F8FAFC]">
            Business Financial Health Report
          </h1>
          <p className="text-sm text-[#94A3B8] mt-1">
            Transparent 6-pillar analytical indicator derived directly from {state.profile.businessName}’s ledger.
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadPdf}
          className="px-4 py-2.5 rounded-lg text-xs font-semibold bg-[#19C37D] hover:bg-[#15ad6e] text-[#0B1220] flex items-center gap-1.5 self-start lg:self-auto whitespace-nowrap"
        >
          <Download className="w-4 h-4" />
          Download Health Report PDF
        </button>
      </div>

      {/* Explicit Illustrative Indicator Disclaimer */}
      <div className="px-4 py-3 rounded-xl bg-[#111C2F] border border-slate-800/80 flex items-start gap-2.5 text-xs text-[#94A3B8]">
        <Info className="w-4 h-4 text-[#38BDF8] shrink-0 mt-0.5" />
        <span>
          <strong className="text-[#F8FAFC]">Illustrative Analytical Indicator:</strong> This score out of 100 summarizes internal operational liquidity, profitability, and receivables health. It is <strong className="text-[#F8FAFC]">not</strong> an official credit rating (CIBIL/CRISIL) or credit approval.
        </span>
      </div>

      {/* Overall Score Hero Card */}
      <div className="p-6 rounded-2xl bg-[#172438] border border-slate-800/80 grid lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-4 flex flex-col items-center justify-center py-2">
          <div className="relative w-40 h-40 flex items-center justify-center">
            <svg className="w-40 h-40 -rotate-90" viewBox="0 0 160 160">
              <circle
                cx="80"
                cy="80"
                r={radius}
                stroke="#0B1220"
                strokeWidth="12"
                fill="none"
              />
              <circle
                cx="80"
                cy="80"
                r={radius}
                stroke={scoreColor}
                strokeWidth="12"
                fill="none"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-mono tabular-nums text-4xl font-bold text-[#F8FAFC]">
                {health.overallScore}
              </span>
              <span className="text-xs text-[#94A3B8]">out of 100</span>
            </div>
          </div>
          <p className="text-sm font-semibold mt-2" style={{ color: scoreColor }}>
            {health.gradeLabel}
          </p>
        </div>

        <div className="lg:col-span-8 space-y-4">
          <div>
            <p className="text-xs font-semibold text-[#38BDF8]">Executive Assessment</p>
            <p className="text-base text-[#F8FAFC] mt-1.5 leading-relaxed">{health.summary}</p>
          </div>
          <div className="pt-3 border-t border-slate-800 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setActivePage('advisor')}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#111C2F] hover:bg-[#0B1220] text-[#38BDF8] border border-slate-700 flex items-center gap-1.5"
            >
              Ask AI How to Improve Score
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setActivePage('invoices')}
              className="px-4 py-2 rounded-lg text-xs font-medium text-slate-300 hover:text-white"
            >
              Review Overdue Invoices →
            </button>
          </div>
        </div>
      </div>

      {/* 6 Transparent Pillar Breakdown Cards */}
      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
        {health.pillars.map((p) => {
          const barColor =
            p.score >= 75 ? '#19C37D' : p.score >= 55 ? '#F59E0B' : '#EF4444';
          return (
            <div
              key={p.key}
              className="p-5 rounded-xl bg-[#172438] border border-slate-800/80 space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-[#F8FAFC]">{p.name}</h3>
                  <p className="text-xs text-[#94A3B8]">
                    Weight: {p.weightPct}% ·{' '}
                    <span style={{ color: barColor }} className="font-medium">
                      {p.status}
                    </span>
                  </p>
                </div>
                <span className="font-mono tabular-nums text-lg font-bold text-[#F8FAFC]">
                  {p.score}
                  <span className="text-xs text-[#94A3B8] font-normal">/100</span>
                </span>
              </div>

              <div className="h-2 rounded-full bg-[#0B1220] overflow-hidden">
                <div
                  className="h-full rounded-full"
                  style={{ width: `${p.score}%`, backgroundColor: barColor }}
                />
              </div>

              <p className="font-mono text-xs font-medium text-[#38BDF8]">{p.metricDisplay}</p>
              <p className="text-xs text-[#94A3B8] leading-relaxed">{p.formulaNote}</p>
            </div>
          );
        })}
      </div>

      {/* Strengths vs Areas Needing Attention */}
      <div className="grid lg:grid-cols-2 gap-5">
        <div className="p-5 rounded-xl bg-[#172438] border border-slate-800/80 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#19C37D]">
            <CheckCircle2 className="w-4 h-4" />
            <h2>Positive Indicators</h2>
          </div>
          <ul className="space-y-2.5 text-xs text-slate-200 leading-relaxed">
            {health.positiveIndicators.map((item) => (
              <li key={item} className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-[#19C37D] mt-1.5 shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="p-5 rounded-xl bg-[#172438] border border-slate-800/80 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#F59E0B]">
            <AlertTriangle className="w-4 h-4" />
            <h2>Areas Needing Attention</h2>
          </div>
          {health.areasNeedingAttention.length === 0 ? (
            <p className="text-xs text-[#19C37D]">No major financial stress flags detected.</p>
          ) : (
            <ul className="space-y-2.5 text-xs text-slate-200 leading-relaxed">
              {health.areasNeedingAttention.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#F59E0B] mt-1.5 shrink-0" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Recommended Actions */}
      <div className="p-5 rounded-xl bg-[#111C2F] border border-slate-800/80">
        <h2 className="text-sm font-semibold text-[#F8FAFC] mb-4">Recommended Priority Actions</h2>
        <div className="grid md:grid-cols-3 gap-4 divide-y md:divide-y-0 md:divide-x divide-slate-800">
          {health.recommendedActions.map((act, idx) => (
            <div key={act.title} className={idx > 0 ? 'pt-4 md:pt-0 md:pl-4' : ''}>
              <p className="text-xs font-mono text-[#19C37D]">0{idx + 1}.</p>
              <h3 className="text-sm font-semibold text-[#F8FAFC] mt-1">{act.title}</h3>
              <p className="text-xs text-[#94A3B8] mt-1.5 leading-relaxed">{act.detail}</p>
              <p className="text-xs font-medium text-[#38BDF8] mt-2">{act.impact}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

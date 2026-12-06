import React, { useMemo, useState } from 'react';
import { Download, Printer, FileSpreadsheet } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { useFinance } from '../context/FinanceContext';
import {
  computeDashboardSummary,
  computeExpenseIntelligence,
  computeFinancialHealthScore,
  computeInvoiceTotals,
  computeMonthlySeries,
  filterTransactionsByRange,
} from '../utils/financeEngine';
import { downloadFinancialReportPDF, downloadHealthReportPDF } from '../utils/pdfExport';
import { downloadCsvFile, formatDateIN, formatINR, formatINRCompact } from '../utils/format';

type ReportKey = 'pnl' | 'revenue' | 'expense' | 'cashflow' | 'invoices' | 'gst' | 'health';

const REPORT_TABS: { key: ReportKey; label: string }[] = [
  { key: 'pnl', label: 'Profit & Loss' },
  { key: 'revenue', label: 'Revenue Report' },
  { key: 'expense', label: 'Expense Report' },
  { key: 'cashflow', label: 'Cash Flow' },
  { key: 'invoices', label: 'Invoice Report' },
  { key: 'gst', label: 'GST Summary' },
  { key: 'health', label: 'Financial Health' },
];

export const ReportsPage: React.FC = () => {
  const { state, dateFilter, addToast } = useFinance();
  const [activeReport, setActiveReport] = useState<ReportKey>('pnl');

  const summary = useMemo(() => computeDashboardSummary(state, dateFilter), [state, dateFilter]);
  const monthly = useMemo(
    () => computeMonthlySeries(state.transactions, state.profile.openingCashBalance),
    [state]
  );
  const expenseIntel = useMemo(
    () => computeExpenseIntelligence(state.transactions, dateFilter),
    [state.transactions, dateFilter]
  );
  const filteredTx = useMemo(
    () => filterTransactionsByRange(state.transactions, dateFilter),
    [state.transactions, dateFilter]
  );
  const health = useMemo(() => computeFinancialHealthScore(state), [state]);

  const periodLabel =
    dateFilter === 'week'
      ? 'This Week'
      : dateFilter === 'month'
      ? 'This Month'
      : dateFilter === 'quarter'
      ? 'Last 3 Months'
      : dateFilter === 'half_year'
      ? 'Last 6 Months'
      : 'This Year';

  // Build tabular dataset per active report
  const reportData = useMemo(() => {
    if (activeReport === 'pnl') {
      return {
        title: 'Profit and Loss Summary',
        headers: ['Month', 'Revenue (₹)', 'Operating Expenses (₹)', 'Net Profit (₹)', 'Margin (%)'],
        rows: monthly.map((m) => [
          m.label,
          formatINR(m.revenue),
          formatINR(m.expenses),
          formatINR(m.netProfit),
          m.revenue > 0 ? `${((m.netProfit / m.revenue) * 100).toFixed(1)}%` : '0.0%',
        ]),
        summaryLines: [
          `Period Total Revenue: ${formatINR(summary.totalRevenue)}`,
          `Period Total Expenses: ${formatINR(summary.totalExpenses)}`,
          `Period Net Profit: ${formatINR(summary.netProfit)} (${summary.profitMarginPct}% margin)`,
        ],
        chartData: monthly.map((m) => ({ name: m.label, Primary: m.revenue, Secondary: m.netProfit })),
        primaryLabel: 'Revenue',
        secondaryLabel: 'Net Profit',
      };
    }

    if (activeReport === 'revenue') {
      const inflows = filteredTx.filter((t) => t.type === 'income');
      return {
        title: 'Revenue Report',
        headers: ['Date', 'Description', 'Payment Method', 'Amount (₹)'],
        rows: inflows.map((t) => [formatDateIN(t.date), t.description, t.paymentMethod, formatINR(t.amount)]),
        summaryLines: [
          `Total Recorded Inflows (${periodLabel}): ${formatINR(summary.totalRevenue)}`,
          `Transaction Count: ${inflows.length}`,
        ],
        chartData: monthly.map((m) => ({ name: m.label, Primary: m.revenue, Secondary: 0 })),
        primaryLabel: 'Monthly Revenue',
        secondaryLabel: '',
      };
    }

    if (activeReport === 'expense') {
      return {
        title: 'Expense Category Report',
        headers: ['Category', 'Entries', 'Prev Month (₹)', 'Latest Month (₹)', 'Period Total (₹)', 'Share (%)'],
        rows: expenseIntel.categories.map((c) => [
          c.category,
          c.txCount,
          formatINR(c.previousMonth),
          formatINR(c.currentMonth),
          formatINR(c.totalRange),
          `${c.sharePct}%`,
        ]),
        summaryLines: [
          `Total Expenses (${periodLabel}): ${formatINR(summary.totalExpenses)}`,
          `Expense-to-Revenue Ratio: ${expenseIntel.expenseToRevenueRatio}%`,
        ],
        chartData: expenseIntel.categories
          .slice(0, 7)
          .map((c) => ({ name: c.category, Primary: c.totalRange, Secondary: c.currentMonth })),
        primaryLabel: 'Period Spend',
        secondaryLabel: 'Latest Month',
      };
    }

    if (activeReport === 'cashflow') {
      return {
        title: 'Cash Flow Movement Report',
        headers: ['Month', 'Cash Inflows (₹)', 'Cash Outflows (₹)', 'Net Cash Flow (₹)', 'Closing Cash (₹)'],
        rows: monthly.map((m) => [
          m.label,
          formatINR(m.revenue),
          formatINR(m.expenses),
          formatINR(m.netProfit),
          formatINR(m.closingCash),
        ]),
        summaryLines: [
          `Opening Cash Balance: ${formatINR(state.profile.openingCashBalance)}`,
          `Current Available Cash: ${formatINR(summary.availableCash)}`,
        ],
        chartData: monthly.map((m) => ({ name: m.label, Primary: m.closingCash, Secondary: m.netProfit })),
        primaryLabel: 'Closing Cash',
        secondaryLabel: 'Net Monthly Flow',
      };
    }

    if (activeReport === 'invoices') {
      return {
        title: 'GST Invoice Ledger Report',
        headers: ['Invoice No', 'Customer', 'State', 'Due Date', 'Status', 'Grand Total (₹)'],
        rows: state.invoices.map((inv) => {
          const t = computeInvoiceTotals(inv, state.profile.state);
          return [
            inv.invoiceNumber,
            inv.customerName,
            inv.customerState,
            formatDateIN(inv.dueDate),
            inv.status,
            formatINR(t.grandTotal),
          ];
        }),
        summaryLines: [
          `Total Invoices: ${state.invoices.length}`,
          `Outstanding Receivables: ${formatINR(summary.outstandingInvoicesTotal)} (${summary.overdueInvoicesCount} overdue)`,
        ],
        chartData: state.invoices.map((inv) => ({
          name: inv.invoiceNumber.split('/').pop() || inv.invoiceNumber,
          Primary: computeInvoiceTotals(inv, state.profile.state).grandTotal,
          Secondary: 0,
        })),
        primaryLabel: 'Invoice Amount',
        secondaryLabel: '',
      };
    }

    if (activeReport === 'gst') {
      let totalTaxable = 0;
      let totalCgst = 0;
      let totalSgst = 0;
      let totalIgst = 0;
      const rows = state.invoices.map((inv) => {
        const t = computeInvoiceTotals(inv, state.profile.state);
        totalTaxable += t.taxableValue;
        totalCgst += t.cgst;
        totalSgst += t.sgst;
        totalIgst += t.igst;
        return [
          inv.invoiceNumber,
          inv.customerName,
          inv.customerGstin || 'B2C / Unregistered',
          t.isInterState ? 'IGST' : 'CGST+SGST',
          formatINR(t.taxableValue, true),
          formatINR(t.cgst, true),
          formatINR(t.sgst, true),
          formatINR(t.igst, true),
          formatINR(t.totalTax, true),
        ];
      });
      return {
        title: 'Output GST Summary (Preparation Schedule)',
        headers: ['Invoice', 'Buyer', 'Buyer GSTIN', 'Type', 'Taxable', 'CGST', 'SGST', 'IGST', 'Total GST'],
        rows,
        summaryLines: [
          `Total Taxable Outward Supplies: ${formatINR(totalTaxable, true)}`,
          `Output CGST: ${formatINR(totalCgst, true)}  |  Output SGST: ${formatINR(totalSgst, true)}  |  Output IGST: ${formatINR(totalIgst, true)}`,
          `Total Output GST Liability (Illustrative): ${formatINR(totalCgst + totalSgst + totalIgst, true)}`,
        ],
        chartData: [
          { name: 'CGST', Primary: Math.round(totalCgst), Secondary: 0 },
          { name: 'SGST', Primary: Math.round(totalSgst), Secondary: 0 },
          { name: 'IGST', Primary: Math.round(totalIgst), Secondary: 0 },
        ],
        primaryLabel: 'GST Component (₹)',
        secondaryLabel: '',
      };
    }

    // Health summary report
    return {
      title: 'Financial Health Pillar Report',
      headers: ['Pillar', 'Weight', 'Score (/100)', 'Status', 'Observed Metric'],
      rows: health.pillars.map((p) => [p.name, `${p.weightPct}%`, p.score, p.status, p.metricDisplay]),
      summaryLines: [
        `Overall Financial Health Indicator: ${health.overallScore} / 100 (${health.gradeLabel})`,
        'Illustrative internal score — not a credit bureau rating.',
      ],
      chartData: health.pillars.map((p) => ({ name: p.name.split(' ')[0], Primary: p.score, Secondary: 0 })),
      primaryLabel: 'Pillar Score',
      secondaryLabel: '',
    };
  }, [activeReport, monthly, summary, filteredTx, expenseIntel, state, health, periodLabel]);

  const handleExportPdf = () => {
    if (activeReport === 'health') {
      downloadHealthReportPDF(health, state.profile, summary);
    } else {
      downloadFinancialReportPDF(
        reportData.title,
        periodLabel,
        reportData.headers,
        reportData.rows,
        reportData.summaryLines,
        state.profile
      );
    }
    addToast(`${reportData.title} PDF downloaded`, 'success');
  };

  const handleExportCsv = () => {
    downloadCsvFile(
      `${reportData.title.replace(/\s+/g, '_')}.csv`,
      reportData.headers,
      reportData.rows
    );
    addToast(`${reportData.title} CSV exported`, 'success');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 no-print">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#F8FAFC]">
            Reports & Analytics
          </h1>
          <p className="text-sm text-[#94A3B8] mt-1">
            Print-ready financial statements, GST tax schedules, and CSV/PDF exports for {state.profile.businessName}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="px-3.5 py-2 rounded-lg text-xs font-medium bg-[#172438] hover:bg-[#1e2f48] text-slate-200 border border-slate-700/80 flex items-center gap-1.5 whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            Print View
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#172438] hover:bg-[#1e2f48] text-[#38BDF8] border border-slate-700/80 flex items-center gap-1.5 whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#19C37D] hover:bg-[#15ad6e] text-[#0B1220] flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Download PDF
          </button>
        </div>
      </div>

      {/* Report Selector Tabs */}
      <div className="flex items-center gap-1 p-1 rounded-xl bg-[#111C2F] border border-slate-800 overflow-x-auto no-print">
        {REPORT_TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setActiveReport(t.key)}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              activeReport === t.key
                ? 'bg-[#172438] text-[#19C37D]'
                : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Report Body */}
      <div className="p-6 rounded-2xl bg-[#172438] border border-slate-800/80 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-slate-800">
          <div>
            <p className="text-xs font-semibold text-[#19C37D]">{state.profile.businessName}</p>
            <h2 className="font-display text-lg font-bold text-[#F8FAFC] mt-0.5">
              {reportData.title}
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              Reporting Period: {periodLabel} · GSTIN: {state.profile.gstin || 'N/A'}
            </p>
          </div>
          <div className="space-y-1 text-xs text-slate-300 sm:text-right font-mono">
            {reportData.summaryLines.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>
        </div>

        {/* Visual Chart */}
        <div className="h-60 w-full no-print">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={reportData.chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#223149" vertical={false} />
              <XAxis dataKey="name" stroke="#94A3B8" fontSize={11} tickLine={false} axisLine={false} />
              <YAxis
                stroke="#94A3B8"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v) =>
                  activeReport === 'health' ? String(v) : formatINRCompact(Number(v))
                }
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0B1220',
                  borderColor: '#334155',
                  borderRadius: '10px',
                  fontSize: '12px',
                }}
                formatter={(val: unknown) =>
                  activeReport === 'health' ? `${val}/100` : formatINR(Number(val))
                }
              />
              <Bar dataKey="Primary" name={reportData.primaryLabel} fill="#19C37D" radius={[4, 4, 0, 0]} maxBarSize={36} />
              {reportData.secondaryLabel && (
                <Bar dataKey="Secondary" name={reportData.secondaryLabel} fill="#38BDF8" radius={[4, 4, 0, 0]} maxBarSize={36} />
              )}
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Structured Accounting Table */}
        <div className="overflow-x-auto rounded-xl border border-slate-800">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-[#111C2F] text-[11px] font-semibold text-[#94A3B8]">
                {reportData.headers.map((h) => (
                  <th key={h} className="py-3 px-4 whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {reportData.rows.map((row, rIdx) => (
                <tr key={rIdx} className="hover:bg-[#111C2F]/40">
                  {row.map((cell, cIdx) => (
                    <td
                      key={cIdx}
                      className={`py-2.5 px-4 whitespace-nowrap ${
                        cIdx === 0 ? 'font-medium text-[#F8FAFC]' : 'font-mono tabular-nums text-slate-300'
                      }`}
                    >
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

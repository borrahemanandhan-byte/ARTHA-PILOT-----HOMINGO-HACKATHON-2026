import React, { useMemo, useRef, useState } from 'react';
import {
  Send,
  Database,
  AlertCircle,
  RotateCcw,
  Loader2,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import {
  buildAdvisorContext,
  computeDashboardSummary,
  computeFinancialHealthScore,
  generateOfflineFallbackAnswer,
} from '../utils/financeEngine';
import { formatINR } from '../utils/format';

interface ChatItem {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  source?: 'gemini' | 'demo_fallback';
}

const SUGGESTED_PROMPTS = [
  'Why did my expenses increase this month?',
  'Which GST invoices are still unpaid?',
  'Can my business afford a ₹5 lakh loan?',
  'How much cash might I have next month?',
  'Explain my financial health in simple language.',
  'Compare my revenue this month with last month.',
  'Where am I spending the most money?',
];

/** Safe structured markdown-lite renderer (bold + bullets, zero raw HTML injection) */
const FormattedReply: React.FC<{ text: string }> = ({ text }) => {
  const lines = text.split('\n');
  return (
    <div className="space-y-1.5 text-[13.5px] sm:text-sm leading-relaxed text-slate-200 break-words">
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={i} className="h-1" />;

        const renderInline = (str: string) => {
          const parts = str.split(/(\*\*[^*]+\*\*)/g);
          return parts.map((p, idx) =>
            p.startsWith('**') && p.endsWith('**') ? (
              <strong key={idx} className="font-semibold text-[#F8FAFC]">
                {p.slice(2, -2)}
              </strong>
            ) : (
              <span key={idx}>{p}</span>
            )
          );
        };

        if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
          return (
            <div key={i} className="flex items-start gap-2 pl-0.5">
              <span className="mt-2 w-1.5 h-1.5 rounded-full bg-[#19C37D] shrink-0" />
              <span className="min-w-0 flex-1">{renderInline(trimmed.slice(2))}</span>
            </div>
          );
        }
        return (
          <p key={i} className="break-words">
            {renderInline(trimmed)}
          </p>
        );
      })}
    </div>
  );
};

export const AiAdvisorPage: React.FC = () => {
  const { state } = useFinance();
  const [messages, setMessages] = useState<ChatItem[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content: `Hello ${state.profile.ownerName}. I have loaded the live financial ledger for **${state.profile.businessName}** (${state.transactions.length} transactions, ${state.invoices.length} GST invoices, recurring bills, and loan obligations).\n\nAsk me about your expenses, unpaid invoices, December cash flow, or loan affordability.`,
      source: 'gemini',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [apiNotice, setApiNotice] = useState<string | null>(null);
  const [mobileContextOpen, setMobileContextOpen] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  const summary6m = useMemo(() => computeDashboardSummary(state, 'half_year'), [state]);
  const summaryMonth = useMemo(() => computeDashboardSummary(state, 'month'), [state]);
  const health = useMemo(() => computeFinancialHealthScore(state), [state]);
  const advisorContext = useMemo(() => buildAdvisorContext(state), [state]);

  const askQuestion = async (rawQuestion: string) => {
    const q = rawQuestion.trim();
    if (!q || loading) return;

    const userMsg: ChatItem = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: q,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);
    setApiNotice(null);
    setMobileContextOpen(false);
    window.setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 30);

    try {
      const res = await fetch('/api/advisor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: q,
          history: nextHistory
            .filter((m) => m.id !== 'welcome')
            .slice(-6)
            .map((m) => ({ role: m.role, content: m.content })),
          financialContext: advisorContext,
        }),
      });

      const data = (await res.json()) as { answer?: string; error?: string };

      if (res.ok && data.answer) {
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            content: data.answer!,
            source: 'gemini',
          },
        ]);
      } else {
        setApiNotice(
          data.error ||
            'Gemini API is currently unavailable — switched to Grounded Offline Demo Assistant.'
        );
        const fallback = generateOfflineFallbackAnswer(q, state);
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            content: fallback,
            source: 'demo_fallback',
          },
        ]);
      }
    } catch {
      setApiNotice(
        'Could not reach server AI endpoint — displaying response from Grounded Offline Demo Assistant.'
      );
      const fallback = generateOfflineFallbackAnswer(q, state);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: fallback,
          source: 'demo_fallback',
        },
      ]);
    } finally {
      setLoading(false);
      window.setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
    }
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-3">
      {/* Compact Header (Optimized for both Mobile & Desktop) */}
      <div className="flex items-center justify-between gap-2 shrink-0">
        <div className="min-w-0">
          <h1 className="font-display text-lg sm:text-2xl font-bold tracking-tight text-[#F8FAFC] truncate">
            AI Financial Advisor
          </h1>
          <p className="hidden sm:block text-xs text-[#94A3B8] mt-0.5 truncate">
            Grounded strictly in {state.profile.businessName}’s live ledger, invoices & cash forecast.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Mobile & Tablet Live Context Drawer Toggle */}
          <button
            type="button"
            onClick={() => setMobileContextOpen((o) => !o)}
            className="xl:hidden min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium bg-[#172438] hover:bg-[#1e2f48] text-[#38BDF8] border border-slate-700/80 flex items-center gap-1.5 whitespace-nowrap"
          >
            <Database className="w-3.5 h-3.5 shrink-0" />
            <span>Data</span>
            {mobileContextOpen ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setMessages((prev) => prev.slice(0, 1));
              setApiNotice(null);
            }}
            className="min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium bg-[#172438] hover:bg-[#1e2f48] text-slate-300 border border-slate-700/80 flex items-center gap-1.5 whitespace-nowrap"
            aria-label="Start new conversation"
          >
            <RotateCcw className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">New Chat</span>
          </button>
        </div>
      </div>

      {/* Mobile Collapsible Live Financial Context Strip */}
      {mobileContextOpen && (
        <div className="xl:hidden p-3.5 rounded-xl bg-[#172438] border border-slate-700/80 shrink-0 space-y-2.5 text-xs">
          <div className="flex items-center justify-between text-[11px] text-[#38BDF8] font-semibold">
            <span>Live Data Analyzed by AI Pilot</span>
            <span className="font-mono text-[#19C37D]">Health {health.overallScore}/100</span>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div className="p-2.5 rounded-lg bg-[#111C2F]">
              <p className="text-[11px] text-[#94A3B8]">Available Cash</p>
              <p className="font-mono font-semibold text-[#38BDF8] mt-0.5">
                {formatINR(summary6m.availableCash)}
              </p>
            </div>
            <div className="p-2.5 rounded-lg bg-[#111C2F]">
              <p className="text-[11px] text-[#94A3B8]">Overdue GST</p>
              <p className="font-mono font-semibold text-[#EF4444] mt-0.5">
                {formatINR(summary6m.overdueInvoicesTotal)} ({summary6m.overdueInvoicesCount})
              </p>
            </div>
            <div className="p-2.5 rounded-lg bg-[#111C2F]">
              <p className="text-[11px] text-[#94A3B8]">This Month Spend</p>
              <p className="font-mono font-semibold text-[#F59E0B] mt-0.5">
                {formatINR(summaryMonth.totalExpenses)}
              </p>
            </div>
            <div className="p-2.5 rounded-lg bg-[#111C2F]">
              <p className="text-[11px] text-[#94A3B8]">6M Net Profit</p>
              <p className="font-mono font-semibold text-[#19C37D] mt-0.5">
                {formatINR(summary6m.netProfit)}
              </p>
            </div>
          </div>
        </div>
      )}

      {apiNotice && (
        <div className="px-3.5 py-2 rounded-xl bg-[#F59E0B]/10 border border-[#F59E0B]/40 text-xs text-amber-200 flex items-center gap-2 shrink-0">
          <AlertCircle className="w-4 h-4 text-[#F59E0B] shrink-0" />
          <span className="leading-snug">{apiNotice}</span>
        </div>
      )}

      {/* Main Full-Height Flex Grid (Zero Double-Scroll on Mobile!) */}
      <div className="flex-1 min-h-0 grid xl:grid-cols-12 gap-4">
        {/* Chat Pane */}
        <div className="xl:col-span-8 min-h-0 rounded-2xl bg-[#172438] border border-slate-800/80 flex flex-col overflow-hidden">
          {/* Scrollable Messages Thread */}
          <div className="flex-1 min-h-0 overflow-y-auto px-3.5 py-4 sm:p-5 space-y-3.5">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`min-w-0 rounded-2xl px-3.5 py-3 sm:px-4 sm:py-3.5 ${
                    msg.role === 'user'
                      ? 'max-w-[85%] sm:max-w-[80%] bg-[#19C37D] text-[#0B1220] font-medium text-[13.5px] sm:text-sm rounded-br-md'
                      : 'max-w-[94%] sm:max-w-[88%] bg-[#111C2F] border border-slate-800/90 rounded-bl-md'
                  }`}
                >
                  {msg.role === 'user' ? (
                    <p className="break-words leading-snug">{msg.content}</p>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 pb-2 mb-2 border-b border-slate-800/80 text-[11px]">
                        <span className="font-semibold text-[#38BDF8]">ArthaPilot</span>
                        <span className="text-[#94A3B8]">
                          {msg.source === 'demo_fallback' ? 'Offline Grounded' : 'Live Gemini'}
                        </span>
                      </div>
                      <FormattedReply text={msg.content} />
                    </>
                  )}
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex justify-start">
                <div className="px-3.5 py-2.5 rounded-xl bg-[#111C2F] border border-slate-800 flex items-center gap-2 text-xs text-[#94A3B8]">
                  <Loader2 className="w-4 h-4 text-[#19C37D] animate-spin shrink-0" />
                  <span>Analyzing {state.profile.businessName} ledger...</span>
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Suggested Prompt Chips (Single-Line Touch-Scroll Carousel) */}
          <div className="px-3 sm:px-4 py-2 border-t border-slate-800/80 bg-[#111C2F]/60 shrink-0">
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
              {SUGGESTED_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  disabled={loading}
                  onClick={() => askQuestion(prompt)}
                  className="min-h-[34px] px-3 py-1.5 rounded-lg bg-[#172438] hover:bg-[#1f304a] active:scale-[0.98] border border-slate-700/80 text-xs text-slate-200 whitespace-nowrap shrink-0 transition-all disabled:opacity-40"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>

          {/* Docked Mobile-Friendly Composer (16px font on mobile prevents iOS zoom) */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              askQuestion(input);
            }}
            className="p-2.5 sm:p-3.5 border-t border-slate-800 bg-[#111C2F]/90 flex items-center gap-2 shrink-0"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about cash flow, expenses, GST, EMI..."
              className="flex-1 min-w-0 h-11 px-3.5 rounded-xl bg-[#0B1220] border border-slate-700 focus:border-[#19C37D] text-base sm:text-sm text-[#F8FAFC] placeholder:text-slate-500 outline-none"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Send question"
              className="h-11 min-w-[44px] px-3.5 sm:px-4 rounded-xl bg-[#19C37D] hover:bg-[#15ad6e] active:scale-[0.98] disabled:opacity-40 text-[#0B1220] text-sm font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-all"
            >
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline">Ask</span>
            </button>
          </form>
        </div>

        {/* Desktop Right Sidebar: Active AI Data Context Inspector */}
        <div className="hidden xl:flex xl:col-span-4 flex-col gap-4 overflow-y-auto min-h-0">
          <div className="p-5 rounded-xl bg-[#172438] border border-slate-800/80 space-y-4">
            <div className="flex items-center gap-2">
              <Database className="w-4 h-4 text-[#38BDF8]" />
              <h2 className="text-sm font-semibold text-[#F8FAFC]">Active AI Data Context</h2>
            </div>
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              Every response is strictly grounded in this live business snapshot — the AI cannot invent balances or transactions outside these records.
            </p>

            <div className="divide-y divide-slate-800/70 text-xs">
              <div className="py-2.5 flex justify-between gap-2">
                <span className="text-[#94A3B8]">Available Cash</span>
                <span className="font-mono font-semibold text-[#38BDF8]">
                  {formatINR(summary6m.availableCash)}
                </span>
              </div>
              <div className="py-2.5 flex justify-between gap-2">
                <span className="text-[#94A3B8]">6M Revenue / Expenses</span>
                <span className="font-mono text-[#F8FAFC] text-right">
                  {formatINR(summary6m.totalRevenue)} / {formatINR(summary6m.totalExpenses)}
                </span>
              </div>
              <div className="py-2.5 flex justify-between gap-2">
                <span className="text-[#94A3B8]">This Month Spend (MTD)</span>
                <span className="font-mono text-[#F59E0B]">{formatINR(summaryMonth.totalExpenses)}</span>
              </div>
              <div className="py-2.5 flex justify-between gap-2">
                <span className="text-[#94A3B8]">Overdue GST Invoices</span>
                <span className="font-mono text-[#EF4444]">
                  {summary6m.overdueInvoicesCount} ({formatINR(summary6m.overdueInvoicesTotal)})
                </span>
              </div>
              <div className="py-2.5 flex justify-between gap-2">
                <span className="text-[#94A3B8]">Active Loan EMI</span>
                <span className="font-mono text-[#F8FAFC]">
                  {formatINR(state.loans.reduce((s, l) => s + l.monthlyEmi, 0))}/mo
                </span>
              </div>
              <div className="py-2.5 flex justify-between gap-2">
                <span className="text-[#94A3B8]">Health Indicator</span>
                <span className="font-mono font-semibold text-[#19C37D]">{health.overallScore} / 100</span>
              </div>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#111C2F] border border-slate-800/80 space-y-2 text-xs text-[#94A3B8]">
            <div className="flex items-center gap-2 text-[#19C37D] font-semibold">
              <ShieldCheck className="w-4 h-4" />
              <span>Responsible AI Guardrails</span>
            </div>
            <p className="leading-relaxed">
              ArthaPilot does not issue credit approvals, guaranteed investment returns, or certified tax filings. Verify statutory GST or borrowing decisions with a Chartered Accountant.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

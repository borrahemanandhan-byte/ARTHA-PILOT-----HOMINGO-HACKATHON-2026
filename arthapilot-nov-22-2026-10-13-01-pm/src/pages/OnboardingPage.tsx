import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Building2, Compass } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { INDIAN_STATES, isValidGSTIN } from '../utils/format';
import type { BusinessProfile } from '../types/finance';
import { BrandLogo } from '../components/BrandLogo';

const BUSINESS_CATEGORIES = [
  'Retail & Wholesale Trading',
  'Small Manufacturing',
  'Local Shop / Kirana & Hardware',
  'Professional & Freelance Services',
  'Food, Hospitality & Catering',
  'Logistics & Distribution',
  'Tech & Digital Startup',
];

const BUSINESS_TYPES = ['Proprietorship', 'Partnership', 'LLP', 'Private Limited', 'Freelancer / Individual'];

const REVENUE_RANGES = [
  'Under ₹2,00,000 / month',
  '₹2,00,000 – ₹5,00,000',
  '₹5,00,000 – ₹10,00,000',
  '₹10,00,000 – ₹25,00,000',
  'Above ₹25,00,000',
];

const GOAL_OPTIONS = [
  'Improve monthly cash-flow predictability',
  'Reduce overdue customer invoices',
  'Control rising operating expenses',
  'Prepare GST invoices faster',
  'Evaluate working-capital loan affordability',
  'Build a 45-day cash reserve',
];

export const OnboardingPage: React.FC = () => {
  const { setActivePage, completeOnboarding, enterDemoMode, user, cloudSyncStatus } = useFinance();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [error, setError] = useState('');
  const [includeSampleLedger, setIncludeSampleLedger] = useState(
    () => !(user && cloudSyncStatus === 'needs_setup')
  );

  const [form, setForm] = useState<BusinessProfile>({
    businessName: '',
    ownerName: user?.displayName || '',
    category: BUSINESS_CATEGORIES[0],
    businessType: BUSINESS_TYPES[0],
    gstRegistered: true,
    gstin: '',
    address: '',
    city: 'Pune',
    state: 'Maharashtra',
    stateCode: '27',
    phone: '',
    email: user?.email || '',
    monthlyRevenueRange: REVENUE_RANGES[2],
    monthlyExpenseEstimate: 350000,
    financialGoals: [GOAL_OPTIONS[0], GOAL_OPTIONS[1]],
    bankName: 'HDFC Bank',
    accountNumber: '',
    ifscCode: '',
    upiId: '',
    openingCashBalance: 200000,
    isDemo: false,
  });

  const toggleGoal = (goal: string) => {
    setForm((prev) => ({
      ...prev,
      financialGoals: prev.financialGoals.includes(goal)
        ? prev.financialGoals.filter((g) => g !== goal)
        : [...prev.financialGoals, goal],
    }));
  };

  const validateStep = (s: 1 | 2 | 3): boolean => {
    setError('');
    if (s === 1) {
      if (!form.businessName.trim()) {
        setError('Please enter your business name.');
        return false;
      }
      if (!form.ownerName.trim()) {
        setError('Please enter the owner or proprietor name.');
        return false;
      }
    }
    if (s === 2) {
      if (form.gstRegistered && form.gstin.trim() && !isValidGSTIN(form.gstin)) {
        setError('Please enter a valid 15-character Indian GSTIN (e.g. 27AABCS1429B1Z5) or leave it blank.');
        return false;
      }
      if (!form.city.trim()) {
        setError('Please enter your business city.');
        return false;
      }
    }
    return true;
  };

  const handleNext = () => {
    if (!validateStep(step)) return;
    if (step < 3) setStep((s) => (s + 1) as 1 | 2 | 3);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateStep(3)) return;
    const stateMeta = INDIAN_STATES.find((st) => st.name === form.state);
    completeOnboarding(
      {
        ...form,
        gstin: form.gstin.trim().toUpperCase(),
        stateCode: stateMeta?.code || '27',
        upiId:
          form.upiId.trim() ||
          `${form.businessName.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 14) || 'business'}@upi`,
      },
      includeSampleLedger
    );
  };

  return (
    <div className="min-h-screen bg-[#0B1220] text-[#F8FAFC] flex flex-col">
      <header className="h-14 px-6 border-b border-slate-800/80 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setActivePage('dashboard')}
          className="text-left"
          title="ArthaPilot"
        >
          <BrandLogo showWordmark showSubtitle size="sm" />
        </button>
        <button
          type="button"
          onClick={enterDemoMode}
          className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#172438] hover:bg-[#1e2f4a] text-[#38BDF8] border border-slate-700/80 flex items-center gap-2 transition-colors whitespace-nowrap"
        >
          <Compass className="w-3.5 h-3.5" />
          Explore Demo Business (Shree Lakshmi Traders)
        </button>
      </header>

      <div className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-2xl">
          {/* Instant Demo Banner for Judges */}
          <div className="mb-6 p-4 rounded-xl bg-[#111C2F] border border-[#19C37D]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-[#F8FAFC]">Evaluating ArthaPilot?</p>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Jump straight into Shree Lakshmi Traders with 6 months of consistent INR data — no registration needed.
              </p>
            </div>
            <button
              type="button"
              onClick={enterDemoMode}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#19C37D] hover:bg-[#15ad6e] text-[#0B1220] whitespace-nowrap shrink-0"
            >
              Launch Demo Mode
            </button>
          </div>

          <form
            onSubmit={handleSubmit}
            className="rounded-2xl bg-[#172438] border border-slate-800/90 p-6 lg:p-8 shadow-2xl"
          >
            {/* Progress Stepper */}
            <div className="flex items-center justify-between mb-6 pb-5 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-[#19C37D]/15 text-[#19C37D] flex items-center justify-center">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <h1 className="font-display text-lg font-bold text-[#F8FAFC]">
                    Set Up Your Business Profile
                  </h1>
                  <p className="text-xs text-[#94A3B8]">
                    Step {step} of 3 ·{' '}
                    {step === 1
                      ? 'Business Identity'
                      : step === 2
                      ? 'GST & Location'
                      : 'Financial Baseline & Goals'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className={`h-1.5 w-8 rounded-full transition-colors ${
                      n <= step ? 'bg-[#19C37D]' : 'bg-slate-700'
                    }`}
                  />
                ))}
              </div>
            </div>

            {error && (
              <div className="mb-5 px-4 py-2.5 rounded-lg bg-[#EF4444]/15 border border-[#EF4444]/40 text-xs text-red-200">
                {error}
              </div>
            )}

            {step === 1 && (
              <div className="space-y-4">
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Business Name *
                    </label>
                    <input
                      type="text"
                      value={form.businessName}
                      onChange={(e) => setForm({ ...form, businessName: e.target.value })}
                      placeholder="e.g. Bharat Electricals & Hardware"
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1220] border border-slate-700 focus:border-[#19C37D] text-sm text-[#F8FAFC] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Owner / Proprietor Name *
                    </label>
                    <input
                      type="text"
                      value={form.ownerName}
                      onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
                      placeholder="e.g. Amit Patel"
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1220] border border-slate-700 focus:border-[#19C37D] text-sm text-[#F8FAFC] outline-none"
                    />
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Business Category
                    </label>
                    <select
                      value={form.category}
                      onChange={(e) => setForm({ ...form, category: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1220] border border-slate-700 text-sm text-[#F8FAFC] outline-none"
                    >
                      {BUSINESS_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Entity Type
                    </label>
                    <select
                      value={form.businessType}
                      onChange={(e) => setForm({ ...form, businessType: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1220] border border-slate-700 text-sm text-[#F8FAFC] outline-none"
                    >
                      {BUSINESS_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Business Email
                    </label>
                    <input
                      type="email"
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      placeholder="owner@business.in"
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1220] border border-slate-700 text-sm text-[#F8FAFC] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Contact Phone
                    </label>
                    <input
                      type="text"
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      placeholder="+91 98XXX XXXXX"
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1220] border border-slate-700 text-sm text-[#F8FAFC] outline-none"
                    />
                  </div>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 rounded-xl bg-[#111C2F] border border-slate-800">
                  <div>
                    <p className="text-sm font-medium text-[#F8FAFC]">GST Registration Status</p>
                    <p className="text-xs text-[#94A3B8]">
                      Used to determine CGST/SGST vs IGST calculation on invoices.
                    </p>
                  </div>
                  <div className="flex items-center gap-1 p-1 bg-[#0B1220] rounded-lg border border-slate-800">
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, gstRegistered: true })}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md ${
                        form.gstRegistered ? 'bg-[#19C37D] text-[#0B1220]' : 'text-slate-400'
                      }`}
                    >
                      Registered
                    </button>
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, gstRegistered: false, gstin: '' })}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md ${
                        !form.gstRegistered ? 'bg-[#19C37D] text-[#0B1220]' : 'text-slate-400'
                      }`}
                    >
                      Unregistered
                    </button>
                  </div>
                </div>

                {form.gstRegistered && (
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      GSTIN (Optional)
                    </label>
                    <input
                      type="text"
                      maxLength={15}
                      value={form.gstin}
                      onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })}
                      placeholder="27AABCS1429B1Z5"
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1220] border border-slate-700 focus:border-[#19C37D] font-mono text-sm text-[#F8FAFC] outline-none uppercase"
                    />
                  </div>
                )}

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">City *</label>
                    <input
                      type="text"
                      value={form.city}
                      onChange={(e) => setForm({ ...form, city: e.target.value })}
                      placeholder="Pune"
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1220] border border-slate-700 text-sm text-[#F8FAFC] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">State *</label>
                    <select
                      value={form.state}
                      onChange={(e) => setForm({ ...form, state: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1220] border border-slate-700 text-sm text-[#F8FAFC] outline-none"
                    >
                      {INDIAN_STATES.map((st) => (
                        <option key={st.code} value={st.name}>
                          {st.name} ({st.code})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Business Street Address
                  </label>
                  <input
                    type="text"
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                    placeholder="Shop / Plot number, Market Road, Area"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1220] border border-slate-700 text-sm text-[#F8FAFC] outline-none"
                  />
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-5">
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Monthly Revenue Range
                    </label>
                    <select
                      value={form.monthlyRevenueRange}
                      onChange={(e) => setForm({ ...form, monthlyRevenueRange: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1220] border border-slate-700 text-sm text-[#F8FAFC] outline-none"
                    >
                      {REVENUE_RANGES.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Estimated Monthly Expenses (₹)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={form.monthlyExpenseEstimate}
                      onChange={(e) =>
                        setForm({ ...form, monthlyExpenseEstimate: Math.max(0, Number(e.target.value)) })
                      }
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1220] border border-slate-700 font-mono text-sm text-[#F8FAFC] outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Opening Cash & Bank Balance (₹)
                  </label>
                  <input
                    type="number"
                    value={form.openingCashBalance}
                    onChange={(e) =>
                      setForm({ ...form, openingCashBalance: Number(e.target.value) || 0 })
                    }
                    placeholder="e.g. 250000"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1220] border border-slate-700 focus:border-[#19C37D] font-mono text-sm text-[#F8FAFC] outline-none"
                  />
                  <p className="text-[11px] text-[#94A3B8] mt-1">
                    Enter your business bank + cash-in-hand balance before your first imported transaction so your live cash balance and forecasts stay exact.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-2">
                    Primary Financial Goals
                  </label>
                  <div className="grid sm:grid-cols-2 gap-2.5">
                    {GOAL_OPTIONS.map((goal) => {
                      const selected = form.financialGoals.includes(goal);
                      return (
                        <button
                          key={goal}
                          type="button"
                          onClick={() => toggleGoal(goal)}
                          className={`text-left px-3.5 py-2.5 rounded-lg border text-xs font-medium flex items-center gap-2 transition-colors ${
                            selected
                              ? 'bg-[#19C37D]/15 border-[#19C37D]/60 text-[#F8FAFC]'
                              : 'bg-[#0B1220] border-slate-800 text-[#94A3B8] hover:border-slate-700'
                          }`}
                        >
                          <Check className={`w-3.5 h-3.5 shrink-0 ${selected ? 'text-[#19C37D]' : 'opacity-20'}`} />
                          <span>{goal}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <label className="flex items-start gap-3 p-3.5 rounded-xl bg-[#111C2F] border border-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeSampleLedger}
                    onChange={(e) => setIncludeSampleLedger(e.target.checked)}
                    className="mt-1 accent-[#19C37D]"
                  />
                  <span className="text-xs text-[#94A3B8] leading-relaxed">
                    <strong className="text-[#F8FAFC] block">Pre-load sample 6-month Indian SME transactions & GST invoices</strong>
                    Recommended for testing forecasts, AI advisor, and health scoring right away. Uncheck to start with an empty ledger.
                  </span>
                </label>
              </div>
            )}

            <div className="mt-8 pt-5 border-t border-slate-800 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => (step === 1 ? setActivePage('dashboard') : setStep((s) => (s - 1) as 1 | 2 | 3))}
                className="px-4 py-2 rounded-lg text-sm font-medium text-slate-300 hover:text-white bg-[#111C2F] border border-slate-700 flex items-center gap-1.5"
              >
                <ArrowLeft className="w-4 h-4" />
                {step === 1 ? 'Back' : 'Previous'}
              </button>

              {step < 3 ? (
                <button
                  type="button"
                  onClick={handleNext}
                  className="px-5 py-2 rounded-lg text-sm font-semibold bg-[#19C37D] hover:bg-[#15ad6e] text-[#0B1220] flex items-center gap-1.5"
                >
                  Continue
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg text-sm font-semibold bg-[#19C37D] hover:bg-[#15ad6e] text-[#0B1220] flex items-center gap-1.5"
                >
                  Create Workspace
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

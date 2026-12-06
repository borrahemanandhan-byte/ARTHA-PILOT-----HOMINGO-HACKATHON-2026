import React, { useEffect, useState } from 'react';
import {
  Save,
  RotateCcw,
  ShieldCheck,
  Building2,
  Cloud,
  LogIn,
  LogOut,
  Plus,
  Trash2,
  CalendarClock,
  Landmark,
  Loader2,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import type { ExpenseCategory } from '../types/finance';
import { EXPENSE_CATEGORIES, INDIAN_STATES, formatDateIN, formatINR, isValidGSTIN } from '../utils/format';
import { ConfirmModal } from '../components/ConfirmModal';

export const SettingsPage: React.FC = () => {
  const {
    state,
    user,
    cloudSyncStatus,
    cloudBusy,
    signInWithGoogle,
    signOutUser,
    updateProfile,
    resetDemoData,
    setActivePage,
    addRecurringItem,
    updateRecurringItem,
    deleteRecurringItem,
    addLoanObligation,
    deleteLoanObligation,
  } = useFinance();

  const [form, setForm] = useState({ ...state.profile });
  const [error, setError] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  // Recurring Bill quick-add form
  const [recForm, setRecForm] = useState({
    title: '',
    category: 'Rent' as ExpenseCategory,
    amount: '',
    dayOfMonth: '5',
  });
  const [recError, setRecError] = useState('');

  // Active Loan quick-add form
  const [loanForm, setLoanForm] = useState({
    lender: '',
    loanType: 'Working Capital Loan',
    principal: '',
    annualRate: '11.5',
    tenureMonths: '36',
    monthlyEmi: '',
    remainingMonths: '24',
    nextDueDate: '2026-12-05',
  });
  const [loanError, setLoanError] = useState('');

  useEffect(() => {
    setForm({ ...state.profile });
  }, [state.profile]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!form.businessName.trim() || !form.ownerName.trim()) {
      setError('Business Name and Owner Name cannot be empty.');
      return;
    }
    if (form.gstRegistered && form.gstin.trim() && !isValidGSTIN(form.gstin)) {
      setError('Please provide a valid 15-character Indian GSTIN or leave blank.');
      return;
    }
    const st = INDIAN_STATES.find((s) => s.name === form.state);
    updateProfile({
      ...form,
      gstin: form.gstin.trim().toUpperCase(),
      stateCode: st?.code || form.stateCode,
      openingCashBalance: Number(form.openingCashBalance) || 0,
    });
  };

  const handleAddRecurring = (e: React.FormEvent) => {
    e.preventDefault();
    setRecError('');
    const amt = Number(recForm.amount);
    const day = Number(recForm.dayOfMonth);
    if (!recForm.title.trim()) {
      setRecError('Enter a bill or obligation title.');
      return;
    }
    if (!Number.isFinite(amt) || amt <= 0) {
      setRecError('Enter a monthly amount greater than ₹0.');
      return;
    }
    if (!Number.isFinite(day) || day < 1 || day > 31) {
      setRecError('Due day must be between 1 and 31.');
      return;
    }
    addRecurringItem({
      title: recForm.title.trim(),
      type: 'expense',
      category: recForm.category,
      amount: Math.round(amt),
      dayOfMonth: Math.round(day),
      active: true,
    });
    setRecForm({ title: '', category: 'Rent', amount: '', dayOfMonth: '5' });
  };

  const handleAddLoan = (e: React.FormEvent) => {
    e.preventDefault();
    setLoanError('');
    const principal = Number(loanForm.principal);
    const emi = Number(loanForm.monthlyEmi);
    const rate = Number(loanForm.annualRate);
    const tenure = Number(loanForm.tenureMonths);
    const remaining = Number(loanForm.remainingMonths);

    if (!loanForm.lender.trim() || !loanForm.loanType.trim()) {
      setLoanError('Enter lender name and loan type.');
      return;
    }
    if (!Number.isFinite(principal) || principal <= 0 || !Number.isFinite(emi) || emi <= 0) {
      setLoanError('Enter valid positive Principal and Monthly EMI values.');
      return;
    }
    addLoanObligation({
      lender: loanForm.lender.trim(),
      loanType: loanForm.loanType.trim(),
      principal: Math.round(principal),
      annualRate: Math.max(0, Math.min(50, rate || 0)),
      tenureMonths: Math.max(1, Math.min(360, Math.round(tenure || 12))),
      monthlyEmi: Math.round(emi),
      remainingMonths: Math.max(0, Math.round(remaining || 0)),
      nextDueDate: loanForm.nextDueDate || '2026-12-05',
    });
    setLoanForm({
      lender: '',
      loanType: 'Working Capital Loan',
      principal: '',
      annualRate: '11.5',
      tenureMonths: '36',
      monthlyEmi: '',
      remainingMonths: '24',
      nextDueDate: '2026-12-05',
    });
  };

  const totalMonthlyRecurring = state.recurringItems
    .filter((r) => r.active && r.type === 'expense')
    .reduce((s, r) => s + r.amount, 0);

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#F8FAFC]">
            Settings & Business Profile
          </h1>
          <p className="text-sm text-[#94A3B8] mt-1">
            Configure cloud sync, opening cash balance, GSTIN, recurring monthly obligations, and active loans.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setConfirmReset(true)}
          className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#172438] hover:bg-[#1e2f48] text-[#F59E0B] border border-slate-700/80 flex items-center gap-1.5 self-start sm:self-auto whitespace-nowrap"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset Demo Dataset
        </button>
      </div>

      {/* Cloud Account & Database Sync Card */}
      <div className="p-6 rounded-2xl bg-[#172438] border border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#19C37D]/15 text-[#19C37D] flex items-center justify-center shrink-0">
            <Cloud className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-[#F8FAFC]">
              {user ? 'Google Cloud Sync Active' : 'Connect Google Account for Cloud Database'}
            </h2>
            <p className="text-xs text-[#94A3B8] mt-1 leading-relaxed max-w-xl">
              {user
                ? `Signed in as ${user.email} (${cloudSyncStatus === 'synced' ? 'Live Firestore sync enabled' : 'Initializing workspace'}). All business profiles, transactions, GST invoices, recurring bills, and loans persist privately across your phone and laptop.`
                : 'Currently running in local browser mode. Sign in with Google to save your real business ledger privately to Firebase Firestore and access it from any device.'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {user ? (
            <button
              type="button"
              disabled={cloudBusy}
              onClick={() => void signOutUser()}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#111C2F] hover:bg-[#0B1220] text-slate-200 border border-slate-700 flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          ) : (
            <button
              type="button"
              disabled={cloudBusy}
              onClick={() => void signInWithGoogle()}
              className="px-4 py-2.5 rounded-lg text-xs font-semibold bg-[#19C37D] hover:bg-[#15ad6e] text-[#0B1220] flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50"
            >
              {cloudBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <LogIn className="w-3.5 h-3.5" />}
              Sign in with Google
            </button>
          )}
        </div>
      </div>

      {/* Business & Tax Profile Form */}
      <form
        onSubmit={handleSave}
        className="p-6 rounded-2xl bg-[#172438] border border-slate-800/80 space-y-6"
      >
        <div className="flex items-center gap-2.5 pb-4 border-b border-slate-800">
          <Building2 className="w-5 h-5 text-[#19C37D]" />
          <h2 className="text-base font-semibold text-[#F8FAFC]">Business, GST & Opening Cash Profile</h2>
        </div>

        {error && (
          <div className="px-4 py-2.5 rounded-lg bg-[#EF4444]/15 border border-[#EF4444]/40 text-xs text-red-200">
            {error}
          </div>
        )}

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-slate-300 mb-1.5">Business Name *</label>
            <input
              type="text"
              value={form.businessName}
              onChange={(e) => setForm({ ...form, businessName: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1220] border border-slate-700 text-sm text-[#F8FAFC] outline-none focus:border-[#19C37D]"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-300 mb-1.5">Owner / Proprietor Name *</label>
            <input
              type="text"
              value={form.ownerName}
              onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1220] border border-slate-700 text-sm text-[#F8FAFC] outline-none focus:border-[#19C37D]"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-300 mb-1.5">Business Category</label>
            <input
              type="text"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1220] border border-slate-700 text-sm text-[#F8FAFC] outline-none"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-300 mb-1.5">GSTIN (15-Character)</label>
            <input
              type="text"
              maxLength={15}
              value={form.gstin}
              onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1220] border border-slate-700 font-mono text-sm text-[#F8FAFC] uppercase outline-none"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-300 mb-1.5">City</label>
            <input
              type="text"
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1220] border border-slate-700 text-sm text-[#F8FAFC] outline-none"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-300 mb-1.5">State (Determines CGST/SGST vs IGST)</label>
            <select
              value={form.state}
              onChange={(e) => setForm({ ...form, state: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1220] border border-slate-700 text-sm text-[#F8FAFC] outline-none"
            >
              {INDIAN_STATES.map((s) => (
                <option key={s.code} value={s.name}>
                  {s.name} ({s.code})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-300 mb-1.5">Opening Cash & Bank Balance (₹)</label>
            <input
              type="number"
              value={form.openingCashBalance}
              onChange={(e) => setForm({ ...form, openingCashBalance: Number(e.target.value) || 0 })}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1220] border border-slate-700 focus:border-[#19C37D] font-mono text-sm text-[#F8FAFC] outline-none"
            />
            <p className="text-[11px] text-[#94A3B8] mt-1">
              Starting cash + bank balance prior to imported transactions.
            </p>
          </div>
          <div>
            <label className="block text-xs text-slate-300 mb-1.5">Registered Street Address</label>
            <input
              type="text"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1220] border border-slate-700 text-sm text-[#F8FAFC] outline-none"
            />
          </div>
        </div>

        <div className="pt-5 border-t border-slate-800 space-y-4">
          <h3 className="text-sm font-semibold text-[#F8FAFC]">Invoice Payment Details (Printed on GST PDFs)</h3>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-slate-300 mb-1.5">Bank & Branch Name</label>
              <input
                type="text"
                value={form.bankName}
                onChange={(e) => setForm({ ...form, bankName: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1220] border border-slate-700 text-sm text-[#F8FAFC] outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1.5">Account Number</label>
              <input
                type="text"
                value={form.accountNumber}
                onChange={(e) => setForm({ ...form, accountNumber: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1220] border border-slate-700 font-mono text-sm text-[#F8FAFC] outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1.5">IFSC Code</label>
              <input
                type="text"
                value={form.ifscCode}
                onChange={(e) => setForm({ ...form, ifscCode: e.target.value.toUpperCase() })}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1220] border border-slate-700 font-mono text-sm text-[#F8FAFC] uppercase outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1.5">Business UPI ID</label>
              <input
                type="text"
                value={form.upiId}
                onChange={(e) => setForm({ ...form, upiId: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1220] border border-slate-700 font-mono text-sm text-[#F8FAFC] outline-none"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-800">
          <button
            type="button"
            onClick={() => setActivePage('onboarding')}
            className="text-xs font-medium text-[#38BDF8] hover:underline"
          >
            Re-run Guided Onboarding Wizard →
          </button>
          <button
            type="submit"
            className="px-5 py-2.5 rounded-lg text-xs font-semibold bg-[#19C37D] hover:bg-[#15ad6e] text-[#0B1220] flex items-center gap-1.5"
          >
            <Save className="w-4 h-4" />
            Save Profile Changes
          </button>
        </div>
      </form>

      {/* Recurring Monthly Bills & Obligations Manager */}
      <div className="p-6 rounded-2xl bg-[#172438] border border-slate-800/80 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <CalendarClock className="w-5 h-5 text-[#38BDF8]" />
            <div>
              <h2 className="text-base font-semibold text-[#F8FAFC]">Recurring Monthly Bills & Obligations</h2>
              <p className="text-xs text-[#94A3B8]">
                Used by Cash Flow Intelligence to forecast upcoming rent, payroll, GST challans, and fixed costs.
              </p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-[11px] text-[#94A3B8]">Active Monthly Fixed Outflow</p>
            <p className="font-mono tabular-nums text-base font-bold text-[#F8FAFC]">
              {formatINR(totalMonthlyRecurring)}
            </p>
          </div>
        </div>

        <form onSubmit={handleAddRecurring} className="grid sm:grid-cols-12 gap-2.5 items-end">
          <div className="sm:col-span-4">
            <label className="block text-[11px] text-slate-300 mb-1">Bill / Obligation Title</label>
            <input
              type="text"
              value={recForm.title}
              onChange={(e) => setRecForm({ ...recForm, title: e.target.value })}
              placeholder="e.g. Shop Rent or Staff Salaries"
              className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-slate-700 text-xs text-[#F8FAFC] outline-none"
            />
          </div>
          <div className="sm:col-span-3">
            <label className="block text-[11px] text-slate-300 mb-1">Category</label>
            <select
              value={recForm.category}
              onChange={(e) => setRecForm({ ...recForm, category: e.target.value as ExpenseCategory })}
              className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-slate-700 text-xs text-[#F8FAFC] outline-none"
            >
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[11px] text-slate-300 mb-1">Monthly ₹</label>
            <input
              type="number"
              min={1}
              value={recForm.amount}
              onChange={(e) => setRecForm({ ...recForm, amount: e.target.value })}
              placeholder="42000"
              className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-slate-700 font-mono text-xs text-[#F8FAFC] outline-none"
            />
          </div>
          <div className="sm:col-span-1">
            <label className="block text-[11px] text-slate-300 mb-1">Day</label>
            <input
              type="number"
              min={1}
              max={31}
              value={recForm.dayOfMonth}
              onChange={(e) => setRecForm({ ...recForm, dayOfMonth: e.target.value })}
              className="w-full px-2.5 py-2 rounded-lg bg-[#0B1220] border border-slate-700 font-mono text-xs text-[#F8FAFC] outline-none"
            />
          </div>
          <div className="sm:col-span-2">
            <button
              type="submit"
              className="w-full py-2 px-3 rounded-lg text-xs font-semibold bg-[#38BDF8] hover:bg-sky-400 text-[#0B1220] flex items-center justify-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Bill
            </button>
          </div>
          {recError && <p className="sm:col-span-12 text-xs text-[#EF4444]">{recError}</p>}
        </form>

        <div className="divide-y divide-slate-800/70 rounded-xl border border-slate-800 bg-[#111C2F]/60">
          {state.recurringItems.length === 0 ? (
            <p className="p-4 text-xs text-[#94A3B8] text-center">
              No recurring monthly bills configured yet. Add rent, salaries, or regular supplier payments above.
            </p>
          ) : (
            state.recurringItems.map((item) => (
              <div key={item.id} className="p-3.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className={`text-xs font-semibold ${item.active ? 'text-[#F8FAFC]' : 'text-slate-500 line-through'}`}>
                    {item.title}
                  </p>
                  <p className="text-[11px] text-[#94A3B8]">
                    {item.category} · Due day {item.dayOfMonth} of each month
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-mono tabular-nums text-xs font-semibold text-[#F8FAFC]">
                    {formatINR(item.amount)}
                  </span>
                  <button
                    type="button"
                    onClick={() => updateRecurringItem({ ...item, active: !item.active })}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium border ${
                      item.active
                        ? 'bg-[#19C37D]/15 text-[#19C37D] border-[#19C37D]/30'
                        : 'bg-[#0B1220] text-slate-400 border-slate-700'
                    }`}
                  >
                    {item.active ? 'Active' : 'Paused'}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteRecurringItem(item.id)}
                    className="p-1.5 text-slate-400 hover:text-[#EF4444]"
                    aria-label={`Remove ${item.title}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Existing Business Loans Manager */}
      <div className="p-6 rounded-2xl bg-[#172438] border border-slate-800/80 space-y-5">
        <div className="flex items-center gap-2.5 pb-4 border-b border-slate-800">
          <Landmark className="w-5 h-5 text-[#F59E0B]" />
          <div>
            <h2 className="text-base font-semibold text-[#F8FAFC]">Existing Active Business Loans</h2>
            <p className="text-xs text-[#94A3B8]">
              Feeds Loan & EMI Planner and Debt-Burden Health Score with your current EMIs.
            </p>
          </div>
        </div>

        <form onSubmit={handleAddLoan} className="grid sm:grid-cols-4 gap-3 items-end">
          <div>
            <label className="block text-[11px] text-slate-300 mb-1">Bank / NBFC Lender</label>
            <input
              type="text"
              value={loanForm.lender}
              onChange={(e) => setLoanForm({ ...loanForm, lender: e.target.value })}
              placeholder="e.g. SBI SME Finance"
              className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-slate-700 text-xs text-[#F8FAFC] outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-300 mb-1">Loan Type</label>
            <input
              type="text"
              value={loanForm.loanType}
              onChange={(e) => setLoanForm({ ...loanForm, loanType: e.target.value })}
              placeholder="Term Loan / OD"
              className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-slate-700 text-xs text-[#F8FAFC] outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-300 mb-1">Principal (₹)</label>
            <input
              type="number"
              min={1}
              value={loanForm.principal}
              onChange={(e) => setLoanForm({ ...loanForm, principal: e.target.value })}
              placeholder="500000"
              className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-slate-700 font-mono text-xs text-[#F8FAFC] outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-300 mb-1">Monthly EMI (₹)</label>
            <input
              type="number"
              min={1}
              value={loanForm.monthlyEmi}
              onChange={(e) => setLoanForm({ ...loanForm, monthlyEmi: e.target.value })}
              placeholder="16607"
              className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-slate-700 font-mono text-xs text-[#F8FAFC] outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-300 mb-1">Annual Rate (%)</label>
            <input
              type="number"
              step="0.1"
              value={loanForm.annualRate}
              onChange={(e) => setLoanForm({ ...loanForm, annualRate: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-slate-700 font-mono text-xs text-[#F8FAFC] outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-300 mb-1">Remaining Months</label>
            <input
              type="number"
              min={0}
              value={loanForm.remainingMonths}
              onChange={(e) => setLoanForm({ ...loanForm, remainingMonths: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-slate-700 font-mono text-xs text-[#F8FAFC] outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-300 mb-1">Next EMI Date</label>
            <input
              type="date"
              value={loanForm.nextDueDate}
              onChange={(e) => setLoanForm({ ...loanForm, nextDueDate: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-slate-700 text-xs text-[#F8FAFC] outline-none"
            />
          </div>
          <div>
            <button
              type="submit"
              className="w-full py-2 px-3 rounded-lg text-xs font-semibold bg-[#19C37D] hover:bg-[#15ad6e] text-[#0B1220] flex items-center justify-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Loan
            </button>
          </div>
          {loanError && <p className="sm:col-span-4 text-xs text-[#EF4444]">{loanError}</p>}
        </form>

        <div className="divide-y divide-slate-800/70 rounded-xl border border-slate-800 bg-[#111C2F]/60">
          {state.loans.length === 0 ? (
            <p className="p-4 text-xs text-[#94A3B8] text-center">
              No active business loans recorded. Your Debt-Burden score reflects zero existing EMIs.
            </p>
          ) : (
            state.loans.map((loan) => (
              <div key={loan.id} className="p-3.5 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-[#F8FAFC]">
                    {loan.lender} · {loan.loanType}
                  </p>
                  <p className="text-[11px] text-[#94A3B8]">
                    Principal {formatINR(loan.principal)} @ {loan.annualRate}% · {loan.remainingMonths}m left · Next due{' '}
                    {formatDateIN(loan.nextDueDate)}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-mono tabular-nums text-xs font-semibold text-[#F59E0B]">
                    {formatINR(loan.monthlyEmi)}/mo
                  </span>
                  <button
                    type="button"
                    onClick={() => deleteLoanObligation(loan.id)}
                    className="p-1.5 text-slate-400 hover:text-[#EF4444]"
                    aria-label={`Remove ${loan.lender} loan`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Security & Financial Responsibility Statement */}
      <div className="p-5 rounded-xl bg-[#111C2F] border border-slate-800/80 space-y-2.5">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#19C37D]">
          <ShieldCheck className="w-4 h-4" />
          <h2>Privacy, Security & Financial Responsibility</h2>
        </div>
        <p className="text-xs text-[#94A3B8] leading-relaxed">
          When signed in with Google, your ledger is stored privately under your authenticated account in Firebase Firestore with strict owner-only access rules. ArthaPilot never collects banking passwords, net-banking PINs, or OTPs. Financial forecasts, EMI affordability ratios, and health scores are analytical estimates and do not constitute certified accounting, tax filing, credit rating, or regulated financial advice.
        </p>
      </div>

      <ConfirmModal
        open={confirmReset}
        title="Restore Shree Lakshmi Traders Demo Data?"
        description={
          user
            ? 'This replaces your current cloud workspace with the original 6-month Shree Lakshmi Traders demo dataset.'
            : 'This resets all local transactions, GST invoices, customers, products, and profile fields back to the original 6-month Shree Lakshmi Traders dataset.'
        }
        confirmLabel="Restore Demo Data"
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => {
          resetDemoData();
          setConfirmReset(false);
        }}
      />
    </div>
  );
};

import React, { useMemo, useState } from 'react';
import {
  Plus,
  Upload,
  Download,
  Search,
  Pencil,
  Trash2,
  ArrowUpDown,
  X,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import type { ExpenseCategory, PaymentMethod, Transaction, TransactionType } from '../types/finance';
import {
  ALL_CATEGORIES,
  EXPENSE_CATEGORIES,
  autoCategorizeDescription,
  downloadCsvFile,
  formatDateIN,
  formatINR,
  parseCsvText,
  parseIndianAmount,
  parseIndianDate,
} from '../utils/format';
import { SAMPLE_BANK_CSV, SAMPLE_TALLY_CSV } from '../data/demoData';
import { ConfirmModal } from '../components/ConfirmModal';

type CsvPresetKey = 'auto' | 'tally' | 'hdfc' | 'icici' | 'sbi' | 'axis';

const CSV_PRESETS: { key: CsvPresetKey; label: string; hint: string }[] = [
  { key: 'auto', label: 'Auto-Detect', hint: 'Matches Date, Narration/Particulars, Debit/Withdrawal, Credit/Deposit' },
  { key: 'tally', label: 'TallyPrime', hint: 'TallyPrime Day Book / Bank Book (DD-MMM-YYYY, Particulars, Debit, Credit)' },
  { key: 'hdfc', label: 'HDFC Bank', hint: 'Date (DD/MM/YY or DD/MM/YYYY), Narration, Withdrawal Amt., Deposit Amt.' },
  { key: 'icici', label: 'ICICI Bank', hint: 'Transaction Date, Transaction Remarks, Withdrawal Amount, Deposit Amount' },
  { key: 'sbi', label: 'SBI', hint: 'Txn Date (DD MMM YYYY), Description, Debit, Credit' },
  { key: 'axis', label: 'Axis Bank', hint: 'Tran Date, PARTICULARS, DR, CR (or Amount + DR/CR)' },
];

const PAYMENT_METHODS: PaymentMethod[] = ['UPI', 'NEFT/RTGS', 'Bank Transfer', 'Cash', 'Cheque', 'Card'];

export const TransactionsPage: React.FC = () => {
  const {
    state,
    addTransaction,
    addTransactionsBulk,
    updateTransaction,
    deleteTransaction,
    addToast,
  } = useFinance();

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | TransactionType>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ExpenseCategory>('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [sortBy, setSortBy] = useState<'date_desc' | 'date_asc' | 'amount_desc' | 'amount_asc'>('date_desc');

  // Add/Edit Modal state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [formError, setFormError] = useState('');
  const [formState, setFormState] = useState({
    date: '2026-11-20',
    description: '',
    amount: '',
    type: 'expense' as TransactionType,
    category: 'Inventory' as ExpenseCategory,
    paymentMethod: 'UPI' as PaymentMethod,
    notes: '',
    isRecurring: false,
  });

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState<Transaction | null>(null);

  // CSV Import Wizard state
  const [csvOpen, setCsvOpen] = useState(false);
  const [csvPreset, setCsvPreset] = useState<CsvPresetKey>('auto');
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [csvRows, setCsvRows] = useState<string[][]>([]);
  const [csvError, setCsvError] = useState('');
  const [colMap, setColMap] = useState({
    date: 0,
    description: 1,
    debit: 2,
    credit: 3,
    drCrCol: -1,
    balance: 4,
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = state.transactions.filter((t) => {
      if (typeFilter !== 'all' && t.type !== typeFilter) return false;
      if (categoryFilter !== 'all' && t.category !== categoryFilter) return false;
      if (fromDate && t.date < fromDate) return false;
      if (toDate && t.date > toDate) return false;
      if (q) {
        const hay = `${t.id} ${t.description} ${t.category} ${t.paymentMethod} ${t.notes || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return list.sort((a, b) => {
      if (sortBy === 'date_desc') return b.date.localeCompare(a.date);
      if (sortBy === 'date_asc') return a.date.localeCompare(b.date);
      if (sortBy === 'amount_desc') return b.amount - a.amount;
      return a.amount - b.amount;
    });
  }, [state.transactions, search, typeFilter, categoryFilter, fromDate, toDate, sortBy]);

  const totals = useMemo(() => {
    const income = filtered.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const expense = filtered.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    return { income, expense, net: income - expense };
  }, [filtered]);

  const openAddModal = (defaultType: TransactionType) => {
    setEditingTx(null);
    setFormError('');
    setFormState({
      date: '2026-11-20',
      description: '',
      amount: '',
      type: defaultType,
      category: defaultType === 'income' ? 'Sales' : 'Inventory',
      paymentMethod: 'UPI',
      notes: '',
      isRecurring: false,
    });
    setEditorOpen(true);
  };

  const openEditModal = (tx: Transaction) => {
    setEditingTx(tx);
    setFormError('');
    setFormState({
      date: tx.date,
      description: tx.description,
      amount: String(tx.amount),
      type: tx.type,
      category: tx.category,
      paymentMethod: tx.paymentMethod,
      notes: tx.notes || '',
      isRecurring: Boolean(tx.isRecurring),
    });
    setEditorOpen(true);
  };

  const handleSaveTx = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const amt = Number(formState.amount);
    if (!formState.date) {
      setFormError('Please select a valid date.');
      return;
    }
    if (!formState.description.trim()) {
      setFormError('Please enter a transaction description.');
      return;
    }
    if (!Number.isFinite(amt) || amt <= 0) {
      setFormError('Please enter an amount greater than ₹0.');
      return;
    }

    if (editingTx) {
      updateTransaction({
        ...editingTx,
        date: formState.date,
        description: formState.description.trim(),
        amount: Math.round(amt),
        type: formState.type,
        category: formState.category,
        paymentMethod: formState.paymentMethod,
        notes: formState.notes.trim() || undefined,
        isRecurring: formState.isRecurring,
      });
    } else {
      addTransaction({
        date: formState.date,
        description: formState.description.trim(),
        amount: Math.round(amt),
        type: formState.type,
        category: formState.category,
        paymentMethod: formState.paymentMethod,
        notes: formState.notes.trim() || undefined,
        isRecurring: formState.isRecurring,
      });
    }
    setEditorOpen(false);
  };

  const handleExportCsv = () => {
    downloadCsvFile(
      `${state.profile.businessName.replace(/\s+/g, '_')}_Transactions.csv`,
      ['Transaction ID', 'Date', 'Description', 'Type', 'Category', 'Payment Method', 'Amount (INR)', 'Notes'],
      filtered.map((t) => [
        t.id,
        t.date,
        t.description,
        t.type,
        t.category,
        t.paymentMethod,
        t.amount,
        t.notes || '',
      ])
    );
    addToast('Transactions exported as CSV', 'success');
  };

  // CSV Upload & Auto-Mapping (TallyPrime + HDFC / ICICI / SBI / Axis)
  const detectColumnsForPreset = (headers: string[], preset: CsvPresetKey) => {
    const lower = headers.map((h) => h.toLowerCase().trim());
    const findIdx = (patterns: RegExp, fallback: number) => {
      const idx = lower.findIndex((h) => patterns.test(h));
      return idx >= 0 ? idx : Math.min(fallback, Math.max(0, headers.length - 1));
    };
    const findOptionalIdx = (patterns: RegExp) => lower.findIndex((h) => patterns.test(h));

    if (preset === 'tally') {
      return {
        date: findIdx(/^date|vch.*date|txn/, 0),
        description: findIdx(/particular|narration|ledger|desc/, 1),
        debit: findIdx(/debit|dr\b|payment|withdraw/, Math.min(4, headers.length - 1)),
        credit: findIdx(/credit|cr\b|receipt|deposit/, Math.min(5, headers.length - 1)),
        drCrCol: findOptionalIdx(/dr\/cr|type|vch type/),
        balance: findIdx(/balance|closing/, headers.length - 1),
      };
    }
    if (preset === 'hdfc') {
      return {
        date: findIdx(/date|value dt/, 0),
        description: findIdx(/narration|desc|particular/, 1),
        debit: findIdx(/withdrawal|debit|dr\b/, 2),
        credit: findIdx(/deposit|credit|cr\b/, 3),
        drCrCol: findOptionalIdx(/dr\/cr|cr\/dr/),
        balance: findIdx(/closing|balance/, 4),
      };
    }
    if (preset === 'icici') {
      return {
        date: findIdx(/transaction date|value date|date/, 0),
        description: findIdx(/remarks|particular|narration|desc/, 1),
        debit: findIdx(/withdrawal|debit|dr\b/, 2),
        credit: findIdx(/deposit|credit|cr\b/, 3),
        drCrCol: findOptionalIdx(/dr\/cr|type/),
        balance: findIdx(/balance/, 4),
      };
    }
    if (preset === 'sbi') {
      return {
        date: findIdx(/txn date|value date|date/, 0),
        description: findIdx(/description|narration|particular/, 1),
        debit: findIdx(/debit|withdraw|dr\b/, 2),
        credit: findIdx(/credit|deposit|cr\b/, 3),
        drCrCol: findOptionalIdx(/dr\/cr/),
        balance: findIdx(/balance/, 4),
      };
    }
    if (preset === 'axis') {
      return {
        date: findIdx(/tran date|date/, 0),
        description: findIdx(/particular|narration|desc/, 1),
        debit: findIdx(/^dr$|debit|withdraw|amount/, 2),
        credit: findIdx(/^cr$|credit|deposit|amount/, 3),
        drCrCol: findOptionalIdx(/dr\/cr|cr\/dr|ind/),
        balance: findIdx(/bal|balance/, 4),
      };
    }

    // Auto-detect
    const singleAmtIdx = findOptionalIdx(/^amount$|txn amount|transaction amount/);
    const drCrIdx = findOptionalIdx(/dr\/cr|cr\/dr|d\/c|type/);
    const debitIdx = findOptionalIdx(/debit|withdraw|^dr$|outflow/);
    const creditIdx = findOptionalIdx(/credit|deposit|^cr$|inflow/);

    return {
      date: findIdx(/date|txn|dt/, 0),
      description: findIdx(/desc|narration|particular|remark|detail/, 1),
      debit: debitIdx >= 0 ? debitIdx : singleAmtIdx >= 0 ? singleAmtIdx : Math.min(2, headers.length - 1),
      credit: creditIdx >= 0 ? creditIdx : singleAmtIdx >= 0 ? singleAmtIdx : Math.min(3, headers.length - 1),
      drCrCol: debitIdx < 0 && creditIdx < 0 ? drCrIdx : -1,
      balance: findIdx(/balance|closing/, Math.min(4, headers.length - 1)),
    };
  };

  const loadCsvContent = (text: string, presetOverride?: CsvPresetKey) => {
    setCsvError('');
    const parsed = parseCsvText(text);
    if (parsed.headers.length < 3 || parsed.rows.length === 0) {
      setCsvError('CSV must contain a header row and at least one transaction row.');
      return;
    }
    const activePreset = presetOverride ?? csvPreset;
    if (presetOverride) setCsvPreset(presetOverride);
    setCsvHeaders(parsed.headers);
    setCsvRows(parsed.rows);
    setColMap(detectColumnsForPreset(parsed.headers, activePreset));
  };

  const handlePresetChange = (nextPreset: CsvPresetKey) => {
    setCsvPreset(nextPreset);
    if (csvHeaders.length > 0) {
      setColMap(detectColumnsForPreset(csvHeaders, nextPreset));
    }
  };

  const handleCsvFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setCsvError('File exceeds 5 MB limit.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      loadCsvContent(String(reader.result || ''));
    };
    reader.readAsText(file);
  };

  const parsedCsvAll = useMemo(() => {
    if (csvRows.length === 0) return [];
    const existingKeys = new Set(
      state.transactions.map((t) => `${t.date}|${t.amount}|${t.description.toLowerCase().trim()}`)
    );

    return csvRows.map((row, idx) => {
      const rawDate = (row[colMap.date] || '').trim();
      const desc = (row[colMap.description] || '').trim();
      const parsedDate = parseIndianDate(rawDate);

      let type: TransactionType = 'expense';
      let amount = 0;

      if (colMap.debit === colMap.credit || colMap.drCrCol >= 0) {
        const rawAmt = row[colMap.debit] || row[colMap.credit] || '';
        const flag = (colMap.drCrCol >= 0 ? row[colMap.drCrCol] : rawAmt) || '';
        const numeric = parseIndianAmount(rawAmt);
        const isCredit = /\b(cr|credit|receipt|sales|deposit|in)\b/i.test(flag) ||
          (!/\b(dr|debit|payment|withdraw|out)\b/i.test(flag) && rawAmt.trim().startsWith('+'));
        type = isCredit ? 'income' : 'expense';
        amount = Math.round(numeric);
      } else {
        const debitVal = parseIndianAmount(row[colMap.debit] || '');
        const creditVal = parseIndianAmount(row[colMap.credit] || '');
        type = creditVal > 0 && debitVal === 0 ? 'income' : 'expense';
        amount = Math.round(type === 'income' ? creditVal : debitVal);
      }

      const validDate = parsedDate || '';
      const category = autoCategorizeDescription(desc, type);
      const dupKey = `${validDate}|${amount}|${desc.toLowerCase().trim()}`;
      const isDuplicate = Boolean(validDate) && amount > 0 && existingKeys.has(dupKey);
      const isValid = Boolean(desc) && Boolean(validDate) && amount > 0;

      return {
        rowIdx: idx,
        rawDate,
        date: validDate,
        description: desc || '(Missing description)',
        type,
        amount,
        category,
        isDuplicate,
        isValid,
      };
    });
  }, [csvRows, colMap, state.transactions]);

  const csvReadyRows = useMemo(
    () => parsedCsvAll.filter((p) => p.isValid && !p.isDuplicate),
    [parsedCsvAll]
  );
  const csvDuplicateCount = useMemo(
    () => parsedCsvAll.filter((p) => p.isDuplicate).length,
    [parsedCsvAll]
  );
  const csvInvalidCount = useMemo(
    () => parsedCsvAll.filter((p) => !p.isValid && !p.isDuplicate).length,
    [parsedCsvAll]
  );

  const handleConfirmCsvImport = () => {
    if (csvReadyRows.length === 0) {
      setCsvError('No new valid transactions to import (all rows are invalid or duplicates).');
      return;
    }
    const sourceLabel =
      csvPreset === 'tally'
        ? 'Imported via TallyPrime CSV'
        : csvPreset === 'auto'
        ? 'Imported via Bank/Tally CSV'
        : `Imported via ${CSV_PRESETS.find((p) => p.key === csvPreset)?.label || 'Bank'} CSV`;

    const added = addTransactionsBulk(
      csvReadyRows.map((p) => ({
        date: p.date,
        description: p.description,
        amount: p.amount,
        type: p.type,
        category: p.category,
        paymentMethod: p.description.toLowerCase().includes('upi')
          ? 'UPI'
          : p.description.toLowerCase().includes('neft') || p.description.toLowerCase().includes('rtgs')
          ? 'NEFT/RTGS'
          : p.description.toLowerCase().includes('cash')
          ? 'Cash'
          : 'Bank Transfer',
        notes: sourceLabel,
      }))
    );
    addToast(
      `Imported ${added} transactions`,
      'success',
      csvDuplicateCount > 0
        ? `${csvDuplicateCount} duplicate entries skipped automatically.`
        : 'Cash balance, expense analytics, and AI advisor updated live.'
    );
    setCsvOpen(false);
    setCsvHeaders([]);
    setCsvRows([]);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#F8FAFC]">
            Smart Transaction Manager
          </h1>
          <p className="text-sm text-[#94A3B8] mt-1">
            Track daily UPI, NEFT, and cash flows with automatic expense categorization and CSV bank imports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setCsvOpen(true);
              setCsvError('');
            }}
            className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#172438] hover:bg-[#1e2f48] text-[#38BDF8] border border-slate-700/80 flex items-center gap-1.5 whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            Import Tally / Bank CSV
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="px-3.5 py-2 rounded-lg text-xs font-medium bg-[#172438] hover:bg-[#1e2f48] text-slate-200 border border-slate-700/80 flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => openAddModal('income')}
            className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#19C37D] hover:bg-[#15ad6e] text-[#0B1220] flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Income
          </button>
          <button
            type="button"
            onClick={() => openAddModal('expense')}
            className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#111C2F] hover:bg-[#172438] text-[#F8FAFC] border border-slate-700 flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Expense
          </button>
        </div>
      </div>

      {/* Filtered Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded-xl bg-[#172438] border border-slate-800/80">
          <p className="text-xs text-[#94A3B8]">Filtered Inflows ({filtered.filter((t) => t.type === 'income').length})</p>
          <p className="font-mono tabular-nums text-xl font-bold text-[#19C37D] mt-1">
            +{formatINR(totals.income)}
          </p>
        </div>
        <div className="p-4 rounded-xl bg-[#172438] border border-slate-800/80">
          <p className="text-xs text-[#94A3B8]">Filtered Outflows ({filtered.filter((t) => t.type === 'expense').length})</p>
          <p className="font-mono tabular-nums text-xl font-bold text-[#F8FAFC] mt-1">
            -{formatINR(totals.expense)}
          </p>
        </div>
        <div className="p-4 rounded-xl bg-[#172438] border border-slate-800/80">
          <p className="text-xs text-[#94A3B8]">Net Filtered Flow ({filtered.length} entries)</p>
          <p
            className={`font-mono tabular-nums text-xl font-bold mt-1 ${
              totals.net >= 0 ? 'text-[#38BDF8]' : 'text-[#EF4444]'
            }`}
          >
            {totals.net >= 0 ? '+' : ''}
            {formatINR(totals.net)}
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="p-4 rounded-xl bg-[#111C2F] border border-slate-800/80 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-6 gap-3">
        <div className="relative xl:col-span-2">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search description, category, or ID..."
            className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#0B1220] border border-slate-800 text-xs text-[#F8FAFC] outline-none focus:border-[#38BDF8]"
          />
        </div>

        <select
          aria-label="Filter by transaction type"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as 'all' | TransactionType)}
          className="px-3 py-2 rounded-lg bg-[#0B1220] border border-slate-800 text-xs text-[#F8FAFC] outline-none"
        >
          <option value="all">All Types</option>
          <option value="income">Income Only</option>
          <option value="expense">Expenses Only</option>
        </select>

        <select
          aria-label="Filter by category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as 'all' | ExpenseCategory)}
          className="px-3 py-2 rounded-lg bg-[#0B1220] border border-slate-800 text-xs text-[#F8FAFC] outline-none"
        >
          <option value="all">All Categories</option>
          {ALL_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <div className="flex items-center gap-2">
          <input
            type="date"
            aria-label="From date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="w-full px-2.5 py-2 rounded-lg bg-[#0B1220] border border-slate-800 text-xs text-[#F8FAFC] outline-none"
          />
          <input
            type="date"
            aria-label="To date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="w-full px-2.5 py-2 rounded-lg bg-[#0B1220] border border-slate-800 text-xs text-[#F8FAFC] outline-none"
          />
        </div>

        <div className="relative flex items-center">
          <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 absolute left-3 pointer-events-none" />
          <select
            aria-label="Sort transactions"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="w-full pl-8 pr-3 py-2 rounded-lg bg-[#0B1220] border border-slate-800 text-xs text-[#F8FAFC] outline-none"
          >
            <option value="date_desc">Newest First</option>
            <option value="date_asc">Oldest First</option>
            <option value="amount_desc">Amount: High to Low</option>
            <option value="amount_asc">Amount: Low to High</option>
          </select>
        </div>
      </div>

      {/* Transactions Table */}
      <div className="rounded-xl bg-[#172438] border border-slate-800/80 overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <p className="text-sm font-medium text-[#F8FAFC]">No transactions match your current filters.</p>
            <p className="text-xs text-[#94A3B8]">
              Clear your search criteria, log a new entry, or import a CSV bank statement.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setTypeFilter('all');
                setCategoryFilter('all');
                setFromDate('');
                setToDate('');
              }}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#111C2F] text-[#38BDF8] border border-slate-700"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-[11px] font-semibold text-[#94A3B8] bg-[#111C2F]/70">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Description</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Method</th>
                  <th className="py-3 px-4 text-right">Amount (₹)</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-xs">
                {filtered.map((tx) => (
                  <tr key={tx.id} className="hover:bg-[#111C2F]/60 transition-colors">
                    <td className="py-3 px-4 font-mono tabular-nums text-[#94A3B8] whitespace-nowrap">
                      {formatDateIN(tx.date)}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-[#F8FAFC]">{tx.description}</p>
                      {tx.notes && <p className="text-[11px] text-[#94A3B8] mt-0.5">{tx.notes}</p>}
                    </td>
                    <td className="py-3 px-4 text-slate-300 whitespace-nowrap">
                      {tx.category}
                      {tx.isRecurring && <span className="text-[#38BDF8] ml-1.5">· Recurring</span>}
                    </td>
                    <td className="py-3 px-4 text-[#94A3B8] whitespace-nowrap">{tx.paymentMethod}</td>
                    <td
                      className={`py-3 px-4 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                        tx.type === 'income' ? 'text-[#19C37D]' : 'text-[#F8FAFC]'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '-'}
                      {formatINR(tx.amount)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(tx)}
                          className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800"
                          aria-label={`Edit ${tx.description}`}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(tx)}
                          className="p-1.5 rounded-md text-slate-400 hover:text-[#EF4444] hover:bg-slate-800"
                          aria-label={`Delete ${tx.description}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Transaction Modal */}
      {editorOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
          <form
            onSubmit={handleSaveTx}
            className="w-full max-w-lg rounded-2xl bg-[#172438] border border-slate-700/80 p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h2 className="font-display text-base font-bold text-[#F8FAFC]">
                {editingTx ? 'Edit Transaction' : 'Record New Transaction'}
              </h2>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div className="px-3.5 py-2 rounded-lg bg-[#EF4444]/15 border border-[#EF4444]/40 text-xs text-red-200">
                {formError}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 p-1 rounded-lg bg-[#0B1220] border border-slate-800">
              <button
                type="button"
                onClick={() =>
                  setFormState((s) => ({
                    ...s,
                    type: 'income',
                    category: 'Sales',
                  }))
                }
                className={`py-2 text-xs font-semibold rounded-md transition-colors ${
                  formState.type === 'income' ? 'bg-[#19C37D] text-[#0B1220]' : 'text-slate-400'
                }`}
              >
                Income (Inflow)
              </button>
              <button
                type="button"
                onClick={() =>
                  setFormState((s) => ({
                    ...s,
                    type: 'expense',
                    category: s.category === 'Sales' ? 'Inventory' : s.category,
                  }))
                }
                className={`py-2 text-xs font-semibold rounded-md transition-colors ${
                  formState.type === 'expense' ? 'bg-[#38BDF8] text-[#0B1220]' : 'text-slate-400'
                }`}
              >
                Expense (Outflow)
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Date *</label>
                <input
                  type="date"
                  value={formState.date}
                  onChange={(e) => setFormState({ ...formState, date: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-slate-700 text-xs text-[#F8FAFC] outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Amount (₹) *</label>
                <input
                  type="number"
                  min={1}
                  step="1"
                  value={formState.amount}
                  onChange={(e) => setFormState({ ...formState, amount: e.target.value })}
                  placeholder="e.g. 25000"
                  className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-slate-700 font-mono text-xs text-[#F8FAFC] outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Description * <span className="text-[#94A3B8] font-normal">(auto-categorizes as you type)</span>
              </label>
              <input
                type="text"
                value={formState.description}
                onChange={(e) => {
                  const val = e.target.value;
                  setFormState((prev) => ({
                    ...prev,
                    description: val,
                    category: autoCategorizeDescription(val, prev.type),
                  }));
                }}
                placeholder="e.g. MSEDCL Commercial Electricity Bill or Wholesale UPI Sales"
                className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-slate-700 text-xs text-[#F8FAFC] outline-none focus:border-[#19C37D]"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Category</label>
                <select
                  value={formState.category}
                  onChange={(e) =>
                    setFormState({ ...formState, category: e.target.value as ExpenseCategory })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-slate-700 text-xs text-[#F8FAFC] outline-none"
                >
                  {(formState.type === 'income' ? ['Sales', 'Other'] : EXPENSE_CATEGORIES).map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Payment Method</label>
                <select
                  value={formState.paymentMethod}
                  onChange={(e) =>
                    setFormState({ ...formState, paymentMethod: e.target.value as PaymentMethod })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-slate-700 text-xs text-[#F8FAFC] outline-none"
                >
                  {PAYMENT_METHODS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Notes (Optional)</label>
              <input
                type="text"
                value={formState.notes}
                onChange={(e) => setFormState({ ...formState, notes: e.target.value })}
                placeholder="Invoice reference, vendor memo, etc."
                className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-slate-700 text-xs text-[#F8FAFC] outline-none"
              />
            </div>

            {formState.type === 'expense' && (
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formState.isRecurring}
                  onChange={(e) => setFormState({ ...formState, isRecurring: e.target.checked })}
                  className="accent-[#19C37D]"
                />
                Mark as recurring monthly business expense
              </label>
            )}

            <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="px-4 py-2 rounded-lg text-xs font-medium text-slate-300 bg-[#111C2F] border border-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-lg text-xs font-semibold bg-[#19C37D] hover:bg-[#15ad6e] text-[#0B1220]"
              >
                {editingTx ? 'Save Changes' : 'Save Transaction'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* CSV Bank & TallyPrime Statement Import Modal */}
      {csvOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
          <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#172438] border border-slate-700/80 p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <FileSpreadsheet className="w-5 h-5 text-[#38BDF8]" />
                <div>
                  <h2 className="font-display text-base font-bold text-[#F8FAFC]">
                    Import TallyPrime or Indian Bank CSV
                  </h2>
                  <p className="text-xs text-[#94A3B8]">
                    Supports DD/MM/YYYY, DD-MMM-YYYY (Tally), and ₹ formatted statements — zero bank passwords required.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCsvOpen(false)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {csvError && (
              <div className="px-3.5 py-2.5 rounded-lg bg-[#EF4444]/15 border border-[#EF4444]/40 text-xs text-red-200 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {csvError}
              </div>
            )}

            {/* Format Preset Selector */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#F8FAFC]">1. Choose Statement Format Preset</p>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                {CSV_PRESETS.map((preset) => (
                  <button
                    key={preset.key}
                    type="button"
                    onClick={() => handlePresetChange(preset.key)}
                    className={`px-2.5 py-2 rounded-lg text-xs font-medium border transition-colors ${
                      csvPreset === preset.key
                        ? 'bg-[#38BDF8]/15 border-[#38BDF8] text-[#38BDF8]'
                        : 'bg-[#0B1220] border-slate-800 text-[#94A3B8] hover:text-white hover:border-slate-700'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-[#94A3B8]">
                {CSV_PRESETS.find((p) => p.key === csvPreset)?.hint}
              </p>
            </div>

            <div className="p-4 rounded-xl bg-[#111C2F] border border-dashed border-slate-700 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-[#F8FAFC]">2. Upload .CSV from TallyPrime or Net-Banking</p>
                <p className="text-[11px] text-[#94A3B8] mt-0.5">
                  In TallyPrime: Gateway → Day Book / Bank Book → Export (Ctrl+E) → CSV. Up to 5 MB.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => loadCsvContent(SAMPLE_TALLY_CSV, 'tally')}
                  className="px-3 py-2 rounded-lg text-xs font-semibold bg-[#172438] hover:bg-[#1e2f48] text-[#38BDF8] border border-slate-700 whitespace-nowrap"
                >
                  Sample Tally CSV
                </button>
                <button
                  type="button"
                  onClick={() => loadCsvContent(SAMPLE_BANK_CSV, 'hdfc')}
                  className="px-3 py-2 rounded-lg text-xs font-semibold bg-[#172438] hover:bg-[#1e2f48] text-[#19C37D] border border-slate-700 whitespace-nowrap"
                >
                  Sample Bank CSV
                </button>
                <label className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#38BDF8] hover:bg-sky-400 text-[#0B1220] cursor-pointer whitespace-nowrap">
                  Choose CSV File
                  <input type="file" accept=".csv,text/csv" onChange={handleCsvFileChange} className="hidden" />
                </label>
              </div>
            </div>

            {csvHeaders.length > 0 && (
              <>
                <div>
                  <p className="text-xs font-semibold text-[#F8FAFC] mb-2.5">3. Verify Mapped Columns</p>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                    {(['date', 'description', 'debit', 'credit'] as const).map((field) => (
                      <div key={field}>
                        <label className="block text-[11px] text-[#94A3B8] capitalize mb-1">
                          {field === 'debit' ? 'Debit / Outflow' : field === 'credit' ? 'Credit / Inflow' : field}
                        </label>
                        <select
                          value={colMap[field]}
                          onChange={(e) => setColMap({ ...colMap, [field]: Number(e.target.value) })}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-[#0B1220] border border-slate-700 text-xs text-[#F8FAFC]"
                        >
                          {csvHeaders.map((h, i) => (
                            <option key={`${h}-${i}`} value={i}>
                              {h}
                            </option>
                          ))}
                        </select>
                      </div>
                    ))}
                    <div>
                      <label className="block text-[11px] text-[#94A3B8] mb-1">Dr/Cr Flag (Optional)</label>
                      <select
                        value={colMap.drCrCol}
                        onChange={(e) => setColMap({ ...colMap, drCrCol: Number(e.target.value) })}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-[#0B1220] border border-slate-700 text-xs text-[#F8FAFC]"
                      >
                        <option value={-1}>None (2-col Dr/Cr)</option>
                        {csvHeaders.map((h, i) => (
                          <option key={`drcr-${h}-${i}`} value={i}>
                            {h}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <p className="text-xs font-semibold text-[#F8FAFC]">
                      Preview ({Math.min(50, parsedCsvAll.length)} of {parsedCsvAll.length} rows)
                    </p>
                    <p className="text-[11px] text-[#94A3B8]">
                      Ready: <span className="text-[#19C37D] font-semibold">{csvReadyRows.length}</span> · Duplicates:{' '}
                      <span className="text-[#F59E0B]">{csvDuplicateCount}</span>
                      {csvInvalidCount > 0 && (
                        <>
                          {' '}· Skipped invalid: <span className="text-[#EF4444]">{csvInvalidCount}</span>
                        </>
                      )}
                    </p>
                  </div>
                  <div className="max-h-56 overflow-y-auto rounded-lg border border-slate-800">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#111C2F] text-[11px] text-[#94A3B8] sticky top-0">
                        <tr>
                          <th className="py-2 px-3">Parsed Date</th>
                          <th className="py-2 px-3">Description / Particulars</th>
                          <th className="py-2 px-3">Auto Category</th>
                          <th className="py-2 px-3 text-right">Amount</th>
                          <th className="py-2 px-3 text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70">
                        {parsedCsvAll.slice(0, 50).map((row) => (
                          <tr key={row.rowIdx} className={row.isDuplicate ? 'opacity-50' : ''}>
                            <td className="py-2 px-3 font-mono whitespace-nowrap">
                              {row.date ? (
                                <span>{row.date}</span>
                              ) : (
                                <span className="text-[#EF4444]">{row.rawDate || 'Bad date'}</span>
                              )}
                            </td>
                            <td className="py-2 px-3 max-w-[220px] truncate">{row.description}</td>
                            <td className="py-2 px-3 text-[#38BDF8]">{row.category}</td>
                            <td
                              className={`py-2 px-3 text-right font-mono ${
                                row.type === 'income' ? 'text-[#19C37D]' : 'text-[#F8FAFC]'
                              }`}
                            >
                              {row.type === 'income' ? '+' : '-'}
                              {formatINR(row.amount)}
                            </td>
                            <td className="py-2 px-3 text-right whitespace-nowrap">
                              {row.isDuplicate ? (
                                <span className="text-[#F59E0B]">Duplicate</span>
                              ) : row.isValid ? (
                                <span className="text-[#19C37D] inline-flex items-center gap-1">
                                  <CheckCircle2 className="w-3 h-3" /> Valid
                                </span>
                              ) : (
                                <span className="text-[#EF4444]">Invalid</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}

            <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setCsvOpen(false)}
                className="px-4 py-2 rounded-lg text-xs font-medium text-slate-300 bg-[#111C2F] border border-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={csvReadyRows.length === 0}
                onClick={handleConfirmCsvImport}
                className="px-5 py-2 rounded-lg text-xs font-semibold bg-[#19C37D] hover:bg-[#15ad6e] disabled:opacity-40 text-[#0B1220]"
              >
                Import {csvReadyRows.length} Transactions
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Transaction?"
        description={
          deleteTarget
            ? `Remove "${deleteTarget.description}" (${formatINR(deleteTarget.amount)}) from your ledger? This updates your live cash balance.`
            : ''
        }
        confirmLabel="Delete"
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) deleteTransaction(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
};

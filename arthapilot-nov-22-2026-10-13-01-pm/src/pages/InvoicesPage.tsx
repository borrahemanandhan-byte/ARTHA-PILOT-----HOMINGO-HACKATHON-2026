import React, { useMemo, useState } from 'react';
import {
  Plus,
  Download,
  Eye,
  CheckCircle2,
  Trash2,
  Pencil,
  X,
  Users,
  Package,
  FileText,
  Info,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import type { Invoice, InvoiceLineItem, InvoiceStatus } from '../types/finance';
import { computeInvoiceTotals } from '../utils/financeEngine';
import { downloadInvoicePDF } from '../utils/pdfExport';
import { GST_RATES, INDIAN_STATES, formatDateIN, formatINR, isValidGSTIN } from '../utils/format';
import { ConfirmModal } from '../components/ConfirmModal';

type TabKey = 'invoices' | 'customers' | 'products';

export const InvoicesPage: React.FC = () => {
  const {
    state,
    addInvoice,
    updateInvoice,
    deleteInvoice,
    markInvoicePaid,
    addCustomer,
    deleteCustomer,
    addProduct,
    deleteProduct,
    getNextInvoiceNumber,
    addToast,
  } = useFinance();

  const [tab, setTab] = useState<TabKey>('invoices');
  const [statusFilter, setStatusFilter] = useState<'All' | InvoiceStatus>('All');
  const [viewingInvoice, setViewingInvoice] = useState<Invoice | null>(null);
  const [deleteInvTarget, setDeleteInvTarget] = useState<Invoice | null>(null);

  // Invoice Creator / Editor Modal
  const [invModalOpen, setInvModalOpen] = useState(false);
  const [editingInv, setEditingInv] = useState<Invoice | null>(null);
  const [invError, setInvError] = useState('');
  const [invForm, setInvForm] = useState({
    invoiceNumber: '',
    customerId: '',
    customerName: '',
    customerAddress: '',
    customerGstin: '',
    customerState: 'Maharashtra',
    issueDate: '2026-11-20',
    dueDate: '2026-12-10',
    status: 'Pending' as InvoiceStatus,
    paymentTerms: 'Net 20 Days',
    notes: '',
    items: [] as InvoiceLineItem[],
  });

  // Customer Quick-Add
  const [custForm, setCustForm] = useState({
    name: '',
    contactPerson: '',
    phone: '',
    email: '',
    address: '',
    state: 'Maharashtra',
    gstin: '',
  });
  const [custError, setCustError] = useState('');

  // Product Quick-Add
  const [prodForm, setProdForm] = useState({
    name: '',
    hsnCode: '',
    unit: 'Unit',
    unitPrice: '',
    gstRate: 18,
  });
  const [prodError, setProdError] = useState('');

  const filteredInvoices = useMemo(() => {
    return state.invoices.filter((inv) => statusFilter === 'All' || inv.status === statusFilter);
  }, [state.invoices, statusFilter]);

  const invoiceStats = useMemo(() => {
    let paid = 0;
    let pending = 0;
    let overdue = 0;
    let totalGst = 0;
    for (const inv of state.invoices) {
      const t = computeInvoiceTotals(inv, state.profile.state);
      totalGst += t.totalTax;
      if (inv.status === 'Paid') paid += t.grandTotal;
      else if (inv.status === 'Overdue') overdue += t.grandTotal;
      else if (inv.status === 'Pending') pending += t.grandTotal;
    }
    return {
      paid: Math.round(paid),
      pending: Math.round(pending),
      overdue: Math.round(overdue),
      totalGst: Math.round(totalGst),
    };
  }, [state.invoices, state.profile.state]);

  const openCreateInvoice = () => {
    const firstCust = state.customers[0];
    const firstProd = state.products[0];
    setEditingInv(null);
    setInvError('');
    setInvForm({
      invoiceNumber: getNextInvoiceNumber(),
      customerId: firstCust?.id || '',
      customerName: firstCust?.name || '',
      customerAddress: firstCust?.address || '',
      customerGstin: firstCust?.gstin || '',
      customerState: firstCust?.state || state.profile.state,
      issueDate: '2026-11-20',
      dueDate: '2026-12-10',
      status: 'Pending',
      paymentTerms: 'Net 20 Days',
      notes: '',
      items: [
        {
          id: `li-${Date.now()}`,
          productId: firstProd?.id,
          name: firstProd?.name || '',
          hsnCode: firstProd?.hsnCode || '',
          quantity: 10,
          unitPrice: firstProd?.unitPrice || 1000,
          discountPercent: 0,
          gstRate: firstProd?.gstRate ?? 18,
        },
      ],
    });
    setInvModalOpen(true);
  };

  const openEditInvoice = (inv: Invoice) => {
    setEditingInv(inv);
    setInvError('');
    setInvForm({
      invoiceNumber: inv.invoiceNumber,
      customerId: inv.customerId,
      customerName: inv.customerName,
      customerAddress: inv.customerAddress,
      customerGstin: inv.customerGstin || '',
      customerState: inv.customerState,
      issueDate: inv.issueDate,
      dueDate: inv.dueDate,
      status: inv.status,
      paymentTerms: inv.paymentTerms || 'Net 20 Days',
      notes: inv.notes || '',
      items: inv.items.map((it) => ({ ...it })),
    });
    setInvModalOpen(true);
  };

  const handleSelectCustomerInForm = (custId: string) => {
    const found = state.customers.find((c) => c.id === custId);
    if (!found) {
      setInvForm((f) => ({ ...f, customerId: '' }));
      return;
    }
    setInvForm((f) => ({
      ...f,
      customerId: found.id,
      customerName: found.name,
      customerAddress: found.address,
      customerGstin: found.gstin || '',
      customerState: found.state,
    }));
  };

  const updateLineItem = (idx: number, patch: Partial<InvoiceLineItem>) => {
    setInvForm((f) => ({
      ...f,
      items: f.items.map((it, i) => (i === idx ? { ...it, ...patch } : it)),
    }));
  };

  const handleSelectProductForLine = (idx: number, prodId: string) => {
    const p = state.products.find((pr) => pr.id === prodId);
    if (!p) return;
    updateLineItem(idx, {
      productId: p.id,
      name: p.name,
      hsnCode: p.hsnCode,
      unitPrice: p.unitPrice,
      gstRate: p.gstRate,
    });
  };

  const liveTotals = useMemo(
    () =>
      computeInvoiceTotals(
        { items: invForm.items, customerState: invForm.customerState },
        state.profile.state
      ),
    [invForm.items, invForm.customerState, state.profile.state]
  );

  const handleSaveInvoice = (e: React.FormEvent) => {
    e.preventDefault();
    setInvError('');
    if (!invForm.customerName.trim()) {
      setInvError('Please enter or select a customer name.');
      return;
    }
    if (invForm.customerGstin.trim() && !isValidGSTIN(invForm.customerGstin)) {
      setInvError('Customer GSTIN format is invalid (expected 15-character Indian GSTIN).');
      return;
    }
    if (invForm.items.length === 0 || invForm.items.some((it) => !it.name.trim() || it.quantity <= 0 || it.unitPrice <= 0)) {
      setInvError('Every invoice line item requires a product description, positive quantity, and unit price.');
      return;
    }

    const payload: Omit<Invoice, 'id'> = {
      invoiceNumber: invForm.invoiceNumber.trim() || getNextInvoiceNumber(),
      customerId: invForm.customerId || 'custom',
      customerName: invForm.customerName.trim(),
      customerAddress: invForm.customerAddress.trim(),
      customerGstin: invForm.customerGstin.trim().toUpperCase() || undefined,
      customerState: invForm.customerState,
      issueDate: invForm.issueDate,
      dueDate: invForm.dueDate,
      status: invForm.status,
      paymentTerms: invForm.paymentTerms,
      notes: invForm.notes.trim() || undefined,
      items: invForm.items,
    };

    if (editingInv) {
      updateInvoice({ ...editingInv, ...payload });
    } else {
      addInvoice(payload);
    }
    setInvModalOpen(false);
  };

  const handleAddCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    setCustError('');
    if (!custForm.name.trim()) {
      setCustError('Customer business name is required.');
      return;
    }
    if (custForm.gstin.trim() && !isValidGSTIN(custForm.gstin)) {
      setCustError('Please enter a valid 15-character GSTIN or leave blank.');
      return;
    }
    const st = INDIAN_STATES.find((s) => s.name === custForm.state);
    addCustomer({
      name: custForm.name.trim(),
      contactPerson: custForm.contactPerson.trim() || 'Accounts Desk',
      phone: custForm.phone.trim(),
      email: custForm.email.trim(),
      address: custForm.address.trim(),
      state: custForm.state,
      stateCode: st?.code || '27',
      gstin: custForm.gstin.trim().toUpperCase() || undefined,
    });
    setCustForm({ name: '', contactPerson: '', phone: '', email: '', address: '', state: 'Maharashtra', gstin: '' });
  };

  const handleAddProduct = (e: React.FormEvent) => {
    e.preventDefault();
    setProdError('');
    const price = Number(prodForm.unitPrice);
    if (!prodForm.name.trim() || !Number.isFinite(price) || price <= 0) {
      setProdError('Product name and positive unit price are required.');
      return;
    }
    addProduct({
      name: prodForm.name.trim(),
      hsnCode: prodForm.hsnCode.trim() || '8544',
      unit: prodForm.unit.trim() || 'Unit',
      unitPrice: Math.round(price),
      gstRate: prodForm.gstRate,
    });
    setProdForm({ name: '', hsnCode: '', unit: 'Unit', unitPrice: '', gstRate: 18 });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#F8FAFC]">
            GST Invoice Manager
          </h1>
          <p className="text-sm text-[#94A3B8] mt-1">
            Automatic intra-state (CGST + SGST) and inter-state (IGST) calculation based on Seller ({state.profile.state}) & Buyer state.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateInvoice}
          className="px-4 py-2.5 rounded-lg text-xs font-semibold bg-[#19C37D] hover:bg-[#15ad6e] text-[#0B1220] flex items-center gap-1.5 self-start lg:self-auto whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          Create GST Invoice
        </button>
      </div>

      {/* GST Preparation Tool Notice */}
      <div className="px-4 py-3 rounded-xl bg-[#111C2F] border border-slate-800/80 flex items-start gap-2.5 text-xs text-[#94A3B8]">
        <Info className="w-4 h-4 text-[#38BDF8] shrink-0 mt-0.5" />
        <span>
          <strong className="text-[#F8FAFC]">GST Invoice Preparation Tool:</strong> Calculates CGST, SGST, and IGST from configurable item tax slabs and place of supply. This prototype does not directly file returns on the government GST portal — verify HSN codes and rates before statutory filing.
        </span>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-[#172438] border border-slate-800/80">
          <p className="text-xs text-[#94A3B8]">Paid Invoices</p>
          <p className="font-mono tabular-nums text-xl font-bold text-[#19C37D] mt-1">
            {formatINR(invoiceStats.paid)}
          </p>
        </div>
        <div className="p-4 rounded-xl bg-[#172438] border border-slate-800/80">
          <p className="text-xs text-[#94A3B8]">Pending (Not Yet Due)</p>
          <p className="font-mono tabular-nums text-xl font-bold text-[#38BDF8] mt-1">
            {formatINR(invoiceStats.pending)}
          </p>
        </div>
        <div className="p-4 rounded-xl bg-[#172438] border border-slate-800/80">
          <p className="text-xs text-[#94A3B8]">Overdue Receivables</p>
          <p className="font-mono tabular-nums text-xl font-bold text-[#EF4444] mt-1">
            {formatINR(invoiceStats.overdue)}
          </p>
        </div>
        <div className="p-4 rounded-xl bg-[#172438] border border-slate-800/80">
          <p className="text-xs text-[#94A3B8]">Total Output GST Billed</p>
          <p className="font-mono tabular-nums text-xl font-bold text-[#F8FAFC] mt-1">
            {formatINR(invoiceStats.totalGst)}
          </p>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#111C2F] border border-slate-800">
          {[
            { key: 'invoices' as TabKey, label: `Invoices (${state.invoices.length})`, icon: FileText },
            { key: 'customers' as TabKey, label: `Customers (${state.customers.length})`, icon: Users },
            { key: 'products' as TabKey, label: `Products & HSN (${state.products.length})`, icon: Package },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={`px-3.5 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  tab === t.key ? 'bg-[#172438] text-[#19C37D]' : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        {tab === 'invoices' && (
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#111C2F] border border-slate-800">
            {(['All', 'Overdue', 'Pending', 'Paid', 'Draft'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  statusFilter === st ? 'bg-[#172438] text-[#F8FAFC]' : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* INVOICES TAB */}
      {tab === 'invoices' && (
        <div className="rounded-xl bg-[#172438] border border-slate-800/80 overflow-hidden">
          {filteredInvoices.length === 0 ? (
            <div className="p-12 text-center space-y-2">
              <p className="text-sm font-medium text-[#F8FAFC]">No invoices in this filter.</p>
              <button
                type="button"
                onClick={openCreateInvoice}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#19C37D] text-[#0B1220]"
              >
                Create First Invoice
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-800 bg-[#111C2F]/70 text-[11px] font-semibold text-[#94A3B8]">
                    <th className="py-3 px-4">Invoice No</th>
                    <th className="py-3 px-4">Customer & Supply</th>
                    <th className="py-3 px-4">Issue / Due</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Taxable</th>
                    <th className="py-3 px-4 text-right">GST</th>
                    <th className="py-3 px-4 text-right">Grand Total</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {filteredInvoices.map((inv) => {
                    const t = computeInvoiceTotals(inv, state.profile.state);
                    return (
                      <tr key={inv.id} className="hover:bg-[#111C2F]/50 transition-colors">
                        <td className="py-3 px-4 font-mono font-semibold text-[#F8FAFC] whitespace-nowrap">
                          {inv.invoiceNumber}
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-medium text-[#F8FAFC]">{inv.customerName}</p>
                          <p className="text-[11px] text-[#94A3B8]">
                            {inv.customerState} · {t.isInterState ? 'IGST (Inter-State)' : 'CGST + SGST (Intra-State)'}
                          </p>
                        </td>
                        <td className="py-3 px-4 font-mono text-[#94A3B8] whitespace-nowrap">
                          <p>{formatDateIN(inv.issueDate)}</p>
                          <p className="text-[11px]">Due {formatDateIN(inv.dueDate)}</p>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap font-semibold">
                          <span
                            className={
                              inv.status === 'Paid'
                                ? 'text-[#19C37D]'
                                : inv.status === 'Overdue'
                                ? 'text-[#EF4444]'
                                : inv.status === 'Pending'
                                ? 'text-[#F59E0B]'
                                : 'text-slate-400'
                            }
                          >
                            {inv.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-300 whitespace-nowrap">
                          {formatINR(t.taxableValue)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-[#38BDF8] whitespace-nowrap">
                          {formatINR(t.totalTax)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-[#F8FAFC] whitespace-nowrap">
                          {formatINR(t.grandTotal)}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setViewingInvoice(inv)}
                              className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800"
                              title="View invoice details"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                downloadInvoicePDF(inv, state.profile);
                                addToast(`Downloaded ${inv.invoiceNumber}.pdf`, 'success');
                              }}
                              className="p-1.5 rounded-md text-slate-400 hover:text-[#38BDF8] hover:bg-slate-800"
                              title="Download GST PDF"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                            {inv.status !== 'Paid' && (
                              <button
                                type="button"
                                onClick={() => markInvoicePaid(inv.id, true)}
                                className="px-2 py-1 rounded-md text-[11px] font-semibold text-[#19C37D] hover:bg-[#19C37D]/15 transition-colors"
                                title="Mark as Paid & log income"
                              >
                                Mark Paid
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={inv.status === 'Paid'}
                              onClick={() => openEditInvoice(inv)}
                              className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed"
                              title={inv.status === 'Paid' ? 'Paid invoices are locked' : 'Edit invoice'}
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteInvTarget(inv)}
                              className="p-1.5 rounded-md text-slate-400 hover:text-[#EF4444] hover:bg-slate-800"
                              title="Delete invoice"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* CUSTOMERS TAB */}
      {tab === 'customers' && (
        <div className="grid lg:grid-cols-3 gap-5">
          <form
            onSubmit={handleAddCustomer}
            className="p-5 rounded-xl bg-[#172438] border border-slate-800/80 space-y-3.5 h-fit"
          >
            <h2 className="text-sm font-semibold text-[#F8FAFC]">Add B2B / Retail Customer</h2>
            {custError && <p className="text-xs text-[#EF4444]">{custError}</p>}
            <input
              type="text"
              placeholder="Business / Customer Name *"
              value={custForm.name}
              onChange={(e) => setCustForm({ ...custForm, name: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-slate-700 text-xs text-[#F8FAFC]"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                placeholder="Contact Person"
                value={custForm.contactPerson}
                onChange={(e) => setCustForm({ ...custForm, contactPerson: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-slate-700 text-xs text-[#F8FAFC]"
              />
              <input
                type="text"
                placeholder="Phone"
                value={custForm.phone}
                onChange={(e) => setCustForm({ ...custForm, phone: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-slate-700 text-xs text-[#F8FAFC]"
              />
            </div>
            <input
              type="text"
              placeholder="Billing Address"
              value={custForm.address}
              onChange={(e) => setCustForm({ ...custForm, address: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-slate-700 text-xs text-[#F8FAFC]"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={custForm.state}
                onChange={(e) => setCustForm({ ...custForm, state: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-slate-700 text-xs text-[#F8FAFC]"
              >
                {INDIAN_STATES.map((s) => (
                  <option key={s.code} value={s.name}>
                    {s.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                maxLength={15}
                placeholder="GSTIN (Optional)"
                value={custForm.gstin}
                onChange={(e) => setCustForm({ ...custForm, gstin: e.target.value.toUpperCase() })}
                className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-slate-700 font-mono text-xs text-[#F8FAFC] uppercase"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2 rounded-lg text-xs font-semibold bg-[#19C37D] hover:bg-[#15ad6e] text-[#0B1220]"
            >
              Add Customer
            </button>
          </form>

          <div className="lg:col-span-2 rounded-xl bg-[#172438] border border-slate-800/80 divide-y divide-slate-800/70">
            {state.customers.map((c) => (
              <div key={c.id} className="p-4 flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-[#F8FAFC]">{c.name}</p>
                  <p className="text-xs text-[#94A3B8] mt-0.5">
                    {c.contactPerson} · {c.phone} · {c.state} ({c.stateCode})
                  </p>
                  <p className="text-xs text-slate-400 mt-0.5">{c.address}</p>
                  <p className="text-[11px] font-mono text-[#38BDF8] mt-1">
                    GSTIN: {c.gstin || 'Unregistered / B2C'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => deleteCustomer(c.id)}
                  className="p-1.5 text-slate-400 hover:text-[#EF4444]"
                  aria-label={`Remove ${c.name}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* PRODUCTS TAB */}
      {tab === 'products' && (
        <div className="grid lg:grid-cols-3 gap-5">
          <form
            onSubmit={handleAddProduct}
            className="p-5 rounded-xl bg-[#172438] border border-slate-800/80 space-y-3.5 h-fit"
          >
            <h2 className="text-sm font-semibold text-[#F8FAFC]">Add Product / Service</h2>
            {prodError && <p className="text-xs text-[#EF4444]">{prodError}</p>}
            <input
              type="text"
              placeholder="Item Name *"
              value={prodForm.name}
              onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-slate-700 text-xs text-[#F8FAFC]"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                placeholder="HSN / SAC Code"
                value={prodForm.hsnCode}
                onChange={(e) => setProdForm({ ...prodForm, hsnCode: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-slate-700 font-mono text-xs text-[#F8FAFC]"
              />
              <input
                type="text"
                placeholder="Unit (Box, Coil)"
                value={prodForm.unit}
                onChange={(e) => setProdForm({ ...prodForm, unit: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-slate-700 text-xs text-[#F8FAFC]"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="number"
                min={1}
                placeholder="Unit Price (₹) *"
                value={prodForm.unitPrice}
                onChange={(e) => setProdForm({ ...prodForm, unitPrice: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-slate-700 font-mono text-xs text-[#F8FAFC]"
              />
              <select
                value={prodForm.gstRate}
                onChange={(e) => setProdForm({ ...prodForm, gstRate: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-slate-700 text-xs text-[#F8FAFC]"
              >
                {GST_RATES.map((r) => (
                  <option key={r} value={r}>
                    GST {r}%
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              className="w-full py-2 rounded-lg text-xs font-semibold bg-[#19C37D] hover:bg-[#15ad6e] text-[#0B1220]"
            >
              Add to Catalog
            </button>
          </form>

          <div className="lg:col-span-2 rounded-xl bg-[#172438] border border-slate-800/80 divide-y divide-slate-800/70">
            {state.products.map((p) => (
              <div key={p.id} className="p-4 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-[#F8FAFC]">{p.name}</p>
                  <p className="text-xs text-[#94A3B8] mt-0.5">
                    HSN {p.hsnCode} · Unit: {p.unit} · GST Slab: <span className="text-[#38BDF8]">{p.gstRate}%</span>
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-mono tabular-nums text-sm font-semibold text-[#F8FAFC]">
                    {formatINR(p.unitPrice)}
                  </span>
                  <button
                    type="button"
                    onClick={() => deleteProduct(p.id)}
                    className="p-1.5 text-slate-400 hover:text-[#EF4444]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* VIEW INVOICE DETAIL MODAL */}
      {viewingInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4">
          {(() => {
            const totals = computeInvoiceTotals(viewingInvoice, state.profile.state);
            return (
              <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#172438] border border-slate-700/80 p-6 shadow-2xl space-y-5">
                <div className="flex items-start justify-between pb-4 border-b border-slate-800">
                  <div>
                    <p className="text-xs font-semibold text-[#19C37D]">TAX INVOICE PREVIEW</p>
                    <h2 className="font-display text-lg font-bold text-[#F8FAFC] mt-0.5">
                      {viewingInvoice.invoiceNumber}
                    </h2>
                    <p className="text-xs text-[#94A3B8] mt-0.5">
                      Issued {formatDateIN(viewingInvoice.issueDate)} · Due {formatDateIN(viewingInvoice.dueDate)} ·{' '}
                      {totals.isInterState ? 'Inter-State (IGST)' : 'Intra-State (CGST + SGST)'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setViewingInvoice(null)}
                    className="text-slate-400 hover:text-white p-1"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="grid sm:grid-cols-2 gap-4 text-xs">
                  <div className="p-3.5 rounded-xl bg-[#111C2F]">
                    <p className="text-[#94A3B8] font-medium mb-1">Seller</p>
                    <p className="font-semibold text-[#F8FAFC]">{state.profile.businessName}</p>
                    <p className="text-slate-300 mt-0.5">
                      {state.profile.address}, {state.profile.city}, {state.profile.state}
                    </p>
                    <p className="font-mono text-[#38BDF8] mt-1">GSTIN: {state.profile.gstin || 'Unregistered'}</p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#111C2F]">
                    <p className="text-[#94A3B8] font-medium mb-1">Buyer</p>
                    <p className="font-semibold text-[#F8FAFC]">{viewingInvoice.customerName}</p>
                    <p className="text-slate-300 mt-0.5">{viewingInvoice.customerAddress}</p>
                    <p className="text-slate-400 mt-0.5">State: {viewingInvoice.customerState}</p>
                    <p className="font-mono text-[#38BDF8] mt-1">
                      GSTIN: {viewingInvoice.customerGstin || 'Unregistered / B2C'}
                    </p>
                  </div>
                </div>

                <div className="overflow-x-auto rounded-lg border border-slate-800">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#111C2F] text-[11px] text-[#94A3B8]">
                      <tr>
                        <th className="py-2 px-3">Item</th>
                        <th className="py-2 px-3">HSN</th>
                        <th className="py-2 px-3 text-right">Qty</th>
                        <th className="py-2 px-3 text-right">Rate</th>
                        <th className="py-2 px-3 text-right">GST</th>
                        <th className="py-2 px-3 text-right">Line Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {viewingInvoice.items.map((it) => {
                        const gross = it.quantity * it.unitPrice;
                        const taxable = gross - (gross * (it.discountPercent || 0)) / 100;
                        const total = taxable + (taxable * it.gstRate) / 100;
                        return (
                          <tr key={it.id}>
                            <td className="py-2.5 px-3 text-[#F8FAFC]">{it.name}</td>
                            <td className="py-2.5 px-3 font-mono text-[#94A3B8]">{it.hsnCode}</td>
                            <td className="py-2.5 px-3 text-right font-mono">{it.quantity}</td>
                            <td className="py-2.5 px-3 text-right font-mono">{formatINR(it.unitPrice)}</td>
                            <td className="py-2.5 px-3 text-right font-mono text-[#38BDF8]">{it.gstRate}%</td>
                            <td className="py-2.5 px-3 text-right font-mono font-semibold text-[#F8FAFC]">
                              {formatINR(total)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="flex flex-col sm:flex-row justify-between gap-4 pt-2">
                  <div className="text-xs text-[#94A3B8] space-y-1">
                    <p className="font-semibold text-[#F8FAFC]">Bank & UPI Payment Details</p>
                    <p>{state.profile.bankName}</p>
                    <p className="font-mono">
                      A/C: {state.profile.accountNumber} · IFSC: {state.profile.ifscCode}
                    </p>
                    <p className="font-mono text-[#19C37D]">UPI: {state.profile.upiId}</p>
                  </div>
                  <div className="w-full sm:w-64 space-y-1.5 text-xs">
                    <div className="flex justify-between text-[#94A3B8]">
                      <span>Subtotal</span>
                      <span className="font-mono">{formatINR(totals.subtotal, true)}</span>
                    </div>
                    {totals.totalDiscount > 0 && (
                      <div className="flex justify-between text-[#94A3B8]">
                        <span>Discount</span>
                        <span className="font-mono">-{formatINR(totals.totalDiscount, true)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-slate-200">
                      <span>Taxable Value</span>
                      <span className="font-mono">{formatINR(totals.taxableValue, true)}</span>
                    </div>
                    {totals.isInterState ? (
                      <div className="flex justify-between text-[#38BDF8]">
                        <span>IGST</span>
                        <span className="font-mono">{formatINR(totals.igst, true)}</span>
                      </div>
                    ) : (
                      <>
                        <div className="flex justify-between text-[#38BDF8]">
                          <span>CGST</span>
                          <span className="font-mono">{formatINR(totals.cgst, true)}</span>
                        </div>
                        <div className="flex justify-between text-[#38BDF8]">
                          <span>SGST</span>
                          <span className="font-mono">{formatINR(totals.sgst, true)}</span>
                        </div>
                      </>
                    )}
                    <div className="flex justify-between text-sm font-bold text-[#F8FAFC] pt-2 border-t border-slate-700">
                      <span>Grand Total</span>
                      <span className="font-mono text-[#19C37D]">{formatINR(totals.grandTotal, true)}</span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2.5 pt-4 border-t border-slate-800">
                  {viewingInvoice.status !== 'Paid' && (
                    <button
                      type="button"
                      onClick={() => {
                        markInvoicePaid(viewingInvoice.id, true);
                        setViewingInvoice(null);
                      }}
                      className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#111C2F] text-[#19C37D] border border-[#19C37D]/40 flex items-center gap-1.5"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Mark Paid & Log Income
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      downloadInvoicePDF(viewingInvoice, state.profile);
                      addToast(`Downloaded ${viewingInvoice.invoiceNumber}.pdf`, 'success');
                    }}
                    className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#19C37D] hover:bg-[#15ad6e] text-[#0B1220] flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download GST Invoice PDF
                  </button>
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* CREATE / EDIT INVOICE MODAL */}
      {invModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4">
          <form
            onSubmit={handleSaveInvoice}
            className="w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-2xl bg-[#172438] border border-slate-700/80 p-6 shadow-2xl space-y-5"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div>
                <h2 className="font-display text-base font-bold text-[#F8FAFC]">
                  {editingInv ? `Edit Invoice ${editingInv.invoiceNumber}` : 'Create New GST Invoice'}
                </h2>
                <p className="text-xs text-[#94A3B8]">
                  Tax structure switches automatically between CGST+SGST ({state.profile.state}) and IGST (Inter-State).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInvModalOpen(false)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {invError && (
              <div className="px-3.5 py-2 rounded-lg bg-[#EF4444]/15 border border-[#EF4444]/40 text-xs text-red-200">
                {invError}
              </div>
            )}

            <div className="grid sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs text-slate-300 mb-1">Invoice Number</label>
                <input
                  type="text"
                  value={invForm.invoiceNumber}
                  onChange={(e) => setInvForm({ ...invForm, invoiceNumber: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-slate-700 font-mono text-xs text-[#F8FAFC]"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Issue Date</label>
                <input
                  type="date"
                  value={invForm.issueDate}
                  onChange={(e) => setInvForm({ ...invForm, issueDate: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-slate-700 text-xs text-[#F8FAFC]"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Due Date</label>
                <input
                  type="date"
                  value={invForm.dueDate}
                  onChange={(e) => setInvForm({ ...invForm, dueDate: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-slate-700 text-xs text-[#F8FAFC]"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Payment Status</label>
                <select
                  value={invForm.status}
                  onChange={(e) => setInvForm({ ...invForm, status: e.target.value as InvoiceStatus })}
                  className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-slate-700 text-xs text-[#F8FAFC]"
                >
                  <option value="Pending">Pending</option>
                  {!editingInv && <option value="Paid">Paid</option>}
                  <option value="Overdue">Overdue</option>
                  <option value="Draft">Draft</option>
                </select>
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs text-slate-300 mb-1">Select Saved Customer</label>
                <select
                  value={invForm.customerId}
                  onChange={(e) => handleSelectCustomerInForm(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-slate-700 text-xs text-[#F8FAFC]"
                >
                  <option value="">-- Custom Buyer --</option>
                  {state.customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.state})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Customer Name *</label>
                <input
                  type="text"
                  value={invForm.customerName}
                  onChange={(e) => setInvForm({ ...invForm, customerName: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-slate-700 text-xs text-[#F8FAFC]"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Buyer State (Place of Supply)</label>
                <select
                  value={invForm.customerState}
                  onChange={(e) => setInvForm({ ...invForm, customerState: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-slate-700 text-xs text-[#F8FAFC]"
                >
                  {INDIAN_STATES.map((s) => (
                    <option key={s.code} value={s.name}>
                      {s.name} ({s.code})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-300 mb-1">Buyer Address</label>
                <input
                  type="text"
                  value={invForm.customerAddress}
                  onChange={(e) => setInvForm({ ...invForm, customerAddress: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-slate-700 text-xs text-[#F8FAFC]"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Buyer GSTIN (Optional)</label>
                <input
                  type="text"
                  maxLength={15}
                  value={invForm.customerGstin}
                  onChange={(e) => setInvForm({ ...invForm, customerGstin: e.target.value.toUpperCase() })}
                  placeholder="27AABCD4512K1Z8"
                  className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-slate-700 font-mono text-xs text-[#F8FAFC] uppercase"
                />
              </div>
            </div>

            {/* Line Items */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#F8FAFC]">Invoice Line Items</span>
                <button
                  type="button"
                  onClick={() =>
                    setInvForm((f) => ({
                      ...f,
                      items: [
                        ...f.items,
                        {
                          id: `li-${Date.now()}`,
                          name: '',
                          hsnCode: '',
                          quantity: 1,
                          unitPrice: 1000,
                          discountPercent: 0,
                          gstRate: 18,
                        },
                      ],
                    }))
                  }
                  className="text-xs font-semibold text-[#19C37D] hover:underline flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Item
                </button>
              </div>

              <div className="space-y-2">
                {invForm.items.map((item, idx) => (
                  <div
                    key={item.id}
                    className="grid grid-cols-12 gap-2 p-3 rounded-xl bg-[#111C2F] border border-slate-800 items-end"
                  >
                    <div className="col-span-12 sm:col-span-4">
                      <label className="block text-[11px] text-[#94A3B8] mb-1">Product / Service</label>
                      <select
                        value={item.productId || ''}
                        onChange={(e) => handleSelectProductForLine(idx, e.target.value)}
                        className="w-full px-2.5 py-1.5 mb-1.5 rounded-md bg-[#0B1220] border border-slate-700 text-xs text-[#38BDF8]"
                      >
                        <option value="">Quick-pick from catalog...</option>
                        {state.products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({p.gstRate}%)
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        placeholder="Item description"
                        value={item.name}
                        onChange={(e) => updateLineItem(idx, { name: e.target.value })}
                        className="w-full px-2.5 py-1.5 rounded-md bg-[#0B1220] border border-slate-700 text-xs text-[#F8FAFC]"
                      />
                    </div>
                    <div className="col-span-3 sm:col-span-1">
                      <label className="block text-[11px] text-[#94A3B8] mb-1">HSN</label>
                      <input
                        type="text"
                        value={item.hsnCode}
                        onChange={(e) => updateLineItem(idx, { hsnCode: e.target.value })}
                        className="w-full px-2 py-1.5 rounded-md bg-[#0B1220] border border-slate-700 font-mono text-xs text-[#F8FAFC]"
                      />
                    </div>
                    <div className="col-span-3 sm:col-span-1">
                      <label className="block text-[11px] text-[#94A3B8] mb-1">Qty</label>
                      <input
                        type="number"
                        min={1}
                        value={item.quantity}
                        onChange={(e) => updateLineItem(idx, { quantity: Math.max(1, Number(e.target.value)) })}
                        className="w-full px-2 py-1.5 rounded-md bg-[#0B1220] border border-slate-700 font-mono text-xs text-[#F8FAFC]"
                      />
                    </div>
                    <div className="col-span-6 sm:col-span-2">
                      <label className="block text-[11px] text-[#94A3B8] mb-1">Unit Price (₹)</label>
                      <input
                        type="number"
                        min={1}
                        value={item.unitPrice}
                        onChange={(e) => updateLineItem(idx, { unitPrice: Math.max(0, Number(e.target.value)) })}
                        className="w-full px-2 py-1.5 rounded-md bg-[#0B1220] border border-slate-700 font-mono text-xs text-[#F8FAFC]"
                      />
                    </div>
                    <div className="col-span-4 sm:col-span-1">
                      <label className="block text-[11px] text-[#94A3B8] mb-1">Disc %</label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={item.discountPercent}
                        onChange={(e) =>
                          updateLineItem(idx, { discountPercent: Math.min(100, Math.max(0, Number(e.target.value))) })
                        }
                        className="w-full px-2 py-1.5 rounded-md bg-[#0B1220] border border-slate-700 font-mono text-xs text-[#F8FAFC]"
                      />
                    </div>
                    <div className="col-span-5 sm:col-span-2">
                      <label className="block text-[11px] text-[#94A3B8] mb-1">GST Rate</label>
                      <select
                        value={item.gstRate}
                        onChange={(e) => updateLineItem(idx, { gstRate: Number(e.target.value) })}
                        className="w-full px-2 py-1.5 rounded-md bg-[#0B1220] border border-slate-700 text-xs text-[#F8FAFC]"
                      >
                        {GST_RATES.map((r) => (
                          <option key={r} value={r}>
                            {r}%
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="col-span-3 sm:col-span-1 flex justify-end">
                      <button
                        type="button"
                        disabled={invForm.items.length === 1}
                        onClick={() =>
                          setInvForm((f) => ({ ...f, items: f.items.filter((_, i) => i !== idx) }))
                        }
                        className="p-2 text-slate-400 hover:text-[#EF4444] disabled:opacity-30"
                        aria-label="Remove item"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Live GST Tax Summary */}
            <div className="p-4 rounded-xl bg-[#0B1220] border border-slate-800 flex flex-col sm:flex-row justify-between gap-4 text-xs">
              <div className="space-y-1">
                <p className="font-semibold text-[#38BDF8]">
                  Applied Supply Rule:{' '}
                  {liveTotals.isInterState
                    ? `Inter-State (${state.profile.state} → ${invForm.customerState}) — IGST`
                    : `Intra-State (${state.profile.state}) — CGST + SGST`}
                </p>
                <p className="text-[#94A3B8]">
                  Taxable Value: <span className="font-mono text-[#F8FAFC]">{formatINR(liveTotals.taxableValue, true)}</span>
                </p>
              </div>
              <div className="space-y-1 text-right font-mono tabular-nums">
                {liveTotals.isInterState ? (
                  <p className="text-[#38BDF8]">IGST: {formatINR(liveTotals.igst, true)}</p>
                ) : (
                  <>
                    <p className="text-[#38BDF8]">CGST: {formatINR(liveTotals.cgst, true)}</p>
                    <p className="text-[#38BDF8]">SGST: {formatINR(liveTotals.sgst, true)}</p>
                  </>
                )}
                <p className="text-base font-bold text-[#19C37D]">
                  Grand Total: {formatINR(liveTotals.grandTotal, true)}
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setInvModalOpen(false)}
                className="px-4 py-2 rounded-lg text-xs font-medium text-slate-300 bg-[#111C2F] border border-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-lg text-xs font-semibold bg-[#19C37D] hover:bg-[#15ad6e] text-[#0B1220]"
              >
                {editingInv ? 'Update Invoice' : 'Save GST Invoice'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteInvTarget)}
        title="Delete GST Invoice?"
        description={
          deleteInvTarget
            ? `Permanently delete invoice ${deleteInvTarget.invoiceNumber} for ${deleteInvTarget.customerName}?`
            : ''
        }
        confirmLabel="Delete Invoice"
        danger
        onCancel={() => setDeleteInvTarget(null)}
        onConfirm={() => {
          if (deleteInvTarget) deleteInvoice(deleteInvTarget.id);
          setDeleteInvTarget(null);
        }}
      />
    </div>
  );
};

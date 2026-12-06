import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  serverTimestamp,
  type FieldValue,
  type Timestamp,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type {
  BusinessProfile,
  Customer,
  ExpenseCategory,
  Invoice,
  LoanObligation,
  PaymentMethod,
  ProductItem,
  RecurringItem,
  SavedLoanScenario,
  Transaction,
} from '../types/finance';

export const firebaseApp = initializeApp(firebaseConfig);
export const db = getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(firebaseApp);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const rawMessage = error instanceof Error ? error.message : String(error);
  const isQuotaError =
    /quota|resource-exhausted|RESOURCE_EXHAUSTED/i.test(rawMessage);
  const friendlyMessage = isQuotaError
    ? 'Firestore daily free-tier quota exceeded. Your changes cannot be saved to the cloud right now; please try again after quota resets or switch to local Demo Mode.'
    : rawMessage;

  const errInfo: FirestoreErrorInfo = {
    error: friendlyMessage,
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData.map((provider) => ({
          providerId: provider.providerId,
          displayName: provider.displayName,
          email: provider.email,
          photoUrl: provider.photoURL,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

// ==================== PAYLOAD SANITIZERS FOR FIRESTORE RULES ====================

const VALID_CATEGORIES = new Set<ExpenseCategory>([
  'Inventory',
  'Rent',
  'Electricity',
  'Salaries',
  'Marketing',
  'Transportation',
  'Software',
  'Taxes',
  'Utilities',
  'Sales',
  'Other',
]);

const VALID_PAYMENT_METHODS = new Set<PaymentMethod>([
  'UPI',
  'NEFT/RTGS',
  'Bank Transfer',
  'Cash',
  'Cheque',
  'Card',
]);

function clampStr(val: string | undefined | null, max: number, fallback = ''): string {
  const s = (val ?? fallback).toString().trim();
  return s.slice(0, max);
}

function safeIsoDate(val: string | undefined, fallback = '2026-11-20'): string {
  if (val && /^\d{4}-\d{2}-\d{2}$/.test(val.trim())) {
    return val.trim();
  }
  return fallback;
}

export type TimestampField = Timestamp | FieldValue;

export function buildWorkspacePayload(
  uid: string,
  profile: BusinessProfile,
  onboarded: boolean,
  createdAt?: TimestampField
): Record<string, unknown> {
  return {
    ownerId: uid,
    businessName: clampStr(profile.businessName, 140, 'My Business') || 'My Business',
    ownerName: clampStr(profile.ownerName, 120, 'Business Owner') || 'Business Owner',
    category: clampStr(profile.category, 100),
    businessType: clampStr(profile.businessType, 60),
    gstRegistered: Boolean(profile.gstRegistered),
    gstin: clampStr(profile.gstin, 15).toUpperCase(),
    address: clampStr(profile.address, 300),
    city: clampStr(profile.city, 80),
    state: clampStr(profile.state, 60, 'Maharashtra') || 'Maharashtra',
    stateCode: clampStr(profile.stateCode, 4, '27'),
    phone: clampStr(profile.phone, 30),
    email: clampStr(profile.email, 160),
    monthlyRevenueRange: clampStr(profile.monthlyRevenueRange, 80),
    monthlyExpenseEstimate: Math.max(0, Number(profile.monthlyExpenseEstimate) || 0),
    financialGoals: (profile.financialGoals || [])
      .slice(0, 10)
      .map((g) => clampStr(g, 140))
      .filter(Boolean),
    bankName: clampStr(profile.bankName, 120),
    accountNumber: clampStr(profile.accountNumber, 40),
    ifscCode: clampStr(profile.ifscCode, 20).toUpperCase(),
    upiId: clampStr(profile.upiId, 100),
    openingCashBalance: Number.isFinite(Number(profile.openingCashBalance))
      ? Number(profile.openingCashBalance)
      : 0,
    isDemo: Boolean(profile.isDemo),
    onboarded: Boolean(onboarded),
    createdAt: createdAt ?? serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

export function buildTransactionPayload(
  uid: string,
  tx: Omit<Transaction, 'id'>,
  createdAt?: TimestampField
): Record<string, unknown> {
  const category: ExpenseCategory = VALID_CATEGORIES.has(tx.category)
    ? tx.category
    : tx.type === 'income'
    ? 'Sales'
    : 'Other';
  const paymentMethod: PaymentMethod = VALID_PAYMENT_METHODS.has(tx.paymentMethod)
    ? tx.paymentMethod
    : 'Bank Transfer';

  const payload: Record<string, unknown> = {
    ownerId: uid,
    date: safeIsoDate(tx.date),
    description: clampStr(tx.description, 240, 'Transaction') || 'Transaction',
    amount: Math.min(1_000_000_000, Math.max(1, Math.round(Number(tx.amount) || 1))),
    type: tx.type === 'income' ? 'income' : 'expense',
    category,
    paymentMethod,
    isRecurring: Boolean(tx.isRecurring),
    createdAt: createdAt ?? serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (tx.notes && tx.notes.trim()) {
    payload.notes = clampStr(tx.notes, 300);
  }
  if (tx.invoiceId && tx.invoiceId.trim()) {
    payload.invoiceId = clampStr(tx.invoiceId, 128);
  }
  return payload;
}

export function buildInvoicePayload(
  uid: string,
  inv: Omit<Invoice, 'id'>,
  createdAt?: TimestampField
): Record<string, unknown> {
  const items = (inv.items || []).slice(0, 50).map((it) => ({
    id: clampStr(it.id, 64, `li-${Date.now()}`),
    ...(it.productId ? { productId: clampStr(it.productId, 128) } : {}),
    name: clampStr(it.name, 180, 'Item') || 'Item',
    hsnCode: clampStr(it.hsnCode, 20),
    quantity: Math.max(1, Number(it.quantity) || 1),
    unitPrice: Math.max(0, Number(it.unitPrice) || 0),
    discountPercent: Math.max(0, Math.min(100, Number(it.discountPercent) || 0)),
    gstRate: Math.max(0, Math.min(28, Number(it.gstRate) || 0)),
  }));

  const payload: Record<string, unknown> = {
    ownerId: uid,
    invoiceNumber: clampStr(inv.invoiceNumber, 60, 'INV/001') || 'INV/001',
    customerId: clampStr(inv.customerId, 128, 'custom') || 'custom',
    customerName: clampStr(inv.customerName, 160, 'Customer') || 'Customer',
    customerAddress: clampStr(inv.customerAddress, 300),
    customerState: clampStr(inv.customerState, 60, 'Maharashtra') || 'Maharashtra',
    issueDate: safeIsoDate(inv.issueDate),
    dueDate: safeIsoDate(inv.dueDate),
    status: ['Paid', 'Pending', 'Overdue', 'Draft'].includes(inv.status) ? inv.status : 'Pending',
    items:
      items.length > 0
        ? items
        : [
            {
              id: 'li-1',
              name: 'Item',
              hsnCode: '',
              quantity: 1,
              unitPrice: 1,
              discountPercent: 0,
              gstRate: 18,
            },
          ],
    createdAt: createdAt ?? serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (inv.customerGstin && inv.customerGstin.trim()) {
    payload.customerGstin = clampStr(inv.customerGstin, 15).toUpperCase();
  }
  if (inv.notes && inv.notes.trim()) {
    payload.notes = clampStr(inv.notes, 400);
  }
  if (inv.paymentTerms && inv.paymentTerms.trim()) {
    payload.paymentTerms = clampStr(inv.paymentTerms, 100);
  }
  if (inv.paidDate && /^\d{4}-\d{2}-\d{2}$/.test(inv.paidDate.trim())) {
    payload.paidDate = inv.paidDate.trim();
  }
  return payload;
}

export function buildCustomerPayload(
  uid: string,
  c: Omit<Customer, 'id'>,
  createdAt?: TimestampField
): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    ownerId: uid,
    name: clampStr(c.name, 160, 'Customer') || 'Customer',
    contactPerson: clampStr(c.contactPerson, 120),
    phone: clampStr(c.phone, 30),
    email: clampStr(c.email, 160),
    address: clampStr(c.address, 300),
    state: clampStr(c.state, 60, 'Maharashtra') || 'Maharashtra',
    stateCode: clampStr(c.stateCode, 4, '27'),
    createdAt: createdAt ?? serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (c.gstin && c.gstin.trim()) {
    payload.gstin = clampStr(c.gstin, 15).toUpperCase();
  }
  return payload;
}

export function buildProductPayload(
  uid: string,
  p: Omit<ProductItem, 'id'>,
  createdAt?: TimestampField
): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    ownerId: uid,
    name: clampStr(p.name, 180, 'Product') || 'Product',
    hsnCode: clampStr(p.hsnCode, 20),
    unit: clampStr(p.unit, 30, 'Unit'),
    unitPrice: Math.min(100_000_000, Math.max(1, Number(p.unitPrice) || 1)),
    gstRate: Math.max(0, Math.min(28, Number(p.gstRate) || 0)),
    createdAt: createdAt ?? serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (p.description && p.description.trim()) {
    payload.description = clampStr(p.description, 300);
  }
  return payload;
}

export function buildRecurringPayload(
  uid: string,
  r: Omit<RecurringItem, 'id'>,
  createdAt?: TimestampField
): Record<string, unknown> {
  const category: ExpenseCategory = VALID_CATEGORIES.has(r.category) ? r.category : 'Other';
  return {
    ownerId: uid,
    title: clampStr(r.title, 160, 'Recurring Bill') || 'Recurring Bill',
    type: r.type === 'income' ? 'income' : 'expense',
    category,
    amount: Math.min(1_000_000_000, Math.max(1, Math.round(Number(r.amount) || 1))),
    dayOfMonth: Math.max(1, Math.min(31, Math.round(Number(r.dayOfMonth) || 1))),
    active: Boolean(r.active),
    createdAt: createdAt ?? serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

export function buildLoanPayload(
  uid: string,
  l: Omit<LoanObligation, 'id'>,
  createdAt?: TimestampField
): Record<string, unknown> {
  return {
    ownerId: uid,
    lender: clampStr(l.lender, 140, 'Bank') || 'Bank',
    loanType: clampStr(l.loanType, 100, 'Business Loan') || 'Business Loan',
    principal: Math.max(0, Number(l.principal) || 0),
    annualRate: Math.max(0, Math.min(50, Number(l.annualRate) || 0)),
    tenureMonths: Math.max(1, Math.min(360, Math.round(Number(l.tenureMonths) || 12))),
    monthlyEmi: Math.max(0, Math.round(Number(l.monthlyEmi) || 0)),
    remainingMonths: Math.max(0, Math.round(Number(l.remainingMonths) || 0)),
    nextDueDate: safeIsoDate(l.nextDueDate),
    createdAt: createdAt ?? serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

export function buildScenarioPayload(
  uid: string,
  s: Omit<SavedLoanScenario, 'id'>,
  createdAt?: TimestampField
): Record<string, unknown> {
  return {
    ownerId: uid,
    name: clampStr(s.name, 140, 'Loan Scenario') || 'Loan Scenario',
    loanType: clampStr(s.loanType, 100, 'Working Capital') || 'Working Capital',
    amount: Math.max(0, Number(s.amount) || 0),
    annualRate: Math.max(0, Math.min(50, Number(s.annualRate) || 0)),
    tenureMonths: Math.max(1, Math.min(360, Math.round(Number(s.tenureMonths) || 12))),
    frequency: s.frequency === 'quarterly' ? 'quarterly' : 'monthly',
    prepaymentAmount: Math.max(0, Number(s.prepaymentAmount) || 0),
    monthlyEmi: Math.max(0, Math.round(Number(s.monthlyEmi) || 0)),
    totalInterest: Math.max(0, Math.round(Number(s.totalInterest) || 0)),
    totalRepayment: Math.max(0, Math.round(Number(s.totalRepayment) || 0)),
    createdAt: createdAt ?? serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

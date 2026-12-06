export type PageKey =
  | 'landing'
  | 'onboarding'
  | 'dashboard'
  | 'transactions'
  | 'invoices'
  | 'cashflow'
  | 'expenses'
  | 'loans'
  | 'advisor'
  | 'health'
  | 'reports'
  | 'settings';

export type DateFilterKey = 'week' | 'month' | 'quarter' | 'half_year' | 'year';

export type TransactionType = 'income' | 'expense';

export type ExpenseCategory =
  | 'Inventory'
  | 'Rent'
  | 'Electricity'
  | 'Salaries'
  | 'Marketing'
  | 'Transportation'
  | 'Software'
  | 'Taxes'
  | 'Utilities'
  | 'Sales'
  | 'Other';

export type PaymentMethod = 'UPI' | 'NEFT/RTGS' | 'Bank Transfer' | 'Cash' | 'Cheque' | 'Card';

export interface BusinessProfile {
  businessName: string;
  ownerName: string;
  category: string;
  businessType: string;
  gstRegistered: boolean;
  gstin: string;
  address: string;
  city: string;
  state: string;
  stateCode: string;
  phone: string;
  email: string;
  monthlyRevenueRange: string;
  monthlyExpenseEstimate: number;
  financialGoals: string[];
  bankName: string;
  accountNumber: string;
  ifscCode: string;
  upiId: string;
  openingCashBalance: number;
  isDemo: boolean;
}

export interface Transaction {
  id: string;
  date: string; // YYYY-MM-DD
  description: string;
  amount: number;
  type: TransactionType;
  category: ExpenseCategory;
  paymentMethod: PaymentMethod;
  notes?: string;
  isRecurring?: boolean;
  invoiceId?: string;
}

export interface Customer {
  id: string;
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  address: string;
  state: string;
  stateCode: string;
  gstin?: string;
}

export interface ProductItem {
  id: string;
  name: string;
  hsnCode: string;
  unit: string;
  unitPrice: number;
  gstRate: number; // 0, 5, 12, 18, 28
  description?: string;
}

export interface InvoiceLineItem {
  id: string;
  productId?: string;
  name: string;
  hsnCode: string;
  quantity: number;
  unitPrice: number;
  discountPercent: number;
  gstRate: number;
}

export type InvoiceStatus = 'Paid' | 'Pending' | 'Overdue' | 'Draft';

export interface Invoice {
  id: string;
  invoiceNumber: string;
  customerId: string;
  customerName: string;
  customerAddress: string;
  customerGstin?: string;
  customerState: string;
  issueDate: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD
  status: InvoiceStatus;
  items: InvoiceLineItem[];
  notes?: string;
  paymentTerms?: string;
  paidDate?: string;
}

export interface InvoiceTotals {
  subtotal: number;
  totalDiscount: number;
  taxableValue: number;
  isInterState: boolean;
  cgst: number;
  sgst: number;
  igst: number;
  totalTax: number;
  grandTotal: number;
}

export interface RecurringItem {
  id: string;
  title: string;
  type: TransactionType;
  category: ExpenseCategory;
  amount: number;
  dayOfMonth: number;
  active: boolean;
}

export interface LoanObligation {
  id: string;
  lender: string;
  loanType: string;
  principal: number;
  annualRate: number;
  tenureMonths: number;
  monthlyEmi: number;
  remainingMonths: number;
  nextDueDate: string;
}

export interface SavedLoanScenario {
  id: string;
  name: string;
  loanType: string;
  amount: number;
  annualRate: number;
  tenureMonths: number;
  frequency: 'monthly' | 'quarterly';
  prepaymentAmount: number;
  monthlyEmi: number;
  totalInterest: number;
  totalRepayment: number;
}

export type CashFlowScenarioKey = 'optimistic' | 'expected' | 'conservative';

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant: 'success' | 'error' | 'warning' | 'info';
}

export interface AppState {
  profile: BusinessProfile;
  transactions: Transaction[];
  customers: Customer[];
  products: ProductItem[];
  invoices: Invoice[];
  recurringItems: RecurringItem[];
  loans: LoanObligation[];
  savedLoanScenarios: SavedLoanScenario[];
  onboarded: boolean;
}

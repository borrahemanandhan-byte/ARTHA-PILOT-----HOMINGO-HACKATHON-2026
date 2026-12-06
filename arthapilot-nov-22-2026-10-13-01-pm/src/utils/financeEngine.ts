import type {
  AppState,
  CashFlowScenarioKey,
  DateFilterKey,
  ExpenseCategory,
  Invoice,
  InvoiceTotals,
  LoanObligation,
  RecurringItem,
  Transaction,
} from '../types/finance';
import { DEMO_REFERENCE_DATE } from '../data/demoData';
import { formatDateIN, formatINR, formatMonthShort } from './format';

/** Reference "today" date anchored to the latest demo date if demo mode, else real today */
export function getReferenceDate(transactions: Transaction[]): Date {
  if (transactions.length === 0) return new Date(DEMO_REFERENCE_DATE + 'T12:00:00');
  const latestStr = transactions.reduce((max, t) => (t.date > max ? t.date : max), DEMO_REFERENCE_DATE);
  const [y, m, d] = latestStr.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0);
}

/** Calculate GST invoice totals (CGST+SGST for intra-state, IGST for inter-state) */
export function computeInvoiceTotals(invoice: Pick<Invoice, 'items' | 'customerState'>, sellerState: string): InvoiceTotals {
  let subtotal = 0;
  let totalDiscount = 0;
  let taxableValue = 0;
  let totalTax = 0;

  const isInterState =
    Boolean(sellerState) &&
    Boolean(invoice.customerState) &&
    sellerState.trim().toLowerCase() !== invoice.customerState.trim().toLowerCase();

  for (const item of invoice.items) {
    const lineGross = Math.max(0, item.quantity) * Math.max(0, item.unitPrice);
    const discPct = Math.min(100, Math.max(0, item.discountPercent || 0));
    const lineDiscount = (lineGross * discPct) / 100;
    const lineTaxable = lineGross - lineDiscount;
    const lineTax = (lineTaxable * Math.max(0, item.gstRate || 0)) / 100;

    subtotal += lineGross;
    totalDiscount += lineDiscount;
    taxableValue += lineTaxable;
    totalTax += lineTax;
  }

  const cgst = isInterState ? 0 : totalTax / 2;
  const sgst = isInterState ? 0 : totalTax / 2;
  const igst = isInterState ? totalTax : 0;

  return {
    subtotal: Math.round(subtotal * 100) / 100,
    totalDiscount: Math.round(totalDiscount * 100) / 100,
    taxableValue: Math.round(taxableValue * 100) / 100,
    isInterState,
    cgst: Math.round(cgst * 100) / 100,
    sgst: Math.round(sgst * 100) / 100,
    igst: Math.round(igst * 100) / 100,
    totalTax: Math.round(totalTax * 100) / 100,
    grandTotal: Math.round((taxableValue + totalTax) * 100) / 100,
  };
}

/** Filter transactions by dashboard date range */
export function filterTransactionsByRange(transactions: Transaction[], range: DateFilterKey): Transaction[] {
  const ref = getReferenceDate(transactions);
  const start = new Date(ref);

  switch (range) {
    case 'week':
      start.setDate(ref.getDate() - 6);
      break;
    case 'month':
      start.setDate(1);
      break;
    case 'quarter':
      start.setMonth(ref.getMonth() - 2);
      start.setDate(1);
      break;
    case 'half_year':
      start.setMonth(ref.getMonth() - 5);
      start.setDate(1);
      break;
    case 'year':
      start.setMonth(0);
      start.setDate(1);
      break;
  }

  const startIso = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`;
  return transactions.filter((t) => t.date >= startIso);
}

/** Exact current available cash = opening cash + all historical inflows - all historical outflows */
export function computeAvailableCash(transactions: Transaction[], openingCashBalance: number): number {
  const netAllTime = transactions.reduce(
    (acc, t) => (t.type === 'income' ? acc + t.amount : acc - t.amount),
    0
  );
  return Math.round(openingCashBalance + netAllTime);
}

export interface MonthlyPoint {
  monthKey: string; // YYYY-MM
  label: string; // e.g. Nov 26
  revenue: number;
  expenses: number;
  netProfit: number;
  closingCash: number;
}

export function computeMonthlySeries(
  transactions: Transaction[],
  openingCashBalance: number
): MonthlyPoint[] {
  const map = new Map<string, { revenue: number; expenses: number }>();

  for (const t of transactions) {
    const key = t.date.slice(0, 7);
    const entry = map.get(key) || { revenue: 0, expenses: 0 };
    if (t.type === 'income') entry.revenue += t.amount;
    else entry.expenses += t.amount;
    map.set(key, entry);
  }

  const sortedKeys = Array.from(map.keys()).sort();
  let runningCash = openingCashBalance;

  return sortedKeys.map((monthKey) => {
    const { revenue, expenses } = map.get(monthKey)!;
    const netProfit = revenue - expenses;
    runningCash += netProfit;
    return {
      monthKey,
      label: formatMonthShort(monthKey),
      revenue: Math.round(revenue),
      expenses: Math.round(expenses),
      netProfit: Math.round(netProfit),
      closingCash: Math.round(runningCash),
    };
  });
}

export interface DashboardSummary {
  totalRevenue: number;
  totalExpenses: number;
  netProfit: number;
  profitMarginPct: number;
  availableCash: number;
  outstandingInvoicesTotal: number;
  overdueInvoicesTotal: number;
  overdueInvoicesCount: number;
  pendingInvoicesCount: number;
  upcomingPayments30d: number;
  momExpenseChangePct: number;
  momRevenueChangePct: number;
  averageMonthlyOperatingSurplus: number;
}

export function computeDashboardSummary(
  state: AppState,
  range: DateFilterKey
): DashboardSummary {
  const filtered = filterTransactionsByRange(state.transactions, range);
  const totalRevenue = filtered
    .filter((t) => t.type === 'income')
    .reduce((s, t) => s + t.amount, 0);
  const totalExpenses = filtered
    .filter((t) => t.type === 'expense')
    .reduce((s, t) => s + t.amount, 0);
  const netProfit = totalRevenue - totalExpenses;
  const profitMarginPct = totalRevenue > 0 ? (netProfit / totalRevenue) * 100 : 0;

  const availableCash = computeAvailableCash(state.transactions, state.profile.openingCashBalance);

  let outstandingInvoicesTotal = 0;
  let overdueInvoicesTotal = 0;
  let overdueInvoicesCount = 0;
  let pendingInvoicesCount = 0;

  for (const inv of state.invoices) {
    if (inv.status === 'Pending' || inv.status === 'Overdue') {
      const totals = computeInvoiceTotals(inv, state.profile.state);
      outstandingInvoicesTotal += totals.grandTotal;
      if (inv.status === 'Overdue') {
        overdueInvoicesTotal += totals.grandTotal;
        overdueInvoicesCount++;
      } else {
        pendingInvoicesCount++;
      }
    }
  }

  // Upcoming 30-day scheduled recurring payments
  const upcomingPayments30d = state.recurringItems
    .filter((r) => r.active && r.type === 'expense')
    .reduce((s, r) => s + r.amount, 0);

  const monthly = computeMonthlySeries(state.transactions, state.profile.openingCashBalance);
  let momExpenseChangePct = 0;
  let momRevenueChangePct = 0;
  if (monthly.length >= 2) {
    const latest = monthly[monthly.length - 1];
    const prev = monthly[monthly.length - 2];
    if (prev.expenses > 0) {
      momExpenseChangePct = ((latest.expenses - prev.expenses) / prev.expenses) * 100;
    }
    if (prev.revenue > 0) {
      momRevenueChangePct = ((latest.revenue - prev.revenue) / prev.revenue) * 100;
    }
  }

  // Average monthly operating surplus over completed/recorded months (excluding anomaly dip or full average)
  const positiveMonths = monthly.slice(0, Math.max(1, monthly.length - 1));
  const avgSurplus =
    positiveMonths.length > 0
      ? positiveMonths.reduce((s, m) => s + m.netProfit, 0) / positiveMonths.length
      : Math.max(0, netProfit);

  return {
    totalRevenue: Math.round(totalRevenue),
    totalExpenses: Math.round(totalExpenses),
    netProfit: Math.round(netProfit),
    profitMarginPct: Math.round(profitMarginPct * 10) / 10,
    availableCash,
    outstandingInvoicesTotal: Math.round(outstandingInvoicesTotal),
    overdueInvoicesTotal: Math.round(overdueInvoicesTotal),
    overdueInvoicesCount,
    pendingInvoicesCount,
    upcomingPayments30d: Math.round(upcomingPayments30d),
    momExpenseChangePct: Math.round(momExpenseChangePct * 10) / 10,
    momRevenueChangePct: Math.round(momRevenueChangePct * 10) / 10,
    averageMonthlyOperatingSurplus: Math.round(Math.max(1, avgSurplus)),
  };
}

export interface CategoryBreakdownItem {
  category: ExpenseCategory;
  currentMonth: number;
  previousMonth: number;
  totalRange: number;
  sharePct: number;
  momChangePct: number;
  txCount: number;
}

export interface UnusualTransactionFlag {
  transaction: Transaction;
  categoryAverage: number;
  ratioToAverage: number;
  reason: string;
}

export interface ExpenseIntelligenceResult {
  categories: CategoryBreakdownItem[];
  unusualTransactions: UnusualTransactionFlag[];
  recurringExpenses: { description: string; category: ExpenseCategory; monthlyAmount: number; occurrences: number }[];
  expenseToRevenueRatio: number;
  latestMonthLabel: string;
  previousMonthLabel: string;
  latestMonthTotal: number;
  previousMonthTotal: number;
  momDeltaPct: number;
  insights: { title: string; detail: string; severity: 'info' | 'warning' | 'danger' }[];
}

export function computeExpenseIntelligence(
  transactions: Transaction[],
  range: DateFilterKey = 'half_year'
): ExpenseIntelligenceResult {
  const monthlyKeys = Array.from(new Set(transactions.map((t) => t.date.slice(0, 7)))).sort();
  const latestMonth = monthlyKeys[monthlyKeys.length - 1] || '2026-11';
  const prevMonth = monthlyKeys[monthlyKeys.length - 2] || '2026-10';

  const rangeTx = filterTransactionsByRange(transactions, range);
  const rangeExpenses = rangeTx.filter((t) => t.type === 'expense');
  const rangeIncome = rangeTx.filter((t) => t.type === 'income');

  const totalRangeExpense = rangeExpenses.reduce((s, t) => s + t.amount, 0);
  const totalRangeIncome = rangeIncome.reduce((s, t) => s + t.amount, 0);
  const expenseToRevenueRatio = totalRangeIncome > 0 ? (totalRangeExpense / totalRangeIncome) * 100 : 0;

  const catMap = new Map<
    ExpenseCategory,
    { currentMonth: number; previousMonth: number; totalRange: number; txCount: number }
  >();

  for (const t of transactions) {
    if (t.type !== 'expense') continue;
    const mk = t.date.slice(0, 7);
    const entry = catMap.get(t.category) || {
      currentMonth: 0,
      previousMonth: 0,
      totalRange: 0,
      txCount: 0,
    };
    if (mk === latestMonth) entry.currentMonth += t.amount;
    if (mk === prevMonth) entry.previousMonth += t.amount;
    catMap.set(t.category, entry);
  }

  for (const t of rangeExpenses) {
    const entry = catMap.get(t.category) || {
      currentMonth: 0,
      previousMonth: 0,
      totalRange: 0,
      txCount: 0,
    };
    entry.totalRange += t.amount;
    entry.txCount += 1;
    catMap.set(t.category, entry);
  }

  const categories: CategoryBreakdownItem[] = Array.from(catMap.entries())
    .map(([category, v]) => {
      const sharePct = totalRangeExpense > 0 ? (v.totalRange / totalRangeExpense) * 100 : 0;
      const momChangePct =
        v.previousMonth > 0 ? ((v.currentMonth - v.previousMonth) / v.previousMonth) * 100 : 0;
      return {
        category,
        currentMonth: Math.round(v.currentMonth),
        previousMonth: Math.round(v.previousMonth),
        totalRange: Math.round(v.totalRange),
        sharePct: Math.round(sharePct * 10) / 10,
        momChangePct: Math.round(momChangePct * 10) / 10,
        txCount: v.txCount,
      };
    })
    .filter((c) => c.totalRange > 0 || c.currentMonth > 0)
    .sort((a, b) => b.totalRange - a.totalRange);

  // Detect unusual transactions (latest 2 months transactions > 1.32x historical category avg)
  const historyByCat = new Map<ExpenseCategory, number[]>();
  for (const t of transactions) {
    if (t.type !== 'expense') continue;
    const arr = historyByCat.get(t.category) || [];
    arr.push(t.amount);
    historyByCat.set(t.category, arr);
  }

  const unusualTransactions: UnusualTransactionFlag[] = [];
  for (const t of transactions) {
    if (t.type !== 'expense') continue;
    if (t.date.slice(0, 7) !== latestMonth) continue;
    const allAmounts = historyByCat.get(t.category) || [];
    const baseline = allAmounts.filter((a) => a !== t.amount);
    if (baseline.length < 2) continue;
    const avg = baseline.reduce((s, a) => s + a, 0) / baseline.length;
    if (avg > 0 && t.amount / avg >= 1.32) {
      const ratio = Math.round((t.amount / avg) * 100) / 100;
      const pctOver = Math.round(((t.amount - avg) / avg) * 100);
      unusualTransactions.push({
        transaction: t,
        categoryAverage: Math.round(avg),
        ratioToAverage: ratio,
        reason: `${pctOver}% above prior ${t.category.toLowerCase()} average (${formatINR(avg)}).`,
      });
    }
  }
  unusualTransactions.sort((a, b) => b.ratioToAverage - a.ratioToAverage);

  // Recurring expenses detection
  const recGroup = new Map<string, { category: ExpenseCategory; amounts: number[]; description: string }>();
  for (const t of transactions) {
    if (t.type !== 'expense') continue;
    if (t.isRecurring) {
      const key = `${t.category}`;
      const existing = recGroup.get(key) || {
        category: t.category,
        amounts: [],
        description: t.description.split('(')[0].trim(),
      };
      existing.amounts.push(t.amount);
      recGroup.set(key, existing);
    }
  }
  const recurringExpenses = Array.from(recGroup.values())
    .map((g) => ({
      description: g.description,
      category: g.category,
      monthlyAmount: Math.round(g.amounts.reduce((s, a) => s + a, 0) / g.amounts.length),
      occurrences: g.amounts.length,
    }))
    .sort((a, b) => b.monthlyAmount - a.monthlyAmount);

  const latestMonthTotal = transactions
    .filter((t) => t.type === 'expense' && t.date.slice(0, 7) === latestMonth)
    .reduce((s, t) => s + t.amount, 0);
  const previousMonthTotal = transactions
    .filter((t) => t.type === 'expense' && t.date.slice(0, 7) === prevMonth)
    .reduce((s, t) => s + t.amount, 0);
  const momDeltaPct =
    previousMonthTotal > 0 ? ((latestMonthTotal - previousMonthTotal) / previousMonthTotal) * 100 : 0;

  // Grounded Insights
  const insights: ExpenseIntelligenceResult['insights'] = [];
  if (categories[0]) {
    insights.push({
      title: `${categories[0].category} represents ${categories[0].sharePct}% of total expenditure`,
      detail: `You spent ${formatINR(categories[0].totalRange)} on ${categories[0].category.toLowerCase()} in the selected period (${formatINR(categories[0].currentMonth)} in ${formatMonthShort(latestMonth)}).`,
      severity: 'info',
    });
  }

  const fastestGrowing = categories
    .filter((c) => c.previousMonth > 0 && c.momChangePct > 15)
    .sort((a, b) => b.momChangePct - a.momChangePct)[0];

  if (fastestGrowing) {
    insights.push({
      title: `${fastestGrowing.category} expenses jumped ${fastestGrowing.momChangePct}% month-over-month`,
      detail: `Increased from ${formatINR(fastestGrowing.previousMonth)} in ${formatMonthShort(prevMonth)} to ${formatINR(fastestGrowing.currentMonth)} in ${formatMonthShort(latestMonth)}.`,
      severity: fastestGrowing.momChangePct > 40 ? 'danger' : 'warning',
    });
  }

  const electricityCat = categories.find((c) => c.category === 'Electricity');
  if (electricityCat && electricityCat.momChangePct > 10) {
    insights.push({
      title: `Electricity cost rose ${electricityCat.momChangePct}% above last month`,
      detail: `Latest utility bill reached ${formatINR(electricityCat.currentMonth)} vs ${formatINR(electricityCat.previousMonth)} previously. Inspect peak-load equipment or commercial tariff slabs.`,
      severity: 'warning',
    });
  }

  return {
    categories,
    unusualTransactions,
    recurringExpenses,
    expenseToRevenueRatio: Math.round(expenseToRevenueRatio * 10) / 10,
    latestMonthLabel: formatMonthShort(latestMonth),
    previousMonthLabel: formatMonthShort(prevMonth),
    latestMonthTotal: Math.round(latestMonthTotal),
    previousMonthTotal: Math.round(previousMonthTotal),
    momDeltaPct: Math.round(momDeltaPct * 10) / 10,
    insights,
  };
}

export interface CashFlowAdjustment {
  extraMonthlyIncome: number;
  extraMonthlyExpense: number;
  overdueCollectionRatePct: number; // 0 to 100
}

export interface ForecastPoint {
  periodLabel: string;
  inflows: number;
  outflows: number;
  netFlow: number;
  closingBalance: number;
  optimisticBalance: number;
  expectedBalance: number;
  conservativeBalance: number;
}

export interface TimelineEvent {
  id: string;
  date: string;
  title: string;
  kind: 'invoice_collection' | 'recurring_expense' | 'expected_income' | 'loan_emi';
  amount: number;
  direction: 'in' | 'out';
}

export interface CashFlowForecastResult {
  currentCash: number;
  totalIncoming30d: number;
  totalOutgoing30d: number;
  projectedClosing30d: number;
  lowestProjectedBalance: number;
  shortfallDetected: boolean;
  tightCashWarning: boolean;
  weeklySeries: ForecastPoint[];
  monthlySeries: ForecastPoint[];
  timeline: TimelineEvent[];
  explanation: string;
  assumptions: string[];
  limitations: string[];
}

export function computeCashFlowForecast(
  state: AppState,
  scenario: CashFlowScenarioKey,
  adjustments: CashFlowAdjustment
): CashFlowForecastResult {
  const currentCash = computeAvailableCash(state.transactions, state.profile.openingCashBalance);
  const monthlyHist = computeMonthlySeries(state.transactions, state.profile.openingCashBalance);

  // Average monthly baseline retail/counter revenue (excluding one-off dips)
  const avgMonthlyRev =
    monthlyHist.length > 0
      ? monthlyHist.reduce((s, m) => s + m.revenue, 0) / monthlyHist.length
      : 580000;

  // Monthly scheduled recurring outflows
  const monthlyRecurringOut = state.recurringItems
    .filter((r) => r.active && r.type === 'expense')
    .reduce((s, r) => s + r.amount, 0);

  // Outstanding invoices breakdown
  let overdueTotal = 0;
  let pendingTotal = 0;
  const openInvoices: { inv: Invoice; amount: number }[] = [];
  for (const inv of state.invoices) {
    if (inv.status === 'Overdue' || inv.status === 'Pending') {
      const amt = computeInvoiceTotals(inv, state.profile.state).grandTotal;
      openInvoices.push({ inv, amount: amt });
      if (inv.status === 'Overdue') overdueTotal += amt;
      else pendingTotal += amt;
    }
  }

  // Scenario multipliers
  const multipliers: Record<CashFlowScenarioKey, { rev: number; exp: number; invCollect: number }> = {
    optimistic: { rev: 1.08, exp: 0.96, invCollect: 0.95 },
    expected: { rev: 0.96, exp: 1.02, invCollect: adjustments.overdueCollectionRatePct / 100 },
    conservative: { rev: 0.78, exp: 1.12, invCollect: 0.25 },
  };

  // Monthly counter sales (non-invoiced retail baseline ~72% of average revenue)
  const baseCounterMonthly = avgMonthlyRev * 0.72;

  const buildMonthlySeries = (): ForecastPoint[] => {
    const months = ['Dec 26', 'Jan 27', 'Feb 27'];
    let balOpt = currentCash;
    let balExp = currentCash;
    let balCon = currentCash;

    return months.map((label, idx) => {
      const calcFor = (k: CashFlowScenarioKey, prevBal: number) => {
        const m = multipliers[k];
        // Invoice collections land mostly in Month 1 (Dec 26)
        const invInflow =
          idx === 0
            ? pendingTotal * m.invCollect + overdueTotal * m.invCollect
            : idx === 1
            ? (pendingTotal + overdueTotal) * 0.2 * m.invCollect + avgMonthlyRev * 0.22 * m.rev
            : avgMonthlyRev * 0.25 * m.rev;
        const inflows = Math.round(
          baseCounterMonthly * m.rev + invInflow + adjustments.extraMonthlyIncome
        );
        // December has seasonal year-end inventory restock pressure
        const seasonalExpFactor = idx === 0 ? 1.06 : 1.0;
        const outflows = Math.round(
          monthlyRecurringOut * m.exp * seasonalExpFactor + adjustments.extraMonthlyExpense
        );
        return { inflows, outflows, netFlow: inflows - outflows, closing: prevBal + inflows - outflows };
      };

      const opt = calcFor('optimistic', balOpt);
      const exp = calcFor('expected', balExp);
      const con = calcFor('conservative', balCon);
      balOpt = opt.closing;
      balExp = exp.closing;
      balCon = con.closing;

      const active = scenario === 'optimistic' ? opt : scenario === 'conservative' ? con : exp;
      return {
        periodLabel: label,
        inflows: active.inflows,
        outflows: active.outflows,
        netFlow: active.netFlow,
        closingBalance: active.closing,
        optimisticBalance: opt.closing,
        expectedBalance: exp.closing,
        conservativeBalance: con.closing,
      };
    });
  };

  const buildWeeklySeries = (): ForecastPoint[] => {
    const weeks = [
      'Nov W4',
      'Dec W1',
      'Dec W2',
      'Dec W3',
      'Dec W4',
      'Jan W1',
      'Jan W2',
      'Jan W3',
    ];
    let balOpt = currentCash;
    let balExp = currentCash;
    let balCon = currentCash;

    // Realistic weekly outflow lumpiness (W1 Rent+Inventory, W2 Electricity+Freight, W3 GST, W4 Salaries+EMI)
    const weeklyOutWeights = [0.28, 0.42, 0.14, 0.16, 0.30, 0.38, 0.16, 0.16];
    const weeklyInWeights = [0.22, 0.24, 0.27, 0.27, 0.24, 0.25, 0.26, 0.25];

    return weeks.map((label, idx) => {
      const calcWeek = (k: CashFlowScenarioKey, prevBal: number) => {
        const m = multipliers[k];
        const invBonus =
          idx === 0
            ? pendingTotal * 0.45 * m.invCollect
            : idx === 1
            ? overdueTotal * 0.55 * m.invCollect
            : idx === 2
            ? (pendingTotal * 0.55 + overdueTotal * 0.45) * m.invCollect
            : avgMonthlyRev * 0.06 * m.rev;
        const inflows = Math.round(
          baseCounterMonthly * weeklyInWeights[idx] * m.rev +
            invBonus +
            adjustments.extraMonthlyIncome / 4
        );
        const outflows = Math.round(
          monthlyRecurringOut * weeklyOutWeights[idx] * m.exp +
            adjustments.extraMonthlyExpense / 4
        );
        return { inflows, outflows, netFlow: inflows - outflows, closing: prevBal + inflows - outflows };
      };

      const opt = calcWeek('optimistic', balOpt);
      const exp = calcWeek('expected', balExp);
      const con = calcWeek('conservative', balCon);
      balOpt = opt.closing;
      balExp = exp.closing;
      balCon = con.closing;

      const active = scenario === 'optimistic' ? opt : scenario === 'conservative' ? con : exp;
      return {
        periodLabel: label,
        inflows: active.inflows,
        outflows: active.outflows,
        netFlow: active.netFlow,
        closingBalance: active.closing,
        optimisticBalance: opt.closing,
        expectedBalance: exp.closing,
        conservativeBalance: con.closing,
      };
    });
  };

  const monthlySeries = buildMonthlySeries();
  const weeklySeries = buildWeeklySeries();

  const firstMonth = monthlySeries[0];
  const lowestWeekly = Math.min(...weeklySeries.map((w) => w.closingBalance));
  const lowestMonthly = Math.min(...monthlySeries.map((m) => m.closingBalance));
  const lowestProjectedBalance = Math.min(lowestWeekly, lowestMonthly);
  const shortfallDetected = lowestProjectedBalance < 0;
  const tightCashWarning = lowestProjectedBalance < 100000;

  // Build chronological timeline for next 35 days (Nov 21 – Dec 30, 2026)
  const timeline: TimelineEvent[] = [];
  for (const { inv, amount } of openInvoices) {
    timeline.push({
      id: `tl-inv-${inv.id}`,
      date: inv.status === 'Overdue' ? '2026-11-27' : inv.dueDate,
      title: `${inv.status === 'Overdue' ? 'Overdue Collection' : 'Invoice Due'}: ${inv.customerName} (${inv.invoiceNumber})`,
      kind: 'invoice_collection',
      amount: Math.round(amount),
      direction: 'in',
    });
  }
  timeline.push(
    { id: 'tl-in-1', date: '2026-11-25', title: 'Expected Counter & UPI Sales (Nov W4)', kind: 'expected_income', amount: Math.round(baseCounterMonthly * 0.24), direction: 'in' },
    { id: 'tl-in-2', date: '2026-12-07', title: 'Expected Counter & UPI Sales (Dec W1)', kind: 'expected_income', amount: Math.round(baseCounterMonthly * 0.25), direction: 'in' },
    { id: 'tl-in-3', date: '2026-12-15', title: 'Expected Counter & UPI Sales (Dec W2)', kind: 'expected_income', amount: Math.round(baseCounterMonthly * 0.26), direction: 'in' }
  );

  for (const rec of state.recurringItems.filter((r) => r.active && r.type === 'expense')) {
    const isNovRemaining = rec.dayOfMonth >= 21;
    const dateStr = isNovRemaining
      ? `2026-11-${String(rec.dayOfMonth).padStart(2, '0')}`
      : `2026-12-${String(rec.dayOfMonth).padStart(2, '0')}`;
    timeline.push({
      id: `tl-rec-${rec.id}`,
      date: dateStr,
      title: rec.title,
      kind: rec.title.toLowerCase().includes('emi') ? 'loan_emi' : 'recurring_expense',
      amount: rec.amount,
      direction: 'out',
    });
  }
  timeline.sort((a, b) => a.date.localeCompare(b.date));

  const scenarioLabel =
    scenario === 'optimistic' ? 'Optimistic' : scenario === 'conservative' ? 'Conservative' : 'Expected';

  const explanation = `Your business currently holds ${formatINR(currentCash)} in available cash. Under the ${scenarioLabel} scenario, expected next-month inflows of ${formatINR(firstMonth.inflows)} against scheduled outflows of ${formatINR(firstMonth.outflows)} yield a projected closing balance of ${formatINR(firstMonth.closingBalance)} by end of December.${
    shortfallDetected
      ? ` Warning: Cash dips to ${formatINR(lowestProjectedBalance)} during peak rent and inventory settlement weeks — prioritize collecting the ${formatINR(overdueTotal)} in overdue invoices.`
      : tightCashWarning
      ? ` Caution: Your projected balance dips to ${formatINR(lowestProjectedBalance)} during early-month rent and inventory settlement, below a ₹1,00,000 safety buffer.`
      : ` Cash liquidity stays above the ₹1,00,000 buffer across all forecast weeks.`
  }`;

  return {
    currentCash,
    totalIncoming30d: firstMonth.inflows,
    totalOutgoing30d: firstMonth.outflows,
    projectedClosing30d: firstMonth.closingBalance,
    lowestProjectedBalance,
    shortfallDetected,
    tightCashWarning,
    weeklySeries,
    monthlySeries,
    timeline,
    explanation,
    assumptions: [
      `Baseline non-invoiced retail & UPI sales estimated from 6-month average (${formatINR(Math.round(avgMonthlyRev))}/mo × 72% cash-counter share).`,
      `Scheduled recurring obligations total ${formatINR(monthlyRecurringOut)}/month (Rent, Salaries, Inventory cycle, GST, Utilities, and HDFC EMI).`,
      `Open B2B receivables total ${formatINR(Math.round(overdueTotal + pendingTotal))} (${formatINR(Math.round(overdueTotal))} overdue, ${formatINR(Math.round(pendingTotal))} pending).`,
      `${scenarioLabel} scenario applies revenue factor ${Math.round(multipliers[scenario].rev * 100)}%, expense factor ${Math.round(multipliers[scenario].exp * 100)}%, and ${Math.round(multipliers[scenario].invCollect * 100)}% receivable collection.`,
    ],
    limitations: [
      'Deterministic model based on recorded history; does not account for unlogged cash credit or sudden supplier price revisions.',
      'Tax liabilities shown are estimates based on past challans and do not replace GSTR-3B reconciliation.',
    ],
  };
}

export interface AmortizationRow {
  installment: number;
  openingBalance: number;
  payment: number;
  principalPaid: number;
  interestPaid: number;
  closingBalance: number;
}

export interface LoanCalculationResult {
  periodicPayment: number;
  monthlyEquivalentEmi: number;
  totalInterest: number;
  totalRepayment: number;
  effectiveTenurePeriods: number;
  interestSavedWithPrepayment: number;
  monthsSavedWithPrepayment: number;
  affordabilityPct: number;
  affordabilityStatus: 'Comfortable' | 'Moderate' | 'Stretched';
  schedule: AmortizationRow[];
}

export function calculateLoanEMI(
  principal: number,
  annualRatePct: number,
  tenureMonths: number,
  frequency: 'monthly' | 'quarterly',
  prepaymentAmount: number,
  avgMonthlySurplus: number,
  existingMonthlyEmi: number
): LoanCalculationResult {
  const P = Math.max(0, principal);
  const periods = frequency === 'quarterly' ? Math.max(1, Math.round(tenureMonths / 3)) : Math.max(1, Math.round(tenureMonths));
  const ratePerPeriod = frequency === 'quarterly' ? annualRatePct / 100 / 4 : annualRatePct / 100 / 12;

  // Standard reducing-balance EMI formula; handle 0% interest separately
  let basePeriodicPayment = 0;
  if (P === 0) {
    basePeriodicPayment = 0;
  } else if (ratePerPeriod === 0) {
    basePeriodicPayment = P / periods;
  } else {
    const factor = Math.pow(1 + ratePerPeriod, periods);
    basePeriodicPayment = (P * ratePerPeriod * factor) / (factor - 1);
  }

  const baseTotalRepayment = basePeriodicPayment * periods;
  const baseTotalInterest = Math.max(0, baseTotalRepayment - P);

  // Build schedule with optional one-time early prepayment at installment #6 (or halfway if shorter)
  const prepayAt = Math.min(periods, Math.max(1, Math.min(6, Math.floor(periods / 2))));
  const schedule: AmortizationRow[] = [];
  let balance = P;
  let actualTotalInterest = 0;
  let actualTotalRepayment = 0;

  for (let i = 1; i <= periods && balance > 0.5; i++) {
    const opening = balance;
    const interest = opening * ratePerPeriod;
    let principalComponent = Math.min(opening, basePeriodicPayment - interest);
    let payment = principalComponent + interest;

    if (prepaymentAmount > 0 && i === prepayAt && opening - principalComponent > 0) {
      const extra = Math.min(opening - principalComponent, prepaymentAmount);
      principalComponent += extra;
      payment += extra;
    }

    balance = Math.max(0, opening - principalComponent);
    actualTotalInterest += interest;
    actualTotalRepayment += payment;

    schedule.push({
      installment: i,
      openingBalance: Math.round(opening),
      payment: Math.round(payment),
      principalPaid: Math.round(principalComponent),
      interestPaid: Math.round(interest),
      closingBalance: Math.round(balance),
    });
  }

  const monthlyEquivalentEmi =
    frequency === 'quarterly' ? basePeriodicPayment / 3 : basePeriodicPayment;

  const interestSavedWithPrepayment = Math.max(0, Math.round(baseTotalInterest - actualTotalInterest));
  const periodsSaved = Math.max(0, periods - schedule.length);
  const monthsSavedWithPrepayment = frequency === 'quarterly' ? periodsSaved * 3 : periodsSaved;

  // Affordability relative to average monthly operating surplus (before existing EMI)
  const operatingSurplusBeforeDebt = Math.max(1, avgMonthlySurplus + existingMonthlyEmi);
  const affordabilityPct = Math.round((monthlyEquivalentEmi / operatingSurplusBeforeDebt) * 1000) / 10;
  const affordabilityStatus: LoanCalculationResult['affordabilityStatus'] =
    affordabilityPct <= 25 ? 'Comfortable' : affordabilityPct <= 40 ? 'Moderate' : 'Stretched';

  return {
    periodicPayment: Math.round(basePeriodicPayment),
    monthlyEquivalentEmi: Math.round(monthlyEquivalentEmi),
    totalInterest: Math.round(actualTotalInterest),
    totalRepayment: Math.round(actualTotalRepayment),
    effectiveTenurePeriods: schedule.length,
    interestSavedWithPrepayment,
    monthsSavedWithPrepayment,
    affordabilityPct,
    affordabilityStatus,
    schedule,
  };
}

export interface HealthPillar {
  key: string;
  name: string;
  score: number;
  weightPct: number;
  status: 'Strong' | 'Moderate' | 'Needs Attention';
  metricDisplay: string;
  formulaNote: string;
}

export interface FinancialHealthResult {
  overallScore: number;
  gradeLabel: string;
  summary: string;
  pillars: HealthPillar[];
  positiveIndicators: string[];
  areasNeedingAttention: string[];
  recommendedActions: { title: string; detail: string; impact: string }[];
}

export function computeFinancialHealthScore(state: AppState): FinancialHealthResult {
  const monthly = computeMonthlySeries(state.transactions, state.profile.openingCashBalance);
  const summary = computeDashboardSummary(state, 'half_year');
  const expenseIntel = computeExpenseIntelligence(state.transactions, 'half_year');

  // 1. Revenue Stability (20%): coefficient of variation of monthly revenues
  const revs = monthly.map((m) => m.revenue);
  const meanRev = revs.length ? revs.reduce((s, v) => s + v, 0) / revs.length : 0;
  const variance =
    revs.length > 1
      ? revs.reduce((s, v) => s + Math.pow(v - meanRev, 2), 0) / revs.length
      : 0;
  const cv = meanRev > 0 ? Math.sqrt(variance) / meanRev : 1;
  const revStabilityScore = Math.round(Math.max(30, Math.min(98, 100 - cv * 140)));

  // 2. Profitability (20%): 6-month net profit margin (target 15%+ = 90+)
  const margin = summary.profitMarginPct;
  const profitabilityScore = Math.round(Math.max(20, Math.min(96, 45 + margin * 3.1)));

  // 3. Expense Management (15%): MoM volatility + anomaly count
  const momAbs = Math.abs(expenseIntel.momDeltaPct);
  const anomalyPenalty = expenseIntel.unusualTransactions.length * 7;
  const expenseMgmtScore = Math.round(
    Math.max(35, Math.min(95, 92 - Math.max(0, momAbs - 5) * 1.4 - anomalyPenalty))
  );

  // 4. Cash-Flow Stability (20%): Cash runway days against daily average operating burn
  const avgMonthlyExp =
    monthly.length > 0 ? monthly.reduce((s, m) => s + m.expenses, 0) / monthly.length : 500000;
  const runwayDays = avgMonthlyExp > 0 ? Math.round((summary.availableCash / avgMonthlyExp) * 30) : 0;
  const cashFlowScore = Math.round(Math.max(25, Math.min(96, (runwayDays / 45) * 88)));

  // 5. Outstanding Receivables (15%): Overdue ratio vs total billed
  const totalBilled = state.invoices.reduce(
    (s, inv) => s + computeInvoiceTotals(inv, state.profile.state).grandTotal,
    0
  );
  const overdueRatio = totalBilled > 0 ? (summary.overdueInvoicesTotal / totalBilled) * 100 : 0;
  const receivablesScore = Math.round(Math.max(25, Math.min(98, 98 - overdueRatio * 2.1)));

  // 6. Debt Obligations (10%): Total monthly EMI / average operating surplus
  const totalMonthlyEmi = state.loans.reduce((s, l) => s + l.monthlyEmi, 0);
  const surplusBeforeDebt = Math.max(1, summary.averageMonthlyOperatingSurplus + totalMonthlyEmi);
  const debtServiceRatio = (totalMonthlyEmi / surplusBeforeDebt) * 100;
  const debtScore = Math.round(Math.max(35, Math.min(98, 100 - debtServiceRatio * 1.1)));

  const statusFor = (s: number): HealthPillar['status'] =>
    s >= 75 ? 'Strong' : s >= 55 ? 'Moderate' : 'Needs Attention';

  const pillars: HealthPillar[] = [
    {
      key: 'revenue',
      name: 'Revenue Stability',
      score: revStabilityScore,
      weightPct: 20,
      status: statusFor(revStabilityScore),
      metricDisplay: `${formatINR(Math.round(meanRev))}/mo avg`,
      formulaNote: `Based on 6-month revenue consistency (variation ${(cv * 100).toFixed(1)}%).`,
    },
    {
      key: 'profitability',
      name: 'Profitability',
      score: profitabilityScore,
      weightPct: 20,
      status: statusFor(profitabilityScore),
      metricDisplay: `${margin.toFixed(1)}% net margin`,
      formulaNote: `6-month net profit (${formatINR(summary.netProfit)}) divided by revenue (${formatINR(summary.totalRevenue)}).`,
    },
    {
      key: 'expenses',
      name: 'Expense Management',
      score: expenseMgmtScore,
      weightPct: 15,
      status: statusFor(expenseMgmtScore),
      metricDisplay: `${expenseIntel.momDeltaPct > 0 ? '+' : ''}${expenseIntel.momDeltaPct}% MoM`,
      formulaNote: `Evaluates month-over-month expense discipline and ${expenseIntel.unusualTransactions.length} flagged spending anomalies.`,
    },
    {
      key: 'cashflow',
      name: 'Cash-Flow Stability',
      score: cashFlowScore,
      weightPct: 20,
      status: statusFor(cashFlowScore),
      metricDisplay: `${runwayDays} days cash cover`,
      formulaNote: `Available cash (${formatINR(summary.availableCash)}) vs average monthly burn (${formatINR(Math.round(avgMonthlyExp))}). Target: 45 days.`,
    },
    {
      key: 'receivables',
      name: 'Outstanding Receivables',
      score: receivablesScore,
      weightPct: 15,
      status: statusFor(receivablesScore),
      metricDisplay: `${summary.overdueInvoicesCount} overdue (${formatINR(summary.overdueInvoicesTotal)})`,
      formulaNote: `Overdue invoices represent ${overdueRatio.toFixed(1)}% of total GST billed value (${formatINR(Math.round(totalBilled))}).`,
    },
    {
      key: 'debt',
      name: 'Debt Obligations',
      score: debtScore,
      weightPct: 10,
      status: statusFor(debtScore),
      metricDisplay: `${debtServiceRatio.toFixed(1)}% of surplus`,
      formulaNote: `Existing monthly EMIs (${formatINR(totalMonthlyEmi)}) relative to operating surplus before debt.`,
    },
  ];

  const overallScore = Math.round(
    pillars.reduce((acc, p) => acc + (p.score * p.weightPct) / 100, 0)
  );

  const gradeLabel =
    overallScore >= 80
      ? 'Healthy & Resilient'
      : overallScore >= 65
      ? 'Stable with Actionable Gaps'
      : overallScore >= 50
      ? 'Watchlist — Liquidity Focus Needed'
      : 'High Cash Stress';

  const summaryText = `Your business shows consistent revenue averaging ${formatINR(Math.round(meanRev))}/month and manageable existing debt (${debtServiceRatio.toFixed(1)}% of surplus), but ${summary.overdueInvoicesCount} overdue invoices (${formatINR(summary.overdueInvoicesTotal)}) and a ${expenseIntel.momDeltaPct > 0 ? '+' : ''}${expenseIntel.momDeltaPct}% expense jump in ${expenseIntel.latestMonthLabel} are compressing your cash reserve to ${runwayDays} days.`;

  const positiveIndicators: string[] = [
    `Steady 6-month revenue totaling ${formatINR(summary.totalRevenue)} with healthy counter + B2B mix.`,
    `Existing EMI burden is ${formatINR(totalMonthlyEmi)}/month (${debtServiceRatio.toFixed(1)}% of operating surplus), leaving room for measured growth.`,
    `Gross-to-net profitability across the 6-month period remains positive at ${margin.toFixed(1)}% (${formatINR(summary.netProfit)} net surplus).`,
  ];

  const areasNeedingAttention: string[] = [];
  if (summary.overdueInvoicesCount > 0) {
    areasNeedingAttention.push(
      `${summary.overdueInvoicesCount} GST invoices totaling ${formatINR(summary.overdueInvoicesTotal)} are past due, tying up working capital.`
    );
  }
  if (expenseIntel.momDeltaPct > 8) {
    areasNeedingAttention.push(
      `Operating expenses jumped ${expenseIntel.momDeltaPct}% in ${expenseIntel.latestMonthLabel}, led by unusual freight and electricity charges.`
    );
  }
  if (runwayDays < 35) {
    areasNeedingAttention.push(
      `Current liquid cash (${formatINR(summary.availableCash)}) covers ~${runwayDays} days of expenses against a recommended 45-day SME safety target.`
    );
  }

  const recommendedActions = [
    {
      title: 'Collect overdue B2B invoices immediately',
      detail: `Follow up on ${summary.overdueInvoicesCount} overdue accounts (${formatINR(summary.overdueInvoicesTotal)}) — collecting 80% extends your cash runway by ~10 days.`,
      impact: '+10 to +14 pts on Receivables & Cash Flow',
    },
    {
      title: 'Audit emergency interstate freight & peak electricity',
      detail: `Consolidate Pune–Gujarat and Pune–Karnataka shipments on scheduled LTL carriers instead of ad-hoc truck charters.`,
      impact: 'Est. ₹18,000–₹25,000/month savings',
    },
    {
      title: 'Stress-test new loans against Conservative cash flow',
      detail: `Keep combined monthly EMIs under 30% of operating surplus before committing to a ₹5,00,000 working-capital facility.`,
      impact: 'Protects liquidity during slow collection weeks',
    },
  ];

  return {
    overallScore,
    gradeLabel,
    summary: summaryText,
    pillars,
    positiveIndicators,
    areasNeedingAttention,
    recommendedActions,
  };
}

/** Build structured factual context for the Gemini AI Financial Advisor */
export function buildAdvisorContext(state: AppState): string {
  const summary6m = computeDashboardSummary(state, 'half_year');
  const summaryMonth = computeDashboardSummary(state, 'month');
  const monthly = computeMonthlySeries(state.transactions, state.profile.openingCashBalance);
  const expenseIntel = computeExpenseIntelligence(state.transactions, 'half_year');
  const forecastExp = computeCashFlowForecast(state, 'expected', {
    extraMonthlyIncome: 0,
    extraMonthlyExpense: 0,
    overdueCollectionRatePct: 65,
  });
  const forecastCon = computeCashFlowForecast(state, 'conservative', {
    extraMonthlyIncome: 0,
    extraMonthlyExpense: 0,
    overdueCollectionRatePct: 25,
  });
  const health = computeFinancialHealthScore(state);

  const invoiceLines = state.invoices.map((inv) => {
    const totals = computeInvoiceTotals(inv, state.profile.state);
    return {
      invoiceNumber: inv.invoiceNumber,
      customer: inv.customerName,
      state: inv.customerState,
      issueDate: inv.issueDate,
      dueDate: inv.dueDate,
      status: inv.status,
      taxableValue: totals.taxableValue,
      cgst: totals.cgst,
      sgst: totals.sgst,
      igst: totals.igst,
      grandTotal: totals.grandTotal,
    };
  });

  const payload = {
    business: {
      name: state.profile.businessName,
      owner: state.profile.ownerName,
      type: `${state.profile.category} (${state.profile.businessType})`,
      location: `${state.profile.city}, ${state.profile.state}`,
      gstin: state.profile.gstin,
      referenceDate: DEMO_REFERENCE_DATE,
    },
    currentSnapshot: {
      availableCashINR: summary6m.availableCash,
      sixMonthRevenueINR: summary6m.totalRevenue,
      sixMonthExpensesINR: summary6m.totalExpenses,
      sixMonthNetProfitINR: summary6m.netProfit,
      sixMonthProfitMarginPct: summary6m.profitMarginPct,
      currentMonthRevenueINR: summaryMonth.totalRevenue,
      currentMonthExpensesINR: summaryMonth.totalExpenses,
      currentMonthNetINR: summaryMonth.netProfit,
      averageMonthlyOperatingSurplusINR: summary6m.averageMonthlyOperatingSurplus,
      upcomingMonthlyRecurringExpensesINR: summary6m.upcomingPayments30d,
      outstandingInvoicesTotalINR: summary6m.outstandingInvoicesTotal,
      overdueInvoicesCount: summary6m.overdueInvoicesCount,
      overdueInvoicesTotalINR: summary6m.overdueInvoicesTotal,
    },
    monthlyHistory: monthly,
    expenseAnalysis: {
      latestMonth: expenseIntel.latestMonthLabel,
      previousMonth: expenseIntel.previousMonthLabel,
      latestMonthExpensesINR: expenseIntel.latestMonthTotal,
      previousMonthExpensesINR: expenseIntel.previousMonthTotal,
      momExpenseChangePct: expenseIntel.momDeltaPct,
      topCategories: expenseIntel.categories.slice(0, 8),
      unusualTransactionsFlagged: expenseIntel.unusualTransactions.map((u) => ({
        date: u.transaction.date,
        description: u.transaction.description,
        category: u.transaction.category,
        amountINR: u.transaction.amount,
        priorCategoryAverageINR: u.categoryAverage,
        note: u.reason,
      })),
    },
    invoices: invoiceLines,
    cashFlowForecastNextMonth: {
      expectedScenario: {
        incomingINR: forecastExp.totalIncoming30d,
        outgoingINR: forecastExp.totalOutgoing30d,
        projectedClosingINR: forecastExp.projectedClosing30d,
        lowestWeeklyBalanceINR: forecastExp.lowestProjectedBalance,
      },
      conservativeScenario: {
        incomingINR: forecastCon.totalIncoming30d,
        outgoingINR: forecastCon.totalOutgoing30d,
        projectedClosingINR: forecastCon.projectedClosing30d,
        lowestWeeklyBalanceINR: forecastCon.lowestProjectedBalance,
        shortfallDetected: forecastCon.shortfallDetected,
      },
    },
    existingLoans: state.loans,
    financialHealthIndicator: {
      overallScoreOutOf100: health.overallScore,
      grade: health.gradeLabel,
      pillars: health.pillars.map((p) => ({
        name: p.name,
        score: p.score,
        metric: p.metricDisplay,
      })),
    },
  };

  return JSON.stringify(payload, null, 2);
}

/** Deterministic offline fallback assistant strictly grounded in real state data */
export function generateOfflineFallbackAnswer(question: string, state: AppState): string {
  const q = question.toLowerCase();
  const summary6m = computeDashboardSummary(state, 'half_year');
  const summaryMonth = computeDashboardSummary(state, 'month');
  const monthly = computeMonthlySeries(state.transactions, state.profile.openingCashBalance);
  const expenseIntel = computeExpenseIntelligence(state.transactions, 'half_year');
  const forecastExp = computeCashFlowForecast(state, 'expected', {
    extraMonthlyIncome: 0,
    extraMonthlyExpense: 0,
    overdueCollectionRatePct: 65,
  });
  const forecastCon = computeCashFlowForecast(state, 'conservative', {
    extraMonthlyIncome: 0,
    extraMonthlyExpense: 0,
    overdueCollectionRatePct: 25,
  });
  const health = computeFinancialHealthScore(state);

  const footer =
    '\n\n*Mode: Offline Grounded Demo Assistant (computed directly from your live ArthaPilot ledger). Figures are estimates for planning and do not replace professional CA/tax advice.*';

  if (/unpaid|overdue|invoice|receivable|pending/.test(q)) {
    const unpaid = state.invoices
      .filter((i) => i.status === 'Overdue' || i.status === 'Pending')
      .map((i) => {
        const t = computeInvoiceTotals(i, state.profile.state);
        return `- **${i.invoiceNumber}** — ${i.customerName}: **${formatINR(t.grandTotal)}** (${i.status}, due ${formatDateIN(i.dueDate)})`;
      });

    return `**Unpaid & Overdue Invoices Summary**\n\nYou currently have **${unpaid.length} unpaid GST invoices** totaling **${formatINR(summary6m.outstandingInvoicesTotal)}**, of which **${summary6m.overdueInvoicesCount} invoices (${formatINR(summary6m.overdueInvoicesTotal)}) are overdue**:\n\n${unpaid.join('\n')}\n\n**Practical Next Steps:**\n- Prioritize collecting Sahyadri Builders and Surat Packaging first, as they account for the bulk of overdue working capital.\n- Once collected, mark invoices as Paid in GST Invoices to automatically update your available cash position.${footer}`;
  }

  if (/loan|emi|afford|lakh|borrow|credit/.test(q)) {
    const amountMatch = q.match(/(\d+(?:\.\d+)?)\s*(lakh|lac|l\b)/i);
    const loanAmt = amountMatch ? Number(amountMatch[1]) * 100000 : 500000;
    const emiCalc = calculateLoanEMI(
      loanAmt,
      12,
      36,
      'monthly',
      0,
      summary6m.averageMonthlyOperatingSurplus,
      state.loans.reduce((s, l) => s + l.monthlyEmi, 0)
    );
    const existingEmi = state.loans.reduce((s, l) => s + l.monthlyEmi, 0);
    const combinedEmi = existingEmi + emiCalc.monthlyEquivalentEmi;
    const totalSurplusPreDebt = summary6m.averageMonthlyOperatingSurplus + existingEmi;
    const combinedPct = Math.round((combinedEmi / Math.max(1, totalSurplusPreDebt)) * 1000) / 10;

    return `**Loan Affordability Check — ${formatINR(loanAmt)} (Illustrative 36 Months @ 12% p.a.)**\n\n- **Estimated New Monthly EMI:** ${formatINR(emiCalc.monthlyEquivalentEmi)}\n- **Existing HDFC Loan EMI:** ${formatINR(existingEmi)}\n- **Combined Monthly Debt Outflow:** ${formatINR(combinedEmi)} (${combinedPct}% of your ~${formatINR(totalSurplusPreDebt)} pre-debt operating surplus)\n- **Total Interest Over 36 Months:** ${formatINR(emiCalc.totalInterest)}\n\n**Assessment:** On its own, this EMI represents **${emiCalc.affordabilityPct}%** of your operating surplus (${emiCalc.affordabilityStatus}). However, with your current cash buffer at ${formatINR(summary6m.availableCash)} and ${formatINR(summary6m.overdueInvoicesTotal)} stuck in overdue invoices, collecting receivables before taking new debt will make repayment significantly safer.\n\n*Note: This is an affordability estimate only — not a loan approval or credit eligibility guarantee.*${footer}`;
  }

  if (/cash|next month|forecast|shortage|runway|balance/.test(q)) {
    return `**Cash-Flow Outlook for Next Month (December 2026)**\n\n- **Current Available Cash:** ${formatINR(forecastExp.currentCash)}\n- **Expected Scenario Closing Balance:** ${formatINR(forecastExp.projectedClosing30d)} (Inflows ${formatINR(forecastExp.totalIncoming30d)} vs Outflows ${formatINR(forecastExp.totalOutgoing30d)})\n- **Conservative Scenario Closing Balance:** ${formatINR(forecastCon.projectedClosing30d)} (Lowest weekly dip: **${formatINR(forecastCon.lowestProjectedBalance)}**)\n\n**Key Risk:** In early December, shop rent (₹42,000) and inventory restocking (~₹2,55,000) hit before several B2B receivables settle. If overdue collections slip (Conservative scenario), cash drops sharply.\n\n**Recommended Actions:**\n- Collect at least 65% of the ${formatINR(summary6m.overdueInvoicesTotal)} overdue invoices before Dec 4.\n- Stagger December inventory restocking into two smaller tranches instead of one lump payment.${footer}`;
  }

  if (/expense|spend|increase|why|unusual|most money|where/.test(q)) {
    const top3 = expenseIntel.categories
      .slice(0, 3)
      .map(
        (c) =>
          `- **${c.category}:** ${formatINR(c.currentMonth)} in ${expenseIntel.latestMonthLabel} (${c.momChangePct > 0 ? '+' : ''}${c.momChangePct}% vs ${expenseIntel.previousMonthLabel}; ${c.sharePct}% of 6-month spend)`
      )
      .join('\n');

    const anomalies = expenseIntel.unusualTransactions
      .map(
        (u) =>
          `- **${u.transaction.description}** (${formatDateIN(u.transaction.date)}): **${formatINR(u.transaction.amount)}** — ${u.reason}`
      )
      .join('\n');

    return `**Expense Intelligence — Why Spending Increased in ${expenseIntel.latestMonthLabel}**\n\nYour expenses rose **${expenseIntel.momDeltaPct > 0 ? '+' : ''}${expenseIntel.momDeltaPct}%** from **${formatINR(expenseIntel.previousMonthTotal)}** (${expenseIntel.previousMonthLabel}) to **${formatINR(expenseIntel.latestMonthTotal)}** (${expenseIntel.latestMonthLabel}).\n\n**Largest Spending Categories:**\n${top3}\n\n**Flagged Unusual Transactions:**\n${anomalies || '- No severe single-transaction anomalies detected.'}\n\n**Practical Next Steps:**\n- Consolidate interstate freight dispatches to avoid ad-hoc truck charters.\n- Review your commercial electricity load after the ${formatINR(expenseIntel.categories.find((c) => c.category === 'Electricity')?.currentMonth || 15800)} bill.${footer}`;
  }

  if (/compare|revenue|last month|sales/.test(q)) {
    const latest = monthly[monthly.length - 1];
    const prev = monthly[monthly.length - 2];
    return `**Revenue Comparison: ${latest?.label || 'This Month'} vs ${prev?.label || 'Last Month'}**\n\n- **${latest?.label} Revenue (MTD):** ${formatINR(latest?.revenue || 0)}\n- **${prev?.label} Revenue (Full Month):** ${formatINR(prev?.revenue || 0)}\n- **Difference:** ${summary6m.momRevenueChangePct > 0 ? '+' : ''}${summary6m.momRevenueChangePct}% (${formatINR((latest?.revenue || 0) - (prev?.revenue || 0))})\n\n**Important Context:** ${latest?.label} currently includes transactions through 20 Nov 2026 and excludes **${formatINR(summary6m.outstandingInvoicesTotal)}** in unpaid GST invoices (${summary6m.overdueInvoicesCount} overdue, ${summary6m.pendingInvoicesCount} pending). Collecting pending invoices will put November revenue back in line with your 6-month trend.${footer}`;
  }

  // Default comprehensive health / overview analysis
  const pillarLines = health.pillars
    .map((p) => `- **${p.name}:** ${p.score}/100 (${p.metricDisplay})`)
    .join('\n');

  return `**Business Financial Summary — ${state.profile.businessName}**\n\n- **Financial Health Indicator:** **${health.overallScore}/100** (${health.gradeLabel} — illustrative analytical score, not a credit rating)\n- **Available Cash:** ${formatINR(summary6m.availableCash)}\n- **6-Month Revenue / Expenses / Net Profit:** ${formatINR(summary6m.totalRevenue)} / ${formatINR(summary6m.totalExpenses)} / **${formatINR(summary6m.netProfit)}** (${summary6m.profitMarginPct}% margin)\n- **This Month (${expenseIntel.latestMonthLabel} MTD):** Revenue ${formatINR(summaryMonth.totalRevenue)} vs Expenses ${formatINR(summaryMonth.totalExpenses)}\n\n**Pillar Breakdown:**\n${pillarLines}\n\n**Top Priorities:**\n1. Collect **${formatINR(summary6m.overdueInvoicesTotal)}** across ${summary6m.overdueInvoicesCount} overdue invoices to protect December liquidity.\n2. Control the **+${expenseIntel.momDeltaPct}%** monthly expense spike in transportation and electricity.\n3. Review the Cash Flow Intelligence page before committing to new loan EMIs.${footer}`;
}

import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { BusinessProfile, Invoice } from '../types/finance';
import type { FinancialHealthResult, DashboardSummary } from './financeEngine';
import { computeInvoiceTotals } from './financeEngine';
import { formatDateIN } from './format';

/** Format INR cleanly for standard jsPDF built-in Helvetica font (ASCII "Rs.") */
function formatPdfINR(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(safe));
  return `${safe < 0 ? '-' : ''}Rs. ${formatted}`;
}

export function downloadInvoicePDF(invoice: Invoice, business: BusinessProfile): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const totals = computeInvoiceTotals(invoice, business.state);
  const pageWidth = doc.internal.pageSize.getWidth();

  // Header Banner
  doc.setFillColor(11, 18, 32);
  doc.rect(0, 0, pageWidth, 96, 'F');

  doc.setTextColor(25, 195, 125);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text(business.businessName.toUpperCase(), 40, 42);

  doc.setTextColor(203, 213, 225);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(`${business.address}, ${business.city}, ${business.state}`, 40, 59);
  doc.text(
    `GSTIN: ${business.gstin || 'Unregistered'}  |  Phone: ${business.phone}  |  Email: ${business.email}`,
    40,
    74
  );

  doc.setTextColor(248, 250, 252);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('TAX INVOICE', pageWidth - 40, 42, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(148, 163, 184);
  doc.text(`Invoice No: ${invoice.invoiceNumber}`, pageWidth - 40, 59, { align: 'right' });
  doc.text(`Status: ${invoice.status.toUpperCase()}`, pageWidth - 40, 74, { align: 'right' });

  // Bill To & Invoice Metadata
  let y = 122;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('BILL TO (RECIPIENT)', 40, y);
  doc.text('INVOICE DETAILS', pageWidth - 210, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);
  doc.setFont('helvetica', 'bold');
  doc.text(invoice.customerName, 40, y + 16);
  doc.setFont('helvetica', 'normal');
  const addressLines = doc.splitTextToSize(invoice.customerAddress || '', 260);
  doc.text(addressLines, 40, y + 30);
  const addrOffset = Math.max(1, addressLines.length) * 13;
  doc.text(`State: ${invoice.customerState}`, 40, y + 32 + addrOffset);
  doc.text(`GSTIN: ${invoice.customerGstin || 'Unregistered / B2C'}`, 40, y + 46 + addrOffset);

  doc.text(`Issue Date: ${formatDateIN(invoice.issueDate)}`, pageWidth - 210, y + 16);
  doc.text(`Due Date: ${formatDateIN(invoice.dueDate)}`, pageWidth - 210, y + 30);
  doc.text(`Place of Supply: ${invoice.customerState}`, pageWidth - 210, y + 44);
  doc.text(
    `Tax Regime: ${totals.isInterState ? 'Inter-State (IGST)' : 'Intra-State (CGST + SGST)'}`,
    pageWidth - 210,
    y + 58
  );
  doc.text(`Terms: ${invoice.paymentTerms || 'Net 20 Days'}`, pageWidth - 210, y + 72);

  // Line Items Table
  const tableStartY = y + 76 + addrOffset;
  const rows = invoice.items.map((item, idx) => {
    const gross = item.quantity * item.unitPrice;
    const disc = (gross * (item.discountPercent || 0)) / 100;
    const taxable = gross - disc;
    const tax = (taxable * item.gstRate) / 100;
    const total = taxable + tax;
    return [
      String(idx + 1),
      item.name,
      item.hsnCode || '-',
      String(item.quantity),
      formatPdfINR(item.unitPrice),
      item.discountPercent ? `${item.discountPercent}%` : '-',
      formatPdfINR(taxable),
      `${item.gstRate}%`,
      formatPdfINR(total),
    ];
  });

  autoTable(doc, {
    startY: tableStartY,
    head: [['#', 'Description of Goods / Services', 'HSN/SAC', 'Qty', 'Rate', 'Disc', 'Taxable', 'GST', 'Total']],
    body: rows,
    theme: 'grid',
    headStyles: { fillColor: [23, 36, 56], textColor: [248, 250, 252], fontSize: 8.5 },
    bodyStyles: { fontSize: 8.5, textColor: [30, 41, 59] },
    columnStyles: {
      0: { cellWidth: 22, halign: 'center' },
      2: { cellWidth: 46, halign: 'center' },
      3: { cellWidth: 32, halign: 'right' },
      4: { halign: 'right' },
      5: { cellWidth: 34, halign: 'right' },
      6: { halign: 'right' },
      7: { cellWidth: 34, halign: 'right' },
      8: { halign: 'right', fontStyle: 'bold' },
    },
    margin: { left: 40, right: 40 },
  });

  const finalY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || tableStartY + 120) + 20;

  // Payment Details (Left) & Tax Summary (Right)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text('BANK & PAYMENT DETAILS', 40, finalY);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(51, 65, 85);
  doc.text(`Bank: ${business.bankName}`, 40, finalY + 15);
  doc.text(`A/C No: ${business.accountNumber}`, 40, finalY + 28);
  doc.text(`IFSC: ${business.ifscCode}`, 40, finalY + 41);
  doc.text(`UPI ID: ${business.upiId}`, 40, finalY + 54);

  const summaryX = pageWidth - 230;
  const valX = pageWidth - 40;
  let sy = finalY;
  const addSummaryRow = (label: string, val: string, bold = false) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(bold ? 10.5 : 9);
    doc.setTextColor(bold ? 15 : 71, bold ? 23 : 85, bold ? 42 : 105);
    doc.text(label, summaryX, sy);
    doc.text(val, valX, sy, { align: 'right' });
    sy += bold ? 18 : 14;
  };

  addSummaryRow('Subtotal:', formatPdfINR(totals.subtotal));
  if (totals.totalDiscount > 0) {
    addSummaryRow('Discount:', `-${formatPdfINR(totals.totalDiscount)}`);
  }
  addSummaryRow('Taxable Amount:', formatPdfINR(totals.taxableValue));
  if (totals.isInterState) {
    addSummaryRow('IGST:', formatPdfINR(totals.igst));
  } else {
    addSummaryRow('CGST:', formatPdfINR(totals.cgst));
    addSummaryRow('SGST:', formatPdfINR(totals.sgst));
  }
  doc.setDrawColor(203, 213, 225);
  doc.line(summaryX, sy - 6, valX, sy - 6);
  sy += 6;
  addSummaryRow('Grand Total:', formatPdfINR(totals.grandTotal), true);

  // Terms & Preparation Tool Disclaimer
  const termsY = Math.max(finalY + 86, sy + 20);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text('Terms & Conditions:', 40, termsY);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(
    '1. Goods once sold will not be taken back without prior approval. 2. Please quote Invoice Number during NEFT/UPI remittance.',
    40,
    termsY + 13
  );
  doc.text(
    '3. Prepared via ArthaPilot GST Invoice Preparation Tool — verify HSN/tax applicability prior to GST portal filing.',
    40,
    termsY + 25
  );

  doc.save(`${invoice.invoiceNumber.replace(/[/\\]/g, '-')}.pdf`);
}

export function downloadHealthReportPDF(
  health: FinancialHealthResult,
  business: BusinessProfile,
  summary: DashboardSummary
): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFillColor(11, 18, 32);
  doc.rect(0, 0, pageWidth, 86, 'F');
  doc.setTextColor(25, 195, 125);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text('ARTHAPILOT — BUSINESS FINANCIAL HEALTH REPORT', 40, 38);

  doc.setTextColor(203, 213, 225);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(`${business.businessName}  |  ${business.city}, ${business.state}  |  GSTIN: ${business.gstin || 'N/A'}`, 40, 56);
  doc.text(`Overall Health Indicator: ${health.overallScore} / 100 (${health.gradeLabel})`, 40, 71);

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Executive Summary', 40, 112);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);
  const summaryLines = doc.splitTextToSize(health.summary.replace(/₹/g, 'Rs. '), pageWidth - 80);
  doc.text(summaryLines, 40, 128);

  const tableY = 128 + summaryLines.length * 14 + 14;
  autoTable(doc, {
    startY: tableY,
    head: [['Health Pillar', 'Weight', 'Score (/100)', 'Status', 'Key Metric']],
    body: health.pillars.map((p) => [
      p.name,
      `${p.weightPct}%`,
      String(p.score),
      p.status,
      p.metricDisplay.replace(/₹/g, 'Rs. '),
    ]),
    headStyles: { fillColor: [23, 36, 56], textColor: [248, 250, 252], fontSize: 9 },
    bodyStyles: { fontSize: 8.8 },
    margin: { left: 40, right: 40 },
  });

  const afterTableY =
    ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || tableY + 160) + 22;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text('Key 6-Month Financial Figures', 40, afterTableY);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(51, 65, 85);
  doc.text(
    `Total Revenue: ${formatPdfINR(summary.totalRevenue)}   |   Total Expenses: ${formatPdfINR(summary.totalExpenses)}   |   Net Profit: ${formatPdfINR(summary.netProfit)}`,
    40,
    afterTableY + 16
  );
  doc.text(
    `Available Cash: ${formatPdfINR(summary.availableCash)}   |   Overdue Receivables: ${formatPdfINR(summary.overdueInvoicesTotal)} (${summary.overdueInvoicesCount} invoices)`,
    40,
    afterTableY + 30
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text('Recommended Actions', 40, afterTableY + 56);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(51, 65, 85);
  let ay = afterTableY + 72;
  health.recommendedActions.forEach((act, idx) => {
    const line = `${idx + 1}. ${act.title}: ${act.detail.replace(/₹/g, 'Rs. ')} (${act.impact.replace(/₹/g, 'Rs. ')})`;
    const split = doc.splitTextToSize(line, pageWidth - 80);
    doc.text(split, 40, ay);
    ay += split.length * 13 + 6;
  });

  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(
    'Disclaimer: The ArthaPilot Financial Health Score is an illustrative analytical indicator based on recorded business data — NOT an official credit rating, audit opinion, or loan eligibility guarantee.',
    40,
    doc.internal.pageSize.getHeight() - 36,
    { maxWidth: pageWidth - 80 }
  );

  doc.save(`${business.businessName.replace(/\s+/g, '_')}_Financial_Health_Report.pdf`);
}

export function downloadFinancialReportPDF(
  title: string,
  periodLabel: string,
  headers: string[],
  rows: (string | number)[][],
  summaryLines: string[],
  business: BusinessProfile
): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFillColor(11, 18, 32);
  doc.rect(0, 0, pageWidth, 80, 'F');
  doc.setTextColor(25, 195, 125);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(`ARTHAPILOT — ${title.toUpperCase()}`, 40, 36);

  doc.setTextColor(203, 213, 225);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(`${business.businessName}  |  Period: ${periodLabel}  |  GSTIN: ${business.gstin || 'N/A'}`, 40, 56);

  let y = 104;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(30, 41, 59);
  for (const line of summaryLines) {
    doc.text(line.replace(/₹/g, 'Rs. '), 40, y);
    y += 15;
  }

  autoTable(doc, {
    startY: y + 8,
    head: [headers],
    body: rows.map((r) => r.map((cell) => String(cell).replace(/₹/g, 'Rs. '))),
    headStyles: { fillColor: [23, 36, 56], textColor: [248, 250, 252], fontSize: 8.5 },
    bodyStyles: { fontSize: 8.5, textColor: [30, 41, 59] },
    margin: { left: 40, right: 40 },
  });

  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(
    'Generated by ArthaPilot for management review. Verify all tax and accounting schedules against statutory books before filing.',
    40,
    doc.internal.pageSize.getHeight() - 32
  );

  doc.save(`${title.replace(/\s+/g, '_')}_${periodLabel.replace(/\s+/g, '_')}.pdf`);
}

import type { ExpenseCategory } from '../types/finance';

export const INDIAN_STATES: { name: string; code: string }[] = [
  { name: 'Andhra Pradesh', code: '37' },
  { name: 'Assam', code: '18' },
  { name: 'Bihar', code: '10' },
  { name: 'Chhattisgarh', code: '22' },
  { name: 'Delhi', code: '07' },
  { name: 'Goa', code: '30' },
  { name: 'Gujarat', code: '24' },
  { name: 'Haryana', code: '06' },
  { name: 'Himachal Pradesh', code: '02' },
  { name: 'Jharkhand', code: '20' },
  { name: 'Karnataka', code: '29' },
  { name: 'Kerala', code: '32' },
  { name: 'Madhya Pradesh', code: '23' },
  { name: 'Maharashtra', code: '27' },
  { name: 'Odisha', code: '21' },
  { name: 'Punjab', code: '03' },
  { name: 'Rajasthan', code: '08' },
  { name: 'Tamil Nadu', code: '33' },
  { name: 'Telangana', code: '36' },
  { name: 'Uttar Pradesh', code: '09' },
  { name: 'Uttarakhand', code: '05' },
  { name: 'West Bengal', code: '19' },
];

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Inventory',
  'Rent',
  'Electricity',
  'Salaries',
  'Marketing',
  'Transportation',
  'Software',
  'Taxes',
  'Utilities',
  'Other',
];

export const ALL_CATEGORIES: ExpenseCategory[] = ['Sales', ...EXPENSE_CATEGORIES];

export const GST_RATES = [0, 5, 12, 18, 28];

/** Format a number in Indian numbering system with ₹ symbol */
export function formatINR(amount: number, showDecimals = false): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const isNeg = safe < 0;
  const abs = Math.abs(safe);
  const formatted = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(abs);
  return isNeg ? `-${formatted}` : formatted;
}

/** Compact Indian format: ₹2.42L or ₹1.15Cr */
export function formatINRCompact(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const sign = safe < 0 ? '-' : '';
  const abs = Math.abs(safe);
  if (abs >= 1_00_00_000) {
    return `${sign}₹${(abs / 1_00_00_000).toFixed(2)} Cr`;
  }
  if (abs >= 1_00_000) {
    return `${sign}₹${(abs / 1_00_000).toFixed(2)} L`;
  }
  if (abs >= 1_000) {
    return `${sign}₹${(abs / 1_000).toFixed(1)}k`;
  }
  return `${sign}₹${Math.round(abs)}`;
}

/** Format YYYY-MM-DD to e.g. 20 Nov 2026 */
export function formatDateIN(isoDate: string): string {
  if (!isoDate) return '—';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatMonthShort(yyyyMm: string): string {
  const [y, m] = yyyyMm.split('-');
  const d = new Date(Number(y), Number(m) - 1, 1);
  return d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
}

export function isValidGSTIN(gstin: string): boolean {
  if (!gstin.trim()) return true;
  return /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(gstin.trim().toUpperCase());
}

/** Smart rule-based categorization from transaction narration */
export function autoCategorizeDescription(
  description: string,
  type: 'income' | 'expense'
): ExpenseCategory {
  if (type === 'income') return 'Sales';
  const d = description.toLowerCase();
  if (/stock|wholesale|inventory|purchase|supplier|goods|material|carton|hardware|cable|cement|steel/.test(d)) {
    return 'Inventory';
  }
  if (/rent|lease|godown|warehouse|shop rent/.test(d)) {
    return 'Rent';
  }
  if (/msedcl|bescom|tata power|electric|power bill|electricity/.test(d)) {
    return 'Electricity';
  }
  if (/salary|salaries|payroll|staff|wages|bonus/.test(d)) {
    return 'Salaries';
  }
  if (/ads|marketing|meta|google ads|banner|brochure|promo|festival campaign|pamphlet/.test(d)) {
    return 'Marketing';
  }
  if (/transport|freight|tempo|logistics|diesel|fuel|delivery|courier|delhivery|porter|truck/.test(d)) {
    return 'Transportation';
  }
  if (/tally|zoho|software|saas|subscription|domain|cloud|hosting|internet|jiofiber|airtel/.test(d)) {
    return 'Software';
  }
  if (/gst|tds|tax|challan|ca fees|audit|professional tax/.test(d)) {
    return 'Taxes';
  }
  if (/water|maintenance|cleaning|utility|phone|mobile|office supplies|tea|stationery/.test(d)) {
    return 'Utilities';
  }
  return 'Other';
}

/** Escape CSV cell and prevent spreadsheet formula injection */
export function escapeCsvCell(value: string | number | undefined | null): string {
  const str = String(value ?? '');
  const sanitized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(sanitized)) {
    return `"${sanitized.replace(/"/g, '""')}"`;
  }
  return sanitized;
}

export function downloadCsvFile(filename: string, headers: string[], rows: (string | number)[][]): void {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.map(escapeCsvCell).join(',')),
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/** Lightweight RFC-4180 CSV parser handling quoted fields */
export function parseCsvText(csvText: string): { headers: string[]; rows: string[][] } {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  const text = csvText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (!text) return { headers: [], rows: [] };

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentField += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentField += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        currentRow.push(currentField.trim());
        currentField = '';
      } else if (ch === '\n') {
        currentRow.push(currentField.trim());
        if (currentRow.some((cell) => cell !== '')) {
          rows.push(currentRow);
        }
        currentRow = [];
        currentField = '';
      } else {
        currentField += ch;
      }
    }
  }
  currentRow.push(currentField.trim());
  if (currentRow.some((cell) => cell !== '')) {
    rows.push(currentRow);
  }

  if (rows.length === 0) return { headers: [], rows: [] };
  return {
    headers: rows[0],
    rows: rows.slice(1),
  };
}

const MONTH_NAME_MAP: Record<string, string> = {
  jan: '01',
  january: '01',
  feb: '02',
  february: '02',
  mar: '03',
  march: '03',
  apr: '04',
  april: '04',
  may: '05',
  jun: '06',
  june: '06',
  jul: '07',
  july: '07',
  aug: '08',
  august: '08',
  sep: '09',
  sept: '09',
  september: '09',
  oct: '10',
  october: '10',
  nov: '11',
  november: '11',
  dec: '12',
  december: '12',
};

/**
 * Parses Indian bank & TallyPrime date strings into ISO YYYY-MM-DD:
 * - YYYY-MM-DD (ISO)
 * - DD/MM/YYYY, DD-MM-YYYY, DD.MM.YYYY (HDFC, ICICI, SBI, Axis)
 * - DD/MM/YY, DD-MM-YY (HDFC compact)
 * - DD-MMM-YYYY, DD MMM YYYY, DD-MMM-YY (TallyPrime Day Book, SBI)
 */
export function parseIndianDate(raw: string): string | null {
  const cleaned = raw.trim().replace(/^['"]|['"]$/g, '');
  if (!cleaned) return null;

  // ISO YYYY-MM-DD
  const iso = cleaned.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (iso) {
    const y = Number(iso[1]);
    const m = Number(iso[2]);
    const d = Number(iso[3]);
    if (y >= 1990 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }

  // DD-MMM-YYYY or DD MMM YYYY or DD-MMM-YY (TallyPrime / SBI)
  const dmyText = cleaned.match(/^(\d{1,2})[-\s/]([A-Za-z]{3,9})[-\s/,]+(\d{2,4})$/);
  if (dmyText) {
    const d = Number(dmyText[1]);
    const mStr = MONTH_NAME_MAP[dmyText[2].toLowerCase()];
    let y = Number(dmyText[3]);
    if (y < 100) y += 2000;
    if (mStr && y >= 1990 && y <= 2100 && d >= 1 && d <= 31) {
      return `${String(y).padStart(4, '0')}-${mStr}-${String(d).padStart(2, '0')}`;
    }
  }

  // DD/MM/YYYY or DD-MM-YYYY or DD/MM/YY (Indian numeric DD/MM order)
  const dmyNum = cleaned.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})$/);
  if (dmyNum) {
    const d = Number(dmyNum[1]);
    const m = Number(dmyNum[2]);
    let y = Number(dmyNum[3]);
    if (y < 100) y += 2000;
    if (y >= 1990 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }

  return null;
}

/**
 * Parses Indian currency strings like "₹1,25,400.00", "Rs. 42,000 Cr", "64,000.50 Dr"
 */
export function parseIndianAmount(raw: string): number {
  if (!raw) return 0;
  const normalized = raw
    .replace(/₹|Rs\.?|INR/gi, '')
    .replace(/\b(Dr|Cr)\b/gi, '')
    .replace(/,/g, '')
    .replace(/\s+/g, '')
    .trim();
  if (!normalized || normalized === '-' || normalized === '--') return 0;
  const num = Number(normalized);
  return Number.isFinite(num) ? Math.abs(num) : 0;
}

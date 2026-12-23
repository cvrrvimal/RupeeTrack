import {
  CURRENCY_OPTIONS,
  CurrencyCode,
  DateFilterPreset,
  DateFormatOption,
  DuplicateWarning,
  Expense,
} from '../types/expense';

/** Convert amount to integer minor units (paise/cents) to prevent floating-point drift. */
export function toPaise(amount: number): number {
  if (!Number.isFinite(amount)) return 0;
  return Math.round(amount * 100);
}

export function fromPaise(paise: number): number {
  return paise / 100;
}

export function roundCurrency(amount: number): number {
  return fromPaise(toPaise(amount));
}

export function sumAmounts(expenses: Pick<Expense, 'amount'>[]): number {
  let totalPaise = 0;
  for (let i = 0; i < expenses.length; i += 1) {
    totalPaise += toPaise(expenses[i].amount);
  }
  return fromPaise(totalPaise);
}

export function getCurrencyConfig(code: CurrencyCode = 'INR') {
  return CURRENCY_OPTIONS.find((c) => c.code === code) || CURRENCY_OPTIONS[0];
}

export function formatMoney(
  amount: number,
  showDecimals = false,
  currency: CurrencyCode = 'INR',
): string {
  const cfg = getCurrencyConfig(currency);
  const safe = Number.isFinite(amount) ? roundCurrency(amount) : 0;
  const hasFraction = Math.abs(safe - Math.trunc(safe)) > 0.001;
  const digits = showDecimals || hasFraction ? 2 : 0;
  return new Intl.NumberFormat(cfg.locale, {
    style: 'currency',
    currency: cfg.code,
    minimumFractionDigits: digits,
    maximumFractionDigits: 2,
  }).format(safe);
}

/** Backwards-compatible alias that defaults to INR. */
export function formatINR(
  amount: number,
  showDecimals = false,
  currency: CurrencyCode = 'INR',
): string {
  return formatMoney(amount, showDecimals, currency);
}

export function formatCompactINR(
  amount: number,
  currency: CurrencyCode = 'INR',
): string {
  const cfg = getCurrencyConfig(currency);
  const abs = Math.abs(amount);
  if (currency === 'INR') {
    if (abs >= 10000000) return `${cfg.symbol}${(amount / 10000000).toFixed(1)}Cr`;
    if (abs >= 100000) return `${cfg.symbol}${(amount / 100000).toFixed(1)}L`;
    if (abs >= 1000) return `${cfg.symbol}${(amount / 1000).toFixed(abs >= 10000 ? 0 : 1)}k`;
    return `${cfg.symbol}${Math.round(amount)}`;
  }
  if (abs >= 1000000) return `${cfg.symbol}${(amount / 1000000).toFixed(1)}M`;
  if (abs >= 1000) return `${cfg.symbol}${(amount / 1000).toFixed(abs >= 10000 ? 0 : 1)}k`;
  return `${cfg.symbol}${Math.round(amount)}`;
}

/** Formats currency as ASCII-safe text for jsPDF Helvetica fonts (avoids missing ₹ glyph). */
export function formatPdfCurrency(
  amount: number,
  showDecimals = false,
  currency: CurrencyCode = 'INR',
): string {
  const cfg = getCurrencyConfig(currency);
  const safe = Number.isFinite(amount) ? roundCurrency(amount) : 0;
  const hasFraction = Math.abs(safe - Math.trunc(safe)) > 0.001;
  const digits = showDecimals || hasFraction ? 2 : 0;
  const formatted = new Intl.NumberFormat(cfg.locale, {
    minimumFractionDigits: digits,
    maximumFractionDigits: 2,
  }).format(safe);
  return `${cfg.pdfLabel} ${formatted}`;
}

export function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

export function formatDateByPreference(
  dateStr: string,
  format: DateFormatOption = 'DD/MM/YYYY',
): string {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
  const [yyyy, mm, dd] = dateStr.split('-');
  switch (format) {
    case 'MM/DD/YYYY':
      return `${mm}/${dd}/${yyyy}`;
    case 'YYYY-MM-DD':
      return `${yyyy}-${mm}-${dd}`;
    case 'DD/MM/YYYY':
    default:
      return `${dd}/${mm}/${yyyy}`;
  }
}

export function toLocalDateStr(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function getTodayStr(): string {
  return toLocalDateStr(new Date());
}

export function getCurrentTimeStr(): string {
  const now = new Date();
  return `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
}

export function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return new Date();
  return new Date(y, m - 1, d);
}

export function shiftDateStr(dateStr: string, deltaDays: number): string {
  const dt = parseLocalDate(dateStr);
  dt.setDate(dt.getDate() + deltaDays);
  return toLocalDateStr(dt);
}

export function shiftMonth(
  year: number,
  monthIndex: number,
  delta: number,
): { year: number; monthIndex: number } {
  const dt = new Date(year, monthIndex + delta, 1);
  return { year: dt.getFullYear(), monthIndex: dt.getMonth() };
}

export function getMonthKey(dateStr: string): string {
  return dateStr.slice(0, 7);
}

export function getYearKey(dateStr: string): string {
  return dateStr.slice(0, 4);
}

/** Returns Monday (start of current week) as YYYY-MM-DD in local time. */
export function getWeekStartStr(dateStr: string): string {
  const dt = parseLocalDate(dateStr);
  const day = dt.getDay(); // 0 = Sun, 1 = Mon, ...
  const diffToMon = day === 0 ? -6 : 1 - day;
  dt.setDate(dt.getDate() + diffToMon);
  return toLocalDateStr(dt);
}

/** Computes the next due date cleanly without month-end or timezone drift. */
export function computeNextDueDate(
  dateStr: string,
  frequency: 'daily' | 'weekly' | 'monthly' | 'yearly',
): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return getTodayStr();

  if (frequency === 'daily') return shiftDateStr(dateStr, 1);
  if (frequency === 'weekly') return shiftDateStr(dateStr, 7);

  if (frequency === 'monthly') {
    const nextYear = m === 12 ? y + 1 : y;
    const nextMonth = m === 12 ? 1 : m + 1;
    const daysInNext = new Date(nextYear, nextMonth, 0).getDate();
    return `${nextYear}-${pad2(nextMonth)}-${pad2(Math.min(d, daysInNext))}`;
  }

  // yearly (clamps Feb 29 -> Feb 28 in non-leap years)
  const nextYear = y + 1;
  const daysInMonth = new Date(nextYear, m, 0).getDate();
  return `${nextYear}-${pad2(m)}-${pad2(Math.min(d, daysInMonth))}`;
}

export function formatDisplayDate(dateStr: string): string {
  const dt = parseLocalDate(dateStr);
  return dt.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function formatShortDate(
  dateStr: string,
  format?: DateFormatOption,
): string {
  if (format) return formatDateByPreference(dateStr, format);
  const dt = parseLocalDate(dateStr);
  return dt.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDayMonth(dateStr: string): string {
  const dt = parseLocalDate(dateStr);
  return dt.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
  });
}

export function formatWeekday(dateStr: string): string {
  const dt = parseLocalDate(dateStr);
  return dt.toLocaleDateString('en-IN', { weekday: 'long' });
}

export function formatTime12h(timeStr?: string): string {
  if (!timeStr) return '';
  const parts = timeStr.split(':');
  if (parts.length !== 2) return timeStr;
  const h = Number(parts[0]);
  const m = Number(parts[1]);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return timeStr;
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return `${h12}:${pad2(m)} ${period}`;
}

export function getMonthLabel(year: number, monthIndex: number): string {
  return new Date(year, monthIndex, 1).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });
}

export const SHORT_MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

export function isValidDateStr(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

export function getDateRangeForPreset(
  preset: DateFilterPreset,
  customStart?: string,
  customEnd?: string,
): { start: string; end: string } | null {
  const today = new Date();
  const todayStr = toLocalDateStr(today);

  switch (preset) {
    case 'all':
      return null;
    case 'today':
      return { start: todayStr, end: todayStr };
    case 'yesterday': {
      const y = shiftDateStr(todayStr, -1);
      return { start: y, end: y };
    }
    case 'last7':
      return { start: shiftDateStr(todayStr, -6), end: todayStr };
    case 'thisMonth': {
      const start = `${today.getFullYear()}-${pad2(today.getMonth() + 1)}-01`;
      const lastDay = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
      const end = `${today.getFullYear()}-${pad2(today.getMonth() + 1)}-${pad2(lastDay)}`;
      return { start, end };
    }
    case 'lastMonth': {
      const prev = shiftMonth(today.getFullYear(), today.getMonth(), -1);
      const start = `${prev.year}-${pad2(prev.monthIndex + 1)}-01`;
      const lastDay = new Date(prev.year, prev.monthIndex + 1, 0).getDate();
      const end = `${prev.year}-${pad2(prev.monthIndex + 1)}-${pad2(lastDay)}`;
      return { start, end };
    }
    case 'thisYear':
      return {
        start: `${today.getFullYear()}-01-01`,
        end: `${today.getFullYear()}-12-31`,
      };
    case 'custom': {
      if (!customStart && !customEnd) return null;
      return {
        start: customStart && isValidDateStr(customStart) ? customStart : '1900-01-01',
        end: customEnd && isValidDateStr(customEnd) ? customEnd : '2999-12-31',
      };
    }
    default:
      return null;
  }
}

export function isDateInRange(
  dateStr: string,
  range: { start: string; end: string } | null,
): boolean {
  if (!range) return true;
  return dateStr >= range.start && dateStr <= range.end;
}

export function detectDuplicates(
  expenses: Expense[],
  candidate: { amount: number; categoryId: string; title: string; date: string },
  excludeId?: string,
): DuplicateWarning | null {
  const candidatePaise = toPaise(candidate.amount);
  const normTitle = candidate.title.trim().toLowerCase();
  if (candidatePaise <= 0 || !candidate.date) return null;

  const exactMatches = expenses.filter((e) => {
    if (excludeId && e.id === excludeId) return false;
    if (e.date !== candidate.date) return false;
    if (toPaise(e.amount) !== candidatePaise) return false;
    return e.title.trim().toLowerCase() === normTitle;
  });

  if (exactMatches.length > 0) {
    return {
      matches: exactMatches,
      reason: 'An identical expense with the same title, amount, and date already exists.',
    };
  }

  const sameCatAmount = expenses.filter((e) => {
    if (excludeId && e.id === excludeId) return false;
    if (e.date !== candidate.date) return false;
    if (toPaise(e.amount) !== candidatePaise) return false;
    return e.categoryId === candidate.categoryId;
  });

  if (sameCatAmount.length > 0) {
    return {
      matches: sameCatAmount,
      reason: 'Another expense with the exact same amount and category is already recorded on this date.',
    };
  }

  return null;
}

export function compareExpensesDesc(a: Expense, b: Expense): number {
  if (a.date !== b.date) return b.date.localeCompare(a.date);
  const timeA = a.time || '00:00';
  const timeB = b.time || '00:00';
  if (timeA !== timeB) return timeB.localeCompare(timeA);
  return b.createdAt.localeCompare(a.createdAt);
}

export function generateId(prefix = 'exp'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function getSampleExpenses(): Expense[] {
  const now = new Date();
  const todayStr = toLocalDateStr(now);
  const ts = now.toISOString();

  const entries: Array<{
    daysAgo: number;
    amount: number;
    categoryId: string;
    title: string;
    time: string;
    paymentMethod: Expense['paymentMethod'];
    notes?: string;
  }> = [
    { daysAgo: 0, amount: 500, categoryId: 'grocery-household', title: 'Monthly Grocery Refill', time: '09:15', paymentMethod: 'UPI', notes: 'Rice, dal, cooking oil and spices' },
    { daysAgo: 0, amount: 300, categoryId: 'petrol', title: 'Petrol', time: '10:30', paymentMethod: 'Cash', notes: 'Two-wheeler fuel fill' },
    { daysAgo: 0, amount: 800, categoryId: 'electricity-bill', title: 'Electricity Bill', time: '11:45', paymentMethod: 'UPI', notes: 'Home electricity bill payment' },
    { daysAgo: 0, amount: 299, categoryId: 'mobile-recharge', title: 'Mobile Recharge', time: '13:10', paymentMethod: 'UPI', notes: '28-day unlimited plan' },
    { daysAgo: 0, amount: 150, categoryId: 'other-expenses', title: 'Stationery & Miscellaneous', time: '16:20', paymentMethod: 'Cash' },

    { daysAgo: 1, amount: 240, categoryId: 'vegetables-fruits', title: 'Fresh Vegetables & Apples', time: '08:25', paymentMethod: 'Cash' },
    { daysAgo: 1, amount: 68, categoryId: 'milk-dairy', title: 'Milk & Curd', time: '07:10', paymentMethod: 'UPI' },
    { daysAgo: 2, amount: 649, categoryId: 'internet-wifi', title: 'Home Broadband Plan', time: '12:00', paymentMethod: 'Debit Card' },
    { daysAgo: 2, amount: 420, categoryId: 'food-restaurant', title: 'Family Dinner Out', time: '20:15', paymentMethod: 'Credit Card' },
    { daysAgo: 3, amount: 1150, categoryId: 'medical-healthcare', title: 'Pharmacy & Clinic Visit', time: '17:40', paymentMethod: 'UPI' },
    { daysAgo: 4, amount: 190, categoryId: 'vegetables-fruits', title: 'Leafy Greens & Tomatoes', time: '08:50', paymentMethod: 'Cash' },
    { daysAgo: 5, amount: 1450, categoryId: 'clothing-shopping', title: 'Winter Jacket', time: '18:05', paymentMethod: 'Credit Card' },
    { daysAgo: 6, amount: 350, categoryId: 'personal-care', title: 'Haircut & Grooming', time: '15:30', paymentMethod: 'Cash' },
    { daysAgo: 7, amount: 1320, categoryId: 'grocery-household', title: 'Supermarket Provisions', time: '11:10', paymentMethod: 'UPI' },
    { daysAgo: 9, amount: 550, categoryId: 'entertainment', title: 'Movie Tickets & Popcorn', time: '19:00', paymentMethod: 'UPI' },
    { daysAgo: 11, amount: 900, categoryId: 'vehicle-maintenance', title: 'Bike Servicing & Oil Change', time: '10:00', paymentMethod: 'Cash' },
    { daysAgo: 12, amount: 280, categoryId: 'water-bill', title: 'Municipal Water Bill', time: '09:30', paymentMethod: 'Bank Transfer' },
    { daysAgo: 14, amount: 8500, categoryId: 'rent-housing', title: 'Monthly House Rent', time: '09:00', paymentMethod: 'Bank Transfer' },
    { daysAgo: 16, amount: 480, categoryId: 'education-books', title: 'Reference Books & Notes', time: '14:20', paymentMethod: 'UPI' },
    { daysAgo: 19, amount: 720, categoryId: 'travel-transport', title: 'Train & Auto Fare', time: '06:45', paymentMethod: 'UPI' },
    { daysAgo: 21, amount: 1200, categoryId: 'family-expenses', title: 'Parents Gift & Sweets', time: '16:00', paymentMethod: 'UPI' },
    { daysAgo: 25, amount: 2100, categoryId: 'diesel', title: 'Diesel Tank Fill', time: '08:15', paymentMethod: 'Debit Card' },
    { daysAgo: 28, amount: 650, categoryId: 'electronic-repairs', title: 'Mixer Grinder Repair', time: '13:45', paymentMethod: 'Cash' },

    { daysAgo: 42, amount: 8500, categoryId: 'rent-housing', title: 'House Rent (Last Month)', time: '09:00', paymentMethod: 'Bank Transfer' },
    { daysAgo: 45, amount: 2400, categoryId: 'grocery-household', title: 'Bulk Monthly Grocery', time: '11:20', paymentMethod: 'UPI' },
    { daysAgo: 48, amount: 1650, categoryId: 'electricity-bill', title: 'Electricity Bill', time: '10:30', paymentMethod: 'UPI' },
    { daysAgo: 52, amount: 3200, categoryId: 'electronic-items', title: 'Wireless Earbuds', time: '17:00', paymentMethod: 'Credit Card' },
    { daysAgo: 75, amount: 8500, categoryId: 'rent-housing', title: 'House Rent', time: '09:00', paymentMethod: 'Bank Transfer' },
    { daysAgo: 80, amount: 2150, categoryId: 'grocery-household', title: 'Grocery & Staples', time: '10:15', paymentMethod: 'UPI' },
    { daysAgo: 85, amount: 1850, categoryId: 'travel-transport', title: 'Weekend Trip Fuel & Toll', time: '07:00', paymentMethod: 'Debit Card' },
    { daysAgo: 110, amount: 8500, categoryId: 'rent-housing', title: 'House Rent', time: '09:00', paymentMethod: 'Bank Transfer' },
    { daysAgo: 115, amount: 2600, categoryId: 'medical-healthcare', title: 'Annual Health Checkup', time: '08:30', paymentMethod: 'Credit Card' },
    { daysAgo: 140, amount: 8500, categoryId: 'rent-housing', title: 'House Rent', time: '09:00', paymentMethod: 'Bank Transfer' },
    { daysAgo: 145, amount: 1950, categoryId: 'clothing-shopping', title: 'Festival Shopping', time: '18:30', paymentMethod: 'UPI' },
  ];

  return entries.map((item, idx) => ({
    id: `sample_${Date.now()}_${idx}`,
    amount: item.amount,
    categoryId: item.categoryId,
    title: item.title,
    date: shiftDateStr(todayStr, -item.daysAgo),
    time: item.time,
    paymentMethod: item.paymentMethod,
    notes: item.notes,
    createdAt: ts,
    updatedAt: ts,
  }));
}

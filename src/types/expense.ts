export type PaymentMethod =
  | 'Cash'
  | 'UPI'
  | 'Debit Card'
  | 'Credit Card'
  | 'Bank Transfer'
  | 'Other';

export const PAYMENT_METHODS: PaymentMethod[] = [
  'Cash',
  'UPI',
  'Debit Card',
  'Credit Card',
  'Bank Transfer',
  'Other',
];

export type NavSection =
  | 'dashboard'
  | 'add'
  | 'transactions'
  | 'date-wise'
  | 'categories'
  | 'income'
  | 'recurring'
  | 'reports'
  | 'install'
  | 'settings';

export type IncomeSource =
  | 'Salary'
  | 'Business'
  | 'Freelance'
  | 'Investment'
  | 'Gift'
  | 'Other';

export const INCOME_SOURCES: IncomeSource[] = [
  'Salary',
  'Business',
  'Freelance',
  'Investment',
  'Gift',
  'Other',
];

export type RecurringFrequency = 'daily' | 'weekly' | 'monthly' | 'yearly';

export const RECURRING_FREQUENCIES: Array<{ value: RecurringFrequency; label: string }> = [
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'yearly', label: 'Yearly' },
];

export type DateFilterPreset =
  | 'all'
  | 'today'
  | 'yesterday'
  | 'last7'
  | 'thisMonth'
  | 'lastMonth'
  | 'thisYear'
  | 'custom';

export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP' | 'AED';
export type DateFormatOption = 'DD/MM/YYYY' | 'MM/DD/YYYY' | 'YYYY-MM-DD';
export type AppLanguage = 'en' | 'hi';
export type ExportFileFormat = 'pdf' | 'csv';

export type ExportReportType =
  | 'all'
  | 'daily'
  | 'monthly'
  | 'yearly'
  | 'category'
  | 'custom';

export interface CurrencyConfig {
  code: CurrencyCode;
  symbol: string;
  pdfLabel: string;
  label: string;
  locale: string;
}

export const CURRENCY_OPTIONS: CurrencyConfig[] = [
  { code: 'INR', symbol: '₹', pdfLabel: 'Rs.', label: 'Indian Rupee (INR ₹)', locale: 'en-IN' },
  { code: 'USD', symbol: '$', pdfLabel: 'USD', label: 'US Dollar (USD $)', locale: 'en-US' },
  { code: 'EUR', symbol: '€', pdfLabel: 'EUR', label: 'Euro (EUR €)', locale: 'en-IE' },
  { code: 'GBP', symbol: '£', pdfLabel: 'GBP', label: 'British Pound (GBP £)', locale: 'en-GB' },
  { code: 'AED', symbol: 'د.إ', pdfLabel: 'AED', label: 'UAE Dirham (AED)', locale: 'en-AE' },
];

export const DATE_FORMAT_OPTIONS: Array<{ value: DateFormatOption; label: string; example: string }> = [
  { value: 'DD/MM/YYYY', label: 'DD/MM/YYYY (Indian Standard)', example: '23/12/2026' },
  { value: 'MM/DD/YYYY', label: 'MM/DD/YYYY (US Standard)', example: '12/23/2026' },
  { value: 'YYYY-MM-DD', label: 'YYYY-MM-DD (ISO Standard)', example: '2026-12-23' },
];

export interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
  isDefault: boolean;
  createdAt: string;
}

export interface Expense {
  id: string;
  /** Stored as exact decimal amount. All arithmetic converts to integer minor units (paise/cents). */
  amount: number;
  categoryId: string;
  title: string;
  /** YYYY-MM-DD in local time */
  date: string;
  /** Optional HH:MM (24-hour) */
  time?: string;
  paymentMethod: PaymentMethod;
  notes?: string;
  /** Compressed base64 data URL stored in IndexedDB */
  receiptImage?: string;
  receiptName?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Income {
  id: string;
  amount: number;
  source: IncomeSource;
  title: string;
  /** YYYY-MM-DD in local time */
  date: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface RecurringExpense {
  id: string;
  title: string;
  amount: number;
  categoryId: string;
  paymentMethod: PaymentMethod;
  frequency: RecurringFrequency;
  /** YYYY-MM-DD in local time */
  nextDueDate: string;
  notes?: string;
  active: boolean;
  lastLoggedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ExportPreferences {
  defaultFormat: ExportFileFormat;
  includeNotes: boolean;
  includeCategorySummary: boolean;
  includeReceiptFlag: boolean;
  filePrefix: string;
}

export interface AppSettings {
  id: 'app-settings';
  appName: string;
  theme: 'light' | 'dark';
  currency: CurrencyCode;
  dateFormat: DateFormatOption;
  language: AppLanguage;
  showDecimals: boolean;
  monthlyBudget: number;
  categoryBudgets?: Record<string, number>;
  remindersEnabled?: boolean;
  dailyReminderTime?: string;
  defaultPaymentMethod: PaymentMethod;
  exportPrefs: ExportPreferences;
  apkDownloadUrl?: string;
  customShareUrl?: string;
  githubRepo?: string;
  updateManifestUrl?: string;
  lastBackupAt?: string;
  updatedAt: string;
}

export interface BackupPayload {
  appName: string;
  version: 1 | 2;
  exportedAt: string;
  expenses: Expense[];
  categories: Category[];
  incomes?: Income[];
  recurringExpenses?: RecurringExpense[];
  settings?: AppSettings;
}

export interface DuplicateWarning {
  matches: Expense[];
  reason: string;
}

export type ToastKind = 'success' | 'error' | 'info' | 'warning';

export interface ToastMessage {
  id: string;
  kind: ToastKind;
  title: string;
  description?: string;
}

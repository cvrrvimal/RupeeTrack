import {
  ArrowRight,
  Database,
  Download,
  FileSpreadsheet,
  FolderKanban,
  Info,
  Moon,
  ShieldCheck,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import { ChangeEvent, useEffect, useMemo, useRef, useState } from 'react';
import { BrandLogoMark, BrandWordmark } from './BrandLogo';
import {
  AppLanguage,
  AppSettings,
  BackupPayload,
  CURRENCY_OPTIONS,
  Category,
  CurrencyCode,
  DATE_FORMAT_OPTIONS,
  DateFormatOption,
  Expense,
  ExportFileFormat,
  Income,
  PAYMENT_METHODS,
  PaymentMethod,
  RecurringExpense,
} from '../types/expense';
import { formatBytes, formatDateByPreference, formatINR, sumAmounts } from '../utils/currency';
import {
  exportBackupJson,
  exportExpensesToCsv,
  exportReportToPdf,
  parseAndValidateBackup,
} from '../utils/exportUtils';
import { getTranslations } from '../utils/i18n';

const APP_VERSION = '2.0.0';

interface SettingsViewProps {
  expenses: Expense[];
  incomes: Income[];
  recurringExpenses: RecurringExpense[];
  categories: Category[];
  settings: AppSettings;
  onUpdateSettings: (partial: Partial<AppSettings>) => Promise<void>;
  onRestoreBackup: (payload: BackupPayload, mode: 'merge' | 'replace') => Promise<void>;
  onLoadSampleData: () => Promise<void>;
  onClearAllExpenses: () => Promise<void>;
  onOpenCategories: () => void;
  onOpenDownloadCenter: () => void;
  onNotify: (title: string, description?: string, kind?: 'success' | 'error' | 'warning' | 'info') => void;
}

export function SettingsView({
  expenses,
  incomes,
  recurringExpenses,
  categories,
  settings,
  onUpdateSettings,
  onRestoreBackup,
  onLoadSampleData,
  onClearAllExpenses,
  onOpenCategories,
  onOpenDownloadCenter,
  onNotify,
}: SettingsViewProps) {
  const t = getTranslations(settings.language).settings;
  const tc = getTranslations(settings.language).common;
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [appNameDraft, setAppNameDraft] = useState(settings.appName || 'RupeeTrack');
  const [budgetDraft, setBudgetDraft] = useState(
    settings.monthlyBudget > 0 ? String(settings.monthlyBudget) : '',
  );
  const [prefixDraft, setPrefixDraft] = useState(
    settings.exportPrefs.filePrefix || 'rupeetrack',
  );
  const [pendingBackup, setPendingBackup] = useState<BackupPayload | null>(null);
  const [clearModalOpen, setClearModalOpen] = useState(false);

  // Sync local drafts if settings change externally (e.g. backup restore)
  useEffect(() => {
    setAppNameDraft(settings.appName || 'RupeeTrack');
    setBudgetDraft(settings.monthlyBudget > 0 ? String(settings.monthlyBudget) : '');
    setPrefixDraft(settings.exportPrefs.filePrefix || 'rupeetrack');
  }, [settings.appName, settings.monthlyBudget, settings.exportPrefs.filePrefix]);

  const totalSpent = useMemo(() => sumAmounts(expenses), [expenses]);
  const customCatCount = useMemo(
    () => categories.filter((c) => !c.isDefault).length,
    [categories],
  );
  const approxStorageBytes = useMemo(() => {
    try {
      return new Blob([
        JSON.stringify({ expenses, incomes, recurringExpenses, categories, settings }),
      ]).size;
    } catch {
      return 0;
    }
  }, [expenses, incomes, recurringExpenses, categories, settings]);

  const handleSaveAppName = async () => {
    const clean = appNameDraft.trim().slice(0, 48) || 'RupeeTrack';
    setAppNameDraft(clean);
    await onUpdateSettings({ appName: clean });
    onNotify('App Name Updated', clean);
  };

  const handleBudgetSave = async () => {
    const num = Number(budgetDraft);
    const nextBudget = Number.isFinite(num) && num > 0 ? Math.round(num) : 0;
    await onUpdateSettings({ monthlyBudget: nextBudget });
    onNotify(
      nextBudget > 0 ? 'Monthly Budget Updated' : 'Monthly Budget Removed',
      nextBudget > 0
        ? `Target set to ${formatINR(nextBudget, false, settings.currency)} per month.`
        : undefined,
    );
  };

  const handleSavePrefix = async () => {
    const clean =
      prefixDraft
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, '_')
        .slice(0, 36) || 'rupeetrack';
    setPrefixDraft(clean);
    await onUpdateSettings({
      exportPrefs: { ...settings.exportPrefs, filePrefix: clean },
    });
    onNotify('Filename Prefix Saved', `${clean}_*.pdf / .csv`);
  };

  const handleDownloadBackup = async () => {
    const exportedAt = exportBackupJson(
      expenses,
      categories,
      settings,
      incomes,
      recurringExpenses,
    );
    await onUpdateSettings({ lastBackupAt: exportedAt });
    onNotify(
      'Backup Downloaded',
      `Saved ${expenses.length} expenses, ${incomes.length} incomes, ${recurringExpenses.length} recurring items & ${categories.length} categories.`,
    );
  };

  const handleBackupFileSelected = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = parseAndValidateBackup(String(reader.result));
        setPendingBackup(parsed);
      } catch (err) {
        onNotify(
          'Invalid Backup File',
          err instanceof Error ? err.message : 'Please select a valid JSON backup.',
          'error',
        );
      }
    };
    reader.onerror = () => {
      onNotify('Read Error', 'Could not read the selected file.', 'error');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleConfirmRestore = async (mode: 'merge' | 'replace') => {
    if (!pendingBackup) return;
    await onRestoreBackup(pendingBackup, mode);
    setPendingBackup(null);
  };

  const handleQuickCsv = () => {
    exportExpensesToCsv({
      expenses,
      categories,
      filenamePrefix: `${settings.exportPrefs.filePrefix}_all_expenses`,
      currency: settings.currency,
      dateFormat: settings.dateFormat,
      includeNotes: settings.exportPrefs.includeNotes,
      includeReceiptFlag: settings.exportPrefs.includeReceiptFlag,
      reportTitle: `${settings.appName} — Complete Expense Records`,
    });
    onNotify('CSV Exported', `${expenses.length} expenses downloaded.`);
  };

  const handleQuickPdf = () => {
    exportReportToPdf({
      title: 'Complete Expense Records',
      subtitle: `All-Time Ledger · ${expenses.length} transactions`,
      expenses,
      categories,
      appName: settings.appName,
      currency: settings.currency,
      dateFormat: settings.dateFormat,
      showDecimals: settings.showDecimals,
      includeNotes: settings.exportPrefs.includeNotes,
      includeCategorySummary: settings.exportPrefs.includeCategorySummary,
      filenamePrefix: `${settings.exportPrefs.filePrefix}_all_expenses`,
    });
    onNotify('PDF Exported', 'Complete printable expense report downloaded.');
  };

  return (
    <div className="animate-view-enter max-w-4xl space-y-5">
      {/* 1. App Name & Brand Identity */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <BrandLogoMark size={56} alt={`${settings.appName || 'RupeeTrack'} app logo`} />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <BrandWordmark name={settings.appName || 'RupeeTrack'} size="lg" />
              </div>
              <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400 mt-0.5">
                Every Rupee, Every Expense, Under Control.
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                हर रुपये का हिसाब, हर खर्च पर नियंत्रण।
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {[
              { hex: '#10B981', name: 'Emerald' },
              { hex: '#FFFFFF', name: 'White' },
              { hex: '#0F172A', name: 'Deep Navy' },
              { hex: '#FBBF24', name: 'Soft Gold' },
            ].map((swatch) => (
              <div
                key={swatch.hex}
                title={`${swatch.name} (${swatch.hex})`}
                className="flex flex-col items-center gap-1"
              >
                <span
                  className="w-6 h-6 rounded-lg border border-slate-200 dark:border-slate-700 shadow-xs"
                  style={{ backgroundColor: swatch.hex }}
                />
                <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                  {swatch.hex}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-end gap-3 pt-1 border-t border-slate-100 dark:border-slate-800">
          <div className="flex-1 pt-3 sm:pt-0">
            <label htmlFor="settings-app-name" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              {t.appNameLabel}
            </label>
            <input
              id="settings-app-name"
              type="text"
              maxLength={48}
              value={appNameDraft}
              onChange={(e) => setAppNameDraft(e.target.value)}
              className="w-full px-3.5 py-2.5 min-h-[42px] rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
            />
          </div>
          <button
            type="button"
            onClick={handleSaveAppName}
            className="px-5 py-2.5 min-h-[42px] rounded-xl bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-[#0F172A] text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
          >
            {t.save}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-1 text-xs">
          <a
            href="/rupeetrack-logo-1024.png"
            download="rupeetrack-logo-1024.png"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-medium transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            Master Logo (1024×1024 PNG)
          </a>
          <a
            href="/rupeetrack-adaptive-foreground-1024.png"
            download="rupeetrack-adaptive-foreground-1024.png"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-medium transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            Adaptive Android Icon (Transparent)
          </a>
          <a
            href="/icon.svg"
            download="rupeetrack-icon.svg"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-medium transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            Vector SVG
          </a>
        </div>
      </section>

      {/* 2. Appearance, Currency, Date Format & Language */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-5">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {t.appearanceFormat}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{t.appearanceFormatDesc}</p>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {/* Theme */}
          <div className="py-4 first:pt-1 flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{t.themeMode}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">{t.themeModeDesc}</p>
            </div>
            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 shrink-0">
              <button
                type="button"
                onClick={() => onUpdateSettings({ theme: 'light' })}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  settings.theme === 'light'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
                {t.light}
              </button>
              <button
                type="button"
                onClick={() => onUpdateSettings({ theme: 'dark' })}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  settings.theme === 'dark'
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
                {t.dark}
              </button>
            </div>
          </div>

          {/* Language Selection */}
          <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{t.language}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">{t.languageDesc}</p>
            </div>
            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 shrink-0 self-start sm:self-auto">
              {([
                { id: 'en' as AppLanguage, label: 'English' },
                { id: 'hi' as AppLanguage, label: 'हिन्दी (Hindi)' },
              ]).map((lang) => (
                <button
                  key={lang.id}
                  type="button"
                  onClick={() => {
                    onUpdateSettings({ language: lang.id });
                    onNotify(
                      lang.id === 'hi' ? 'भाषा बदली गई' : 'Language Updated',
                      lang.id === 'hi' ? 'अब ऐप हिन्दी में दिख रहा है।' : 'Display language set to English.',
                    );
                  }}
                  className={`px-3.5 py-1.5 min-h-[36px] rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    settings.language === lang.id
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {lang.label}
                </button>
              ))}
            </div>
          </div>

          {/* Currency Selection */}
          <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{t.currency}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">{t.currencyDesc}</p>
            </div>
            <select
              aria-label="Currency selection"
              value={settings.currency}
              onChange={(e) => {
                const code = e.target.value as CurrencyCode;
                onUpdateSettings({ currency: code });
                onNotify('Currency Updated', `Now displaying amounts in ${code}.`);
              }}
              className="sm:w-56 px-3 py-2 min-h-[40px] rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100"
            >
              {CURRENCY_OPTIONS.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          {/* Date Format Selection */}
          <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{t.dateFormat}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">{t.dateFormatDesc}</p>
            </div>
            <select
              aria-label="Date format selection"
              value={settings.dateFormat}
              onChange={(e) => {
                const fmt = e.target.value as DateFormatOption;
                onUpdateSettings({ dateFormat: fmt });
                onNotify('Date Format Updated', `Format set to ${fmt}.`);
              }}
              className="sm:w-56 px-3 py-2 min-h-[40px] rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100"
            >
              {DATE_FORMAT_OPTIONS.map((d) => (
                <option key={d.value} value={d.value}>
                  {d.value} — {d.example}
                </option>
              ))}
            </select>
          </div>

          {/* Decimal display */}
          <div className="py-4 flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{t.showDecimals}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">{t.showDecimalsDesc}</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.showDecimals}
              onClick={() => onUpdateSettings({ showDecimals: !settings.showDecimals })}
              className={`relative w-11 h-6 rounded-full transition-colors shrink-0 cursor-pointer ${
                settings.showDecimals ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <span
                className={`block w-4 h-4 rounded-full bg-white shadow-xs transition-transform ${
                  settings.showDecimals ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {/* Default Payment Method */}
          <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{t.defaultPayment}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">{t.defaultPaymentDesc}</p>
            </div>
            <select
              aria-label="Default payment method"
              value={settings.defaultPaymentMethod}
              onChange={(e) =>
                onUpdateSettings({ defaultPaymentMethod: e.target.value as PaymentMethod })
              }
              className="sm:w-44 px-3 py-2 min-h-[40px] rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100"
            >
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          {/* Monthly Budget Target */}
          <div className="py-4 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{t.monthlyBudget}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">{t.monthlyBudgetDesc}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <input
                type="number"
                min="0"
                step="100"
                placeholder="e.g., 25000"
                value={budgetDraft}
                onChange={(e) => setBudgetDraft(e.target.value)}
                className="w-36 px-3 py-2 min-h-[40px] rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
              />
              <button
                type="button"
                onClick={handleBudgetSave}
                className="px-4 py-2 min-h-[40px] rounded-xl bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-[#0F172A] text-xs font-semibold transition-colors cursor-pointer"
              >
                {t.save}
              </button>
            </div>
          </div>

          {/* Reminders & Alerts Toggle */}
          <div className="py-4 last:pb-1 flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                {settings.language === 'hi' ? 'बिल और रिमाइंडर अलर्ट' : 'Bill & Recurring Reminders'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {settings.language === 'hi'
                  ? 'देय नियमित खर्चों की सूचना डैशबोर्ड पर दिखाएँ'
                  : 'Show overdue and due-today recurring bill alerts on your dashboard'}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.remindersEnabled ?? true}
              onClick={() =>
                onUpdateSettings({ remindersEnabled: !(settings.remindersEnabled ?? true) })
              }
              className={`relative w-11 h-6 rounded-full transition-colors shrink-0 cursor-pointer ${
                settings.remindersEnabled ?? true ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <span
                className={`block w-4 h-4 rounded-full bg-white shadow-xs transition-transform ${
                  settings.remindersEnabled ?? true ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </div>
      </section>

      {/* 3. Expense Categories Management */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <span className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <FolderKanban className="w-5 h-5" />
          </span>
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {t.categoriesMgmt}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              {t.categoriesMgmtDesc} ({categories.length} total · {customCatCount} custom)
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenCategories}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[40px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-medium text-slate-800 dark:text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {t.manageCategories}
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </section>

      {/* 4. Export & Download Settings */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {t.exportSettings}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              {t.exportSettingsDesc} ({expenses.length} records ·{' '}
              {formatINR(totalSpent, settings.showDecimals, settings.currency)})
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenDownloadCenter}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[40px] rounded-xl bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-[#0F172A] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            {t.openDownloadCenter}
          </button>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          <div className="py-3.5 flex items-center justify-between gap-4">
            <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
              {t.defaultExportFormat}
            </span>
            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 shrink-0">
              {(['pdf', 'csv'] as ExportFileFormat[]).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() =>
                    onUpdateSettings({
                      exportPrefs: { ...settings.exportPrefs, defaultFormat: fmt },
                    })
                  }
                  className={`px-3.5 py-1.5 min-h-[34px] rounded-lg text-xs font-semibold uppercase transition-colors cursor-pointer ${
                    settings.exportPrefs.defaultFormat === fmt
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {fmt}
                </button>
              ))}
            </div>
          </div>

          <div className="py-3.5 flex items-center justify-between gap-4">
            <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
              {t.includeNotesExport}
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={settings.exportPrefs.includeNotes}
              onClick={() =>
                onUpdateSettings({
                  exportPrefs: {
                    ...settings.exportPrefs,
                    includeNotes: !settings.exportPrefs.includeNotes,
                  },
                })
              }
              className={`relative w-11 h-6 rounded-full transition-colors shrink-0 cursor-pointer ${
                settings.exportPrefs.includeNotes ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <span
                className={`block w-4 h-4 rounded-full bg-white shadow-xs transition-transform ${
                  settings.exportPrefs.includeNotes ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          <div className="py-3.5 flex items-center justify-between gap-4">
            <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
              {t.includeSummaryPdf}
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={settings.exportPrefs.includeCategorySummary}
              onClick={() =>
                onUpdateSettings({
                  exportPrefs: {
                    ...settings.exportPrefs,
                    includeCategorySummary: !settings.exportPrefs.includeCategorySummary,
                  },
                })
              }
              className={`relative w-11 h-6 rounded-full transition-colors shrink-0 cursor-pointer ${
                settings.exportPrefs.includeCategorySummary
                  ? 'bg-emerald-500'
                  : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <span
                className={`block w-4 h-4 rounded-full bg-white shadow-xs transition-transform ${
                  settings.exportPrefs.includeCategorySummary ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          <div className="py-3.5 flex items-center justify-between gap-4">
            <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
              {t.includeReceiptCsv}
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={settings.exportPrefs.includeReceiptFlag}
              onClick={() =>
                onUpdateSettings({
                  exportPrefs: {
                    ...settings.exportPrefs,
                    includeReceiptFlag: !settings.exportPrefs.includeReceiptFlag,
                  },
                })
              }
              className={`relative w-11 h-6 rounded-full transition-colors shrink-0 cursor-pointer ${
                settings.exportPrefs.includeReceiptFlag
                  ? 'bg-emerald-500'
                  : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <span
                className={`block w-4 h-4 rounded-full bg-white shadow-xs transition-transform ${
                  settings.exportPrefs.includeReceiptFlag ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          <div className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
              {t.filePrefix}
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <input
                type="text"
                maxLength={36}
                value={prefixDraft}
                onChange={(e) => setPrefixDraft(e.target.value)}
                className="w-44 px-3 py-2 min-h-[38px] rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-900 dark:text-slate-100"
              />
              <button
                type="button"
                onClick={handleSavePrefix}
                className="px-3.5 py-2 min-h-[38px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-medium text-slate-800 dark:text-slate-100 cursor-pointer"
              >
                {t.save}
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            disabled={expenses.length === 0}
            onClick={handleQuickCsv}
            className="flex items-center gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 hover:border-emerald-500 disabled:opacity-50 text-left transition-colors cursor-pointer"
          >
            <span className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/70 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-4 h-4" />
            </span>
            <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
              {t.quickCsv}
            </span>
          </button>

          <button
            type="button"
            disabled={expenses.length === 0}
            onClick={handleQuickPdf}
            className="flex items-center gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 hover:border-emerald-500 disabled:opacity-50 text-left transition-colors cursor-pointer"
          >
            <span className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/70 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Download className="w-4 h-4" />
            </span>
            <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
              {t.quickPdf}
            </span>
          </button>
        </div>
      </section>

      {/* 5. Data Backup & Restore */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {t.backupRestore}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{t.backupRestoreDesc}</p>
          <p className="text-xs text-emerald-700 dark:text-emerald-400 mt-2">
            {settings.lastBackupAt
              ? `${t.lastBackup}: ${formatDateByPreference(settings.lastBackupAt.slice(0, 10), settings.dateFormat)}`
              : t.noBackupYet}
          </p>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={handleBackupFileSelected}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={handleDownloadBackup}
            className="flex items-center gap-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 hover:border-emerald-500 text-left transition-colors cursor-pointer"
          >
            <span className="w-10 h-10 rounded-xl bg-sky-50 dark:bg-sky-950/70 text-sky-700 dark:text-sky-400 flex items-center justify-center shrink-0">
              <Database className="w-5 h-5" />
            </span>
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {t.downloadBackup}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {t.downloadBackupDesc}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 hover:border-emerald-500 text-left transition-colors cursor-pointer"
          >
            <span className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <Upload className="w-5 h-5" />
            </span>
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {t.restoreBackup}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {t.restoreBackupDesc}
              </p>
            </div>
          </button>
        </div>

        <div className="pt-3 flex flex-wrap items-center gap-3 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={onLoadSampleData}
            className="px-4 py-2.5 min-h-[40px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-medium text-slate-800 dark:text-slate-100 transition-colors cursor-pointer"
          >
            {t.loadSampleBtn}
          </button>
          <button
            type="button"
            disabled={expenses.length === 0}
            onClick={() => setClearModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[40px] rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 hover:bg-red-100 dark:hover:bg-red-950/70 disabled:opacity-40 text-xs font-medium text-red-700 dark:text-red-400 transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            {t.clearAllBtn}
          </button>
        </div>
      </section>

      {/* 6. Privacy & Data Security + App Information & Version */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-2.5">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {t.privacyTitle}
            </h2>
          </div>
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            {t.privacyBody}
          </p>
        </section>

        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-2.5">
          <div className="flex items-center gap-2.5">
            <Info className="w-5 h-5 text-slate-600 dark:text-slate-400 shrink-0" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {t.appInfoTitle}
            </h2>
          </div>
          <div className="text-xs text-slate-600 dark:text-slate-400 space-y-1.5 tabular-nums">
            <div className="flex justify-between gap-2">
              <span>Application</span>
              <span className="font-medium text-slate-900 dark:text-slate-100 truncate">
                {settings.appName}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span>Version</span>
              <span className="font-mono text-slate-900 dark:text-slate-100">v{APP_VERSION}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span>Local Database</span>
              <span className="text-slate-900 dark:text-slate-100">IndexedDB (Offline-Ready)</span>
            </div>
            <div className="flex justify-between gap-2">
              <span>Stored Records</span>
              <span className="font-mono text-slate-900 dark:text-slate-100">
                {expenses.length} exp · {incomes.length} inc · {recurringExpenses.length} rec · {categories.length} cat
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span>Estimated Data Size</span>
              <span className="font-mono text-slate-900 dark:text-slate-100">
                {formatBytes(approxStorageBytes)}
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* Restore Backup Modal */}
      {pendingBackup && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={() => setPendingBackup(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-6 space-y-4 animate-view-enter"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Restore Backup
            </h3>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 text-sm space-y-1.5">
              <p className="text-slate-700 dark:text-slate-300 tabular-nums">
                Expenses in file:{' '}
                <strong className="text-slate-900 dark:text-slate-100">
                  {pendingBackup.expenses.length}
                </strong>
              </p>
              <p className="text-slate-700 dark:text-slate-300 tabular-nums">
                Categories in file:{' '}
                <strong className="text-slate-900 dark:text-slate-100">
                  {pendingBackup.categories.length}
                </strong>
              </p>
              {pendingBackup.incomes && (
                <p className="text-slate-700 dark:text-slate-300 tabular-nums">
                  Income entries in file:{' '}
                  <strong className="text-slate-900 dark:text-slate-100">
                    {pendingBackup.incomes.length}
                  </strong>
                </p>
              )}
              {pendingBackup.recurringExpenses && (
                <p className="text-slate-700 dark:text-slate-300 tabular-nums">
                  Recurring schedules in file:{' '}
                  <strong className="text-slate-900 dark:text-slate-100">
                    {pendingBackup.recurringExpenses.length}
                  </strong>
                </p>
              )}
              <p className="text-slate-500 dark:text-slate-400 text-xs">
                Exported on{' '}
                {formatDateByPreference(pendingBackup.exportedAt.slice(0, 10), settings.dateFormat)}
              </p>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Choose <strong>Merge</strong> to add only missing entries without deleting existing
              records, or <strong>Replace All</strong> to match the backup exactly.
            </p>
            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPendingBackup(null)}
                className="px-4 py-2 min-h-[40px] rounded-xl text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                {tc.cancel}
              </button>
              <button
                type="button"
                onClick={() => handleConfirmRestore('merge')}
                className="px-4 py-2 min-h-[40px] rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
              >
                Merge Records
              </button>
              <button
                type="button"
                onClick={() => handleConfirmRestore('replace')}
                className="px-4 py-2 min-h-[40px] rounded-xl text-xs font-medium bg-red-600 hover:bg-red-700 text-white cursor-pointer"
              >
                Replace All
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Clear All Data Confirmation Modal with Backup First safeguard */}
      {clearModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={() => setClearModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-6 space-y-4 animate-view-enter"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              {t.clearAllBtn}?
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              This will permanently delete all <strong>{expenses.length}</strong> recorded expenses
              from this device. Your custom categories and settings will remain saved.
            </p>
            <button
              type="button"
              onClick={handleDownloadBackup}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 text-sky-800 dark:text-sky-200 text-xs font-semibold hover:bg-sky-100 dark:hover:bg-sky-950 transition-colors cursor-pointer"
            >
              <Database className="w-4 h-4" />
              Download Safety Backup First
            </button>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setClearModalOpen(false)}
                className="px-4 py-2 min-h-[40px] rounded-xl text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                {tc.cancel}
              </button>
              <button
                type="button"
                onClick={async () => {
                  await onClearAllExpenses();
                  setClearModalOpen(false);
                }}
                className="px-4 py-2 min-h-[40px] rounded-xl text-xs font-medium bg-red-600 hover:bg-red-700 text-white cursor-pointer"
              >
                Yes, {t.clearAllBtn}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

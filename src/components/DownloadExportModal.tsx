import { Download, FileSpreadsheet, FileText, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  AppSettings,
  Category,
  Expense,
  ExportFileFormat,
  ExportReportType,
} from '../types/expense';
import {
  formatDateByPreference,
  formatINR,
  getMonthKey,
  getMonthLabel,
  getTodayStr,
  getYearKey,
  shiftDateStr,
  sumAmounts,
} from '../utils/currency';
import { exportExpensesToCsv, exportReportToPdf } from '../utils/exportUtils';
import { getTranslations } from '../utils/i18n';

interface DownloadExportModalProps {
  open: boolean;
  onClose: () => void;
  expenses: Expense[];
  categories: Category[];
  settings: AppSettings;
  onExported: (title: string, description: string) => void;
}

export function DownloadExportModal({
  open,
  onClose,
  expenses,
  categories,
  settings,
  onExported,
}: DownloadExportModalProps) {
  const t = getTranslations(settings.language).exportModal;
  const todayStr = getTodayStr();

  const [reportType, setReportType] = useState<ExportReportType>('all');
  const [format, setFormat] = useState<ExportFileFormat>(settings.exportPrefs.defaultFormat || 'pdf');
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [selectedMonth, setSelectedMonth] = useState(getMonthKey(todayStr));
  const [selectedYear, setSelectedYear] = useState(Number(getYearKey(todayStr)));
  const [selectedCategoryId, setSelectedCategoryId] = useState('all');
  const [rangeStart, setRangeStart] = useState(shiftDateStr(todayStr, -29));
  const [rangeEnd, setRangeEnd] = useState(todayStr);
  const [includeNotes, setIncludeNotes] = useState(settings.exportPrefs.includeNotes);
  const [includeSummary, setIncludeSummary] = useState(settings.exportPrefs.includeCategorySummary);

  useEffect(() => {
    if (!open) return;
    setFormat(settings.exportPrefs.defaultFormat || 'pdf');
    setIncludeNotes(settings.exportPrefs.includeNotes);
    setIncludeSummary(settings.exportPrefs.includeCategorySummary);
  }, [open, settings.exportPrefs]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const availableYears = useMemo(() => {
    const set = new Set<number>([Number(getYearKey(todayStr))]);
    for (const e of expenses) {
      const y = Number(getYearKey(e.date));
      if (y) set.add(y);
    }
    return Array.from(set).sort((a, b) => b - a);
  }, [expenses, todayStr]);

  const { scopedExpenses, title, subtitle, filenameSuffix } = useMemo(() => {
    switch (reportType) {
      case 'daily':
        return {
          scopedExpenses: expenses.filter((e) => e.date === selectedDate),
          title: 'Daily Expense Report',
          subtitle: `Date: ${formatDateByPreference(selectedDate, settings.dateFormat)}`,
          filenameSuffix: `daily_${selectedDate}`,
        };
      case 'monthly': {
        const [y, m] = selectedMonth.split('-').map(Number);
        return {
          scopedExpenses: expenses.filter((e) => getMonthKey(e.date) === selectedMonth),
          title: 'Monthly Expense Report',
          subtitle: y && m ? getMonthLabel(y, m - 1) : selectedMonth,
          filenameSuffix: `monthly_${selectedMonth}`,
        };
      }
      case 'yearly': {
        const yStr = String(selectedYear);
        return {
          scopedExpenses: expenses.filter((e) => getYearKey(e.date) === yStr),
          title: 'Yearly Expense Report',
          subtitle: `Year ${selectedYear}`,
          filenameSuffix: `yearly_${selectedYear}`,
        };
      }
      case 'category': {
        const cat = categories.find((c) => c.id === selectedCategoryId);
        return {
          scopedExpenses:
            selectedCategoryId === 'all'
              ? expenses
              : expenses.filter((e) => e.categoryId === selectedCategoryId),
          title:
            selectedCategoryId === 'all'
              ? 'Category-Wise Expense Report'
              : `${cat?.name || 'Category'} Expense Report`,
          subtitle:
            selectedCategoryId === 'all'
              ? `All ${categories.length} categories combined`
              : `Filtered category: ${cat?.name || 'Selected'}`,
          filenameSuffix: selectedCategoryId === 'all' ? 'category_wise' : `cat_${selectedCategoryId}`,
        };
      }
      case 'custom': {
        const start = rangeStart || '1900-01-01';
        const end = rangeEnd || '2999-12-31';
        return {
          scopedExpenses: expenses.filter((e) => e.date >= start && e.date <= end),
          title: 'Custom Date Range Expense Report',
          subtitle: `${formatDateByPreference(start, settings.dateFormat)} to ${formatDateByPreference(end, settings.dateFormat)}`,
          filenameSuffix: `range_${rangeStart}_to_${rangeEnd}`,
        };
      }
      case 'all':
      default:
        return {
          scopedExpenses: expenses,
          title: 'Complete Expense Records',
          subtitle: `All-time ledger (${expenses.length} entries)`,
          filenameSuffix: 'all_expenses',
        };
    }
  }, [
    reportType,
    expenses,
    categories,
    selectedDate,
    selectedMonth,
    selectedYear,
    selectedCategoryId,
    rangeStart,
    rangeEnd,
    settings.dateFormat,
  ]);

  const totalAmount = useMemo(() => sumAmounts(scopedExpenses), [scopedExpenses]);

  if (!open) return null;

  const prefix = `${settings.exportPrefs.filePrefix || 'rupeetrack'}_${filenameSuffix}`;

  const handleDownload = (targetFormat: ExportFileFormat) => {
    if (scopedExpenses.length === 0) return;

    if (targetFormat === 'csv') {
      exportExpensesToCsv({
        expenses: scopedExpenses,
        categories,
        filenamePrefix: prefix,
        currency: settings.currency,
        dateFormat: settings.dateFormat,
        includeNotes,
        includeReceiptFlag: settings.exportPrefs.includeReceiptFlag,
        reportTitle: `${settings.appName} — ${title} (${subtitle})`,
      });
      onExported(
        'CSV Downloaded',
        `${scopedExpenses.length} entries · Total ${formatINR(totalAmount, settings.showDecimals, settings.currency)}`,
      );
    } else {
      exportReportToPdf({
        title,
        subtitle,
        expenses: scopedExpenses,
        categories,
        appName: settings.appName || 'RupeeTrack',
        currency: settings.currency,
        dateFormat: settings.dateFormat,
        showDecimals: settings.showDecimals,
        includeNotes,
        includeCategorySummary: includeSummary,
        filenamePrefix: prefix,
      });
      onExported(
        'PDF Report Downloaded',
        `${title} · Total ${formatINR(totalAmount, settings.showDecimals, settings.currency)}`,
      );
    }
    onClose();
  };

  const reportOptions: Array<{ id: ExportReportType; label: string }> = [
    { id: 'all', label: t.allExpenses },
    { id: 'daily', label: t.dailyReport },
    { id: 'monthly', label: t.monthlyReport },
    { id: 'yearly', label: t.yearlyReport },
    { id: 'category', label: t.categoryReport },
    { id: 'custom', label: t.customRange },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-slate-950/55 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="download-export-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-xl max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden animate-view-enter"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-start justify-between gap-3">
          <div>
            <h3
              id="download-export-modal-title"
              className="text-lg font-semibold text-slate-900 dark:text-slate-100"
            >
              {t.title}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{t.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close download modal"
            className="p-2 rounded-xl text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Report Type Grid */}
          <div>
            <span className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-2">
              {t.reportType}
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {reportOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setReportType(opt.id)}
                  className={`px-3 py-2.5 min-h-[40px] rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                    reportType === opt.id
                      ? 'bg-emerald-600 dark:bg-emerald-500 border-emerald-600 dark:border-emerald-500 text-white dark:text-[#0F172A]'
                      : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Dynamic Scope Picker */}
          {reportType === 'daily' && (
            <div>
              <label htmlFor="exp-modal-date" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                {t.selectDate}
              </label>
              <input
                id="exp-modal-date"
                type="date"
                value={selectedDate}
                onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
                className="w-full px-3.5 py-2.5 min-h-[42px] rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
              />
            </div>
          )}

          {reportType === 'monthly' && (
            <div>
              <label htmlFor="exp-modal-month" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                {t.selectMonth}
              </label>
              <input
                id="exp-modal-month"
                type="month"
                value={selectedMonth}
                onChange={(e) => e.target.value && setSelectedMonth(e.target.value)}
                className="w-full px-3.5 py-2.5 min-h-[42px] rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
              />
            </div>
          )}

          {reportType === 'yearly' && (
            <div>
              <label htmlFor="exp-modal-year" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                {t.selectYear}
              </label>
              <select
                id="exp-modal-year"
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 min-h-[42px] rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
              >
                {availableYears.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          )}

          {reportType === 'category' && (
            <div>
              <label htmlFor="exp-modal-cat" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                {t.selectCategory}
              </label>
              <select
                id="exp-modal-cat"
                value={selectedCategoryId}
                onChange={(e) => setSelectedCategoryId(e.target.value)}
                className="w-full px-3.5 py-2.5 min-h-[42px] rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100"
              >
                <option value="all">{t.allCategories}</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {reportType === 'custom' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="exp-modal-start" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  {t.fromDate}
                </label>
                <input
                  id="exp-modal-start"
                  type="date"
                  value={rangeStart}
                  onChange={(e) => setRangeStart(e.target.value)}
                  className="w-full px-3.5 py-2.5 min-h-[42px] rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="exp-modal-end" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  {t.toDate}
                </label>
                <input
                  id="exp-modal-end"
                  type="date"
                  value={rangeEnd}
                  onChange={(e) => setRangeEnd(e.target.value)}
                  className="w-full px-3.5 py-2.5 min-h-[42px] rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
          )}

          {/* File Format Picker */}
          <div>
            <span className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-2">
              {t.format}
            </span>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setFormat('pdf')}
                className={`flex items-center gap-3 p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                  format === 'pdf'
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-500 dark:border-emerald-400 text-emerald-900 dark:text-emerald-100'
                    : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                <FileText className="w-5 h-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <div>
                  <p className="text-sm font-semibold">PDF Report</p>
                  <p className="text-[11px] opacity-75">Clean &amp; printable</p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setFormat('csv')}
                className={`flex items-center gap-3 p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                  format === 'csv'
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-500 dark:border-emerald-400 text-emerald-900 dark:text-emerald-100'
                    : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                <FileSpreadsheet className="w-5 h-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <div>
                  <p className="text-sm font-semibold">Excel (CSV)</p>
                  <p className="text-[11px] opacity-75">UTF-8 spreadsheet</p>
                </div>
              </button>
            </div>
          </div>

          {/* Options */}
          <div className="space-y-2.5">
            <label className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={includeNotes}
                onChange={(e) => setIncludeNotes(e.target.checked)}
                className="w-4 h-4 rounded accent-emerald-600"
              />
              {t.includeNotes}
            </label>
            {format === 'pdf' && (
              <label className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeSummary}
                  onChange={(e) => setIncludeSummary(e.target.checked)}
                  className="w-4 h-4 rounded accent-emerald-600"
                />
                {t.includeCategorySummary}
              </label>
            )}
          </div>

          {/* Live Preview Summary */}
          <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>{t.matchingEntries}</span>
              <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                {scopedExpenses.length}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-500 dark:text-slate-400">{t.totalExpenditure}</span>
              <span className="text-lg font-semibold font-mono text-emerald-600 dark:text-emerald-400 tabular-nums">
                {formatINR(totalAmount, settings.showDecimals, settings.currency)}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-200/70 dark:border-slate-800">
              {t.columnsIncluded}
            </p>
            {scopedExpenses.length === 0 && (
              <p className="text-xs font-medium text-amber-700 dark:text-amber-400 pt-1">
                {t.noDataWarning}
              </p>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-4 border-t border-slate-100 dark:border-slate-800 flex flex-col-reverse sm:flex-row items-center justify-end gap-2.5 pb-safe">
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto px-4 py-2.5 min-h-[42px] rounded-xl text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          >
            {t.cancel}
          </button>
          <button
            type="button"
            disabled={scopedExpenses.length === 0}
            onClick={() => handleDownload(format)}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[42px] rounded-xl bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-400 disabled:opacity-45 text-white dark:text-[#0F172A] text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-4 h-4" />
            {format === 'csv' ? t.downloadCsv : t.downloadPdf}
          </button>
        </div>
      </div>
    </div>
  );
}

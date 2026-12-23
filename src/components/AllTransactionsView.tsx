import {
  Download,
  FileSpreadsheet,
  Image as ImageIcon,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  AppSettings,
  Category,
  DateFilterPreset,
  Expense,
  PAYMENT_METHODS,
} from '../types/expense';
import {
  compareExpensesDesc,
  formatINR,
  formatShortDate,
  formatTime12h,
  getDateRangeForPreset,
  isDateInRange,
  sumAmounts,
} from '../utils/currency';
import { exportExpensesToCsv, exportReportToPdf } from '../utils/exportUtils';
import { CategoryIcon } from './CategoryIcon';

interface AllTransactionsViewProps {
  expenses: Expense[];
  categories: Category[];
  settings: AppSettings;
  onAddExpense: () => void;
  onEditExpense: (expense: Expense) => void;
  onDeleteExpense: (expense: Expense) => void;
  onViewReceipt: (expense: Expense) => void;
  onViewCategory: (categoryId: string) => void;
  onNotify: (title: string, description?: string) => void;
}

const DATE_PRESETS: Array<{ id: DateFilterPreset; label: string }> = [
  { id: 'all', label: 'All Time' },
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: 'last7', label: 'Last 7 Days' },
  { id: 'thisMonth', label: 'This Month' },
  { id: 'lastMonth', label: 'Last Month' },
  { id: 'thisYear', label: 'This Year' },
  { id: 'custom', label: 'Custom Range' },
];

type SortOption = 'dateDesc' | 'dateAsc' | 'amountDesc' | 'amountAsc' | 'titleAsc';

export function AllTransactionsView({
  expenses,
  categories,
  settings,
  onAddExpense,
  onEditExpense,
  onDeleteExpense,
  onViewReceipt,
  onViewCategory,
  onNotify,
}: AllTransactionsViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [datePreset, setDatePreset] = useState<DateFilterPreset>('all');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [methodFilter, setMethodFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<SortOption>('dateDesc');

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories],
  );

  const filtered = useMemo(() => {
    const range = getDateRangeForPreset(datePreset, customStart, customEnd);
    const q = searchQuery.trim().toLowerCase();

    const list = expenses.filter((e) => {
      if (!isDateInRange(e.date, range)) return false;
      if (categoryFilter !== 'all' && e.categoryId !== categoryFilter) return false;
      if (methodFilter !== 'all' && e.paymentMethod !== methodFilter) return false;

      if (q) {
        const catName = (categoryMap.get(e.categoryId)?.name || '').toLowerCase();
        const hay = [
          e.title.toLowerCase(),
          catName,
          e.date,
          String(e.amount),
          e.paymentMethod.toLowerCase(),
          (e.notes || '').toLowerCase(),
        ].join(' ');
        if (!hay.includes(q)) return false;
      }

      return true;
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      switch (sortBy) {
        case 'dateAsc':
          return -compareExpensesDesc(a, b);
        case 'amountDesc':
          return b.amount - a.amount;
        case 'amountAsc':
          return a.amount - b.amount;
        case 'titleAsc':
          return a.title.localeCompare(b.title);
        case 'dateDesc':
        default:
          return compareExpensesDesc(a, b);
      }
    });

    return sorted;
  }, [expenses, searchQuery, datePreset, customStart, customEnd, categoryFilter, methodFilter, sortBy, categoryMap]);

  const filteredTotal = useMemo(() => sumAmounts(filtered), [filtered]);
  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    datePreset !== 'all' ||
    categoryFilter !== 'all' ||
    methodFilter !== 'all';

  const resetFilters = () => {
    setSearchQuery('');
    setDatePreset('all');
    setCustomStart('');
    setCustomEnd('');
    setCategoryFilter('all');
    setMethodFilter('all');
  };

  const handleExportCsv = () => {
    exportExpensesToCsv({
      expenses: filtered,
      categories,
      filenamePrefix: `${settings.exportPrefs.filePrefix}_transactions`,
      currency: settings.currency,
      dateFormat: settings.dateFormat,
      includeNotes: settings.exportPrefs.includeNotes,
      includeReceiptFlag: settings.exportPrefs.includeReceiptFlag,
      reportTitle: `${settings.appName} — Transactions Report`,
    });
    onNotify('CSV Exported', `${filtered.length} transactions saved to Excel-compatible CSV.`);
  };

  const handleExportPdf = () => {
    const presetLabel = DATE_PRESETS.find((p) => p.id === datePreset)?.label || 'All Time';
    exportReportToPdf({
      title: 'Transactions Report',
      subtitle: `Period: ${presetLabel} · ${filtered.length} matching entries`,
      expenses: filtered,
      categories,
      appName: settings.appName,
      currency: settings.currency,
      dateFormat: settings.dateFormat,
      showDecimals: settings.showDecimals,
      includeNotes: settings.exportPrefs.includeNotes,
      includeCategorySummary: settings.exportPrefs.includeCategorySummary,
      filenamePrefix: `${settings.exportPrefs.filePrefix}_transactions`,
    });
    onNotify('PDF Exported', 'Your transactions report PDF has been downloaded.');
  };

  return (
    <div className="animate-view-enter space-y-5">
      {/* Search & Filter Panel */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by item name, category, date (YYYY-MM-DD), amount, or payment method..."
              className="w-full pl-10 pr-9 py-2.5 min-h-[42px] rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="flex-1 sm:w-44 px-3 py-2.5 min-h-[42px] rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
            >
              <option value="all">All Categories</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by payment method"
              value={methodFilter}
              onChange={(e) => setMethodFilter(e.target.value)}
              className="flex-1 sm:w-36 px-3 py-2.5 min-h-[42px] rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
            >
              <option value="all">All Methods</option>
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>

            <select
              aria-label="Sort transactions"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="w-full sm:w-40 px-3 py-2.5 min-h-[42px] rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
            >
              <option value="dateDesc">Newest First</option>
              <option value="dateAsc">Oldest First</option>
              <option value="amountDesc">Highest Amount</option>
              <option value="amountAsc">Lowest Amount</option>
              <option value="titleAsc">Title (A–Z)</option>
            </select>
          </div>
        </div>

        {/* Date Filter Buttons */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {DATE_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => setDatePreset(preset.id)}
              className={`px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                datePreset === preset.id
                  ? 'bg-emerald-600 dark:bg-emerald-500 text-white dark:text-[#0F172A]'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>

        {datePreset === 'custom' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <label htmlFor="custom-start" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                From Date
              </label>
              <input
                id="custom-start"
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="w-full px-3 py-2 min-h-[40px] rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="custom-end" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                To Date
              </label>
              <input
                id="custom-end"
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="w-full px-3 py-2 min-h-[40px] rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>
        )}
      </div>

      {/* Summary & Export Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <span className="font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
            {filtered.length} {filtered.length === 1 ? 'transaction' : 'transactions'}
          </span>
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
          <span className="text-slate-600 dark:text-slate-400">
            Total:{' '}
            <strong className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {formatINR(filteredTotal, settings.showDecimals, settings.currency)}
            </strong>
          </span>
          {hasActiveFilters && (
            <>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
              <button
                type="button"
                onClick={resetFilters}
                className="text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
              >
                Reset filters
              </button>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors whitespace-nowrap cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            Export CSV
          </button>
          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={handleExportPdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            Export PDF
          </button>
        </div>
      </div>

      {/* Transactions List */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        {filtered.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {expenses.length === 0 ? 'No transactions yet' : 'No matching expenses found'}
            </p>
            <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
              {expenses.length === 0
                ? 'Add your first daily expense to start building your ledger.'
                : 'Try adjusting your search keywords or date filter.'}
            </p>
            <div className="mt-5 flex items-center justify-center gap-2.5">
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="px-4 py-2 min-h-[40px] rounded-xl bg-slate-100 dark:bg-slate-800 text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                >
                  Clear Filters
                </button>
              )}
              <button
                type="button"
                onClick={onAddExpense}
                className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-xl bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-[#0F172A] text-sm font-semibold transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Add Expense
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-xs font-medium text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Item / Title</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Payment</th>
                    <th className="py-3 px-4 text-right">Amount</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
                  {filtered.map((expense) => {
                    const cat = categoryMap.get(expense.categoryId);
                    return (
                      <tr
                        key={expense.id}
                        className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="text-slate-900 dark:text-slate-100 font-mono text-xs tabular-nums">
                            {formatShortDate(expense.date, settings.dateFormat)}
                          </div>
                          {expense.time && (
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
                              {formatTime12h(expense.time)}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 max-w-[260px]">
                          <p className="font-medium text-slate-900 dark:text-slate-100 truncate">
                            {expense.title}
                          </p>
                          {expense.notes && (
                            <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                              {expense.notes}
                            </p>
                          )}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onViewCategory(expense.categoryId)}
                            className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors cursor-pointer"
                          >
                            <span
                              className="w-6 h-6 rounded-md flex items-center justify-center text-white shrink-0"
                              style={{ backgroundColor: cat?.color || '#6B7280' }}
                            >
                              <CategoryIcon name={cat?.icon || 'MoreHorizontal'} className="w-3.5 h-3.5" />
                            </span>
                            <span className="truncate max-w-[170px]">{cat?.name || 'Other Expenses'}</span>
                          </button>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap text-xs text-slate-600 dark:text-slate-400">
                          {expense.paymentMethod}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                          {formatINR(expense.amount, settings.showDecimals, settings.currency)}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap text-right">
                          <div className="inline-flex items-center gap-1">
                            {expense.receiptImage && (
                              <button
                                type="button"
                                onClick={() => onViewReceipt(expense)}
                                title="View receipt"
                                aria-label={`View receipt for ${expense.title}`}
                                className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                              >
                                <ImageIcon className="w-4 h-4" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onEditExpense(expense)}
                              title="Edit"
                              aria-label={`Edit ${expense.title}`}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteExpense(expense)}
                              title="Delete"
                              aria-label={`Delete ${expense.title}`}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Touch Rows */}
            <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((expense) => {
                const cat = categoryMap.get(expense.categoryId);
                return (
                  <div key={expense.id} className="p-4 flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <span
                        className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0 mt-0.5"
                        style={{ backgroundColor: cat?.color || '#6B7280' }}
                      >
                        <CategoryIcon name={cat?.icon || 'MoreHorizontal'} className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {expense.title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {cat?.name || 'Other Expenses'} · {expense.paymentMethod}
                        </p>
                        <p className="text-xs text-slate-400 dark:text-slate-500 font-mono tabular-nums mt-0.5">
                          {formatShortDate(expense.date, settings.dateFormat)}
                          {expense.time ? ` · ${formatTime12h(expense.time)}` : ''}
                        </p>
                        {expense.notes && (
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                            {expense.notes}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-2 shrink-0">
                      <span className="text-sm font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                        {formatINR(expense.amount, settings.showDecimals, settings.currency)}
                      </span>
                      <div className="flex items-center gap-1">
                        {expense.receiptImage && (
                          <button
                            type="button"
                            onClick={() => onViewReceipt(expense)}
                            aria-label="View receipt"
                            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <ImageIcon className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onEditExpense(expense)}
                          aria-label="Edit expense"
                          className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteExpense(expense)}
                          aria-label="Delete expense"
                          className="p-2 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

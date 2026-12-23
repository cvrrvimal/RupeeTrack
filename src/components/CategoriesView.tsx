import {
  ArrowLeft,
  Image as ImageIcon,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { FormEvent, useMemo, useState } from 'react';
import { CATEGORY_COLOR_OPTIONS, CATEGORY_ICON_OPTIONS } from '../data/defaultCategories';
import { AppSettings, Category, Expense, PAYMENT_METHODS } from '../types/expense';
import {
  compareExpensesDesc,
  formatDateByPreference,
  formatINR,
  formatShortDate,
  formatTime12h,
  fromPaise,
  generateId,
  getMonthKey,
  getTodayStr,
  getYearKey,
  sumAmounts,
  toPaise,
} from '../utils/currency';
import { CategoryIcon } from './CategoryIcon';
import { ConfirmModal } from './ConfirmModal';

interface CategoriesViewProps {
  expenses: Expense[];
  categories: Category[];
  settings: AppSettings;
  selectedCategoryId: string | null;
  onSelectCategory: (categoryId: string | null) => void;
  onAddExpenseInCategory: (categoryId: string) => void;
  onEditExpense: (expense: Expense) => void;
  onDeleteExpense: (expense: Expense) => void;
  onViewReceipt: (expense: Expense) => void;
  onSaveCategory: (category: Category, isEdit: boolean) => Promise<void>;
  onDeleteCategory: (categoryId: string, reassignToId: string) => Promise<void>;
}

export function CategoriesView({
  expenses,
  categories,
  settings,
  selectedCategoryId,
  onSelectCategory,
  onAddExpenseInCategory,
  onEditExpense,
  onDeleteExpense,
  onViewReceipt,
  onSaveCategory,
  onDeleteCategory,
}: CategoriesViewProps) {
  const [searchCat, setSearchCat] = useState('');
  const [detailSearch, setDetailSearch] = useState('');
  const [detailMethod, setDetailMethod] = useState('all');

  // Create/edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [catName, setCatName] = useState('');
  const [catIcon, setCatIcon] = useState<string>('Tag');
  const [catColor, setCatColor] = useState<string>(CATEGORY_COLOR_OPTIONS[0]);
  const [catError, setCatError] = useState('');

  // Delete category confirm
  const [deletingCat, setDeletingCat] = useState<Category | null>(null);

  const todayStr = getTodayStr();
  const currentMonthKey = getMonthKey(todayStr);
  const currentYearKey = getYearKey(todayStr);

  const allTotalPaise = useMemo(
    () => expenses.reduce((acc, e) => acc + toPaise(e.amount), 0),
    [expenses],
  );

  const categoryTotals = useMemo(() => {
    const map = new Map<
      string,
      { totalPaise: number; todayPaise: number; monthPaise: number; yearPaise: number; count: number }
    >();
    for (const c of categories) {
      map.set(c.id, { totalPaise: 0, todayPaise: 0, monthPaise: 0, yearPaise: 0, count: 0 });
    }
    for (const e of expenses) {
      const cur = map.get(e.categoryId) || {
        totalPaise: 0,
        todayPaise: 0,
        monthPaise: 0,
        yearPaise: 0,
        count: 0,
      };
      const p = toPaise(e.amount);
      cur.totalPaise += p;
      cur.count += 1;
      if (e.date === todayStr) cur.todayPaise += p;
      if (getMonthKey(e.date) === currentMonthKey) cur.monthPaise += p;
      if (getYearKey(e.date) === currentYearKey) cur.yearPaise += p;
      map.set(e.categoryId, cur);
    }
    return map;
  }, [categories, expenses, todayStr, currentMonthKey, currentYearKey]);

  const openCreateModal = () => {
    setEditingCat(null);
    setCatName('');
    setCatIcon('Tag');
    setCatColor(CATEGORY_COLOR_OPTIONS[0]);
    setCatError('');
    setModalOpen(true);
  };

  const openEditModal = (cat: Category) => {
    setEditingCat(cat);
    setCatName(cat.name);
    setCatIcon(cat.icon);
    setCatColor(cat.color);
    setCatError('');
    setModalOpen(true);
  };

  const handleSaveCategoryForm = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = catName.trim();
    if (!trimmed) {
      setCatError('Please enter a category name.');
      return;
    }
    if (trimmed.length > 50) {
      setCatError('Category name must be 50 characters or fewer.');
      return;
    }
    const duplicate = categories.find(
      (c) =>
        c.name.toLowerCase() === trimmed.toLowerCase() &&
        (!editingCat || c.id !== editingCat.id),
    );
    if (duplicate) {
      setCatError('A category with this name already exists.');
      return;
    }

    const next: Category = editingCat
      ? { ...editingCat, name: trimmed, icon: catIcon, color: catColor }
      : {
          id: generateId('cat'),
          name: trimmed,
          icon: catIcon,
          color: catColor,
          isDefault: false,
          createdAt: new Date().toISOString(),
        };

    await onSaveCategory(next, Boolean(editingCat));
    setModalOpen(false);
  };

  const handleConfirmDeleteCat = async () => {
    if (!deletingCat) return;
    const fallback =
      categories.find((c) => c.id === 'other-expenses' && c.id !== deletingCat.id)?.id ||
      categories.find((c) => c.id !== deletingCat.id)?.id ||
      'other-expenses';
    await onDeleteCategory(deletingCat.id, fallback);
    if (selectedCategoryId === deletingCat.id) {
      onSelectCategory(null);
    }
    setDeletingCat(null);
  };

  const activeCategory = selectedCategoryId
    ? categories.find((c) => c.id === selectedCategoryId) || null
    : null;

  // Dedicated Category Detail Page
  if (activeCategory) {
    const catExpensesAll = expenses
      .filter((e) => e.categoryId === activeCategory.id)
      .sort(compareExpensesDesc);
    const stats = categoryTotals.get(activeCategory.id) || {
      totalPaise: 0,
      todayPaise: 0,
      monthPaise: 0,
      yearPaise: 0,
      count: 0,
    };

    const q = detailSearch.trim().toLowerCase();
    const filteredExpenses = catExpensesAll.filter((e) => {
      if (detailMethod !== 'all' && e.paymentMethod !== detailMethod) return false;
      if (q) {
        const hay = `${e.title} ${e.notes || ''} ${e.date} ${e.amount} ${e.paymentMethod}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    // Unique active days in this category for average daily spending
    const dateGroups = new Map<string, { paise: number; count: number }>();
    for (const e of catExpensesAll) {
      const cur = dateGroups.get(e.date) || { paise: 0, count: 0 };
      cur.paise += toPaise(e.amount);
      cur.count += 1;
      dateGroups.set(e.date, cur);
    }
    const avgDailySpend =
      dateGroups.size > 0 ? fromPaise(stats.totalPaise) / dateGroups.size : 0;

    const dateBreakdown = Array.from(dateGroups.entries())
      .map(([date, d]) => ({ date, total: fromPaise(d.paise), count: d.count }))
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 12);

    return (
      <div className="animate-view-enter space-y-5">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                setDetailSearch('');
                setDetailMethod('all');
                onSelectCategory(null);
              }}
              aria-label="Back to categories"
              className="p-2.5 min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <span
              className="w-11 h-11 rounded-xl flex items-center justify-center text-white shrink-0"
              style={{ backgroundColor: activeCategory.color }}
            >
              <CategoryIcon name={activeCategory.icon} className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100 truncate">
                {activeCategory.name}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {stats.count} {stats.count === 1 ? 'transaction' : 'transactions'} ·{' '}
                {allTotalPaise > 0
                  ? `${((stats.totalPaise / allTotalPaise) * 100).toFixed(1)}% of all spending`
                  : '0% of all spending'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => openEditModal(activeCategory)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
              Edit
            </button>
            <button
              type="button"
              onClick={() => onAddExpenseInCategory(activeCategory.id)}
              className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-xl bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-[#0F172A] text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add Expense
            </button>
          </div>
        </div>

        {/* Category KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
          {[
            { label: 'Total Spent', value: formatINR(fromPaise(stats.totalPaise), settings.showDecimals, settings.currency) },
            { label: "Today's Expenses", value: formatINR(fromPaise(stats.todayPaise), settings.showDecimals, settings.currency) },
            { label: 'This Month', value: formatINR(fromPaise(stats.monthPaise), settings.showDecimals, settings.currency) },
            { label: 'This Year', value: formatINR(fromPaise(stats.yearPaise), settings.showDecimals, settings.currency) },
            { label: 'Avg / Active Day', value: formatINR(avgDailySpend, settings.showDecimals, settings.currency) },
          ].map((k) => (
            <div
              key={k.label}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4"
            >
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{k.label}</p>
              <p className="mt-1.5 text-lg sm:text-xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {k.value}
              </p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Transaction History */}
          <section className="xl:col-span-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={detailSearch}
                  onChange={(e) => setDetailSearch(e.target.value)}
                  placeholder="Search within this category..."
                  className="w-full pl-9 pr-3 py-2 min-h-[40px] rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
              <select
                aria-label="Filter by payment method"
                value={detailMethod}
                onChange={(e) => setDetailMethod(e.target.value)}
                className="sm:w-40 px-3 py-2 min-h-[40px] rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-800 dark:text-slate-100"
              >
                <option value="all">All Methods</option>
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              Showing {filteredExpenses.length} entries · Filtered total:{' '}
              <strong className="font-mono text-slate-900 dark:text-slate-100">
                {formatINR(sumAmounts(filteredExpenses), settings.showDecimals, settings.currency)}
              </strong>
            </div>

            {filteredExpenses.length === 0 ? (
              <div className="py-10 text-center rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  No expenses recorded in {activeCategory.name}
                </p>
                <button
                  type="button"
                  onClick={() => onAddExpenseInCategory(activeCategory.id)}
                  className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add first expense in this category
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredExpenses.map((expense) => (
                  <div key={expense.id} className="py-3 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {expense.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                        {formatShortDate(expense.date, settings.dateFormat)}
                        {expense.time ? ` · ${formatTime12h(expense.time)}` : ''} · {expense.paymentMethod}
                      </p>
                      {expense.notes && (
                        <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">
                          {expense.notes}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <span className="text-sm font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100 mr-1.5">
                        {formatINR(expense.amount, settings.showDecimals, settings.currency)}
                      </span>
                      {expense.receiptImage && (
                        <button
                          type="button"
                          onClick={() => onViewReceipt(expense)}
                          aria-label="View receipt"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <ImageIcon className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onEditExpense(expense)}
                        aria-label="Edit expense"
                        className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteExpense(expense)}
                        aria-label="Delete expense"
                        className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Date-Wise Breakdown */}
          <section className="xl:col-span-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
              Date-Wise Breakdown
            </h3>
            {dateBreakdown.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Date breakdown will appear once expenses are added.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {dateBreakdown.map((d) => (
                  <div key={d.date} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                    <div>
                      <p className="text-slate-800 dark:text-slate-200">{formatDateByPreference(d.date, settings.dateFormat)}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {d.count} {d.count === 1 ? 'entry' : 'entries'}
                      </p>
                    </div>
                    <span className="font-mono font-medium tabular-nums text-slate-900 dark:text-slate-100">
                      {formatINR(d.total, settings.showDecimals, settings.currency)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    );
  }

  // Categories Overview Grid
  const qCat = searchCat.trim().toLowerCase();
  const visibleCategories = categories.filter((c) =>
    qCat ? c.name.toLowerCase().includes(qCat) : true,
  );

  return (
    <div className="animate-view-enter space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchCat}
            onChange={(e) => setSearchCat(e.target.value)}
            placeholder="Search categories..."
            className="w-full pl-10 pr-4 py-2.5 min-h-[42px] rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
          />
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-[#0F172A] text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          New Category
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
        {visibleCategories.map((cat) => {
          const stats = categoryTotals.get(cat.id) || {
            totalPaise: 0,
            todayPaise: 0,
            monthPaise: 0,
            yearPaise: 0,
            count: 0,
          };
          const total = fromPaise(stats.totalPaise);
          const share = allTotalPaise > 0 ? (stats.totalPaise / allTotalPaise) * 100 : 0;

          return (
            <div
              key={cat.id}
              className="group rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-emerald-400 dark:hover:border-emerald-500 transition-colors p-4 flex flex-col justify-between gap-3"
            >
              <div className="flex items-start justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onSelectCategory(cat.id)}
                  className="flex items-center gap-3 min-w-0 text-left flex-1 cursor-pointer"
                >
                  <span
                    className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0"
                    style={{ backgroundColor: cat.color }}
                  >
                    <CategoryIcon name={cat.icon} className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                      {cat.name}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                      {stats.count} {stats.count === 1 ? 'entry' : 'entries'}
                      {cat.isDefault ? '' : ' · Custom'}
                    </p>
                  </div>
                </button>
                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditModal(cat)}
                    aria-label={`Edit ${cat.name}`}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  {categories.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setDeletingCat(cat)}
                      aria-label={`Delete ${cat.name}`}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => onSelectCategory(cat.id)}
                className="w-full text-left cursor-pointer"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-lg font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {formatINR(total, settings.showDecimals, settings.currency)}
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {share.toFixed(1)}%
                  </span>
                </div>
                <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{ width: `${share > 0 ? Math.max(3, share) : 0}%`, backgroundColor: cat.color }}
                  />
                </div>
                <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  This month: {formatINR(fromPaise(stats.monthPaise), settings.showDecimals, settings.currency)}
                </p>
              </button>
            </div>
          );
        })}
      </div>

      {/* Create / Edit Category Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={() => setModalOpen(false)}
        >
          <form
            onSubmit={handleSaveCategoryForm}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-6 space-y-5 animate-view-enter"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                {editingCat ? 'Edit Category' : 'Create Custom Category'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label htmlFor="cat-name-input" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Category Name
              </label>
              <input
                id="cat-name-input"
                type="text"
                maxLength={50}
                value={catName}
                onChange={(e) => {
                  setCatName(e.target.value);
                  setCatError('');
                }}
                placeholder="e.g., Pet Care, Gym, Charity"
                className="w-full px-3.5 py-2.5 min-h-[42px] rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
              />
              {catError && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{catError}</p>}
            </div>

            <div>
              <span className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                Color
              </span>
              <div className="flex flex-wrap gap-2">
                {CATEGORY_COLOR_OPTIONS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setCatColor(hex)}
                    aria-label={`Select color ${hex}`}
                    className={`w-7 h-7 rounded-full transition-transform cursor-pointer ${
                      catColor === hex ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-white dark:ring-offset-slate-900 scale-110' : 'hover:scale-105'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>

            <div>
              <span className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                Icon
              </span>
              <div className="grid grid-cols-7 sm:grid-cols-8 gap-1.5 max-h-36 overflow-y-auto p-1">
                {CATEGORY_ICON_OPTIONS.map((iconName) => {
                  const selected = catIcon === iconName;
                  return (
                    <button
                      key={iconName}
                      type="button"
                      onClick={() => setCatIcon(iconName)}
                      aria-label={`Select icon ${iconName}`}
                      className={`h-9 rounded-lg flex items-center justify-center border transition-colors cursor-pointer ${
                        selected
                          ? 'border-emerald-500 text-white'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                      style={selected ? { backgroundColor: catColor } : undefined}
                    >
                      <CategoryIcon name={iconName} className="w-4 h-4" />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 min-h-[40px] rounded-xl text-sm font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 min-h-[40px] rounded-xl text-sm font-semibold text-white dark:text-[#0F172A] bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-400 cursor-pointer"
              >
                {editingCat ? 'Save Changes' : 'Create Category'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deletingCat)}
        title={`Delete "${deletingCat?.name}"?`}
        message="Any expenses currently assigned to this category will be safely moved to Other Expenses (or the next available category) so no financial records are lost."
        confirmLabel="Delete Category"
        danger
        onConfirm={handleConfirmDeleteCat}
        onCancel={() => setDeletingCat(null)}
      />
    </div>
  );
}

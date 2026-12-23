import {
  Pencil,
  PiggyBank,
  Plus,
  Target,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  AppSettings,
  Category,
  Expense,
  INCOME_SOURCES,
  Income,
  IncomeSource,
} from '../types/expense';
import {
  formatDateByPreference,
  formatINR,
  fromPaise,
  generateId,
  getCurrencyConfig,
  getMonthKey,
  getTodayStr,
  isValidDateStr,
  roundCurrency,
  sumAmounts,
  toPaise,
} from '../utils/currency';
import { CategoryIcon } from './CategoryIcon';
import { ConfirmModal } from './ConfirmModal';

interface IncomeBudgetViewProps {
  expenses: Expense[];
  incomes: Income[];
  categories: Category[];
  settings: AppSettings;
  onSaveIncome: (income: Income, isEdit: boolean) => Promise<void>;
  onDeleteIncome: (id: string) => Promise<void>;
  onUpdateSettings: (partial: Partial<AppSettings>) => Promise<void>;
  onNotify: (
    title: string,
    description?: string,
    kind?: 'success' | 'error' | 'warning' | 'info',
  ) => void;
}

export function IncomeBudgetView({
  expenses,
  incomes,
  categories,
  settings,
  onSaveIncome,
  onDeleteIncome,
  onUpdateSettings,
  onNotify,
}: IncomeBudgetViewProps) {
  const isHi = settings.language === 'hi';
  const currency = settings.currency;
  const currencyCfg = getCurrencyConfig(currency);
  const todayStr = getTodayStr();
  const currentMonthKey = getMonthKey(todayStr);
  const fmt = (val: number, dec = settings.showDecimals) => formatINR(val, dec, currency);

  // Income form state
  const [editingIncome, setEditingIncome] = useState<Income | null>(null);
  const [amountStr, setAmountStr] = useState('');
  const [title, setTitle] = useState('');
  const [source, setSource] = useState<IncomeSource>('Salary');
  const [date, setDate] = useState(todayStr);
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  const [deletingIncome, setDeletingIncome] = useState<Income | null>(null);

  // Budget drafts
  const [monthlyBudgetDraft, setMonthlyBudgetDraft] = useState(
    settings.monthlyBudget > 0 ? String(settings.monthlyBudget) : '',
  );
  const [catBudgetDrafts, setCatBudgetDrafts] = useState<Record<string, string>>({});

  useEffect(() => {
    setMonthlyBudgetDraft(settings.monthlyBudget > 0 ? String(settings.monthlyBudget) : '');
  }, [settings.monthlyBudget]);

  useEffect(() => {
    const drafts: Record<string, string> = {};
    const existing = settings.categoryBudgets || {};
    for (const c of categories) {
      if (existing[c.id] && existing[c.id] > 0) {
        drafts[c.id] = String(existing[c.id]);
      } else {
        drafts[c.id] = '';
      }
    }
    setCatBudgetDrafts(drafts);
  }, [categories, settings.categoryBudgets]);

  const monthStats = useMemo(() => {
    let monthIncomePaise = 0;
    let allIncomePaise = 0;
    for (const inc of incomes) {
      const p = toPaise(inc.amount);
      allIncomePaise += p;
      if (getMonthKey(inc.date) === currentMonthKey) monthIncomePaise += p;
    }

    let monthExpensePaise = 0;
    const catMonthPaise = new Map<string, number>();
    for (const exp of expenses) {
      if (getMonthKey(exp.date) === currentMonthKey) {
        const p = toPaise(exp.amount);
        monthExpensePaise += p;
        catMonthPaise.set(exp.categoryId, (catMonthPaise.get(exp.categoryId) || 0) + p);
      }
    }

    const monthIncome = fromPaise(monthIncomePaise);
    const allIncome = fromPaise(allIncomePaise);
    const monthExpense = fromPaise(monthExpensePaise);
    const netSavings = fromPaise(monthIncomePaise - monthExpensePaise);
    const savingsRate =
      monthIncomePaise > 0 ? Math.round(((monthIncomePaise - monthExpensePaise) / monthIncomePaise) * 100) : null;

    return { monthIncome, allIncome, monthExpense, netSavings, savingsRate, catMonthPaise };
  }, [incomes, expenses, currentMonthKey]);

  const sortedIncomes = useMemo(
    () =>
      [...incomes].sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return b.createdAt.localeCompare(a.createdAt);
      }),
    [incomes],
  );

  const resetForm = () => {
    setEditingIncome(null);
    setAmountStr('');
    setTitle('');
    setSource('Salary');
    setDate(todayStr);
    setNotes('');
    setFormError('');
  };

  const handleEditClick = (inc: Income) => {
    setEditingIncome(inc);
    setAmountStr(String(inc.amount));
    setTitle(inc.title);
    setSource(inc.source);
    setDate(inc.date);
    setNotes(inc.notes || '');
    setFormError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmitIncome = async (e: FormEvent) => {
    e.preventDefault();
    if (savingRef.current) return;

    const amt = Number(amountStr);
    if (!Number.isFinite(amt) || amt <= 0) {
      setFormError(isHi ? 'कृपया सही राशि दर्ज करें।' : 'Please enter a valid positive amount.');
      return;
    }
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setFormError(isHi ? 'कृपया आय का शीर्षक दर्ज करें।' : 'Please enter an income title.');
      return;
    }
    if (!isValidDateStr(date)) {
      setFormError(isHi ? 'कृपया सही तारीख चुनें।' : 'Please select a valid date.');
      return;
    }

    savingRef.current = true;
    setSaving(true);
    setFormError('');
    try {
      const now = new Date().toISOString();
      const record: Income = {
        id: editingIncome ? editingIncome.id : generateId('inc'),
        amount: roundCurrency(amt),
        source,
        title: cleanTitle.slice(0, 120),
        date,
        notes: notes.trim() ? notes.trim().slice(0, 500) : undefined,
        createdAt: editingIncome ? editingIncome.createdAt : now,
        updatedAt: now,
      };
      await onSaveIncome(record, Boolean(editingIncome));
      resetForm();
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const handleSaveMonthlyBudget = async () => {
    const num = Number(monthlyBudgetDraft);
    const nextBudget = Number.isFinite(num) && num > 0 ? Math.round(num) : 0;
    await onUpdateSettings({ monthlyBudget: nextBudget });
    onNotify(
      nextBudget > 0
        ? isHi
          ? 'मासिक बजट सेव हो गया'
          : 'Monthly Budget Updated'
        : isHi
          ? 'मासिक बजट हटाया गया'
          : 'Monthly Budget Cleared',
      nextBudget > 0 ? fmt(nextBudget, false) : undefined,
    );
  };

  const handleSaveCategoryBudgets = async () => {
    const nextMap: Record<string, number> = {};
    for (const [catId, raw] of Object.entries(catBudgetDrafts)) {
      const num = Number(raw);
      if (Number.isFinite(num) && num > 0) {
        nextMap[catId] = Math.round(num);
      }
    }
    await onUpdateSettings({ categoryBudgets: nextMap });
    onNotify(
      isHi ? 'श्रेणी बजट सेव हो गए' : 'Category Budgets Saved',
      `${Object.keys(nextMap).length} ${isHi ? 'श्रेणियों के लिए सीमा तय की गई।' : 'category limits active.'}`,
    );
  };

  const monthlyBudgetPct =
    settings.monthlyBudget > 0
      ? Math.round((monthStats.monthExpense / settings.monthlyBudget) * 100)
      : 0;

  return (
    <div className="animate-view-enter space-y-6">
      {/* KPI Summary Strip: Income, Expenses, Net Savings, Savings Rate */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-2xl bg-[#0F172A] dark:bg-emerald-950/90 text-white p-4 sm:p-5 border border-slate-800 dark:border-emerald-700/60 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#10B981] to-[#FBBF24]" />
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-emerald-300">
              {isHi ? 'मासिक आय' : 'Income (This Month)'}
            </p>
            <TrendingUp className="w-4 h-4 text-emerald-400 shrink-0" />
          </div>
          <p className="mt-2 text-xl sm:text-2xl font-semibold font-mono tabular-nums text-white">
            {fmt(monthStats.monthIncome)}
          </p>
          <p className="mt-1 text-xs text-slate-300 tabular-nums">
            {isHi ? 'कुल आय:' : 'All-time:'} {fmt(monthStats.allIncome, false)}
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {isHi ? 'मासिक खर्च' : 'Expenses (This Month)'}
            </p>
            <TrendingDown className="w-4 h-4 text-slate-400 shrink-0" />
          </div>
          <p className="mt-2 text-xl sm:text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {fmt(monthStats.monthExpense)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {settings.monthlyBudget > 0
              ? `${monthlyBudgetPct}% of ${fmt(settings.monthlyBudget, false)} budget`
              : isHi
                ? 'कोई बजट सीमा नहीं'
                : 'No monthly limit set'}
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {isHi ? 'शुद्ध बचत (इस माह)' : 'Net Savings (Month)'}
            </p>
            <PiggyBank
              className={`w-4 h-4 shrink-0 ${
                monthStats.netSavings >= 0 ? 'text-emerald-500' : 'text-red-500'
              }`}
            />
          </div>
          <p
            className={`mt-2 text-xl sm:text-2xl font-semibold font-mono tabular-nums ${
              monthStats.netSavings >= 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-red-600 dark:text-red-400'
            }`}
          >
            {monthStats.netSavings < 0 ? '-' : ''}
            {fmt(Math.abs(monthStats.netSavings))}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {monthStats.netSavings >= 0
              ? isHi
                ? 'आय − खर्च'
                : 'Income minus expenses'
              : isHi
                ? 'खर्च आय से अधिक है'
                : 'Spending exceeds income'}
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {isHi ? 'बचत दर' : 'Savings Rate'}
            </p>
            <Wallet className="w-4 h-4 text-amber-500 shrink-0" />
          </div>
          <p className="mt-2 text-xl sm:text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {monthStats.savingsRate !== null ? `${monthStats.savingsRate}%` : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {monthStats.savingsRate !== null
              ? monthStats.savingsRate >= 20
                ? isHi
                  ? 'बढ़िया बचत!'
                  : 'Healthy savings pace'
                : isHi
                  ? '20%+ का लक्ष्य रखें'
                  : 'Aim for 20%+ saved'
              : isHi
                ? 'बचत दर के लिए आय जोड़ें'
                : 'Add income to calculate'}
          </p>
        </div>
      </div>

      {/* Income Entry Form + History */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <form
          onSubmit={handleSubmitIncome}
          className="xl:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {editingIncome
                ? isHi
                  ? 'आय संपादित करें'
                  : 'Edit Income Entry'
                : isHi
                  ? 'नई आय जोड़ें'
                  : 'Add Income'}
            </h2>
            {editingIncome && (
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                Cancel
              </button>
            )}
          </div>

          <div>
            <label
              htmlFor="inc-amount"
              className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
            >
              {isHi ? `राशि (${currencyCfg.symbol})` : `Amount (${currencyCfg.symbol})`}
            </label>
            <input
              id="inc-amount"
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0"
              value={amountStr}
              onChange={(e) => {
                setAmountStr(e.target.value);
                setFormError('');
              }}
              placeholder="e.g., 45000"
              className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-base font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
            />
          </div>

          <div>
            <label
              htmlFor="inc-title"
              className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
            >
              {isHi ? 'आय का विवरण' : 'Title / Description'}
            </label>
            <input
              id="inc-title"
              type="text"
              maxLength={120}
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setFormError('');
              }}
              placeholder={isHi ? 'जैसे: मासिक वेतन, फ्रीलांस प्रोजेक्ट' : 'e.g., Monthly Salary, Freelance Work'}
              className="w-full px-3.5 py-2.5 min-h-[42px] rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="inc-source"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
              >
                {isHi ? 'स्रोत' : 'Source'}
              </label>
              <select
                id="inc-source"
                value={source}
                onChange={(e) => setSource(e.target.value as IncomeSource)}
                className="w-full px-3 py-2.5 min-h-[42px] rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100"
              >
                {INCOME_SOURCES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="inc-date"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
              >
                {isHi ? 'तारीख' : 'Date'}
              </label>
              <input
                id="inc-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2.5 min-h-[42px] rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="inc-notes"
              className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
            >
              {isHi ? 'नोट्स (वैकल्पिक)' : 'Notes (Optional)'}
            </label>
            <input
              id="inc-notes"
              type="text"
              maxLength={500}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={isHi ? 'अतिरिक्त जानकारी...' : 'Bank credit ref, bonus note...'}
              className="w-full px-3.5 py-2.5 min-h-[42px] rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
            />
          </div>

          {formError && <p className="text-xs font-medium text-red-600 dark:text-red-400">{formError}</p>}

          <button
            type="submit"
            disabled={saving}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-400 disabled:opacity-60 text-white dark:text-[#0F172A] text-sm font-semibold transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {saving
              ? isHi
                ? 'सेव हो रहा है...'
                : 'Saving...'
              : editingIncome
                ? isHi
                  ? 'बदलाव सेव करें'
                  : 'Update Income'
                : isHi
                  ? 'आय सेव करें'
                  : 'Save Income'}
          </button>
        </form>

        {/* Income Ledger */}
        <section className="xl:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {isHi ? 'आय रिकॉर्ड' : 'Income Records'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                {sortedIncomes.length} {sortedIncomes.length === 1 ? 'entry' : 'entries'} · Total{' '}
                {fmt(sumAmounts(sortedIncomes))}
              </p>
            </div>
          </div>

          {sortedIncomes.length === 0 ? (
            <div className="py-10 text-center rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                {isHi ? 'अभी कोई आय दर्ज नहीं है' : 'No income entries recorded yet'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {isHi
                  ? 'मासिक बचत और बचत दर देखने के लिए अपनी पहली आय जोड़ें।'
                  : 'Add your salary, business, or freelance income to track monthly savings.'}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {sortedIncomes.map((inc) => (
                <div
                  key={inc.id}
                  className="py-3 first:pt-1 last:pb-1 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {inc.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                      {inc.source} · {formatDateByPreference(inc.date, settings.dateFormat)}
                    </p>
                    {inc.notes && (
                      <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5 truncate">
                        {inc.notes}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <span className="text-sm font-semibold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mr-1.5">
                      +{fmt(inc.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleEditClick(inc)}
                      aria-label={`Edit ${inc.title}`}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingIncome(inc)}
                      aria-label={`Delete ${inc.title}`}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Budget Planning Section */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Target className="w-5 h-5" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {isHi ? 'मासिक और श्रेणी बजट योजना' : 'Budget Planning'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {isHi
                  ? 'ओवरस्पेंडिंग रोकने के लिए मासिक कुल और श्रेणी-वार सीमा तय करें।'
                  : 'Set an overall monthly limit and optional per-category spending limits.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <input
              type="number"
              min="0"
              step="100"
              value={monthlyBudgetDraft}
              onChange={(e) => setMonthlyBudgetDraft(e.target.value)}
              placeholder={`${currencyCfg.symbol} Monthly limit`}
              aria-label="Overall monthly budget"
              className="w-40 px-3 py-2 min-h-[40px] rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
            />
            <button
              type="button"
              onClick={handleSaveMonthlyBudget}
              className="px-4 py-2 min-h-[40px] rounded-xl bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-[#0F172A] text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              {isHi ? 'सेव करें' : 'Save Limit'}
            </button>
          </div>
        </div>

        {/* Overall Monthly Progress */}
        {settings.monthlyBudget > 0 && (
          <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 p-4 space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
              <span className="font-medium text-slate-700 dark:text-slate-300">
                {isHi ? 'इस माह का कुल उपयोग' : 'Overall Monthly Budget Used'}
              </span>
              <span
                className={`font-mono font-semibold tabular-nums ${
                  monthlyBudgetPct > 100
                    ? 'text-red-600 dark:text-red-400'
                    : monthlyBudgetPct >= 80
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-emerald-600 dark:text-emerald-400'
                }`}
              >
                {fmt(monthStats.monthExpense, false)} / {fmt(settings.monthlyBudget, false)} ({monthlyBudgetPct}%)
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  monthlyBudgetPct > 100
                    ? 'bg-red-500'
                    : monthlyBudgetPct >= 80
                      ? 'bg-[#FBBF24]'
                      : 'bg-[#10B981]'
                }`}
                style={{ width: `${Math.min(100, monthlyBudgetPct)}%` }}
              />
            </div>
          </div>
        )}

        {/* Per-Category Budget Grid */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              {isHi ? 'श्रेणी-वार मासिक सीमा (वैकल्पिक)' : 'Per-Category Monthly Limits (Optional)'}
            </h3>
            <button
              type="button"
              onClick={handleSaveCategoryBudgets}
              className="px-3.5 py-1.5 min-h-[36px] rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-pointer"
            >
              {isHi ? 'श्रेणी बजट सेव करें' : 'Save Category Budgets'}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {categories.map((cat) => {
              const spent = fromPaise(monthStats.catMonthPaise.get(cat.id) || 0);
              const limit = Number(catBudgetDrafts[cat.id] || 0);
              const pct = limit > 0 ? Math.round((spent / limit) * 100) : 0;
              return (
                <div
                  key={cat.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-white shrink-0"
                        style={{ backgroundColor: cat.color }}
                      >
                        <CategoryIcon name={cat.icon} className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {cat.name}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                          {isHi ? 'इस माह:' : 'Spent:'} {fmt(spent, false)}
                        </p>
                      </div>
                    </div>
                    <input
                      type="number"
                      min="0"
                      step="100"
                      aria-label={`Monthly budget for ${cat.name}`}
                      value={catBudgetDrafts[cat.id] ?? ''}
                      onChange={(e) =>
                        setCatBudgetDrafts((prev) => ({ ...prev, [cat.id]: e.target.value }))
                      }
                      placeholder={currencyCfg.symbol}
                      className="w-28 px-2.5 py-1.5 min-h-[36px] rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs font-mono tabular-nums text-right text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  {limit > 0 && (
                    <div className="space-y-1">
                      <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            pct > 100
                              ? 'bg-red-500'
                              : pct >= 80
                                ? 'bg-[#FBBF24]'
                                : 'bg-[#10B981]'
                          }`}
                          style={{ width: `${Math.min(100, pct)}%` }}
                        />
                      </div>
                      <p
                        className={`text-[11px] font-mono tabular-nums text-right ${
                          pct > 100
                            ? 'text-red-600 dark:text-red-400 font-semibold'
                            : pct >= 80
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {pct}% {pct > 100 ? (isHi ? '(सीमा पार)' : 'over limit') : ''}
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <ConfirmModal
        open={Boolean(deletingIncome)}
        title={isHi ? 'यह आय रिकॉर्ड हटाएँ?' : 'Delete income record?'}
        message={
          deletingIncome
            ? `"${deletingIncome.title}" (${fmt(deletingIncome.amount)}) will be removed from your income ledger.`
            : ''
        }
        confirmLabel={isHi ? 'हटाएँ' : 'Delete'}
        cancelLabel={isHi ? 'रद्द करें' : 'Cancel'}
        danger
        onConfirm={async () => {
          if (deletingIncome) {
            await onDeleteIncome(deletingIncome.id);
          }
          setDeletingIncome(null);
        }}
        onCancel={() => setDeletingIncome(null)}
      />
    </div>
  );
}

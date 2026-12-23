import {
  ArrowRight,
  CalendarDays,
  Download,
  Image as ImageIcon,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AppSettings, Category, Expense, Income, NavSection } from '../types/expense';
import {
  SHORT_MONTH_NAMES,
  compareExpensesDesc,
  formatCompactINR,
  formatDayMonth,
  formatINR,
  formatShortDate,
  formatTime12h,
  fromPaise,
  getMonthKey,
  getTodayStr,
  getWeekStartStr,
  getYearKey,
  shiftDateStr,
  sumAmounts,
  toPaise,
} from '../utils/currency';
import { getTranslations } from '../utils/i18n';
import { BrandLogoMark, BrandWordmark } from './BrandLogo';
import { CategoryIcon } from './CategoryIcon';

interface DashboardViewProps {
  expenses: Expense[];
  incomes: Income[];
  dueRecurringCount: number;
  categories: Category[];
  settings: AppSettings;
  onNavigate: (section: NavSection) => void;
  onEditExpense: (expense: Expense) => void;
  onDeleteExpense: (expense: Expense) => void;
  onViewCategory: (categoryId: string) => void;
  onViewReceipt: (expense: Expense) => void;
  onLoadSampleData: () => void;
  onOpenDownloadCenter: () => void;
}

export function DashboardView({
  expenses,
  incomes,
  dueRecurringCount,
  categories,
  settings,
  onNavigate,
  onEditExpense,
  onDeleteExpense,
  onViewCategory,
  onViewReceipt,
  onLoadSampleData,
  onOpenDownloadCenter,
}: DashboardViewProps) {
  const [trendDays, setTrendDays] = useState<14 | 30>(14);
  const isDark = settings.theme === 'dark';
  const isHi = settings.language === 'hi';
  const showDecimals = settings.showDecimals;
  const currency = settings.currency;
  const t = getTranslations(settings.language).dashboard;
  const tRoot = getTranslations(settings.language);
  const fmt = (val: number, dec = showDecimals) => formatINR(val, dec, currency);

  const todayStr = getTodayStr();
  const weekStartStr = getWeekStartStr(todayStr);
  const currentMonthKey = getMonthKey(todayStr);
  const currentYearKey = getYearKey(todayStr);
  const currentYearNum = Number(currentYearKey);

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories],
  );

  const stats = useMemo(() => {
    let todayPaise = 0;
    let weekPaise = 0;
    let monthPaise = 0;
    let yearPaise = 0;
    let allPaise = 0;
    let todayCount = 0;
    let weekCount = 0;
    let monthCount = 0;

    for (const e of expenses) {
      const p = toPaise(e.amount);
      allPaise += p;
      if (e.date === todayStr) {
        todayPaise += p;
        todayCount += 1;
      }
      if (e.date >= weekStartStr && e.date <= todayStr) {
        weekPaise += p;
        weekCount += 1;
      }
      if (getMonthKey(e.date) === currentMonthKey) {
        monthPaise += p;
        monthCount += 1;
      }
      if (getYearKey(e.date) === currentYearKey) {
        yearPaise += p;
      }
    }

    let monthIncomePaise = 0;
    for (const inc of incomes) {
      if (getMonthKey(inc.date) === currentMonthKey) {
        monthIncomePaise += toPaise(inc.amount);
      }
    }

    return {
      todayTotal: fromPaise(todayPaise),
      weekTotal: fromPaise(weekPaise),
      monthTotal: fromPaise(monthPaise),
      yearTotal: fromPaise(yearPaise),
      allTotal: fromPaise(allPaise),
      monthIncome: fromPaise(monthIncomePaise),
      netSavings: fromPaise(monthIncomePaise - monthPaise),
      totalCount: expenses.length,
      todayCount,
      weekCount,
      monthCount,
    };
  }, [expenses, incomes, todayStr, weekStartStr, currentMonthKey, currentYearKey]);

  const dailyTrendData = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of expenses) {
      map.set(e.date, (map.get(e.date) || 0) + toPaise(e.amount));
    }
    const points: Array<{ date: string; label: string; total: number }> = [];
    for (let i = trendDays - 1; i >= 0; i -= 1) {
      const d = shiftDateStr(todayStr, -i);
      points.push({
        date: d,
        label: formatDayMonth(d),
        total: fromPaise(map.get(d) || 0),
      });
    }
    return points;
  }, [expenses, todayStr, trendDays]);

  const monthlyChartData = useMemo(() => {
    const buckets = Array(12).fill(0) as number[];
    for (const e of expenses) {
      if (getYearKey(e.date) === currentYearKey) {
        const mIdx = Number(e.date.slice(5, 7)) - 1;
        if (mIdx >= 0 && mIdx < 12) {
          buckets[mIdx] += toPaise(e.amount);
        }
      }
    }
    return SHORT_MONTH_NAMES.map((name, idx) => ({
      month: name,
      total: fromPaise(buckets[idx]),
    }));
  }, [expenses, currentYearKey]);

  const categorySummary = useMemo(() => {
    const totals = new Map<string, { paise: number; count: number }>();
    for (const e of expenses) {
      const cur = totals.get(e.categoryId) || { paise: 0, count: 0 };
      cur.paise += toPaise(e.amount);
      cur.count += 1;
      totals.set(e.categoryId, cur);
    }
    const allPaise = toPaise(stats.allTotal);
    return Array.from(totals.entries())
      .map(([categoryId, data]) => ({
        categoryId,
        category: categoryMap.get(categoryId) || {
          id: categoryId,
          name: 'Other Expenses',
          icon: 'MoreHorizontal',
          color: '#6B7280',
          isDefault: false,
          createdAt: '',
        },
        total: fromPaise(data.paise),
        count: data.count,
        share: allPaise > 0 ? (data.paise / allPaise) * 100 : 0,
      }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 7);
  }, [expenses, categoryMap, stats.allTotal]);

  const recentTransactions = useMemo(
    () => [...expenses].sort(compareExpensesDesc).slice(0, 6),
    [expenses],
  );

  const budgetProgress =
    settings.monthlyBudget > 0
      ? Math.min(100, (stats.monthTotal / settings.monthlyBudget) * 100)
      : 0;
  const isOverBudget = settings.monthlyBudget > 0 && stats.monthTotal > settings.monthlyBudget;

  const axisColor = isDark ? '#94A3B8' : '#64748B';
  const gridColor = isDark ? 'rgba(148,163,184,0.12)' : 'rgba(15,23,42,0.06)';
  const accentColor = '#10B981';
  const tooltipStyle = {
    backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
    border: `1px solid ${isDark ? '#334155' : '#E2E8F0'}`,
    borderRadius: '12px',
    color: isDark ? '#F1F5F9' : '#0F172A',
    fontSize: '12px',
    boxShadow: '0 8px 24px rgba(15,23,42,0.12)',
  };

  if (expenses.length === 0) {
    return (
      <div className="animate-view-enter space-y-6">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-6 py-14 sm:py-20 text-center">
          <div className="mx-auto flex justify-center">
            <BrandLogoMark size={68} />
          </div>
          <div className="mt-4">
            <BrandWordmark name={settings.appName || 'RupeeTrack'} size="lg" />
          </div>
          <h2 className="mt-2 text-xl sm:text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            {t.emptyTitle}
          </h2>
          <p className="mt-2 max-w-md mx-auto text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            {t.emptySubtitle}
          </p>
          <div className="mt-7 flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('add')}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-[#0F172A] text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {t.addFirstExpense}
            </button>
            <button
              type="button"
              onClick={onLoadSampleData}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer"
            >
              <CalendarDays className="w-4 h-4" />
              {t.loadSample}
            </button>
          </div>
          <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
            22 ready-to-use categories included · Works offline · Export to CSV &amp; PDF anytime
          </p>
        </div>

        {/* Zeroed KPI preview strip for clarity */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          {[
            { label: t.todaysExpenses, value: fmt(0) },
            { label: t.thisMonth, value: fmt(0) },
            { label: t.thisYear, value: fmt(0) },
            { label: t.allTimeTotal, value: fmt(0) },
            { label: t.transactions, value: '0' },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4"
            >
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{item.label}</p>
              <p className="mt-1.5 text-xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {item.value}
              </p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="animate-view-enter space-y-6">
      {/* Quick Action Bar with prominent Download / Export button */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 tabular-nums">
          {formatShortDate(todayStr, settings.dateFormat)} · {stats.totalCount.toLocaleString('en-IN')} {t.transactions.toLowerCase()}
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenDownloadCenter}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-100 hover:border-emerald-500 dark:hover:border-emerald-500 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            {tRoot.downloadExport}
          </button>
        </div>
      </div>

      {/* Due Recurring Reminder Alert */}
      {dueRecurringCount > 0 && (settings.remindersEnabled ?? true) && (
        <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs sm:text-sm font-medium text-amber-950 dark:text-amber-100">
            {isHi
              ? `${dueRecurringCount} नियमित बिल आज या पहले देय हैं।`
              : `${dueRecurringCount} recurring ${dueRecurringCount === 1 ? 'bill is' : 'bills are'} due today or overdue.`}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('recurring')}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer"
          >
            {isHi ? 'बिल देखें' : 'Review Bills'}
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Primary KPI Grid (Daily, Weekly, Monthly, Yearly, All-Time, Transactions) */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 sm:gap-4">
        <div className="col-span-2 sm:col-span-1 rounded-2xl bg-[#0F172A] dark:bg-emerald-950/90 text-white p-4 sm:p-5 border border-slate-800 dark:border-emerald-700/60 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#10B981] via-[#10B981] to-[#FBBF24]" />
          <p className="text-xs font-medium text-emerald-300">{t.todaysExpenses}</p>
          <p className="mt-2 text-2xl sm:text-[26px] font-semibold font-mono tabular-nums tracking-tight text-white">
            {fmt(stats.todayTotal)}
          </p>
          <p className="mt-1.5 text-xs text-slate-300">
            {formatShortDate(todayStr, settings.dateFormat)} · {stats.todayCount} {stats.todayCount === 1 ? t.entry : t.entries}
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{t.thisWeek}</p>
          <p className="mt-2 text-xl sm:text-2xl font-semibold font-mono tabular-nums tracking-tight text-slate-900 dark:text-slate-100">
            {fmt(stats.weekTotal)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            {stats.weekCount} {stats.weekCount === 1 ? t.entry : t.entries}
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{t.thisMonth}</p>
          <p className="mt-2 text-xl sm:text-2xl font-semibold font-mono tabular-nums tracking-tight text-slate-900 dark:text-slate-100">
            {fmt(stats.monthTotal)}
          </p>
          {settings.monthlyBudget > 0 ? (
            <div className="mt-2">
              <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${isOverBudget ? 'bg-red-500' : 'bg-emerald-500 dark:bg-emerald-400'}`}
                  style={{ width: `${budgetProgress}%` }}
                />
              </div>
              <p className={`mt-1 text-[11px] tabular-nums ${isOverBudget ? 'text-red-600 dark:text-red-400 font-medium' : 'text-slate-500 dark:text-slate-400'}`}>
                {Math.round((stats.monthTotal / settings.monthlyBudget) * 100)}% of {formatCompactINR(settings.monthlyBudget, currency)} budget
              </p>
            </div>
          ) : (
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
              {stats.monthCount} {stats.monthCount === 1 ? t.entry : t.entries}
            </p>
          )}
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{t.thisYear} ({currentYearNum})</p>
          <p className="mt-2 text-xl sm:text-2xl font-semibold font-mono tabular-nums tracking-tight text-slate-900 dark:text-slate-100">
            {fmt(stats.yearTotal)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            Avg {fmt(stats.yearTotal / Math.max(1, new Date().getMonth() + 1), false)} / mo
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{t.allTimeTotal}</p>
          <p className="mt-2 text-xl sm:text-2xl font-semibold font-mono tabular-nums tracking-tight text-slate-900 dark:text-slate-100">
            {fmt(stats.allTotal)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            Across {categorySummary.length > 0 ? new Set(expenses.map((e) => e.categoryId)).size : 0} categories
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{t.transactions}</p>
          <p className="mt-2 text-xl sm:text-2xl font-semibold font-mono tabular-nums tracking-tight text-slate-900 dark:text-slate-100">
            {stats.totalCount.toLocaleString('en-IN')}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            Avg {fmt(stats.totalCount > 0 ? stats.allTotal / stats.totalCount : 0, false)} / {t.entry}
          </p>
        </div>
      </div>

      {/* Compact Income & Net Savings Strip */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs sm:text-sm tabular-nums">
          <span className="text-slate-500 dark:text-slate-400">
            {isHi ? 'मासिक आय:' : 'Month Income:'}{' '}
            <strong className="font-mono text-slate-900 dark:text-slate-100">
              {fmt(stats.monthIncome)}
            </strong>
          </span>
          <span className="text-slate-500 dark:text-slate-400">
            {t.netSavings}:{' '}
            <strong
              className={`font-mono ${
                stats.monthIncome === 0
                  ? 'text-slate-600 dark:text-slate-300'
                  : stats.netSavings >= 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-red-600 dark:text-red-400'
              }`}
            >
              {stats.monthIncome > 0
                ? `${stats.netSavings < 0 ? '-' : ''}${fmt(Math.abs(stats.netSavings))}`
                : '—'}
            </strong>
          </span>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('income')}
          className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline whitespace-nowrap cursor-pointer"
        >
          {stats.monthIncome > 0
            ? isHi
              ? 'आय और बजट प्रबंधित करें'
              : 'Manage Income & Budgets'
            : isHi
              ? 'आय और बचत जोड़ें'
              : 'Add Income & Set Budget'}
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 sm:gap-6">
        {/* Daily Expense Trend */}
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Daily Expense Trend
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                Total: {fmt(sumAmounts(dailyTrendData.map((d) => ({ amount: d.total }))))} in last {trendDays} days
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 shrink-0">
              {([14, 30] as const).map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => setTrendDays(days)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    trendDays === days
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {days}d
                </button>
              ))}
            </div>
          </div>
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={dailyTrendData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="dailyTrendFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={accentColor} stopOpacity={0.25} />
                    <stop offset="95%" stopColor={accentColor} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: axisColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  interval="preserveStartEnd"
                />
                <YAxis
                  tick={{ fill: axisColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => formatCompactINR(Number(v), currency)}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(value) => [fmt(Number(value)), 'Spent']}
                />
                <Area
                  type="monotone"
                  dataKey="total"
                  stroke={accentColor}
                  strokeWidth={2.2}
                  fill="url(#dailyTrendFill)"
                  activeDot={{ r: 5, fill: accentColor }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Monthly Expense Chart */}
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Monthly Expense Chart
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                Year {currentYearNum} · Total {fmt(stats.yearTotal)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Full Reports
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyChartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis
                  dataKey="month"
                  tick={{ fill: axisColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: axisColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => formatCompactINR(Number(v), currency)}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  cursor={{ fill: isDark ? 'rgba(148,163,184,0.08)' : 'rgba(15,23,42,0.04)' }}
                  formatter={(value) => [fmt(Number(value)), 'Spent']}
                />
                <Bar dataKey="total" fill={accentColor} radius={[6, 6, 0, 0]} maxBarSize={32} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Category Summary & Recent Transactions */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 sm:gap-6 items-start">
        {/* Category-Wise Expense Summary */}
        <section className="xl:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Top Categories
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                All-time spending share
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('categories')}
              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              View All
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-3.5">
            {categorySummary.map((item) => (
              <button
                key={item.categoryId}
                type="button"
                onClick={() => onViewCategory(item.categoryId)}
                className="w-full text-left group cursor-pointer"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 text-white"
                      style={{ backgroundColor: item.category.color }}
                    >
                      <CategoryIcon name={item.category.icon} className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                        {item.category.name}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {item.count} {item.count === 1 ? 'entry' : 'entries'} · {item.share.toFixed(1)}%
                      </p>
                    </div>
                  </div>
                  <span className="text-sm font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100 shrink-0">
                    {fmt(item.total)}
                  </span>
                </div>
                <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.max(2, item.share)}%`,
                      backgroundColor: item.category.color,
                    }}
                  />
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* Recent Transactions */}
        <section className="xl:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Recent Transactions
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Latest recorded entries
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('transactions')}
              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              All Transactions
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {recentTransactions.map((expense) => {
              const cat = categoryMap.get(expense.categoryId);
              return (
                <div
                  key={expense.id}
                  className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3 group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 text-white"
                      style={{ backgroundColor: cat?.color || '#6B7280' }}
                    >
                      <CategoryIcon name={cat?.icon || 'MoreHorizontal'} className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {expense.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {cat?.name || 'Other Expenses'} · {formatShortDate(expense.date, settings.dateFormat)}
                        {expense.time ? ` ${formatTime12h(expense.time)}` : ''} · {expense.paymentMethod}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-sm font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                      {fmt(expense.amount)}
                    </span>
                    <div className="hidden sm:flex items-center gap-0.5 opacity-80 group-hover:opacity-100">
                      {expense.receiptImage && (
                        <button
                          type="button"
                          onClick={() => onViewReceipt(expense)}
                          title="View receipt"
                          aria-label={`View receipt for ${expense.title}`}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                        >
                          <ImageIcon className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onEditExpense(expense)}
                        title="Edit expense"
                        aria-label={`Edit ${expense.title}`}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteExpense(expense)}
                        title="Delete expense"
                        aria-label={`Delete ${expense.title}`}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}

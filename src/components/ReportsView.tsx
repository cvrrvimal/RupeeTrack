import { Download, FileSpreadsheet } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { PAYMENT_METHOD_COLORS } from '../data/defaultCategories';
import { AppSettings, Category, Expense, PAYMENT_METHODS } from '../types/expense';
import {
  SHORT_MONTH_NAMES,
  formatCompactINR,
  formatDateByPreference,
  formatDayMonth,
  formatINR,
  fromPaise,
  getMonthKey,
  getMonthLabel,
  getTodayStr,
  getYearKey,
  shiftDateStr,
  sumAmounts,
  toPaise,
} from '../utils/currency';
import { exportExpensesToCsv, exportReportToPdf } from '../utils/exportUtils';

type ReportMode =
  | 'daily'
  | 'weekly'
  | 'monthly'
  | 'yearly'
  | 'dateRange'
  | 'category'
  | 'payment';

const REPORT_MODES: Array<{ id: ReportMode; label: string }> = [
  { id: 'daily', label: 'Daily' },
  { id: 'weekly', label: 'Weekly' },
  { id: 'monthly', label: 'Monthly' },
  { id: 'yearly', label: 'Yearly' },
  { id: 'dateRange', label: 'Date Range' },
  { id: 'category', label: 'Category-Wise' },
  { id: 'payment', label: 'Payment Method' },
];

interface ReportsViewProps {
  expenses: Expense[];
  categories: Category[];
  settings: AppSettings;
  onOpenDownloadCenter: () => void;
  onNotify: (title: string, description?: string) => void;
}

export function ReportsView({
  expenses,
  categories,
  settings,
  onOpenDownloadCenter,
  onNotify,
}: ReportsViewProps) {
  const todayStr = getTodayStr();
  const [mode, setMode] = useState<ReportMode>('monthly');
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [selectedMonth, setSelectedMonth] = useState(getMonthKey(todayStr));
  const [selectedYear, setSelectedYear] = useState(Number(getYearKey(todayStr)));
  const [rangeStart, setRangeStart] = useState(shiftDateStr(todayStr, -29));
  const [rangeEnd, setRangeEnd] = useState(todayStr);

  const isDark = settings.theme === 'dark';
  const showDecimals = settings.showDecimals;

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories],
  );

  const availableYears = useMemo(() => {
    const yrs = new Set<number>([Number(getYearKey(todayStr))]);
    for (const e of expenses) {
      const y = Number(getYearKey(e.date));
      if (y) yrs.add(y);
    }
    return Array.from(yrs).sort((a, b) => b - a);
  }, [expenses, todayStr]);

  // Scoped expenses & subtitle per selected report mode
  const { scopedExpenses, reportTitle, reportSubtitle } = useMemo(() => {
    switch (mode) {
      case 'daily': {
        const list = expenses.filter((e) => e.date === selectedDate);
        return {
          scopedExpenses: list,
          reportTitle: 'Daily Expense Report',
          reportSubtitle: formatDateByPreference(selectedDate, settings.dateFormat),
        };
      }
      case 'weekly': {
        const start = shiftDateStr(todayStr, -6);
        const list = expenses.filter((e) => e.date >= start && e.date <= todayStr);
        return {
          scopedExpenses: list,
          reportTitle: 'Weekly Expense Report',
          reportSubtitle: `${formatDateByPreference(start, settings.dateFormat)} to ${formatDateByPreference(todayStr, settings.dateFormat)}`,
        };
      }
      case 'monthly': {
        const [y, m] = selectedMonth.split('-').map(Number);
        const list = expenses.filter((e) => getMonthKey(e.date) === selectedMonth);
        return {
          scopedExpenses: list,
          reportTitle: 'Monthly Expense Report',
          reportSubtitle: y && m ? getMonthLabel(y, m - 1) : selectedMonth,
        };
      }
      case 'yearly': {
        const yStr = String(selectedYear);
        const list = expenses.filter((e) => getYearKey(e.date) === yStr);
        return {
          scopedExpenses: list,
          reportTitle: 'Yearly Expense Report',
          reportSubtitle: `Calendar Year ${selectedYear}`,
        };
      }
      case 'dateRange': {
        const start = rangeStart || '1900-01-01';
        const end = rangeEnd || '2999-12-31';
        const list = expenses.filter((e) => e.date >= start && e.date <= end);
        return {
          scopedExpenses: list,
          reportTitle: 'Date Range Expense Report',
          reportSubtitle: `${rangeStart ? formatDateByPreference(rangeStart, settings.dateFormat) : 'Beginning'} to ${rangeEnd ? formatDateByPreference(rangeEnd, settings.dateFormat) : 'Latest'}`,
        };
      }
      case 'category':
        return {
          scopedExpenses: expenses,
          reportTitle: 'Category-Wise Expense Report',
          reportSubtitle: `All-Time · ${categories.length} categories`,
        };
      case 'payment':
      default:
        return {
          scopedExpenses: expenses,
          reportTitle: 'Payment Method Report',
          reportSubtitle: `All-Time · ${PAYMENT_METHODS.length} payment methods`,
        };
    }
  }, [mode, expenses, selectedDate, selectedMonth, selectedYear, rangeStart, rangeEnd, todayStr, categories.length, settings.dateFormat]);

  const totalAmount = useMemo(() => sumAmounts(scopedExpenses), [scopedExpenses]);
  const avgPerTx = scopedExpenses.length > 0 ? totalAmount / scopedExpenses.length : 0;

  // Category breakdown for Pie Chart & Table
  const categoryBreakdown = useMemo(() => {
    const map = new Map<string, { paise: number; count: number }>();
    for (const e of scopedExpenses) {
      const cur = map.get(e.categoryId) || { paise: 0, count: 0 };
      cur.paise += toPaise(e.amount);
      cur.count += 1;
      map.set(e.categoryId, cur);
    }
    const totalPaise = toPaise(totalAmount);
    return Array.from(map.entries())
      .map(([id, data]) => {
        const cat = categoryMap.get(id);
        return {
          id,
          name: cat?.name || 'Other Expenses',
          color: cat?.color || '#6B7280',
          value: fromPaise(data.paise),
          count: data.count,
          share: totalPaise > 0 ? (data.paise / totalPaise) * 100 : 0,
        };
      })
      .sort((a, b) => b.value - a.value);
  }, [scopedExpenses, categoryMap, totalAmount]);

  // Payment method breakdown
  const paymentBreakdown = useMemo(() => {
    const map = new Map<string, { paise: number; count: number }>();
    for (const m of PAYMENT_METHODS) {
      map.set(m, { paise: 0, count: 0 });
    }
    for (const e of scopedExpenses) {
      const cur = map.get(e.paymentMethod) || { paise: 0, count: 0 };
      cur.paise += toPaise(e.amount);
      cur.count += 1;
      map.set(e.paymentMethod, cur);
    }
    const totalPaise = toPaise(totalAmount);
    return PAYMENT_METHODS.map((method) => {
      const d = map.get(method) || { paise: 0, count: 0 };
      return {
        name: method,
        color: PAYMENT_METHOD_COLORS[method] || '#64748B',
        value: fromPaise(d.paise),
        count: d.count,
        share: totalPaise > 0 ? (d.paise / totalPaise) * 100 : 0,
      };
    }).sort((a, b) => b.value - a.value);
  }, [scopedExpenses, totalAmount]);

  // Bar Chart data (depends on mode)
  const barSeriesData = useMemo(() => {
    if (mode === 'yearly') {
      const buckets = Array(12).fill(0) as number[];
      for (const e of scopedExpenses) {
        const mIdx = Number(e.date.slice(5, 7)) - 1;
        if (mIdx >= 0 && mIdx < 12) buckets[mIdx] += toPaise(e.amount);
      }
      return SHORT_MONTH_NAMES.map((label, idx) => ({ label, total: fromPaise(buckets[idx]) }));
    }

    if (mode === 'monthly') {
      const [y, m] = selectedMonth.split('-').map(Number);
      const days = y && m ? new Date(y, m, 0).getDate() : 30;
      const buckets = Array(days).fill(0) as number[];
      for (const e of scopedExpenses) {
        const day = Number(e.date.slice(8, 10));
        if (day >= 1 && day <= days) buckets[day - 1] += toPaise(e.amount);
      }
      return buckets.map((p, idx) => ({ label: String(idx + 1), total: fromPaise(p) }));
    }

    if (mode === 'weekly') {
      const map = new Map<string, number>();
      for (const e of scopedExpenses) {
        map.set(e.date, (map.get(e.date) || 0) + toPaise(e.amount));
      }
      const list = [];
      for (let i = 6; i >= 0; i -= 1) {
        const d = shiftDateStr(todayStr, -i);
        list.push({ label: formatDayMonth(d), total: fromPaise(map.get(d) || 0) });
      }
      return list;
    }

    if (mode === 'daily') {
      return categoryBreakdown.map((c) => ({
        label: c.name.length > 14 ? `${c.name.slice(0, 12)}…` : c.name,
        total: c.value,
      }));
    }

    if (mode === 'payment') {
      return paymentBreakdown.map((p) => ({ label: p.name, total: p.value }));
    }

    if (mode === 'category') {
      return categoryBreakdown.slice(0, 10).map((c) => ({
        label: c.name.length > 14 ? `${c.name.slice(0, 12)}…` : c.name,
        total: c.value,
      }));
    }

    // dateRange: group by date
    const map = new Map<string, number>();
    for (const e of scopedExpenses) {
      map.set(e.date, (map.get(e.date) || 0) + toPaise(e.amount));
    }
    return Array.from(map.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([d, p]) => ({ label: formatDayMonth(d), total: fromPaise(p) }));
  }, [mode, scopedExpenses, selectedMonth, todayStr, categoryBreakdown, paymentBreakdown]);

  // Line Chart trend data (cumulative or monthly spending trend)
  const lineTrendData = useMemo(() => {
    const byMonth = new Map<string, number>();
    for (const e of expenses) {
      const key = getMonthKey(e.date);
      byMonth.set(key, (byMonth.get(key) || 0) + toPaise(e.amount));
    }
    const keys = Array.from(byMonth.keys()).sort();
    if (keys.length === 0) return [];
    return keys.slice(-12).map((key) => {
      const [y, m] = key.split('-').map(Number);
      return {
        label: `${SHORT_MONTH_NAMES[(m || 1) - 1]} ${String(y).slice(2)}`,
        total: fromPaise(byMonth.get(key) || 0),
      };
    });
  }, [expenses]);

  const activeDaysCount = new Set(scopedExpenses.map((e) => e.date)).size;
  const highestCategory = categoryBreakdown[0];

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

  const handleExportPdf = () => {
    exportReportToPdf({
      title: reportTitle,
      subtitle: reportSubtitle,
      expenses: scopedExpenses,
      categories,
      appName: settings.appName,
      currency: settings.currency,
      dateFormat: settings.dateFormat,
      showDecimals,
      includeNotes: settings.exportPrefs.includeNotes,
      includeCategorySummary: settings.exportPrefs.includeCategorySummary,
      filenamePrefix: `${settings.exportPrefs.filePrefix}_report_${mode}`,
    });
    onNotify('PDF Report Downloaded', `${reportTitle} (${reportSubtitle})`);
  };

  const handleExportCsv = () => {
    exportExpensesToCsv({
      expenses: scopedExpenses,
      categories,
      filenamePrefix: `${settings.exportPrefs.filePrefix}_report_${mode}`,
      currency: settings.currency,
      dateFormat: settings.dateFormat,
      includeNotes: settings.exportPrefs.includeNotes,
      includeReceiptFlag: settings.exportPrefs.includeReceiptFlag,
      reportTitle: `${settings.appName} — ${reportTitle} (${reportSubtitle})`,
    });
    onNotify('CSV Report Downloaded', `${scopedExpenses.length} entries exported.`);
  };

  return (
    <div className="animate-view-enter space-y-5">
      {/* Report Type Selector & Export Controls */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {REPORT_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                className={`px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  mode === m.id
                    ? 'bg-emerald-600 dark:bg-emerald-500 text-white dark:text-[#0F172A]'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenDownloadCenter}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 hover:border-emerald-500 text-xs font-medium text-slate-800 dark:text-slate-100 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              All Reports
            </button>
            <button
              type="button"
              disabled={scopedExpenses.length === 0}
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 text-xs font-medium text-slate-800 dark:text-slate-100 transition-colors whitespace-nowrap cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              CSV
            </button>
            <button
              type="button"
              disabled={scopedExpenses.length === 0}
              onClick={handleExportPdf}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-xl bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-400 disabled:opacity-40 text-xs font-semibold text-white dark:text-[#0F172A] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              PDF
            </button>
          </div>
        </div>

        {/* Contextual Period Pickers */}
        {mode === 'daily' && (
          <div className="flex items-center gap-3">
            <label htmlFor="report-date" className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Select Date:
            </label>
            <input
              id="report-date"
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100"
            />
          </div>
        )}

        {mode === 'monthly' && (
          <div className="flex items-center gap-3">
            <label htmlFor="report-month" className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Select Month:
            </label>
            <input
              id="report-month"
              type="month"
              value={selectedMonth}
              onChange={(e) => {
                if (e.target.value) setSelectedMonth(e.target.value);
              }}
              className="px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100"
            />
          </div>
        )}

        {mode === 'yearly' && (
          <div className="flex items-center gap-3">
            <label htmlFor="report-year" className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Select Year:
            </label>
            <select
              id="report-year"
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100"
            >
              {availableYears.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        )}

        {mode === 'dateRange' && (
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <label htmlFor="report-start" className="text-xs text-slate-500 dark:text-slate-400">From:</label>
              <input
                id="report-start"
                type="date"
                value={rangeStart}
                onChange={(e) => setRangeStart(e.target.value)}
                className="px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="flex items-center gap-2">
              <label htmlFor="report-end" className="text-xs text-slate-500 dark:text-slate-400">To:</label>
              <input
                id="report-end"
                type="date"
                value={rangeEnd}
                onChange={(e) => setRangeEnd(e.target.value)}
                className="px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>
        )}
      </div>

      {/* Report Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Spent</p>
          <p className="mt-1.5 text-xl sm:text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {formatINR(totalAmount, showDecimals, settings.currency)}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 truncate">{reportSubtitle}</p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Transactions</p>
          <p className="mt-1.5 text-xl sm:text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {scopedExpenses.length}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            Across {activeDaysCount} active {activeDaysCount === 1 ? 'day' : 'days'}
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Avg / Transaction</p>
          <p className="mt-1.5 text-xl sm:text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {formatINR(avgPerTx, showDecimals, settings.currency)}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            Avg / active day: {formatINR(activeDaysCount > 0 ? totalAmount / activeDaysCount : 0, false, settings.currency)}
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Top Category</p>
          <p className="mt-1.5 text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100 truncate">
            {highestCategory ? highestCategory.name : '—'}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 font-mono tabular-nums">
            {highestCategory
              ? `${formatINR(highestCategory.value, showDecimals, settings.currency)} (${highestCategory.share.toFixed(1)}%)`
              : 'No data'}
          </p>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Bar Chart */}
        <section className="xl:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-1">
            {reportTitle}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">{reportSubtitle}</p>
          {barSeriesData.length === 0 || totalAmount === 0 ? (
            <div className="h-[260px] flex items-center justify-center text-sm text-slate-400 dark:text-slate-500">
              No expenses recorded for this period.
            </div>
          ) : (
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={barSeriesData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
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
                    tickFormatter={(v) => formatCompactINR(Number(v), settings.currency)}
                  />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    cursor={{ fill: isDark ? 'rgba(148,163,184,0.08)' : 'rgba(15,23,42,0.04)' }}
                    formatter={(val) => [formatINR(Number(val), showDecimals, settings.currency), 'Spent']}
                  />
                  <Bar dataKey="total" fill={accentColor} radius={[5, 5, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {/* Pie Chart for Category-Wise */}
        <section className="xl:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-1">
            Category Share
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Percentage breakdown by expense category
          </p>
          {categoryBreakdown.length === 0 ? (
            <div className="h-[260px] flex items-center justify-center text-sm text-slate-400 dark:text-slate-500">
              Add expenses to see category distribution.
            </div>
          ) : (
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryBreakdown}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={56}
                    outerRadius={94}
                    paddingAngle={1.5}
                    stroke={isDark ? '#0F172A' : '#FFFFFF'}
                    strokeWidth={2}
                  >
                    {categoryBreakdown.map((entry) => (
                      <Cell key={entry.id} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(val) => [formatINR(Number(val), showDecimals, settings.currency), 'Spent']}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>

      {/* Spending Trend Line Chart */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
        <div className="mb-4">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Monthly Spending Trend
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Long-term trajectory across recorded months
          </p>
        </div>
        {lineTrendData.length === 0 ? (
          <div className="h-[220px] flex items-center justify-center text-sm text-slate-400 dark:text-slate-500">
            Trend chart will populate as you log expenses across days and months.
          </div>
        ) : (
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={lineTrendData} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: axisColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: axisColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => formatCompactINR(Number(v), settings.currency)}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(val) => [formatINR(Number(val), showDecimals, settings.currency), 'Total']}
                />
                <Line
                  type="monotone"
                  dataKey="total"
                  stroke={accentColor}
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: accentColor }}
                  activeDot={{ r: 6 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* Breakdown Tables */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
        {/* Category-Wise Table */}
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-3">
            Category-Wise Breakdown
          </h3>
          {categoryBreakdown.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-4">No data for this period.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                    <th className="py-2 pr-3">Category</th>
                    <th className="py-2 px-2 text-right">Count</th>
                    <th className="py-2 px-2 text-right">Share</th>
                    <th className="py-2 pl-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {categoryBreakdown.map((c) => (
                    <tr key={c.id}>
                      <td className="py-2.5 pr-3">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: c.color }}
                          />
                          <span className="text-slate-800 dark:text-slate-200 truncate max-w-[180px]">
                            {c.name}
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                        {c.count}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                        {c.share.toFixed(1)}%
                      </td>
                      <td className="py-2.5 pl-2 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                        {formatINR(c.value, showDecimals, settings.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Payment Method Report */}
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-3">
            Payment Method Breakdown
          </h3>
          <div className="space-y-3.5">
            {paymentBreakdown.map((p) => (
              <div key={p.name}>
                <div className="flex items-center justify-between gap-2 text-sm">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: p.color }}
                    />
                    <span className="font-medium text-slate-800 dark:text-slate-200">{p.name}</span>
                    <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      ({p.count})
                    </span>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {formatINR(p.value, showDecimals, settings.currency)}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400 ml-2">
                      {p.share.toFixed(1)}%
                    </span>
                  </div>
                </div>
                <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{ width: `${p.share > 0 ? Math.max(2, p.share) : 0}%`, backgroundColor: p.color }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

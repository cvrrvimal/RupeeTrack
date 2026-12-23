import {
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { AppSettings, Category, Expense } from '../types/expense';
import {
  compareExpensesDesc,
  formatCompactINR,
  formatDateByPreference,
  formatINR,
  formatTime12h,
  formatWeekday,
  fromPaise,
  getMonthLabel,
  getTodayStr,
  pad2,
  parseLocalDate,
  shiftDateStr,
  shiftMonth,
  sumAmounts,
  toPaise,
} from '../utils/currency';
import { CategoryIcon } from './CategoryIcon';

interface DateWiseViewProps {
  expenses: Expense[];
  categories: Category[];
  settings: AppSettings;
  onAddExpenseOnDate: (dateStr: string) => void;
  onEditExpense: (expense: Expense) => void;
  onDeleteExpense: (expense: Expense) => void;
  onViewReceipt: (expense: Expense) => void;
}

const WEEKDAY_HEADERS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function DateWiseView({
  expenses,
  categories,
  settings,
  onAddExpenseOnDate,
  onEditExpense,
  onDeleteExpense,
  onViewReceipt,
}: DateWiseViewProps) {
  const todayStr = getTodayStr();
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const initialDateObj = parseLocalDate(todayStr);
  const [calYear, setCalYear] = useState(initialDateObj.getFullYear());
  const [calMonth, setCalMonth] = useState(initialDateObj.getMonth());

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories],
  );

  // Precompute daily totals and counts
  const dailyMap = useMemo(() => {
    const map = new Map<string, { paise: number; count: number }>();
    for (const e of expenses) {
      const cur = map.get(e.date) || { paise: 0, count: 0 };
      cur.paise += toPaise(e.amount);
      cur.count += 1;
      map.set(e.date, cur);
    }
    return map;
  }, [expenses]);

  const monthKey = `${calYear}-${pad2(calMonth + 1)}`;

  const monthSummary = useMemo(() => {
    let totalPaise = 0;
    let activeDays = 0;
    let entryCount = 0;
    let maxDayPaise = 0;

    dailyMap.forEach((val, dateStr) => {
      if (dateStr.startsWith(monthKey)) {
        totalPaise += val.paise;
        entryCount += val.count;
        activeDays += 1;
        if (val.paise > maxDayPaise) maxDayPaise = val.paise;
      }
    });

    return {
      total: fromPaise(totalPaise),
      activeDays,
      entryCount,
      maxDayTotal: fromPaise(maxDayPaise),
    };
  }, [dailyMap, monthKey]);

  const calendarCells = useMemo(() => {
    const firstWeekday = new Date(calYear, calMonth, 1).getDay();
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const cells: Array<{ dateStr: string | null; day: number | null }> = [];

    for (let i = 0; i < firstWeekday; i += 1) {
      cells.push({ dateStr: null, day: null });
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      cells.push({ dateStr: `${monthKey}-${pad2(d)}`, day: d });
    }
    return cells;
  }, [calYear, calMonth, monthKey]);

  const selectedDayExpenses = useMemo(
    () =>
      expenses
        .filter((e) => e.date === selectedDate)
        .sort(compareExpensesDesc),
    [expenses, selectedDate],
  );

  const selectedDayTotal = useMemo(
    () => sumAmounts(selectedDayExpenses),
    [selectedDayExpenses],
  );

  const selectedDayCategorySummary = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of selectedDayExpenses) {
      map.set(e.categoryId, (map.get(e.categoryId) || 0) + toPaise(e.amount));
    }
    return Array.from(map.entries())
      .map(([catId, paise]) => ({
        category: categoryMap.get(catId),
        total: fromPaise(paise),
      }))
      .sort((a, b) => b.total - a.total);
  }, [selectedDayExpenses, categoryMap]);

  const selectDateAndSyncCalendar = (nextDateStr: string) => {
    setSelectedDate(nextDateStr);
    const dt = parseLocalDate(nextDateStr);
    setCalYear(dt.getFullYear());
    setCalMonth(dt.getMonth());
  };

  const handlePrevMonth = () => {
    const prev = shiftMonth(calYear, calMonth, -1);
    setCalYear(prev.year);
    setCalMonth(prev.monthIndex);
  };

  const handleNextMonth = () => {
    const next = shiftMonth(calYear, calMonth, 1);
    setCalYear(next.year);
    setCalMonth(next.monthIndex);
  };

  const handleJumpToday = () => {
    selectDateAndSyncCalendar(todayStr);
  };

  return (
    <div className="animate-view-enter grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
      {/* Left: Monthly Calendar with Expense Indicators */}
      <section className="xl:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-6">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              {getMonthLabel(calYear, calMonth)}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              {formatINR(monthSummary.total, settings.showDecimals, settings.currency)} · {monthSummary.entryCount}{' '}
              {monthSummary.entryCount === 1 ? 'entry' : 'entries'} across {monthSummary.activeDays}{' '}
              {monthSummary.activeDays === 1 ? 'day' : 'days'}
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleJumpToday}
              className="px-3 py-1.5 min-h-[38px] rounded-xl text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors whitespace-nowrap cursor-pointer"
            >
              Today
            </button>
            <button
              type="button"
              onClick={handlePrevMonth}
              aria-label="Previous month"
              className="p-2 min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleNextMonth}
              aria-label="Next month"
              className="p-2 min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Direct Date Picker */}
        <div className="mb-4 flex items-center justify-between gap-3">
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Select any date to inspect its full history
          </span>
          <input
            type="date"
            aria-label="Jump to date"
            value={selectedDate}
            onChange={(e) => {
              if (e.target.value) selectDateAndSyncCalendar(e.target.value);
            }}
            className="px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs font-mono tabular-nums text-slate-800 dark:text-slate-200"
          />
        </div>

        {/* Weekday Headers */}
        <div className="grid grid-cols-7 gap-1.5 mb-1.5">
          {WEEKDAY_HEADERS.map((wd) => (
            <div
              key={wd}
              className="py-1.5 text-center text-[11px] font-medium text-slate-500 dark:text-slate-400"
            >
              {wd}
            </div>
          ))}
        </div>

        {/* Calendar Grid */}
        <div className="grid grid-cols-7 gap-1.5">
          {calendarCells.map((cell, idx) => {
            if (!cell.dateStr || !cell.day) {
              return <div key={`empty-${idx}`} className="min-h-[58px] sm:min-h-[72px]" />;
            }
            const info = dailyMap.get(cell.dateStr);
            const dayTotal = info ? fromPaise(info.paise) : 0;
            const isSelected = cell.dateStr === selectedDate;
            const isToday = cell.dateStr === todayStr;
            const intensity =
              monthSummary.maxDayTotal > 0 && dayTotal > 0
                ? dayTotal / monthSummary.maxDayTotal
                : 0;

            return (
              <button
                key={cell.dateStr}
                type="button"
                onClick={() => setSelectedDate(cell.dateStr!)}
                className={`relative min-h-[58px] sm:min-h-[72px] p-1.5 sm:p-2 rounded-xl border text-left flex flex-col justify-between transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-emerald-600 dark:bg-emerald-500 border-emerald-600 dark:border-emerald-500 text-white dark:text-[#0F172A]'
                    : isToday
                      ? 'bg-emerald-50/70 dark:bg-emerald-950/40 border-emerald-400 dark:border-emerald-500 text-slate-900 dark:text-slate-100 hover:bg-emerald-100/60 dark:hover:bg-emerald-950/70'
                      : dayTotal > 0
                        ? 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700/80 text-slate-900 dark:text-slate-100 hover:border-emerald-400 dark:hover:border-emerald-500'
                        : 'bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                }`}
              >
                <span className={`text-xs font-semibold tabular-nums ${isSelected ? 'text-white dark:text-[#0F172A]' : ''}`}>
                  {cell.day}
                </span>

                {dayTotal > 0 && (
                  <div className="space-y-0.5">
                    <span
                      className={`hidden sm:block text-[10px] font-mono font-medium tabular-nums truncate ${
                        isSelected ? 'text-emerald-50 dark:text-[#0F172A]' : 'text-emerald-700 dark:text-emerald-300'
                      }`}
                    >
                      {formatCompactINR(dayTotal, settings.currency)}
                    </span>
                    <div
                      className={`h-1 rounded-full ${
                        isSelected ? 'bg-white/75 dark:bg-[#0F172A]/60' : 'bg-emerald-500 dark:bg-emerald-400'
                      }`}
                      style={{
                        width: `${Math.max(24, Math.min(100, intensity * 100))}%`,
                      }}
                    />
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Right: Selected Day Details */}
      <section className="xl:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-5">
        {/* Previous / Next Day Navigation */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => selectDateAndSyncCalendar(shiftDateStr(selectedDate, -1))}
            className="inline-flex items-center gap-1 px-3 py-2 min-h-[40px] rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            Prev Day
          </button>

          <button
            type="button"
            onClick={() => onAddExpenseOnDate(selectedDate)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-[#0F172A] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Add Here
          </button>

          <button
            type="button"
            onClick={() => selectDateAndSyncCalendar(shiftDateStr(selectedDate, 1))}
            className="inline-flex items-center gap-1 px-3 py-2 min-h-[40px] rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          >
            Next Day
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Daily Summary Banner */}
        <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {formatWeekday(selectedDate)}
            {selectedDate === todayStr ? ' · Today' : ''}
          </p>
          <div className="mt-1 flex items-baseline justify-between gap-3">
            <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              {formatDateByPreference(selectedDate, settings.dateFormat)}
            </h3>
            <span className="text-xl font-semibold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 shrink-0">
              {formatINR(selectedDayTotal, settings.showDecimals, settings.currency)}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Daily Total · {selectedDayExpenses.length}{' '}
            {selectedDayExpenses.length === 1 ? 'transaction' : 'transactions'}
          </p>
        </div>

        {/* Daily Category Breakdown */}
        {selectedDayCategorySummary.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Category Summary for This Day
            </h4>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {selectedDayCategorySummary.map((item, i) => (
                <div key={item.category?.id || i} className="py-2 flex items-center justify-between gap-3 text-sm">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-6 h-6 rounded-md flex items-center justify-center text-white shrink-0"
                      style={{ backgroundColor: item.category?.color || '#6B7280' }}
                    >
                      <CategoryIcon name={item.category?.icon || 'MoreHorizontal'} className="w-3.5 h-3.5" />
                    </span>
                    <span className="truncate text-slate-700 dark:text-slate-300">
                      {item.category?.name || 'Other Expenses'}
                    </span>
                  </div>
                  <span className="font-mono font-medium tabular-nums text-slate-900 dark:text-slate-100 shrink-0">
                    {formatINR(item.total, settings.showDecimals, settings.currency)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Daily Transaction List */}
        <div>
          <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
            Transactions on {formatDateByPreference(selectedDate, settings.dateFormat)}
          </h4>

          {selectedDayExpenses.length === 0 ? (
            <div className="py-10 text-center rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                No expenses recorded on this day
              </p>
              <button
                type="button"
                onClick={() => onAddExpenseOnDate(selectedDate)}
                className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Record an expense for this date
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {selectedDayExpenses.map((expense) => {
                const cat = categoryMap.get(expense.categoryId);
                return (
                  <div key={expense.id} className="py-3 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {expense.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {cat?.name || 'Other Expenses'}
                        {expense.time ? ` · ${formatTime12h(expense.time)}` : ''} · {expense.paymentMethod}
                      </p>
                      {expense.notes && (
                        <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">
                          {expense.notes}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-sm font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100 mr-1">
                        {formatINR(expense.amount, settings.showDecimals, settings.currency)}
                      </span>
                      {expense.receiptImage && (
                        <button
                          type="button"
                          onClick={() => onViewReceipt(expense)}
                          aria-label="View receipt"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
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
                        className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

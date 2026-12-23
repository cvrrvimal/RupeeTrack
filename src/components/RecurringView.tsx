import {
  AlertCircle,
  Bell,
  CalendarClock,
  CheckCircle2,
  Pause,
  Pencil,
  Play,
  Plus,
  Repeat,
  Trash2,
  X,
} from 'lucide-react';
import { FormEvent, useMemo, useRef, useState } from 'react';
import {
  AppSettings,
  Category,
  PAYMENT_METHODS,
  PaymentMethod,
  RECURRING_FREQUENCIES,
  RecurringExpense,
  RecurringFrequency,
} from '../types/expense';
import {
  formatDateByPreference,
  formatINR,
  generateId,
  getCurrencyConfig,
  getTodayStr,
  isValidDateStr,
  roundCurrency,
} from '../utils/currency';
import { CategoryIcon } from './CategoryIcon';
import { ConfirmModal } from './ConfirmModal';

interface RecurringViewProps {
  recurringExpenses: RecurringExpense[];
  categories: Category[];
  settings: AppSettings;
  onSaveRecurring: (item: RecurringExpense, isEdit: boolean) => Promise<void>;
  onDeleteRecurring: (id: string) => Promise<void>;
  onLogNow: (item: RecurringExpense) => Promise<void>;
  onUpdateSettings: (partial: Partial<AppSettings>) => Promise<void>;
  onNotify: (
    title: string,
    description?: string,
    kind?: 'success' | 'error' | 'warning' | 'info',
  ) => void;
}

export function RecurringView({
  recurringExpenses,
  categories,
  settings,
  onSaveRecurring,
  onDeleteRecurring,
  onLogNow,
  onUpdateSettings,
  onNotify,
}: RecurringViewProps) {
  const isHi = settings.language === 'hi';
  const currency = settings.currency;
  const currencyCfg = getCurrencyConfig(currency);
  const todayStr = getTodayStr();
  const fmt = (val: number) => formatINR(val, settings.showDecimals, currency);

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories],
  );

  // Form state
  const [editingItem, setEditingItem] = useState<RecurringExpense | null>(null);
  const [title, setTitle] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [categoryId, setCategoryId] = useState(
    categories.find((c) => c.id === 'rent-housing')?.id || categories[0]?.id || 'other-expenses',
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(settings.defaultPaymentMethod);
  const [frequency, setFrequency] = useState<RecurringFrequency>('monthly');
  const [nextDueDate, setNextDueDate] = useState(todayStr);
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const loggingRef = useRef<Set<string>>(new Set());

  const [deletingItem, setDeletingItem] = useState<RecurringExpense | null>(null);

  const sortedItems = useMemo(
    () =>
      [...recurringExpenses].sort((a, b) => {
        if (a.active !== b.active) return a.active ? -1 : 1;
        return a.nextDueDate.localeCompare(b.nextDueDate);
      }),
    [recurringExpenses],
  );

  const dueCount = useMemo(
    () => sortedItems.filter((item) => item.active && item.nextDueDate <= todayStr).length,
    [sortedItems, todayStr],
  );

  const resetForm = () => {
    setEditingItem(null);
    setTitle('');
    setAmountStr('');
    setCategoryId(categories[0]?.id || 'other-expenses');
    setPaymentMethod(settings.defaultPaymentMethod);
    setFrequency('monthly');
    setNextDueDate(todayStr);
    setNotes('');
    setFormError('');
  };

  const handleEditClick = (item: RecurringExpense) => {
    setEditingItem(item);
    setTitle(item.title);
    setAmountStr(String(item.amount));
    setCategoryId(item.categoryId);
    setPaymentMethod(item.paymentMethod);
    setFrequency(item.frequency);
    setNextDueDate(item.nextDueDate);
    setNotes(item.notes || '');
    setFormError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (savingRef.current) return;

    const cleanTitle = title.trim();
    const amt = Number(amountStr);
    if (!cleanTitle) {
      setFormError(isHi ? 'कृपया नाम दर्ज करें।' : 'Please enter a bill or expense name.');
      return;
    }
    if (!Number.isFinite(amt) || amt <= 0) {
      setFormError(isHi ? 'कृपया सही राशि दर्ज करें।' : 'Please enter a valid positive amount.');
      return;
    }
    if (!isValidDateStr(nextDueDate)) {
      setFormError(isHi ? 'कृपया सही तारीख चुनें।' : 'Please choose a valid next due date.');
      return;
    }

    savingRef.current = true;
    setSaving(true);
    setFormError('');
    try {
      const now = new Date().toISOString();
      const record: RecurringExpense = {
        id: editingItem ? editingItem.id : generateId('rec'),
        title: cleanTitle.slice(0, 120),
        amount: roundCurrency(amt),
        categoryId,
        paymentMethod,
        frequency,
        nextDueDate,
        notes: notes.trim() ? notes.trim().slice(0, 500) : undefined,
        active: editingItem ? editingItem.active : true,
        lastLoggedAt: editingItem?.lastLoggedAt,
        createdAt: editingItem ? editingItem.createdAt : now,
        updatedAt: now,
      };
      await onSaveRecurring(record, Boolean(editingItem));
      resetForm();
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const handleSafeLogNow = async (item: RecurringExpense) => {
    if (loggingRef.current.has(item.id)) return;
    loggingRef.current.add(item.id);
    try {
      await onLogNow(item);
    } finally {
      loggingRef.current.delete(item.id);
    }
  };

  const handleToggleBrowserPermission = async () => {
    const nextEnabled = !(settings.remindersEnabled ?? true);
    if (nextEnabled && typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'default') {
        try {
          await Notification.requestPermission();
        } catch {
          // ignore permission errors on unsupported webviews
        }
      }
    }
    await onUpdateSettings({ remindersEnabled: nextEnabled });
    onNotify(
      nextEnabled
        ? isHi
          ? 'रिमाइंडर चालू किए गए'
          : 'Reminders Enabled'
        : isHi
          ? 'रिमाइंडर बंद किए गए'
          : 'Reminders Paused',
    );
  };

  return (
    <div className="animate-view-enter space-y-6">
      {/* Reminder Status Banner */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <span
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              dueCount > 0
                ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400'
                : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
            }`}
          >
            {dueCount > 0 ? <AlertCircle className="w-5 h-5" /> : <Bell className="w-5 h-5" />}
          </span>
          <div>
            <h2 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100">
              {dueCount > 0
                ? isHi
                  ? `${dueCount} नियमित खर्च आज या पहले देय हैं`
                  : `${dueCount} recurring ${dueCount === 1 ? 'bill is' : 'bills are'} due today or overdue`
                : isHi
                  ? 'सभी नियमित बिल अप-टू-डेट हैं'
                  : 'All recurring bills are up to date'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {isHi
                ? 'किराया, बिजली, रिचार्ज जैसे बिल जोड़ें और एक टैप में दर्ज करें।'
                : 'Schedule rent, electricity, internet, or recharge bills and log them in one tap.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleToggleBrowserPermission}
          className={`inline-flex items-center justify-center gap-2 px-4 py-2 min-h-[40px] rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            settings.remindersEnabled ?? true
              ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
          }`}
        >
          <Bell className="w-3.5 h-3.5" />
          {settings.remindersEnabled ?? true
            ? isHi
              ? 'रिमाइंडर चालू'
              : 'In-App Reminders On'
            : isHi
              ? 'रिमाइंडर बंद'
              : 'Reminders Off'}
        </button>
      </div>

      {/* Add / Edit Form + List */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <form
          onSubmit={handleSubmit}
          className="xl:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {editingItem
                ? isHi
                  ? 'नियमित खर्च संपादित करें'
                  : 'Edit Recurring Expense'
                : isHi
                  ? 'नया नियमित खर्च जोड़ें'
                  : 'Add Recurring Expense'}
            </h3>
            {editingItem && (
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
              htmlFor="rec-title"
              className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
            >
              {isHi ? 'बिल / खर्च का नाम' : 'Bill / Expense Name'}
            </label>
            <input
              id="rec-title"
              type="text"
              maxLength={120}
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setFormError('');
              }}
              placeholder="e.g., House Rent, Wi-Fi Plan, Milk"
              className="w-full px-3.5 py-2.5 min-h-[42px] rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="rec-amount"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
              >
                {isHi ? `राशि (${currencyCfg.symbol})` : `Amount (${currencyCfg.symbol})`}
              </label>
              <input
                id="rec-amount"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                value={amountStr}
                onChange={(e) => {
                  setAmountStr(e.target.value);
                  setFormError('');
                }}
                placeholder="e.g., 8500"
                className="w-full px-3 py-2.5 min-h-[42px] rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-sm font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="rec-freq"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
              >
                {isHi ? 'आवृत्ति' : 'Frequency'}
              </label>
              <select
                id="rec-freq"
                value={frequency}
                onChange={(e) => setFrequency(e.target.value as RecurringFrequency)}
                className="w-full px-3 py-2.5 min-h-[42px] rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100"
              >
                {RECURRING_FREQUENCIES.map((f) => (
                  <option key={f.value} value={f.value}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="rec-cat"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
              >
                {isHi ? 'श्रेणी' : 'Category'}
              </label>
              <select
                id="rec-cat"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full px-3 py-2.5 min-h-[42px] rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="rec-method"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
              >
                {isHi ? 'भुगतान माध्यम' : 'Payment Method'}
              </label>
              <select
                id="rec-method"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full px-3 py-2.5 min-h-[42px] rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="rec-due"
              className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
            >
              {isHi ? 'अगली देय तारीख' : 'Next Due Date'}
            </label>
            <input
              id="rec-due"
              type="date"
              value={nextDueDate}
              onChange={(e) => setNextDueDate(e.target.value)}
              className="w-full px-3 py-2.5 min-h-[42px] rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label
              htmlFor="rec-notes"
              className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
            >
              {isHi ? 'नोट्स (वैकल्पिक)' : 'Notes (Optional)'}
            </label>
            <input
              id="rec-notes"
              type="text"
              maxLength={500}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Account ID, landlord note..."
              className="w-full px-3.5 py-2.5 min-h-[42px] rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100"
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
              : editingItem
                ? isHi
                  ? 'बदलाव सेव करें'
                  : 'Update Schedule'
                : isHi
                  ? 'नियमित खर्च सेव करें'
                  : 'Save Recurring Expense'}
          </button>
        </form>

        {/* Recurring Schedules List */}
        <section className="xl:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Repeat className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              {isHi ? 'आपके नियमित बिल और खर्च' : 'Scheduled Bills & Reminders'}
            </h3>
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
              {sortedItems.length} total
            </span>
          </div>

          {sortedItems.length === 0 ? (
            <div className="py-12 text-center rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
              <CalendarClock className="w-8 h-8 mx-auto text-slate-400 mb-2" />
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                {isHi ? 'अभी कोई नियमित खर्च नहीं जोड़ा गया' : 'No recurring bills scheduled yet'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
                {isHi
                  ? 'किराया, बिजली बिल, मोबाइल रिचार्ज या दूध जैसा नियमित खर्च जोड़ें।'
                  : 'Add rent, utility bills, mobile recharge, or subscriptions to get due reminders.'}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {sortedItems.map((item) => {
                const cat = categoryMap.get(item.categoryId);
                const isOverdue = item.active && item.nextDueDate < todayStr;
                const isDueToday = item.active && item.nextDueDate === todayStr;

                return (
                  <div
                    key={item.id}
                    className={`rounded-xl border p-4 space-y-3 transition-colors ${
                      !item.active
                        ? 'bg-slate-50/70 dark:bg-slate-950/40 border-slate-200 dark:border-slate-800 opacity-75'
                        : isOverdue
                          ? 'bg-red-50/60 dark:bg-red-950/20 border-red-200 dark:border-red-900/60'
                          : isDueToday
                            ? 'bg-amber-50/60 dark:bg-amber-950/20 border-amber-300 dark:border-amber-700/60'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <span
                          className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0 mt-0.5"
                          style={{ backgroundColor: cat?.color || '#10B981' }}
                        >
                          <CategoryIcon name={cat?.icon || 'Repeat'} className="w-4 h-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {item.title}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            {cat?.name || 'Other Expenses'} · {item.frequency.toUpperCase()} ·{' '}
                            {item.paymentMethod}
                          </p>
                          <p
                            className={`text-xs font-mono tabular-nums mt-1 font-medium ${
                              isOverdue
                                ? 'text-red-600 dark:text-red-400'
                                : isDueToday
                                  ? 'text-amber-700 dark:text-amber-400'
                                  : 'text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            {!item.active
                              ? isHi
                                ? 'रुका हुआ'
                                : 'Paused'
                              : isOverdue
                                ? `Overdue · Due ${formatDateByPreference(item.nextDueDate, settings.dateFormat)}`
                                : isDueToday
                                  ? `Due Today (${formatDateByPreference(item.nextDueDate, settings.dateFormat)})`
                                  : `Next due: ${formatDateByPreference(item.nextDueDate, settings.dateFormat)}`}
                          </p>
                        </div>
                      </div>

                      <span className="text-sm sm:text-base font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100 shrink-0">
                        {fmt(item.amount)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-slate-800/80">
                      <button
                        type="button"
                        disabled={!item.active}
                        onClick={() => handleSafeLogNow(item)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 min-h-[36px] rounded-lg bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-400 disabled:opacity-40 text-white dark:text-[#0F172A] text-xs font-semibold cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {isHi ? 'आज के खर्च में जोड़ें' : 'Log Expense Now'}
                      </button>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            onSaveRecurring(
                              {
                                ...item,
                                active: !item.active,
                                updatedAt: new Date().toISOString(),
                              },
                              true,
                            )
                          }
                          aria-label={item.active ? 'Pause schedule' : 'Resume schedule'}
                          className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          {item.active ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleEditClick(item)}
                          aria-label={`Edit ${item.title}`}
                          className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingItem(item)}
                          aria-label={`Delete ${item.title}`}
                          className="p-2 rounded-lg text-slate-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <ConfirmModal
        open={Boolean(deletingItem)}
        title={isHi ? 'यह नियमित खर्च हटाएँ?' : 'Delete recurring schedule?'}
        message={
          deletingItem
            ? `"${deletingItem.title}" will be removed from reminders. Previously logged expenses stay safe.`
            : ''
        }
        confirmLabel={isHi ? 'हटाएँ' : 'Delete'}
        cancelLabel={isHi ? 'रद्द करें' : 'Cancel'}
        danger
        onConfirm={async () => {
          if (deletingItem) {
            await onDeleteRecurring(deletingItem.id);
          }
          setDeletingItem(null);
        }}
        onCancel={() => setDeletingItem(null)}
      />
    </div>
  );
}

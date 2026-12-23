import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  Check,
  Image as ImageIcon,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  AppSettings,
  Category,
  DuplicateWarning,
  Expense,
  PAYMENT_METHODS,
  PaymentMethod,
} from '../types/expense';
import {
  detectDuplicates,
  formatDateByPreference,
  formatINR,
  formatTime12h,
  generateId,
  getCurrencyConfig,
  getCurrentTimeStr,
  getTodayStr,
  isValidDateStr,
  roundCurrency,
} from '../utils/currency';
import { compressReceiptImage } from '../utils/exportUtils';
import { CategoryIcon } from './CategoryIcon';

interface AddExpenseViewProps {
  expenses: Expense[];
  categories: Category[];
  settings: AppSettings;
  editingExpense: Expense | null;
  prefillDate?: string;
  prefillCategoryId?: string;
  onSave: (expense: Expense, isEdit: boolean) => Promise<void>;
  onCancelEdit: () => void;
  onQuickAddCategory?: () => void;
}

export function AddExpenseView({
  expenses,
  categories,
  settings,
  editingExpense,
  prefillDate,
  prefillCategoryId,
  onSave,
  onCancelEdit,
}: AddExpenseViewProps) {
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState(
    prefillCategoryId || categories[0]?.id || 'grocery-household',
  );
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(prefillDate || getTodayStr());
  const [time, setTime] = useState(getCurrentTimeStr());
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(settings.defaultPaymentMethod);
  const [notes, setNotes] = useState('');
  const [receiptImage, setReceiptImage] = useState<string | undefined>(undefined);
  const [receiptName, setReceiptName] = useState<string | undefined>(undefined);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [duplicateWarning, setDuplicateWarning] = useState<DuplicateWarning | null>(null);
  const [saving, setSaving] = useState(false);
  const [processingImage, setProcessingImage] = useState(false);
  const [justSaved, setJustSaved] = useState<{ title: string; amount: number } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const savingRef = useRef(false);
  const currencyCfg = getCurrencyConfig(settings.currency);

  useEffect(() => {
    if (editingExpense) {
      setAmount(String(editingExpense.amount));
      setCategoryId(editingExpense.categoryId);
      setTitle(editingExpense.title);
      setDate(editingExpense.date);
      setTime(editingExpense.time || '');
      setPaymentMethod(editingExpense.paymentMethod);
      setNotes(editingExpense.notes || '');
      setReceiptImage(editingExpense.receiptImage);
      setReceiptName(editingExpense.receiptName);
      setErrors({});
      setDuplicateWarning(null);
      setJustSaved(null);
    } else {
      setAmount('');
      setCategoryId(prefillCategoryId || categories[0]?.id || 'grocery-household');
      setTitle('');
      setDate(prefillDate || getTodayStr());
      setTime(getCurrentTimeStr());
      setPaymentMethod(settings.defaultPaymentMethod);
      setNotes('');
      setReceiptImage(undefined);
      setReceiptName(undefined);
      setErrors({});
      setDuplicateWarning(null);
    }
  }, [editingExpense, prefillDate, prefillCategoryId, categories, settings.defaultPaymentMethod]);

  const selectedCategory = useMemo(
    () => categories.find((c) => c.id === categoryId) || categories[0],
    [categories, categoryId],
  );

  const todayTotal = useMemo(() => {
    const t = getTodayStr();
    let paise = 0;
    for (const e of expenses) {
      if (e.date === t) paise += Math.round(e.amount * 100);
    }
    return paise / 100;
  }, [expenses]);

  const quickAmounts = [50, 100, 200, 500, 1000, 2000];

  const handleReceiptChange = async (file: File | undefined) => {
    if (!file) return;
    setProcessingImage(true);
    setErrors((prev) => ({ ...prev, receipt: '' }));
    try {
      const result = await compressReceiptImage(file);
      setReceiptImage(result.dataUrl);
      setReceiptName(result.name);
    } catch (err) {
      setErrors((prev) => ({
        ...prev,
        receipt: err instanceof Error ? err.message : 'Failed to attach image.',
      }));
    } finally {
      setProcessingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const validate = (): { parsedAmount: number; ok: boolean } => {
    const next: Record<string, string> = {};
    const parsedAmount = Number(amount);

    if (!amount.trim() || !Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      next.amount = `Enter a valid expense amount greater than ${currencyCfg.symbol}0.`;
    } else if (parsedAmount > 100000000) {
      next.amount = `Amount exceeds the maximum allowed limit (${currencyCfg.symbol}10,00,00,000).`;
    }

    if (!title.trim()) {
      next.title = 'Enter a short title or item name (e.g., Grocery, Petrol).';
    } else if (title.trim().length > 120) {
      next.title = 'Title must be 120 characters or fewer.';
    }

    if (!categoryId || !categories.some((c) => c.id === categoryId)) {
      next.categoryId = 'Select a valid expense category.';
    }

    if (!date || !isValidDateStr(date)) {
      next.date = 'Choose a valid date.';
    }

    if (notes.length > 500) {
      next.notes = 'Notes must be 500 characters or fewer.';
    }

    setErrors(next);
    return { parsedAmount: roundCurrency(parsedAmount), ok: Object.keys(next).length === 0 };
  };

  const commitSave = async (parsedAmount: number) => {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      const nowIso = new Date().toISOString();
      const record: Expense = {
        id: editingExpense ? editingExpense.id : generateId('exp'),
        amount: parsedAmount,
        categoryId,
        title: title.trim(),
        date,
        time: time.trim() || undefined,
        paymentMethod,
        notes: notes.trim() || undefined,
        receiptImage,
        receiptName,
        createdAt: editingExpense ? editingExpense.createdAt : nowIso,
        updatedAt: nowIso,
      };
      await onSave(record, Boolean(editingExpense));
      setDuplicateWarning(null);
      if (!editingExpense) {
        setJustSaved({ title: record.title, amount: record.amount });
        setAmount('');
        setTitle('');
        setNotes('');
        setReceiptImage(undefined);
        setReceiptName(undefined);
        setTime(getCurrentTimeStr());
      }
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (savingRef.current) return;
    setJustSaved(null);
    const { parsedAmount, ok } = validate();
    if (!ok) return;

    const dup = detectDuplicates(
      expenses,
      { amount: parsedAmount, categoryId, title: title.trim(), date },
      editingExpense?.id,
    );

    if (dup) {
      setDuplicateWarning(dup);
      return;
    }

    await commitSave(parsedAmount);
  };

  const handleSaveAnyway = async () => {
    if (savingRef.current) return;
    const { parsedAmount, ok } = validate();
    if (!ok) return;
    await commitSave(parsedAmount);
  };

  return (
    <div className="animate-view-enter max-w-4xl mx-auto space-y-5">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {editingExpense && (
            <button
              type="button"
              onClick={onCancelEdit}
              aria-label="Cancel editing"
              className="p-2 min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <div>
            <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
              {editingExpense ? 'Edit Expense' : 'Add Daily Expense'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              Today&apos;s running total: {formatINR(todayTotal, settings.showDecimals, settings.currency)}
            </p>
          </div>
        </div>
      </div>

      {justSaved && !editingExpense && (
        <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/80 px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm text-emerald-900 dark:text-emerald-100">
            <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>
              Saved <strong>{justSaved.title}</strong> ({formatINR(justSaved.amount, settings.showDecimals, settings.currency)}). Add another entry below.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setJustSaved(null)}
            aria-label="Dismiss message"
            className="p-1 text-emerald-700 dark:text-emerald-300 hover:opacity-75 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {duplicateWarning && (
        <div
          className="rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700/70 p-4 space-y-3"
          role="alert"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-amber-950 dark:text-amber-100">
                Possible Duplicate Entry Detected
              </p>
              <p className="text-xs text-amber-900/80 dark:text-amber-200/80 mt-0.5">
                {duplicateWarning.reason}
              </p>
              <div className="mt-2 space-y-1">
                {duplicateWarning.matches.slice(0, 3).map((m) => (
                  <p
                    key={m.id}
                    className="text-xs font-mono tabular-nums text-amber-900 dark:text-amber-100"
                  >
                    • {m.title} — {formatINR(m.amount, settings.showDecimals, settings.currency)} on {formatDateByPreference(m.date, settings.dateFormat)}
                    {m.time ? ` (${formatTime12h(m.time)})` : ''} · {m.paymentMethod}
                  </p>
                ))}
              </div>
            </div>
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setDuplicateWarning(null)}
              className="px-3.5 py-2 min-h-[38px] rounded-xl text-xs font-medium bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-100 hover:bg-amber-100/50 transition-colors cursor-pointer"
            >
              Review Entry
            </button>
            <button
              type="button"
              onClick={handleSaveAnyway}
              disabled={saving}
              className="px-3.5 py-2 min-h-[38px] rounded-xl text-xs font-medium bg-amber-600 hover:bg-amber-700 text-white transition-colors cursor-pointer"
            >
              Save Anyway
            </button>
          </div>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        noValidate
        className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-7 space-y-6"
      >
        {/* Amount Input */}
        <div>
          <label
            htmlFor="expense-amount"
            className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2"
          >
            Expense Amount ({currencyCfg.symbol}) <span className="text-red-500">*</span>
          </label>
          <div className="relative">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xl font-semibold text-slate-400 dark:text-slate-500 select-none">
              {currencyCfg.symbol}
            </span>
            <input
              id="expense-amount"
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0.01"
              placeholder="0"
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value);
                setDuplicateWarning(null);
                if (errors.amount) setErrors((p) => ({ ...p, amount: '' }));
              }}
              className={`w-full pl-10 pr-4 py-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 transition-colors ${
                errors.amount
                  ? 'border-red-500'
                  : 'border-slate-200 dark:border-slate-700'
              }`}
            />
          </div>
          {errors.amount && (
            <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">{errors.amount}</p>
          )}
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {quickAmounts.map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => {
                  setAmount(String(val));
                  setDuplicateWarning(null);
                  if (errors.amount) setErrors((p) => ({ ...p, amount: '' }));
                }}
                className="px-3 py-1.5 min-h-[34px] rounded-lg text-xs font-mono font-medium bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
              >
                +{currencyCfg.symbol}{val.toLocaleString(currencyCfg.locale)}
              </button>
            ))}
          </div>
        </div>

        {/* Title & Category */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label
              htmlFor="expense-title"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2"
            >
              Expense Title / Item Name <span className="text-red-500">*</span>
            </label>
            <input
              id="expense-title"
              type="text"
              maxLength={120}
              placeholder="e.g., Monthly Grocery, Petrol, Electricity Bill"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setDuplicateWarning(null);
                if (errors.title) setErrors((p) => ({ ...p, title: '' }));
              }}
              className={`w-full px-4 py-2.5 min-h-[44px] rounded-xl bg-slate-50 dark:bg-slate-950 border text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 transition-colors ${
                errors.title
                  ? 'border-red-500'
                  : 'border-slate-200 dark:border-slate-700'
              }`}
            />
            {errors.title && (
              <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">{errors.title}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="expense-category"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2"
            >
              Expense Category <span className="text-red-500">*</span>
            </label>
            <div className="relative flex items-center">
              {selectedCategory && (
                <span
                  className="absolute left-3 w-7 h-7 rounded-lg flex items-center justify-center text-white pointer-events-none"
                  style={{ backgroundColor: selectedCategory.color }}
                >
                  <CategoryIcon name={selectedCategory.icon} className="w-3.5 h-3.5" />
                </span>
              )}
              <select
                id="expense-category"
                value={categoryId}
                onChange={(e) => {
                  setCategoryId(e.target.value);
                  setDuplicateWarning(null);
                }}
                className="w-full pl-12 pr-9 py-2.5 min-h-[44px] rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 transition-colors"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
            {errors.categoryId && (
              <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">{errors.categoryId}</p>
            )}
          </div>
        </div>

        {/* Date & Time */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <label
              htmlFor="expense-date"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2"
            >
              Date <span className="text-red-500">*</span>
            </label>
            <input
              id="expense-date"
              type="date"
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                setDuplicateWarning(null);
                if (errors.date) setErrors((p) => ({ ...p, date: '' }));
              }}
              className={`w-full px-4 py-2.5 min-h-[44px] rounded-xl bg-slate-50 dark:bg-slate-950 border text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 transition-colors ${
                errors.date ? 'border-red-500' : 'border-slate-200 dark:border-slate-700'
              }`}
            />
            {errors.date && (
              <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">{errors.date}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="expense-time"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2"
            >
              Time <span className="text-xs font-normal text-slate-400">(optional)</span>
            </label>
            <input
              id="expense-time"
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="w-full px-4 py-2.5 min-h-[44px] rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 transition-colors"
            />
          </div>
        </div>

        {/* Payment Method */}
        <div>
          <span className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
            Payment Method
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
            {PAYMENT_METHODS.map((method) => {
              const active = paymentMethod === method;
              return (
                <button
                  key={method}
                  type="button"
                  onClick={() => setPaymentMethod(method)}
                  className={`px-3 py-2.5 min-h-[42px] rounded-xl text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-emerald-600 dark:bg-emerald-500 border-emerald-600 dark:border-emerald-500 text-white dark:text-[#0F172A]'
                      : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {method}
                </button>
              );
            })}
          </div>
        </div>

        {/* Notes */}
        <div>
          <label
            htmlFor="expense-notes"
            className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2"
          >
            Notes / Description <span className="text-xs font-normal text-slate-400">(optional)</span>
          </label>
          <textarea
            id="expense-notes"
            rows={3}
            maxLength={500}
            placeholder="Add vendor name, bill number, or any extra details..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 transition-colors resize-none"
          />
          <p className="mt-1 text-[11px] text-slate-400 text-right tabular-nums">
            {notes.length}/500
          </p>
        </div>

        {/* Receipt Attachment */}
        <div>
          <span className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
            Bill / Receipt Image <span className="text-xs font-normal text-slate-400">(optional)</span>
          </span>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => handleReceiptChange(e.target.files?.[0])}
          />
          {receiptImage ? (
            <div className="flex items-center gap-4 p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700">
              <img
                src={receiptImage}
                alt="Attached receipt preview"
                className="w-16 h-16 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
              />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate flex items-center gap-1.5">
                  <ImageIcon className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  {receiptName || 'Receipt attached'}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Compressed and stored securely in your local database
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setReceiptImage(undefined);
                  setReceiptName(undefined);
                }}
                aria-label="Remove receipt"
                className="p-2 rounded-lg text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={processingImage}
              onClick={() => fileInputRef.current?.click()}
              className="w-full py-4 px-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/50 hover:border-emerald-500 dark:hover:border-emerald-500 text-slate-600 dark:text-slate-400 hover:text-emerald-700 dark:hover:text-emerald-400 flex items-center justify-center gap-2 text-sm font-medium transition-colors cursor-pointer"
            >
              <Camera className="w-4 h-4" />
              {processingImage ? 'Compressing image...' : 'Attach Bill or Receipt Photo'}
            </button>
          )}
          {errors.receipt && (
            <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">{errors.receipt}</p>
          )}
        </div>

        {/* Submit Actions */}
        <div className="pt-2 flex flex-col-reverse sm:flex-row items-center justify-end gap-3 border-t border-slate-100 dark:border-slate-800">
          {editingExpense && (
            <button
              type="button"
              onClick={onCancelEdit}
              className="w-full sm:w-auto px-5 py-3 min-h-[46px] rounded-xl text-sm font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors whitespace-nowrap cursor-pointer"
            >
              Cancel
            </button>
          )}
          <button
            type="submit"
            disabled={saving}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3 min-h-[46px] rounded-xl bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-400 disabled:opacity-60 text-white dark:text-[#0F172A] text-sm font-semibold shadow-sm transition-colors whitespace-nowrap cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving
              ? 'Saving...'
              : editingExpense
                ? 'Update Expense'
                : 'Save Expense'}
          </button>
        </div>
      </form>
    </div>
  );
}

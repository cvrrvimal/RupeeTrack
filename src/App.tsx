/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import {
  BarChart3,
  CalendarDays,
  Download,
  Grid2x2,
  Home,
  List,
  Menu,
  Moon,
  PiggyBank,
  Plus,
  PlusCircle,
  Repeat,
  Settings,
  Smartphone,
  Sun,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AddExpenseView } from './components/AddExpenseView';
import { AllTransactionsView } from './components/AllTransactionsView';
import { BrandLogoMark, BrandWordmark } from './components/BrandLogo';
import { CategoriesView } from './components/CategoriesView';
import { ConfirmModal, ReceiptLightbox } from './components/ConfirmModal';
import { DashboardView } from './components/DashboardView';
import { DateWiseView } from './components/DateWiseView';
import { DownloadExportModal } from './components/DownloadExportModal';
import { IncomeBudgetView } from './components/IncomeBudgetView';
import { InstallShareView } from './components/InstallShareView';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { RecurringView } from './components/RecurringView';
import { ReportsView } from './components/ReportsView';
import { SettingsView } from './components/SettingsView';
import { ToastStack } from './components/ToastStack';
import { DEFAULT_CATEGORIES } from './data/defaultCategories';
import {
  DEFAULT_SETTINGS,
  bulkSaveExpenses,
  bulkSaveIncomes,
  bulkSaveRecurring,
  clearAllExpenses,
  deleteCategoryAndReassign,
  deleteExpenseRecord,
  deleteIncomeRecord,
  deleteRecurringRecord,
  loadInitialData,
  replaceAllData,
  saveCategoryRecord,
  saveExpenseRecord,
  saveIncomeRecord,
  saveRecurringRecord,
  saveSettingsRecord,
} from './db/indexedDb';
import {
  AppSettings,
  BackupPayload,
  Category,
  Expense,
  Income,
  NavSection,
  RecurringExpense,
  ToastKind,
  ToastMessage,
} from './types/expense';
import {
  computeNextDueDate,
  formatINR,
  generateId,
  getCurrentTimeStr,
  getSampleExpenses,
  getTodayStr,
} from './utils/currency';
import { getTranslations } from './utils/i18n';
import {
  CURRENT_APP_VERSION,
  ReleaseManifest,
  fetchReleaseManifest,
  isNewerVersion,
  isSafeHttpUrl,
} from './utils/releaseInfo';

const NAV_ITEMS: Array<{ id: NavSection; label: string; shortLabel: string; icon: typeof Home }> = [
  { id: 'dashboard', label: 'Home Dashboard', shortLabel: 'Home', icon: Home },
  { id: 'add', label: 'Add Expense', shortLabel: 'Add', icon: PlusCircle },
  { id: 'transactions', label: 'All Transactions', shortLabel: 'History', icon: List },
  { id: 'date-wise', label: 'Date-Wise Expenses', shortLabel: 'Dates', icon: CalendarDays },
  { id: 'categories', label: 'Category-Wise Expenses', shortLabel: 'Categories', icon: Grid2x2 },
  { id: 'income', label: 'Income & Budgets', shortLabel: 'Budget', icon: PiggyBank },
  { id: 'recurring', label: 'Recurring & Reminders', shortLabel: 'Bills', icon: Repeat },
  { id: 'reports', label: 'Reports & Analytics', shortLabel: 'Reports', icon: BarChart3 },
  { id: 'install', label: 'Install & Share App', shortLabel: 'Install', icon: Smartphone },
  { id: 'settings', label: 'Settings & Backup', shortLabel: 'Settings', icon: Settings },
];

export default function App() {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [incomes, setIncomes] = useState<Income[]>([]);
  const [recurringExpenses, setRecurringExpenses] = useState<RecurringExpense[]>([]);
  const [categories, setCategories] = useState<Category[]>(DEFAULT_CATEGORIES);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);

  const [activeNav, setActiveNav] = useState<NavSection>('dashboard');
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [prefillDate, setPrefillDate] = useState<string | undefined>(undefined);
  const [prefillCategoryId, setPrefillCategoryId] = useState<string | undefined>(undefined);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);

  const [deletingExpense, setDeletingExpense] = useState<Expense | null>(null);
  const [receiptViewer, setReceiptViewer] = useState<{ src: string; title: string } | null>(null);
  const [downloadModalOpen, setDownloadModalOpen] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [availableUpdate, setAvailableUpdate] = useState<ReleaseManifest | null>(null);
  const [updateDismissed, setUpdateDismissed] = useState(false);

  const t = getTranslations(settings.language);

  const pushToast = useCallback(
    (title: string, description?: string, kind: ToastKind = 'success') => {
      const id = generateId('toast');
      setToasts((prev) => [...prev.slice(-3), { id, kind, title, description }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    [],
  );

  // Sync Tailwind v4 `.dark` class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('pem_theme', settings.theme);
    } catch {
      // ignore storage errors
    }
  }, [settings.theme]);

  useEffect(() => {
    document.title = `${settings.appName || 'RupeeTrack'} — Every Rupee, Every Expense, Under Control.`;
  }, [settings.appName]);

  // Honor PWA shortcut links (?action=add or ?action=reports)
  useEffect(() => {
    try {
      const action = new URLSearchParams(window.location.search).get('action');
      if (action === 'add') setActiveNav('add');
      if (action === 'reports') setActiveNav('reports');
      if (action === 'install') setActiveNav('install');
    } catch {
      // ignore URL parsing errors
    }
  }, []);

  // Native Android StatusBar sync when running inside Capacitor APK
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    StatusBar.setStyle({
      style: settings.theme === 'dark' ? Style.Dark : Style.Light,
    }).catch(() => {});
    StatusBar.setBackgroundColor({
      color: settings.theme === 'dark' ? '#0F172A' : '#10B981',
    }).catch(() => {});
  }, [settings.theme]);

  // Native Android hardware back button handling
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const listenerPromise = CapApp.addListener('backButton', ({ canGoBack }) => {
      if (downloadModalOpen) {
        setDownloadModalOpen(false);
      } else if (receiptViewer) {
        setReceiptViewer(null);
      } else if (deletingExpense) {
        setDeletingExpense(null);
      } else if (mobileMoreOpen) {
        setMobileMoreOpen(false);
      } else if (activeNav !== 'dashboard') {
        setActiveNav('dashboard');
      } else if (canGoBack) {
        window.history.back();
      } else {
        CapApp.exitApp().catch(() => {});
      }
    });
    return () => {
      listenerPromise.then((h) => h.remove()).catch(() => {});
    };
  }, [activeNav, deletingExpense, downloadModalOpen, mobileMoreOpen, receiptViewer]);

  // Boot IndexedDB persistent storage
  useEffect(() => {
    let active = true;
    loadInitialData()
      .then((data) => {
        if (!active) return;
        setExpenses(data.expenses);
        setIncomes(data.incomes);
        setRecurringExpenses(data.recurringExpenses);
        setCategories(data.categories);
        setSettings(data.settings);
        setLoadError(null);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(
          err instanceof Error
            ? err.message
            : 'Could not open persistent local storage in this browser.',
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Safe background check for newer GitHub Release (never silently installs updates)
  useEffect(() => {
    const manifestUrl = settings.updateManifestUrl;
    if (!manifestUrl || (typeof navigator !== 'undefined' && !navigator.onLine)) return;
    let active = true;
    fetchReleaseManifest(manifestUrl)
      .then((manifest) => {
        if (!active || !manifest) return;
        if (isNewerVersion(manifest.version, CURRENT_APP_VERSION)) {
          setAvailableUpdate(manifest);
        }
      })
      .catch(() => {
        // Ignore network/offline errors
      });
    return () => {
      active = false;
    };
  }, [settings.updateManifestUrl]);

  const navigate = (section: NavSection) => {
    if (section !== 'add') {
      setEditingExpense(null);
      setPrefillDate(undefined);
      setPrefillCategoryId(undefined);
    }
    if (section !== 'categories') {
      setSelectedCategoryId(null);
    }
    setActiveNav(section);
    setMobileMoreOpen(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleUpdateSettings = async (partial: Partial<AppSettings>) => {
    const next: AppSettings = {
      ...settings,
      ...partial,
      id: 'app-settings',
      updatedAt: new Date().toISOString(),
    };
    setSettings(next);
    try {
      await saveSettingsRecord(next);
    } catch {
      pushToast('Save Failed', 'Could not persist settings locally.', 'error');
    }
  };

  const handleSaveExpense = async (expense: Expense, isEdit: boolean) => {
    try {
      await saveExpenseRecord(expense);
      setExpenses((prev) => {
        if (isEdit) {
          return prev.map((e) => (e.id === expense.id ? expense : e));
        }
        return [expense, ...prev];
      });
      pushToast(
        isEdit ? 'Expense Updated' : 'Expense Saved',
        `${expense.title} · ${formatINR(expense.amount, settings.showDecimals, settings.currency)}`,
      );
      if (isEdit) {
        setEditingExpense(null);
        setActiveNav('transactions');
      }
    } catch {
      pushToast('Database Error', 'Failed to save expense. Please try again.', 'error');
    }
  };

  const handleConfirmDeleteExpense = async () => {
    if (!deletingExpense) return;
    const target = deletingExpense;
    try {
      await deleteExpenseRecord(target.id);
      setExpenses((prev) => prev.filter((e) => e.id !== target.id));
      pushToast(
        'Expense Deleted',
        `Removed ${target.title} (${formatINR(target.amount, settings.showDecimals, settings.currency)}).`,
      );
    } catch {
      pushToast('Delete Failed', 'Could not remove this expense record.', 'error');
    } finally {
      setDeletingExpense(null);
    }
  };

  const handleEditExpense = (expense: Expense) => {
    setEditingExpense(expense);
    setPrefillDate(undefined);
    setPrefillCategoryId(undefined);
    setActiveNav('add');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleAddOnDate = (dateStr: string) => {
    setEditingExpense(null);
    setPrefillDate(dateStr);
    setPrefillCategoryId(undefined);
    setActiveNav('add');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleAddInCategory = (categoryId: string) => {
    setEditingExpense(null);
    setPrefillDate(getTodayStr());
    setPrefillCategoryId(categoryId);
    setActiveNav('add');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleViewCategory = (categoryId: string) => {
    setSelectedCategoryId(categoryId);
    setActiveNav('categories');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleSaveCategory = async (category: Category, isEdit: boolean) => {
    try {
      await saveCategoryRecord(category);
      setCategories((prev) =>
        isEdit ? prev.map((c) => (c.id === category.id ? category : c)) : [...prev, category],
      );
      pushToast(isEdit ? 'Category Updated' : 'Category Created', category.name);
    } catch {
      pushToast('Database Error', 'Could not save category.', 'error');
    }
  };

  const handleDeleteCategory = async (categoryId: string, reassignToId: string) => {
    try {
      const updatedExpenses = await deleteCategoryAndReassign(categoryId, reassignToId);
      setCategories((prev) => prev.filter((c) => c.id !== categoryId));
      setExpenses(updatedExpenses);
      pushToast('Category Deleted', 'Existing expenses were moved safely to another category.');
    } catch {
      pushToast('Delete Failed', 'Could not delete category.', 'error');
    }
  };

  const handleLoadSampleData = async () => {
    try {
      const samples = getSampleExpenses();
      await bulkSaveExpenses(samples);
      setExpenses((prev) => [...samples, ...prev]);
      pushToast(
        'Sample Entries Loaded',
        `Added ${samples.length} sample expenses (including today's ₹2,049 example).`,
      );
      setActiveNav('dashboard');
    } catch {
      pushToast('Error', 'Could not load sample data.', 'error');
    }
  };

  const handleSaveIncome = async (income: Income, isEdit: boolean) => {
    try {
      await saveIncomeRecord(income);
      setIncomes((prev) => (isEdit ? prev.map((i) => (i.id === income.id ? income : i)) : [income, ...prev]));
      pushToast(
        isEdit ? 'Income Updated' : 'Income Saved',
        `${income.title} · ${formatINR(income.amount, settings.showDecimals, settings.currency)}`,
      );
    } catch {
      pushToast('Database Error', 'Failed to save income record.', 'error');
    }
  };

  const handleDeleteIncome = async (id: string) => {
    try {
      await deleteIncomeRecord(id);
      setIncomes((prev) => prev.filter((i) => i.id !== id));
      pushToast('Income Deleted', 'The income entry has been removed.');
    } catch {
      pushToast('Delete Failed', 'Could not delete income entry.', 'error');
    }
  };

  const handleSaveRecurring = async (item: RecurringExpense, isEdit: boolean) => {
    try {
      await saveRecurringRecord(item);
      setRecurringExpenses((prev) =>
        isEdit ? prev.map((r) => (r.id === item.id ? item : r)) : [item, ...prev],
      );
      pushToast(isEdit ? 'Schedule Updated' : 'Recurring Bill Added', item.title);
    } catch {
      pushToast('Database Error', 'Could not save recurring expense.', 'error');
    }
  };

  const handleDeleteRecurring = async (id: string) => {
    try {
      await deleteRecurringRecord(id);
      setRecurringExpenses((prev) => prev.filter((r) => r.id !== id));
      pushToast('Schedule Deleted', 'Removed from recurring reminders.');
    } catch {
      pushToast('Delete Failed', 'Could not delete recurring schedule.', 'error');
    }
  };

  const handleLogRecurringExpense = async (item: RecurringExpense) => {
    const today = getTodayStr();
    const nowIso = new Date().toISOString();
    const newExpense: Expense = {
      id: generateId('exp'),
      amount: item.amount,
      categoryId: item.categoryId,
      title: item.title,
      date: today,
      time: getCurrentTimeStr(),
      paymentMethod: item.paymentMethod,
      notes: item.notes ? `${item.notes} (Recurring)` : `Logged from recurring (${item.frequency})`,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    const nextDueBase = item.nextDueDate < today ? today : item.nextDueDate;
    const updatedItem: RecurringExpense = {
      ...item,
      nextDueDate: computeNextDueDate(nextDueBase, item.frequency),
      lastLoggedAt: nowIso,
      updatedAt: nowIso,
    };
    try {
      await saveExpenseRecord(newExpense);
      await saveRecurringRecord(updatedItem);
      setExpenses((prev) => [newExpense, ...prev]);
      setRecurringExpenses((prev) => prev.map((r) => (r.id === updatedItem.id ? updatedItem : r)));
      pushToast(
        'Recurring Expense Logged',
        `${item.title} · ${formatINR(item.amount, settings.showDecimals, settings.currency)}. Next due ${updatedItem.nextDueDate}.`,
      );
    } catch {
      pushToast('Error', 'Could not log recurring expense.', 'error');
    }
  };

  const handleRestoreBackup = async (payload: BackupPayload, mode: 'merge' | 'replace') => {
    try {
      if (mode === 'replace') {
        const nextCats = payload.categories.length > 0 ? payload.categories : DEFAULT_CATEGORIES;
        const nextSettings = payload.settings ? { ...DEFAULT_SETTINGS, ...payload.settings } : settings;
        await replaceAllData(
          payload.expenses,
          nextCats,
          nextSettings,
          payload.incomes,
          payload.recurringExpenses,
        );
        setExpenses(payload.expenses);
        setCategories(nextCats);
        setSettings(nextSettings);
        if (payload.incomes !== undefined) setIncomes(payload.incomes);
        if (payload.recurringExpenses !== undefined) setRecurringExpenses(payload.recurringExpenses);
        pushToast('Backup Restored', `Replaced data with ${payload.expenses.length} expenses.`);
      } else {
        const existingExpIds = new Set(expenses.map((e) => e.id));
        const newExpenses = payload.expenses.filter((e) => !existingExpIds.has(e.id));
        const existingCatIds = new Set(categories.map((c) => c.id));
        const newCats = payload.categories.filter((c) => !existingCatIds.has(c.id));
        const existingIncIds = new Set(incomes.map((i) => i.id));
        const newIncomes = (payload.incomes || []).filter((i) => !existingIncIds.has(i.id));
        const existingRecIds = new Set(recurringExpenses.map((r) => r.id));
        const newRecurring = (payload.recurringExpenses || []).filter((r) => !existingRecIds.has(r.id));

        if (newExpenses.length > 0) await bulkSaveExpenses(newExpenses);
        if (newIncomes.length > 0) await bulkSaveIncomes(newIncomes);
        if (newRecurring.length > 0) await bulkSaveRecurring(newRecurring);
        for (const c of newCats) {
          await saveCategoryRecord(c);
        }
        setExpenses((prev) => [...newExpenses, ...prev]);
        if (newCats.length > 0) setCategories((prev) => [...prev, ...newCats]);
        if (newIncomes.length > 0) setIncomes((prev) => [...newIncomes, ...prev]);
        if (newRecurring.length > 0) setRecurringExpenses((prev) => [...newRecurring, ...prev]);
        pushToast(
          'Backup Merged',
          `Added ${newExpenses.length} expenses, ${newIncomes.length} incomes, ${newRecurring.length} recurring items.`,
        );
      }
    } catch {
      pushToast('Restore Failed', 'Could not restore the backup file.', 'error');
    }
  };

  const handleClearAllExpenses = async () => {
    try {
      await clearAllExpenses();
      setExpenses([]);
      pushToast('All Expenses Cleared', 'Your ledger has been reset to zero.');
    } catch {
      pushToast('Error', 'Could not clear expenses.', 'error');
    }
  };

  const dueRecurringCount = useMemo(() => {
    const today = getTodayStr();
    return recurringExpenses.filter((r) => r.active && r.nextDueDate <= today).length;
  }, [recurringExpenses]);

  const activeNavMeta = NAV_ITEMS.find((n) => n.id === activeNav) || NAV_ITEMS[0];

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#0F172A]">
        <div className="text-center space-y-3">
          <div className="mx-auto flex justify-center">
            <BrandLogoMark size={64} />
          </div>
          <div className="space-y-1">
            <BrandWordmark name="RupeeTrack" size="lg" />
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Every Rupee, Every Expense, Under Control.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-slate-50 dark:bg-[#0F172A]">
        <div className="max-w-md w-full rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 text-center space-y-3">
          <h1 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Storage Unavailable
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">{loadError}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0F172A] text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 lg:left-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 z-30 no-print">
        <div className="px-5 py-5 border-b border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={() => navigate('dashboard')}
            className="flex items-center gap-3 text-left cursor-pointer"
          >
            <BrandLogoMark size={38} alt={`${settings.appName || 'RupeeTrack'} logo`} />
            <div className="min-w-0">
              <BrandWordmark name={settings.appName || 'RupeeTrack'} size="md" className="block max-w-[160px]" />
            </div>
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 min-h-[42px] rounded-xl text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" strokeWidth={active ? 2.2 : 1.85} />
                <span className="truncate flex-1 text-left">{t.nav[item.id]}</span>
                {item.id === 'recurring' && dueRecurringCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-md bg-amber-500 text-white text-[10px] font-bold font-mono tabular-nums">
                    {dueRecurringCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
          <div className="w-full [&>button]:w-full">
            <PWAInstallButton compact label="Install App" />
          </div>
          <p className="text-[11px] leading-snug text-slate-500 dark:text-slate-400 px-1">
            {t.tagline}
          </p>
          <button
            type="button"
            onClick={() =>
              handleUpdateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })
            }
            className="w-full flex items-center justify-between px-3.5 py-2.5 min-h-[40px] rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2">
              {settings.theme === 'dark' ? (
                <Sun className="w-3.5 h-3.5" />
              ) : (
                <Moon className="w-3.5 h-3.5" />
              )}
              {settings.theme === 'dark' ? t.lightMode : t.darkMode}
            </span>
          </button>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 lg:pl-64 flex flex-col min-h-screen min-w-0">
        {/* Top Bar (compact <=56px on mobile to respect 15% sticky cap) */}
        <header className="sticky top-0 z-20 h-14 lg:h-16 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="lg:hidden flex items-center shrink-0">
              <BrandLogoMark size={32} alt={`${settings.appName || 'RupeeTrack'} logo`} />
            </span>
            <h1 className="text-base lg:text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 truncate">
              {activeNav === 'add' && editingExpense ? t.editExpense : t.nav[activeNavMeta.id]}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setDownloadModalOpen(true)}
              aria-label="Download or export expenses"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-medium text-slate-800 dark:text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              {t.downloadExport}
            </button>

            <button
              type="button"
              onClick={() =>
                handleUpdateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })
              }
              aria-label="Toggle light or dark theme"
              className="lg:hidden p-2 min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {settings.theme === 'dark' ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>

            {activeNav !== 'add' && (
              <button
                type="button"
                onClick={() => {
                  setEditingExpense(null);
                  setPrefillDate(undefined);
                  setPrefillCategoryId(undefined);
                  setActiveNav('add');
                }}
                className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 min-h-[38px] rounded-xl bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-[#0F172A] text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span className="hidden sm:inline">{t.addExpense}</span>
                <span className="sm:hidden">{t.add}</span>
              </button>
            )}
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 pb-24 lg:pb-10">
          {availableUpdate && !updateDismissed && (
            <div className="mb-5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-semibold text-amber-950 dark:text-amber-100">
                  RupeeTrack v{availableUpdate.version} update is available
                  {availableUpdate.fileSizeLabel ? ` (${availableUpdate.fileSizeLabel})` : ''}
                </p>
                {availableUpdate.notes && (
                  <p className="text-xs text-amber-800 dark:text-amber-200 truncate">
                    {availableUpdate.notes}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={isSafeHttpUrl(availableUpdate.apkUrl) || availableUpdate.downloadPageUrl || '#'}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => {
                    if (!isSafeHttpUrl(availableUpdate.apkUrl) && !isSafeHttpUrl(availableUpdate.downloadPageUrl)) {
                      e.preventDefault();
                      navigate('install');
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download Update
                </a>
                <button
                  type="button"
                  onClick={() => setUpdateDismissed(true)}
                  aria-label="Dismiss update notification"
                  className="p-2 rounded-xl text-amber-800 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/50 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
          {activeNav === 'dashboard' && (
            <DashboardView
              expenses={expenses}
              incomes={incomes}
              dueRecurringCount={dueRecurringCount}
              categories={categories}
              settings={settings}
              onNavigate={navigate}
              onEditExpense={handleEditExpense}
              onDeleteExpense={(exp) => setDeletingExpense(exp)}
              onViewCategory={handleViewCategory}
              onViewReceipt={(exp) =>
                exp.receiptImage && setReceiptViewer({ src: exp.receiptImage, title: exp.title })
              }
              onLoadSampleData={handleLoadSampleData}
              onOpenDownloadCenter={() => setDownloadModalOpen(true)}
            />
          )}

          {activeNav === 'add' && (
            <AddExpenseView
              expenses={expenses}
              categories={categories}
              settings={settings}
              editingExpense={editingExpense}
              prefillDate={prefillDate}
              prefillCategoryId={prefillCategoryId}
              onSave={handleSaveExpense}
              onCancelEdit={() => {
                setEditingExpense(null);
                setActiveNav('transactions');
              }}
            />
          )}

          {activeNav === 'transactions' && (
            <AllTransactionsView
              expenses={expenses}
              categories={categories}
              settings={settings}
              onAddExpense={() => navigate('add')}
              onEditExpense={handleEditExpense}
              onDeleteExpense={(exp) => setDeletingExpense(exp)}
              onViewReceipt={(exp) =>
                exp.receiptImage && setReceiptViewer({ src: exp.receiptImage, title: exp.title })
              }
              onViewCategory={handleViewCategory}
              onNotify={(title, desc) => pushToast(title, desc, 'success')}
            />
          )}

          {activeNav === 'date-wise' && (
            <DateWiseView
              expenses={expenses}
              categories={categories}
              settings={settings}
              onAddExpenseOnDate={handleAddOnDate}
              onEditExpense={handleEditExpense}
              onDeleteExpense={(exp) => setDeletingExpense(exp)}
              onViewReceipt={(exp) =>
                exp.receiptImage && setReceiptViewer({ src: exp.receiptImage, title: exp.title })
              }
            />
          )}

          {activeNav === 'categories' && (
            <CategoriesView
              expenses={expenses}
              categories={categories}
              settings={settings}
              selectedCategoryId={selectedCategoryId}
              onSelectCategory={setSelectedCategoryId}
              onAddExpenseInCategory={handleAddInCategory}
              onEditExpense={handleEditExpense}
              onDeleteExpense={(exp) => setDeletingExpense(exp)}
              onViewReceipt={(exp) =>
                exp.receiptImage && setReceiptViewer({ src: exp.receiptImage, title: exp.title })
              }
              onSaveCategory={handleSaveCategory}
              onDeleteCategory={handleDeleteCategory}
            />
          )}

          {activeNav === 'income' && (
            <IncomeBudgetView
              expenses={expenses}
              incomes={incomes}
              categories={categories}
              settings={settings}
              onSaveIncome={handleSaveIncome}
              onDeleteIncome={handleDeleteIncome}
              onUpdateSettings={handleUpdateSettings}
              onNotify={(title, desc, kind) => pushToast(title, desc, kind || 'success')}
            />
          )}

          {activeNav === 'recurring' && (
            <RecurringView
              recurringExpenses={recurringExpenses}
              categories={categories}
              settings={settings}
              onSaveRecurring={handleSaveRecurring}
              onDeleteRecurring={handleDeleteRecurring}
              onLogNow={handleLogRecurringExpense}
              onUpdateSettings={handleUpdateSettings}
              onNotify={(title, desc, kind) => pushToast(title, desc, kind || 'success')}
            />
          )}

          {activeNav === 'reports' && (
            <ReportsView
              expenses={expenses}
              categories={categories}
              settings={settings}
              onOpenDownloadCenter={() => setDownloadModalOpen(true)}
              onNotify={(title, desc) => pushToast(title, desc, 'success')}
            />
          )}

          {activeNav === 'install' && (
            <InstallShareView
              settings={settings}
              onUpdateSettings={handleUpdateSettings}
              onNotify={(title, desc, kind) => pushToast(title, desc, kind || 'success')}
            />
          )}

          {activeNav === 'settings' && (
            <SettingsView
              expenses={expenses}
              incomes={incomes}
              recurringExpenses={recurringExpenses}
              categories={categories}
              settings={settings}
              onUpdateSettings={handleUpdateSettings}
              onRestoreBackup={handleRestoreBackup}
              onLoadSampleData={handleLoadSampleData}
              onClearAllExpenses={handleClearAllExpenses}
              onOpenCategories={() => navigate('categories')}
              onOpenDownloadCenter={() => setDownloadModalOpen(true)}
              onNotify={(title, desc, kind) => pushToast(title, desc, kind || 'success')}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (compact 60px + safe area) */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-safe no-print"
        aria-label="Mobile navigation"
      >
        <div className="grid grid-cols-5 h-[60px] items-center">
          {[
            { id: 'dashboard' as NavSection, label: t.navShort.home, icon: Home },
            { id: 'date-wise' as NavSection, label: t.navShort.dates, icon: CalendarDays },
            { id: 'add' as NavSection, label: t.navShort.add, icon: PlusCircle },
            { id: 'reports' as NavSection, label: t.navShort.reports, icon: BarChart3 },
          ].map((item) => {
            const Icon = item.icon;
            const active = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`flex flex-col items-center justify-center min-h-[44px] gap-0.5 text-[10px] font-medium transition-colors cursor-pointer ${
                  active
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5" strokeWidth={active ? 2.2 : 1.75} />
                <span>{item.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileMoreOpen(true)}
            className={`flex flex-col items-center justify-center min-h-[44px] gap-0.5 text-[10px] font-medium transition-colors cursor-pointer ${
              activeNav === 'transactions' ||
              activeNav === 'categories' ||
              activeNav === 'income' ||
              activeNav === 'recurring' ||
              activeNav === 'install' ||
              activeNav === 'settings'
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Menu className="w-5 h-5" strokeWidth={1.85} />
            <span>{t.navShort.more}</span>
          </button>
        </div>
      </nav>

      {/* Mobile More Navigation Sheet */}
      {mobileMoreOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex items-end bg-slate-950/50 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={() => setMobileMoreOpen(false)}
        >
          <div
            className="w-full rounded-t-3xl bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 p-5 pb-8 space-y-2 animate-view-enter"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-3 min-w-0">
                <BrandLogoMark size={38} />
                <div className="min-w-0">
                  <BrandWordmark name={settings.appName || 'RupeeTrack'} size="md" className="block truncate" />
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{t.tagline}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMoreOpen(false)}
                aria-label="Close menu"
                className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                setMobileMoreOpen(false);
                setDownloadModalOpen(true);
              }}
              className="w-full flex items-center gap-3 px-4 py-3 min-h-[48px] rounded-xl text-sm font-medium text-emerald-800 dark:text-emerald-300 bg-emerald-50/80 dark:bg-emerald-950/50 cursor-pointer"
            >
              <Download className="w-5 h-5" />
              <span>{t.downloadExport}</span>
            </button>
            {NAV_ITEMS.filter((n) =>
              ['transactions', 'categories', 'income', 'recurring', 'install', 'settings'].includes(n.id),
            ).map((item) => {
              const Icon = item.icon;
              const active = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.id)}
                  className={`w-full flex items-center gap-3 px-4 py-3 min-h-[48px] rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span className="flex-1 text-left">{t.nav[item.id]}</span>
                  {item.id === 'recurring' && dueRecurringCount > 0 && (
                    <span className="px-2 py-0.5 rounded-md bg-amber-500 text-white text-xs font-bold font-mono tabular-nums">
                      {dueRecurringCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Download / Export Reports Center */}
      <DownloadExportModal
        open={downloadModalOpen}
        onClose={() => setDownloadModalOpen(false)}
        expenses={expenses}
        categories={categories}
        settings={settings}
        onExported={(title, desc) => pushToast(title, desc, 'success')}
      />

      {/* Confirm Delete Expense Modal */}
      <ConfirmModal
        open={Boolean(deletingExpense)}
        title="Delete this expense?"
        message={
          deletingExpense
            ? `Are you sure you want to delete "${deletingExpense.title}" (${formatINR(deletingExpense.amount, settings.showDecimals, settings.currency)})? All totals and reports will update immediately.`
            : ''
        }
        confirmLabel={t.common.delete}
        cancelLabel={t.common.cancel}
        danger
        onConfirm={handleConfirmDeleteExpense}
        onCancel={() => setDeletingExpense(null)}
      />

      {/* Receipt Image Preview Lightbox */}
      <ReceiptLightbox
        src={receiptViewer?.src || null}
        title={receiptViewer?.title}
        onClose={() => setReceiptViewer(null)}
      />

      {/* Offline Connectivity Indicator */}
      <OfflineIndicator />

      {/* Toast Notifications */}
      <ToastStack
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}

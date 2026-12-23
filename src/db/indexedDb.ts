import { DEFAULT_CATEGORIES } from '../data/defaultCategories';
import { AppSettings, Category, Expense, Income, RecurringExpense } from '../types/expense';
import { getDefaultReleaseSettings } from '../utils/releaseInfo';

const DB_NAME = 'PersonalExpenseManagerDB';
const DB_VERSION = 2;

const STORE_EXPENSES = 'expenses';
const STORE_CATEGORIES = 'categories';
const STORE_SETTINGS = 'settings';
const STORE_INCOMES = 'incomes';
const STORE_RECURRING = 'recurring';

let dbPromise: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not supported in this browser environment.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains(STORE_EXPENSES)) {
        const expStore = db.createObjectStore(STORE_EXPENSES, { keyPath: 'id' });
        expStore.createIndex('by_date', 'date', { unique: false });
        expStore.createIndex('by_category', 'categoryId', { unique: false });
        expStore.createIndex('by_payment', 'paymentMethod', { unique: false });
      }

      if (!db.objectStoreNames.contains(STORE_CATEGORIES)) {
        const catStore = db.createObjectStore(STORE_CATEGORIES, { keyPath: 'id' });
        for (const cat of DEFAULT_CATEGORIES) {
          catStore.put(cat);
        }
      }

      if (!db.objectStoreNames.contains(STORE_SETTINGS)) {
        db.createObjectStore(STORE_SETTINGS, { keyPath: 'id' });
      }

      if (!db.objectStoreNames.contains(STORE_INCOMES)) {
        const incStore = db.createObjectStore(STORE_INCOMES, { keyPath: 'id' });
        incStore.createIndex('by_date', 'date', { unique: false });
      }

      if (!db.objectStoreNames.contains(STORE_RECURRING)) {
        const recStore = db.createObjectStore(STORE_RECURRING, { keyPath: 'id' });
        recStore.createIndex('by_nextDue', 'nextDueDate', { unique: false });
      }
    };

    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };

    request.onerror = () => {
      dbPromise = null;
      reject(request.error || new Error('Failed to open local expense database.'));
    };
  });

  return dbPromise;
}

function requestToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function waitForTransaction(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Database transaction failed.'));
    tx.onabort = () => reject(tx.error || new Error('Database transaction was aborted.'));
  });
}

export const DEFAULT_SETTINGS: AppSettings = {
  id: 'app-settings',
  appName: 'RupeeTrack',
  theme: 'light',
  currency: 'INR',
  dateFormat: 'DD/MM/YYYY',
  language: 'en',
  showDecimals: false,
  monthlyBudget: 0,
  categoryBudgets: {},
  remindersEnabled: true,
  dailyReminderTime: '20:00',
  defaultPaymentMethod: 'UPI',
  exportPrefs: {
    defaultFormat: 'pdf',
    includeNotes: true,
    includeCategorySummary: true,
    includeReceiptFlag: true,
    filePrefix: 'rupeetrack',
  },
  updatedAt: new Date().toISOString(),
};

export async function loadInitialData(): Promise<{
  expenses: Expense[];
  categories: Category[];
  settings: AppSettings;
  incomes: Income[];
  recurringExpenses: RecurringExpense[];
}> {
  const db = await openDatabase();
  const tx = db.transaction(
    [STORE_EXPENSES, STORE_CATEGORIES, STORE_SETTINGS, STORE_INCOMES, STORE_RECURRING],
    'readwrite',
  );

  const expStore = tx.objectStore(STORE_EXPENSES);
  const catStore = tx.objectStore(STORE_CATEGORIES);
  const setStore = tx.objectStore(STORE_SETTINGS);
  const incStore = tx.objectStore(STORE_INCOMES);
  const recStore = tx.objectStore(STORE_RECURRING);

  const [expenses, existingCategories, existingSettings, incomes, recurringExpenses] =
    await Promise.all([
      requestToPromise<Expense[]>(expStore.getAll()),
      requestToPromise<Category[]>(catStore.getAll()),
      requestToPromise<AppSettings | undefined>(setStore.get('app-settings')),
      requestToPromise<Income[]>(incStore.getAll()),
      requestToPromise<RecurringExpense[]>(recStore.getAll()),
    ]);

  let categories = existingCategories;
  if (!categories || categories.length === 0) {
    categories = [...DEFAULT_CATEGORIES];
    for (const cat of DEFAULT_CATEGORIES) {
      catStore.put(cat);
    }
  }

  const envReleaseDefaults = getDefaultReleaseSettings();
  let settings: AppSettings;
  if (existingSettings) {
    const isLegacyName =
      !existingSettings.appName || existingSettings.appName.trim() === 'Personal Expense Manager';
    const isLegacyPrefix =
      !existingSettings.exportPrefs?.filePrefix ||
      existingSettings.exportPrefs.filePrefix === 'personal_expenses';
    const shouldApplyEnvRelease = !existingSettings.githubRepo && Boolean(envReleaseDefaults.githubRepo);

    settings = {
      ...DEFAULT_SETTINGS,
      ...existingSettings,
      appName: isLegacyName ? 'RupeeTrack' : existingSettings.appName,
      categoryBudgets: existingSettings.categoryBudgets || {},
      remindersEnabled: existingSettings.remindersEnabled ?? true,
      dailyReminderTime: existingSettings.dailyReminderTime || '20:00',
      githubRepo: existingSettings.githubRepo || envReleaseDefaults.githubRepo,
      apkDownloadUrl: existingSettings.apkDownloadUrl || envReleaseDefaults.apkDownloadUrl,
      customShareUrl: existingSettings.customShareUrl || envReleaseDefaults.customShareUrl,
      updateManifestUrl: existingSettings.updateManifestUrl || envReleaseDefaults.updateManifestUrl,
      exportPrefs: {
        ...DEFAULT_SETTINGS.exportPrefs,
        ...(existingSettings.exportPrefs || {}),
        filePrefix: isLegacyPrefix ? 'rupeetrack' : existingSettings.exportPrefs.filePrefix,
      },
    };
    if (isLegacyName || isLegacyPrefix || shouldApplyEnvRelease) {
      setStore.put(settings);
    }
  } else {
    const savedTheme = (() => {
      try {
        const raw = localStorage.getItem('pem_theme');
        if (raw === 'dark' || raw === 'light') return raw;
        return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
      } catch {
        return 'light';
      }
    })();
    settings = { ...DEFAULT_SETTINGS, ...envReleaseDefaults, theme: savedTheme };
    setStore.put(settings);
  }

  await waitForTransaction(tx);
  return {
    expenses: expenses || [],
    categories,
    settings,
    incomes: incomes || [],
    recurringExpenses: recurringExpenses || [],
  };
}

export async function saveExpenseRecord(expense: Expense): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_EXPENSES, 'readwrite');
  tx.objectStore(STORE_EXPENSES).put(expense);
  await waitForTransaction(tx);
}

export async function bulkSaveExpenses(expenses: Expense[]): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_EXPENSES, 'readwrite');
  const store = tx.objectStore(STORE_EXPENSES);
  for (const exp of expenses) {
    store.put(exp);
  }
  await waitForTransaction(tx);
}

export async function deleteExpenseRecord(id: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_EXPENSES, 'readwrite');
  tx.objectStore(STORE_EXPENSES).delete(id);
  await waitForTransaction(tx);
}

export async function saveCategoryRecord(category: Category): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_CATEGORIES, 'readwrite');
  tx.objectStore(STORE_CATEGORIES).put(category);
  await waitForTransaction(tx);
}

export async function deleteCategoryAndReassign(
  categoryId: string,
  reassignToId: string,
): Promise<Expense[]> {
  const db = await openDatabase();
  const tx = db.transaction([STORE_CATEGORIES, STORE_EXPENSES], 'readwrite');
  const expStore = tx.objectStore(STORE_EXPENSES);
  const catStore = tx.objectStore(STORE_CATEGORIES);

  const allExpenses = await requestToPromise<Expense[]>(expStore.getAll());
  const now = new Date().toISOString();
  const updated: Expense[] = allExpenses.map((exp) => {
    if (exp.categoryId === categoryId) {
      const next = { ...exp, categoryId: reassignToId, updatedAt: now };
      expStore.put(next);
      return next;
    }
    return exp;
  });

  catStore.delete(categoryId);
  await waitForTransaction(tx);
  return updated;
}

export async function saveSettingsRecord(settings: AppSettings): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_SETTINGS, 'readwrite');
  tx.objectStore(STORE_SETTINGS).put(settings);
  await waitForTransaction(tx);
  try {
    localStorage.setItem('pem_theme', settings.theme);
  } catch {
    // ignore storage errors
  }
}

export async function replaceAllData(
  expenses: Expense[],
  categories: Category[],
  settings?: AppSettings,
  incomes?: Income[],
  recurringExpenses?: RecurringExpense[],
): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(
    [STORE_EXPENSES, STORE_CATEGORIES, STORE_SETTINGS, STORE_INCOMES, STORE_RECURRING],
    'readwrite',
  );

  const expStore = tx.objectStore(STORE_EXPENSES);
  const catStore = tx.objectStore(STORE_CATEGORIES);
  const setStore = tx.objectStore(STORE_SETTINGS);
  const incStore = tx.objectStore(STORE_INCOMES);
  const recStore = tx.objectStore(STORE_RECURRING);

  expStore.clear();
  for (const exp of expenses) {
    expStore.put(exp);
  }

  catStore.clear();
  const catsToSave = categories.length > 0 ? categories : DEFAULT_CATEGORIES;
  for (const cat of catsToSave) {
    catStore.put(cat);
  }

  if (incomes !== undefined) {
    incStore.clear();
    for (const inc of incomes) {
      incStore.put(inc);
    }
  }

  if (recurringExpenses !== undefined) {
    recStore.clear();
    for (const rec of recurringExpenses) {
      recStore.put(rec);
    }
  }

  if (settings) {
    setStore.put(settings);
  }

  await waitForTransaction(tx);
}

export async function clearAllExpenses(): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_EXPENSES, 'readwrite');
  tx.objectStore(STORE_EXPENSES).clear();
  await waitForTransaction(tx);
}

export async function saveIncomeRecord(income: Income): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_INCOMES, 'readwrite');
  tx.objectStore(STORE_INCOMES).put(income);
  await waitForTransaction(tx);
}

export async function bulkSaveIncomes(incomes: Income[]): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_INCOMES, 'readwrite');
  const store = tx.objectStore(STORE_INCOMES);
  for (const inc of incomes) {
    store.put(inc);
  }
  await waitForTransaction(tx);
}

export async function deleteIncomeRecord(id: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_INCOMES, 'readwrite');
  tx.objectStore(STORE_INCOMES).delete(id);
  await waitForTransaction(tx);
}

export async function saveRecurringRecord(recurring: RecurringExpense): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_RECURRING, 'readwrite');
  tx.objectStore(STORE_RECURRING).put(recurring);
  await waitForTransaction(tx);
}

export async function bulkSaveRecurring(items: RecurringExpense[]): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_RECURRING, 'readwrite');
  const store = tx.objectStore(STORE_RECURRING);
  for (const rec of items) {
    store.put(rec);
  }
  await waitForTransaction(tx);
}

export async function deleteRecurringRecord(id: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_RECURRING, 'readwrite');
  tx.objectStore(STORE_RECURRING).delete(id);
  await waitForTransaction(tx);
}

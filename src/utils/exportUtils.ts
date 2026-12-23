import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  AppSettings,
  BackupPayload,
  Category,
  CurrencyCode,
  DateFormatOption,
  Expense,
  INCOME_SOURCES,
  Income,
  IncomeSource,
  PAYMENT_METHODS,
  PaymentMethod,
  RecurringExpense,
  RecurringFrequency,
} from '../types/expense';
import {
  compareExpensesDesc,
  formatDateByPreference,
  formatPdfCurrency,
  getCurrencyConfig,
  getTodayStr,
  isValidDateStr,
  roundCurrency,
  sumAmounts,
} from './currency';

function escapeCsvCell(value: string | number | undefined): string {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export interface CsvExportOptions {
  expenses: Expense[];
  categories: Category[];
  filenamePrefix?: string;
  currency?: CurrencyCode;
  dateFormat?: DateFormatOption;
  includeNotes?: boolean;
  includeReceiptFlag?: boolean;
  reportTitle?: string;
}

export function exportExpensesToCsv(
  expensesOrOptions: Expense[] | CsvExportOptions,
  categoriesArg?: Category[],
  filenamePrefixArg = 'expenses',
): void {
  const opts: CsvExportOptions = Array.isArray(expensesOrOptions)
    ? {
        expenses: expensesOrOptions,
        categories: categoriesArg || [],
        filenamePrefix: filenamePrefixArg,
      }
    : expensesOrOptions;

  const {
    expenses,
    categories,
    filenamePrefix = 'expenses',
    currency = 'INR',
    dateFormat = 'DD/MM/YYYY',
    includeNotes = true,
    includeReceiptFlag = true,
    reportTitle,
  } = opts;

  const cfg = getCurrencyConfig(currency);
  const catMap = new Map(categories.map((c) => [c.id, c.name]));
  const sorted = [...expenses].sort(compareExpensesDesc);

  const headers = [
    'Date',
    'Time',
    'Category',
    'Item Name / Title',
    `Amount (${cfg.code} ${cfg.symbol})`,
    'Payment Method',
  ];
  if (includeNotes) headers.push('Notes');
  if (includeReceiptFlag) headers.push('Has Receipt');

  const rows: Array<Array<string | number>> = sorted.map((e) => {
    const row: Array<string | number> = [
      formatDateByPreference(e.date, dateFormat),
      e.time || '',
      catMap.get(e.categoryId) || 'Other Expenses',
      e.title,
      roundCurrency(e.amount).toFixed(2),
      e.paymentMethod,
    ];
    if (includeNotes) row.push(e.notes || '');
    if (includeReceiptFlag) row.push(e.receiptImage ? 'Yes' : 'No');
    return row;
  });

  const total = sumAmounts(sorted);
  const totalRow: Array<string | number> = [
    '',
    '',
    'TOTAL EXPENDITURE',
    `${sorted.length} ${sorted.length === 1 ? 'transaction' : 'transactions'}`,
    total.toFixed(2),
    cfg.code,
  ];
  if (includeNotes) totalRow.push('');
  if (includeReceiptFlag) totalRow.push('');
  rows.push(totalRow);

  const csvLines: string[] = [];
  if (reportTitle) {
    csvLines.push(escapeCsvCell(`${reportTitle} — Generated ${formatDateByPreference(getTodayStr(), dateFormat)}`));
  }
  csvLines.push(headers.map(escapeCsvCell).join(','));
  for (const row of rows) {
    csvLines.push(row.map(escapeCsvCell).join(','));
  }

  // Prepend UTF-8 BOM so Microsoft Excel renders Indian Rupee (₹) and Devanagari cleanly
  const blob = new Blob(['\uFEFF' + csvLines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, `${sanitizeFilename(filenamePrefix)}_${getTodayStr()}.csv`);
}

export interface PdfExportOptions {
  title: string;
  subtitle: string;
  expenses: Expense[];
  categories: Category[];
  appName?: string;
  currency?: CurrencyCode;
  dateFormat?: DateFormatOption;
  showDecimals?: boolean;
  includeNotes?: boolean;
  includeCategorySummary?: boolean;
  filenamePrefix?: string;
}

export function exportReportToPdf(options: PdfExportOptions): void {
  const {
    title,
    subtitle,
    expenses,
    categories,
    appName = 'RupeeTrack',
    currency = 'INR',
    dateFormat = 'DD/MM/YYYY',
    showDecimals = false,
    includeNotes = true,
    includeCategorySummary = true,
    filenamePrefix = 'rupeetrack_report',
  } = options;

  const cfg = getCurrencyConfig(currency);
  const catMap = new Map(categories.map((c) => [c.id, c.name]));
  const sorted = [...expenses].sort(compareExpensesDesc);
  const totalAmount = sumAmounts(sorted);

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  // Branded Deep Navy header band with Emerald & Soft Gold accents
  doc.setFillColor(15, 23, 42); // Deep Navy #0F172A
  doc.rect(0, 0, pageWidth, 29, 'F');
  doc.setFillColor(16, 185, 129); // Emerald Green #10B981
  doc.rect(0, 28, pageWidth, 1.8, 'F');
  doc.setFillColor(251, 191, 36); // Soft Gold #FBBF24 accent segment
  doc.rect(14, 28, 28, 1.8, 'F');

  // Vector RupeeTrack rounded-square emblem
  doc.setFillColor(16, 185, 129); // Emerald Green
  doc.roundedRect(14, 6.5, 15, 15, 3.2, 3.2, 'F');
  // Minimal wallet glyph inside emblem
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(17.2, 10.6, 8.6, 6.8, 1.2, 1.2, 'F');
  doc.setFillColor(16, 185, 129);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.text('Rs', 21.5, 15.1, { align: 'center' });
  // Soft gold circular checkmark badge
  doc.setFillColor(251, 191, 36);
  doc.circle(26.6, 18.4, 2.5, 'F');
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.55);
  doc.line(25.6, 18.4, 26.3, 19.1);
  doc.line(26.3, 19.1, 27.6, 17.6);

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text(appName, 33, 13.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(203, 213, 225);
  doc.text('Every Rupee, Every Expense, Under Control.', 33, 19.8);

  doc.setFontSize(8.5);
  doc.setTextColor(226, 232, 240);
  doc.text(
    `Generated: ${formatDateByPreference(getTodayStr(), dateFormat)}`,
    pageWidth - 14,
    13,
    { align: 'right' },
  );
  doc.setTextColor(167, 243, 208);
  doc.text(`Currency: ${cfg.code} (${cfg.pdfLabel})`, pageWidth - 14, 19.8, { align: 'right' });

  // Report title & subtitle
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(title, 14, 39);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text(subtitle, 14, 45);

  // Summary strip
  const avgPerTx = sorted.length > 0 ? totalAmount / sorted.length : 0;
  autoTable(doc, {
    startY: 50,
    theme: 'plain',
    styles: {
      fontSize: 9.5,
      cellPadding: 4.5,
      textColor: [15, 23, 42],
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
    },
    body: [[
      {
        content: `Total Expenditure\n${formatPdfCurrency(totalAmount, showDecimals, currency)}`,
        styles: { fontStyle: 'bold', fillColor: [236, 253, 245], textColor: [5, 150, 105] },
      },
      {
        content: `Total Transactions\n${sorted.length}`,
        styles: { fontStyle: 'bold', fillColor: [248, 250, 252] },
      },
      {
        content: `Average / Entry\n${formatPdfCurrency(avgPerTx, showDecimals, currency)}`,
        styles: { fontStyle: 'bold', fillColor: [248, 250, 252] },
      },
    ]],
    columnStyles: {
      0: { cellWidth: 64 },
      1: { cellWidth: 54 },
      2: { cellWidth: 64 },
    },
    margin: { left: 14, right: 14 },
  });

  let nextY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 68) + 8;

  // Optional category breakdown summary
  if (includeCategorySummary && sorted.length > 0) {
    const byCat = new Map<string, { name: string; count: number; total: number }>();
    for (const e of sorted) {
      const name = catMap.get(e.categoryId) || 'Other Expenses';
      const existing = byCat.get(e.categoryId) || { name, count: 0, total: 0 };
      existing.count += 1;
      existing.total += Math.round(e.amount * 100);
      byCat.set(e.categoryId, existing);
    }
    const catRows = Array.from(byCat.values())
      .sort((a, b) => b.total - a.total)
      .map((c) => {
        const val = c.total / 100;
        const pct = totalAmount > 0 ? ((val / totalAmount) * 100).toFixed(1) : '0.0';
        return [c.name, String(c.count), `${pct}%`, formatPdfCurrency(val, showDecimals, currency)];
      });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text('Category-Wise Summary', 14, nextY);

    autoTable(doc, {
      startY: nextY + 3,
      head: [['Category', 'Entries', 'Share', `Amount (${cfg.code})`]],
      body: catRows,
      foot: [['Total', String(sorted.length), '100.0%', formatPdfCurrency(totalAmount, showDecimals, currency)]],
      styles: { fontSize: 8.5, cellPadding: 2.5, textColor: [30, 41, 59] },
      headStyles: { fillColor: [16, 185, 129], textColor: [255, 255, 255], fontStyle: 'bold' },
      footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold' },
      columnStyles: {
        1: { halign: 'right', cellWidth: 20 },
        2: { halign: 'right', cellWidth: 22 },
        3: { halign: 'right', cellWidth: 38 },
      },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      margin: { left: 14, right: 14 },
    });

    nextY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? nextY) + 9;
  }

  // Ensure enough room for heading
  if (nextY > pageHeight - 35) {
    doc.addPage();
    nextY = 18;
  }

  // Detailed transactions table
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('Itemized Expense Ledger', 14, nextY);

  const txHead = includeNotes
    ? [['Date', 'Category', 'Item Name', 'Method', 'Notes', `Amount (${cfg.code})`]]
    : [['Date', 'Category', 'Item Name', 'Method', `Amount (${cfg.code})`]];

  const txBody = sorted.map((e) => {
    const base = [
      formatDateByPreference(e.date, dateFormat),
      catMap.get(e.categoryId) || 'Other Expenses',
      e.title,
      e.paymentMethod,
    ];
    if (includeNotes) base.push(e.notes || '-');
    base.push(formatPdfCurrency(e.amount, showDecimals, currency));
    return base;
  });

  if (txBody.length === 0) {
    const emptyRow = includeNotes
      ? ['-', '-', 'No expenses found for the selected period', '-', '-', formatPdfCurrency(0, showDecimals, currency)]
      : ['-', '-', 'No expenses found for the selected period', '-', formatPdfCurrency(0, showDecimals, currency)];
    txBody.push(emptyRow);
  }

  const txFoot = includeNotes
    ? [['', '', 'TOTAL EXPENDITURE', `${sorted.length} items`, '', formatPdfCurrency(totalAmount, showDecimals, currency)]]
    : [['', '', 'TOTAL EXPENDITURE', `${sorted.length} items`, formatPdfCurrency(totalAmount, showDecimals, currency)]];

  autoTable(doc, {
    startY: nextY + 3,
    head: txHead,
    body: txBody,
    foot: txFoot,
    styles: { fontSize: includeNotes ? 7.5 : 8.2, cellPadding: 2.3, textColor: [30, 41, 59], overflow: 'linebreak' },
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontStyle: 'bold' },
    footStyles: { fillColor: [236, 253, 245], textColor: [5, 150, 105], fontStyle: 'bold' },
    columnStyles: includeNotes
      ? {
          0: { cellWidth: 21 },
          1: { cellWidth: 32 },
          3: { cellWidth: 22 },
          4: { cellWidth: 36 },
          5: { halign: 'right', cellWidth: 28 },
        }
      : {
          0: { cellWidth: 24 },
          1: { cellWidth: 42 },
          3: { cellWidth: 26 },
          4: { halign: 'right', cellWidth: 32 },
        },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    margin: { left: 14, right: 14 },
  });

  // Page numbering footer
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i += 1) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `${appName}  |  Total: ${formatPdfCurrency(totalAmount, showDecimals, currency)}  |  Page ${i} of ${pageCount}`,
      pageWidth / 2,
      pageHeight - 8,
      { align: 'center' },
    );
  }

  doc.save(`${sanitizeFilename(filenamePrefix)}_${getTodayStr()}.pdf`);
}

export function exportBackupJson(
  expenses: Expense[],
  categories: Category[],
  settings: AppSettings,
  incomes: Income[] = [],
  recurringExpenses: RecurringExpense[] = [],
): string {
  const exportedAt = new Date().toISOString();
  const payload: BackupPayload = {
    appName: settings.appName || 'RupeeTrack',
    version: 2,
    exportedAt,
    expenses,
    categories,
    incomes,
    recurringExpenses,
    settings: { ...settings, lastBackupAt: exportedAt },
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const prefix = sanitizeFilename(settings.exportPrefs?.filePrefix || 'rupeetrack');
  triggerDownload(blob, `${prefix}_backup_${getTodayStr()}.json`);
  return exportedAt;
}

export function parseAndValidateBackup(rawText: string): BackupPayload {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('The selected file is not valid JSON.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid backup structure.');
  }

  const obj = parsed as Record<string, unknown>;
  if (!Array.isArray(obj.expenses)) {
    throw new Error('Backup file is missing the expenses list.');
  }

  const validMethods = new Set<string>(PAYMENT_METHODS);

  const expenses: Expense[] = obj.expenses.map((raw, idx) => {
    if (!raw || typeof raw !== 'object') {
      throw new Error(`Invalid expense record at index ${idx}.`);
    }
    const r = raw as Record<string, unknown>;
    const amount = Number(r.amount);
    if (!Number.isFinite(amount) || amount <= 0 || amount > 1000000000) {
      throw new Error(`Invalid amount in expense #${idx + 1}.`);
    }
    const date = typeof r.date === 'string' && isValidDateStr(r.date) ? r.date : '';
    if (!date) {
      throw new Error(`Invalid date in expense #${idx + 1}.`);
    }
    const title = typeof r.title === 'string' ? r.title.trim().slice(0, 120) : '';
    if (!title) {
      throw new Error(`Missing title in expense #${idx + 1}.`);
    }
    const methodRaw = typeof r.paymentMethod === 'string' ? r.paymentMethod : 'Other';
    const paymentMethod: PaymentMethod = validMethods.has(methodRaw)
      ? (methodRaw as PaymentMethod)
      : 'Other';
    const now = new Date().toISOString();

    return {
      id: typeof r.id === 'string' && r.id.trim() ? r.id.trim() : `restored_${Date.now()}_${idx}`,
      amount: roundCurrency(amount),
      categoryId: typeof r.categoryId === 'string' && r.categoryId.trim() ? r.categoryId.trim() : 'other-expenses',
      title,
      date,
      time: typeof r.time === 'string' ? r.time.slice(0, 5) : undefined,
      paymentMethod,
      notes: typeof r.notes === 'string' ? r.notes.slice(0, 500) : undefined,
      receiptImage: typeof r.receiptImage === 'string' && r.receiptImage.startsWith('data:image/')
        ? r.receiptImage
        : undefined,
      receiptName: typeof r.receiptName === 'string' ? r.receiptName.slice(0, 120) : undefined,
      createdAt: typeof r.createdAt === 'string' ? r.createdAt : now,
      updatedAt: typeof r.updatedAt === 'string' ? r.updatedAt : now,
    };
  });

  const categories: Category[] = Array.isArray(obj.categories)
    ? obj.categories
        .filter((c): c is Record<string, unknown> => Boolean(c && typeof c === 'object'))
        .map((c, idx) => ({
          id: typeof c.id === 'string' && c.id.trim() ? c.id.trim() : `cat_restored_${idx}`,
          name: typeof c.name === 'string' && c.name.trim() ? c.name.trim().slice(0, 60) : `Category ${idx + 1}`,
          icon: typeof c.icon === 'string' && c.icon.trim() ? c.icon.trim() : 'Tag',
          color: typeof c.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(c.color) ? c.color : '#10B981',
          isDefault: Boolean(c.isDefault),
          createdAt: typeof c.createdAt === 'string' ? c.createdAt : new Date().toISOString(),
        }))
    : [];

  const validSources = new Set<string>(INCOME_SOURCES);
  const incomes: Income[] = Array.isArray(obj.incomes)
    ? obj.incomes
        .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
        .map((r, idx) => {
          const amount = Number(r.amount);
          const date = typeof r.date === 'string' && isValidDateStr(r.date) ? r.date : '';
          const title = typeof r.title === 'string' ? r.title.trim().slice(0, 120) : '';
          if (!Number.isFinite(amount) || amount <= 0 || amount > 1000000000 || !date || !title) {
            return null;
          }
          const srcRaw = typeof r.source === 'string' ? r.source : 'Other';
          const source: IncomeSource = validSources.has(srcRaw) ? (srcRaw as IncomeSource) : 'Other';
          const now = new Date().toISOString();
          return {
            id: typeof r.id === 'string' && r.id.trim() ? r.id.trim() : `inc_restored_${Date.now()}_${idx}`,
            amount: roundCurrency(amount),
            source,
            title,
            date,
            notes: typeof r.notes === 'string' ? r.notes.slice(0, 500) : undefined,
            createdAt: typeof r.createdAt === 'string' ? r.createdAt : now,
            updatedAt: typeof r.updatedAt === 'string' ? r.updatedAt : now,
          } as Income;
        })
        .filter((x): x is Income => x !== null)
    : [];

  const validFreqs = new Set<string>(['daily', 'weekly', 'monthly', 'yearly']);
  const recurringExpenses: RecurringExpense[] = Array.isArray(obj.recurringExpenses)
    ? obj.recurringExpenses
        .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
        .map((r, idx) => {
          const amount = Number(r.amount);
          const nextDueDate =
            typeof r.nextDueDate === 'string' && isValidDateStr(r.nextDueDate) ? r.nextDueDate : '';
          const title = typeof r.title === 'string' ? r.title.trim().slice(0, 120) : '';
          if (!Number.isFinite(amount) || amount <= 0 || amount > 1000000000 || !nextDueDate || !title) {
            return null;
          }
          const freqRaw = typeof r.frequency === 'string' ? r.frequency : 'monthly';
          const frequency: RecurringFrequency = validFreqs.has(freqRaw)
            ? (freqRaw as RecurringFrequency)
            : 'monthly';
          const methodRaw = typeof r.paymentMethod === 'string' ? r.paymentMethod : 'UPI';
          const paymentMethod: PaymentMethod = validMethods.has(methodRaw)
            ? (methodRaw as PaymentMethod)
            : 'UPI';
          const now = new Date().toISOString();
          return {
            id: typeof r.id === 'string' && r.id.trim() ? r.id.trim() : `rec_restored_${Date.now()}_${idx}`,
            title,
            amount: roundCurrency(amount),
            categoryId:
              typeof r.categoryId === 'string' && r.categoryId.trim() ? r.categoryId.trim() : 'other-expenses',
            paymentMethod,
            frequency,
            nextDueDate,
            notes: typeof r.notes === 'string' ? r.notes.slice(0, 500) : undefined,
            active: r.active !== false,
            lastLoggedAt: typeof r.lastLoggedAt === 'string' ? r.lastLoggedAt : undefined,
            createdAt: typeof r.createdAt === 'string' ? r.createdAt : now,
            updatedAt: typeof r.updatedAt === 'string' ? r.updatedAt : now,
          } as RecurringExpense;
        })
        .filter((x): x is RecurringExpense => x !== null)
    : [];

  return {
    appName: typeof obj.appName === 'string' ? obj.appName : 'RupeeTrack',
    version: obj.version === 2 ? 2 : 1,
    exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
    expenses,
    categories,
    incomes: Array.isArray(obj.incomes) ? incomes : undefined,
    recurringExpenses: Array.isArray(obj.recurringExpenses) ? recurringExpenses : undefined,
    settings: obj.settings && typeof obj.settings === 'object' ? (obj.settings as AppSettings) : undefined,
  };
}

function sanitizeFilename(input: string): string {
  const clean = input.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '_').replace(/^_+|_+$/g, '');
  return clean || 'rupeetrack_expenses';
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/** Compress receipt photos client-side before storing inside IndexedDB. */
export function compressReceiptImage(file: File): Promise<{ dataUrl: string; name: string }> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Please select an image file (JPG, PNG, or WebP).'));
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      reject(new Error('Image is too large. Please pick a file under 12 MB.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Could not decode the selected image.'));
      img.onload = () => {
        const maxDim = 1200;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({ dataUrl: String(reader.result), name: file.name });
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
        resolve({ dataUrl, name: file.name });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

import { AppLanguage, NavSection } from '../types/expense';

export interface TranslationStrings {
  tagline: string;
  addExpense: string;
  add: string;
  editExpense: string;
  downloadExport: string;
  lightMode: string;
  darkMode: string;
  more: string;
  nav: Record<NavSection, string>;
  navShort: Record<'home' | 'dates' | 'add' | 'reports' | 'more', string>;
  dashboard: {
    todaysExpenses: string;
    thisWeek: string;
    thisMonth: string;
    thisYear: string;
    allTimeTotal: string;
    transactions: string;
    netSavings: string;
    dailyTrend: string;
    monthlyChart: string;
    topCategories: string;
    recentTransactions: string;
    viewAll: string;
    fullReports: string;
    allTransactions: string;
    emptyTitle: string;
    emptySubtitle: string;
    addFirstExpense: string;
    loadSample: string;
    entries: string;
    entry: string;
  };
  exportModal: {
    title: string;
    subtitle: string;
    reportType: string;
    format: string;
    allExpenses: string;
    dailyReport: string;
    monthlyReport: string;
    yearlyReport: string;
    categoryReport: string;
    customRange: string;
    selectDate: string;
    selectMonth: string;
    selectYear: string;
    selectCategory: string;
    allCategories: string;
    fromDate: string;
    toDate: string;
    matchingEntries: string;
    totalExpenditure: string;
    downloadPdf: string;
    downloadCsv: string;
    cancel: string;
    includeNotes: string;
    includeCategorySummary: string;
    noDataWarning: string;
    columnsIncluded: string;
  };
  settings: {
    appIdentity: string;
    appIdentityDesc: string;
    appNameLabel: string;
    appearanceFormat: string;
    appearanceFormatDesc: string;
    themeMode: string;
    themeModeDesc: string;
    light: string;
    dark: string;
    currency: string;
    currencyDesc: string;
    dateFormat: string;
    dateFormatDesc: string;
    language: string;
    languageDesc: string;
    showDecimals: string;
    showDecimalsDesc: string;
    defaultPayment: string;
    defaultPaymentDesc: string;
    monthlyBudget: string;
    monthlyBudgetDesc: string;
    save: string;
    categoriesMgmt: string;
    categoriesMgmtDesc: string;
    manageCategories: string;
    exportSettings: string;
    exportSettingsDesc: string;
    defaultExportFormat: string;
    includeNotesExport: string;
    includeSummaryPdf: string;
    includeReceiptCsv: string;
    filePrefix: string;
    openDownloadCenter: string;
    quickCsv: string;
    quickPdf: string;
    backupRestore: string;
    backupRestoreDesc: string;
    downloadBackup: string;
    downloadBackupDesc: string;
    restoreBackup: string;
    restoreBackupDesc: string;
    lastBackup: string;
    noBackupYet: string;
    dangerZone: string;
    loadSampleBtn: string;
    clearAllBtn: string;
    appInfoTitle: string;
    privacyTitle: string;
    privacyBody: string;
  };
  common: {
    cancel: string;
    confirm: string;
    delete: string;
    edit: string;
    close: string;
    saveChanges: string;
  };
}

const EN: TranslationStrings = {
  tagline: 'Every Rupee, Every Expense, Under Control.',
  addExpense: 'Add Expense',
  add: 'Add',
  editExpense: 'Edit Expense',
  downloadExport: 'Download / Export',
  lightMode: 'Light Mode',
  darkMode: 'Dark Mode',
  more: 'More',
  nav: {
    dashboard: 'Home Dashboard',
    add: 'Add Expense',
    transactions: 'All Transactions',
    'date-wise': 'Date-Wise Expenses',
    categories: 'Category-Wise Expenses',
    income: 'Income & Budgets',
    recurring: 'Recurring & Reminders',
    reports: 'Reports & Analytics',
    install: 'Install & Share App',
    settings: 'Settings & Backup',
  },
  navShort: {
    home: 'Home',
    dates: 'Dates',
    add: 'Add',
    reports: 'Reports',
    more: 'More',
  },
  dashboard: {
    todaysExpenses: "Today's Expenses",
    thisWeek: 'This Week',
    thisMonth: 'This Month',
    thisYear: 'This Year',
    allTimeTotal: 'All-Time Total',
    transactions: 'Transactions',
    netSavings: 'Net Savings (Month)',
    dailyTrend: 'Daily Expense Trend',
    monthlyChart: 'Monthly Expense Chart',
    topCategories: 'Top Categories',
    recentTransactions: 'Recent Transactions',
    viewAll: 'View All',
    fullReports: 'Full Reports',
    allTransactions: 'All Transactions',
    emptyTitle: 'Start tracking your daily expenses',
    emptySubtitle:
      "Every expense you add is saved directly to your device's persistent local database. Totals, daily calendars, category pages, and charts update automatically.",
    addFirstExpense: 'Add Your First Expense',
    loadSample: 'Load Sample Entries',
    entries: 'entries',
    entry: 'entry',
  },
  exportModal: {
    title: 'Download & Export Reports',
    subtitle: 'Generate real Excel-compatible CSV spreadsheets or clean printable PDF reports.',
    reportType: 'Select Report Type',
    format: 'Download Format',
    allExpenses: 'All Expenses',
    dailyReport: 'Daily Report',
    monthlyReport: 'Monthly Report',
    yearlyReport: 'Yearly Report',
    categoryReport: 'Category-Wise',
    customRange: 'Custom Range',
    selectDate: 'Select Date',
    selectMonth: 'Select Month',
    selectYear: 'Select Year',
    selectCategory: 'Select Category',
    allCategories: 'All Categories (Combined)',
    fromDate: 'From Date',
    toDate: 'To Date',
    matchingEntries: 'Matching Entries',
    totalExpenditure: 'Total Expenditure',
    downloadPdf: 'Download PDF Report',
    downloadCsv: 'Download Excel CSV',
    cancel: 'Close',
    includeNotes: 'Include notes & descriptions',
    includeCategorySummary: 'Include category summary table (PDF)',
    noDataWarning: 'No expenses match this selection. Choose another period or add expenses first.',
    columnsIncluded: 'Includes: Date · Category · Item Name · Amount · Payment Method · Notes · Total',
  },
  settings: {
    appIdentity: 'App Name & Brand',
    appIdentityDesc: 'Customize your personal ledger title displayed in the sidebar and exported PDF reports.',
    appNameLabel: 'Application Name',
    appearanceFormat: 'Appearance, Currency & Language',
    appearanceFormatDesc: 'Personalize theme, currency, date format, and display language across the app.',
    themeMode: 'Theme Mode',
    themeModeDesc: 'Switch between clean Light Mode and comfortable Dark Mode',
    light: 'Light',
    dark: 'Dark',
    currency: 'Currency',
    currencyDesc: 'Default currency used for totals, charts, and exported reports',
    dateFormat: 'Date Format',
    dateFormatDesc: 'Choose how dates appear across tables, calendars, and exported files',
    language: 'Language',
    languageDesc: 'Switch interface language between English and Hindi',
    showDecimals: 'Show Decimal Places',
    showDecimalsDesc: 'Always display two decimals (e.g., ₹2,049.00 instead of ₹2,049)',
    defaultPayment: 'Default Payment Method',
    defaultPaymentDesc: 'Pre-selected when adding a new expense',
    monthlyBudget: 'Monthly Budget Target',
    monthlyBudgetDesc: 'Optional spending target shown as a progress bar on your dashboard',
    save: 'Save',
    categoriesMgmt: 'Expense Categories Management',
    categoriesMgmtDesc: 'Add custom categories, change icons or colors, or organize your default categories.',
    manageCategories: 'Manage Categories',
    exportSettings: 'Export & Download Settings',
    exportSettingsDesc: 'Configure defaults for PDF and Excel-compatible CSV exports.',
    defaultExportFormat: 'Default Export Format',
    includeNotesExport: 'Include Notes in Exports',
    includeSummaryPdf: 'Include Category Summary in PDF',
    includeReceiptCsv: 'Include Receipt Column in CSV',
    filePrefix: 'Download Filename Prefix',
    openDownloadCenter: 'Open Download / Export Center',
    quickCsv: 'Download All CSV',
    quickPdf: 'Download All PDF',
    backupRestore: 'Data Backup & Restore',
    backupRestoreDesc: 'Save a full JSON backup (including receipt images and custom categories) or restore safely.',
    downloadBackup: 'Download JSON Backup',
    downloadBackupDesc: 'Saves all expenses, categories, receipts & preferences',
    restoreBackup: 'Restore from Backup',
    restoreBackupDesc: 'Import a previously saved JSON backup file',
    lastBackup: 'Last backup downloaded',
    noBackupYet: 'No backup downloaded yet — we recommend saving one periodically.',
    dangerZone: 'Data Management',
    loadSampleBtn: 'Load Sample Expenses',
    clearAllBtn: 'Clear All Data',
    appInfoTitle: 'App Information & Version',
    privacyTitle: 'Privacy & Data Security',
    privacyBody:
      'All your financial records, notes, and receipt attachments remain stored exclusively on your own device in browser IndexedDB storage. Nothing is uploaded to external servers or shared with third parties. Download encrypted/safe local JSON backups periodically so you never lose data when clearing browser cache or switching devices.',
  },
  common: {
    cancel: 'Cancel',
    confirm: 'Confirm',
    delete: 'Delete',
    edit: 'Edit',
    close: 'Close',
    saveChanges: 'Save Changes',
  },
};

const HI: TranslationStrings = {
  tagline: 'हर रुपये का हिसाब, हर खर्च पर नियंत्रण।',
  addExpense: 'खर्च जोड़ें',
  add: 'जोड़ें',
  editExpense: 'खर्च संपादित करें',
  downloadExport: 'डाउनलोड / निर्यात',
  lightMode: 'लाइट मोड',
  darkMode: 'डार्क मोड',
  more: 'और',
  nav: {
    dashboard: 'होम डैशबोर्ड',
    add: 'खर्च जोड़ें',
    transactions: 'सभी लेन-देन',
    'date-wise': 'तारीख अनुसार खर्च',
    categories: 'श्रेणी अनुसार खर्च',
    income: 'आय और बजट',
    recurring: 'नियमित खर्च और रिमाइंडर',
    reports: 'रिपोर्ट और विश्लेषण',
    install: 'ऐप इंस्टॉल और शेयर',
    settings: 'सेटिंग्स और बैकअप',
  },
  navShort: {
    home: 'होम',
    dates: 'तारीख',
    add: 'जोड़ें',
    reports: 'रिपोर्ट',
    more: 'और',
  },
  dashboard: {
    todaysExpenses: 'आज का खर्च',
    thisWeek: 'इस सप्ताह',
    thisMonth: 'इस महीने',
    thisYear: 'इस वर्ष',
    allTimeTotal: 'कुल खर्च (सभी)',
    transactions: 'लेन-देन',
    netSavings: 'मासिक बचत',
    dailyTrend: 'दैनिक खर्च ट्रेंड',
    monthlyChart: 'मासिक खर्च चार्ट',
    topCategories: 'प्रमुख श्रेणियाँ',
    recentTransactions: 'हाल के लेन-देन',
    viewAll: 'सभी देखें',
    fullReports: 'पूरी रिपोर्ट',
    allTransactions: 'सभी लेन-देन',
    emptyTitle: 'अपने दैनिक खर्च ट्रैक करना शुरू करें',
    emptySubtitle:
      'आपका हर खर्च आपके डिवाइस के सुरक्षित लोकल डेटाबेस में सेव होता है। कुल खर्च, कैलेंडर, श्रेणी और चार्ट अपने आप अपडेट होते हैं।',
    addFirstExpense: 'पहला खर्च जोड़ें',
    loadSample: 'सैंपल डेटा लोड करें',
    entries: 'प्रविष्टियाँ',
    entry: 'प्रविष्टि',
  },
  exportModal: {
    title: 'रिपोर्ट डाउनलोड और निर्यात',
    subtitle: 'एक्सेल CSV स्प्रेडशीट या साफ प्रिंटेबल PDF रिपोर्ट तुरंत डाउनलोड करें।',
    reportType: 'रिपोर्ट का प्रकार चुनें',
    format: 'फ़ाइल फ़ॉर्मेट',
    allExpenses: 'सभी खर्च',
    dailyReport: 'दैनिक रिपोर्ट',
    monthlyReport: 'मासिक रिपोर्ट',
    yearlyReport: 'वार्षिक रिपोर्ट',
    categoryReport: 'श्रेणी अनुसार',
    customRange: 'कस्टम तारीख',
    selectDate: 'तारीख चुनें',
    selectMonth: 'महीना चुनें',
    selectYear: 'वर्ष चुनें',
    selectCategory: 'श्रेणी चुनें',
    allCategories: 'सभी श्रेणियाँ (संयुक्त)',
    fromDate: 'शुरू की तारीख',
    toDate: 'अंतिम तारीख',
    matchingEntries: 'मिलान वाले लेन-देन',
    totalExpenditure: 'कुल खर्च',
    downloadPdf: 'PDF रिपोर्ट डाउनलोड करें',
    downloadCsv: 'Excel CSV डाउनलोड करें',
    cancel: 'बंद करें',
    includeNotes: 'नोट्स और विवरण शामिल करें',
    includeCategorySummary: 'श्रेणी सारांश तालिका शामिल करें (PDF)',
    noDataWarning: 'इस चयन में कोई खर्च नहीं मिला। कृपया दूसरी अवधि चुनें या खर्च जोड़ें।',
    columnsIncluded: 'शामिल: तारीख · श्रेणी · आइटम नाम · राशि · भुगतान माध्यम · नोट्स · कुल',
  },
  settings: {
    appIdentity: 'ऐप का नाम और लोगो',
    appIdentityDesc: 'साइडबार और डाउनलोड PDF रिपोर्ट पर दिखने वाला ऐप नाम बदलें।',
    appNameLabel: 'ऐप का नाम',
    appearanceFormat: 'थीम, मुद्रा और भाषा',
    appearanceFormatDesc: 'लाइट/डार्क मोड, मुद्रा, तारीख फ़ॉर्मेट और हिंदी/अंग्रेज़ी भाषा चुनें।',
    themeMode: 'थीम मोड',
    themeModeDesc: 'लाइट मोड और डार्क मोड के बीच बदलें',
    light: 'लाइट',
    dark: 'डार्क',
    currency: 'मुद्रा (Currency)',
    currencyDesc: 'सभी योग, चार्ट और रिपोर्ट के लिए डिफ़ॉल्ट मुद्रा',
    dateFormat: 'तारीख फ़ॉर्मेट',
    dateFormatDesc: 'तारीख दिखने का तरीका चुनें (जैसे DD/MM/YYYY)',
    language: 'भाषा (Language)',
    languageDesc: 'ऐप की भाषा हिंदी और अंग्रेज़ी के बीच बदलें',
    showDecimals: 'दशमलव (पैसे) दिखाएँ',
    showDecimalsDesc: 'हमेशा दो दशमलव स्थान दिखाएँ (जैसे ₹2,049.00)',
    defaultPayment: 'डिफ़ॉल्ट भुगतान माध्यम',
    defaultPaymentDesc: 'नया खर्च जोड़ते समय पहले से चुना रहेगा',
    monthlyBudget: 'मासिक बजट लक्ष्य',
    monthlyBudgetDesc: 'डैशबोर्ड पर बजट प्रगति दिखाने के लिए वैकल्पिक सीमा',
    save: 'सेव करें',
    categoriesMgmt: 'खर्च श्रेणियों का प्रबंधन',
    categoriesMgmtDesc: 'नई कस्टम श्रेणी बनाएँ या मौजूदा श्रेणियों को संपादित करें।',
    manageCategories: 'श्रेणियाँ प्रबंधित करें',
    exportSettings: 'निर्यात और डाउनलोड सेटिंग्स',
    exportSettingsDesc: 'PDF और Excel CSV डाउनलोड के लिए डिफ़ॉल्ट विकल्प चुनें।',
    defaultExportFormat: 'डिफ़ॉल्ट डाउनलोड फ़ॉर्मेट',
    includeNotesExport: 'निर्यात में नोट्स शामिल करें',
    includeSummaryPdf: 'PDF में श्रेणी सारांश जोड़ें',
    includeReceiptCsv: 'CSV में रसीद कॉलम जोड़ें',
    filePrefix: 'फ़ाइल नाम प्रीफ़िक्स',
    openDownloadCenter: 'डाउनलोड / निर्यात सेंटर खोलें',
    quickCsv: 'सभी CSV डाउनलोड करें',
    quickPdf: 'सभी PDF डाउनलोड करें',
    backupRestore: 'डेटा बैकअप और रीस्टोर',
    backupRestoreDesc: 'सभी खर्च, रसीद फोटो और श्रेणियाँ JSON बैकअप में सुरक्षित करें या वापस लाएँ।',
    downloadBackup: 'JSON बैकअप डाउनलोड करें',
    downloadBackupDesc: 'सभी खर्च, श्रेणियाँ, रसीद और सेटिंग्स सेव करता है',
    restoreBackup: 'बैकअप से रीस्टोर करें',
    restoreBackupDesc: 'पहले से सेव की गई JSON बैकअप फ़ाइल चुनें',
    lastBackup: 'अंतिम बैकअप डाउनलोड',
    noBackupYet: 'अभी तक कोई बैकअप नहीं लिया गया — नियमित रूप से बैकअप लें।',
    dangerZone: 'डेटा प्रबंधन',
    loadSampleBtn: 'सैंपल खर्च लोड करें',
    clearAllBtn: 'सारा डेटा मिटाएँ',
    appInfoTitle: 'ऐप जानकारी और संस्करण',
    privacyTitle: 'गोपनीयता और डेटा सुरक्षा',
    privacyBody:
      'आपका सभी वित्तीय डेटा, नोट्स और रसीद फ़ोटो केवल आपके डिवाइस के IndexedDB लोकल डेटाबेस में सुरक्षित रहते हैं। कोई भी डेटा बाहरी सर्वर पर नहीं भेजा जाता। ब्राउज़र डेटा साफ करने या फ़ोन बदलने से पहले नियमित JSON बैकअप डाउनलोड करें।',
  },
  common: {
    cancel: 'रद्द करें',
    confirm: 'पुष्टि करें',
    delete: 'हटाएँ',
    edit: 'संपादित करें',
    close: 'बंद करें',
    saveChanges: 'बदलाव सेव करें',
  },
};

export function getTranslations(language: AppLanguage): TranslationStrings {
  return language === 'hi' ? HI : EN;
}

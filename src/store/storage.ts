import { AppData, Entry } from '../types';
import { computeSetAsideAmount, getNextEntryId, validateEntry } from '../calc/calc';
import { escapeCSVCell, isValidISODate, parseCSV, round2 } from '../calc/format';
import { getDefaultCategoryIcon } from '../data/icons';
import { createEmptySeedData } from '../data/seed';

const DB_NAME = 'FamilyExpenseManagerDB';
const DB_VERSION = 1;
const STORE_NAME = 'appState';
const ROOT_KEY = 'root';
const FALLBACK_LS_KEY = 'family_expense_manager_v1';

/**
 * Abstract data repository contract.
 * Swap this implementation for a Firebase Firestore adapter in v2
 * without changing any screens or components.
 */
export interface DataRepository {
  load(): Promise<AppData | null>;
  save(data: AppData): Promise<void>;
  clear(): Promise<void>;
}

function openIDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB'));
  });
}

class LocalBrowserRepository implements DataRepository {
  async load(): Promise<AppData | null> {
    try {
      const db = await openIDB();
      const val = await new Promise<AppData | null>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(ROOT_KEY);
        req.onsuccess = () => resolve((req.result as AppData | undefined) ?? null);
        req.onerror = () => reject(req.error);
      });
      db.close();
      if (val) return val;
    } catch {
      // Fall back to localStorage below
    }

    try {
      const raw = localStorage.getItem(FALLBACK_LS_KEY);
      if (raw) return JSON.parse(raw) as AppData;
    } catch {
      // Ignore parse errors
    }
    return null;
  }

  async save(data: AppData): Promise<void> {
    try {
      const db = await openIDB();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        store.put(data, ROOT_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
    } catch {
      // Fallback to localStorage
    }
    try {
      localStorage.setItem(FALLBACK_LS_KEY, JSON.stringify(data));
    } catch {
      // Quota exceeded on localStorage is okay when IndexedDB succeeded
    }
  }

  async clear(): Promise<void> {
    try {
      const db = await openIDB();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(ROOT_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
    } catch {
      // Ignore
    }
    try {
      localStorage.removeItem(FALLBACK_LS_KEY);
    } catch {
      // Ignore
    }
  }
}

export const repository: DataRepository = new LocalBrowserRepository();

/** Validate and normalize a parsed JSON backup before overwriting store state */
export function validateBackupJSON(raw: unknown): { ok: true; data: AppData } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Backup file is not a valid JSON object.' };
  }
  const obj = raw as Record<string, unknown>;
  const defaults = createEmptySeedData();

  if (!obj.settings || typeof obj.settings !== 'object') {
    return { ok: false, error: 'Missing "settings" object in backup.' };
  }
  if (!Array.isArray(obj.members) || obj.members.length === 0) {
    return { ok: false, error: 'Missing or empty "members" list in backup.' };
  }
  if (obj.members.length > 10) {
    return { ok: false, error: 'Backup exceeds the maximum limit of 10 members.' };
  }
  if (!Array.isArray(obj.accounts) || obj.accounts.length === 0) {
    return { ok: false, error: 'Missing or empty "accounts" list in backup.' };
  }
  if (!Array.isArray(obj.categories) || obj.categories.length === 0) {
    return { ok: false, error: 'Missing or empty "categories" list in backup.' };
  }
  if (!Array.isArray(obj.entries)) {
    return { ok: false, error: 'Missing "entries" array in backup.' };
  }
  if (obj.budgets !== undefined && !Array.isArray(obj.budgets)) {
    return { ok: false, error: 'Invalid "budgets" array in backup.' };
  }

  const rawSettings = obj.settings as Record<string, unknown>;
  const shareOptions = Array.isArray(rawSettings.shareOptions)
    ? rawSettings.shareOptions
        .filter(
          (s): s is { label: string; percent: number } =>
            Boolean(s) &&
            typeof (s as Record<string, unknown>).label === 'string' &&
            typeof (s as Record<string, unknown>).percent === 'number' &&
            (s as Record<string, unknown>).percent as number > 0
        )
        .map((s) => ({ label: s.label.trim(), percent: Number(s.percent) }))
    : defaults.settings.shareOptions;

  const yearStartMonth = Number(rawSettings.yearStartMonth);
  const warnThreshold = Number(rawSettings.warnThreshold);
  const lowBalance = Number(rawSettings.lowBalance);
  const highExpenseFactor = Number(rawSettings.highExpenseFactor);

  const settings = {
    familyName:
      typeof rawSettings.familyName === 'string' && rawSettings.familyName.trim()
        ? rawSettings.familyName.trim()
        : defaults.settings.familyName,
    yearStartMonth:
      Number.isInteger(yearStartMonth) && yearStartMonth >= 1 && yearStartMonth <= 12
        ? yearStartMonth
        : defaults.settings.yearStartMonth,
    warnThreshold:
      Number.isFinite(warnThreshold) && warnThreshold > 0 && warnThreshold <= 1
        ? warnThreshold
        : defaults.settings.warnThreshold,
    lowBalance:
      Number.isFinite(lowBalance) && lowBalance >= 0 ? lowBalance : defaults.settings.lowBalance,
    highExpenseFactor:
      Number.isFinite(highExpenseFactor) && highExpenseFactor > 0
        ? highExpenseFactor
        : defaults.settings.highExpenseFactor,
    setAsideFundAccount:
      typeof rawSettings.setAsideFundAccount === 'string' && rawSettings.setAsideFundAccount.trim()
        ? rawSettings.setAsideFundAccount.trim()
        : defaults.settings.setAsideFundAccount,
    shareOptions: shareOptions.length > 0 ? shareOptions : defaults.settings.shareOptions,
  };

  const members = obj.members.map((m, i) => {
    const rec = m as Record<string, unknown>;
    if (!rec || typeof rec.name !== 'string' || !rec.name.trim()) {
      throw new Error(`Invalid member at index ${i}`);
    }
    return {
      id: typeof rec.id === 'string' && rec.id ? rec.id : `M${i + 1}`,
      name: rec.name.trim(),
      relation: typeof rec.relation === 'string' ? rec.relation : '',
      status: rec.status === 'Inactive' ? ('Inactive' as const) : ('Active' as const),
    };
  });

  const accounts = obj.accounts.map((a, i) => {
    const rec = a as Record<string, unknown>;
    if (!rec || typeof rec.name !== 'string' || !rec.name.trim()) {
      throw new Error(`Invalid account at index ${i}`);
    }
    return {
      id: typeof rec.id === 'string' && rec.id ? rec.id : `AC-${String(i + 1).padStart(2, '0')}`,
      name: rec.name.trim(),
      type: (typeof rec.type === 'string' ? rec.type : 'Other') as AppData['accounts'][number]['type'],
      owner: typeof rec.owner === 'string' && rec.owner ? rec.owner : 'Family',
      openingBalance: round2(Number(rec.openingBalance) || 0),
      status: rec.status === 'Inactive' ? ('Inactive' as const) : ('Active' as const),
    };
  });

  const categories = obj.categories.map((c, i) => {
    const rec = c as Record<string, unknown>;
    if (!rec || typeof rec.name !== 'string' || !rec.name.trim()) {
      throw new Error(`Invalid category at index ${i}`);
    }
    const name = rec.name.trim();
    const type = rec.type === 'Income' ? ('Income' as const) : ('Expense' as const);
    const rawIcon = typeof rec.icon === 'string' ? rec.icon.trim() : '';
    return {
      id: typeof rec.id === 'string' && rec.id ? rec.id : `C${String(i + 1).padStart(3, '0')}`,
      type,
      name,
      status: rec.status === 'Inactive' ? ('Inactive' as const) : ('Active' as const),
      icon: rawIcon || getDefaultCategoryIcon(name, type),
    };
  });

  const entries: Entry[] = [];
  for (let i = 0; i < obj.entries.length; i++) {
    const rec = obj.entries[i] as Record<string, unknown>;
    if (!rec || typeof rec !== 'object') {
      return { ok: false, error: `Invalid entry object at row ${i + 1}.` };
    }
    const date = typeof rec.date === 'string' ? rec.date : '';
    const type = rec.type as Entry['type'];
    const amount = round2(Number(rec.amount));
    if (!isValidISODate(date) || !['Income', 'Expense', 'Transfer'].includes(type) || !(amount > 0)) {
      return {
        ok: false,
        error: `Entry ${rec.id || i + 1} has invalid date, type, or amount.`,
      };
    }
    const normalized: Entry = {
      id: typeof rec.id === 'string' && rec.id ? rec.id : `E-${String(i + 1).padStart(5, '0')}`,
      date,
      type,
      category: type === 'Transfer' ? 'Transfer' : String(rec.category || ''),
      description: String(rec.description || ''),
      amount,
      paidOrEarnedBy: String(rec.paidOrEarnedBy || ''),
      spentFor: type === 'Expense' ? String(rec.spentFor || '') : String(rec.spentFor || ''),
      account: String(rec.account || ''),
      toAccount: type === 'Transfer' ? String(rec.toAccount || '') : '',
      notes: String(rec.notes || ''),
      setAside: type === 'Income' ? String(rec.setAside || '') : '',
      setAsideAmount: 0,
    };
    normalized.setAsideAmount = computeSetAsideAmount(normalized, settings);
    entries.push(normalized);
  }

  const budgets = (Array.isArray(obj.budgets) ? obj.budgets : []).map((b, i) => {
    const rec = b as Record<string, unknown>;
    return {
      id:
        typeof rec.id === 'string' && rec.id
          ? rec.id
          : `B-${rec.year}-${rec.month}-${rec.category}-${i}`,
      year: Number(rec.year) || new Date().getFullYear(),
      month: String(rec.month || 'April'),
      category: String(rec.category || ''),
      amount: round2(Number(rec.amount) || 0),
    };
  });

  return {
    ok: true,
    data: {
      version: 1,
      settings,
      members,
      accounts,
      categories,
      entries,
      budgets,
    },
  };
}

/** Export entries to RFC 4180 CSV */
export function exportEntriesToCSV(entries: Entry[]): string {
  const headers = [
    'id',
    'date',
    'type',
    'category',
    'description',
    'amount',
    'paidOrEarnedBy',
    'spentFor',
    'account',
    'toAccount',
    'notes',
    'setAside',
    'setAsideAmount',
  ];

  const lines = [headers.join(',')];
  for (const e of entries) {
    lines.push(
      [
        e.id,
        e.date,
        e.type,
        e.category,
        e.description,
        e.amount,
        e.paidOrEarnedBy,
        e.spentFor,
        e.account,
        e.toAccount,
        e.notes,
        e.setAside,
        e.setAsideAmount,
      ]
        .map(escapeCSVCell)
        .join(',')
    );
  }
  return lines.join('\r\n');
}

/** Validate and parse entries from a CSV file (matching ref_entries_sample.csv format) */
export function parseEntriesFromCSV(
  csvText: string,
  currentData: AppData
): { ok: true; entries: Entry[] } | { ok: false; error: string } {
  const rows = parseCSV(csvText);
  if (rows.length < 2) {
    return { ok: false, error: 'CSV file must contain a header row and at least one entry row.' };
  }
  const header = rows[0].map((h) => h.trim().toLowerCase());
  const idx = (name: string) => header.indexOf(name.toLowerCase());

  const dateIdx = idx('date');
  const typeIdx = idx('type');
  const amountIdx = idx('amount');
  const accountIdx = idx('account');
  if (dateIdx === -1 || typeIdx === -1 || amountIdx === -1 || accountIdx === -1) {
    return { ok: false, error: 'CSV is missing required columns (date, type, amount, account).' };
  }

  const parsed: Entry[] = [];
  let runningList = [...currentData.entries];

  for (let r = 1; r < rows.length; r++) {
    const cols = rows[r];
    const get = (colName: string) => {
      const i = idx(colName);
      return i >= 0 && i < cols.length ? cols[i].trim() : '';
    };

    const rawId = get('id');
    const id = rawId || getNextEntryId(runningList);
    const type = get('type') as Entry['type'];
    const amount = round2(Number(get('amount').replace(/,/g, '')));

    const candidate: Entry = {
      id,
      date: get('date'),
      type,
      category: type === 'Transfer' ? 'Transfer' : get('category'),
      description: get('description'),
      amount,
      paidOrEarnedBy: get('paidOrEarnedBy'),
      spentFor: type === 'Transfer' ? '' : get('spentFor'),
      account: get('account'),
      toAccount: type === 'Transfer' ? get('toAccount') : '',
      notes: get('notes'),
      setAside: type === 'Income' ? get('setAside') : '',
      setAsideAmount: 0,
    };

    candidate.setAsideAmount = computeSetAsideAmount(candidate, currentData.settings);

    const err = validateEntry(candidate, {
      accounts: currentData.accounts,
      categories: currentData.categories,
      members: currentData.members,
      settings: currentData.settings,
    });
    if (err !== 'OK') {
      return { ok: false, error: `Row ${r + 1} (${id}): ${err}` };
    }

    parsed.push(candidate);
    runningList.push(candidate);
  }

  return { ok: true, entries: parsed };
}

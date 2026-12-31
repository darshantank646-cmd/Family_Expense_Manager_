export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export const SHORT_MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

/** Convert rupee float to exact integer paise */
export function toPaise(amount: number): number {
  if (!Number.isFinite(amount)) return 0;
  return Math.round((amount + Number.EPSILON) * 100);
}

/** Convert integer paise back to rupee number rounded to 2 decimals */
export function fromPaise(paise: number): number {
  return Math.round(paise) / 100;
}

/** Round any monetary figure safely to 2 decimal places */
export function round2(amount: number): number {
  if (!Number.isFinite(amount)) return 0;
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

/** Format number in Indian Rupee grouping: ₹1,00,000 or -₹12,34,567.50 */
export function formatINR(amount: number, showDecimals = false): string {
  const safe = round2(amount || 0);
  const sign = safe < 0 ? '-' : '';
  const abs = Math.abs(safe);
  const formatted = abs.toLocaleString('en-IN', {
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  });
  return `${sign}₹${formatted}`;
}

/** Compact Indian Rupee label for calendar cells and chart ticks */
export function formatCompactINR(amount: number): string {
  const safe = Math.abs(amount || 0);
  const sign = amount < 0 ? '-' : '';
  if (safe >= 10000000) {
    return `${sign}₹${round2(safe / 10000000)}Cr`;
  }
  if (safe >= 100000) {
    return `${sign}₹${round2(safe / 100000)}L`;
  }
  if (safe >= 1000) {
    const k = safe / 1000;
    return `${sign}₹${Number.isInteger(k) ? k : k.toFixed(1)}k`;
  }
  return `${sign}₹${round2(safe)}`;
}

/** Compact number without rupee symbol (used inside tight calendar day cells) */
export function formatCalendarShort(amount: number): string {
  const safe = Math.abs(amount || 0);
  if (safe >= 100000) return `${(safe / 100000).toFixed(safe % 100000 ? 1 : 0)}L`;
  if (safe >= 1000) return `${(safe / 1000).toFixed(safe % 1000 ? 1 : 0)}k`;
  return String(round2(safe));
}

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/** Convert ISO YYYY-MM-DD to dd-mm-yyyy */
export function formatDateDMY(iso: string): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso || '';
  const [y, m, d] = iso.split('-');
  return `${d}-${m}-${y}`;
}

/** Get local today as YYYY-MM-DD */
export function getTodayISO(): string {
  const now = new Date();
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
}

/** Check whether YYYY-MM-DD is a genuine calendar date */
export function isValidISODate(iso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '')) return false;
  const [yStr, mStr, dStr] = iso.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  const d = Number(dStr);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/** Days between two ISO dates (inclusive if +1 added by caller) */
export function diffDaysISO(startISO: string, endISO: string): number {
  const [sy, sm, sd] = startISO.split('-').map(Number);
  const [ey, em, ed] = endISO.split('-').map(Number);
  const s = Date.UTC(sy, sm - 1, sd);
  const e = Date.UTC(ey, em - 1, ed);
  return Math.floor((e - s) / 86400000);
}

/** Escape a single CSV cell per RFC 4180 */
export function escapeCSVCell(value: string | number | undefined | null): string {
  const str = value == null ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/** Parse RFC 4180 CSV text into rows of string cells */
export function parseCSV(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(cell);
        cell = '';
      } else if (ch === '\r' && next === '\n') {
        row.push(cell);
        rows.push(row);
        row = [];
        cell = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        row.push(cell);
        rows.push(row);
        row = [];
        cell = '';
      } else {
        cell += ch;
      }
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }

  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

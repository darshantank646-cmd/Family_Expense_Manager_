import {
  Account,
  AlertItem,
  AppData,
  Budget,
  BudgetHealth,
  BudgetStatusRow,
  Category,
  DashboardFilter,
  Entry,
  Member,
  MemberShareRow,
  Settings,
  ShareOption,
} from '../types';
import {
  diffDaysISO,
  fromPaise,
  getTodayISO,
  isValidISODate,
  MONTH_NAMES,
  pad2,
  round2,
  SHORT_MONTH_NAMES,
  toPaise,
} from './format';

/**
 * Parse a set-aside specification into a percentage (0..100).
 * Returns 0 if blank, a number > 0 (capped at 100) if recognised,
 * or null if unrecognised.
 */
export function parseSetAsidePercent(
  input: string | undefined | null,
  shareOptions: ShareOption[]
): number | null {
  const trimmed = (input ?? '').trim();
  if (!trimmed) return 0;

  const exactOption = shareOptions.find(
    (opt) => opt.label.trim().toLowerCase() === trimmed.toLowerCase()
  );
  if (exactOption) {
    return exactOption.percent > 0 ? Math.min(100, exactOption.percent) : null;
  }

  // Match simple fraction like "1/10" or "1/20"
  const fracMatch = trimmed.match(/^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/);
  if (fracMatch) {
    const num = Number(fracMatch[1]);
    const den = Number(fracMatch[2]);
    if (den > 0 && num > 0) {
      return Math.min(100, (num / den) * 100);
    }
    return null;
  }

  // Match number or percentage like "7" or "7%" or "12.5%"
  const pctMatch = trimmed.match(/^(\d+(?:\.\d+)?)\s*%?$/);
  if (pctMatch) {
    const val = Number(pctMatch[1]);
    if (Number.isFinite(val) && val > 0) {
      return Math.min(100, val);
    }
    return null;
  }

  return null;
}

/**
 * Compute the set-aside amount for a single entry.
 * Rules:
 * - Income only
 * - Income received directly in the fund account cannot also be set aside
 * - Empty setAside => 0
 * - Percent capped at 100%
 */
export function computeSetAsideAmount(
  entry: Pick<Entry, 'type' | 'amount' | 'account' | 'setAside'>,
  settings: Pick<Settings, 'setAsideFundAccount' | 'shareOptions'>
): number {
  if (entry.type !== 'Income') return 0;
  if (!entry.setAside || !entry.setAside.trim()) return 0;
  if (entry.account === settings.setAsideFundAccount) return 0;
  if (!(entry.amount > 0)) return 0;

  const pct = parseSetAsidePercent(entry.setAside, settings.shareOptions);
  if (pct === null || pct <= 0) return 0;

  return round2((entry.amount * pct) / 100);
}

/** Get the financial year start year (e.g. 2026 for 2026-11-01 when yearStartMonth = 4) */
export function getFinancialYearStart(isoDate: string, yearStartMonth: number): number {
  const year = Number(isoDate.slice(0, 4));
  const month = Number(isoDate.slice(5, 7));
  return month < yearStartMonth ? year - 1 : year;
}

/** Format financial year label, e.g. "2026-27" when start month > 1, or "2026" when start month === 1 */
export function getFinancialYearLabel(fyStartYear: number, yearStartMonth: number): string {
  if (yearStartMonth === 1) return String(fyStartYear);
  return `${fyStartYear}-${pad2((fyStartYear + 1) % 100)}`;
}

/** Return ordered list of the 12 calendar months inside a financial year */
export function getFinancialYearMonths(
  fyStartYear: number,
  yearStartMonth: number
): Array<{ year: number; monthIndex: number; monthNumber: number; monthName: string; shortLabel: string }> {
  const result = [];
  for (let i = 0; i < 12; i++) {
    const zeroBasedMonth = (yearStartMonth - 1 + i) % 12;
    const year = yearStartMonth - 1 + i >= 12 ? fyStartYear + 1 : fyStartYear;
    result.push({
      year,
      monthIndex: zeroBasedMonth,
      monthNumber: zeroBasedMonth + 1,
      monthName: MONTH_NAMES[zeroBasedMonth],
      shortLabel: `${SHORT_MONTH_NAMES[zeroBasedMonth]} ${String(year).slice(2)}`,
    });
  }
  return result;
}

/** Compute inclusive [startISO, endISO] for a Year + Month filter. If fy === 'All', Month is ignored. */
export function getDateRangeForFilter(
  fy: string,
  month: string,
  yearStartMonth: number
): [string, string] {
  if (!fy || fy === 'All') {
    return ['0000-01-01', '9999-12-31'];
  }
  const startYear = Number(fy.slice(0, 4));
  if (!Number.isFinite(startYear)) {
    return ['0000-01-01', '9999-12-31'];
  }

  if (!month || month === 'All') {
    const startISO = `${startYear}-${pad2(yearStartMonth)}-01`;
    const endDt = new Date(Date.UTC(startYear, yearStartMonth - 1 + 12, 0));
    const endISO = `${endDt.getUTCFullYear()}-${pad2(endDt.getUTCMonth() + 1)}-${pad2(endDt.getUTCDate())}`;
    return [startISO, endISO];
  }

  const mIdx = MONTH_NAMES.indexOf(month as (typeof MONTH_NAMES)[number]);
  if (mIdx === -1) {
    return getDateRangeForFilter(fy, 'All', yearStartMonth);
  }
  const mNum = mIdx + 1;
  const calYear = mNum < yearStartMonth ? startYear + 1 : startYear;
  const startISO = `${calYear}-${pad2(mNum)}-01`;
  const endDt = new Date(Date.UTC(calYear, mNum, 0));
  const endISO = `${endDt.getUTCFullYear()}-${pad2(endDt.getUTCMonth() + 1)}-${pad2(endDt.getUTCDate())}`;
  return [startISO, endISO];
}

/** Collect all financial year labels from entries, budgets, and reference date */
export function getAvailableFinancialYears(
  entries: Entry[],
  budgets: Budget[],
  yearStartMonth: number,
  referenceDateISO = getTodayISO()
): string[] {
  const fyStarts = new Set<number>();
  fyStarts.add(getFinancialYearStart(referenceDateISO, yearStartMonth));

  for (const e of entries) {
    if (isValidISODate(e.date)) {
      fyStarts.add(getFinancialYearStart(e.date, yearStartMonth));
    }
  }
  for (const b of budgets) {
    const mIdx = MONTH_NAMES.indexOf(b.month as (typeof MONTH_NAMES)[number]);
    if (mIdx >= 0) {
      const mNum = mIdx + 1;
      fyStarts.add(mNum < yearStartMonth ? b.year - 1 : b.year);
    }
  }

  return Array.from(fyStarts)
    .sort((a, b) => b - a)
    .map((y) => getFinancialYearLabel(y, yearStartMonth));
}

/**
 * Filter entries by dashboard filter.
 * Member rule: Expenses attributed by spentFor, Income by paidOrEarnedBy.
 * Transfers match member by paidOrEarnedBy, account by from/to account.
 */
export function filterEntries(
  entries: Entry[],
  filter: Partial<DashboardFilter>,
  yearStartMonth: number
): Entry[] {
  const [startISO, endISO] = getDateRangeForFilter(
    filter.fy ?? 'All',
    filter.month ?? 'All',
    yearStartMonth
  );
  const member = filter.member ?? 'All';
  const account = filter.account ?? 'All';
  const category = filter.category ?? 'All';

  return entries.filter((e) => {
    if (e.date < startISO || e.date > endISO) return false;

    if (member !== 'All') {
      if (e.type === 'Expense' && e.spentFor !== member) return false;
      if (e.type === 'Income' && e.paidOrEarnedBy !== member) return false;
      if (e.type === 'Transfer' && e.paidOrEarnedBy !== member) return false;
    }

    if (account !== 'All') {
      if (e.type === 'Transfer') {
        if (e.account !== account && e.toAccount !== account) return false;
      } else if (e.account !== account) {
        return false;
      }
    }

    if (category !== 'All' && e.category !== category) return false;

    return true;
  });
}

/**
 * Account balance = openingBalance
 *   + income received in the account
 *   - expenses paid from the account
 *   + transfers in
 *   - transfers out
 *   - set-aside moved out of the account
 *   + set-aside moved into it (fund account only)
 */
export function computeAccountBalance(
  account: Account,
  entries: Entry[],
  settings: Pick<Settings, 'setAsideFundAccount' | 'shareOptions'>
): number {
  let paise = toPaise(account.openingBalance || 0);
  const isFund = account.name === settings.setAsideFundAccount;

  for (const e of entries) {
    const sa = computeSetAsideAmount(e, settings);
    if (e.type === 'Income' && e.account === account.name) {
      paise += toPaise(e.amount) - toPaise(sa);
    } else if (e.type === 'Expense' && e.account === account.name) {
      paise -= toPaise(e.amount);
    } else if (e.type === 'Transfer') {
      if (e.toAccount === account.name) {
        paise += toPaise(e.amount);
      }
      if (e.account === account.name) {
        paise -= toPaise(e.amount);
      }
    }
    if (isFund && sa > 0) {
      paise += toPaise(sa);
    }
  }

  return fromPaise(paise);
}

export function computeAllAccountBalances(
  accounts: Account[],
  entries: Entry[],
  settings: Pick<Settings, 'setAsideFundAccount' | 'shareOptions'>
): { byName: Record<string, number>; total: number; assets: number; liabilities: number } {
  const byName: Record<string, number> = {};
  let totalPaise = 0;
  let assetsPaise = 0;
  let liabilitiesPaise = 0;

  for (const acc of accounts) {
    const bal = computeAccountBalance(acc, entries, settings);
    byName[acc.name] = bal;
    const p = toPaise(bal);
    totalPaise += p;
    if (p >= 0) assetsPaise += p;
    else liabilitiesPaise += p;
  }

  return {
    byName,
    total: fromPaise(totalPaise),
    assets: fromPaise(assetsPaise),
    liabilities: fromPaise(liabilitiesPaise),
  };
}

export function computeDaysElapsed(
  fy: string,
  month: string,
  yearStartMonth: number,
  filteredEntries: Entry[],
  referenceDateISO = getTodayISO()
): number {
  if (fy === 'All') {
    if (filteredEntries.length === 0) return 1;
    let minDate = filteredEntries[0].date;
    let maxDate = filteredEntries[0].date;
    for (const e of filteredEntries) {
      if (e.date < minDate) minDate = e.date;
      if (e.date > maxDate) maxDate = e.date;
    }
    const endDate = referenceDateISO > maxDate ? referenceDateISO : maxDate;
    return Math.max(1, diffDaysISO(minDate, endDate) + 1);
  }

  const [startISO, endISO] = getDateRangeForFilter(fy, month, yearStartMonth);
  if (referenceDateISO < startISO) {
    return 1;
  }
  const effectiveEnd = referenceDateISO <= endISO ? referenceDateISO : endISO;
  return Math.max(1, diffDaysISO(startISO, effectiveEnd) + 1);
}

export interface PeriodTotals {
  income: number;
  expenses: number;
  balance: number;
  savingsPercent: number; // rounded to 1 decimal e.g. 81.8
  averageDailySpend: number;
  largestExpense: number;
  largestExpenseEntry: Entry | null;
  topCategory: { category: string; amount: number } | null;
  wholeFamilySpending: number;
}

/** Compute KPI totals for filtered entries (always ignoring Transfer entries) */
export function computeTotals(
  filteredEntries: Entry[],
  daysElapsed = 1
): PeriodTotals {
  let incomePaise = 0;
  let expensePaise = 0;
  let wholeFamilyPaise = 0;
  let largestExpensePaise = 0;
  let largestExpenseEntry: Entry | null = null;
  const catPaiseMap: Record<string, number> = {};

  for (const e of filteredEntries) {
    if (e.type === 'Income') {
      incomePaise += toPaise(e.amount);
    } else if (e.type === 'Expense') {
      const p = toPaise(e.amount);
      expensePaise += p;
      if (e.spentFor === 'Whole Family') {
        wholeFamilyPaise += p;
      }
      if (p > largestExpensePaise) {
        largestExpensePaise = p;
        largestExpenseEntry = e;
      }
      catPaiseMap[e.category] = (catPaiseMap[e.category] ?? 0) + p;
    }
  }

  const income = fromPaise(incomePaise);
  const expenses = fromPaise(expensePaise);
  const balance = fromPaise(incomePaise - expensePaise);
  const savingsPercent =
    incomePaise > 0 ? Math.round(((incomePaise - expensePaise) / incomePaise) * 1000) / 10 : 0;
  const averageDailySpend = round2(expenses / Math.max(1, daysElapsed));

  let topCategory: { category: string; amount: number } | null = null;
  for (const [cat, p] of Object.entries(catPaiseMap)) {
    if (!topCategory || p > toPaise(topCategory.amount)) {
      topCategory = { category: cat, amount: fromPaise(p) };
    }
  }

  return {
    income,
    expenses,
    balance,
    savingsPercent,
    averageDailySpend,
    largestExpense: fromPaise(largestExpensePaise),
    largestExpenseEntry,
    topCategory,
    wholeFamilySpending: fromPaise(wholeFamilyPaise),
  };
}

/** Fund summary for a filtered period plus live all-time fund balance */
export function computeFundSummary(
  allEntries: Entry[],
  periodEntries: Entry[],
  accounts: Account[],
  settings: Pick<Settings, 'setAsideFundAccount' | 'shareOptions'>
): {
  fundAccountName: string;
  setAsidePeriod: number;
  spentFromFundPeriod: number;
  setAsideAllTime: number;
  spentFromFundAllTime: number;
  fundBalanceNow: number;
} {
  const fundName = settings.setAsideFundAccount;
  const fundAccount = accounts.find((a) => a.name === fundName);

  let setAsidePeriodPaise = 0;
  let spentPeriodPaise = 0;
  for (const e of periodEntries) {
    if (e.type === 'Income') {
      setAsidePeriodPaise += toPaise(computeSetAsideAmount(e, settings));
    } else if (e.type === 'Expense' && e.account === fundName) {
      spentPeriodPaise += toPaise(e.amount);
    }
  }

  let setAsideAllPaise = 0;
  let spentAllPaise = 0;
  for (const e of allEntries) {
    if (e.type === 'Income') {
      setAsideAllPaise += toPaise(computeSetAsideAmount(e, settings));
    } else if (e.type === 'Expense' && e.account === fundName) {
      spentAllPaise += toPaise(e.amount);
    }
  }

  const fundBalanceNow = fundAccount
    ? computeAccountBalance(fundAccount, allEntries, settings)
    : fromPaise(setAsideAllPaise - spentAllPaise);

  return {
    fundAccountName: fundName,
    setAsidePeriod: fromPaise(setAsidePeriodPaise),
    spentFromFundPeriod: fromPaise(spentPeriodPaise),
    setAsideAllTime: fromPaise(setAsideAllPaise),
    spentFromFundAllTime: fromPaise(spentAllPaise),
    fundBalanceNow,
  };
}

/** Per-member Shares (Fund) table */
export function computeMemberShares(
  members: Member[],
  allEntries: Entry[],
  periodRange: [string, string],
  settings: Pick<Settings, 'setAsideFundAccount' | 'shareOptions'>
): MemberShareRow[] {
  const [startISO, endISO] = periodRange;
  const fundName = settings.setAsideFundAccount;

  return members.map((m) => {
    let incomePeriodP = 0;
    let setAsidePeriodP = 0;
    let setAsideAllP = 0;
    let spentPeriodP = 0;
    let spentAllP = 0;

    for (const e of allEntries) {
      if (e.paidOrEarnedBy !== m.name) continue;
      const inPeriod = e.date >= startISO && e.date <= endISO;

      if (e.type === 'Income') {
        const saP = toPaise(computeSetAsideAmount(e, settings));
        setAsideAllP += saP;
        if (inPeriod) {
          incomePeriodP += toPaise(e.amount);
          setAsidePeriodP += saP;
        }
      } else if (e.type === 'Expense' && e.account === fundName) {
        const amtP = toPaise(e.amount);
        spentAllP += amtP;
        if (inPeriod) {
          spentPeriodP += amtP;
        }
      }
    }

    const percentOfIncome =
      incomePeriodP > 0 ? Math.round((setAsidePeriodP / incomePeriodP) * 1000) / 10 : 0;

    return {
      member: m.name,
      incomePeriod: fromPaise(incomePeriodP),
      setAsidePeriod: fromPaise(setAsidePeriodP),
      percentOfIncome,
      setAsideAllTime: fromPaise(setAsideAllP),
      spentFromFundPeriod: fromPaise(spentPeriodP),
      spentFromFundAllTime: fromPaise(spentAllP),
      stillToGive: fromPaise(setAsideAllP - spentAllP),
    };
  });
}

/** Budget status evaluation */
export function getBudgetHealth(usedRatio: number, warnThreshold: number): BudgetHealth {
  if (usedRatio > 1) return 'Over Budget';
  if (usedRatio >= warnThreshold) return 'Near Budget';
  return 'Under Budget';
}

export function budgetMatchesFilter(
  budget: Budget,
  fy: string,
  month: string,
  yearStartMonth: number
): boolean {
  if (fy === 'All') return true;
  const mIdx = MONTH_NAMES.indexOf(budget.month as (typeof MONTH_NAMES)[number]);
  if (mIdx === -1) return false;
  const mNum = mIdx + 1;
  const bFyStart = mNum < yearStartMonth ? budget.year - 1 : budget.year;
  const bFyLabel = getFinancialYearLabel(bFyStart, yearStartMonth);
  if (bFyLabel !== fy) return false;
  if (month !== 'All' && budget.month !== month) return false;
  return true;
}

export function computeBudgetStatuses(
  budgets: Budget[],
  entries: Entry[],
  settings: Pick<Settings, 'warnThreshold' | 'yearStartMonth'>,
  filter?: { fy?: string; month?: string; member?: string; account?: string }
): BudgetStatusRow[] {
  const fy = filter?.fy ?? 'All';
  const month = filter?.month ?? 'All';
  const member = filter?.member ?? 'All';
  const account = filter?.account ?? 'All';

  const matchingBudgets = budgets.filter((b) =>
    budgetMatchesFilter(b, fy, month, settings.yearStartMonth)
  );

  return matchingBudgets.map((budget) => {
    const mIdx = MONTH_NAMES.indexOf(budget.month as (typeof MONTH_NAMES)[number]);
    const prefix = `${budget.year}-${pad2(mIdx + 1)}`;
    let actualP = 0;

    for (const e of entries) {
      if (e.type !== 'Expense') continue;
      if (e.category !== budget.category) continue;
      if (!e.date.startsWith(prefix)) continue;
      if (member !== 'All' && e.spentFor !== member) continue;
      if (account !== 'All' && e.account !== account) continue;
      actualP += toPaise(e.amount);
    }

    const actual = fromPaise(actualP);
    const remaining = fromPaise(toPaise(budget.amount) - actualP);
    const usedRatio = budget.amount > 0 ? actual / budget.amount : actual > 0 ? 999 : 0;
    const usedPercent = Math.round(usedRatio * 1000) / 10;
    const status = getBudgetHealth(usedRatio, settings.warnThreshold);

    return {
      budget,
      actual,
      remaining,
      usedRatio,
      usedPercent,
      status,
    };
  });
}

export function computeBudgetRemaining(budgetRows: BudgetStatusRow[]): number {
  let remPaise = 0;
  for (const row of budgetRows) {
    remPaise += toPaise(row.remaining);
  }
  return fromPaise(remPaise);
}

/** Entry validation — returns "OK" or the first human-readable error */
export function validateEntry(
  entry: Partial<Entry>,
  context: {
    accounts: Account[];
    categories: Category[];
    members: Member[];
    settings: Pick<Settings, 'setAsideFundAccount' | 'shareOptions'>;
  }
): string {
  if (!entry.date || !isValidISODate(entry.date)) {
    return 'Pick a valid date';
  }
  if (!entry.type || !['Income', 'Expense', 'Transfer'].includes(entry.type)) {
    return 'Choose Income, Expense, or Transfer';
  }
  if (typeof entry.amount !== 'number' || !Number.isFinite(entry.amount) || entry.amount <= 0) {
    return 'Amount must be a number greater than zero';
  }
  if (!entry.account || !context.accounts.some((a) => a.name === entry.account)) {
    return 'Choose a valid account';
  }

  const hasSetAside = Boolean(entry.setAside && entry.setAside.trim() !== '');
  if (hasSetAside && entry.type !== 'Income') {
    return 'Set-aside is allowed on Income entries only';
  }

  if (entry.type === 'Transfer') {
    if (!entry.toAccount || !context.accounts.some((a) => a.name === entry.toAccount)) {
      return 'Choose a valid destination (To) account';
    }
    if (entry.toAccount === entry.account) {
      return 'From and To accounts must be different';
    }
    return 'OK';
  }

  // Income or Expense
  const matchingCat = context.categories.find(
    (c) => c.name === entry.category && c.type === entry.type
  );
  if (!matchingCat) {
    return `Choose a valid ${entry.type.toLowerCase()} category`;
  }

  if (!entry.paidOrEarnedBy || !context.members.some((m) => m.name === entry.paidOrEarnedBy)) {
    return entry.type === 'Income'
      ? 'Choose which member earned this income'
      : 'Choose which member paid for this expense';
  }

  if (entry.type === 'Expense') {
    const validSpentFor =
      entry.spentFor === 'Whole Family' || context.members.some((m) => m.name === entry.spentFor);
    if (!validSpentFor) {
      return 'Choose who this expense was spent for';
    }
  }

  if (entry.type === 'Income' && hasSetAside) {
    if (entry.account === context.settings.setAsideFundAccount) {
      return 'Income received directly in the fund account cannot also be set aside';
    }
    const pct = parseSetAsidePercent(entry.setAside, context.settings.shareOptions);
    if (pct === null || pct <= 0) {
      return 'Set-aside share not recognised (pick an option or type a percent like 7%)';
    }
  }

  return 'OK';
}

export function getDuplicateKey(
  entry: Pick<Entry, 'date' | 'amount' | 'type' | 'account' | 'category' | 'spentFor'>
): string {
  const cat = entry.type === 'Transfer' ? 'Transfer' : entry.category || '';
  const spentFor = entry.type === 'Expense' ? entry.spentFor || '' : '';
  return [entry.date, toPaise(entry.amount), entry.type, entry.account, cat, spentFor].join('|');
}

/** Check if a candidate entry duplicates any existing entry (ignoring itself by id) */
export function isDuplicateCandidate(
  candidate: Pick<Entry, 'id' | 'date' | 'amount' | 'type' | 'account' | 'category' | 'spentFor'>,
  existingEntries: Entry[]
): boolean {
  if (!candidate.date || !(candidate.amount > 0) || !candidate.account) return false;
  const key = getDuplicateKey(candidate);
  return existingEntries.some((e) => e.id !== candidate.id && getDuplicateKey(e) === key);
}

/** Find all entries that share a duplicate signature */
export function findDuplicates(entries: Entry[]): Entry[] {
  const counts = new Map<string, Entry[]>();
  for (const e of entries) {
    const k = getDuplicateKey(e);
    const list = counts.get(k);
    if (list) list.push(e);
    else counts.set(k, [e]);
  }
  const dupes: Entry[] = [];
  for (const list of counts.values()) {
    if (list.length > 1) {
      dupes.push(...list);
    }
  }
  return dupes;
}

/** Unusually high expenses: > highExpenseFactor * averageExpense, only when >= 5 expenses */
export function findHighExpenses(
  entries: Entry[],
  highExpenseFactor: number
): { average: number; threshold: number; entries: Entry[] } {
  const expenses = entries.filter((e) => e.type === 'Expense');
  if (expenses.length < 5) {
    return { average: 0, threshold: 0, entries: [] };
  }
  const totalP = expenses.reduce((sum, e) => sum + toPaise(e.amount), 0);
  const average = fromPaise(totalP) / expenses.length;
  const threshold = round2(average * highExpenseFactor);
  const flagged = expenses.filter((e) => e.amount > threshold);
  return { average: round2(average), threshold, entries: flagged };
}

/** Compute all active family alerts */
export function computeAlerts(
  data: AppData,
  referenceDateISO = getTodayISO()
): AlertItem[] {
  const alerts: AlertItem[] = [];
  const { settings, accounts, categories, members, entries, budgets } = data;

  // 1. Budgets exceeded this month
  const refYear = Number(referenceDateISO.slice(0, 4));
  const refMonthIdx = Number(referenceDateISO.slice(5, 7)) - 1;
  const refMonthName = MONTH_NAMES[refMonthIdx];
  const thisMonthBudgets = budgets.filter(
    (b) => b.year === refYear && b.month === refMonthName
  );
  const budgetStatuses = computeBudgetStatuses(thisMonthBudgets, entries, settings);
  for (const row of budgetStatuses) {
    if (row.status === 'Over Budget') {
      alerts.push({
        id: `alert-budget-${row.budget.id}`,
        kind: 'budget',
        severity: 'danger',
        title: `${row.budget.category} budget exceeded`,
        detail: `Spent ${row.usedPercent}% (${row.actual.toLocaleString('en-IN')} of ${row.budget.amount.toLocaleString('en-IN')}) in ${refMonthName} ${refYear}.`,
        targetScreen: 'budget',
      });
    }
  }

  // 2. Accounts below low-balance or negative (ignore Credit Card & Fund)
  for (const acc of accounts) {
    if (acc.status === 'Inactive') continue;
    if (acc.type === 'Credit Card' || acc.type === 'Fund') continue;
    const bal = computeAccountBalance(acc, entries, settings);
    if (bal < 0) {
      alerts.push({
        id: `alert-neg-${acc.id}`,
        kind: 'negative-balance',
        severity: 'danger',
        title: `${acc.name} has a negative balance`,
        detail: `Current balance is -₹${Math.abs(bal).toLocaleString('en-IN')}.`,
        targetScreen: 'accounts',
      });
    } else if (bal < settings.lowBalance) {
      alerts.push({
        id: `alert-low-${acc.id}`,
        kind: 'low-balance',
        severity: 'warning',
        title: `${acc.name} is below low-balance threshold`,
        detail: `Balance ₹${bal.toLocaleString('en-IN')} is below ₹${settings.lowBalance.toLocaleString('en-IN')}.`,
        targetScreen: 'accounts',
      });
    }
  }

  // 3. Possible duplicates
  const dupes = findDuplicates(entries);
  if (dupes.length > 0) {
    alerts.push({
      id: 'alert-duplicates',
      kind: 'duplicate',
      severity: 'warning',
      title: `${dupes.length} possible duplicate entries found`,
      detail: `Review entries sharing the same date, amount, account, and category (${dupes
        .slice(0, 3)
        .map((d) => d.id)
        .join(', ')}).`,
      targetScreen: 'entries',
    });
  }

  // 4. Entries with invalid data
  for (const e of entries) {
    const v = validateEntry(e, { accounts, categories, members, settings });
    if (v !== 'OK') {
      alerts.push({
        id: `alert-invalid-${e.id}`,
        kind: 'invalid',
        severity: 'danger',
        title: `Entry ${e.id} has invalid data`,
        detail: v,
        targetScreen: 'entries',
        entryId: e.id,
      });
    }
  }

  // 5. Unusually high expenses
  const high = findHighExpenses(entries, settings.highExpenseFactor);
  for (const e of high.entries) {
    alerts.push({
      id: `alert-high-${e.id}`,
      kind: 'high-expense',
      severity: 'warning',
      title: `Unusually high expense (${e.id})`,
      detail: `${e.description || e.category} (₹${e.amount.toLocaleString('en-IN')}) exceeds ${settings.highExpenseFactor}× average (₹${high.average.toLocaleString('en-IN')}).`,
      targetScreen: 'entries',
      entryId: e.id,
    });
  }

  return alerts;
}

/** Month-by-month Income, Expense, Balance, Savings %, Running Balance, Budget, Fund for a FY */
export interface MonthlySeriesPoint {
  year: number;
  monthIndex: number;
  monthName: string;
  label: string;
  income: number;
  expenses: number;
  balance: number;
  savingsPercent: number;
  runningBalance: number;
  budget: number;
  setAside: number;
  spentFromFund: number;
}

export function computeMonthlySeries(
  entries: Entry[],
  budgets: Budget[],
  fyLabel: string,
  settings: Pick<Settings, 'yearStartMonth' | 'setAsideFundAccount' | 'shareOptions'>,
  memberFilter = 'All',
  accountFilter = 'All',
  categoryFilter = 'All',
  referenceDateISO = getTodayISO()
): MonthlySeriesPoint[] {
  const fyStartYear =
    fyLabel && fyLabel !== 'All'
      ? Number(fyLabel.slice(0, 4))
      : getFinancialYearStart(referenceDateISO, settings.yearStartMonth);

  const months = getFinancialYearMonths(fyStartYear, settings.yearStartMonth);
  let runningPaise = 0;

  return months.map((m) => {
    const prefix = `${m.year}-${pad2(m.monthNumber)}`;
    let incP = 0;
    let expP = 0;
    let saP = 0;
    let fundSpentP = 0;

    for (const e of entries) {
      if (!e.date.startsWith(prefix)) continue;

      if (accountFilter !== 'All' && e.account !== accountFilter) continue;
      if (categoryFilter !== 'All' && e.category !== categoryFilter) continue;

      if (e.type === 'Income') {
        if (memberFilter !== 'All' && e.paidOrEarnedBy !== memberFilter) continue;
        incP += toPaise(e.amount);
        saP += toPaise(computeSetAsideAmount(e, settings));
      } else if (e.type === 'Expense') {
        if (memberFilter !== 'All' && e.spentFor !== memberFilter) continue;
        expP += toPaise(e.amount);
        if (e.account === settings.setAsideFundAccount) {
          fundSpentP += toPaise(e.amount);
        }
      }
    }

    let budgetP = 0;
    for (const b of budgets) {
      if (b.year === m.year && b.month === m.monthName) {
        if (categoryFilter !== 'All' && b.category !== categoryFilter) continue;
        budgetP += toPaise(b.amount);
      }
    }

    const balP = incP - expP;
    runningPaise += balP;
    const savingsPercent = incP > 0 ? Math.round((balP / incP) * 1000) / 10 : 0;

    return {
      year: m.year,
      monthIndex: m.monthIndex,
      monthName: m.monthName,
      label: m.shortLabel,
      income: fromPaise(incP),
      expenses: fromPaise(expP),
      balance: fromPaise(balP),
      savingsPercent,
      runningBalance: fromPaise(runningPaise),
      budget: fromPaise(budgetP),
      setAside: fromPaise(saP),
      spentFromFund: fromPaise(fundSpentP),
    };
  });
}

/** Category breakdown sorted descending */
export function computeCategoryBreakdown(
  entries: Entry[],
  type: 'Expense' | 'Income' = 'Expense'
): Array<{ category: string; amount: number; count: number; percent: number }> {
  const map = new Map<string, { paise: number; count: number }>();
  let totalP = 0;

  for (const e of entries) {
    if (e.type !== type) continue;
    const p = toPaise(e.amount);
    totalP += p;
    const cur = map.get(e.category) ?? { paise: 0, count: 0 };
    cur.paise += p;
    cur.count += 1;
    map.set(e.category, cur);
  }

  return Array.from(map.entries())
    .map(([category, v]) => ({
      category,
      amount: fromPaise(v.paise),
      count: v.count,
      percent: totalP > 0 ? Math.round((v.paise / totalP) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.amount - a.amount);
}

/** Spending by member (spentFor) and Who Paid (paidOrEarnedBy) and Earned by */
export function computeMemberSnapshot(
  members: Member[],
  entries: Entry[]
): Array<{
  name: string;
  spentFor: number;
  paidBy: number;
  earnedBy: number;
}> {
  const names = ['Whole Family', ...members.map((m) => m.name)];
  const map = new Map<string, { spentFor: number; paidBy: number; earnedBy: number }>();
  for (const n of names) {
    map.set(n, { spentFor: 0, paidBy: 0, earnedBy: 0 });
  }

  for (const e of entries) {
    const p = toPaise(e.amount);
    if (e.type === 'Expense') {
      const sf = map.get(e.spentFor) ?? { spentFor: 0, paidBy: 0, earnedBy: 0 };
      sf.spentFor += p;
      map.set(e.spentFor, sf);

      const pb = map.get(e.paidOrEarnedBy) ?? { spentFor: 0, paidBy: 0, earnedBy: 0 };
      pb.paidBy += p;
      map.set(e.paidOrEarnedBy, pb);
    } else if (e.type === 'Income') {
      const eb = map.get(e.paidOrEarnedBy) ?? { spentFor: 0, paidBy: 0, earnedBy: 0 };
      eb.earnedBy += p;
      map.set(e.paidOrEarnedBy, eb);
    }
  }

  return Array.from(map.entries()).map(([name, v]) => ({
    name,
    spentFor: fromPaise(v.spentFor),
    paidBy: fromPaise(v.paidBy),
    earnedBy: fromPaise(v.earnedBy),
  }));
}

/** Who spent on what matrix: rows = expense categories with spend > 0, columns = Whole Family + members */
export function computeCategoryMemberMatrix(
  members: Member[],
  entries: Entry[]
): {
  columns: string[];
  rows: Array<{ category: string; values: Record<string, number>; total: number }>;
  columnTotals: Record<string, number>;
  grandTotal: number;
} {
  const columns = ['Whole Family', ...members.map((m) => m.name)];
  const catMap = new Map<string, Record<string, number>>();
  const colTotalsP: Record<string, number> = {};
  for (const col of columns) colTotalsP[col] = 0;
  let grandTotalP = 0;

  for (const e of entries) {
    if (e.type !== 'Expense') continue;
    const p = toPaise(e.amount);
    const col = e.spentFor || 'Whole Family';
    if (!catMap.has(e.category)) {
      const init: Record<string, number> = {};
      for (const c of columns) init[c] = 0;
      catMap.set(e.category, init);
    }
    const rowObj = catMap.get(e.category)!;
    rowObj[col] = (rowObj[col] ?? 0) + p;
    colTotalsP[col] = (colTotalsP[col] ?? 0) + p;
    grandTotalP += p;
  }

  const rows = Array.from(catMap.entries())
    .map(([category, valsP]) => {
      const values: Record<string, number> = {};
      let rowTotalP = 0;
      for (const c of columns) {
        const p = valsP[c] ?? 0;
        values[c] = fromPaise(p);
        rowTotalP += p;
      }
      return { category, values, total: fromPaise(rowTotalP) };
    })
    .sort((a, b) => b.total - a.total);

  const columnTotals: Record<string, number> = {};
  for (const c of columns) columnTotals[c] = fromPaise(colTotalsP[c] ?? 0);

  return {
    columns,
    rows,
    columnTotals,
    grandTotal: fromPaise(grandTotalP),
  };
}

/** Generate next Entry ID (E-00001, highest + 1) */
export function getNextEntryId(entries: Entry[]): string {
  let maxNum = 0;
  for (const e of entries) {
    const match = /^E-(\d+)$/.exec(e.id || '');
    if (match) {
      const n = Number(match[1]);
      if (n > maxNum) maxNum = n;
    }
  }
  return `E-${String(maxNum + 1).padStart(5, '0')}`;
}

export function getCategoryUsageCount(entries: Entry[], categoryName: string): number {
  let count = 0;
  for (const e of entries) {
    if (e.category === categoryName) count++;
  }
  return count;
}

export function getAccountUsageCount(entries: Entry[], accountName: string): number {
  let count = 0;
  for (const e of entries) {
    if (e.account === accountName || e.toAccount === accountName) count++;
  }
  return count;
}

/** Week-by-week breakdown inside a single calendar month (Weeks 1..5) */
export function computeWeeklyBreakdown(
  entries: Entry[],
  year: number,
  monthNumber: number
): Array<{ week: string; range: string; income: number; expenses: number; balance: number; count: number }> {
  const daysInMonth = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const buckets = [
    { label: 'Week 1', start: 1, end: 7 },
    { label: 'Week 2', start: 8, end: 14 },
    { label: 'Week 3', start: 15, end: 21 },
    { label: 'Week 4', start: 22, end: 28 },
    ...(daysInMonth > 28 ? [{ label: 'Week 5', start: 29, end: daysInMonth }] : []),
  ];

  const prefix = `${year}-${pad2(monthNumber)}-`;
  return buckets.map((b) => {
    let incP = 0;
    let expP = 0;
    let count = 0;
    for (const e of entries) {
      if (!e.date.startsWith(prefix)) continue;
      const day = Number(e.date.slice(8, 10));
      if (day < b.start || day > b.end) continue;
      if (e.type === 'Income') {
        incP += toPaise(e.amount);
        count++;
      } else if (e.type === 'Expense') {
        expP += toPaise(e.amount);
        count++;
      }
    }
    return {
      week: b.label,
      range: `${pad2(b.start)}–${pad2(b.end)}`,
      income: fromPaise(incP),
      expenses: fromPaise(expP),
      balance: fromPaise(incP - expP),
      count,
    };
  });
}

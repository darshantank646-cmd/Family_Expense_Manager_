export type Status = 'Active' | 'Inactive';

export type AccountType =
  | 'Cash'
  | 'Bank'
  | 'Savings'
  | 'Wallet'
  | 'Credit Card'
  | 'Fund'
  | 'Other';

export type CategoryType = 'Income' | 'Expense';

export type EntryType = 'Income' | 'Expense' | 'Transfer';

export type BudgetHealth = 'Under Budget' | 'Near Budget' | 'Over Budget';

export interface Member {
  id: string;
  name: string;
  relation: string;
  status: Status;
}

export interface Account {
  id: string;
  name: string;
  type: AccountType;
  owner: string; // 'Family' or member name
  openingBalance: number;
  status: Status;
}

export interface Category {
  id: string;
  type: CategoryType;
  name: string;
  status: Status;
  /** Reserved for v2 category icons */
  icon?: string;
  /** Optional user-managed subcategories shown side-by-side in the category picker */
  subCategories?: string[];
}

export interface Entry {
  id: string; // Format: E-00001
  date: string; // ISO YYYY-MM-DD
  type: EntryType;
  category: string; // 'Transfer' for Transfer entries
  description: string;
  amount: number; // > 0
  paidOrEarnedBy: string; // Member name
  spentFor: string; // Member name or 'Whole Family' (required for Expense only)
  account: string; // Account name
  toAccount: string; // Account name (Transfer only)
  notes: string;
  setAside: string; // Share option label or custom percent string (Income only)
  setAsideAmount: number; // Calculated and stored
  /** Reserved for v2 hooks */
  subCategory?: string;
  receiptAttachmentId?: string;
  recurringRuleId?: string;
}

export interface Budget {
  id: string;
  year: number;
  month: string; // Full month name e.g. 'November'
  category: string;
  amount: number;
}

export interface ShareOption {
  label: string;
  percent: number;
}

export interface Settings {
  familyName: string;
  yearStartMonth: number; // 1..12, default 4 (April)
  warnThreshold: number; // 0..1, default 0.8 (80%)
  lowBalance: number; // default 500
  highExpenseFactor: number; // default 3
  setAsideFundAccount: string; // default 'Ghanshyam Maharaj'
  shareOptions: ShareOption[];
}

export interface AppData {
  version: number;
  settings: Settings;
  members: Member[];
  accounts: Account[];
  categories: Category[];
  entries: Entry[];
  budgets: Budget[];
}

export interface DashboardFilter {
  fy: string; // 'All' or e.g. '2026-27'
  month: string; // 'All' or 'January'..'December'
  member: string; // 'All' | 'Whole Family' | member name
  account: string; // 'All' | account name
  category: string; // 'All' | category name
}

export type ScreenId =
  | 'dashboard'
  | 'entries'
  | 'calendar'
  | 'monthly'
  | 'members'
  | 'member-view'
  | 'shares'
  | 'accounts'
  | 'budget'
  | 'categories'
  | 'settings';

export interface AlertItem {
  id: string;
  kind: 'budget' | 'low-balance' | 'negative-balance' | 'duplicate' | 'invalid' | 'high-expense';
  severity: 'warning' | 'danger';
  title: string;
  detail: string;
  targetScreen?: ScreenId;
  entryId?: string;
}

export interface BudgetStatusRow {
  budget: Budget;
  actual: number;
  remaining: number;
  usedRatio: number;
  usedPercent: number;
  status: BudgetHealth;
}

export interface MemberShareRow {
  member: string;
  incomePeriod: number;
  setAsidePeriod: number;
  percentOfIncome: number;
  setAsideAllTime: number;
  spentFromFundPeriod: number;
  spentFromFundAllTime: number;
  stillToGive: number;
}

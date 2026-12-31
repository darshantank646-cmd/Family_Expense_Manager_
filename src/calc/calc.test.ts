import assert from 'node:assert/strict';
import { createSampleData } from '../data/seed';
import {
  computeAllAccountBalances,
  computeAlerts,
  computeBudgetRemaining,
  computeBudgetStatuses,
  computeFundSummary,
  computeMemberShares,
  computeSetAsideAmount,
  computeTotals,
  filterEntries,
  findDuplicates,
  findHighExpenses,
  getDateRangeForFilter,
  getFinancialYearLabel,
  getFinancialYearStart,
  getNextEntryId,
  parseSetAsidePercent,
  validateEntry,
} from './calc';
import { formatDateDMY, formatINR } from './format';

function runTests() {
  const data = createSampleData();
  const { settings, accounts, categories, members, entries, budgets } = data;

  // 1. Sample data acceptance test (Year 2026-27, Month All) — matches ref_expected_results.json
  const filtered = filterEntries(entries, { fy: '2026-27', month: 'All' }, settings.yearStartMonth);
  const totals = computeTotals(filtered, 25);

  assert.equal(totals.income, 63000, 'Total income should be 63,000');
  assert.equal(totals.expenses, 11450, 'Total expenses should be 11,450');
  assert.equal(totals.balance, 51550, 'Balance should be 51,550');
  assert.equal(totals.savingsPercent, 81.8, 'Savings % should be 81.8');
  assert.equal(totals.topCategory?.category, 'Grocery', 'Top category should be Grocery');
  assert.equal(totals.topCategory?.amount, 3200, 'Top category amount should be 3,200');
  assert.equal(totals.largestExpense, 3200, 'Largest expense should be 3,200');
  assert.equal(totals.wholeFamilySpending, 7850, 'Whole-family spending should be 7,850');

  // 2. Account balances (Section 4.1, 4.2, 4.3, 4.4)
  const balances = computeAllAccountBalances(accounts, entries, settings);
  assert.equal(balances.byName['Cash'], 3200, 'Cash balance should be 3,200');
  assert.equal(balances.byName['Bank Account'], 97450, 'Bank Account balance should be 97,450');
  assert.equal(balances.byName['Savings Account'], 100000, 'Savings Account balance should be 1,00,000');
  assert.equal(balances.byName['UPI Wallet'], 500, 'UPI Wallet balance should be 500');
  assert.equal(balances.byName['Credit Card'], 0, 'Credit Card balance should be 0');
  assert.equal(balances.byName['Ghanshyam Maharaj'], 4400, 'Fund balance should be 4,400');
  assert.equal(balances.total, 205550, 'All accounts total should be 2,05,550');

  // 3. Fund & Shares (Section 4.4)
  const fund = computeFundSummary(entries, filtered, accounts, settings);
  assert.equal(fund.setAsidePeriod, 5400, 'Fund set aside should be 5,400');
  assert.equal(fund.spentFromFundPeriod, 1000, 'Fund spent should be 1,000');
  assert.equal(fund.fundBalanceNow, 4400, 'Fund balance should be 4,400');

  const range = getDateRangeForFilter('2026-27', 'All', settings.yearStartMonth);
  const memberShares = computeMemberShares(members, entries, range, settings);
  const m1Share = memberShares.find((m) => m.member === 'Member 1');
  const m2Share = memberShares.find((m) => m.member === 'Member 2');
  assert.equal(m1Share?.stillToGive, 3500, 'Member 1 still to give should be 3,500');
  assert.equal(m2Share?.stillToGive, 900, 'Member 2 still to give should be 900');

  // 4. Budgets & remaining
  const budgetStatuses = computeBudgetStatuses(budgets, entries, settings, {
    fy: '2026-27',
    month: 'All',
  });
  assert.equal(budgetStatuses.length, 4);
  assert.equal(computeBudgetRemaining(budgetStatuses), 4950, 'Budget remaining should be 4,950');
  for (const row of budgetStatuses) {
    assert.equal(row.status, 'Under Budget', `${row.budget.category} should be Under Budget`);
  }

  // 5. Validation, Duplicates, High Expenses, Alerts
  for (const e of entries) {
    const res = validateEntry(e, { accounts, categories, members, settings });
    assert.equal(res, 'OK', `Entry ${e.id} should be valid, got: ${res}`);
  }
  assert.equal(findDuplicates(entries).length, 0, 'No duplicates in sample data');
  assert.equal(findHighExpenses(entries, settings.highExpenseFactor).entries.length, 0, 'No high expenses in sample data');
  assert.equal(computeAlerts(data, '2026-11-25').length, 0, 'No alerts in sample data');

  // 6. Edge-case unit tests for Set-Aside, Custom %, Cap at 100%, Fund Account Restriction
  assert.equal(parseSetAsidePercent('7%', settings.shareOptions), 7);
  assert.equal(parseSetAsidePercent('150%', settings.shareOptions), 100);
  assert.equal(parseSetAsidePercent('invalid text', settings.shareOptions), null);
  assert.equal(
    computeSetAsideAmount(
      { type: 'Income', amount: 10000, account: 'Bank Account', setAside: '7%' },
      settings
    ),
    700
  );
  assert.equal(
    computeSetAsideAmount(
      { type: 'Income', amount: 10000, account: 'Ghanshyam Maharaj', setAside: '10%' },
      settings
    ),
    0,
    'Income received in fund account cannot be set aside'
  );
  assert.notEqual(
    validateEntry(
      {
        date: '2026-11-10',
        type: 'Income',
        category: 'Salary',
        amount: 5000,
        paidOrEarnedBy: 'Member 1',
        account: 'Ghanshyam Maharaj',
        setAside: '10%',
      },
      { accounts, categories, members, settings }
    ),
    'OK'
  );

  // 7. Member filter attribution (Section 4.5)
  const m1Filtered = filterEntries(entries, { fy: '2026-27', month: 'All', member: 'Member 1' }, 4);
  const m1Totals = computeTotals(m1Filtered);
  assert.equal(m1Totals.income, 45000, 'Member 1 income attributed by paidOrEarnedBy');
  assert.equal(m1Totals.expenses, 0, 'No expenses had spentFor === Member 1');

  const m3Filtered = filterEntries(entries, { fy: '2026-27', month: 'All', member: 'Member 3' }, 4);
  assert.equal(computeTotals(m3Filtered).expenses, 500, 'Member 3 expense attributed by spentFor');

  // 8. Financial year & formatting
  assert.equal(getFinancialYearLabel(getFinancialYearStart('2026-03-31', 4), 4), '2025-26');
  assert.equal(getFinancialYearLabel(getFinancialYearStart('2026-04-01', 4), 4), '2026-27');
  assert.equal(formatINR(1234567), '₹12,34,567');
  assert.equal(formatINR(-100000), '-₹1,00,000');
  assert.equal(formatDateDMY('2026-11-01'), '01-11-2026');
  assert.equal(getNextEntryId(entries), 'E-00013');

  console.log('All Family Expense Manager calculation unit tests passed (25+ assertions)!');
}

runTests();

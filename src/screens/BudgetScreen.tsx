import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, PieChart, Plus, Trash2 } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Budget } from '../types';
import {
  computeBudgetRemaining,
  computeBudgetStatuses,
  getFinancialYearMonths,
  getFinancialYearStart,
} from '../calc/calc';
import {
  formatCompactINR,
  formatINR,
  fromPaise,
  getTodayISO,
  MONTH_NAMES,
  pad2,
  toPaise,
} from '../calc/format';
import { resolveCategoryIcon } from '../data/icons';
import { useAppStore } from '../store/AppStore';
import { AnimatedNumber } from '../components/AnimatedNumber';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState } from '../components/EmptyState';
import { InfoTooltip } from '../components/InfoTooltip';
import { ItemIcon } from '../components/ItemIcon';
import { ProgressRing } from '../components/ProgressRing';
import { ScreenHeader } from '../components/ScreenHeader';

export function BudgetScreen() {
  const { data, filter, availableFYs, upsertBudget, deleteBudget, showToast, isDark } =
    useAppStore();

  const [selectedFY, setSelectedFY] = useState(() =>
    filter.fy === 'All' ? availableFYs[0] || '2026-27' : filter.fy
  );
  const [selectedMonth, setSelectedMonth] = useState('All');

  const fyStartYear = useMemo(() => {
    const y = Number((selectedFY || '').slice(0, 4));
    return Number.isFinite(y) && y > 1900
      ? y
      : getFinancialYearStart(getTodayISO(), data.settings.yearStartMonth);
  }, [selectedFY, data.settings.yearStartMonth]);

  const fyMonths = useMemo(
    () => getFinancialYearMonths(fyStartYear, data.settings.yearStartMonth),
    [fyStartYear, data.settings.yearStartMonth]
  );

  const expenseCategories = useMemo(
    () => data.categories.filter((c) => c.type === 'Expense' && c.status === 'Active'),
    [data.categories]
  );

  // Add/Edit Budget form
  const defaultFormMonth = selectedMonth !== 'All' ? selectedMonth : 'November';
  const [formMonth, setFormMonth] = useState(defaultFormMonth);
  const [formCategory, setFormCategory] = useState(expenseCategories[0]?.name || 'Grocery');
  const [formAmount, setFormAmount] = useState('');
  const [budgetToDelete, setBudgetToDelete] = useState<Budget | null>(null);

  // Category panel inspector
  const [inspectCategory, setInspectCategory] = useState(
    () => data.budgets[0]?.category || expenseCategories[0]?.name || 'Grocery'
  );

  const budgetRows = useMemo(
    () =>
      computeBudgetStatuses(data.budgets, data.entries, data.settings, {
        fy: selectedFY,
        month: selectedFY === 'All' ? 'All' : selectedMonth,
      }),
    [data.budgets, data.entries, data.settings, selectedFY, selectedMonth]
  );

  const summary = useMemo(() => {
    let budgetedP = 0;
    let actualP = 0;
    let overCount = 0;
    let nearCount = 0;
    for (const r of budgetRows) {
      budgetedP += toPaise(r.budget.amount);
      actualP += toPaise(r.actual);
      if (r.status === 'Over Budget') overCount++;
      else if (r.status === 'Near Budget') nearCount++;
    }
    const usedPercent = budgetedP > 0 ? (actualP / budgetedP) * 100 : 0;
    return {
      budgeted: fromPaise(budgetedP),
      actual: fromPaise(actualP),
      remaining: computeBudgetRemaining(budgetRows),
      usedPercent,
      overCount,
      nearCount,
    };
  }, [budgetRows]);

  const categoryPanelSeries = useMemo(() => {
    return fyMonths.map((m) => {
      const prefix = `${m.year}-${pad2(m.monthNumber)}`;
      const budgetObj = data.budgets.find(
        (b) => b.year === m.year && b.month === m.monthName && b.category === inspectCategory
      );
      let actualP = 0;
      for (const e of data.entries) {
        if (
          e.type === 'Expense' &&
          e.category === inspectCategory &&
          e.date.startsWith(prefix)
        ) {
          actualP += toPaise(e.amount);
        }
      }
      return {
        label: m.shortLabel,
        budget: budgetObj ? budgetObj.amount : 0,
        actual: fromPaise(actualP),
      };
    });
  }, [fyMonths, data.budgets, data.entries, inspectCategory]);

  const handleSaveBudget = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(formAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      showToast('Enter a budget amount greater than zero', 'danger');
      return;
    }
    const mIdx = MONTH_NAMES.indexOf(formMonth as (typeof MONTH_NAMES)[number]);
    const mNum = mIdx + 1;
    const calYear = mNum < data.settings.yearStartMonth ? fyStartYear + 1 : fyStartYear;

    upsertBudget({
      year: calYear,
      month: formMonth,
      category: formCategory,
      amount: amt,
    });
    setFormAmount('');
    showToast(`Budget saved for ${formCategory} (${formMonth} ${calYear})`, 'success');
  };

  const chartGridColor = isDark ? '#1E3254' : '#E2E8F0';
  const chartTickColor = isDark ? '#94A3B8' : '#64748B';
  const chartTooltipStyle = {
    borderRadius: 14,
    border: isDark ? '1px solid #1E3254' : '1px solid #DBEAFE',
    backgroundColor: isDark ? '#111C33' : '#FFFFFF',
    color: isDark ? '#E2E8F0' : '#0F172A',
    fontSize: 13,
  };

  const ringColor =
    summary.usedPercent > 100
      ? '#FCA5A5'
      : summary.usedPercent >= data.settings.warnThreshold * 100
      ? '#FDE68A'
      : '#FFFFFF';

  return (
    <div className="space-y-5">
      <ScreenHeader
        variant="budget"
        title="Budget"
        subtitle="Plan monthly limits & stay on track"
        summaryLabel={summary.remaining >= 0 ? 'Budget left' : 'Over budget by'}
        summaryValue={
          <AnimatedNumber value={Math.abs(summary.remaining)} format="inr" />
        }
        compactValue={formatINR(summary.remaining)}
        summaryCaption={
          summary.budgeted > 0
            ? `Spent ${formatINR(summary.actual)} of ${formatINR(summary.budgeted)}`
            : 'Set a monthly target below to start tracking'
        }
        summaryRight={
          <ProgressRing
            percent={summary.usedPercent}
            size={68}
            strokeWidth={6}
            color={ringColor}
            trackColor="rgba(255,255,255,0.22)"
            label={`${Math.round(summary.usedPercent)}%`}
            sublabel="used"
            textClassName="text-sm font-bold text-white"
            sublabelClassName="text-[10px] text-sky-100"
          />
        }
        bottomContent={
          <div className="flex flex-wrap items-center gap-2">
            <select
              id="bud-fy"
              aria-label="Financial Year"
              value={selectedFY}
              onChange={(e) => {
                setSelectedFY(e.target.value);
                if (e.target.value === 'All') setSelectedMonth('All');
              }}
              className="min-h-[44px] rounded-full border border-white/25 bg-white/15 hover:bg-white/20 backdrop-blur-xs px-4 py-1.5 text-sm font-semibold text-white focus:outline-none focus:ring-2 focus:ring-white/60"
            >
              <option value="All" className="text-slate-900">
                All Years
              </option>
              {availableFYs.map((fy) => (
                <option key={fy} value={fy} className="text-slate-900">
                  FY {fy}
                </option>
              ))}
            </select>

            <select
              id="bud-month"
              aria-label="Month"
              value={selectedFY === 'All' ? 'All' : selectedMonth}
              disabled={selectedFY === 'All'}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="min-h-[44px] rounded-full border border-white/25 bg-white/15 hover:bg-white/20 backdrop-blur-xs px-4 py-1.5 text-sm font-semibold text-white disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-white/60"
            >
              <option value="All" className="text-slate-900">
                All Months
              </option>
              {MONTH_NAMES.map((m) => (
                <option key={m} value={m} className="text-slate-900">
                  {m}
                </option>
              ))}
            </select>
          </div>
        }
      />

      <div className="px-4 sm:px-6 lg:px-0 space-y-5">
        {/* Summary KPIs */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="card-surface p-4">
            <div className="text-sm font-medium text-[#64748B] dark:text-slate-400">
              Total planned
            </div>
            <div className="mt-1.5 text-xl sm:text-2xl font-bold font-mono tabular-nums text-[#0F172A] dark:text-[#E2E8F0]">
              {formatINR(summary.budgeted)}
            </div>
          </div>

          <div className="card-surface p-4">
            <div className="text-sm font-medium text-[#64748B] dark:text-slate-400">
              Money out
            </div>
            <div className="mt-1.5 text-xl sm:text-2xl font-bold font-mono tabular-nums text-[#DC2626] dark:text-red-400">
              {formatINR(summary.actual)}
            </div>
          </div>

          <div className="card-surface p-4">
            <div className="text-sm font-medium text-[#64748B] dark:text-slate-400">
              Left to spend
            </div>
            <div
              className={`mt-1.5 text-xl sm:text-2xl font-bold font-mono tabular-nums ${
                summary.remaining >= 0
                  ? 'text-[#16A34A] dark:text-emerald-400'
                  : 'text-[#DC2626] dark:text-red-400'
              }`}
            >
              {formatINR(summary.remaining)}
            </div>
          </div>

          <div className="card-surface p-4">
            <div className="flex items-center justify-between gap-1">
              <span className="text-sm font-medium text-[#64748B] dark:text-slate-400">
                Alerts
              </span>
              <InfoTooltip
                label="About budget alerts"
                text={`A category turns amber when you reach ${Math.round(
                  data.settings.warnThreshold * 100
                )}% of its budget, and red if it goes over 100%.`}
              />
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2 text-sm font-bold tabular-nums">
              <span className="text-[#DC2626] dark:text-red-400">{summary.overCount} Over</span>
              <span className="text-slate-300 dark:text-slate-600">·</span>
              <span className="text-amber-600 dark:text-amber-400">{summary.nearCount} Near</span>
            </div>
            <div className="mt-1 text-xs text-[#64748B] dark:text-slate-400">
              Warn at {Math.round(data.settings.warnThreshold * 100)}%
            </div>
          </div>
        </section>

        {/* Set / Update Budget Form */}
        <section className="card-surface p-5">
          <h2 className="font-heading text-base font-bold text-[#0F172A] dark:text-[#E2E8F0]">
            Set Monthly Limit (FY{' '}
            {selectedFY === 'All' ? availableFYs[0] || '2026-27' : selectedFY})
          </h2>
          <p className="text-sm text-[#64748B] dark:text-slate-400 mt-0.5">
            Pick a month and category to add or update its spending limit.
          </p>

          <form onSubmit={handleSaveBudget} className="mt-4 grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label
                htmlFor="bf-month"
                className="block text-xs font-semibold text-[#64748B] dark:text-slate-400 mb-1"
              >
                Month
              </label>
              <select
                id="bf-month"
                value={formMonth}
                onChange={(e) => setFormMonth(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm text-[#0F172A] dark:text-[#E2E8F0] focus:border-[#0284C7] focus:outline-none"
              >
                {fyMonths.map((m) => (
                  <option key={m.monthName} value={m.monthName}>
                    {m.monthName} {m.year}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="bf-cat"
                className="block text-xs font-semibold text-[#64748B] dark:text-slate-400 mb-1"
              >
                Expense Category
              </label>
              <select
                id="bf-cat"
                value={formCategory}
                onChange={(e) => setFormCategory(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm text-[#0F172A] dark:text-[#E2E8F0] focus:border-[#0284C7] focus:outline-none"
              >
                {expenseCategories.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="bf-amt"
                className="block text-xs font-semibold text-[#64748B] dark:text-slate-400 mb-1"
              >
                Budget Amount (₹)
              </label>
              <input
                id="bf-amt"
                type="number"
                inputMode="decimal"
                step="1"
                min="1"
                placeholder="e.g. 5000"
                value={formAmount}
                onChange={(e) => setFormAmount(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3.5 py-2 text-sm font-mono tabular-nums text-[#0F172A] dark:text-[#E2E8F0] focus:border-[#0284C7] focus:outline-none"
              />
            </div>

            <div className="flex items-end">
              <button
                type="submit"
                className="w-full min-h-[44px] px-5 rounded-full bg-gradient-to-r from-[#0284C7] to-[#0EA5E9] text-white text-sm font-semibold shadow-sm hover:brightness-105 pressable inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                Save Budget
              </button>
            </div>
          </form>
        </section>

        {/* Budget List */}
        <section className="card-surface p-5">
          <h2 className="font-heading text-base font-bold text-[#0F172A] dark:text-[#E2E8F0]">
            Monthly Budgets
          </h2>

          {budgetRows.length === 0 ? (
            <EmptyState
              illustration="budget"
              icon={PieChart}
              title="No budgets for this period"
              description="Add a monthly category limit above to see how your actual spending compares."
            />
          ) : (
            <div className="mt-4 divide-y divide-[#DBEAFE]/80 dark:divide-slate-800">
              {budgetRows.map((row) => {
                const isOver = row.status === 'Over Budget';
                const isNear = row.status === 'Near Budget';
                const barColor = isOver
                  ? 'bg-[#DC2626]'
                  : isNear
                  ? 'bg-[#F59E0B]'
                  : 'bg-[#16A34A]';
                const statusTextColor = isOver
                  ? 'text-[#DC2626] dark:text-red-400'
                  : isNear
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-[#16A34A] dark:text-emerald-400';
                const CatIcon = resolveCategoryIcon(
                  row.budget.category,
                  data.categories,
                  'Expense'
                );

                return (
                  <div key={row.budget.id} className="py-4 first:pt-2 last:pb-1 space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <ItemIcon icon={CatIcon} tone="expense" />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-x-2">
                            <button
                              type="button"
                              onClick={() => setInspectCategory(row.budget.category)}
                              className="text-sm font-bold text-[#0F172A] dark:text-[#E2E8F0] hover:text-[#0284C7] dark:hover:text-[#38BDF8] text-left"
                            >
                              {row.budget.category}
                            </button>
                            <span className="text-xs text-[#64748B] dark:text-slate-400">
                              {row.budget.month} {row.budget.year}
                            </span>
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs font-mono tabular-nums text-[#64748B] dark:text-slate-400">
                            <span>Spent {formatINR(row.actual)}</span>
                            <span className="text-slate-300 dark:text-slate-600">/</span>
                            <span>Limit {formatINR(row.budget.amount)}</span>
                            <span className="text-slate-300 dark:text-slate-600">·</span>
                            <span
                              className={
                                row.remaining >= 0
                                  ? 'text-[#0F172A] dark:text-[#E2E8F0] font-semibold'
                                  : 'text-[#DC2626] dark:text-red-400 font-semibold'
                              }
                            >
                              {row.remaining >= 0
                                ? `${formatINR(row.remaining)} left`
                                : `${formatINR(Math.abs(row.remaining))} over`}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        <div className="text-right">
                          <div
                            className={`text-sm font-bold font-mono tabular-nums ${statusTextColor}`}
                          >
                            {row.usedPercent.toFixed(1)}%
                          </div>
                          <div
                            className={`inline-flex items-center gap-1 text-xs font-semibold ${statusTextColor}`}
                          >
                            {isOver || isNear ? (
                              <AlertTriangle className="h-3.5 w-3.5" />
                            ) : (
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            )}
                            <span>{row.status}</span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setBudgetToDelete(row.budget)}
                          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-slate-400 hover:text-[#DC2626] hover:bg-red-50 dark:hover:bg-red-950/50 pressable"
                          aria-label={`Delete budget for ${row.budget.category}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <div className="h-2.5 w-full rounded-full bg-[#E0F2FE]/70 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${barColor}`}
                        style={{ width: `${Math.min(100, Math.max(0, row.usedPercent))}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Category Panel for Chosen Year */}
        <section className="card-surface p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-heading text-base font-bold text-[#0F172A] dark:text-[#E2E8F0]">
                Category Panel · FY{' '}
                {selectedFY === 'All' ? availableFYs[0] || '2026-27' : selectedFY}
              </h2>
              <p className="text-sm text-[#64748B] dark:text-slate-400 mt-0.5">
                Compare monthly limit vs money out across the year for one category
              </p>
            </div>
            <select
              aria-label="Inspect category"
              value={inspectCategory}
              onChange={(e) => setInspectCategory(e.target.value)}
              className="min-h-[44px] rounded-full border border-[#DBEAFE] dark:border-slate-700 bg-[#F0F9FF] dark:bg-[#0B1220] px-4 py-2 text-sm font-semibold text-[#0F172A] dark:text-[#E2E8F0] focus:border-[#0284C7] focus:outline-none"
            >
              {data.categories
                .filter((c) => c.type === 'Expense')
                .map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
            </select>
          </div>

          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={categoryPanelSeries}
                margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={chartGridColor} vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: chartTickColor }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v) => formatCompactINR(v)}
                  tick={{ fontSize: 11, fill: chartTickColor }}
                  axisLine={false}
                  tickLine={false}
                  width={56}
                />
                <Tooltip
                  formatter={(val) => formatINR(Number(val) || 0)}
                  contentStyle={chartTooltipStyle}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar
                  dataKey="budget"
                  name="Budget"
                  fill="#0284C7"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={24}
                />
                <Bar
                  dataKey="actual"
                  name="Spent"
                  fill="#DC2626"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={24}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(budgetToDelete)}
        title="Delete budget target?"
        description={`Remove the ${budgetToDelete?.category} budget for ${budgetToDelete?.month} ${budgetToDelete?.year}?`}
        confirmLabel="Delete budget"
        onConfirm={() => {
          if (budgetToDelete) {
            deleteBudget(budgetToDelete.id);
            showToast('Budget removed', 'neutral');
          }
          setBudgetToDelete(null);
        }}
        onCancel={() => setBudgetToDelete(null)}
      />
    </div>
  );
}

import React, { useMemo, useState } from 'react';
import { CalendarRange } from 'lucide-react';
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
import {
  computeCategoryBreakdown,
  computeMonthlySeries,
  computeWeeklyBreakdown,
  getFinancialYearMonths,
  getFinancialYearStart,
} from '../calc/calc';
import { formatCompactINR, formatINR, fromPaise, getTodayISO, pad2, toPaise } from '../calc/format';
import { resolveCategoryIcon } from '../data/icons';
import { useAppStore } from '../store/AppStore';
import { AnimatedNumber } from '../components/AnimatedNumber';
import { EmptyState } from '../components/EmptyState';
import { ItemIcon } from '../components/ItemIcon';
import { ScreenHeader } from '../components/ScreenHeader';

export function MonthlyViewScreen() {
  const { data, filter, availableFYs, isDark } = useAppStore();

  const [selectedFY, setSelectedFY] = useState(() =>
    filter.fy === 'All' ? availableFYs[0] || '2026-27' : filter.fy
  );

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

  const defaultMonthKey = useMemo(() => {
    const latestInFY = data.entries
      .filter((e) => {
        const ym = e.date.slice(0, 7);
        return fyMonths.some((m) => `${m.year}-${pad2(m.monthNumber)}` === ym);
      })
      .sort((a, b) => b.date.localeCompare(a.date))[0];
    if (latestInFY) return latestInFY.date.slice(0, 7);
    const todayPrefix = getTodayISO().slice(0, 7);
    if (fyMonths.some((m) => `${m.year}-${pad2(m.monthNumber)}` === todayPrefix)) {
      return todayPrefix;
    }
    return `${fyMonths[0].year}-${pad2(fyMonths[0].monthNumber)}`;
  }, [data.entries, fyMonths]);

  const [selectedMonthKey, setSelectedMonthKey] = useState(defaultMonthKey);

  const activeMonthObj = useMemo(() => {
    return (
      fyMonths.find((m) => `${m.year}-${pad2(m.monthNumber)}` === selectedMonthKey) || fyMonths[0]
    );
  }, [fyMonths, selectedMonthKey]);

  const monthlySeries = useMemo(
    () => computeMonthlySeries(data.entries, data.budgets, selectedFY, data.settings),
    [data.entries, data.budgets, selectedFY, data.settings]
  );

  const yearTotals = useMemo(() => {
    let incP = 0;
    let expP = 0;
    for (const m of monthlySeries) {
      incP += toPaise(m.income);
      expP += toPaise(m.expenses);
    }
    const balP = incP - expP;
    const savingsPercent = incP > 0 ? Math.round((balP / incP) * 1000) / 10 : 0;
    return {
      income: fromPaise(incP),
      expenses: fromPaise(expP),
      balance: fromPaise(balP),
      savingsPercent,
    };
  }, [monthlySeries]);

  const weeklyData = useMemo(
    () => computeWeeklyBreakdown(data.entries, activeMonthObj.year, activeMonthObj.monthNumber),
    [data.entries, activeMonthObj]
  );

  const monthCategorySplit = useMemo(() => {
    const prefix = `${activeMonthObj.year}-${pad2(activeMonthObj.monthNumber)}`;
    const monthEntries = data.entries.filter((e) => e.date.startsWith(prefix));
    return computeCategoryBreakdown(monthEntries, 'Expense');
  }, [data.entries, activeMonthObj]);

  const chartGridColor = isDark ? '#1E3254' : '#E2E8F0';
  const chartTickColor = isDark ? '#94A3B8' : '#64748B';
  const chartTooltipStyle = {
    borderRadius: 14,
    border: isDark ? '1px solid #1E3254' : '1px solid #DBEAFE',
    backgroundColor: isDark ? '#111C33' : '#FFFFFF',
    color: isDark ? '#E2E8F0' : '#0F172A',
    fontSize: 13,
  };

  return (
    <div className="space-y-5">
      <ScreenHeader
        variant="more"
        title="Monthly View"
        subtitle="Year at a glance & weekly breakdown"
        summaryLabel={`Saved in FY ${selectedFY}`}
        summaryValue={<AnimatedNumber value={yearTotals.balance} format="inr" />}
        compactValue={formatINR(yearTotals.balance)}
        summaryCaption={`Money in ${formatINR(yearTotals.income)} · Money out ${formatINR(
          yearTotals.expenses
        )} · ${yearTotals.savingsPercent.toFixed(1)}% saved`}
        bottomContent={
          <div className="flex flex-wrap items-center gap-2">
            <select
              id="mv-year"
              aria-label="Financial Year"
              value={selectedFY}
              onChange={(e) => {
                setSelectedFY(e.target.value);
                const nextY = Number(e.target.value.slice(0, 4));
                const nextMonths = getFinancialYearMonths(nextY, data.settings.yearStartMonth);
                setSelectedMonthKey(`${nextMonths[0].year}-${pad2(nextMonths[0].monthNumber)}`);
              }}
              className="min-h-[44px] rounded-full border border-white/25 bg-white/15 hover:bg-white/20 backdrop-blur-xs px-4 py-1.5 text-sm font-semibold text-white focus:outline-none focus:ring-2 focus:ring-white/60"
            >
              {availableFYs.map((fy) => (
                <option key={fy} value={fy} className="text-slate-900">
                  FY {fy}
                </option>
              ))}
            </select>

            <select
              id="mv-month"
              aria-label="Focus Month"
              value={`${activeMonthObj.year}-${pad2(activeMonthObj.monthNumber)}`}
              onChange={(e) => setSelectedMonthKey(e.target.value)}
              className="min-h-[44px] rounded-full border border-white/25 bg-white/15 hover:bg-white/20 backdrop-blur-xs px-4 py-1.5 text-sm font-semibold text-white focus:outline-none focus:ring-2 focus:ring-white/60"
            >
              {fyMonths.map((m) => {
                const key = `${m.year}-${pad2(m.monthNumber)}`;
                return (
                  <option key={key} value={key} className="text-slate-900">
                    {m.monthName} {m.year}
                  </option>
                );
              })}
            </select>
          </div>
        }
      />

      <div className="px-4 sm:px-6 lg:px-0 space-y-5">
        {/* Year at a Glance Table */}
        <section className="card-surface p-5">
          <h2 className="font-heading text-base font-bold text-[#0F172A] dark:text-[#E2E8F0]">
            Year at a Glance · FY {selectedFY}
          </h2>
          <p className="text-sm text-[#64748B] dark:text-slate-400 mt-0.5">
            Tap any month row to inspect its week-by-week activity and category split below.
          </p>

          <div className="mt-4 overflow-x-auto -mx-5 px-5">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#DBEAFE] dark:border-slate-800 text-xs text-[#64748B] dark:text-slate-400">
                  <th className="py-2.5 pr-3 text-left font-semibold whitespace-nowrap">Month</th>
                  <th className="py-2.5 px-2.5 text-right font-semibold whitespace-nowrap">
                    Money in
                  </th>
                  <th className="py-2.5 px-2.5 text-right font-semibold whitespace-nowrap">
                    Money out
                  </th>
                  <th className="py-2.5 px-2.5 text-right font-semibold whitespace-nowrap">Left</th>
                  <th className="py-2.5 px-2.5 text-right font-semibold whitespace-nowrap">
                    Saved %
                  </th>
                  <th className="py-2.5 pl-2.5 text-right font-semibold whitespace-nowrap">
                    Running Balance
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DBEAFE]/60 dark:divide-slate-800/80">
                {monthlySeries.map((row) => {
                  const key = `${row.year}-${pad2(row.monthIndex + 1)}`;
                  const isSelected =
                    key === `${activeMonthObj.year}-${pad2(activeMonthObj.monthNumber)}`;
                  return (
                    <tr
                      key={key}
                      onClick={() => setSelectedMonthKey(key)}
                      className={`cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-[#F0F9FF] dark:bg-[#0C4A6E]/35'
                          : 'hover:bg-[#F0F9FF]/50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <td className="py-2.5 pr-3 font-semibold text-[#0F172A] dark:text-[#E2E8F0] whitespace-nowrap">
                        {row.monthName} {row.year}
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-[#16A34A] dark:text-emerald-400 whitespace-nowrap">
                        {row.income > 0 ? formatINR(row.income) : '—'}
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-[#DC2626] dark:text-red-400 whitespace-nowrap">
                        {row.expenses > 0 ? formatINR(row.expenses) : '—'}
                      </td>
                      <td
                        className={`py-2.5 px-2.5 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                          row.balance >= 0
                            ? 'text-[#0F172A] dark:text-[#E2E8F0]'
                            : 'text-[#DC2626] dark:text-red-400'
                        }`}
                      >
                        {row.income > 0 || row.expenses > 0 ? formatINR(row.balance) : '—'}
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-[#64748B] dark:text-slate-400 whitespace-nowrap">
                        {row.income > 0 ? `${row.savingsPercent.toFixed(1)}%` : '—'}
                      </td>
                      <td
                        className={`py-2.5 pl-2.5 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                          row.runningBalance >= 0
                            ? 'text-[#0C4A6E] dark:text-[#38BDF8]'
                            : 'text-[#DC2626] dark:text-red-400'
                        }`}
                      >
                        {formatINR(row.runningBalance)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-[#DBEAFE] dark:border-slate-700 bg-[#F0F9FF]/70 dark:bg-slate-900/60 font-bold">
                  <td className="py-3 pr-3 text-[#0F172A] dark:text-[#E2E8F0]">Year Total</td>
                  <td className="py-3 px-2.5 text-right font-mono tabular-nums text-[#16A34A] dark:text-emerald-400">
                    {formatINR(yearTotals.income)}
                  </td>
                  <td className="py-3 px-2.5 text-right font-mono tabular-nums text-[#DC2626] dark:text-red-400">
                    {formatINR(yearTotals.expenses)}
                  </td>
                  <td className="py-3 px-2.5 text-right font-mono tabular-nums text-[#0F172A] dark:text-[#E2E8F0]">
                    {formatINR(yearTotals.balance)}
                  </td>
                  <td className="py-3 px-2.5 text-right font-mono tabular-nums text-[#0284C7] dark:text-[#38BDF8]">
                    {yearTotals.savingsPercent.toFixed(1)}%
                  </td>
                  <td className="py-3 pl-2.5 text-right font-mono tabular-nums text-[#0C4A6E] dark:text-[#38BDF8]">
                    {formatINR(yearTotals.balance)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        {/* Week-by-Week & Category Split for Chosen Month */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="card-surface p-5 space-y-4">
            <div>
              <h2 className="font-heading text-base font-bold text-[#0F172A] dark:text-[#E2E8F0]">
                Week-by-Week · {activeMonthObj.monthName} {activeMonthObj.year}
              </h2>
              <p className="text-sm text-[#64748B] dark:text-slate-400 mt-0.5">
                Money in and money out grouped by calendar week
              </p>
            </div>

            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeklyData} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={chartGridColor} vertical={false} />
                  <XAxis
                    dataKey="week"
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
                    dataKey="income"
                    name="Money in"
                    fill="#16A34A"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={28}
                  />
                  <Bar
                    dataKey="expenses"
                    name="Money out"
                    fill="#DC2626"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={28}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#DBEAFE] dark:border-slate-800 text-xs text-[#64748B] dark:text-slate-400">
                  <th className="py-2 text-left font-semibold">Week</th>
                  <th className="py-2 text-right font-semibold">Money in</th>
                  <th className="py-2 text-right font-semibold">Money out</th>
                  <th className="py-2 text-right font-semibold">Left</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DBEAFE]/60 dark:divide-slate-800/80">
                {weeklyData.map((w) => (
                  <tr key={w.week}>
                    <td className="py-2.5 text-[#0F172A] dark:text-[#E2E8F0] font-medium">
                      {w.week}{' '}
                      <span className="text-xs text-[#64748B] dark:text-slate-400">
                        ({w.range})
                      </span>
                    </td>
                    <td className="py-2.5 text-right font-mono tabular-nums text-[#16A34A] dark:text-emerald-400">
                      {w.income > 0 ? formatINR(w.income) : '—'}
                    </td>
                    <td className="py-2.5 text-right font-mono tabular-nums text-[#DC2626] dark:text-red-400">
                      {w.expenses > 0 ? formatINR(w.expenses) : '—'}
                    </td>
                    <td className="py-2.5 text-right font-mono font-semibold tabular-nums text-[#0F172A] dark:text-[#E2E8F0]">
                      {w.count > 0 ? formatINR(w.balance) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="card-surface p-5">
            <h2 className="font-heading text-base font-bold text-[#0F172A] dark:text-[#E2E8F0]">
              Where money went · {activeMonthObj.monthName} {activeMonthObj.year}
            </h2>
            {monthCategorySplit.length === 0 ? (
              <EmptyState
                illustration="calendar"
                icon={CalendarRange}
                title="No expenses in this month"
                description={`Pick a month with recorded expenses or add a new entry for ${activeMonthObj.monthName} ${activeMonthObj.year}.`}
              />
            ) : (
              <div className="mt-4 space-y-3.5">
                {monthCategorySplit.map((c) => {
                  const CatIcon = resolveCategoryIcon(c.category, data.categories, 'Expense');
                  return (
                    <div key={c.category} className="flex items-center gap-3">
                      <ItemIcon icon={CatIcon} tone="expense" size="sm" />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between text-sm">
                          <div className="min-w-0 pr-3">
                            <span className="font-semibold text-[#0F172A] dark:text-[#E2E8F0]">
                              {c.category}
                            </span>
                            <span className="ml-1.5 text-xs text-[#64748B] dark:text-slate-400">
                              ({c.count} {c.count === 1 ? 'entry' : 'entries'})
                            </span>
                          </div>
                          <span className="font-mono font-semibold tabular-nums text-[#0F172A] dark:text-[#E2E8F0] shrink-0">
                            {formatINR(c.amount)} · {c.percent.toFixed(1)}%
                          </span>
                        </div>
                        <div className="mt-1.5 h-2 rounded-full bg-[#E0F2FE]/70 dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#DC2626]"
                            style={{ width: `${Math.min(100, Math.max(2, c.percent))}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

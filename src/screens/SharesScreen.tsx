import React, { useMemo, useState } from 'react';
import { CheckCircle2, Flower2 } from 'lucide-react';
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
  computeFundSummary,
  computeMemberShares,
  computeMonthlySeries,
  filterEntries,
  getDateRangeForFilter,
} from '../calc/calc';
import { formatCompactINR, formatINR, MONTH_NAMES } from '../calc/format';
import { useAppStore } from '../store/AppStore';
import { ConfettiBurst } from '../components/ConfettiBurst';
import { MemberAvatar } from '../components/MemberAvatar';
import { ScreenHeader } from '../components/ScreenHeader';

export function SharesScreen() {
  const { data, filter, availableFYs, isDark } = useAppStore();

  const [selectedFY, setSelectedFY] = useState(filter.fy);
  const [selectedMonth, setSelectedMonth] = useState('All');

  const periodRange = useMemo(
    () =>
      getDateRangeForFilter(
        selectedFY,
        selectedFY === 'All' ? 'All' : selectedMonth,
        data.settings.yearStartMonth
      ),
    [selectedFY, selectedMonth, data.settings.yearStartMonth]
  );

  const periodEntries = useMemo(
    () =>
      filterEntries(
        data.entries,
        { fy: selectedFY, month: selectedFY === 'All' ? 'All' : selectedMonth },
        data.settings.yearStartMonth
      ),
    [data.entries, selectedFY, selectedMonth, data.settings.yearStartMonth]
  );

  const fundSummary = useMemo(
    () => computeFundSummary(data.entries, periodEntries, data.accounts, data.settings),
    [data.entries, periodEntries, data.accounts, data.settings]
  );

  const memberRows = useMemo(
    () => computeMemberShares(data.members, data.entries, periodRange, data.settings),
    [data.members, data.entries, periodRange, data.settings]
  );

  const monthlyTrend = useMemo(
    () => computeMonthlySeries(data.entries, data.budgets, selectedFY, data.settings),
    [data.entries, data.budgets, selectedFY, data.settings]
  );

  // Celebrate once when a member has fully given their set-aside share
  const fullyGivenMemberKey = useMemo(() => {
    const done = memberRows.find((r) => r.setAsideAllTime > 0 && r.stillToGive <= 0);
    return done ? `${done.member}_${done.setAsideAllTime}` : null;
  }, [memberRows]);

  const tickColor = isDark ? '#94A3B8' : '#64748B';
  const gridColor = isDark ? 'rgba(148, 163, 184, 0.12)' : 'rgba(2, 132, 199, 0.08)';

  return (
    <div className="space-y-5">
      <ConfettiBurst triggerKey={fullyGivenMemberKey} />

      <ScreenHeader
        variant="shares"
        title={fundSummary.fundAccountName}
        subtitle="Set-aside fund shares from family income"
        summaryLabel="Fund balance now"
        summaryValue={formatINR(fundSummary.fundBalanceNow)}
        compactValue={formatINR(fundSummary.fundBalanceNow)}
        summaryCaption={`Set aside: ${formatINR(fundSummary.setAsidePeriod)} · Given: ${formatINR(fundSummary.spentFromFundPeriod)}`}
        summaryLeading={
          <div className="h-14 w-14 rounded-full bg-white/20 border border-white/35 backdrop-blur-xs flex items-center justify-center shrink-0">
            <Flower2 className="h-7 w-7 text-sky-100" />
          </div>
        }
        bottomContent={
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Shares financial year"
              value={selectedFY}
              onChange={(e) => {
                setSelectedFY(e.target.value);
                if (e.target.value === 'All') setSelectedMonth('All');
              }}
              className="min-h-[44px] rounded-full bg-white/15 hover:bg-white/22 backdrop-blur-xs px-4 py-2 text-sm font-semibold text-white focus:outline-none cursor-pointer"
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
              aria-label="Shares month"
              value={selectedFY === 'All' ? 'All' : selectedMonth}
              disabled={selectedFY === 'All'}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="min-h-[44px] rounded-full bg-white/15 hover:bg-white/22 backdrop-blur-xs px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 focus:outline-none cursor-pointer"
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
        {/* Fund KPI Cards */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div className="card-surface p-5">
            <div className="text-xs font-semibold text-[#64748B] dark:text-slate-400">
              Set aside (period)
            </div>
            <div className="mt-1.5 text-2xl font-bold tabular-nums text-[#0284C7] dark:text-[#38BDF8]">
              {formatINR(fundSummary.setAsidePeriod)}
            </div>
            <div className="mt-1 text-xs text-[#64748B] dark:text-slate-400 tabular-nums">
              All time: {formatINR(fundSummary.setAsideAllTime)}
            </div>
          </div>

          <div className="card-surface p-5">
            <div className="text-xs font-semibold text-[#64748B] dark:text-slate-400">
              Given from fund (period)
            </div>
            <div className="mt-1.5 text-2xl font-bold tabular-nums text-[#DC2626] dark:text-red-400">
              {formatINR(fundSummary.spentFromFundPeriod)}
            </div>
            <div className="mt-1 text-xs text-[#64748B] dark:text-slate-400 tabular-nums">
              All time: {formatINR(fundSummary.spentFromFundAllTime)}
            </div>
          </div>

          <div className="card-surface p-5">
            <div className="text-xs font-semibold text-[#64748B] dark:text-slate-400">
              Fund balance now
            </div>
            <div className="mt-1.5 text-2xl font-bold tabular-nums text-[#0C4A6E] dark:text-white">
              {formatINR(fundSummary.fundBalanceNow)}
            </div>
            <div className="mt-1 text-xs text-[#64748B] dark:text-slate-400">
              Available in {fundSummary.fundAccountName}
            </div>
          </div>
        </section>

        {/* Per-Member Shares Breakdown Table */}
        <section className="card-surface p-5">
          <h2 className="font-heading text-base sm:text-lg font-bold text-[#0F172A] dark:text-[#E2E8F0]">
            Each member's share
          </h2>
          <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
            Still to give = Set aside (all time) − Given from fund (all time)
          </p>

          <div className="mt-4 overflow-x-auto -mx-5 px-5">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#DBEAFE] dark:border-slate-800 text-xs text-[#64748B] dark:text-slate-400">
                  <th className="py-2.5 pr-3 text-left font-semibold whitespace-nowrap">Member</th>
                  <th className="py-2.5 px-2.5 text-right font-semibold whitespace-nowrap">Money in</th>
                  <th className="py-2.5 px-2.5 text-right font-semibold whitespace-nowrap">Set aside</th>
                  <th className="py-2.5 px-2.5 text-right font-semibold whitespace-nowrap">% of income</th>
                  <th className="py-2.5 px-2.5 text-right font-semibold whitespace-nowrap">All-time set aside</th>
                  <th className="py-2.5 px-2.5 text-right font-semibold whitespace-nowrap">Given (period)</th>
                  <th className="py-2.5 px-2.5 text-right font-semibold whitespace-nowrap">Given (all time)</th>
                  <th className="py-2.5 pl-2.5 text-right font-bold text-[#0C4A6E] dark:text-[#38BDF8] whitespace-nowrap">
                    Still to give
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DBEAFE]/70 dark:divide-slate-800">
                {memberRows.map((row) => {
                  const isFullyGiven = row.setAsideAllTime > 0 && row.stillToGive <= 0;
                  return (
                    <tr key={row.member} className="hover:bg-[#F0F9FF]/50 dark:hover:bg-slate-800/50">
                      <td className="py-3 pr-3 font-semibold text-[#0F172A] dark:text-[#E2E8F0] whitespace-nowrap">
                        <div className="flex items-center gap-2.5">
                          <MemberAvatar name={row.member} size="sm" />
                          <span>{row.member}</span>
                        </div>
                      </td>
                      <td className="py-3 px-2.5 text-right tabular-nums text-[#16A34A] dark:text-emerald-400 whitespace-nowrap">
                        {formatINR(row.incomePeriod)}
                      </td>
                      <td className="py-3 px-2.5 text-right tabular-nums text-[#0284C7] dark:text-[#38BDF8] whitespace-nowrap">
                        {formatINR(row.setAsidePeriod)}
                      </td>
                      <td className="py-3 px-2.5 text-right tabular-nums text-[#64748B] dark:text-slate-300 whitespace-nowrap">
                        {row.percentOfIncome.toFixed(1)}%
                      </td>
                      <td className="py-3 px-2.5 text-right tabular-nums text-[#0F172A] dark:text-slate-200 whitespace-nowrap">
                        {formatINR(row.setAsideAllTime)}
                      </td>
                      <td className="py-3 px-2.5 text-right tabular-nums text-[#DC2626] dark:text-red-400 whitespace-nowrap">
                        {formatINR(row.spentFromFundPeriod)}
                      </td>
                      <td className="py-3 px-2.5 text-right tabular-nums text-[#0F172A] dark:text-slate-200 whitespace-nowrap">
                        {formatINR(row.spentFromFundAllTime)}
                      </td>
                      <td
                        className={`py-3 pl-2.5 text-right font-bold tabular-nums whitespace-nowrap ${
                          isFullyGiven
                            ? 'text-[#16A34A] dark:text-emerald-400'
                            : row.stillToGive >= 0
                            ? 'text-[#0C4A6E] dark:text-[#38BDF8]'
                            : 'text-[#DC2626] dark:text-red-400'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1 justify-end">
                          {isFullyGiven && <CheckCircle2 className="h-4 w-4" />}
                          {formatINR(row.stillToGive)}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Month-by-Month Set-Aside vs Spent Chart */}
        <section className="card-surface p-5">
          <h2 className="font-heading text-base sm:text-lg font-bold text-[#0F172A] dark:text-[#E2E8F0]">
            Month-by-month set aside vs given
          </h2>
          <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
            {selectedFY === 'All' ? 'Current financial year' : `FY ${selectedFY}`}
          </p>

          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyTrend} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: tickColor }} axisLine={false} tickLine={false} />
                <YAxis
                  tickFormatter={(v) => formatCompactINR(v)}
                  tick={{ fontSize: 11, fill: tickColor }}
                  axisLine={false}
                  tickLine={false}
                  width={56}
                />
                <Tooltip
                  formatter={(val) => formatINR(Number(val) || 0)}
                  contentStyle={{
                    borderRadius: 12,
                    border: isDark ? '1px solid #334155' : '1px solid #DBEAFE',
                    backgroundColor: isDark ? '#111C33' : '#FFFFFF',
                    color: isDark ? '#E2E8F0' : '#0F172A',
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="setAside" name="Set aside" fill="#0284C7" radius={[6, 6, 2, 2]} maxBarSize={24} />
                <Bar dataKey="spentFromFund" name="Given from fund" fill="#DC2626" radius={[6, 6, 2, 2]} maxBarSize={24} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>
    </div>
  );
}

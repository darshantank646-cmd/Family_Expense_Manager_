import React, { useMemo, useState } from 'react';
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
import { Entry } from '../types';
import {
  computeCategoryBreakdown,
  computeMemberShares,
  computeSetAsideAmount,
  getDateRangeForFilter,
  getFinancialYearMonths,
  getFinancialYearStart,
} from '../calc/calc';
import { formatCompactINR, formatINR, fromPaise, getTodayISO, pad2, round2, toPaise } from '../calc/format';
import { resolveCategoryIcon } from '../data/icons';
import { useAppStore } from '../store/AppStore';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState } from '../components/EmptyState';
import { EntryRow } from '../components/EntryRow';
import { ItemIcon } from '../components/ItemIcon';
import { MemberAvatar } from '../components/MemberAvatar';
import { ScreenHeader } from '../components/ScreenHeader';

export function MemberViewScreen() {
  const { data, filter, availableFYs, openEditEntry, deleteEntry, isDark } = useAppStore();

  const [selectedMemberRaw, setSelectedMember] = useState(
    () => data.members[0]?.name || 'Member 1'
  );
  const selectedMemberObj =
    data.members.find((m) => m.name === selectedMemberRaw) || data.members[0];
  const selectedMember = selectedMemberObj?.name || 'Member 1';

  const [selectedFY, setSelectedFY] = useState(() =>
    filter.fy === 'All' ? availableFYs[0] || '2026-27' : filter.fy
  );
  const [entryToDelete, setEntryToDelete] = useState<Entry | null>(null);

  const fyStartYear = useMemo(() => {
    if (selectedFY && selectedFY !== 'All') {
      const y = Number(selectedFY.slice(0, 4));
      if (Number.isFinite(y)) return y;
    }
    return getFinancialYearStart(getTodayISO(), data.settings.yearStartMonth);
  }, [selectedFY, data.settings.yearStartMonth]);

  const dateRange = useMemo(
    () => getDateRangeForFilter(selectedFY, 'All', data.settings.yearStartMonth),
    [selectedFY, data.settings.yearStartMonth]
  );

  const fyEntries = useMemo(
    () => data.entries.filter((e) => e.date >= dateRange[0] && e.date <= dateRange[1]),
    [data.entries, dateRange]
  );

  const summary = useMemo(() => {
    let spentForP = 0;
    let paidByP = 0;
    let earnedByP = 0;
    let setAsidePeriodP = 0;

    for (const e of fyEntries) {
      const p = toPaise(e.amount);
      if (e.type === 'Expense') {
        if (e.spentFor === selectedMember) spentForP += p;
        if (e.paidOrEarnedBy === selectedMember) paidByP += p;
      } else if (e.type === 'Income' && e.paidOrEarnedBy === selectedMember) {
        earnedByP += p;
        setAsidePeriodP += toPaise(computeSetAsideAmount(e, data.settings));
      }
    }

    const activeMonths = new Set(
      fyEntries
        .filter(
          (e) =>
            (e.type === 'Expense' && (e.spentFor === selectedMember || e.paidOrEarnedBy === selectedMember)) ||
            (e.type === 'Income' && e.paidOrEarnedBy === selectedMember)
        )
        .map((e) => e.date.slice(0, 7))
    ).size;

    const spentFor = fromPaise(spentForP);
    return {
      spentFor,
      paidBy: fromPaise(paidByP),
      earnedBy: fromPaise(earnedByP),
      avgPerMonth: round2(spentFor / Math.max(1, activeMonths || 12)),
      activeMonths,
      setAsidePeriod: fromPaise(setAsidePeriodP),
    };
  }, [fyEntries, selectedMember, data.settings]);

  const memberShareInfo = useMemo(() => {
    const allShares = computeMemberShares(data.members, data.entries, dateRange, data.settings);
    return allShares.find((r) => r.member === selectedMember);
  }, [data.members, data.entries, dateRange, data.settings, selectedMember]);

  const monthlyRows = useMemo(() => {
    const months = getFinancialYearMonths(fyStartYear, data.settings.yearStartMonth);
    return months.map((m) => {
      const prefix = `${m.year}-${pad2(m.monthNumber)}`;
      let spentForP = 0;
      let paidByP = 0;
      let earnedByP = 0;
      for (const e of data.entries) {
        if (!e.date.startsWith(prefix)) continue;
        const p = toPaise(e.amount);
        if (e.type === 'Expense') {
          if (e.spentFor === selectedMember) spentForP += p;
          if (e.paidOrEarnedBy === selectedMember) paidByP += p;
        } else if (e.type === 'Income' && e.paidOrEarnedBy === selectedMember) {
          earnedByP += p;
        }
      }
      return {
        label: m.shortLabel,
        monthName: `${m.monthName} ${m.year}`,
        spentFor: fromPaise(spentForP),
        paidBy: fromPaise(paidByP),
        earnedBy: fromPaise(earnedByP),
      };
    });
  }, [fyStartYear, data.settings.yearStartMonth, data.entries, selectedMember]);

  const top10Categories = useMemo(() => {
    const spentOnThem = fyEntries.filter(
      (e) => e.type === 'Expense' && e.spentFor === selectedMember
    );
    return computeCategoryBreakdown(spentOnThem, 'Expense').slice(0, 10);
  }, [fyEntries, selectedMember]);

  const recentEntries = useMemo(
    () =>
      fyEntries
        .filter((e) => e.paidOrEarnedBy === selectedMember || e.spentFor === selectedMember)
        .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))
        .slice(0, 15),
    [fyEntries, selectedMember]
  );

  const tickColor = isDark ? '#94A3B8' : '#64748B';
  const gridColor = isDark ? 'rgba(148, 163, 184, 0.12)' : 'rgba(2, 132, 199, 0.08)';

  return (
    <div className="space-y-5">
      <ScreenHeader
        variant="members"
        title={selectedMember}
        subtitle={
          selectedMemberObj?.relation
            ? `${selectedMemberObj.relation} · FY ${selectedFY}`
            : `Member picture · FY ${selectedFY}`
        }
        summaryLabel="Money earned in FY"
        summaryValue={formatINR(summary.earnedBy)}
        compactValue={formatINR(summary.spentFor)}
        summaryCaption={`Paid: ${formatINR(summary.paidBy)} · Spent for them: ${formatINR(summary.spentFor)}`}
        summaryLeading={<MemberAvatar name={selectedMember} size="xl" onDarkHeader />}
        bottomContent={
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Select Member"
              value={selectedMember}
              onChange={(e) => setSelectedMember(e.target.value)}
              className="min-h-[44px] rounded-full bg-white/15 hover:bg-white/22 backdrop-blur-xs px-4 py-2 text-sm font-semibold text-white focus:outline-none cursor-pointer"
            >
              {data.members.map((m) => (
                <option key={m.id} value={m.name} className="text-slate-900">
                  {m.name}
                  {m.relation ? ` (${m.relation})` : ''}
                </option>
              ))}
            </select>

            <select
              aria-label="Financial Year"
              value={selectedFY}
              onChange={(e) => setSelectedFY(e.target.value)}
              className="min-h-[44px] rounded-full bg-white/15 hover:bg-white/22 backdrop-blur-xs px-4 py-2 text-sm font-semibold text-white focus:outline-none cursor-pointer"
            >
              {availableFYs.map((fy) => (
                <option key={fy} value={fy} className="text-slate-900">
                  FY {fy}
                </option>
              ))}
            </select>
          </div>
        }
      />

      <div className="px-4 sm:px-6 lg:px-0 space-y-5">
        {/* KPI Cards */}
        <section className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5">
          <div className="card-surface p-4">
            <div className="text-xs font-semibold text-[#64748B] dark:text-slate-400">Spent for</div>
            <div className="mt-1.5 text-lg sm:text-xl font-bold tabular-nums text-[#DC2626] dark:text-red-400">
              {formatINR(summary.spentFor)}
            </div>
          </div>
          <div className="card-surface p-4">
            <div className="text-xs font-semibold text-[#64748B] dark:text-slate-400">Paid by</div>
            <div className="mt-1.5 text-lg sm:text-xl font-bold tabular-nums text-[#0F172A] dark:text-[#E2E8F0]">
              {formatINR(summary.paidBy)}
            </div>
          </div>
          <div className="card-surface p-4">
            <div className="text-xs font-semibold text-[#64748B] dark:text-slate-400">Earned by</div>
            <div className="mt-1.5 text-lg sm:text-xl font-bold tabular-nums text-[#16A34A] dark:text-emerald-400">
              {formatINR(summary.earnedBy)}
            </div>
          </div>
          <div className="card-surface p-4">
            <div className="text-xs font-semibold text-[#64748B] dark:text-slate-400">Avg / month</div>
            <div className="mt-1.5 text-lg sm:text-xl font-bold tabular-nums text-[#0F172A] dark:text-[#E2E8F0]">
              {formatINR(summary.avgPerMonth)}
            </div>
          </div>
          <div className="card-surface p-4">
            <div className="text-xs font-semibold text-[#64748B] dark:text-slate-400">Set aside (FY)</div>
            <div className="mt-1.5 text-lg sm:text-xl font-bold tabular-nums text-[#0284C7] dark:text-[#38BDF8]">
              {formatINR(summary.setAsidePeriod)}
            </div>
          </div>
          <div className="card-surface p-4">
            <div className="text-xs font-semibold text-[#64748B] dark:text-slate-400">Still to give</div>
            <div className="mt-1.5 text-lg sm:text-xl font-bold tabular-nums text-[#0C4A6E] dark:text-[#38BDF8]">
              {formatINR(memberShareInfo?.stillToGive ?? 0)}
            </div>
          </div>
        </section>

        {/* Month-by-Month Chart */}
        <section className="card-surface p-5">
          <h2 className="font-heading text-base sm:text-lg font-bold text-[#0F172A] dark:text-[#E2E8F0]">
            Month-by-month activity · {selectedMember}
          </h2>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyRows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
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
                <Bar dataKey="earnedBy" name="Earned" fill="#16A34A" radius={[6, 6, 2, 2]} maxBarSize={18} />
                <Bar dataKey="paidBy" name="Paid" fill="#0284C7" radius={[6, 6, 2, 2]} maxBarSize={18} />
                <Bar dataKey="spentFor" name="Spent For" fill="#DC2626" radius={[6, 6, 2, 2]} maxBarSize={18} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Month-by-Month Table + Top 10 Categories */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="card-surface p-5">
            <h2 className="font-heading text-base sm:text-lg font-bold text-[#0F172A] dark:text-[#E2E8F0]">
              Monthly breakdown
            </h2>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#DBEAFE] dark:border-slate-800 text-xs text-[#64748B] dark:text-slate-400">
                    <th className="py-2 text-left font-semibold">Month</th>
                    <th className="py-2 text-right font-semibold">Earned</th>
                    <th className="py-2 text-right font-semibold">Paid</th>
                    <th className="py-2 text-right font-semibold">Spent For</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DBEAFE]/70 dark:divide-slate-800">
                  {monthlyRows.map((row) => (
                    <tr key={row.label} className="hover:bg-[#F0F9FF]/50 dark:hover:bg-slate-800/50">
                      <td className="py-2.5 pr-2 font-medium text-[#0F172A] dark:text-[#E2E8F0] whitespace-nowrap">
                        {row.monthName}
                      </td>
                      <td className="py-2.5 px-2 text-right tabular-nums text-[#16A34A] dark:text-emerald-400">
                        {row.earnedBy > 0 ? formatINR(row.earnedBy) : '—'}
                      </td>
                      <td className="py-2.5 px-2 text-right tabular-nums text-[#64748B] dark:text-slate-300">
                        {row.paidBy > 0 ? formatINR(row.paidBy) : '—'}
                      </td>
                      <td className="py-2.5 pl-2 text-right tabular-nums text-[#DC2626] dark:text-red-400">
                        {row.spentFor > 0 ? formatINR(row.spentFor) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card-surface p-5">
            <h2 className="font-heading text-base sm:text-lg font-bold text-[#0F172A] dark:text-[#E2E8F0]">
              Top categories spent on {selectedMember}
            </h2>
            {top10Categories.length === 0 ? (
              <EmptyState
                illustration="members"
                title="No personal expenses yet"
                description={`No expenses with Spent For = ${selectedMember} recorded in FY ${selectedFY}.`}
              />
            ) : (
              <div className="mt-4 space-y-3.5">
                {top10Categories.map((c) => {
                  const CatIcon = resolveCategoryIcon(c.category, data.categories, 'Expense');
                  return (
                    <div key={c.category} className="flex items-center gap-3">
                      <ItemIcon icon={CatIcon} tone="expense" size="sm" />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between text-sm">
                          <span className="font-semibold text-[#0F172A] dark:text-[#E2E8F0] truncate pr-3">
                            {c.category}
                          </span>
                          <span className="font-bold tabular-nums text-[#0F172A] dark:text-[#E2E8F0] shrink-0">
                            {formatINR(c.amount)} ({c.percent.toFixed(1)}%)
                          </span>
                        </div>
                        <div className="mt-1.5 h-2 rounded-full bg-[#F0F9FF] dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#0284C7] to-[#0EA5E9]"
                            style={{ width: `${Math.min(100, Math.max(3, c.percent))}%` }}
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

        {/* Recent Entries */}
        <section className="card-surface p-5">
          <h2 className="font-heading text-base sm:text-lg font-bold text-[#0F172A] dark:text-[#E2E8F0] mb-2">
            Recent entries · {selectedMember}
          </h2>
          {recentEntries.length === 0 ? (
            <EmptyState
              illustration="entries"
              title="No entries for this member"
              description={`Entries earned by, paid by, or spent for ${selectedMember} in FY ${selectedFY} will appear here.`}
            />
          ) : (
            recentEntries.map((entry) => (
              <EntryRow
                key={entry.id}
                entry={entry}
                fundAccountName={data.settings.setAsideFundAccount}
                categories={data.categories}
                showDate
                onEdit={openEditEntry}
                onRequestDelete={(e) => setEntryToDelete(e)}
              />
            ))
          )}
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(entryToDelete)}
        title={`Delete entry ${entryToDelete?.id || ''}?`}
        description="This entry will be removed permanently."
        confirmLabel="Delete entry"
        onConfirm={() => {
          if (entryToDelete) deleteEntry(entryToDelete.id);
          setEntryToDelete(null);
        }}
        onCancel={() => setEntryToDelete(null)}
      />
    </div>
  );
}

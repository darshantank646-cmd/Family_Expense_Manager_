import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  List,
  Plus,
} from 'lucide-react';
import { Entry } from '../types';
import {
  formatCalendarShort,
  formatDateDMY,
  formatINR,
  fromPaise,
  getTodayISO,
  MONTH_NAMES,
  pad2,
  toPaise,
} from '../calc/format';
import { useAppStore } from '../store/AppStore';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState } from '../components/EmptyState';
import { EntryRow } from '../components/EntryRow';
import { ItemIcon } from '../components/ItemIcon';
import { ScreenHeader } from '../components/ScreenHeader';

const WEEKDAYS_LONG = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAYS_SHORT = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const FULL_WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

function addDaysISO(iso: string, delta: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
}

function getWeekdayName(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return FULL_WEEKDAYS[dt.getUTCDay()];
}

export function CalendarScreen() {
  const { data, openAddEntry, openEditEntry, deleteEntry, canManage } = useAppStore();

  const todayISO = getTodayISO();
  const initialDate = useMemo(() => {
    if (data.entries.length > 0) {
      return data.entries.reduce(
        (max, e) => (e.date > max ? e.date : max),
        data.entries[0].date
      );
    }
    return todayISO;
  }, [data.entries, todayISO]);

  const [year, setYear] = useState(() => Number(initialDate.slice(0, 4)));
  const [monthIdx, setMonthIdx] = useState(() => Number(initialDate.slice(5, 7)) - 1);
  const [memberFilter, setMemberFilter] = useState('All');
  const [viewMode, setViewMode] = useState<'grid' | 'agenda'>('grid');
  const [selectedISO, setSelectedISO] = useState<string>(initialDate);
  const [dayViewOpen, setDayViewOpen] = useState(false);
  const [entryToDelete, setEntryToDelete] = useState<Entry | null>(null);

  const monthPrefix = `${year}-${pad2(monthIdx + 1)}-`;

  const monthEntries = useMemo(() => {
    return data.entries.filter((e) => {
      if (!e.date.startsWith(monthPrefix)) return false;
      if (memberFilter !== 'All') {
        if (e.type === 'Expense' && e.spentFor !== memberFilter) return false;
        if (e.type === 'Income' && e.paidOrEarnedBy !== memberFilter) return false;
        if (e.type === 'Transfer' && e.paidOrEarnedBy !== memberFilter) return false;
      }
      return true;
    });
  }, [data.entries, monthPrefix, memberFilter]);

  const dayMap = useMemo(() => {
    const map = new Map<string, { incP: number; expP: number; count: number; entries: Entry[] }>();
    for (const e of monthEntries) {
      const cur = map.get(e.date) ?? { incP: 0, expP: 0, count: 0, entries: [] };
      if (e.type === 'Income') cur.incP += toPaise(e.amount);
      else if (e.type === 'Expense') cur.expP += toPaise(e.amount);
      cur.count += 1;
      cur.entries.push(e);
      map.set(e.date, cur);
    }
    return map;
  }, [monthEntries]);

  const activeDaysSorted = useMemo(() => {
    return Array.from(dayMap.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [dayMap]);

  const monthTotals = useMemo(() => {
    let incP = 0;
    let expP = 0;
    for (const e of monthEntries) {
      if (e.type === 'Income') incP += toPaise(e.amount);
      else if (e.type === 'Expense') expP += toPaise(e.amount);
    }
    return {
      income: fromPaise(incP),
      expenses: fromPaise(expP),
      balance: fromPaise(incP - expP),
      activeDays: dayMap.size,
    };
  }, [monthEntries, dayMap.size]);

  const firstWeekday = new Date(Date.UTC(year, monthIdx, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, monthIdx + 1, 0)).getUTCDate();
  const totalCells = Math.ceil((firstWeekday + daysInMonth) / 7) * 7;
  const trailingBlanks = totalCells - (firstWeekday + daysInMonth);

  const shiftMonth = (delta: number) => {
    let nextM = monthIdx + delta;
    let nextY = year;
    if (nextM < 0) {
      nextM = 11;
      nextY -= 1;
    } else if (nextM > 11) {
      nextM = 0;
      nextY += 1;
    }
    setMonthIdx(nextM);
    setYear(nextY);
    setSelectedISO(`${nextY}-${pad2(nextM + 1)}-01`);
  };

  const openFullDayView = (iso: string) => {
    setSelectedISO(iso);
    setYear(Number(iso.slice(0, 4)));
    setMonthIdx(Number(iso.slice(5, 7)) - 1);
    setDayViewOpen(true);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const shiftDay = (delta: number) => {
    openFullDayView(addDaysISO(selectedISO, delta));
  };

  const jumpToToday = () => {
    openFullDayView(todayISO);
  };

  // Full-screen Day View entries (computed across all entries so cross-month Prev/Next Day works seamlessly)
  const fullDayEntries = useMemo(() => {
    return data.entries
      .filter((e) => {
        if (e.date !== selectedISO) return false;
        if (memberFilter !== 'All') {
          if (e.type === 'Expense' && e.spentFor !== memberFilter) return false;
          if (e.type === 'Income' && e.paidOrEarnedBy !== memberFilter) return false;
          if (e.type === 'Transfer' && e.paidOrEarnedBy !== memberFilter) return false;
        }
        return true;
      })
      .sort((a, b) => b.id.localeCompare(a.id));
  }, [data.entries, selectedISO, memberFilter]);

  const fullDayTotals = useMemo(() => {
    let incP = 0;
    let expP = 0;
    for (const e of fullDayEntries) {
      if (e.type === 'Income') incP += toPaise(e.amount);
      else if (e.type === 'Expense') expP += toPaise(e.amount);
    }
    return {
      income: fromPaise(incP),
      expenses: fromPaise(expP),
      net: fromPaise(incP - expP),
    };
  }, [fullDayEntries]);

  // FULL-SCREEN DAY VIEW (replaces popup/bottom sheet on all devices)
  if (dayViewOpen) {
    return (
      <div className="space-y-5 animate-page-enter">
        <ScreenHeader
          variant="calendar"
          leftMode="back"
          onLeftClick={() => setDayViewOpen(false)}
          title={formatDateDMY(selectedISO)}
          subtitle={`${getWeekdayName(selectedISO)}${selectedISO === todayISO ? ' · Today' : ''} · Full day view`}
          summaryLabel="Net for this day"
          summaryValue={formatINR(fullDayTotals.net)}
          compactValue={formatDateDMY(selectedISO)}
          summaryCaption={
            <div className="flex flex-wrap items-center gap-x-3 tabular-nums text-sky-50">
              <span>In: +{formatINR(fullDayTotals.income)}</span>
              <span aria-hidden="true">·</span>
              <span>Out: −{formatINR(fullDayTotals.expenses)}</span>
            </div>
          }
          rightActions={
            canManage ? (
              <button
                type="button"
                onClick={() => openAddEntry(selectedISO)}
                className="min-h-[42px] px-4 rounded-full bg-white text-[#0C4A6E] hover:bg-sky-50 text-sm font-semibold shadow-sm pressable inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                Add Entry
              </button>
            ) : undefined
          }
          bottomContent={
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="inline-flex items-center gap-1.5 bg-white/15 backdrop-blur-xs rounded-full p-1">
                <button
                  type="button"
                  onClick={() => shiftDay(-1)}
                  className="min-h-[38px] px-3 rounded-full hover:bg-white/20 text-white text-xs font-semibold inline-flex items-center gap-1 pressable"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Prev Day
                </button>
                <button
                  type="button"
                  onClick={() => shiftDay(1)}
                  className="min-h-[38px] px-3 rounded-full hover:bg-white/20 text-white text-xs font-semibold inline-flex items-center gap-1 pressable"
                >
                  Next Day
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => setDayViewOpen(false)}
                className="min-h-[38px] px-4 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-semibold pressable"
              >
                Back to Calendar
              </button>
            </div>
          }
        />

        <div className="px-4 sm:px-6 lg:px-0 space-y-5">
          {/* Day Summary Cards */}
          <section className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="card-surface p-4 sm:p-5 flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-[#16A34A]">Money in</div>
                <div className="mt-1 text-xl sm:text-2xl font-bold text-[#16A34A] tabular-nums">
                  +{formatINR(fullDayTotals.income)}
                </div>
              </div>
              <ItemIcon icon={ArrowDownLeft} tone="income" size="lg" />
            </div>

            <div className="card-surface p-4 sm:p-5 flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-[#DC2626]">Money out</div>
                <div className="mt-1 text-xl sm:text-2xl font-bold text-[#DC2626] tabular-nums">
                  −{formatINR(fullDayTotals.expenses)}
                </div>
              </div>
              <ItemIcon icon={ArrowUpRight} tone="expense" size="lg" />
            </div>

            <div className="card-surface p-4 sm:p-5 flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-[#0284C7]">Total entries</div>
                <div className="mt-1 text-xl sm:text-2xl font-bold text-[#0F172A] tabular-nums">
                  {fullDayEntries.length}
                </div>
                <div className="text-xs text-[#64748B] mt-0.5">
                  {memberFilter === 'All' ? 'All family' : memberFilter}
                </div>
              </div>
              <ItemIcon icon={CalendarDays} tone="blue" size="lg" />
            </div>
          </section>

          {/* Full Entries List */}
          <section className="card-surface p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#DBEAFE]">
              <div>
                <h2 className="font-heading text-base sm:text-lg font-bold text-[#0F172A]">
                  Entries on {formatDateDMY(selectedISO)}
                </h2>
                <p className="text-xs text-[#64748B]">
                  Tap any entry to edit details, category, or sub-category
                </p>
              </div>
              {canManage && (
                <button
                  type="button"
                  onClick={() => openAddEntry(selectedISO)}
                  className="min-h-[42px] px-4 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-sm font-semibold shadow-xs pressable inline-flex items-center gap-1.5"
                >
                  <Plus className="h-4 w-4" />
                  Add entry
                </button>
              )}
            </div>

            {fullDayEntries.length === 0 ? (
              <div className="py-6">
                <EmptyState
                  illustration="calendar"
                  title="Nothing recorded on this day"
                  description={`No money in, money out, or transfers on ${formatDateDMY(selectedISO)}.`}
                  actionLabel={canManage ? `Add entry for ${formatDateDMY(selectedISO)}` : undefined}
                  onAction={canManage ? () => openAddEntry(selectedISO) : undefined}
                />
              </div>
            ) : (
              <div className="divide-y divide-[#DBEAFE]/70">
                {fullDayEntries.map((entry) => (
                  <EntryRow
                    key={entry.id}
                    entry={entry}
                    fundAccountName={data.settings.setAsideFundAccount}
                    categories={data.categories}
                    onEdit={canManage ? (e) => openEditEntry(e) : undefined}
                    onRequestDelete={canManage ? (e) => setEntryToDelete(e) : undefined}
                  />
                ))}
              </div>
            )}
          </section>
        </div>

        <ConfirmDialog
          open={Boolean(entryToDelete)}
          title={`Delete entry ${entryToDelete?.id || ''}?`}
          description="Deleting this entry will remove it permanently and update account balances."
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

  // MONTH CALENDAR OVERVIEW
  return (
    <div className="space-y-5 animate-page-enter">
      <ScreenHeader
        variant="calendar"
        title="Calendar"
        subtitle={`${monthTotals.activeDays} active days · Tap any date to open full-screen view`}
        summaryLabel={`Left in ${MONTH_NAMES[monthIdx]}`}
        summaryValue={formatINR(monthTotals.balance)}
        compactValue={`${MONTH_NAMES[monthIdx].slice(0, 3)} ${year}`}
        summaryCaption={
          <div className="flex flex-wrap items-center gap-x-3 tabular-nums text-sky-50">
            <span>In: +{formatINR(monthTotals.income)}</span>
            <span aria-hidden="true">·</span>
            <span>Out: −{formatINR(monthTotals.expenses)}</span>
          </div>
        }
        rightActions={
          <button
            type="button"
            onClick={jumpToToday}
            className="min-h-[42px] px-4 rounded-full bg-white/15 hover:bg-white/25 text-sm font-semibold text-white backdrop-blur-xs pressable whitespace-nowrap"
          >
            Today
          </button>
        }
        bottomContent={
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="inline-flex items-center gap-1.5 bg-white/15 backdrop-blur-xs rounded-full p-1">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-full hover:bg-white/20 text-white pressable"
                aria-label="Previous month"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <span className="font-heading text-base font-bold text-white min-w-[144px] text-center whitespace-nowrap">
                {MONTH_NAMES[monthIdx]} {year}
              </span>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-full hover:bg-white/20 text-white pressable"
                aria-label="Next month"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>

            <select
              aria-label="Filter calendar by member"
              value={memberFilter}
              onChange={(e) => setMemberFilter(e.target.value)}
              className="min-h-[40px] rounded-full bg-white/15 hover:bg-white/22 backdrop-blur-xs px-3.5 py-1.5 text-sm font-semibold text-white focus:outline-none cursor-pointer"
            >
              <option value="All" className="text-slate-900">
                All Family
              </option>
              <option value="Whole Family" className="text-slate-900">
                Whole Family
              </option>
              {data.members.map((m) => (
                <option key={m.id} value={m.name} className="text-slate-900">
                  {m.name}
                </option>
              ))}
            </select>
          </div>
        }
      />

      <div className="px-4 sm:px-6 lg:px-0 space-y-4">
        {/* Top Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm tabular-nums">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#16A34A]">
              <span className="h-2.5 w-2.5 rounded-full bg-[#16A34A]" />
              Money in {formatINR(monthTotals.income)}
            </span>
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#DC2626]">
              <span className="h-2.5 w-2.5 rounded-full bg-[#DC2626]" />
              Money out {formatINR(monthTotals.expenses)}
            </span>
          </div>

          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white border border-[#DBEAFE]">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                viewMode === 'grid'
                  ? 'bg-[#0284C7] text-white'
                  : 'text-[#64748B] hover:bg-[#F0F9FF] hover:text-[#0C4A6E]'
              }`}
            >
              <CalendarDays className="h-3.5 w-3.5" />
              Month Grid
            </button>
            <button
              type="button"
              onClick={() => setViewMode('agenda')}
              className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                viewMode === 'agenda'
                  ? 'bg-[#0284C7] text-white'
                  : 'text-[#64748B] hover:bg-[#F0F9FF] hover:text-[#0C4A6E]'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              Day List
            </button>
          </div>
        </div>

        {/* Full-Width Spacious Calendar */}
        {viewMode === 'grid' ? (
          <section className="rounded-2xl border border-[#DBEAFE] bg-white shadow-[0_2px_10px_-2px_rgba(2,132,199,0.06)] overflow-hidden">
            <div className="grid grid-cols-7 bg-[#F0F9FF] border-b border-[#DBEAFE]">
              {WEEKDAYS_LONG.map((day, idx) => (
                <div
                  key={day}
                  className={`py-3 text-center text-xs font-bold tracking-wide border-r border-[#DBEAFE]/60 last:border-r-0 ${
                    idx === 0 ? 'text-[#DC2626]' : 'text-[#0C4A6E]'
                  }`}
                >
                  <span className="hidden sm:inline">{day}</span>
                  <span className="sm:hidden">{WEEKDAYS_SHORT[idx]}</span>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 bg-[#DBEAFE]/60 gap-px">
              {Array.from({ length: firstWeekday }).map((_, idx) => (
                <div
                  key={`pre-${idx}`}
                  className="min-h-[86px] sm:min-h-[110px] lg:min-h-[126px] bg-[#FCFDFF]"
                />
              ))}

              {Array.from({ length: daysInMonth }).map((_, idx) => {
                const dayNum = idx + 1;
                const iso = `${year}-${pad2(monthIdx + 1)}-${pad2(dayNum)}`;
                const info = dayMap.get(iso);
                const isToday = iso === todayISO;
                const isSelected = iso === selectedISO;
                const hasData = Boolean(info && info.count > 0);
                const weekday = (firstWeekday + idx) % 7;

                return (
                  <button
                    key={iso}
                    type="button"
                    onClick={() => openFullDayView(iso)}
                    className={`min-h-[86px] sm:min-h-[110px] lg:min-h-[126px] p-1.5 sm:p-3 text-left flex flex-col justify-between transition-colors focus-visible:z-10 ${
                      isSelected
                        ? 'bg-[#F0F9FF] ring-2 ring-inset ring-[#0284C7]'
                        : 'bg-white hover:bg-[#F0F9FF]/60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-1 w-full">
                      <span
                        className={`inline-flex items-center justify-center h-6 min-w-6 sm:h-7 sm:min-w-7 px-1 rounded-full text-xs sm:text-sm font-bold tabular-nums ${
                          isToday
                            ? 'bg-[#0284C7] text-white'
                            : isSelected
                            ? 'text-[#0C4A6E]'
                            : weekday === 0
                            ? 'text-[#DC2626]'
                            : 'text-[#0F172A]'
                        }`}
                      >
                        {dayNum}
                      </span>
                      {hasData && info && (
                        <span className="hidden sm:inline-flex items-center justify-center h-5 min-w-5 px-1.5 rounded-full bg-[#F0F9FF] text-[10px] font-semibold text-[#0284C7] tabular-nums">
                          {info.count}
                        </span>
                      )}
                    </div>

                    <div className="w-full space-y-1 tabular-nums overflow-hidden mt-1">
                      {info && info.incP > 0 && (
                        <div className="rounded-md bg-emerald-50 text-[#16A34A] px-1 sm:px-1.5 py-0.5 text-[10px] sm:text-xs font-bold leading-tight truncate">
                          <span className="sm:hidden">
                            +{formatCalendarShort(fromPaise(info.incP))}
                          </span>
                          <span className="hidden sm:inline">
                            +{formatINR(fromPaise(info.incP))}
                          </span>
                        </div>
                      )}
                      {info && info.expP > 0 && (
                        <div className="rounded-md bg-rose-50 text-[#DC2626] px-1 sm:px-1.5 py-0.5 text-[10px] sm:text-xs font-bold leading-tight truncate">
                          <span className="sm:hidden">
                            −{formatCalendarShort(fromPaise(info.expP))}
                          </span>
                          <span className="hidden sm:inline">
                            −{formatINR(fromPaise(info.expP))}
                          </span>
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}

              {Array.from({ length: trailingBlanks }).map((_, idx) => (
                <div
                  key={`post-${idx}`}
                  className="min-h-[86px] sm:min-h-[110px] lg:min-h-[126px] bg-[#FCFDFF]"
                />
              ))}
            </div>
          </section>
        ) : (
          <section className="space-y-3">
            {activeDaysSorted.length === 0 ? (
              <div className="card-surface p-6">
                <EmptyState
                  illustration="calendar"
                  title={`No entries in ${MONTH_NAMES[monthIdx]} ${year}`}
                  description="Tap Today or add an entry to start tracking this month."
                  actionLabel={canManage ? 'Add Entry' : undefined}
                  onAction={canManage ? () => openAddEntry() : undefined}
                />
              </div>
            ) : (
              activeDaysSorted.map(([iso, info]) => (
                <button
                  key={iso}
                  type="button"
                  onClick={() => openFullDayView(iso)}
                  className="w-full text-left card-surface p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 hover:bg-[#F0F9FF]/50 transition-colors"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-heading text-base font-bold text-[#0F172A] tabular-nums">
                        {formatDateDMY(iso)}
                      </span>
                      <span className="text-xs text-[#64748B]">{getWeekdayName(iso)}</span>
                      {iso === todayISO && (
                        <span className="rounded-full bg-[#0284C7] px-2 py-0.5 text-[10px] font-bold text-white">
                          Today
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-[#64748B] mt-0.5">
                      {info.count} {info.count === 1 ? 'entry' : 'entries'} · Tap to open full view
                    </div>
                  </div>

                  <div className="flex items-center gap-4 tabular-nums">
                    {info.incP > 0 && (
                      <div className="text-right">
                        <div className="text-[11px] font-medium text-[#64748B]">Money in</div>
                        <div className="text-sm sm:text-base font-bold text-[#16A34A]">
                          +{formatINR(fromPaise(info.incP))}
                        </div>
                      </div>
                    )}
                    {info.expP > 0 && (
                      <div className="text-right">
                        <div className="text-[11px] font-medium text-[#64748B]">Money out</div>
                        <div className="text-sm sm:text-base font-bold text-[#DC2626]">
                          −{formatINR(fromPaise(info.expP))}
                        </div>
                      </div>
                    )}
                    <ChevronRight className="h-4 w-4 text-[#0284C7] shrink-0" />
                  </div>
                </button>
              ))
            )}
          </section>
        )}
      </div>
    </div>
  );
}

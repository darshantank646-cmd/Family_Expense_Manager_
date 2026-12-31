import React, { useMemo, useRef, useState } from 'react';
import { Filter, Plus, RotateCcw, Search } from 'lucide-react';
import { Entry } from '../types';
import { formatDateDMY, formatINR, fromPaise, toPaise } from '../calc/format';
import { useAppStore } from '../store/AppStore';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState } from '../components/EmptyState';
import { EntryRow } from '../components/EntryRow';
import { ScreenHeader } from '../components/ScreenHeader';

const PAGE_SIZE = 100;

export function EntriesScreen() {
  const { data, openAddEntry, openEditEntry, deleteEntry } = useAppStore();

  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'All' | 'Income' | 'Expense' | 'Transfer'>('All');
  const [memberFilter, setMemberFilter] = useState('All');
  const [accountFilter, setAccountFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);
  const [entryToDelete, setEntryToDelete] = useState<Entry | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const numericQ = q ? Number(q.replace(/,/g, '')) : NaN;
    const isExactNumQuery = q !== '' && Number.isFinite(numericQ);

    return data.entries
      .filter((e) => {
        if (typeFilter !== 'All' && e.type !== typeFilter) return false;
        if (memberFilter !== 'All') {
          if (e.type === 'Expense' && e.spentFor !== memberFilter && e.paidOrEarnedBy !== memberFilter) {
            return false;
          }
          if (e.type !== 'Expense' && e.paidOrEarnedBy !== memberFilter) return false;
        }
        if (accountFilter !== 'All') {
          if (e.account !== accountFilter && e.toAccount !== accountFilter) return false;
        }
        if (categoryFilter !== 'All' && e.category !== categoryFilter) return false;
        if (dateFrom && e.date < dateFrom) return false;
        if (dateTo && e.date > dateTo) return false;

        if (q) {
          const matchesText =
            e.id.toLowerCase().includes(q) ||
            e.description.toLowerCase().includes(q) ||
            e.category.toLowerCase().includes(q) ||
            e.notes.toLowerCase().includes(q) ||
            e.account.toLowerCase().includes(q) ||
            e.toAccount.toLowerCase().includes(q) ||
            e.paidOrEarnedBy.toLowerCase().includes(q) ||
            e.spentFor.toLowerCase().includes(q);
          const matchesExactAmount = isExactNumQuery && e.amount === numericQ;
          if (!matchesText && !matchesExactAmount) return false;
        }
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  }, [
    data.entries,
    query,
    typeFilter,
    memberFilter,
    accountFilter,
    categoryFilter,
    dateFrom,
    dateTo,
  ]);

  const summary = useMemo(() => {
    let incP = 0;
    let expP = 0;
    for (const e of filtered) {
      if (e.type === 'Income') incP += toPaise(e.amount);
      else if (e.type === 'Expense') expP += toPaise(e.amount);
    }
    return {
      income: fromPaise(incP),
      expenses: fromPaise(expP),
      net: fromPaise(incP - expP),
    };
  }, [filtered]);

  const visibleEntries = useMemo(
    () => filtered.slice(0, visibleLimit),
    [filtered, visibleLimit]
  );

  const groupedDays = useMemo(() => {
    const dayTotals = new Map<string, { incP: number; expP: number }>();
    for (const e of filtered) {
      const cur = dayTotals.get(e.date) ?? { incP: 0, expP: 0 };
      if (e.type === 'Income') cur.incP += toPaise(e.amount);
      else if (e.type === 'Expense') cur.expP += toPaise(e.amount);
      dayTotals.set(e.date, cur);
    }

    const groups: Array<{
      date: string;
      income: number;
      expenses: number;
      items: Entry[];
    }> = [];

    for (const e of visibleEntries) {
      const last = groups[groups.length - 1];
      if (last && last.date === e.date) {
        last.items.push(e);
      } else {
        const dt = dayTotals.get(e.date) ?? { incP: 0, expP: 0 };
        groups.push({
          date: e.date,
          income: fromPaise(dt.incP),
          expenses: fromPaise(dt.expP),
          items: [e],
        });
      }
    }
    return groups;
  }, [filtered, visibleEntries]);

  const activeFilterCount =
    (typeFilter !== 'All' ? 1 : 0) +
    (memberFilter !== 'All' ? 1 : 0) +
    (accountFilter !== 'All' ? 1 : 0) +
    (categoryFilter !== 'All' ? 1 : 0) +
    (dateFrom ? 1 : 0) +
    (dateTo ? 1 : 0);

  const resetAll = () => {
    setQuery('');
    setTypeFilter('All');
    setMemberFilter('All');
    setAccountFilter('All');
    setCategoryFilter('All');
    setDateFrom('');
    setDateTo('');
    setVisibleLimit(PAGE_SIZE);
  };

  const selectCls =
    'w-full min-h-[44px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-[#F0F9FF]/60 dark:bg-[#0B1220] px-3 py-2 text-sm text-[#0F172A] dark:text-[#E2E8F0] focus:border-[#0284C7] focus:outline-none';

  return (
    <div className="space-y-5">
      <ScreenHeader
        variant="entries"
        title="Entries"
        subtitle={`${filtered.length.toLocaleString('en-IN')} ${
          filtered.length === 1 ? 'entry' : 'entries'
        } shown`}
        summaryLabel="Net for shown entries"
        summaryValue={formatINR(summary.net)}
        compactValue={`${filtered.length.toLocaleString('en-IN')} items`}
        summaryCaption={
          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 tabular-nums text-sky-100">
            <span>Money in: +{formatINR(summary.income)}</span>
            <span aria-hidden="true">·</span>
            <span>Money out: −{formatINR(summary.expenses)}</span>
          </div>
        }
        rightActions={
          <>
            <button
              type="button"
              onClick={() => searchInputRef.current?.focus()}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full bg-white/15 hover:bg-white/25 text-white backdrop-blur-xs pressable"
              aria-label="Focus search box"
            >
              <Search className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => setShowFilters((s) => !s)}
              className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full backdrop-blur-xs pressable ${
                showFilters || activeFilterCount > 0
                  ? 'bg-white text-[#4F46E5] shadow-sm'
                  : 'bg-white/15 hover:bg-white/25 text-white'
              }`}
              aria-label="Toggle entry filters"
              aria-expanded={showFilters}
            >
              <Filter className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => openAddEntry()}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full bg-white/15 hover:bg-white/25 text-white backdrop-blur-xs pressable"
              aria-label="Add new entry"
            >
              <Plus className="h-5 w-5" />
            </button>
          </>
        }
      />

      <div className="px-4 sm:px-6 lg:px-0 space-y-4">
        {/* Search & Filter Controls */}
        <section className="card-surface p-4 space-y-3">
          <div className="flex items-center gap-2.5">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-[#64748B] dark:text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setVisibleLimit(PAGE_SIZE);
                }}
                placeholder="Search description, category, member, notes, or amount..."
                aria-label="Search entries"
                className="w-full min-h-[44px] rounded-full border border-[#DBEAFE] dark:border-slate-700 bg-[#F0F9FF]/60 dark:bg-[#0B1220] pl-10 pr-4 py-2 text-sm text-[#0F172A] dark:text-[#E2E8F0] focus:bg-white dark:focus:bg-[#0B1220] focus:border-[#0284C7] focus:outline-none"
              />
            </div>

            {(query || activeFilterCount > 0) && (
              <button
                type="button"
                onClick={resetAll}
                className="min-h-[44px] px-3.5 rounded-full border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-[#111C33] text-sm font-semibold text-[#0284C7] dark:text-[#38BDF8] hover:bg-[#F0F9FF] dark:hover:bg-slate-800 pressable inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <RotateCcw className="h-4 w-4" />
                Clear
              </button>
            )}
          </div>

          {/* Type Segmented Control */}
          <div className="grid grid-cols-4 gap-1.5 p-1 bg-[#F0F9FF] dark:bg-[#0B1220] rounded-full">
            {(['All', 'Income', 'Expense', 'Transfer'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setTypeFilter(t);
                  setVisibleLimit(PAGE_SIZE);
                }}
                className={`min-h-[40px] rounded-full text-xs sm:text-sm font-semibold pressable whitespace-nowrap ${
                  typeFilter === t
                    ? 'bg-[#0284C7] text-white shadow-xs'
                    : 'text-[#64748B] dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          {showFilters && (
            <div className="pt-3 border-t border-[#DBEAFE] dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div>
                <label htmlFor="ent-member" className="block text-xs font-semibold text-[#64748B] dark:text-slate-400 mb-1">
                  Member
                </label>
                <select
                  id="ent-member"
                  value={memberFilter}
                  onChange={(e) => setMemberFilter(e.target.value)}
                  className={selectCls}
                >
                  <option value="All">All Members</option>
                  <option value="Whole Family">Whole Family</option>
                  {data.members.map((m) => (
                    <option key={m.id} value={m.name}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="ent-account" className="block text-xs font-semibold text-[#64748B] dark:text-slate-400 mb-1">
                  Account
                </label>
                <select
                  id="ent-account"
                  value={accountFilter}
                  onChange={(e) => setAccountFilter(e.target.value)}
                  className={selectCls}
                >
                  <option value="All">All Accounts</option>
                  {data.accounts.map((a) => (
                    <option key={a.id} value={a.name}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="ent-cat" className="block text-xs font-semibold text-[#64748B] dark:text-slate-400 mb-1">
                  Category
                </label>
                <select
                  id="ent-cat"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className={selectCls}
                >
                  <option value="All">All Categories</option>
                  <option value="Transfer">Transfer</option>
                  {data.categories.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="ent-from" className="block text-xs font-semibold text-[#64748B] dark:text-slate-400 mb-1">
                  From Date
                </label>
                <input
                  id="ent-from"
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className={selectCls}
                />
              </div>

              <div>
                <label htmlFor="ent-to" className="block text-xs font-semibold text-[#64748B] dark:text-slate-400 mb-1">
                  To Date
                </label>
                <input
                  id="ent-to"
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className={selectCls}
                />
              </div>
            </div>
          )}
        </section>

        {/* Grouped Entries by Day */}
        {groupedDays.length === 0 ? (
          <div className="card-surface">
            <EmptyState
              illustration="entries"
              title={data.entries.length === 0 ? 'No entries recorded yet' : 'No matching entries'}
              description={
                data.entries.length === 0
                  ? 'Start recording your family money in, money out, and transfers to see your daily list here.'
                  : 'Try broadening your search text or clearing some of the active filters.'
              }
              actionLabel={data.entries.length === 0 ? 'Add your first entry' : 'Clear filters'}
              onAction={data.entries.length === 0 ? () => openAddEntry() : resetAll}
            />
          </div>
        ) : (
          <div className="space-y-3.5">
            {groupedDays.map((group) => (
              <section key={group.date} className="card-surface px-4 sm:px-5 py-3.5">
                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#DBEAFE] dark:border-slate-800">
                  <h2 className="font-heading text-sm font-bold text-[#0F172A] dark:text-[#E2E8F0] tabular-nums">
                    {formatDateDMY(group.date)}
                  </h2>
                  <div className="flex items-center gap-3 text-xs font-bold tabular-nums">
                    {group.income > 0 && (
                      <span className="text-[#16A34A] dark:text-emerald-400">
                        +{formatINR(group.income)}
                      </span>
                    )}
                    {group.expenses > 0 && (
                      <span className="text-[#DC2626] dark:text-red-400">
                        −{formatINR(group.expenses)}
                      </span>
                    )}
                  </div>
                </div>

                <div>
                  {group.items.map((entry) => (
                    <EntryRow
                      key={entry.id}
                      entry={entry}
                      fundAccountName={data.settings.setAsideFundAccount}
                      categories={data.categories}
                      onEdit={openEditEntry}
                      onRequestDelete={(e) => setEntryToDelete(e)}
                    />
                  ))}
                </div>
              </section>
            ))}

            {filtered.length > visibleLimit && (
              <div className="flex justify-center pt-2">
                <button
                  type="button"
                  onClick={() => setVisibleLimit((prev) => prev + PAGE_SIZE)}
                  className="min-h-[44px] px-6 py-2.5 rounded-full border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-[#111C33] text-sm font-semibold text-[#0C4A6E] dark:text-[#38BDF8] hover:bg-[#F0F9FF] dark:hover:bg-slate-800 shadow-xs pressable"
                >
                  Show more ({(filtered.length - visibleLimit).toLocaleString('en-IN')} remaining)
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(entryToDelete)}
        title={`Delete entry ${entryToDelete?.id || ''}?`}
        description="Deleting this entry removes it from your ledger and updates account balances immediately."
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

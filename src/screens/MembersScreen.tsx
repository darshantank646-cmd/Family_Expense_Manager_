import React, { useMemo, useState } from 'react';
import { ArrowRight, Check, Pencil, Plus, ShieldCheck, X } from 'lucide-react';
import { computeCategoryMemberMatrix, filterEntries } from '../calc/calc';
import { formatINR, MONTH_NAMES } from '../calc/format';
import { resolveCategoryIcon } from '../data/icons';
import { useAppStore } from '../store/AppStore';
import { getRoleLabel } from '../store/accessStore';
import { EmptyState } from '../components/EmptyState';
import { ItemIcon } from '../components/ItemIcon';
import { MemberAvatar } from '../components/MemberAvatar';
import { ScreenHeader } from '../components/ScreenHeader';

export function MembersScreen() {
  const {
    data,
    filter,
    availableFYs,
    addMember,
    updateMember,
    showToast,
    setScreen,
    accessConfig,
    canManage,
  } = useAppStore();

  const [newName, setNewName] = useState('');
  const [newRelation, setNewRelation] = useState('');
  const [formError, setFormError] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editRelation, setEditRelation] = useState('');

  const [matrixFY, setMatrixFY] = useState(filter.fy);
  const [matrixMonth, setMatrixMonth] = useState('All');

  const periodEntries = useMemo(
    () =>
      filterEntries(
        data.entries,
        { fy: matrixFY, month: matrixFY === 'All' ? 'All' : matrixMonth },
        data.settings.yearStartMonth
      ),
    [data.entries, matrixFY, matrixMonth, data.settings.yearStartMonth]
  );

  const matrix = useMemo(
    () => computeCategoryMemberMatrix(data.members, periodEntries),
    [data.members, periodEntries]
  );

  const activeCount = useMemo(
    () => data.members.filter((m) => m.status === 'Active').length,
    [data.members]
  );

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const res = addMember(newName, newRelation);
    if (!res.ok) {
      setFormError(res.error || 'Could not add member');
      return;
    }
    setNewName('');
    setNewRelation('');
    setFormError('');
    showToast('Member added ✓', 'success');
  };

  const startEdit = (id: string, name: string, relation: string) => {
    setEditingId(id);
    setEditName(name);
    setEditRelation(relation);
  };

  const saveEdit = (id: string) => {
    const res = updateMember(id, { name: editName, relation: editRelation });
    if (!res.ok) {
      showToast(res.error || 'Could not update member', 'danger');
      return;
    }
    setEditingId(null);
    showToast('Member updated ✓', 'success');
  };

  const toggleStatus = (id: string, current: 'Active' | 'Inactive') => {
    const next = current === 'Active' ? 'Inactive' : 'Active';
    updateMember(id, { status: next });
    showToast(`Member marked ${next}`, 'neutral');
  };

  const inputCls =
    'min-h-[44px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3.5 py-2 text-sm text-[#0F172A] dark:text-[#E2E8F0] focus:border-[#0284C7] focus:outline-none';

  return (
    <div className="space-y-5">
      <ScreenHeader
        variant="members"
        title="Members"
        subtitle={`${activeCount} active · ${data.members.length} of 10 slots used`}
        summaryLabel="Total family spending"
        summaryValue={formatINR(matrix.grandTotal)}
        compactValue={`${activeCount} members`}
        summaryLeading={<MemberAvatar name="All family" size="xl" onDarkHeader />}
        rightActions={
          <button
            type="button"
            onClick={() => setScreen('member-view')}
            className="min-h-[44px] px-4 rounded-full bg-white/15 hover:bg-white/25 text-sm font-semibold text-white backdrop-blur-xs pressable inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <span>Member View</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        }
      />

      <div className="px-4 sm:px-6 lg:px-0 space-y-5">
        {/* Manage Members Card */}
        <section className="card-surface p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-heading text-base sm:text-lg font-bold text-[#0F172A] dark:text-[#E2E8F0]">
                Family members
              </h2>
              <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
                Up to 10 members. Renaming a member updates all past entries automatically.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setScreen('settings')}
              className="min-h-[44px] px-4 rounded-full border border-[#DBEAFE] dark:border-slate-700 bg-[#F0F9FF] dark:bg-sky-950/50 text-[#0C4A6E] dark:text-[#38BDF8] text-xs font-semibold hover:bg-[#E0F2FE]/80 dark:hover:bg-blue-900/50 pressable inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <ShieldCheck className="h-4 w-4 text-[#0284C7] dark:text-[#38BDF8]" />
              {canManage ? 'Manage Access & Co-Managers' : 'View Access Info'}
            </button>
          </div>

          <div className="divide-y divide-[#DBEAFE]/80 dark:divide-slate-800">
            {data.members.map((member) => {
              const isEditing = editingId === member.id;
              const linkedAccess = accessConfig.users.find(
                (u) =>
                  u.memberName.toLowerCase() === member.name.toLowerCase() ||
                  u.name.toLowerCase() === member.name.toLowerCase()
              );
              return (
                <div
                  key={member.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  {isEditing ? (
                    <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        placeholder="Member name"
                        aria-label="Member name"
                        className={inputCls}
                      />
                      <input
                        type="text"
                        value={editRelation}
                        onChange={(e) => setEditRelation(e.target.value)}
                        placeholder="Relation (e.g. Father, Mother, Son)"
                        aria-label="Member relation"
                        className={inputCls}
                      />
                    </div>
                  ) : (
                    <div className="flex items-center gap-3 min-w-0">
                      <MemberAvatar name={member.name} size="md" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className={`text-sm sm:text-[15px] font-semibold truncate ${
                              member.status === 'Inactive'
                                ? 'text-slate-400 line-through'
                                : 'text-[#0F172A] dark:text-[#E2E8F0]'
                            }`}
                          >
                            {member.name}
                          </span>
                          <span className="text-xs text-[#64748B] dark:text-slate-400 tabular-nums">
                            {member.id}
                          </span>
                        </div>
                        <div className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
                          {member.relation || 'No relation set'} ·{' '}
                          <span
                            className={
                              member.status === 'Active'
                                ? 'text-[#16A34A] dark:text-emerald-400 font-semibold'
                                : 'text-slate-400 font-medium'
                            }
                          >
                            {member.status}
                          </span>
                          {linkedAccess && (
                            <>
                              {' · '}
                              <span
                                className={
                                  linkedAccess.role === 'viewer'
                                    ? 'text-[#64748B] dark:text-slate-300 font-medium'
                                    : 'text-[#0284C7] dark:text-[#38BDF8] font-semibold'
                                }
                              >
                                {getRoleLabel(linkedAccess.role)}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {canManage && (
                    <div className="flex items-center gap-2 shrink-0">
                      {isEditing ? (
                        <>
                          <button
                            type="button"
                            onClick={() => saveEdit(member.id)}
                            className="min-h-[44px] px-4 rounded-full bg-gradient-to-r from-[#0284C7] to-[#0EA5E9] text-white text-xs font-semibold pressable inline-flex items-center gap-1"
                          >
                            <Check className="h-4 w-4" />
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="min-h-[44px] px-3.5 rounded-full border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-[#0B1220] text-[#64748B] dark:text-slate-300 text-xs font-semibold pressable inline-flex items-center gap-1"
                          >
                            <X className="h-4 w-4" />
                            Cancel
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => startEdit(member.id, member.name, member.relation)}
                            className="min-h-[44px] px-3.5 rounded-full border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-[#0B1220] text-[#0F172A] dark:text-[#E2E8F0] text-xs font-semibold hover:bg-[#F0F9FF] dark:hover:bg-slate-800 pressable inline-flex items-center gap-1.5"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleStatus(member.id, member.status)}
                            className="min-h-[44px] px-3.5 rounded-full border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-[#0B1220] text-[#64748B] dark:text-slate-300 text-xs font-semibold hover:bg-[#F0F9FF] dark:hover:bg-slate-800 pressable whitespace-nowrap"
                          >
                            {member.status === 'Active' ? 'Deactivate' : 'Activate'}
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Add Member Form */}
          {!canManage ? (
            <p className="pt-3 border-t border-[#DBEAFE] dark:border-slate-800 text-xs text-[#64748B] dark:text-slate-400">
              View-only access. Sign in as an Owner or Co-Manager to add or edit family members.
            </p>
          ) : data.members.length < 10 ? (
            <form
              onSubmit={handleAdd}
              className="pt-4 border-t border-[#DBEAFE] dark:border-slate-800 space-y-2.5"
            >
              <div className="text-sm font-semibold text-[#0F172A] dark:text-[#E2E8F0]">
                Add a family member
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => {
                    setNewName(e.target.value);
                    setFormError('');
                  }}
                  placeholder="Name (e.g. Rajesh)"
                  className={inputCls}
                />
                <input
                  type="text"
                  value={newRelation}
                  onChange={(e) => setNewRelation(e.target.value)}
                  placeholder="Relation (optional)"
                  className={inputCls}
                />
                <button
                  type="submit"
                  className="min-h-[44px] px-5 rounded-full bg-gradient-to-r from-[#0284C7] to-[#0EA5E9] text-white text-sm font-semibold shadow-md hover:brightness-105 pressable inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  <Plus className="h-4 w-4" />
                  Add Member
                </button>
              </div>
              {formError && (
                <p className="text-xs font-semibold text-[#DC2626] dark:text-red-400">
                  {formError}
                </p>
              )}
            </form>
          ) : (
            <p className="pt-3 border-t border-[#DBEAFE] dark:border-slate-800 text-xs text-[#64748B] dark:text-slate-400">
              Maximum of 10 family members reached. You can rename or deactivate existing members above.
            </p>
          )}
        </section>

        {/* Who Spent On What Matrix */}
        <section className="card-surface p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-heading text-base sm:text-lg font-bold text-[#0F172A] dark:text-[#E2E8F0]">
                Who spent on what
              </h2>
              <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
                Spending categories broken down by Whole Family and each member
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select
                aria-label="Matrix financial year"
                value={matrixFY}
                onChange={(e) => {
                  setMatrixFY(e.target.value);
                  if (e.target.value === 'All') setMatrixMonth('All');
                }}
                className="min-h-[44px] rounded-full border border-[#DBEAFE] dark:border-slate-700 bg-[#F0F9FF]/60 dark:bg-[#0B1220] px-4 py-2 text-sm font-semibold text-[#0F172A] dark:text-[#E2E8F0]"
              >
                <option value="All">All Years</option>
                {availableFYs.map((fy) => (
                  <option key={fy} value={fy}>
                    FY {fy}
                  </option>
                ))}
              </select>
              <select
                aria-label="Matrix month"
                value={matrixFY === 'All' ? 'All' : matrixMonth}
                disabled={matrixFY === 'All'}
                onChange={(e) => setMatrixMonth(e.target.value)}
                className="min-h-[44px] rounded-full border border-[#DBEAFE] dark:border-slate-700 bg-[#F0F9FF]/60 dark:bg-[#0B1220] px-4 py-2 text-sm font-semibold text-[#0F172A] dark:text-[#E2E8F0] disabled:opacity-50"
              >
                <option value="All">All Months</option>
                {MONTH_NAMES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {matrix.rows.length === 0 ? (
            <EmptyState
              illustration="members"
              title="No expenses for this period"
              description="Record expenses with a Spent For recipient to see the family breakdown table."
            />
          ) : (
            <div className="overflow-x-auto -mx-5 px-5">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="border-b border-[#DBEAFE] dark:border-slate-800 text-xs text-[#64748B] dark:text-slate-400">
                    <th className="py-2.5 pr-4 text-left font-semibold sticky left-0 bg-white dark:bg-[#111C33]">
                      Category
                    </th>
                    {matrix.columns.map((col) => (
                      <th key={col} className="py-2.5 px-3 text-right font-semibold whitespace-nowrap">
                        {col}
                      </th>
                    ))}
                    <th className="py-2.5 pl-3 text-right font-bold text-[#0F172A] dark:text-[#E2E8F0] whitespace-nowrap">
                      Total
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DBEAFE]/70 dark:divide-slate-800">
                  {matrix.rows.map((row) => {
                    const CatIcon = resolveCategoryIcon(row.category, data.categories, 'Expense');
                    return (
                      <tr key={row.category} className="hover:bg-[#F0F9FF]/50 dark:hover:bg-slate-800/50">
                        <td className="py-2.5 pr-4 font-medium text-[#0F172A] dark:text-[#E2E8F0] whitespace-nowrap sticky left-0 bg-white dark:bg-[#111C33]">
                          <div className="flex items-center gap-2.5">
                            <ItemIcon icon={CatIcon} tone="expense" size="sm" />
                            <span>{row.category}</span>
                          </div>
                        </td>
                        {matrix.columns.map((col) => (
                          <td
                            key={col}
                            className="py-2.5 px-3 text-right tabular-nums text-[#64748B] dark:text-slate-300 whitespace-nowrap"
                          >
                            {row.values[col] > 0 ? formatINR(row.values[col]) : '—'}
                          </td>
                        ))}
                        <td className="py-2.5 pl-3 text-right font-bold tabular-nums text-[#DC2626] dark:text-red-400 whitespace-nowrap">
                          {formatINR(row.total)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-[#DBEAFE] dark:border-slate-700 bg-[#F0F9FF]/60 dark:bg-[#0B1220]/60 font-bold">
                    <td className="py-3 pr-4 text-[#0F172A] dark:text-[#E2E8F0] sticky left-0 bg-[#F0F9FF] dark:bg-[#0B1220]">
                      Total
                    </td>
                    {matrix.columns.map((col) => (
                      <td
                        key={col}
                        className="py-3 px-3 text-right tabular-nums text-[#0F172A] dark:text-[#E2E8F0] whitespace-nowrap"
                      >
                        {formatINR(matrix.columnTotals[col] ?? 0)}
                      </td>
                    ))}
                    <td className="py-3 pl-3 text-right tabular-nums text-[#DC2626] dark:text-red-400 whitespace-nowrap">
                      {formatINR(matrix.grandTotal)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

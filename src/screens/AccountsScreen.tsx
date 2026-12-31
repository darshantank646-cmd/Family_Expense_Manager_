import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  Landmark,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { Account, AccountType } from '../types';
import { computeAllAccountBalances, getAccountUsageCount } from '../calc/calc';
import { formatINR } from '../calc/format';
import { resolveAccountIcon } from '../data/icons';
import { useAppStore } from '../store/AppStore';
import { AnimatedNumber } from '../components/AnimatedNumber';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState } from '../components/EmptyState';
import { InfoTooltip } from '../components/InfoTooltip';
import { ItemIcon } from '../components/ItemIcon';
import { ScreenHeader } from '../components/ScreenHeader';

const ACCOUNT_TYPES: AccountType[] = [
  'Cash',
  'Bank',
  'Savings',
  'Wallet',
  'Credit Card',
  'Fund',
  'Other',
];

export function AccountsScreen() {
  const { data, addAccount, updateAccount, deleteAccount, showToast } = useAppStore();

  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState<AccountType>('Bank');
  const [newOwner, setNewOwner] = useState('Family');
  const [newOpening, setNewOpening] = useState('0');
  const [formError, setFormError] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editType, setEditType] = useState<AccountType>('Bank');
  const [editOwner, setEditOwner] = useState('Family');
  const [editOpening, setEditOpening] = useState('0');

  const [deleteTarget, setDeleteTarget] = useState<Account | null>(null);

  const balances = useMemo(
    () => computeAllAccountBalances(data.accounts, data.entries, data.settings),
    [data.accounts, data.entries, data.settings]
  );

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const res = addAccount({
      name: newName,
      type: newType,
      owner: newOwner,
      openingBalance: Number(newOpening) || 0,
      status: 'Active',
    });
    if (!res.ok) {
      setFormError(res.error || 'Could not add account');
      return;
    }
    setNewName('');
    setNewOpening('0');
    setFormError('');
    showToast('Account added', 'success');
  };

  const startEdit = (acc: Account) => {
    setEditingId(acc.id);
    setEditName(acc.name);
    setEditType(acc.type);
    setEditOwner(acc.owner);
    setEditOpening(String(acc.openingBalance));
  };

  const saveEdit = (id: string) => {
    const res = updateAccount(id, {
      name: editName,
      type: editType,
      owner: editOwner,
      openingBalance: Number(editOpening) || 0,
    });
    if (!res.ok) {
      showToast(res.error || 'Could not update account', 'danger');
      return;
    }
    setEditingId(null);
    showToast('Account updated', 'success');
  };

  const handleToggleStatus = (acc: Account) => {
    const next = acc.status === 'Active' ? 'Inactive' : 'Active';
    updateAccount(acc.id, { status: next });
    showToast(`${acc.name} marked ${next}`, 'neutral');
  };

  const handleTryDelete = (acc: Account) => {
    const usage = getAccountUsageCount(data.entries, acc.name);
    if (acc.name === data.settings.setAsideFundAccount) {
      showToast('Cannot delete the active set-aside fund account', 'danger');
      return;
    }
    if (usage > 0) {
      showToast(
        `${acc.name} is used in ${usage} ${usage === 1 ? 'entry' : 'entries'}. Deactivate it instead.`,
        'danger'
      );
      return;
    }
    setDeleteTarget(acc);
  };

  return (
    <div className="space-y-5">
      <ScreenHeader
        variant="more"
        title="Accounts"
        subtitle="Cash, banks, wallets, cards & fund"
        summaryLabel="All accounts now"
        summaryValue={<AnimatedNumber value={balances.total} format="inr" />}
        compactValue={formatINR(balances.total)}
        summaryCaption={`Assets ${formatINR(balances.assets)} · Liabilities ${formatINR(
          balances.liabilities
        )}`}
      />

      <div className="px-4 sm:px-6 lg:px-0 space-y-5">
        {/* Assets / Liabilities / Total Summary */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div className="card-surface p-5">
            <div className="flex items-center gap-2 text-sm font-medium text-[#64748B] dark:text-slate-400">
              <span className="h-7 w-7 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-[#16A34A] dark:text-emerald-400 inline-flex items-center justify-center">
                <ArrowDownLeft className="h-4 w-4" />
              </span>
              <span>What you have (Assets)</span>
            </div>
            <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#16A34A] dark:text-emerald-400">
              {formatINR(balances.assets)}
            </div>
            <div className="mt-1 text-xs text-[#64748B] dark:text-slate-400">
              Sum of positive balances
            </div>
          </div>

          <div className="card-surface p-5">
            <div className="flex items-center gap-2 text-sm font-medium text-[#64748B] dark:text-slate-400">
              <span className="h-7 w-7 rounded-full bg-red-50 dark:bg-red-950/60 text-[#DC2626] dark:text-red-400 inline-flex items-center justify-center">
                <ArrowUpRight className="h-4 w-4" />
              </span>
              <span>What you owe (Liabilities)</span>
            </div>
            <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#DC2626] dark:text-red-400">
              {formatINR(balances.liabilities)}
            </div>
            <div className="mt-1 text-xs text-[#64748B] dark:text-slate-400">
              Credit card payable & negative balances
            </div>
          </div>

          <div className="card-surface p-5">
            <div className="flex items-center justify-between gap-2 text-sm font-medium text-[#64748B] dark:text-slate-400">
              <span>Net Balance</span>
              <InfoTooltip
                label="How net balance works"
                text="Each account starts from its opening balance and updates automatically whenever you add income, expenses, transfers, or set-aside shares."
              />
            </div>
            <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#0C4A6E] dark:text-[#38BDF8]">
              {formatINR(balances.total)}
            </div>
            <div className="mt-1 text-xs text-[#64748B] dark:text-slate-400">
              All accounts combined
            </div>
          </div>
        </section>

        {/* Accounts List */}
        <section className="card-surface p-5">
          <h2 className="font-heading text-base font-bold text-[#0F172A] dark:text-[#E2E8F0]">
            All Accounts
          </h2>
          <p className="text-sm text-[#64748B] dark:text-slate-400 mt-0.5">
            Balances update automatically from opening balance, money in, money out, transfers, and
            set-aside shares.
          </p>

          {data.accounts.length === 0 ? (
            <EmptyState
              illustration="accounts"
              icon={Landmark}
              title="No accounts yet"
              description="Add a Cash, Bank, Wallet, or Credit Card account below to start tracking balances."
            />
          ) : (
            <div className="mt-4 divide-y divide-[#DBEAFE]/80 dark:divide-slate-800">
              {data.accounts.map((acc) => {
                const liveBal = balances.byName[acc.name] ?? 0;
                const usage = getAccountUsageCount(data.entries, acc.name);
                const isFund = acc.name === data.settings.setAsideFundAccount;
                const isCCPayable = acc.type === 'Credit Card' && liveBal < 0;
                const isLowAlert =
                  acc.status === 'Active' &&
                  acc.type !== 'Credit Card' &&
                  acc.type !== 'Fund' &&
                  liveBal >= 0 &&
                  liveBal < data.settings.lowBalance;
                const isNegAlert =
                  acc.status === 'Active' &&
                  acc.type !== 'Credit Card' &&
                  acc.type !== 'Fund' &&
                  liveBal < 0;
                const isEditing = editingId === acc.id;
                const AccIcon = resolveAccountIcon(acc.type);

                return (
                  <div key={acc.id} className="py-4 first:pt-2 last:pb-1 space-y-3">
                    {isEditing ? (
                      <div className="space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                          <div>
                            <label className="block text-xs font-semibold text-[#64748B] dark:text-slate-400 mb-1">
                              Name
                            </label>
                            <input
                              type="text"
                              value={editName}
                              onChange={(e) => setEditName(e.target.value)}
                              className="w-full min-h-[44px] rounded-xl border border-[#0284C7] bg-white dark:bg-[#0B1220] px-3 py-2 text-sm text-[#0F172A] dark:text-[#E2E8F0]"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-[#64748B] dark:text-slate-400 mb-1">
                              Type
                            </label>
                            <select
                              value={editType}
                              onChange={(e) => setEditType(e.target.value as AccountType)}
                              className="w-full min-h-[44px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm text-[#0F172A] dark:text-[#E2E8F0]"
                            >
                              {ACCOUNT_TYPES.map((t) => (
                                <option key={t} value={t}>
                                  {t}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-[#64748B] dark:text-slate-400 mb-1">
                              Owner
                            </label>
                            <select
                              value={editOwner}
                              onChange={(e) => setEditOwner(e.target.value)}
                              className="w-full min-h-[44px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm text-[#0F172A] dark:text-[#E2E8F0]"
                            >
                              <option value="Family">Family</option>
                              {data.members.map((m) => (
                                <option key={m.id} value={m.name}>
                                  {m.name}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-[#64748B] dark:text-slate-400 mb-1">
                              Opening Balance (₹)
                            </label>
                            <input
                              type="number"
                              step="0.01"
                              value={editOpening}
                              onChange={(e) => setEditOpening(e.target.value)}
                              className="w-full min-h-[44px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm font-mono tabular-nums text-[#0F172A] dark:text-[#E2E8F0]"
                            />
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => saveEdit(acc.id)}
                            className="min-h-[44px] px-5 rounded-full bg-gradient-to-r from-[#0284C7] to-[#0EA5E9] text-white text-xs font-semibold hover:brightness-105 pressable inline-flex items-center gap-1.5"
                          >
                            <Check className="h-4 w-4" />
                            Save changes
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="min-h-[44px] px-4 rounded-full border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-[#0B1220] text-[#64748B] dark:text-slate-300 text-xs font-semibold hover:bg-[#F0F9FF] dark:hover:bg-slate-800 pressable inline-flex items-center gap-1"
                          >
                            <X className="h-4 w-4" />
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          <ItemIcon
                            icon={AccIcon}
                            tone={isCCPayable || isNegAlert ? 'expense' : isFund ? 'cyan' : 'blue'}
                          />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                              <span
                                className={`text-sm font-bold ${
                                  acc.status === 'Inactive'
                                    ? 'text-slate-400 line-through'
                                    : 'text-[#0F172A] dark:text-[#E2E8F0]'
                                }`}
                              >
                                {acc.name}
                              </span>
                              <span className="text-xs font-mono text-slate-400">{acc.id}</span>
                              {isFund && (
                                <span className="text-xs font-semibold text-[#0284C7] dark:text-[#38BDF8]">
                                  · Set-Aside Fund
                                </span>
                              )}
                            </div>

                            <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-[#64748B] dark:text-slate-400">
                              <span>{acc.type}</span>
                              <span aria-hidden="true">·</span>
                              <span>Owner: {acc.owner}</span>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">
                                Opening: {formatINR(acc.openingBalance)}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">
                                Used {usage} {usage === 1 ? 'time' : 'times'}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span
                                className={
                                  acc.status === 'Active'
                                    ? 'text-[#16A34A] dark:text-emerald-400 font-semibold'
                                    : 'text-slate-400 font-medium'
                                }
                              >
                                {acc.status}
                              </span>
                            </div>

                            {isCCPayable && (
                              <div className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#DC2626] dark:text-red-400">
                                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                                <span>
                                  Card payable: {formatINR(Math.abs(liveBal))} (pay via Transfer
                                  from Bank)
                                </span>
                              </div>
                            )}
                            {isNegAlert && (
                              <div className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#DC2626] dark:text-red-400">
                                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                                <span>Negative balance alert</span>
                              </div>
                            )}
                            {isLowAlert && (
                              <div className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-amber-600 dark:text-amber-400">
                                <AlertTriangle className="h-3.5 w-3.5 text-[#F59E0B] shrink-0" />
                                <span>
                                  Below low-balance alert ({formatINR(data.settings.lowBalance)})
                                </span>
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                          <div className="text-left sm:text-right">
                            <div
                              className={`text-base sm:text-lg font-bold font-mono tabular-nums ${
                                liveBal < 0
                                  ? 'text-[#DC2626] dark:text-red-400'
                                  : isFund
                                  ? 'text-[#0284C7] dark:text-[#38BDF8]'
                                  : 'text-[#0F172A] dark:text-[#E2E8F0]'
                              }`}
                            >
                              {formatINR(liveBal)}
                            </div>
                            {isCCPayable && (
                              <div className="text-[11px] font-semibold text-[#DC2626] dark:text-red-400">
                                Card payable
                              </div>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => startEdit(acc)}
                              className="min-h-[44px] px-3.5 rounded-full border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-[#0B1220] text-[#0F172A] dark:text-[#E2E8F0] text-xs font-semibold hover:bg-[#F0F9FF] dark:hover:bg-slate-800 pressable inline-flex items-center gap-1"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleStatus(acc)}
                              className="min-h-[44px] px-3.5 rounded-full border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-[#0B1220] text-[#64748B] dark:text-slate-300 text-xs font-semibold hover:bg-[#F0F9FF] dark:hover:bg-slate-800 pressable whitespace-nowrap"
                            >
                              {acc.status === 'Active' ? 'Deactivate' : 'Activate'}
                            </button>
                            {usage === 0 && !isFund && (
                              <button
                                type="button"
                                onClick={() => handleTryDelete(acc)}
                                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-[#0B1220] text-slate-400 hover:text-[#DC2626] hover:border-red-200 hover:bg-red-50 dark:hover:bg-red-950/50 pressable"
                                aria-label={`Delete ${acc.name}`}
                                title="Delete unused account"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Add New Account Form */}
        <section className="card-surface p-5">
          <h2 className="font-heading text-base font-bold text-[#0F172A] dark:text-[#E2E8F0]">
            Add Account
          </h2>
          <form onSubmit={handleAdd} className="mt-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label
                  htmlFor="acc-name"
                  className="block text-xs font-semibold text-[#64748B] dark:text-slate-400 mb-1"
                >
                  Account Name
                </label>
                <input
                  id="acc-name"
                  type="text"
                  placeholder="e.g. HDFC Bank, Paytm UPI"
                  value={newName}
                  onChange={(e) => {
                    setNewName(e.target.value);
                    setFormError('');
                  }}
                  className="w-full min-h-[44px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3.5 py-2 text-sm text-[#0F172A] dark:text-[#E2E8F0] focus:border-[#0284C7] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="acc-type"
                  className="block text-xs font-semibold text-[#64748B] dark:text-slate-400 mb-1"
                >
                  Account Type
                </label>
                <select
                  id="acc-type"
                  value={newType}
                  onChange={(e) => setNewType(e.target.value as AccountType)}
                  className="w-full min-h-[44px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm text-[#0F172A] dark:text-[#E2E8F0] focus:border-[#0284C7] focus:outline-none"
                >
                  {ACCOUNT_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="acc-owner"
                  className="block text-xs font-semibold text-[#64748B] dark:text-slate-400 mb-1"
                >
                  Owner
                </label>
                <select
                  id="acc-owner"
                  value={newOwner}
                  onChange={(e) => setNewOwner(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm text-[#0F172A] dark:text-[#E2E8F0] focus:border-[#0284C7] focus:outline-none"
                >
                  <option value="Family">Family</option>
                  {data.members.map((m) => (
                    <option key={m.id} value={m.name}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="acc-open"
                  className="block text-xs font-semibold text-[#64748B] dark:text-slate-400 mb-1"
                >
                  Opening Balance (₹)
                </label>
                <input
                  id="acc-open"
                  type="number"
                  step="0.01"
                  value={newOpening}
                  onChange={(e) => setNewOpening(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3.5 py-2 text-sm font-mono tabular-nums text-[#0F172A] dark:text-[#E2E8F0] focus:border-[#0284C7] focus:outline-none"
                />
              </div>
            </div>

            {formError && (
              <p className="text-xs font-semibold text-[#DC2626] dark:text-red-400">{formError}</p>
            )}

            <button
              type="submit"
              className="min-h-[44px] px-6 rounded-full bg-gradient-to-r from-[#0284C7] to-[#0EA5E9] text-white text-sm font-semibold shadow-sm hover:brightness-105 pressable inline-flex items-center gap-1.5"
            >
              <Plus className="h-4 w-4" />
              Add Account
            </button>
          </form>
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete account "${deleteTarget?.name || ''}"?`}
        description="This account has no linked entries and will be removed permanently."
        confirmLabel="Delete account"
        onConfirm={() => {
          if (deleteTarget) {
            const res = deleteAccount(deleteTarget.id);
            showToast(
              res.ok ? 'Account deleted' : res.error || 'Could not delete',
              res.ok ? 'neutral' : 'danger'
            );
          }
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

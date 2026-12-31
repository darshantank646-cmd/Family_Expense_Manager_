import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeft,
  ArrowRightLeft,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronRight,
  Trash2,
  X,
} from 'lucide-react';
import { Entry, EntryType } from '../types';
import {
  computeSetAsideAmount,
  isDuplicateCandidate,
  parseSetAsidePercent,
  validateEntry,
} from '../calc/calc';
import { formatDateDMY, formatINR, getTodayISO } from '../calc/format';
import { resolveAccountIcon, resolveCategoryIcon } from '../data/icons';
import { useAppStore } from '../store/AppStore';
import { CategoryPickerModal } from './CategoryPickerModal';
import { ConfirmDialog } from './ConfirmDialog';
import { InfoTooltip } from './InfoTooltip';
import { ItemIcon } from './ItemIcon';
import { MemberAvatar } from './MemberAvatar';
import { OptionPickerModal, PickerOption } from './OptionPickerModal';

interface FormState {
  id?: string;
  date: string;
  type: EntryType;
  category: string;
  subCategory: string;
  amountStr: string;
  paidOrEarnedBy: string;
  spentFor: string;
  account: string;
  toAccount: string;
  description: string;
  notes: string;
  setAsideMode: 'none' | 'preset' | 'custom';
  setAsidePreset: string;
  setAsideCustom: string;
}

const TYPE_HEADER_STYLES: Record<
  EntryType,
  { gradient: string; subtitle: string; saveBtn: string }
> = {
  Income: {
    gradient: 'from-[#15803D] via-[#16A34A] to-[#059669]',
    subtitle: 'Money in · adds to your balance',
    saveBtn: 'bg-gradient-to-r from-[#15803D] to-[#16A34A]',
  },
  Expense: {
    gradient: 'from-[#B91C1C] via-[#DC2626] to-[#E11D48]',
    subtitle: 'Money out · counts toward spending',
    saveBtn: 'bg-gradient-to-r from-[#B91C1C] to-[#DC2626]',
  },
  Transfer: {
    gradient: 'from-[#0C4A6E] via-[#0284C7] to-[#0284C7]',
    subtitle: 'Move money between accounts',
    saveBtn: 'bg-gradient-to-r from-[#0284C7] to-[#0EA5E9]',
  },
};

export function AddEntrySheet() {
  const {
    data,
    isEntrySheetOpen,
    editingEntry,
    entrySheetInitialDate,
    closeEntrySheet,
    saveEntry,
    deleteEntry,
    showToast,
  } = useAppStore();

  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [savedTick, setSavedTick] = useState(false);
  const [categoryPickerOpen, setCategoryPickerOpen] = useState(false);
  const [activeOptionPicker, setActiveOptionPicker] = useState<
    null | 'account' | 'toAccount' | 'paidBy' | 'spentFor'
  >(null);

  const activeMembers = useMemo(
    () => data.members.filter((m) => m.status === 'Active'),
    [data.members]
  );
  const activeAccounts = useMemo(
    () => data.accounts.filter((a) => a.status === 'Active'),
    [data.accounts]
  );

  const buildInitialForm = (
    edit: Entry | null,
    prefillDate: string | null,
    keepDate?: string,
    keepType?: EntryType
  ): FormState => {
    if (edit) {
      const matchedPreset = data.settings.shareOptions.find(
        (opt) => opt.label.toLowerCase() === (edit.setAside || '').trim().toLowerCase()
      );
      let setAsideMode: FormState['setAsideMode'] = 'none';
      if (edit.type === 'Income' && edit.setAside?.trim()) {
        setAsideMode = matchedPreset ? 'preset' : 'custom';
      }
      return {
        id: edit.id,
        date: edit.date,
        type: edit.type,
        category: edit.category,
        subCategory: edit.subCategory || '',
        amountStr: String(edit.amount),
        paidOrEarnedBy: edit.paidOrEarnedBy,
        spentFor: edit.spentFor || 'Whole Family',
        account: edit.account,
        toAccount: edit.toAccount || '',
        description: edit.description || '',
        notes: edit.notes || '',
        setAsideMode,
        setAsidePreset: matchedPreset ? matchedPreset.label : '',
        setAsideCustom: !matchedPreset && edit.setAside ? edit.setAside : '',
      };
    }

    const defaultMember = activeMembers[0]?.name || data.members[0]?.name || '';
    const defaultAccount = activeAccounts[0]?.name || data.accounts[0]?.name || '';
    return {
      date: keepDate || prefillDate || getTodayISO(),
      type: keepType || 'Expense',
      category: '',
      subCategory: '',
      amountStr: '',
      paidOrEarnedBy: defaultMember,
      spentFor: 'Whole Family',
      account: defaultAccount,
      toAccount: activeAccounts[1]?.name || '',
      description: '',
      notes: '',
      setAsideMode: 'none',
      setAsidePreset: '',
      setAsideCustom: '',
    };
  };

  const [form, setForm] = useState<FormState>(() =>
    buildInitialForm(editingEntry, entrySheetInitialDate)
  );

  useEffect(() => {
    if (isEntrySheetOpen) {
      setForm(buildInitialForm(editingEntry, entrySheetInitialDate));
      setConfirmDeleteOpen(false);
      setSavedTick(false);
      setCategoryPickerOpen(false);
      setActiveOptionPicker(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEntrySheetOpen, editingEntry, entrySheetInitialDate]);

  const setAsideValue = useMemo(() => {
    if (form.type !== 'Income') return '';
    if (form.setAsideMode === 'preset') return form.setAsidePreset;
    if (form.setAsideMode === 'custom') return form.setAsideCustom.trim();
    return '';
  }, [form.type, form.setAsideMode, form.setAsidePreset, form.setAsideCustom]);

  const amountNum = useMemo(() => {
    const cleaned = form.amountStr.replace(/,/g, '').trim();
    if (!cleaned) return 0;
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : NaN;
  }, [form.amountStr]);

  const candidateEntry = useMemo(
    () => ({
      id: form.id || '',
      date: form.date,
      type: form.type,
      category: form.type === 'Transfer' ? 'Transfer' : form.category,
      description: form.description.trim(),
      amount: amountNum,
      paidOrEarnedBy: form.paidOrEarnedBy,
      spentFor: form.type === 'Expense' ? form.spentFor : '',
      account: form.account,
      toAccount: form.type === 'Transfer' ? form.toAccount : '',
      notes: form.notes.trim(),
      setAside: setAsideValue,
    }),
    [form, amountNum, setAsideValue]
  );

  const validationResult = useMemo(
    () =>
      validateEntry(candidateEntry, {
        accounts: data.accounts,
        categories: data.categories,
        members: data.members,
        settings: data.settings,
      }),
    [candidateEntry, data.accounts, data.categories, data.members, data.settings]
  );

  const isReady = validationResult === 'OK';

  const liveSetAsideAmount = useMemo(
    () => computeSetAsideAmount(candidateEntry, data.settings),
    [candidateEntry, data.settings]
  );

  const liveSetAsidePercent = useMemo(
    () => parseSetAsidePercent(setAsideValue, data.settings.shareOptions),
    [setAsideValue, data.settings.shareOptions]
  );

  const duplicateWarning = useMemo(
    () => isReady && isDuplicateCandidate(candidateEntry, data.entries),
    [isReady, candidateEntry, data.entries]
  );

  const categoryOptions = useMemo(() => {
    if (form.type === 'Transfer') return [];
    return data.categories.filter(
      (c) => c.type === form.type && (c.status === 'Active' || c.name === form.category)
    );
  }, [data.categories, form.type, form.category]);

  const accountOptions = useMemo(
    () =>
      data.accounts.filter(
        (a) => a.status === 'Active' || a.name === form.account || a.name === form.toAccount
      ),
    [data.accounts, form.account, form.toAccount]
  );

  const memberOptions = useMemo(
    () =>
      data.members.filter(
        (m) => m.status === 'Active' || m.name === form.paidOrEarnedBy || m.name === form.spentFor
      ),
    [data.members, form.paidOrEarnedBy, form.spentFor]
  );

  const selectedCategoryIcon = useMemo(() => {
    if (form.type === 'Transfer' || !form.category) return null;
    return resolveCategoryIcon(form.category, data.categories, form.type);
  }, [form.type, form.category, data.categories]);

  const selectedAccountObj = useMemo(
    () => accountOptions.find((a) => a.name === form.account),
    [accountOptions, form.account]
  );

  const selectedToAccountObj = useMemo(
    () => accountOptions.find((a) => a.name === form.toAccount),
    [accountOptions, form.toAccount]
  );

  const selectedPaidByObj = useMemo(
    () => memberOptions.find((m) => m.name === form.paidOrEarnedBy),
    [memberOptions, form.paidOrEarnedBy]
  );

  const selectedSpentForObj = useMemo(
    () => memberOptions.find((m) => m.name === form.spentFor),
    [memberOptions, form.spentFor]
  );

  const accountPickerOptions: PickerOption[] = useMemo(
    () =>
      accountOptions.map((a) => ({
        value: a.name,
        label: a.name,
        subtitle: `${a.type}${a.owner ? ` · ${a.owner}` : ''}`,
        icon: resolveAccountIcon(a.type),
        iconTone: a.status === 'Inactive' ? 'neutral' : a.type === 'Fund' ? 'cyan' : 'blue',
        badge: a.status === 'Inactive' ? 'Inactive' : undefined,
      })),
    [accountOptions]
  );

  const memberPickerOptions: PickerOption[] = useMemo(
    () =>
      memberOptions.map((m) => ({
        value: m.name,
        label: m.name,
        subtitle: m.relation || 'Family member',
        avatarName: m.name,
        badge: m.status === 'Inactive' ? 'Inactive' : undefined,
      })),
    [memberOptions]
  );

  const spentForPickerOptions: PickerOption[] = useMemo(
    () => [
      {
        value: 'Whole Family',
        label: 'Whole Family',
        subtitle: 'Shared home expense',
        avatarName: 'Whole Family',
      },
      ...memberOptions.map((m) => ({
        value: m.name,
        label: m.name,
        subtitle: m.relation || 'Personal expense',
        avatarName: m.name,
        badge: m.status === 'Inactive' ? 'Inactive' : undefined,
      })),
    ],
    [memberOptions]
  );

  if (!isEntrySheetOpen) return null;

  const headerStyle = TYPE_HEADER_STYLES[form.type];

  const handleTypeChange = (nextType: EntryType) => {
    setForm((prev) => ({
      ...prev,
      type: nextType,
      category: nextType === 'Transfer' ? 'Transfer' : '',
      subCategory: '',
      spentFor: nextType === 'Expense' ? prev.spentFor || 'Whole Family' : '',
      toAccount:
        nextType === 'Transfer'
          ? prev.toAccount && prev.toAccount !== prev.account
            ? prev.toAccount
            : accountOptions.find((a) => a.name !== prev.account)?.name || ''
          : '',
      setAsideMode: nextType === 'Income' ? prev.setAsideMode : 'none',
      setAsidePreset: nextType === 'Income' ? prev.setAsidePreset : '',
      setAsideCustom: nextType === 'Income' ? prev.setAsideCustom : '',
    }));
  };

  const handleSave = (addAnother: boolean) => {
    if (!isReady) return;
    saveEntry({
      id: form.id,
      date: form.date,
      type: form.type,
      category: form.type === 'Transfer' ? 'Transfer' : form.category,
      subCategory: form.type === 'Transfer' ? '' : form.subCategory.trim() || undefined,
      description: form.description.trim(),
      amount: amountNum,
      paidOrEarnedBy: form.paidOrEarnedBy,
      spentFor: form.type === 'Expense' ? form.spentFor : form.type === 'Income' ? 'Whole Family' : '',
      account: form.account,
      toAccount: form.type === 'Transfer' ? form.toAccount : '',
      notes: form.notes.trim(),
      setAside: setAsideValue,
    });

    if (addAnother) {
      showToast('Saved ✓ Ready for next entry', 'success');
      setForm(buildInitialForm(null, form.date, form.date, form.type));
    } else {
      setSavedTick(true);
      showToast(form.id ? 'Updated ✓' : 'Saved ✓', 'success');
      window.setTimeout(() => {
        setSavedTick(false);
        closeEntrySheet();
      }, 260);
    }
  };

  const handleConfirmDelete = () => {
    if (form.id) {
      deleteEntry(form.id);
    }
    setConfirmDeleteOpen(false);
    closeEntrySheet();
  };

  const fieldCls =
    'w-full min-h-[44px] rounded-xl border border-[#DBEAFE]/90 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3.5 py-2 text-sm text-[#0F172A] dark:text-[#E2E8F0] focus:border-[#0284C7] focus:outline-none transition-colors';

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-[#FCFDFF] overflow-hidden animate-page-enter"
      role="dialog"
      aria-modal="true"
      aria-labelledby="entry-sheet-title"
    >
      {/* Full-Width Live-Changing Signature Header */}
      <header
        className={`relative overflow-hidden bg-gradient-to-br ${headerStyle.gradient} text-white pt-safe shrink-0 transition-all duration-200`}
      >
        <div className="relative z-10 max-w-3xl mx-auto px-4 sm:px-6 pt-4 pb-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={closeEntrySheet}
                className="min-h-[44px] min-w-[44px] -ml-1.5 flex items-center justify-center rounded-full bg-white/15 hover:bg-white/25 text-white pressable shrink-0"
                aria-label="Back"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <h2
                  id="entry-sheet-title"
                  className="font-heading text-xl sm:text-2xl font-bold leading-tight text-white truncate"
                >
                  {form.id ? `Edit Entry ${form.id}` : 'Add Entry'}
                </h2>
                <p className="text-xs sm:text-sm text-white/85 mt-0.5 tabular-nums truncate">
                  {headerStyle.subtitle} · {form.date ? formatDateDMY(form.date) : 'Pick date'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={closeEntrySheet}
              className="min-h-[40px] px-3.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-semibold pressable inline-flex items-center gap-1.5 shrink-0"
              aria-label="Close entry form"
            >
              <X className="h-4 w-4" />
              <span className="hidden sm:inline">Close</span>
            </button>
          </div>

          {/* Live Amount Preview in Header */}
          <div className="mt-4 flex items-baseline justify-between gap-2">
            <span className="text-xs sm:text-sm font-medium text-white/85">
              {form.type === 'Income'
                ? 'Adding to account'
                : form.type === 'Expense'
                ? 'Spending from account'
                : 'Moving between accounts'}
            </span>
            <span className="text-2xl sm:text-3xl font-bold tabular-nums text-white">
              {form.type === 'Income' ? '+' : form.type === 'Expense' ? '−' : ''}
              {formatINR(Number.isFinite(amountNum) && amountNum > 0 ? amountNum : 0)}
            </span>
          </div>
        </div>
      </header>

      {/* Full-Screen Scrollable Form Body */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-5 space-y-4">
          {/* Segmented Type Selector */}
          <div className="card-surface p-3.5">
            <span className="block text-xs font-semibold text-[#64748B] dark:text-slate-400 mb-2">
              What kind of entry is this?
            </span>
            <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#F0F9FF] dark:bg-[#0B1220] rounded-xl">
              {(['Income', 'Expense', 'Transfer'] as EntryType[]).map((t) => {
                const active = form.type === t;
                const activeClass =
                  t === 'Income'
                    ? 'bg-[#16A34A] text-white shadow-sm'
                    : t === 'Expense'
                    ? 'bg-[#DC2626] text-white shadow-sm'
                    : 'bg-[#0284C7] text-white shadow-sm';
                const Icon =
                  t === 'Income'
                    ? ArrowDownLeft
                    : t === 'Expense'
                    ? ArrowUpRight
                    : ArrowRightLeft;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => handleTypeChange(t)}
                    className={`min-h-[44px] rounded-lg text-sm font-semibold inline-flex items-center justify-center gap-1.5 pressable whitespace-nowrap ${
                      active
                        ? activeClass
                        : 'text-[#64748B] dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{t}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Core Details Card */}
          <div className="card-surface p-4 space-y-4">
            {/* Date & Amount */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label
                  htmlFor="entry-date"
                  className="block text-sm font-semibold text-[#0F172A] dark:text-[#E2E8F0] mb-1"
                >
                  Date
                </label>
                <input
                  id="entry-date"
                  type="date"
                  value={form.date}
                  onChange={(e) => setForm((p) => ({ ...p, date: e.target.value }))}
                  className={fieldCls}
                />
                <p className="mt-1 text-xs text-[#64748B] dark:text-slate-400 tabular-nums">
                  Shown as {formatDateDMY(form.date)}
                </p>
              </div>

              <div>
                <label
                  htmlFor="entry-amount"
                  className="block text-sm font-semibold text-[#0F172A] dark:text-[#E2E8F0] mb-1"
                >
                  Amount (₹)
                </label>
                <input
                  id="entry-amount"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  placeholder="0.00"
                  value={form.amountStr}
                  onChange={(e) => setForm((p) => ({ ...p, amountStr: e.target.value }))}
                  className={`${fieldCls} text-lg font-bold tabular-nums`}
                />
              </div>
            </div>

            {/* Category & Sub-category Picker (Income & Expense) */}
            {form.type !== 'Transfer' && (
              <div>
                <span className="block text-sm font-semibold text-[#0F172A] mb-1">
                  Category
                </span>
                <button
                  type="button"
                  onClick={() => setCategoryPickerOpen(true)}
                  className="w-full min-h-[52px] rounded-xl border border-[#DBEAFE] bg-white hover:bg-[#F0F9FF]/60 px-3 py-2 flex items-center justify-between gap-2.5 text-left transition-colors pressable"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {selectedCategoryIcon ? (
                      <ItemIcon
                        icon={selectedCategoryIcon}
                        tone={form.type === 'Income' ? 'income' : 'expense'}
                        size="sm"
                      />
                    ) : (
                      <span className="h-8 w-8 rounded-full bg-[#F0F9FF] text-[#0284C7] flex items-center justify-center shrink-0 text-xs font-bold">
                        +
                      </span>
                    )}
                    <div className="min-w-0">
                      {form.category ? (
                        <>
                          <div className="text-sm font-semibold text-[#0F172A] truncate">
                            {form.category}
                          </div>
                          {form.subCategory ? (
                            <div className="text-xs font-medium text-[#0284C7] truncate">
                              {form.subCategory}
                            </div>
                          ) : (
                            <div className="text-xs text-[#64748B]">
                              Tap to change or pick sub-category
                            </div>
                          )}
                        </>
                      ) : (
                        <span className="text-sm text-[#64748B]">
                          Tap to choose {form.type.toLowerCase()} category...
                        </span>
                      )}
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 text-[#64748B] shrink-0" />
                </button>
              </div>
            )}

            {/* Account & To Account */}
            <div className={`grid grid-cols-1 ${form.type === 'Transfer' ? 'sm:grid-cols-2' : ''} gap-3.5`}>
              <div>
                <span className="block text-sm font-semibold text-[#0F172A] mb-1">
                  {form.type === 'Transfer' ? 'From Account' : 'Account'}
                </span>
                <button
                  type="button"
                  onClick={() => setActiveOptionPicker('account')}
                  className="w-full min-h-[52px] rounded-xl border border-[#DBEAFE] bg-white hover:bg-[#F0F9FF]/60 px-3 py-2 flex items-center justify-between gap-2.5 text-left transition-colors pressable"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {selectedAccountObj ? (
                      <ItemIcon
                        icon={resolveAccountIcon(selectedAccountObj.type)}
                        tone={selectedAccountObj.type === 'Fund' ? 'cyan' : 'blue'}
                        size="sm"
                      />
                    ) : (
                      <span className="h-8 w-8 rounded-full bg-[#F0F9FF] text-[#0284C7] flex items-center justify-center shrink-0 text-xs font-bold">
                        +
                      </span>
                    )}
                    <div className="min-w-0">
                      {selectedAccountObj ? (
                        <>
                          <div className="text-sm font-semibold text-[#0F172A] truncate">
                            {selectedAccountObj.name}
                          </div>
                          <div className="text-xs text-[#64748B] truncate">
                            {selectedAccountObj.type}
                            {selectedAccountObj.status === 'Inactive' ? ' · Inactive' : ''}
                          </div>
                        </>
                      ) : (
                        <span className="text-sm text-[#64748B]">Tap to choose account...</span>
                      )}
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 text-[#64748B] shrink-0" />
                </button>
              </div>

              {form.type === 'Transfer' && (
                <div>
                  <span className="block text-sm font-semibold text-[#0F172A] mb-1">
                    To Account
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveOptionPicker('toAccount')}
                    className="w-full min-h-[52px] rounded-xl border border-[#DBEAFE] bg-white hover:bg-[#F0F9FF]/60 px-3 py-2 flex items-center justify-between gap-2.5 text-left transition-colors pressable"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {selectedToAccountObj ? (
                        <ItemIcon
                          icon={resolveAccountIcon(selectedToAccountObj.type)}
                          tone={selectedToAccountObj.type === 'Fund' ? 'cyan' : 'blue'}
                          size="sm"
                        />
                      ) : (
                        <span className="h-8 w-8 rounded-full bg-[#F0F9FF] text-[#0284C7] flex items-center justify-center shrink-0 text-xs font-bold">
                          +
                        </span>
                      )}
                      <div className="min-w-0">
                        {selectedToAccountObj ? (
                          <>
                            <div className="text-sm font-semibold text-[#0F172A] truncate">
                              {selectedToAccountObj.name}
                            </div>
                            <div className="text-xs text-[#64748B] truncate">
                              {selectedToAccountObj.type}
                              {selectedToAccountObj.status === 'Inactive' ? ' · Inactive' : ''}
                            </div>
                          </>
                        ) : (
                          <span className="text-sm text-[#64748B]">
                            Tap to choose destination...
                          </span>
                        )}
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-[#64748B] shrink-0" />
                  </button>
                </div>
              )}
            </div>

            {/* Paid / Earned By & Spent For */}
            <div className={`grid grid-cols-1 ${form.type === 'Expense' ? 'sm:grid-cols-2' : ''} gap-3.5`}>
              <div>
                <div className="flex items-center gap-1 text-sm font-semibold text-[#0F172A] mb-1">
                  <span>
                    {form.type === 'Income'
                      ? 'Earned By'
                      : form.type === 'Expense'
                      ? 'Paid By'
                      : 'Moved By (optional)'}
                  </span>
                  <InfoTooltip
                    text={
                      form.type === 'Income'
                        ? 'Which family member earned or received this money.'
                        : 'Which family member actually made the payment.'
                    }
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setActiveOptionPicker('paidBy')}
                  className="w-full min-h-[52px] rounded-xl border border-[#DBEAFE] bg-white hover:bg-[#F0F9FF]/60 px-3 py-2 flex items-center justify-between gap-2.5 text-left transition-colors pressable"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {form.paidOrEarnedBy ? (
                      <MemberAvatar name={form.paidOrEarnedBy} size="sm" />
                    ) : (
                      <span className="h-8 w-8 rounded-full bg-[#F0F9FF] text-[#0284C7] flex items-center justify-center shrink-0 text-xs font-bold">
                        +
                      </span>
                    )}
                    <div className="min-w-0">
                      {form.paidOrEarnedBy ? (
                        <>
                          <div className="text-sm font-semibold text-[#0F172A] truncate">
                            {form.paidOrEarnedBy}
                          </div>
                          <div className="text-xs text-[#64748B] truncate">
                            {selectedPaidByObj?.relation || 'Family member'}
                          </div>
                        </>
                      ) : (
                        <span className="text-sm text-[#64748B]">Tap to choose member...</span>
                      )}
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 text-[#64748B] shrink-0" />
                </button>
              </div>

              {form.type === 'Expense' && (
                <div>
                  <div className="flex items-center gap-1 text-sm font-semibold text-[#0F172A] mb-1">
                    <span>Spent For</span>
                    <InfoTooltip text="Pick 'Whole Family' for shared home expenses, or pick one member for personal costs like school fees or medicines." />
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveOptionPicker('spentFor')}
                    className="w-full min-h-[52px] rounded-xl border border-[#DBEAFE] bg-white hover:bg-[#F0F9FF]/60 px-3 py-2 flex items-center justify-between gap-2.5 text-left transition-colors pressable"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <MemberAvatar name={form.spentFor || 'Whole Family'} size="sm" />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#0F172A] truncate">
                          {form.spentFor || 'Whole Family'}
                        </div>
                        <div className="text-xs text-[#64748B] truncate">
                          {form.spentFor === 'Whole Family'
                            ? 'Shared home expense'
                            : selectedSpentForObj?.relation || 'Personal expense'}
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-[#64748B] shrink-0" />
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Set-Aside Section (Income Only) */}
          {form.type === 'Income' && (
            <div className="rounded-2xl border border-[#DBEAFE] dark:border-sky-500/30 bg-white dark:bg-[#111C33] p-4 space-y-3 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 text-sm font-semibold text-[#0C4A6E] dark:text-[#38BDF8]">
                  <span>Set aside for {data.settings.setAsideFundAccount}</span>
                  <InfoTooltip text="Full income stays recorded as Money in. Only the chosen share moves automatically into your set-aside fund account." />
                </span>
                {liveSetAsideAmount > 0 && (
                  <span className="text-sm font-bold tabular-nums text-[#0284C7] dark:text-[#38BDF8]">
                    {formatINR(liveSetAsideAmount)}
                    {liveSetAsidePercent ? ` (${liveSetAsidePercent}%)` : ''}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <select
                  aria-label="Choose set-aside share option"
                  value={
                    form.setAsideMode === 'none'
                      ? '__none__'
                      : form.setAsideMode === 'custom'
                      ? '__custom__'
                      : form.setAsidePreset
                  }
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === '__none__') {
                      setForm((p) => ({ ...p, setAsideMode: 'none', setAsidePreset: '', setAsideCustom: '' }));
                    } else if (val === '__custom__') {
                      setForm((p) => ({ ...p, setAsideMode: 'custom', setAsidePreset: '' }));
                    } else {
                      setForm((p) => ({ ...p, setAsideMode: 'preset', setAsidePreset: val, setAsideCustom: '' }));
                    }
                  }}
                  className={fieldCls}
                >
                  <option value="__none__">No set-aside</option>
                  {data.settings.shareOptions.map((opt) => (
                    <option key={opt.label} value={opt.label}>
                      {opt.label} ({opt.percent}%)
                    </option>
                  ))}
                  <option value="__custom__">Custom percent (e.g. 7%)</option>
                </select>

                {form.setAsideMode === 'custom' && (
                  <input
                    type="text"
                    placeholder="e.g. 7% or 12.5"
                    value={form.setAsideCustom}
                    onChange={(e) => setForm((p) => ({ ...p, setAsideCustom: e.target.value }))}
                    className={`${fieldCls} tabular-nums`}
                  />
                )}
              </div>

              <p className="text-xs text-[#64748B] dark:text-slate-400 leading-relaxed">
                Moves automatically from{' '}
                <span className="font-semibold text-[#0F172A] dark:text-[#E2E8F0]">
                  {form.account || 'this account'}
                </span>{' '}
                into{' '}
                <span className="font-semibold text-[#0F172A] dark:text-[#E2E8F0]">
                  {data.settings.setAsideFundAccount}
                </span>
                .
              </p>
            </div>
          )}

          {/* Description & Notes */}
          <div className="card-surface p-4 space-y-3.5">
            <div>
              <label
                htmlFor="entry-desc"
                className="block text-sm font-semibold text-[#0F172A] dark:text-[#E2E8F0] mb-1"
              >
                Short Description
              </label>
              <input
                id="entry-desc"
                type="text"
                placeholder={
                  form.type === 'Transfer'
                    ? 'e.g. Bank to cash, Credit card bill'
                    : 'e.g. Monthly grocery, Electricity bill'
                }
                value={form.description}
                onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                className={fieldCls}
              />
            </div>

            <div>
              <label
                htmlFor="entry-notes"
                className="block text-sm font-semibold text-[#0F172A] dark:text-[#E2E8F0] mb-1"
              >
                Notes (optional)
              </label>
              <textarea
                id="entry-notes"
                rows={2}
                placeholder="Any extra reminder for your family..."
                value={form.notes}
                onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                className="w-full rounded-xl border border-[#DBEAFE]/90 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3.5 py-2 text-sm text-[#0F172A] dark:text-[#E2E8F0] focus:border-[#0284C7] focus:outline-none resize-none"
              />
            </div>
          </div>

          {/* Live Validation Status Banner */}
          <div
            role="status"
            aria-live="polite"
            className={`flex items-start gap-2.5 rounded-2xl px-4 py-3 text-sm font-medium border ${
              isReady
                ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-200'
                : 'bg-red-50 dark:bg-red-500/15 border-red-200 dark:border-red-500/30 text-red-800 dark:text-red-200'
            }`}
          >
            {isReady ? (
              <CheckCircle2 className="h-5 w-5 shrink-0 text-[#16A34A] dark:text-emerald-400 mt-0.5" />
            ) : (
              <AlertCircle className="h-5 w-5 shrink-0 text-[#DC2626] dark:text-red-400 mt-0.5" />
            )}
            <div className="min-w-0">
              <div className="font-semibold">
                {isReady ? 'READY TO SAVE' : validationResult}
              </div>
              {isReady && liveSetAsideAmount > 0 && (
                <div className="text-xs text-emerald-700 dark:text-emerald-300 mt-0.5 tabular-nums">
                  {formatINR(liveSetAsideAmount)} will be set aside into {data.settings.setAsideFundAccount}.
                </div>
              )}
            </div>
          </div>

          {/* Duplicate Warning Banner */}
          {duplicateWarning && (
            <div className="flex items-start gap-2.5 rounded-2xl px-4 py-3 text-sm bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 text-amber-900 dark:text-amber-200">
              <AlertTriangle className="h-5 w-5 shrink-0 text-[#F59E0B] mt-0.5" />
              <div>
                <div className="font-semibold">Possible duplicate entry</div>
                <div className="text-xs text-amber-800 dark:text-amber-300 mt-0.5">
                  Another entry already matches this date, amount, type, account, category, and recipient.
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Full-Width Sticky Bottom Action Bar */}
      <footer className="border-t border-[#DBEAFE] bg-white px-4 sm:px-6 py-3.5 pb-safe shrink-0">
        <div className="max-w-3xl mx-auto flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={closeEntrySheet}
              className="min-h-[44px] px-4 py-2 rounded-full border border-[#DBEAFE] bg-white text-sm font-semibold text-[#0F172A] hover:bg-[#F0F9FF] pressable whitespace-nowrap"
            >
              Cancel
            </button>
            {form.id && (
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(true)}
                className="min-h-[44px] px-3.5 py-2 rounded-full border border-red-200 bg-white text-sm font-semibold text-[#DC2626] hover:bg-red-50 pressable inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Trash2 className="h-4 w-4" />
                Delete
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 ml-auto">
            {!form.id && (
              <button
                type="button"
                disabled={!isReady}
                onClick={() => handleSave(true)}
                className="min-h-[44px] px-4 py-2 rounded-full border border-[#0284C7] bg-white text-sm font-semibold text-[#0284C7] hover:bg-[#F0F9FF] disabled:opacity-40 disabled:cursor-not-allowed pressable whitespace-nowrap"
              >
                Save & add another
              </button>
            )}
            <button
              type="button"
              disabled={!isReady}
              onClick={() => handleSave(false)}
              className={`min-h-[44px] px-6 py-2 rounded-full ${headerStyle.saveBtn} text-sm font-semibold text-white shadow-md hover:brightness-105 disabled:opacity-40 disabled:cursor-not-allowed pressable whitespace-nowrap`}
            >
              {form.id ? 'Save changes' : 'Save'}
            </button>
          </div>
        </div>
      </footer>

      {/* Animated Saved Tick Overlay */}
      {savedTick && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-white/80 backdrop-blur-xs">
          <div className="h-16 w-16 rounded-full bg-[#16A34A] text-white flex items-center justify-center shadow-xl animate-check-pop">
            <Check className="h-9 w-9" strokeWidth={3} />
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmDeleteOpen}
        title={`Delete entry ${form.id}?`}
        description="This entry will be removed from your local ledger and account balances will update immediately."
        confirmLabel="Delete entry"
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmDeleteOpen(false)}
      />

      {form.type !== 'Transfer' && (
        <CategoryPickerModal
          open={categoryPickerOpen}
          entryType={form.type}
          categories={categoryOptions}
          selectedCategory={form.category}
          selectedSubCategory={form.subCategory}
          onSelect={(categoryName, subCategoryName) => {
            setForm((p) => ({
              ...p,
              category: categoryName,
              subCategory: subCategoryName,
            }));
          }}
          onClose={() => setCategoryPickerOpen(false)}
        />
      )}

      <OptionPickerModal
        open={activeOptionPicker === 'account'}
        title={form.type === 'Transfer' ? 'Choose From Account' : 'Choose Account'}
        subtitle="Select the account used for this entry"
        searchPlaceholder="Search account..."
        options={accountPickerOptions}
        selectedValue={form.account}
        onSelect={(val) => setForm((p) => ({ ...p, account: val }))}
        onClose={() => setActiveOptionPicker(null)}
      />

      <OptionPickerModal
        open={activeOptionPicker === 'toAccount'}
        title="Choose To Account"
        subtitle="Select the destination account"
        searchPlaceholder="Search account..."
        options={accountPickerOptions}
        selectedValue={form.toAccount}
        onSelect={(val) => setForm((p) => ({ ...p, toAccount: val }))}
        onClose={() => setActiveOptionPicker(null)}
      />

      <OptionPickerModal
        open={activeOptionPicker === 'paidBy'}
        title={
          form.type === 'Income'
            ? 'Who Earned This?'
            : form.type === 'Expense'
            ? 'Who Paid?'
            : 'Who Moved This?'
        }
        subtitle="Pick a family member"
        searchPlaceholder="Search family member..."
        options={memberPickerOptions}
        selectedValue={form.paidOrEarnedBy}
        onSelect={(val) => setForm((p) => ({ ...p, paidOrEarnedBy: val }))}
        onClose={() => setActiveOptionPicker(null)}
      />

      <OptionPickerModal
        open={activeOptionPicker === 'spentFor'}
        title="Spent For Whom?"
        subtitle="Choose Whole Family or one member"
        searchPlaceholder="Search member..."
        options={spentForPickerOptions}
        selectedValue={form.spentFor}
        onSelect={(val) => setForm((p) => ({ ...p, spentFor: val }))}
        onClose={() => setActiveOptionPicker(null)}
      />
    </div>
  );
}

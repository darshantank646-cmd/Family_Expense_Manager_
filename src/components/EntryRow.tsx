import React from 'react';
import { ArrowDownLeft, ArrowRightLeft, ArrowUpRight, Trash2 } from 'lucide-react';
import { Category, Entry } from '../types';
import { formatDateDMY, formatINR } from '../calc/format';
import { resolveCategoryIcon } from '../data/icons';
import { ItemIcon } from './ItemIcon';

interface EntryRowProps {
  entry: Entry;
  fundAccountName: string;
  categories?: Category[];
  showDate?: boolean;
  onEdit?: (entry: Entry) => void;
  onRequestDelete?: (entry: Entry) => void;
}

export function EntryRow({
  entry,
  fundAccountName,
  categories,
  showDate = false,
  onEdit,
  onRequestDelete,
}: EntryRowProps) {
  const isIncome = entry.type === 'Income';
  const isExpense = entry.type === 'Expense';
  const isTransfer = entry.type === 'Transfer';

  const amountColor = isIncome
    ? 'text-[#16A34A] dark:text-emerald-400'
    : isExpense
    ? 'text-[#DC2626] dark:text-red-400'
    : 'text-[#0284C7] dark:text-[#38BDF8]';

  const prefix = isIncome ? '+' : isExpense ? '−' : '';
  const CategoryIcon = resolveCategoryIcon(entry.category, categories, entry.type);
  const iconTone = isIncome ? 'income' : isExpense ? 'expense' : 'blue';

  const rowBody = (
    <>
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <ItemIcon icon={CategoryIcon} tone={iconTone} />

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="text-sm sm:text-[15px] font-semibold text-[#0F172A] dark:text-[#E2E8F0] truncate">
                {entry.description || entry.category}
              </span>
              <span className="text-xs text-[#64748B] dark:text-slate-400 shrink-0 tabular-nums">
                {entry.id}
              </span>
            </div>

            <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs sm:text-[13px] text-[#64748B] dark:text-slate-400">
              {showDate && (
                <>
                  <span className="tabular-nums font-medium text-slate-700 dark:text-slate-300">
                    {formatDateDMY(entry.date)}
                  </span>
                  <span aria-hidden="true">·</span>
                </>
              )}
              <span className="font-medium text-slate-700 dark:text-slate-300">
                {entry.category}
                {entry.subCategory ? (
                  <span className="text-[#0284C7] font-medium"> › {entry.subCategory}</span>
                ) : null}
              </span>
              <span aria-hidden="true">·</span>
              {isTransfer ? (
                <span className="inline-flex items-center gap-1 text-[#0284C7] dark:text-[#38BDF8] font-medium">
                  {entry.account}
                  <ArrowRightLeft className="h-3 w-3 inline" />
                  {entry.toAccount}
                </span>
              ) : (
                <>
                  <span>{entry.account}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {isIncome
                      ? `Earned by ${entry.paidOrEarnedBy}`
                      : `Paid by ${entry.paidOrEarnedBy}`}
                  </span>
                  {isExpense && entry.spentFor && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>For {entry.spentFor}</span>
                    </>
                  )}
                </>
              )}
              {entry.setAsideAmount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#0284C7] dark:text-[#38BDF8] font-medium tabular-nums">
                    {formatINR(entry.setAsideAmount)} → {fundAccountName}
                  </span>
                </>
              )}
            </div>

            {entry.notes && (
              <p className="mt-0.5 text-xs text-slate-400 dark:text-slate-500 truncate">
                {entry.notes}
              </p>
            )}
          </div>
        </div>

        <div className="text-right shrink-0 pl-2">
          <div className={`text-sm sm:text-base font-bold tabular-nums ${amountColor}`}>
            {prefix}
            {formatINR(entry.amount)}
          </div>
          <div className="mt-0.5 inline-flex items-center justify-end gap-1 text-xs text-[#64748B] dark:text-slate-400 font-medium">
            {isIncome ? (
              <>
                <ArrowDownLeft className="h-3 w-3 text-[#16A34A] dark:text-emerald-400" />
                <span>Money in</span>
              </>
            ) : isExpense ? (
              <>
                <ArrowUpRight className="h-3 w-3 text-[#DC2626] dark:text-red-400" />
                <span>Money out</span>
              </>
            ) : (
              <>
                <ArrowRightLeft className="h-3 w-3 text-[#0284C7] dark:text-[#38BDF8]" />
                <span>Transfer</span>
              </>
            )}
          </div>
        </div>
    </>
  );

  return (
    <div className="group flex items-center justify-between gap-2.5 sm:gap-3 py-3 border-b border-[#DBEAFE]/80 dark:border-slate-800 last:border-b-0">
      {onEdit ? (
        <button
          type="button"
          onClick={() => onEdit(entry)}
          className="flex-1 min-w-0 text-left flex items-center justify-between gap-3 min-h-[48px] rounded-xl px-2 -mx-2 hover:bg-[#F0F9FF]/70 dark:hover:bg-sky-500/10 pressable"
        >
          {rowBody}
        </button>
      ) : (
        <div className="flex-1 min-w-0 text-left flex items-center justify-between gap-3 min-h-[48px] px-2 -mx-2">
          {rowBody}
        </div>
      )}

      {onRequestDelete && (
        <button
          type="button"
          onClick={() => onRequestDelete(entry)}
          className="min-h-[44px] min-w-[44px] shrink-0 flex items-center justify-center rounded-full text-[#64748B] dark:text-slate-400 hover:text-[#DC2626] dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/15 pressable"
          aria-label={`Delete entry ${entry.id}`}
          title="Delete entry"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

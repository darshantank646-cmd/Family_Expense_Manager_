import React, { useEffect, useMemo, useState } from 'react';
import { Check, LucideIcon, Search, X } from 'lucide-react';
import { ItemIcon } from './ItemIcon';
import { MemberAvatar } from './MemberAvatar';

export interface PickerOption {
  value: string;
  label: string;
  subtitle?: string;
  icon?: LucideIcon;
  iconTone?: 'blue' | 'cyan' | 'income' | 'expense' | 'amber' | 'neutral';
  avatarName?: string;
  badge?: string;
}

interface OptionPickerModalProps {
  open: boolean;
  title: string;
  subtitle?: string;
  searchPlaceholder?: string;
  options: PickerOption[];
  selectedValue: string;
  onSelect: (value: string) => void;
  onClose: () => void;
}

export function OptionPickerModal({
  open,
  title,
  subtitle,
  searchPlaceholder = 'Search...',
  options,
  selectedValue,
  onSelect,
  onClose,
}: OptionPickerModalProps) {
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (open) setSearch('');
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        (opt.subtitle && opt.subtitle.toLowerCase().includes(q))
    );
  }, [options, search]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-slate-950/55 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="w-full sm:max-w-md max-h-[82dvh] bg-white rounded-t-[24px] sm:rounded-[24px] border border-[#DBEAFE] shadow-2xl flex flex-col overflow-hidden animate-card-rise"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 sm:px-5 pt-3 sm:pt-4 pb-3 border-b border-[#DBEAFE] bg-[#F0F9FF]/60 shrink-0 space-y-3">
          <div className="sm:hidden w-11 h-1.5 rounded-full bg-[#DBEAFE] mx-auto" />
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="font-heading text-base sm:text-lg font-bold text-[#0F172A]">
                {title}
              </h3>
              {subtitle && <p className="text-xs text-[#64748B]">{subtitle}</p>}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full text-[#64748B] hover:bg-white pressable"
              aria-label="Close picker"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {options.length > 4 && (
            <div className="relative">
              <Search className="h-4 w-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={searchPlaceholder}
                className="w-full min-h-[42px] rounded-xl border border-[#DBEAFE] bg-white pl-10 pr-8 py-2 text-sm text-[#0F172A] focus:border-[#0284C7] focus:outline-none"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="h-7 w-7 flex items-center justify-center rounded-full text-[#64748B] hover:bg-[#F0F9FF] absolute right-2 top-1/2 -translate-y-1/2"
                  aria-label="Clear search"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}
        </div>

        {/* Options List */}
        <div className="flex-1 overflow-y-auto p-2.5 sm:p-3 space-y-1 bg-white">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-sm text-[#64748B]">No matching options found.</div>
          ) : (
            filtered.map((opt) => {
              const isSelected = selectedValue === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    onSelect(opt.value);
                    onClose();
                  }}
                  className={`w-full min-h-[52px] px-3 py-2 rounded-xl flex items-center justify-between gap-3 text-left transition-colors ${
                    isSelected
                      ? 'bg-[#F0F9FF] ring-1 ring-[#0284C7] text-[#0C4A6E]'
                      : 'hover:bg-[#FCFDFF] text-[#0F172A]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {opt.avatarName ? (
                      <MemberAvatar name={opt.avatarName} size="sm" />
                    ) : opt.icon ? (
                      <ItemIcon icon={opt.icon} tone={opt.iconTone || 'blue'} size="sm" />
                    ) : null}
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold truncate">{opt.label}</span>
                        {opt.badge && (
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-slate-100 text-[#64748B] shrink-0">
                            {opt.badge}
                          </span>
                        )}
                      </div>
                      {opt.subtitle && (
                        <div className="text-xs text-[#64748B] truncate">{opt.subtitle}</div>
                      )}
                    </div>
                  </div>
                  {isSelected && <Check className="h-4 w-4 shrink-0 text-[#0284C7]" />}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

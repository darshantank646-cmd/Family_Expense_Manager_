import React from 'react';
import { LucideIcon } from 'lucide-react';

export type ItemIconTone = 'expense' | 'income' | 'blue' | 'cyan' | 'amber' | 'neutral';

interface ItemIconProps {
  icon: LucideIcon;
  tone: ItemIconTone;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const TONE_CLASSES: Record<ItemIconTone, string> = {
  expense:
    'bg-red-50 text-[#DC2626] border border-red-100 dark:bg-red-500/15 dark:text-red-400 dark:border-red-500/25',
  income:
    'bg-emerald-50 text-[#16A34A] border border-emerald-100 dark:bg-emerald-500/15 dark:text-emerald-400 dark:border-emerald-500/25',
  blue:
    'bg-[#F0F9FF] text-[#0284C7] border border-[#DBEAFE]/80 dark:bg-sky-500/15 dark:text-[#38BDF8] dark:border-blue-400/25',
  cyan:
    'bg-cyan-50 text-[#0891B2] border border-cyan-200/80 dark:bg-cyan-500/15 dark:text-cyan-300 dark:border-cyan-400/25',
  amber:
    'bg-amber-50 text-[#D97706] border border-amber-200/80 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-400/25',
  neutral:
    'bg-slate-100 text-slate-600 border border-slate-200/80 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
};

export function ItemIcon({ icon: Icon, tone, size = 'md', className = '' }: ItemIconProps) {
  const boxSize =
    size === 'sm'
      ? 'h-8 w-8'
      : size === 'lg'
      ? 'h-12 w-12'
      : 'h-10 w-10';
  const iconSize =
    size === 'sm' ? 'h-4 w-4' : size === 'lg' ? 'h-6 w-6' : 'h-[18px] w-[18px]';

  return (
    <div
      className={`shrink-0 rounded-full flex items-center justify-center ${boxSize} ${TONE_CLASSES[tone]} ${className}`}
      aria-hidden="true"
    >
      <Icon className={iconSize} />
    </div>
  );
}

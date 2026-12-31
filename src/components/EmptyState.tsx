import React from 'react';
import { LucideIcon } from 'lucide-react';

export type EmptyIllustrationVariant =
  | 'entries'
  | 'calendar'
  | 'budget'
  | 'members'
  | 'accounts'
  | 'categories'
  | 'generic';

interface EmptyStateProps {
  icon?: LucideIcon;
  illustration?: EmptyIllustrationVariant;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  onSecondaryAction?: () => void;
}

function FriendlyBlueIllustration({ variant }: { variant: EmptyIllustrationVariant }) {
  return (
    <svg
      viewBox="0 0 160 120"
      fill="none"
      className="h-28 w-36 select-none"
      aria-hidden="true"
    >
      {/* Soft sky halo */}
      <circle cx="80" cy="62" r="46" className="fill-[#DBEAFE] dark:fill-[#0C4A6E]/40" />
      <circle cx="122" cy="28" r="10" className="fill-[#38BDF8]/35 dark:fill-[#38BDF8]/25" />
      <circle cx="34" cy="86" r="7" className="fill-[#0EA5E9]/35 dark:fill-[#0EA5E9]/25" />

      {variant === 'calendar' ? (
        <>
          <rect
            x="44"
            y="32"
            width="72"
            height="60"
            rx="12"
            className="fill-white dark:fill-[#111C33] stroke-[#0284C7] dark:stroke-[#38BDF8]"
            strokeWidth="2.5"
          />
          <path d="M44 48H116" className="stroke-[#0284C7] dark:stroke-[#38BDF8]" strokeWidth="2.5" />
          <path d="M62 25V37M98 25V37" className="stroke-[#0C4A6E] dark:stroke-[#38BDF8]" strokeWidth="3" strokeLinecap="round" />
          <circle cx="64" cy="63" r="4" className="fill-[#38BDF8]" />
          <circle cx="80" cy="63" r="4" className="fill-[#0284C7]" />
          <circle cx="96" cy="63" r="4" className="fill-[#BFDBFE] dark:fill-[#0C4A6E]" />
          <circle cx="64" cy="78" r="4" className="fill-[#BFDBFE] dark:fill-[#0C4A6E]" />
          <circle cx="80" cy="78" r="4" className="fill-[#0EA5E9]" />
        </>
      ) : variant === 'budget' ? (
        <>
          <circle
            cx="80"
            cy="62"
            r="28"
            className="fill-white dark:fill-[#111C33] stroke-[#BFDBFE] dark:stroke-[#0C4A6E]"
            strokeWidth="7"
          />
          <path
            d="M80 34A28 28 0 0 1 108 62"
            className="stroke-[#0284C7] dark:stroke-[#38BDF8]"
            strokeWidth="7"
            strokeLinecap="round"
          />
          <text
            x="80"
            y="68"
            textAnchor="middle"
            className="fill-[#0C4A6E] dark:fill-[#E2E8F0] font-bold text-[16px]"
          >
            ₹
          </text>
        </>
      ) : variant === 'members' ? (
        <>
          <circle cx="66" cy="52" r="14" className="fill-[#0284C7]" />
          <path d="M44 88C44 76 54 68 66 68C78 68 88 76 88 88" className="fill-[#38BDF8]/80" />
          <circle cx="98" cy="56" r="11" className="fill-[#0EA5E9]" />
          <path d="M84 88C84 78 90 72 99 72C108 72 114 78 114 88" className="fill-[#4F46E5]/70" />
        </>
      ) : (
        <>
          <rect
            x="44"
            y="28"
            width="72"
            height="68"
            rx="14"
            className="fill-white dark:fill-[#111C33] stroke-[#0284C7] dark:stroke-[#38BDF8]"
            strokeWidth="2.5"
          />
          <rect x="56" y="42" width="32" height="6" rx="3" className="fill-[#0284C7]" />
          <rect x="56" y="56" width="48" height="5" rx="2.5" className="fill-[#BFDBFE] dark:fill-[#0C4A6E]" />
          <rect x="56" y="68" width="38" height="5" rx="2.5" className="fill-[#BFDBFE] dark:fill-[#0C4A6E]" />
          <circle cx="104" cy="82" r="13" className="fill-[#16A34A]" />
          <path d="M104 76V88M98 82H110" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}

export function EmptyState({
  illustration = 'generic',
  title,
  description,
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondaryAction,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-10 px-6">
      <FriendlyBlueIllustration variant={illustration} />
      <h3 className="mt-3 font-heading text-lg font-bold text-[#0F172A] dark:text-[#E2E8F0]">
        {title}
      </h3>
      <p className="mt-1.5 max-w-sm text-sm text-[#64748B] dark:text-slate-400 leading-relaxed">
        {description}
      </p>
      {(actionLabel || secondaryLabel) && (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          {actionLabel && onAction && (
            <button
              type="button"
              onClick={onAction}
              className="min-h-[44px] px-6 py-2.5 rounded-full bg-gradient-to-r from-[#0284C7] to-[#0EA5E9] text-white text-sm font-semibold shadow-md shadow-blue-600/25 hover:brightness-105 pressable whitespace-nowrap"
            >
              {actionLabel}
            </button>
          )}
          {secondaryLabel && onSecondaryAction && (
            <button
              type="button"
              onClick={onSecondaryAction}
              className="min-h-[44px] px-5 py-2.5 rounded-full border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-[#111C33] text-[#0C4A6E] dark:text-[#E2E8F0] text-sm font-semibold hover:bg-[#F0F9FF] dark:hover:bg-slate-800 pressable whitespace-nowrap"
            >
              {secondaryLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

import React from 'react';
import { Users } from 'lucide-react';

interface MemberAvatarProps {
  name: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  onDarkHeader?: boolean;
  className?: string;
}

const AVATAR_PALETTES = [
  'bg-[#E0F2FE] text-[#0C4A6E] border-[#DBEAFE] dark:bg-sky-500/20 dark:text-sky-200 dark:border-sky-400/30',
  'bg-cyan-100 text-cyan-900 border-cyan-200 dark:bg-cyan-500/20 dark:text-cyan-200 dark:border-cyan-400/30',
  'bg-indigo-100 text-indigo-900 border-indigo-200 dark:bg-indigo-500/20 dark:text-indigo-200 dark:border-indigo-400/30',
  'bg-sky-100 text-sky-900 border-sky-200 dark:bg-sky-500/20 dark:text-sky-200 dark:border-sky-400/30',
  'bg-emerald-100 text-emerald-900 border-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-200 dark:border-emerald-400/30',
];

function hashName(name: string): number {
  let h = 0;
  for (let i = 0; i < name.length; i++) {
    h = (h * 31 + name.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function MemberAvatar({
  name,
  size = 'md',
  onDarkHeader = false,
  className = '',
}: MemberAvatarProps) {
  const isFamily =
    name.toLowerCase() === 'all' ||
    name.toLowerCase() === 'all family' ||
    name.toLowerCase() === 'whole family';

  const sizeClass =
    size === 'xs'
      ? 'h-6 w-6 text-[11px]'
      : size === 'sm'
      ? 'h-8 w-8 text-xs'
      : size === 'lg'
      ? 'h-12 w-12 text-base'
      : size === 'xl'
      ? 'h-14 w-14 text-lg'
      : 'h-10 w-10 text-sm';

  const iconClass =
    size === 'xs'
      ? 'h-3.5 w-3.5'
      : size === 'sm'
      ? 'h-4 w-4'
      : size === 'lg'
      ? 'h-6 w-6'
      : size === 'xl'
      ? 'h-7 w-7'
      : 'h-5 w-5';

  const palette = onDarkHeader
    ? 'bg-white/20 text-white border-white/35 backdrop-blur-xs'
    : AVATAR_PALETTES[hashName(name) % AVATAR_PALETTES.length];

  return (
    <div
      className={`shrink-0 rounded-full border font-heading font-bold flex items-center justify-center select-none ${sizeClass} ${palette} ${className}`}
      aria-hidden="true"
    >
      {isFamily ? <Users className={iconClass} /> : getInitials(name)}
    </div>
  );
}

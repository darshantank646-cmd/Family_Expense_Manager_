import React, { useEffect, useState } from 'react';

interface ProgressRingProps {
  percent: number;
  size?: number;
  strokeWidth?: number;
  color?: string;
  trackColor?: string;
  label?: string;
  sublabel?: string;
  textClassName?: string;
  sublabelClassName?: string;
}

export function ProgressRing({
  percent,
  size = 64,
  strokeWidth = 6,
  color = '#0284C7',
  trackColor = 'rgba(2, 132, 199, 0.14)',
  label,
  sublabel,
  textClassName = 'text-sm font-bold text-[#0F172A] dark:text-[#E2E8F0]',
  sublabelClassName = 'text-[10px] text-[#64748B] dark:text-slate-400',
}: ProgressRingProps) {
  const clamped = Math.max(0, Math.min(100, Number.isFinite(percent) ? percent : 0));
  const [animatedPct, setAnimatedPct] = useState(0);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setAnimatedPct(clamped);
      return;
    }

    const id = requestAnimationFrame(() => setAnimatedPct(clamped));
    return () => cancelAnimationFrame(id);
  }, [clamped]);

  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (animatedPct / 100) * circumference;

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={trackColor}
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 550ms cubic-bezier(0.16, 1, 0.3, 1)' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center leading-tight">
        <span className={`tabular-nums ${textClassName}`}>
          {label ?? `${Math.round(clamped)}%`}
        </span>
        {sublabel && <span className={sublabelClassName}>{sublabel}</span>}
      </div>
    </div>
  );
}

import React, { useEffect, useRef, useState } from 'react';
import { formatINR } from '../calc/format';

interface AnimatedNumberProps {
  value: number;
  prefix?: string;
  suffix?: string;
  format?: 'inr' | 'percent' | 'plain';
  durationMs?: number;
  className?: string;
}

export function AnimatedNumber({
  value,
  prefix = '',
  suffix = '',
  format = 'inr',
  durationMs = 450,
  className = '',
}: AnimatedNumberProps) {
  const [displayValue, setDisplayValue] = useState(value);
  const prevRef = useRef(value);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const from = prevRef.current;
    const to = value;
    prevRef.current = to;

    if (prefersReduced || from === to || durationMs <= 0) {
      setDisplayValue(to);
      return;
    }

    let rafId = 0;
    const start = performance.now();

    const step = (now: number) => {
      const elapsed = now - start;
      const t = Math.min(1, elapsed / durationMs);
      // Ease out cubic
      const eased = 1 - Math.pow(1 - t, 3);
      const current = from + (to - from) * eased;
      setDisplayValue(t >= 1 ? to : current);
      if (t < 1) {
        rafId = requestAnimationFrame(step);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [value, durationMs]);

  const formatted =
    format === 'inr'
      ? formatINR(Math.round(displayValue * 100) / 100)
      : format === 'percent'
      ? `${displayValue.toFixed(1)}%`
      : Math.round(displayValue).toLocaleString('en-IN');

  return (
    <span className={`tabular-nums ${className}`}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}

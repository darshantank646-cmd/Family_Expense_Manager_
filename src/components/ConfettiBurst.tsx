import React, { useEffect, useState } from 'react';

interface ConfettiBurstProps {
  triggerKey: string | null;
}

const PIECES = [
  { color: '#0284C7', dx: '-72px', dy: '78px', rot: '-210deg', delay: '0ms' },
  { color: '#38BDF8', dx: '-46px', dy: '95px', rot: '180deg', delay: '30ms' },
  { color: '#16A34A', dx: '-18px', dy: '88px', rot: '-150deg', delay: '15ms' },
  { color: '#0EA5E9', dx: '12px', dy: '98px', rot: '220deg', delay: '45ms' },
  { color: '#4F46E5', dx: '42px', dy: '86px', rot: '-190deg', delay: '20ms' },
  { color: '#F59E0B', dx: '70px', dy: '74px', rot: '250deg', delay: '35ms' },
  { color: '#38BDF8', dx: '-58px', dy: '62px', rot: '140deg', delay: '60ms' },
  { color: '#16A34A', dx: '56px', dy: '60px', rot: '-170deg', delay: '50ms' },
  { color: '#0284C7', dx: '-8px', dy: '72px', rot: '195deg', delay: '10ms' },
  { color: '#0EA5E9', dx: '26px', dy: '68px', rot: '-230deg', delay: '40ms' },
];

export function ConfettiBurst({ triggerKey }: ConfettiBurstProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!triggerKey) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const storageKey = `fem_confetti_seen_${triggerKey}`;
    try {
      if (localStorage.getItem(storageKey)) return;
      localStorage.setItem(storageKey, '1');
    } catch {
      // ignore storage errors
    }

    setVisible(true);
    const timer = window.setTimeout(() => setVisible(false), 1300);
    return () => window.clearTimeout(timer);
  }, [triggerKey]);

  if (!visible) return null;

  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-24 z-50 flex justify-center overflow-visible"
      aria-hidden="true"
    >
      <div className="relative h-2 w-2">
        {PIECES.map((p, i) => (
          <span
            key={i}
            className="confetti-piece absolute left-0 top-0 h-2.5 w-2 rounded-xs"
            style={
              {
                backgroundColor: p.color,
                animationDelay: p.delay,
                '--dx': p.dx,
                '--dy': p.dy,
                '--rot': p.rot,
              } as React.CSSProperties
            }
          />
        ))}
      </div>
    </div>
  );
}

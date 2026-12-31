import React, { useState } from 'react';
import { CheckCircle2, Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'sidebar' | 'compact' | 'card' | 'menu';
}

export function PWAInstallButton({ variant = 'sidebar' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // In Settings card, show an "Installed" status confirmation if already standalone
  if (isInstalled) {
    if (variant !== 'card') return null;
    return (
      <div className="card-surface p-4 flex items-center gap-3 bg-[#F0F9FF]/70 border-[#DBEAFE]">
        <span className="h-10 w-10 rounded-xl bg-emerald-50 text-[#16A34A] flex items-center justify-center shrink-0">
          <CheckCircle2 className="h-5 w-5" />
        </span>
        <div>
          <div className="text-sm font-bold text-[#0F172A]">Installed as Web App</div>
          <p className="text-xs text-[#64748B]">
            Running in standalone mode with offline support enabled.
          </p>
        </div>
      </div>
    );
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  // For compact/sidebar/menu slots, only show when Chromium install prompt is available or on iOS
  const showAmbient = variant === 'card' || isInstallable || isIOS;
  if (!showAmbient) return null;

  const guideModal = showGuide && (
    <div
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-slate-950/55 backdrop-blur-xs p-0 sm:p-4"
      onClick={() => setShowGuide(false)}
      role="dialog"
      aria-modal="true"
      aria-label="How to install Family Expense Manager"
    >
      <div
        className="w-full sm:max-w-sm rounded-t-[24px] sm:rounded-[24px] bg-white border border-[#DBEAFE] p-5 shadow-2xl space-y-4 animate-card-rise"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="h-10 w-10 rounded-xl bg-[#F0F9FF] text-[#0284C7] flex items-center justify-center shrink-0">
              <Smartphone className="h-5 w-5" />
            </span>
            <div>
              <h3 className="font-heading text-base font-bold text-[#0F172A]">
                Install Web App
              </h3>
              <p className="text-xs text-[#64748B]">Add to your home screen or desktop</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowGuide(false)}
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-full text-[#64748B] hover:bg-[#F0F9FF]"
            aria-label="Close install guide"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {isIOS ? (
          <ol className="text-sm text-[#0F172A] space-y-2.5 bg-[#F0F9FF]/60 rounded-xl p-3.5 border border-[#DBEAFE]">
            <li className="flex items-start gap-2">
              <span className="font-bold text-[#0284C7]">1.</span>
              <span>
                Tap the{' '}
                <strong className="inline-flex items-center gap-1">
                  Share <Share className="h-3.5 w-3.5 inline text-[#0284C7]" />
                </strong>{' '}
                button in Safari toolbar.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="font-bold text-[#0284C7]">2.</span>
              <span>
                Scroll down and tap <strong>Add to Home Screen</strong>.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="font-bold text-[#0284C7]">3.</span>
              <span>
                Tap <strong>Add</strong> — it launches full-screen like a native app!
              </span>
            </li>
          </ol>
        ) : (
          <div className="text-sm text-[#0F172A] space-y-2 bg-[#F0F9FF]/60 rounded-xl p-3.5 border border-[#DBEAFE]">
            <p>
              <strong>Chrome / Edge (Desktop):</strong> Click the <strong>Install</strong> icon on
              the right side of the address bar, or open menu <strong>(⋮) → Install app</strong>.
            </p>
            <p>
              <strong>Android Chrome:</strong> Tap menu <strong>(⋮) → Add to Home screen</strong>{' '}
              or <strong>Install app</strong>.
            </p>
          </div>
        )}

        <button
          type="button"
          onClick={() => setShowGuide(false)}
          className="w-full min-h-[44px] rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-sm font-semibold"
        >
          Got it
        </button>
      </div>
    </div>
  );

  if (variant === 'card') {
    return (
      <>
        <section className="card-surface p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="h-10 w-10 rounded-xl bg-[#F0F9FF] text-[#0284C7] flex items-center justify-center shrink-0">
              <Download className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-heading text-base font-bold text-[#0F172A]">
                Install as Web App (PWA)
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5 leading-relaxed">
                Install Family Expense Manager on your phone or computer for instant full-screen
                access and offline support.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClick}
            className="min-h-[42px] px-5 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-sm font-semibold shadow-xs pressable inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
          >
            <Download className="h-4 w-4" />
            {isInstallable ? 'Install App' : isIOS ? 'Install on iOS' : 'How to Install'}
          </button>
        </section>
        {guideModal}
      </>
    );
  }

  if (variant === 'compact') {
    return (
      <>
        <button
          type="button"
          onClick={handleClick}
          className="min-h-[38px] px-3 rounded-xl border border-[#DBEAFE] bg-[#F0F9FF] hover:bg-[#E0F2FE] text-[#0C4A6E] text-xs font-semibold pressable inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <Download className="h-3.5 w-3.5 text-[#0284C7]" />
          <span>{isIOS && !isInstallable ? 'Install' : 'Install App'}</span>
        </button>
        {guideModal}
      </>
    );
  }

  if (variant === 'menu') {
    return (
      <>
        <button
          type="button"
          onClick={handleClick}
          className="w-full min-h-[46px] px-4 rounded-full bg-[#0284C7] hover:bg-[#0369A1] text-white text-sm font-semibold pressable inline-flex items-center justify-center gap-2"
        >
          <Download className="h-4 w-4" />
          {isInstallable ? 'Install App' : 'Install on iOS'}
        </button>
        {guideModal}
      </>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="w-full min-h-[38px] flex items-center justify-center gap-2 px-3 rounded-lg bg-[#F0F9FF] hover:bg-[#E0F2FE] border border-[#DBEAFE] text-xs font-semibold text-[#0C4A6E] pressable whitespace-nowrap"
      >
        <Download className="h-3.5 w-3.5 text-[#0284C7]" />
        {isInstallable ? 'Install App' : 'Install on iOS'}
      </button>
      {guideModal}
    </>
  );
}

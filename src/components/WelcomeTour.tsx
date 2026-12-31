import React, { useState } from 'react';
import { ArrowRight, Check, PieChart, PlusCircle, Users, X } from 'lucide-react';
import { useAppStore } from '../store/AppStore';

const STEPS = [
  {
    step: 1,
    title: '1. Add your family members',
    description:
      'Give each member their real name (like Mom, Dad, or kids) so you always know who paid and who each expense was spent for.',
    icon: Users,
    gradient: 'from-[#0E7490] to-[#0284C7]',
    actionText: 'Go to Members',
  },
  {
    step: 2,
    title: '2. Add an entry in seconds',
    description:
      'Tap the big blue + button anytime to record Money in, Money out, or a Transfer. Set-aside shares move to your fund automatically.',
    icon: PlusCircle,
    gradient: 'from-[#0C4A6E] to-[#0284C7]',
    actionText: 'Add first entry',
  },
  {
    step: 3,
    title: '3. See your family picture',
    description:
      'Your Home screen, Calendar, Budgets, and Ghanshyam Maharaj fund update live — all stored privately right on this device.',
    icon: PieChart,
    gradient: 'from-[#0284C7] to-[#0EA5E9]',
    actionText: 'Start exploring',
  },
];

export function WelcomeTour() {
  const { isTourOpen, closeTour, setScreen, openAddEntry } = useAppStore();
  const [stepIdx, setStepIdx] = useState(0);

  if (!isTourOpen) return null;

  const current = STEPS[stepIdx];
  const Icon = current.icon;
  const isLast = stepIdx === STEPS.length - 1;

  const handleFinish = () => {
    setStepIdx(0);
    closeTour();
  };

  const handleQuickAction = () => {
    setStepIdx(0);
    closeTour();
    if (stepIdx === 0) {
      setScreen('members');
    } else if (stepIdx === 1) {
      openAddEntry();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-tour-title"
    >
      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#111C33] border border-[#DBEAFE] dark:border-slate-800 shadow-2xl overflow-hidden animate-card-rise">
        {/* Top Blue Gradient Visual */}
        <div
          className={`relative px-6 pt-6 pb-8 bg-gradient-to-br ${current.gradient} text-white overflow-hidden`}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 320 140"
            fill="none"
            className="pointer-events-none absolute -right-6 -top-6 h-40 w-56 opacity-25"
          >
            <circle cx="240" cy="40" r="72" fill="#38BDF8" fillOpacity="0.45" />
            <circle cx="170" cy="110" r="42" stroke="white" strokeWidth="1.5" />
          </svg>

          <div className="relative z-10 flex items-center justify-between">
            <span className="text-sm font-semibold text-sky-100">
              Quick Guide · Step {current.step} of {STEPS.length}
            </span>
            <button
              type="button"
              onClick={handleFinish}
              className="min-h-[44px] px-3 -mr-2 rounded-full text-sm font-semibold text-white/90 hover:bg-white/15 inline-flex items-center gap-1 pressable"
              aria-label="Skip welcome tour"
            >
              Skip
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="relative z-10 mt-6 flex flex-col items-center text-center">
            <div className="h-16 w-16 rounded-full bg-white/20 border border-white/35 backdrop-blur-xs flex items-center justify-center shadow-lg">
              <Icon className="h-8 w-8 text-white" />
            </div>
            <h2
              id="welcome-tour-title"
              className="mt-4 font-heading text-xl font-bold text-white"
            >
              {current.title}
            </h2>
          </div>
        </div>

        {/* Body & Controls */}
        <div className="p-6 text-center">
          <p className="text-sm leading-relaxed text-[#64748B] dark:text-slate-300">
            {current.description}
          </p>

          {/* Progress Dots */}
          <div className="mt-5 flex items-center justify-center gap-2" aria-hidden="true">
            {STEPS.map((s, idx) => (
              <span
                key={s.step}
                className={`h-2 rounded-full transition-all ${
                  idx === stepIdx
                    ? 'w-7 bg-[#0284C7]'
                    : 'w-2 bg-blue-200 dark:bg-slate-700'
                }`}
              />
            ))}
          </div>

          <div className="mt-6 flex items-center justify-between gap-3">
            {stepIdx > 0 ? (
              <button
                type="button"
                onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                className="min-h-[44px] px-4 rounded-full border border-[#DBEAFE] dark:border-slate-700 text-sm font-semibold text-[#0F172A] dark:text-[#E2E8F0] hover:bg-[#F0F9FF] dark:hover:bg-slate-800 pressable"
              >
                Back
              </button>
            ) : (
              <button
                type="button"
                onClick={handleQuickAction}
                className="min-h-[44px] px-4 rounded-full text-sm font-semibold text-[#0284C7] dark:text-[#38BDF8] hover:bg-[#F0F9FF] dark:hover:bg-sky-500/15 pressable"
              >
                {current.actionText}
              </button>
            )}

            {isLast ? (
              <button
                type="button"
                onClick={handleFinish}
                className="min-h-[44px] px-6 rounded-full bg-gradient-to-r from-[#0284C7] to-[#0EA5E9] text-white text-sm font-semibold shadow-md shadow-blue-600/25 hover:brightness-105 pressable inline-flex items-center gap-1.5"
              >
                <Check className="h-4 w-4" />
                Get started
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setStepIdx((i) => Math.min(STEPS.length - 1, i + 1))}
                className="min-h-[44px] px-6 rounded-full bg-gradient-to-r from-[#0284C7] to-[#0EA5E9] text-white text-sm font-semibold shadow-md shadow-blue-600/25 hover:brightness-105 pressable inline-flex items-center gap-1.5"
              >
                Next
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

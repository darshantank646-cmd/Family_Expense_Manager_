import React, { useEffect, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary';
  /** Require a second step confirmation (used for Clear All Data) */
  requireDoubleConfirm?: boolean;
  doubleConfirmPrompt?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'danger',
  requireDoubleConfirm = false,
  doubleConfirmPrompt = 'This action cannot be undone. Confirm one more time to proceed.',
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const [step, setStep] = useState<1 | 2>(1);

  useEffect(() => {
    if (!open) setStep(1);
  }, [open]);

  if (!open) return null;

  const handleConfirmClick = () => {
    if (requireDoubleConfirm && step === 1) {
      setStep(2);
      return;
    }
    setStep(1);
    onConfirm();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#111C33] p-6 shadow-2xl border border-[#DBEAFE] dark:border-slate-800 animate-card-rise">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${
                tone === 'danger'
                  ? 'bg-red-50 text-[#DC2626] dark:bg-red-500/15 dark:text-red-400'
                  : 'bg-[#F0F9FF] text-[#0284C7] dark:bg-sky-500/15 dark:text-[#38BDF8]'
              }`}
            >
              <AlertTriangle className="h-5 w-5" />
            </div>
            <h2
              id="confirm-dialog-title"
              className="font-heading text-lg font-bold text-[#0F172A] dark:text-[#E2E8F0]"
            >
              {step === 2 ? 'Are you absolutely sure?' : title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[44px] min-w-[44px] -mt-2 -mr-2 flex items-center justify-center rounded-full text-[#64748B] hover:bg-slate-100 dark:hover:bg-slate-800 pressable"
            aria-label="Close dialog"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-[#64748B] dark:text-slate-300">
          {step === 2 ? doubleConfirmPrompt : description}
        </p>

        <div className="mt-6 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[44px] px-5 py-2.5 rounded-full border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-[#111C33] text-sm font-semibold text-[#0F172A] dark:text-[#E2E8F0] hover:bg-[#F0F9FF] dark:hover:bg-slate-800 pressable whitespace-nowrap"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={handleConfirmClick}
            className={`min-h-[44px] px-5 py-2.5 rounded-full text-sm font-semibold text-white pressable whitespace-nowrap ${
              tone === 'danger'
                ? 'bg-[#DC2626] hover:bg-red-700'
                : 'bg-gradient-to-r from-[#0284C7] to-[#0EA5E9] hover:brightness-105'
            }`}
          >
            {step === 2 ? `Yes, ${confirmLabel}` : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

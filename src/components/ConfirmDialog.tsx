'use client';

import React, { useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { useTracker } from '@/context/TrackerContext';

export function ConfirmDialog() {
  const { confirmRequest, closeConfirm } = useTracker();
  const [busy, setBusy] = useState(false);

  if (!confirmRequest) return null;

  const handleConfirm = async () => {
    setBusy(true);
    try {
      await confirmRequest.onConfirm();
    } finally {
      setBusy(false);
      closeConfirm();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-strong bg-surface p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-500/15 text-rose-500 border border-rose-500/30">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <h3 id="confirm-dialog-title" className="text-lg font-bold text-primary">
                {confirmRequest.title}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={closeConfirm}
            aria-label="Close confirmation"
            className="touch-target flex w-11 items-center justify-center rounded-xl border border-subtle text-muted hover:text-primary"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-secondary">{confirmRequest.message}</p>

        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={closeConfirm}
            disabled={busy}
            className="touch-target rounded-xl border border-strong bg-elevated px-5 py-2.5 text-sm font-semibold text-primary hover:opacity-90"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={busy}
            className="touch-target rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-rose-500 disabled:opacity-60"
          >
            {busy ? 'Deleting...' : confirmRequest.confirmLabel || 'Delete Permanently'}
          </button>
        </div>
      </div>
    </div>
  );
}

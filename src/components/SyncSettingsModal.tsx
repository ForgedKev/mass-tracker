'use client';

import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  CloudOff,
  Database,
  Download,
  LogOut,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useTracker } from '@/context/TrackerContext';
import { todayISO } from '@/lib/calculations';

interface SyncSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function SyncSettingsModal({ isOpen, onClose }: SyncSettingsModalProps) {
  const {
    state,
    syncStatus,
    pendingSyncCount,
    isOnline,
    supabaseConfigured,
    user,
    setDistanceUnit,
    updateSettings,
    signInWithEmail,
    signUpWithEmail,
    signOut,
    syncNow,
    exportBackup,
    restoreBackup,
    clearAllData,
    loadSampleData,
    requestConfirm,
    showToast,
  } = useTracker();

  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authFeedback, setAuthFeedback] = useState<string | null>(null);
  const [maxHrInput, setMaxHrInput] = useState(String(state.settings.maxHeartRate));
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    setAuthFeedback(null);
    if (authMode === 'signin') {
      const res = await signInWithEmail(email.trim(), password);
      if (res.error) setAuthFeedback(res.error);
      else showToast('Signed in! Syncing with Supabase...');
    } else {
      const res = await signUpWithEmail(email.trim(), password);
      if (res.error) setAuthFeedback(res.error);
      else if (res.needsConfirmation) {
        setAuthFeedback('Account created! Check your email to confirm before signing in.');
      } else {
        showToast('Account created and signed in!');
      }
    }
    setAuthBusy(false);
  };

  const handleExportJson = () => {
    const json = exportBackup();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mass-tracker-backup-${todayISO()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Full JSON backup downloaded.');
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      restoreBackup(text);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to parse backup JSON.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSaveMaxHr = () => {
    const num = Number(maxHrInput);
    if (Number.isFinite(num) && num >= 120 && num <= 230) {
      updateSettings({ maxHeartRate: Math.round(num) });
      showToast(`Max Heart Rate updated to ${Math.round(num)} bpm.`);
    } else {
      showToast('Enter a valid Max Heart Rate between 120 and 230 bpm.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-3xl border border-strong bg-surface p-5 shadow-2xl sm:rounded-2xl sm:p-6">
        <div className="flex items-center justify-between border-b border-subtle pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-elevated border border-subtle">
              <Database className="h-5 w-5 accent-text" />
            </div>
            <div>
              <h2 id="settings-modal-title" className="text-lg font-bold text-primary">
                Sync, Units &amp; Backup
              </h2>
              <p className="text-xs text-muted">
                Zero-data-loss local cache + Supabase cross-device sync
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="touch-target flex w-11 items-center justify-center rounded-xl border border-subtle text-muted hover:text-primary"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-6">
          {/* Sync Status & Auth */}
          <section className="rounded-xl border border-subtle bg-elevated/60 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {isOnline ? (
                  <Cloud className="h-4 w-4 accent-text" />
                ) : (
                  <CloudOff className="h-4 w-4 text-amber-400" />
                )}
                <span className="text-sm font-bold text-primary">
                  {syncStatus === 'synced' && 'Cloud Synced (Supabase)'}
                  {syncStatus === 'syncing' && 'Syncing...'}
                  {syncStatus === 'offline-queued' && `Offline Cache (${pendingSyncCount} queued)`}
                  {syncStatus === 'error' && 'Sync Retry Needed'}
                  {syncStatus === 'local' && 'Local-First Mode (IndexedDB + localStorage)'}
                </span>
              </div>
              {user && supabaseConfigured && (
                <button
                  type="button"
                  onClick={() => void syncNow()}
                  className="touch-target inline-flex items-center gap-1.5 rounded-lg border border-strong bg-surface px-3 text-xs font-semibold text-primary"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Sync Now
                </button>
              )}
            </div>

            {!supabaseConfigured ? (
              <p className="mt-2 text-xs leading-relaxed text-muted">
                Supabase credentials in <code className="rounded bg-surface px-1 py-0.5">.env.local</code>{' '}
                are still placeholders. Everything saves permanently in your browser&apos;s IndexedDB
                cache and you can export JSON backups anytime. See <code className="rounded bg-surface px-1 py-0.5">SETUP.md</code>{' '}
                to enable live cross-device cloud sync.
              </p>
            ) : user ? (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-subtle bg-surface p-3">
                <div className="flex items-center gap-2 text-xs text-secondary">
                  <CheckCircle2 className="h-4 w-4 accent-text" />
                  <span>
                    Signed in as <strong className="text-primary">{user.email}</strong>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="touch-target inline-flex items-center gap-1.5 rounded-lg border border-strong px-3 text-xs font-semibold text-secondary hover:text-primary"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out
                </button>
              </div>
            ) : (
              <form onSubmit={handleAuthSubmit} className="mt-3 space-y-3">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setAuthMode('signin')}
                    className={`touch-target flex-1 rounded-lg border px-3 text-xs font-bold ${
                      authMode === 'signin'
                        ? 'accent-btn border-transparent'
                        : 'border-strong bg-surface text-secondary'
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => setAuthMode('signup')}
                    className={`touch-target flex-1 rounded-lg border px-3 text-xs font-bold ${
                      authMode === 'signup'
                        ? 'accent-btn border-transparent'
                        : 'border-strong bg-surface text-secondary'
                    }`}
                  >
                    Create Account
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    type="email"
                    required
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="touch-target rounded-xl border px-3 text-sm"
                  />
                  <input
                    type="password"
                    required
                    minLength={6}
                    placeholder="Password (6+ chars)"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="touch-target rounded-xl border px-3 text-sm"
                  />
                </div>
                {authFeedback && (
                  <p className="text-xs font-medium text-amber-400">{authFeedback}</p>
                )}
                <button
                  type="submit"
                  disabled={authBusy}
                  className="touch-target w-full rounded-xl accent-btn px-4 text-sm font-bold disabled:opacity-60"
                >
                  {authBusy
                    ? 'Connecting...'
                    : authMode === 'signin'
                    ? 'Sign In & Sync Cloud Data'
                    : 'Create Account & Sync'}
                </button>
              </form>
            )}
          </section>

          {/* Units & Heart Rate Calibration */}
          <section className="rounded-xl border border-subtle bg-elevated/60 p-4 space-y-4">
            <h3 className="text-sm font-bold text-primary">Units &amp; Heart Rate Calibration</h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-muted">
                  Running Distance Unit (Weight is always lbs)
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setDistanceUnit('mi')}
                    className={`touch-target flex-1 rounded-xl border text-sm font-bold ${
                      state.settings.distanceUnit === 'mi'
                        ? 'accent-btn border-transparent'
                        : 'border-strong bg-surface text-secondary'
                    }`}
                  >
                    Miles (mi)
                  </button>
                  <button
                    type="button"
                    onClick={() => setDistanceUnit('km')}
                    className={`touch-target flex-1 rounded-xl border text-sm font-bold ${
                      state.settings.distanceUnit === 'km'
                        ? 'accent-btn border-transparent'
                        : 'border-strong bg-surface text-secondary'
                    }`}
                  >
                    Kilometers (km)
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="max-hr-input" className="mb-1.5 block text-xs font-semibold text-muted">
                  Max Heart Rate (for Zone 1–5 badges)
                </label>
                <div className="flex gap-2">
                  <input
                    id="max-hr-input"
                    type="number"
                    min={120}
                    max={230}
                    value={maxHrInput}
                    onChange={(e) => setMaxHrInput(e.target.value)}
                    className="touch-target w-full rounded-xl border px-3 text-sm tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={handleSaveMaxHr}
                    className="touch-target rounded-xl border border-strong bg-surface px-4 text-xs font-bold text-primary"
                  >
                    Save
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* JSON Backup & Restore */}
          <section className="rounded-xl border border-subtle bg-elevated/60 p-4 space-y-3">
            <div>
              <h3 className="text-sm font-bold text-primary">Full Portable Backup (JSON)</h3>
              <p className="text-xs text-muted">
                Export all {state.workoutLogs.length} workouts, {state.cardioLogs.length} cardio
                sessions, {state.bodyCompLogs.length} body comp entries, and{' '}
                {state.progressPhotos.length} progress photos to a single JSON file.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={handleExportJson}
                className="touch-target inline-flex items-center justify-center gap-2 rounded-xl accent-btn px-4 text-sm font-bold"
              >
                <Download className="h-4 w-4" />
                Export Full Backup (JSON)
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="touch-target inline-flex items-center justify-center gap-2 rounded-xl border border-strong bg-surface px-4 text-sm font-bold text-primary hover:opacity-90"
              >
                <Upload className="h-4 w-4" />
                Restore Backup
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleRestoreFile}
                className="hidden"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-subtle pt-3">
              <button
                type="button"
                onClick={() =>
                  requestConfirm({
                    title: 'Load 10-Week Sample Dataset?',
                    message:
                      'This will replace your current local logs with the 10-week demo training history so you can explore charts and comparisons.',
                    confirmLabel: 'Load Sample Data',
                    onConfirm: loadSampleData,
                  })
                }
                className="touch-target rounded-xl border border-strong bg-surface px-3.5 text-xs font-semibold text-secondary hover:text-primary"
              >
                Load Sample Data
              </button>

              <button
                type="button"
                onClick={() =>
                  requestConfirm({
                    title: 'Clear All Local History?',
                    message:
                      'This removes all locally stored workout logs, cardio logs, body composition entries, and progress photos. Export a JSON backup first if you want to keep a copy.',
                    confirmLabel: 'Clear Everything',
                    onConfirm: clearAllData,
                  })
                }
                className="touch-target inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 text-xs font-bold text-rose-400 hover:bg-rose-500/20"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear All Data
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

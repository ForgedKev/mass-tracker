'use client';

import React, { useState } from 'react';
import {
  Activity,
  BarChart3,
  Camera,
  Cloud,
  CloudOff,
  Dumbbell,
  Moon,
  Scale,
  Sun,
} from 'lucide-react';
import { TabId } from '@/types/tracker';
import { useTracker } from '@/context/TrackerContext';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { SyncSettingsModal } from '@/components/SyncSettingsModal';

interface AppShellProps {
  activeTab: TabId;
  onTabChange: (tab: TabId) => void;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{
  id: TabId;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'workouts', label: 'Workouts (7-Day Split)', shortLabel: 'Workouts', icon: Dumbbell },
  { id: 'cardio', label: 'Cardio (StairMaster & Runs)', shortLabel: 'Cardio', icon: Activity },
  { id: 'body', label: 'Body Comp & Nutrition', shortLabel: 'Body', icon: Scale },
  { id: 'analytics', label: 'Analytics & Charts', shortLabel: 'Analytics', icon: BarChart3 },
  { id: 'gallery', label: 'Progress Gallery', shortLabel: 'Gallery', icon: Camera },
];

export function AppShell({ activeTab, onTabChange, children }: AppShellProps) {
  const {
    state,
    syncStatus,
    isOnline,
    toggleTheme,
    toggleDistanceUnit,
    toastMessage,
  } = useTracker();

  const [settingsOpen, setSettingsOpen] = useState(false);

  return (
    <div className="min-h-screen bg-canvas text-primary flex flex-col">
      {/* Top App Bar */}
      <header className="sticky top-0 z-30 border-b border-subtle bg-surface/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl accent-btn font-black tracking-tight text-lg shadow-sm">
              M
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-extrabold tracking-tight text-primary sm:text-lg">
                  Mass Tracker
                </h1>
                {state.isSampleData && (
                  <span className="hidden rounded-md border border-strong bg-elevated px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-muted sm:inline-block">
                    Sample Data
                  </span>
                )}
              </div>
              <p className="hidden text-[11px] font-medium text-muted sm:block">
                Strength • Cardio • Body Comp • Sync
              </p>
            </div>
          </div>

          {/* Right Quick Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Distance unit quick toggle */}
            <button
              type="button"
              onClick={toggleDistanceUnit}
              aria-label={`Distance unit: ${state.settings.distanceUnit}. Click to toggle mi/km`}
              title="Toggle running distance unit (mi / km)"
              className="touch-target inline-flex items-center gap-1 rounded-xl border border-strong bg-elevated px-2.5 text-xs font-bold text-primary hover:opacity-90 sm:px-3"
            >
              <span className="text-muted font-medium hidden sm:inline">Dist:</span>
              <span className="uppercase">{state.settings.distanceUnit}</span>
            </button>

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                state.settings.theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'
              }
              title={
                state.settings.theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'
              }
              className="touch-target inline-flex items-center gap-1.5 rounded-xl border border-strong bg-elevated px-2.5 text-xs font-bold text-primary hover:opacity-90 sm:px-3"
            >
              {state.settings.theme === 'dark' ? (
                <>
                  <Sun className="h-4 w-4 text-amber-400" />
                  <span className="hidden sm:inline">Light</span>
                </>
              ) : (
                <>
                  <Moon className="h-4 w-4 text-sky-700" />
                  <span className="hidden sm:inline">Dark</span>
                </>
              )}
            </button>

            {/* Sync / Backup Drawer Button */}
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Open Sync and Backup Settings"
              className="touch-target inline-flex items-center gap-1.5 rounded-xl border border-strong bg-elevated px-2.5 text-xs font-bold text-primary hover:opacity-90 sm:px-3.5"
            >
              {isOnline ? (
                <Cloud className="h-4 w-4 accent-text" />
              ) : (
                <CloudOff className="h-4 w-4 text-amber-400" />
              )}
              <span className="hidden sm:inline">
                {syncStatus === 'synced'
                  ? 'Synced'
                  : syncStatus === 'syncing'
                  ? 'Syncing'
                  : syncStatus === 'offline-queued'
                  ? 'Offline'
                  : 'Sync & Backup'}
              </span>
            </button>
          </div>
        </div>

        {/* Desktop Tab Bar */}
        <nav
          aria-label="Primary Navigation"
          className="hidden border-t border-subtle bg-surface md:block"
        >
          <div className="mx-auto flex max-w-7xl items-center gap-1.5 px-6 py-2">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onTabChange(item.id)}
                  className={`touch-target inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-colors ${
                    active
                      ? 'accent-btn shadow-sm'
                      : 'text-secondary hover:bg-elevated hover:text-primary'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-3 py-4 pb-28 sm:px-6 sm:py-6 md:pb-10">
        {children}
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile Navigation"
        className="fixed bottom-0 left-0 right-0 z-30 border-t border-strong bg-surface/95 backdrop-blur-md md:hidden pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-5 gap-1 px-1.5 py-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`touch-target flex flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-[11px] font-bold transition-colors ${
                  active
                    ? 'accent-btn'
                    : 'text-muted hover:bg-elevated hover:text-primary'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="truncate max-w-full leading-tight">{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Global Toast */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-xl border border-strong bg-elevated px-4 py-2.5 text-xs font-bold text-primary shadow-xl md:bottom-6 sm:text-sm"
        >
          {toastMessage}
        </div>
      )}

      <ConfirmDialog />
      <SyncSettingsModal isOpen={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}

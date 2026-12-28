'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  AppSettings,
  BodyCompLog,
  CardioLog,
  DistanceUnit,
  ExerciseItem,
  ProgressPhoto,
  SyncEntityType,
  SyncQueueItem,
  ThemeMode,
  TrackerDataState,
  WorkoutLog,
  WorkoutSplitDay,
} from '@/types/tracker';
import {
  buildBackupJson,
  loadSyncQueue,
  loadTrackerState,
  parseBackupJson,
  saveSyncQueue,
  saveTrackerState,
} from '@/lib/localStore';
import { createEmptyDataset, createSampleDataset, DEFAULT_SETTINGS } from '@/lib/seedData';
import { createId } from '@/lib/calculations';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabaseClient';
import { pullStateFromSupabase, pushSyncItemToSupabase } from '@/lib/supabaseSync';

export type SyncStatus = 'local' | 'syncing' | 'synced' | 'offline-queued' | 'error';

export interface ConfirmRequest {
  title: string;
  message: string;
  confirmLabel?: string;
  onConfirm: () => void | Promise<void>;
}

interface TrackerContextValue {
  state: TrackerDataState;
  isHydrated: boolean;
  syncStatus: SyncStatus;
  pendingSyncCount: number;
  isOnline: boolean;
  supabaseConfigured: boolean;
  user: { id: string; email: string } | null;
  toastMessage: string | null;
  showToast: (msg: string) => void;
  confirmRequest: ConfirmRequest | null;
  requestConfirm: (req: ConfirmRequest) => void;
  closeConfirm: () => void;

  // Theme & Settings
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  setDistanceUnit: (unit: DistanceUnit) => void;
  toggleDistanceUnit: () => void;
  updateSettings: (partial: Partial<AppSettings>) => void;

  // Auth & Sync
  signInWithEmail: (email: string, password: string) => Promise<{ error?: string }>;
  signUpWithEmail: (email: string, password: string) => Promise<{ error?: string; needsConfirmation?: boolean }>;
  signOut: () => Promise<void>;
  syncNow: () => Promise<void>;

  // Splits & Exercises
  updateSplitDay: (split: WorkoutSplitDay) => void;
  ensureExerciseInLibrary: (name: string, muscleGroup?: string, defaultDayIndex?: number) => ExerciseItem;

  // Workouts
  upsertWorkoutLog: (log: WorkoutLog) => void;
  deleteWorkoutLog: (id: string) => void;

  // Cardio
  upsertCardioLog: (log: CardioLog) => void;
  deleteCardioLog: (id: string) => void;

  // Body Comp & Nutrition
  upsertBodyCompLog: (log: BodyCompLog) => void;
  deleteBodyCompLog: (id: string) => void;

  // Progress Photos
  addProgressPhoto: (photo: ProgressPhoto) => void;
  deleteProgressPhoto: (id: string) => void;

  // Backup & Data Lifecycle
  exportBackup: () => string;
  restoreBackup: (jsonText: string) => void;
  clearAllData: () => void;
  loadSampleData: () => void;
}

const TrackerContext = createContext<TrackerContextValue | null>(null);

export function TrackerProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<TrackerDataState>(() => createEmptyDataset());
  const [isHydrated, setIsHydrated] = useState(false);
  const [syncQueue, setSyncQueue] = useState<SyncQueueItem[]>([]);
  const [isOnline, setIsOnline] = useState(true);
  const [user, setUser] = useState<{ id: string; email: string } | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [confirmRequest, setConfirmRequest] = useState<ConfirmRequest | null>(null);

  const supabaseConfigured = useMemo(() => isSupabaseConfigured(), []);
  const stateRef = useRef(state);
  stateRef.current = state;
  const queueRef = useRef(syncQueue);
  queueRef.current = syncQueue;

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(null), 3200);
    return () => clearTimeout(t);
  }, [toastMessage]);

  // Hydrate from IndexedDB / localStorage
  useEffect(() => {
    let mounted = true;
    (async () => {
      const [loadedState, loadedQueue] = await Promise.all([
        loadTrackerState(),
        loadSyncQueue(),
      ]);
      if (!mounted) return;
      setState(loadedState);
      setSyncQueue(loadedQueue);
      setIsHydrated(true);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // Apply theme class to <html>
  useEffect(() => {
    const root = document.documentElement;
    if (state.settings.theme === 'light') {
      root.classList.remove('dark');
      root.classList.add('light');
    } else {
      root.classList.remove('light');
      root.classList.add('dark');
    }
  }, [state.settings.theme]);

  // Network online/offline listeners
  useEffect(() => {
    if (typeof window === 'undefined') return;
    setIsOnline(navigator.onLine);
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Supabase Auth listener
  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) return;

    supabase.auth.getSession().then(({ data }) => {
      const u = data.session?.user;
      if (u) {
        setUser({ id: u.id, email: u.email || 'Account' });
      }
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      const u = session?.user;
      setUser(u ? { id: u.id, email: u.email || 'Account' } : null);
    });

    return () => {
      sub.subscription.unsubscribe();
    };
  }, []);

  const persistState = useCallback((next: TrackerDataState) => {
    setState(next);
    void saveTrackerState(next);
  }, []);

  const enqueueSync = useCallback(
    (entity: SyncEntityType, action: 'upsert' | 'delete', recordId: string, payload?: unknown) => {
      const item: SyncQueueItem = {
        id: createId(),
        entity,
        action,
        recordId,
        payload,
        queuedAt: new Date().toISOString(),
      };
      const updated = [
        ...queueRef.current.filter((q) => !(q.entity === entity && q.recordId === recordId)),
        item,
      ];
      setSyncQueue(updated);
      void saveSyncQueue(updated);
    },
    []
  );

  const syncNow = useCallback(async () => {
    if (!supabaseConfigured || !user || !isOnline) return;
    setIsSyncing(true);
    setSyncError(false);

    try {
      const remaining: SyncQueueItem[] = [];
      for (const item of queueRef.current) {
        const ok = await pushSyncItemToSupabase(user.id, item);
        if (!ok) {
          remaining.push(item);
        }
      }
      setSyncQueue(remaining);
      await saveSyncQueue(remaining);

      if (remaining.length > 0) {
        setSyncError(true);
      } else {
        const pulled = await pullStateFromSupabase(user.id, stateRef.current);
        if (pulled) {
          persistState(pulled);
        }
      }
    } catch {
      setSyncError(true);
    } finally {
      setIsSyncing(false);
    }
  }, [supabaseConfigured, user, isOnline, persistState]);

  // Auto-flush queue when coming back online or signing in
  useEffect(() => {
    if (isHydrated && supabaseConfigured && user && isOnline) {
      void syncNow();
    }
  }, [isHydrated, supabaseConfigured, user, isOnline, syncNow]);

  // Flush queue shortly after mutations when online & signed in
  useEffect(() => {
    if (!isHydrated || !supabaseConfigured || !user || !isOnline || syncQueue.length === 0) return;
    const t = setTimeout(() => {
      void syncNow();
    }, 600);
    return () => clearTimeout(t);
  }, [isHydrated, supabaseConfigured, user, isOnline, syncQueue.length, syncNow]);

  const syncStatus: SyncStatus = useMemo(() => {
    if (!supabaseConfigured || !user) return 'local';
    if (isSyncing) return 'syncing';
    if (!isOnline || syncQueue.length > 0) return 'offline-queued';
    if (syncError) return 'error';
    return 'synced';
  }, [supabaseConfigured, user, isSyncing, isOnline, syncQueue.length, syncError]);

  const updateSettings = useCallback(
    (partial: Partial<AppSettings>) => {
      const next: TrackerDataState = {
        ...stateRef.current,
        settings: { ...stateRef.current.settings, ...partial },
      };
      persistState(next);
    },
    [persistState]
  );

  const setTheme = useCallback((theme: ThemeMode) => updateSettings({ theme }), [updateSettings]);
  const toggleTheme = useCallback(
    () => updateSettings({ theme: stateRef.current.settings.theme === 'dark' ? 'light' : 'dark' }),
    [updateSettings]
  );
  const setDistanceUnit = useCallback(
    (distanceUnit: DistanceUnit) => updateSettings({ distanceUnit }),
    [updateSettings]
  );
  const toggleDistanceUnit = useCallback(
    () => updateSettings({ distanceUnit: stateRef.current.settings.distanceUnit === 'mi' ? 'km' : 'mi' }),
    [updateSettings]
  );

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    const supabase = getSupabaseClient();
    if (!supabase) return { error: 'Supabase is not configured in .env.local yet.' };
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return { error: error.message };
    return {};
  }, []);

  const signUpWithEmail = useCallback(async (email: string, password: string) => {
    const supabase = getSupabaseClient();
    if (!supabase) return { error: 'Supabase is not configured in .env.local yet.' };
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) return { error: error.message };
    return { needsConfirmation: !data.session };
  }, []);

  const signOut = useCallback(async () => {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    await supabase.auth.signOut();
    setUser(null);
    showToast('Signed out. Local cache remains available.');
  }, [showToast]);

  const updateSplitDay = useCallback(
    (split: WorkoutSplitDay) => {
      const updated = { ...split, updatedAt: new Date().toISOString() };
      const splits = stateRef.current.splits.map((s) =>
        s.dayIndex === updated.dayIndex ? updated : s
      );
      persistState({ ...stateRef.current, splits });
      enqueueSync('workout_splits', 'upsert', updated.id, updated);
    },
    [persistState, enqueueSync]
  );

  const ensureExerciseInLibrary = useCallback(
    (name: string, muscleGroup = 'Custom', defaultDayIndex?: number): ExerciseItem => {
      const trimmed = name.trim();
      const existing = stateRef.current.exercises.find(
        (ex) => ex.name.toLowerCase() === trimmed.toLowerCase()
      );
      if (existing) return existing;

      const created: ExerciseItem = {
        id: createId(),
        name: trimmed,
        muscleGroup,
        defaultDayIndex,
        notes: '',
        updatedAt: new Date().toISOString(),
      };
      persistState({
        ...stateRef.current,
        exercises: [...stateRef.current.exercises, created],
      });
      enqueueSync('exercises', 'upsert', created.id, created);
      return created;
    },
    [persistState, enqueueSync]
  );

  const upsertWorkoutLog = useCallback(
    (log: WorkoutLog) => {
      const updated: WorkoutLog = { ...log, updatedAt: new Date().toISOString() };
      const exists = stateRef.current.workoutLogs.some((l) => l.id === updated.id);
      const workoutLogs = exists
        ? stateRef.current.workoutLogs.map((l) => (l.id === updated.id ? updated : l))
        : [updated, ...stateRef.current.workoutLogs];

      persistState({
        ...stateRef.current,
        workoutLogs: workoutLogs.sort((a, b) => b.sessionDate.localeCompare(a.sessionDate)),
        isSampleData: false,
      });
      enqueueSync('workout_logs', 'upsert', updated.id, updated);
    },
    [persistState, enqueueSync]
  );

  const deleteWorkoutLog = useCallback(
    (id: string) => {
      persistState({
        ...stateRef.current,
        workoutLogs: stateRef.current.workoutLogs.filter((l) => l.id !== id),
      });
      enqueueSync('workout_logs', 'delete', id);
      showToast('Workout log deleted.');
    },
    [persistState, enqueueSync, showToast]
  );

  const upsertCardioLog = useCallback(
    (log: CardioLog) => {
      const updated: CardioLog = { ...log, updatedAt: new Date().toISOString() };
      const exists = stateRef.current.cardioLogs.some((l) => l.id === updated.id);
      const cardioLogs = exists
        ? stateRef.current.cardioLogs.map((l) => (l.id === updated.id ? updated : l))
        : [updated, ...stateRef.current.cardioLogs];

      persistState({
        ...stateRef.current,
        cardioLogs: cardioLogs.sort((a, b) => b.sessionDate.localeCompare(a.sessionDate)),
        isSampleData: false,
      });
      enqueueSync('cardio_logs', 'upsert', updated.id, updated);
    },
    [persistState, enqueueSync]
  );

  const deleteCardioLog = useCallback(
    (id: string) => {
      persistState({
        ...stateRef.current,
        cardioLogs: stateRef.current.cardioLogs.filter((l) => l.id !== id),
      });
      enqueueSync('cardio_logs', 'delete', id);
      showToast('Cardio session deleted.');
    },
    [persistState, enqueueSync, showToast]
  );

  const upsertBodyCompLog = useCallback(
    (log: BodyCompLog) => {
      const updated: BodyCompLog = { ...log, updatedAt: new Date().toISOString() };
      const exists = stateRef.current.bodyCompLogs.some(
        (l) => l.id === updated.id || l.entryDate === updated.entryDate
      );
      const bodyCompLogs = exists
        ? stateRef.current.bodyCompLogs.map((l) =>
            l.id === updated.id || l.entryDate === updated.entryDate ? updated : l
          )
        : [updated, ...stateRef.current.bodyCompLogs];

      persistState({
        ...stateRef.current,
        bodyCompLogs: bodyCompLogs.sort((a, b) => b.entryDate.localeCompare(a.entryDate)),
        isSampleData: false,
      });
      enqueueSync('body_comp_logs', 'upsert', updated.id, updated);
    },
    [persistState, enqueueSync]
  );

  const deleteBodyCompLog = useCallback(
    (id: string) => {
      persistState({
        ...stateRef.current,
        bodyCompLogs: stateRef.current.bodyCompLogs.filter((l) => l.id !== id),
      });
      enqueueSync('body_comp_logs', 'delete', id);
      showToast('Body composition entry deleted.');
    },
    [persistState, enqueueSync, showToast]
  );

  const addProgressPhoto = useCallback(
    (photo: ProgressPhoto) => {
      const updated: ProgressPhoto = { ...photo, updatedAt: new Date().toISOString() };
      const progressPhotos = [updated, ...stateRef.current.progressPhotos].sort((a, b) =>
        b.checkinDate.localeCompare(a.checkinDate)
      );
      persistState({
        ...stateRef.current,
        progressPhotos,
        isSampleData: false,
      });
      enqueueSync('progress_photos', 'upsert', updated.id, updated);
    },
    [persistState, enqueueSync]
  );

  const deleteProgressPhoto = useCallback(
    (id: string) => {
      const target = stateRef.current.progressPhotos.find((p) => p.id === id);
      persistState({
        ...stateRef.current,
        progressPhotos: stateRef.current.progressPhotos.filter((p) => p.id !== id),
      });
      enqueueSync('progress_photos', 'delete', id, { storagePath: target?.storagePath });
      showToast('Progress photo deleted.');
    },
    [persistState, enqueueSync, showToast]
  );

  const exportBackup = useCallback(() => {
    return buildBackupJson(stateRef.current);
  }, []);

  const restoreBackup = useCallback(
    (jsonText: string) => {
      const restored = parseBackupJson(jsonText);
      persistState({
        ...restored,
        settings: { ...DEFAULT_SETTINGS, ...restored.settings },
      });
      showToast('Backup restored successfully.');
    },
    [persistState, showToast]
  );

  const clearAllData = useCallback(() => {
    const empty = createEmptyDataset();
    empty.settings = stateRef.current.settings;
    persistState(empty);
    setSyncQueue([]);
    void saveSyncQueue([]);
    showToast('All historical logs cleared.');
  }, [persistState, showToast]);

  const loadSampleData = useCallback(() => {
    const sample = createSampleDataset();
    sample.settings = stateRef.current.settings;
    persistState(sample);
    showToast('Sample 10-week training dataset loaded.');
  }, [persistState, showToast]);

  const requestConfirm = useCallback((req: ConfirmRequest) => {
    setConfirmRequest(req);
  }, []);

  const closeConfirm = useCallback(() => {
    setConfirmRequest(null);
  }, []);

  const value: TrackerContextValue = {
    state,
    isHydrated,
    syncStatus,
    pendingSyncCount: syncQueue.length,
    isOnline,
    supabaseConfigured,
    user,
    toastMessage,
    showToast,
    confirmRequest,
    requestConfirm,
    closeConfirm,
    setTheme,
    toggleTheme,
    setDistanceUnit,
    toggleDistanceUnit,
    updateSettings,
    signInWithEmail,
    signUpWithEmail,
    signOut,
    syncNow,
    updateSplitDay,
    ensureExerciseInLibrary,
    upsertWorkoutLog,
    deleteWorkoutLog,
    upsertCardioLog,
    deleteCardioLog,
    upsertBodyCompLog,
    deleteBodyCompLog,
    addProgressPhoto,
    deleteProgressPhoto,
    exportBackup,
    restoreBackup,
    clearAllData,
    loadSampleData,
  };

  return <TrackerContext.Provider value={value}>{children}</TrackerContext.Provider>;
}

export function useTracker() {
  const ctx = useContext(TrackerContext);
  if (!ctx) throw new Error('useTracker must be used within TrackerProvider');
  return ctx;
}

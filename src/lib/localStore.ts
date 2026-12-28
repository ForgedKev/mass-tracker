import {
  MassTrackerBackup,
  SyncQueueItem,
  TrackerDataState,
} from '@/types/tracker';
import { createEmptyDataset, createSampleDataset } from '@/lib/seedData';

const DB_NAME = 'mass-tracker-db';
const DB_VERSION = 1;
const STORE_STATE = 'app_state';
const STORE_QUEUE = 'sync_queue';
const STATE_KEY = 'primary';

const LS_STATE_KEY = 'mass_tracker_state_v1';
const LS_QUEUE_KEY = 'mass_tracker_sync_queue_v1';

function openDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_STATE)) {
          db.createObjectStore(STORE_STATE);
        }
        if (!db.objectStoreNames.contains(STORE_QUEUE)) {
          db.createObjectStore(STORE_QUEUE, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function readLocalStorageState(): TrackerDataState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(LS_STATE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as TrackerDataState;
  } catch {
    return null;
  }
}

function writeLocalStorageState(state: TrackerDataState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LS_STATE_KEY, JSON.stringify(state));
  } catch {
    // If photos exceed localStorage 5MB limit, store metadata-only copy in localStorage
    // while full photo payloads remain safely persisted in IndexedDB.
    try {
      const slim: TrackerDataState = {
        ...state,
        progressPhotos: state.progressPhotos.map((p) => ({
          ...p,
          localDataUrl:
            p.localDataUrl && p.localDataUrl.length < 32_000 ? p.localDataUrl : undefined,
        })),
      };
      window.localStorage.setItem(LS_STATE_KEY, JSON.stringify(slim));
    } catch {
      // Ignore quota failures
    }
  }
}

export async function loadTrackerState(): Promise<TrackerDataState> {
  const db = await openDb();
  if (db) {
    try {
      const idbState = await new Promise<TrackerDataState | null>((resolve) => {
        const tx = db.transaction(STORE_STATE, 'readonly');
        const store = tx.objectStore(STORE_STATE);
        const req = store.get(STATE_KEY);
        req.onsuccess = () => resolve((req.result as TrackerDataState) || null);
        req.onerror = () => resolve(null);
      });
      db.close();
      if (idbState && Array.isArray(idbState.splits)) {
        writeLocalStorageState(idbState);
        return idbState;
      }
    } catch {
      db.close();
    }
  }

  const lsState = readLocalStorageState();
  if (lsState && Array.isArray(lsState.splits)) {
    return lsState;
  }

  // First launch: initialize with realistic sample history so charts & lookups are immediately demonstrable
  const initial = createSampleDataset();
  await saveTrackerState(initial);
  return initial;
}

export async function saveTrackerState(state: TrackerDataState): Promise<void> {
  writeLocalStorageState(state);

  const db = await openDb();
  if (!db) return;
  try {
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_STATE, 'readwrite');
      const store = tx.objectStore(STORE_STATE);
      store.put(state, STATE_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } finally {
    db.close();
  }
}

export async function loadSyncQueue(): Promise<SyncQueueItem[]> {
  const db = await openDb();
  if (db) {
    try {
      const items = await new Promise<SyncQueueItem[]>((resolve) => {
        const tx = db.transaction(STORE_QUEUE, 'readonly');
        const store = tx.objectStore(STORE_QUEUE);
        const req = store.getAll();
        req.onsuccess = () => resolve((req.result as SyncQueueItem[]) || []);
        req.onerror = () => resolve([]);
      });
      db.close();
      return items;
    } catch {
      db.close();
    }
  }
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(LS_QUEUE_KEY);
      return raw ? (JSON.parse(raw) as SyncQueueItem[]) : [];
    } catch {
      return [];
    }
  }
  return [];
}

export async function saveSyncQueue(items: SyncQueueItem[]): Promise<void> {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(LS_QUEUE_KEY, JSON.stringify(items));
    } catch {
      // ignore
    }
  }
  const db = await openDb();
  if (!db) return;
  try {
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_QUEUE, 'readwrite');
      const store = tx.objectStore(STORE_QUEUE);
      store.clear();
      for (const item of items) {
        store.put(item);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } finally {
    db.close();
  }
}

export function buildBackupJson(state: TrackerDataState): string {
  const payload: MassTrackerBackup = {
    app: 'Mass Tracker',
    version: 1,
    exportedAt: new Date().toISOString(),
    data: state,
  };
  return JSON.stringify(payload, null, 2);
}

export function parseBackupJson(rawText: string): TrackerDataState {
  const parsed = JSON.parse(rawText) as Partial<MassTrackerBackup> | Partial<TrackerDataState>;
  const candidate =
    'data' in parsed && parsed.data && typeof parsed.data === 'object'
      ? (parsed.data as Partial<TrackerDataState>)
      : (parsed as Partial<TrackerDataState>);

  if (!candidate || !Array.isArray(candidate.splits)) {
    throw new Error('Invalid backup file format. Expected Mass Tracker JSON backup.');
  }

  const fallback = createEmptyDataset();
  return {
    splits: candidate.splits.length === 7 ? candidate.splits : fallback.splits,
    exercises: Array.isArray(candidate.exercises) ? candidate.exercises : fallback.exercises,
    workoutLogs: Array.isArray(candidate.workoutLogs) ? candidate.workoutLogs : [],
    cardioLogs: Array.isArray(candidate.cardioLogs) ? candidate.cardioLogs : [],
    bodyCompLogs: Array.isArray(candidate.bodyCompLogs) ? candidate.bodyCompLogs : [],
    progressPhotos: Array.isArray(candidate.progressPhotos) ? candidate.progressPhotos : [],
    settings: candidate.settings
      ? { ...fallback.settings, ...candidate.settings }
      : fallback.settings,
    isSampleData: Boolean(candidate.isSampleData),
  };
}

export type ThemeMode = 'dark' | 'light';
export type DistanceUnit = 'mi' | 'km';
export type TabId = 'workouts' | 'cardio' | 'body' | 'analytics' | 'gallery';
export type TimeframeFilter = '4w' | '3m' | '6m' | 'all';

export type CardioModality = 'StairMaster' | 'Run';
export type PerceivedIntensity = 'Low' | 'Moderate' | 'High' | 'HIIT';
export type PoseTag = 'Front' | 'Side' | 'Back';

export interface WorkoutSplitDay {
  id: string;
  dayIndex: number; // 0 = Monday .. 6 = Sunday
  dayName: string; // 'Monday' .. 'Sunday'
  splitLabel: string; // e.g., 'Push', 'Pull', 'Legs', 'Rest'
  isRestDay: boolean;
  plannedExercises: string[];
  notes: string;
  updatedAt: string;
}

export interface ExerciseItem {
  id: string;
  name: string;
  muscleGroup: string;
  defaultDayIndex?: number;
  notes?: string;
  updatedAt: string;
}

export interface WorkoutSet {
  id: string;
  setNumber: number;
  weightLbs: number;
  reps: number;
}

export interface WorkoutLog {
  id: string;
  exerciseId?: string;
  exerciseName: string;
  sessionDate: string; // YYYY-MM-DD
  dayIndex: number; // 0 = Monday .. 6 = Sunday
  splitLabel: string;
  sets: WorkoutSet[];
  notes: string;
  updatedAt: string;
}

export interface CardioLog {
  id: string;
  sessionDate: string; // YYYY-MM-DD
  modality: CardioModality;
  durationSeconds: number;
  // StairMaster metrics
  stairmasterLevel?: number;
  totalSteps?: number;
  floorsClimbed?: number;
  perceivedIntensity?: PerceivedIntensity;
  // Run metrics (canonically stored in miles)
  distanceMiles?: number;
  avgPaceSecPerMile?: number;
  inclineOrTerrain?: string;
  runIntensityZone?: string;
  // Heart rate & calories
  avgHeartRate?: number;
  maxHeartRate?: number;
  hrZone?: 1 | 2 | 3 | 4 | 5;
  estimatedCalories?: number;
  notes: string;
  updatedAt: string;
}

export interface BodyCompLog {
  id: string;
  entryDate: string; // YYYY-MM-DD
  bodyWeightLbs: number;
  bodyFatPct?: number;
  leanBodyMassLbs?: number;
  leanMassOverridden: boolean;
  muscleMassLbs?: number;
  caloriesKcal?: number;
  proteinG?: number;
  carbsG?: number;
  fatsG?: number;
  notes: string;
  updatedAt: string;
}

export interface ProgressPhoto {
  id: string;
  checkinDate: string; // YYYY-MM-DD
  poseTag: PoseTag;
  storagePath: string;
  localDataUrl?: string; // Stored in IndexedDB for instant offline viewing & backup
  signedUrl?: string;
  bodyWeightLbs?: number;
  bodyFatPct?: number;
  leanBodyMassLbs?: number;
  muscleMassLbs?: number;
  notes: string;
  updatedAt: string;
}

export interface AppSettings {
  theme: ThemeMode;
  distanceUnit: DistanceUnit;
  maxHeartRate: number;
}

export interface TrackerDataState {
  splits: WorkoutSplitDay[];
  exercises: ExerciseItem[];
  workoutLogs: WorkoutLog[];
  cardioLogs: CardioLog[];
  bodyCompLogs: BodyCompLog[];
  progressPhotos: ProgressPhoto[];
  settings: AppSettings;
  isSampleData?: boolean;
}

export type SyncEntityType =
  | 'workout_splits'
  | 'exercises'
  | 'workout_logs'
  | 'cardio_logs'
  | 'body_comp_logs'
  | 'progress_photos';

export interface SyncQueueItem {
  id: string;
  entity: SyncEntityType;
  action: 'upsert' | 'delete';
  recordId: string;
  payload?: unknown;
  queuedAt: string;
}

export interface MassTrackerBackup {
  app: 'Mass Tracker';
  version: number;
  exportedAt: string;
  data: TrackerDataState;
}

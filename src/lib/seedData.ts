import {
  AppSettings,
  BodyCompLog,
  CardioLog,
  ExerciseItem,
  ProgressPhoto,
  TrackerDataState,
  WorkoutLog,
  WorkoutSplitDay,
} from '@/types/tracker';
import { calculateLeanBodyMass, daysAgoISO } from '@/lib/calculations';

export const DAY_NAMES = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
] as const;

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'dark',
  distanceUnit: 'mi',
  maxHeartRate: 190,
};

export function createDefaultSplits(): WorkoutSplitDay[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'split-mon',
      dayIndex: 0,
      dayName: 'Monday',
      splitLabel: 'Push',
      isRestDay: false,
      plannedExercises: ['Barbell Bench Press', 'Incline Dumbbell Press', 'Overhead Press', 'Cable Lateral Raise', 'Tricep Rope Pushdown'],
      notes: 'Focus on controlled eccentric and progressive overload on primary presses.',
      updatedAt: now,
    },
    {
      id: 'split-tue',
      dayIndex: 1,
      dayName: 'Tuesday',
      splitLabel: 'Pull',
      isRestDay: false,
      plannedExercises: ['Weighted Pull-Ups', 'Barbell Bent-Over Row', 'Lat Pulldown', 'Face Pulls', 'Incline Dumbbell Curl'],
      notes: 'Full stretch at top of lats, strict torso angle on rows.',
      updatedAt: now,
    },
    {
      id: 'split-wed',
      dayIndex: 2,
      dayName: 'Wednesday',
      splitLabel: 'Legs',
      isRestDay: false,
      plannedExercises: ['Barbell Back Squat', 'Romanian Deadlift', 'Leg Press', 'Seated Leg Curl', 'Standing Calf Raise'],
      notes: 'Below parallel depth on squats; 2-second pause on calves.',
      updatedAt: now,
    },
    {
      id: 'split-thu',
      dayIndex: 3,
      dayName: 'Thursday',
      splitLabel: 'Upper',
      isRestDay: false,
      plannedExercises: ['Incline Barbell Press', 'Chest-Supported Row', 'Dumbbell Shoulder Press', 'EZ-Bar Curl', 'Overhead Tricep Extension'],
      notes: 'Hypertrophy volume block (8–12 rep range).',
      updatedAt: now,
    },
    {
      id: 'split-fri',
      dayIndex: 4,
      dayName: 'Friday',
      splitLabel: 'Lower',
      isRestDay: false,
      plannedExercises: ['Hack Squat', 'Walking Lunges', 'Lying Leg Curl', 'Leg Extension', 'Hanging Leg Raise'],
      notes: 'Controlled tempo, finish with core + optional Zone 2 StairMaster.',
      updatedAt: now,
    },
    {
      id: 'split-sat',
      dayIndex: 5,
      dayName: 'Saturday',
      splitLabel: 'Conditioning & Arms',
      isRestDay: false,
      plannedExercises: ['Hammer Curl', 'Cable Lateral Raise', 'Skullcrushers', 'Hanging Leg Raise'],
      notes: 'Arm pump + outdoor run or HIIT StairMaster finisher.',
      updatedAt: now,
    },
    {
      id: 'split-sun',
      dayIndex: 6,
      dayName: 'Sunday',
      splitLabel: 'Rest',
      isRestDay: true,
      plannedExercises: [],
      notes: 'Active recovery walk, mobility, hydration, and meal prep.',
      updatedAt: now,
    },
  ];
}

export function createDefaultExercises(): ExerciseItem[] {
  const now = new Date().toISOString();
  const list: Array<[string, string, number]> = [
    ['Barbell Bench Press', 'Chest', 0],
    ['Incline Dumbbell Press', 'Chest', 0],
    ['Incline Barbell Press', 'Chest', 3],
    ['Overhead Press', 'Shoulders', 0],
    ['Dumbbell Shoulder Press', 'Shoulders', 3],
    ['Cable Lateral Raise', 'Shoulders', 0],
    ['Tricep Rope Pushdown', 'Triceps', 0],
    ['Overhead Tricep Extension', 'Triceps', 3],
    ['Skullcrushers', 'Triceps', 5],
    ['Weighted Pull-Ups', 'Back', 1],
    ['Barbell Bent-Over Row', 'Back', 1],
    ['Lat Pulldown', 'Back', 1],
    ['Chest-Supported Row', 'Back', 3],
    ['Face Pulls', 'Shoulders', 1],
    ['Incline Dumbbell Curl', 'Biceps', 1],
    ['EZ-Bar Curl', 'Biceps', 3],
    ['Hammer Curl', 'Biceps', 5],
    ['Barbell Back Squat', 'Legs', 2],
    ['Romanian Deadlift', 'Legs', 2],
    ['Leg Press', 'Legs', 2],
    ['Hack Squat', 'Legs', 4],
    ['Walking Lunges', 'Legs', 4],
    ['Seated Leg Curl', 'Legs', 2],
    ['Lying Leg Curl', 'Legs', 4],
    ['Leg Extension', 'Legs', 4],
    ['Standing Calf Raise', 'Calves', 2],
    ['Hanging Leg Raise', 'Core', 4],
  ];

  return list.map(([name, muscleGroup, defaultDayIndex], idx) => ({
    id: `ex-default-${idx + 1}`,
    name,
    muscleGroup,
    defaultDayIndex,
    notes: '',
    updatedAt: now,
  }));
}

function makeSampleSvgPhoto(
  label: string,
  dateStr: string,
  weightLbs: number,
  bfPct: number,
  accentColor: string
): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="640" viewBox="0 0 480 640">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#0f172a"/>
        <stop offset="100%" stop-color="#1e293b"/>
      </linearGradient>
    </defs>
    <rect width="480" height="640" fill="url(#bg)"/>
    <rect x="24" y="24" width="432" height="592" rx="20" fill="none" stroke="${accentColor}" stroke-opacity="0.45" stroke-width="2"/>
    <circle cx="240" cy="170" r="46" fill="${accentColor}" fill-opacity="0.18" stroke="${accentColor}" stroke-width="3"/>
    <path d="M160 250 Q240 220 320 250 L300 410 L275 410 L270 520 L245 520 L240 420 L235 520 L210 520 L205 410 L180 410 Z" fill="${accentColor}" fill-opacity="0.16" stroke="${accentColor}" stroke-width="3" stroke-linejoin="round"/>
    <text x="240" y="72" text-anchor="middle" fill="#94a3b8" font-family="system-ui, sans-serif" font-size="18" font-weight="700" letter-spacing="3">MASS TRACKER SAMPLE</text>
    <text x="240" y="102" text-anchor="middle" fill="${accentColor}" font-family="system-ui, sans-serif" font-size="24" font-weight="800">${label.toUpperCase()} POSE</text>
    <rect x="64" y="542" width="352" height="56" rx="12" fill="#090d16" fill-opacity="0.85" stroke="#334155"/>
    <text x="240" y="567" text-anchor="middle" fill="#f8fafc" font-family="system-ui, sans-serif" font-size="16" font-weight="700">${dateStr} • ${weightLbs} lbs • ${bfPct}% BF</text>
    <text x="240" y="588" text-anchor="middle" fill="#94a3b8" font-family="system-ui, sans-serif" font-size="12">Upload real photos anytime in Progress Gallery</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function createSampleDataset(): TrackerDataState {
  const now = new Date().toISOString();
  const splits = createDefaultSplits();
  const exercises = createDefaultExercises();

  // 10 weeks of progressive body composition & nutrition logs (twice weekly)
  const bodyCompPoints: Array<[number, number, number, number, number, number, number, number]> = [
    // [daysAgo, weightLbs, bfPct, muscleMassLbs, calories, protein, carbs, fats]
    [70, 189.4, 17.8, 76.2, 2950, 195, 340, 88],
    [63, 188.2, 17.2, 76.5, 2850, 200, 320, 84],
    [56, 186.9, 16.6, 76.8, 2750, 205, 305, 78],
    [49, 185.6, 15.9, 77.1, 2700, 205, 295, 76],
    [42, 184.4, 15.3, 77.3, 2650, 210, 280, 75],
    [35, 183.1, 14.8, 77.6, 2600, 210, 275, 72],
    [28, 182.0, 14.2, 77.9, 2580, 212, 270, 71],
    [21, 181.2, 13.7, 78.2, 2550, 215, 265, 69],
    [14, 180.4, 13.2, 78.5, 2520, 215, 258, 68],
    [7, 179.6, 12.8, 78.8, 2500, 218, 255, 66],
    [2, 178.9, 12.4, 79.1, 2480, 220, 250, 65],
  ];

  const bodyCompLogs: BodyCompLog[] = bodyCompPoints.map(
    ([daysAgo, weight, bf, muscle, cal, p, c, f], idx) => ({
      id: `bc-sample-${idx + 1}`,
      entryDate: daysAgoISO(daysAgo),
      bodyWeightLbs: weight,
      bodyFatPct: bf,
      leanBodyMassLbs: calculateLeanBodyMass(weight, bf),
      leanMassOverridden: false,
      muscleMassLbs: muscle,
      caloriesKcal: cal,
      proteinG: p,
      carbsG: c,
      fatsG: f,
      notes: idx === bodyCompPoints.length - 1 ? 'Morning fasted weigh-in, feeling lean and strong.' : '',
      updatedAt: now,
    })
  );

  // Progressive strength logs across 8 weeks
  const workoutLogs: WorkoutLog[] = [
    // Barbell Bench Press progression
    {
      id: 'wl-sample-1',
      exerciseName: 'Barbell Bench Press',
      sessionDate: daysAgoISO(56),
      dayIndex: 0,
      splitLabel: 'Push',
      sets: [
        { id: 's-1', setNumber: 1, weightLbs: 185, reps: 8 },
        { id: 's-2', setNumber: 2, weightLbs: 185, reps: 8 },
        { id: 's-3', setNumber: 3, weightLbs: 185, reps: 7 },
      ],
      notes: 'Controlled pause on chest',
      updatedAt: now,
    },
    {
      id: 'wl-sample-2',
      exerciseName: 'Barbell Bench Press',
      sessionDate: daysAgoISO(42),
      dayIndex: 0,
      splitLabel: 'Push',
      sets: [
        { id: 's-4', setNumber: 1, weightLbs: 195, reps: 8 },
        { id: 's-5', setNumber: 2, weightLbs: 195, reps: 7 },
        { id: 's-6', setNumber: 3, weightLbs: 195, reps: 7 },
      ],
      notes: '',
      updatedAt: now,
    },
    {
      id: 'wl-sample-3',
      exerciseName: 'Barbell Bench Press',
      sessionDate: daysAgoISO(28),
      dayIndex: 0,
      splitLabel: 'Push',
      sets: [
        { id: 's-7', setNumber: 1, weightLbs: 205, reps: 7 },
        { id: 's-8', setNumber: 2, weightLbs: 205, reps: 6 },
        { id: 's-9', setNumber: 3, weightLbs: 205, reps: 6 },
      ],
      notes: 'Moved fast off bottom',
      updatedAt: now,
    },
    {
      id: 'wl-sample-4',
      exerciseName: 'Barbell Bench Press',
      sessionDate: daysAgoISO(14),
      dayIndex: 0,
      splitLabel: 'Push',
      sets: [
        { id: 's-10', setNumber: 1, weightLbs: 210, reps: 7 },
        { id: 's-11', setNumber: 2, weightLbs: 210, reps: 6 },
        { id: 's-12', setNumber: 3, weightLbs: 210, reps: 6 },
      ],
      notes: '',
      updatedAt: now,
    },
    {
      id: 'wl-sample-5',
      exerciseName: 'Barbell Bench Press',
      sessionDate: daysAgoISO(7),
      dayIndex: 0,
      splitLabel: 'Push',
      sets: [
        { id: 's-13', setNumber: 1, weightLbs: 215, reps: 7 },
        { id: 's-14', setNumber: 2, weightLbs: 215, reps: 6 },
        { id: 's-15', setNumber: 3, weightLbs: 215, reps: 5 },
      ],
      notes: 'PR top set while cutting',
      updatedAt: now,
    },
    // Incline Dumbbell Press
    {
      id: 'wl-sample-6',
      exerciseName: 'Incline Dumbbell Press',
      sessionDate: daysAgoISO(7),
      dayIndex: 0,
      splitLabel: 'Push',
      sets: [
        { id: 's-16', setNumber: 1, weightLbs: 75, reps: 10 },
        { id: 's-17', setNumber: 2, weightLbs: 75, reps: 9 },
        { id: 's-18', setNumber: 3, weightLbs: 75, reps: 8 },
      ],
      notes: 'Each hand 75 lbs',
      updatedAt: now,
    },
    // Barbell Back Squat progression
    {
      id: 'wl-sample-7',
      exerciseName: 'Barbell Back Squat',
      sessionDate: daysAgoISO(49),
      dayIndex: 2,
      splitLabel: 'Legs',
      sets: [
        { id: 's-19', setNumber: 1, weightLbs: 245, reps: 6 },
        { id: 's-20', setNumber: 2, weightLbs: 245, reps: 6 },
        { id: 's-21', setNumber: 3, weightLbs: 245, reps: 6 },
      ],
      notes: '',
      updatedAt: now,
    },
    {
      id: 'wl-sample-8',
      exerciseName: 'Barbell Back Squat',
      sessionDate: daysAgoISO(21),
      dayIndex: 2,
      splitLabel: 'Legs',
      sets: [
        { id: 's-22', setNumber: 1, weightLbs: 265, reps: 6 },
        { id: 's-23', setNumber: 2, weightLbs: 265, reps: 6 },
        { id: 's-24', setNumber: 3, weightLbs: 265, reps: 5 },
      ],
      notes: '',
      updatedAt: now,
    },
    {
      id: 'wl-sample-9',
      exerciseName: 'Barbell Back Squat',
      sessionDate: daysAgoISO(5),
      dayIndex: 2,
      splitLabel: 'Legs',
      sets: [
        { id: 's-25', setNumber: 1, weightLbs: 275, reps: 6 },
        { id: 's-26', setNumber: 2, weightLbs: 275, reps: 5 },
        { id: 's-27', setNumber: 3, weightLbs: 275, reps: 5 },
      ],
      notes: 'Strong brace out of the hole',
      updatedAt: now,
    },
    // Pull day exercises
    {
      id: 'wl-sample-10',
      exerciseName: 'Barbell Bent-Over Row',
      sessionDate: daysAgoISO(6),
      dayIndex: 1,
      splitLabel: 'Pull',
      sets: [
        { id: 's-28', setNumber: 1, weightLbs: 175, reps: 8 },
        { id: 's-29', setNumber: 2, weightLbs: 175, reps: 8 },
        { id: 's-30', setNumber: 3, weightLbs: 175, reps: 8 },
      ],
      notes: '',
      updatedAt: now,
    },
    {
      id: 'wl-sample-11',
      exerciseName: 'Weighted Pull-Ups',
      sessionDate: daysAgoISO(6),
      dayIndex: 1,
      splitLabel: 'Pull',
      sets: [
        { id: 's-31', setNumber: 1, weightLbs: 25, reps: 8 },
        { id: 's-32', setNumber: 2, weightLbs: 25, reps: 7 },
        { id: 's-33', setNumber: 3, weightLbs: 25, reps: 7 },
      ],
      notes: '25 lb plate on dip belt',
      updatedAt: now,
    },
  ];

  // Cardio logs (StairMaster & Runs)
  const cardioLogs: CardioLog[] = [
    {
      id: 'cl-sample-1',
      sessionDate: daysAgoISO(27),
      modality: 'StairMaster',
      durationSeconds: 1500, // 25:00
      stairmasterLevel: 9,
      totalSteps: 1620,
      floorsClimbed: 101,
      perceivedIntensity: 'Moderate',
      avgHeartRate: 142,
      maxHeartRate: 158,
      hrZone: 3,
      estimatedCalories: 310,
      notes: 'Steady post-lift conditioning',
      updatedAt: now,
    },
    {
      id: 'cl-sample-2',
      sessionDate: daysAgoISO(20),
      modality: 'Run',
      durationSeconds: 1890, // 31:30
      distanceMiles: 3.5,
      avgPaceSecPerMile: 540, // 9:00 /mi
      inclineOrTerrain: 'Flat Road',
      runIntensityZone: 'Zone 2 Aerobic',
      avgHeartRate: 148,
      maxHeartRate: 162,
      hrZone: 3,
      estimatedCalories: 410,
      notes: 'Smooth cadence, nasal breathing first 2 miles',
      updatedAt: now,
    },
    {
      id: 'cl-sample-3',
      sessionDate: daysAgoISO(13),
      modality: 'StairMaster',
      durationSeconds: 1800, // 30:00
      stairmasterLevel: 10,
      totalSteps: 2040,
      floorsClimbed: 127.5,
      perceivedIntensity: 'High',
      avgHeartRate: 151,
      maxHeartRate: 171,
      hrZone: 3,
      estimatedCalories: 385,
      notes: 'No hands on rails entire session',
      updatedAt: now,
    },
    {
      id: 'cl-sample-4',
      sessionDate: daysAgoISO(9),
      modality: 'Run',
      durationSeconds: 2040, // 34:00
      distanceMiles: 4.0,
      avgPaceSecPerMile: 510, // 8:30 /mi
      inclineOrTerrain: '1% Rolling Hills',
      runIntensityZone: 'Tempo',
      avgHeartRate: 157,
      maxHeartRate: 174,
      hrZone: 4,
      estimatedCalories: 485,
      notes: 'Negative split on final mile',
      updatedAt: now,
    },
    {
      id: 'cl-sample-5',
      sessionDate: daysAgoISO(4),
      modality: 'StairMaster',
      durationSeconds: 1800, // 30:00
      stairmasterLevel: 11,
      totalSteps: 2190,
      floorsClimbed: 137,
      perceivedIntensity: 'High',
      avgHeartRate: 154,
      maxHeartRate: 175,
      hrZone: 4,
      estimatedCalories: 415,
      notes: 'Level 11 felt smoother than last week',
      updatedAt: now,
    },
    {
      id: 'cl-sample-6',
      sessionDate: daysAgoISO(1),
      modality: 'Run',
      durationSeconds: 1530, // 25:30
      distanceMiles: 3.1,
      avgPaceSecPerMile: 494, // 8:14 /mi
      inclineOrTerrain: 'Track / Flat',
      runIntensityZone: 'Threshold',
      avgHeartRate: 161,
      maxHeartRate: 179,
      hrZone: 4,
      estimatedCalories: 390,
      notes: '5K tempo benchmark',
      updatedAt: now,
    },
  ];

  // Progress photos for two check-in dates so comparison works immediately
  const earlyDate = daysAgoISO(70);
  const recentDate = daysAgoISO(2);
  const progressPhotos: ProgressPhoto[] = [
    {
      id: 'pp-sample-1',
      checkinDate: earlyDate,
      poseTag: 'Front',
      storagePath: `sample/${earlyDate}-front.svg`,
      localDataUrl: makeSampleSvgPhoto('Front', earlyDate, 189.4, 17.8, '#38bdf8'),
      bodyWeightLbs: 189.4,
      bodyFatPct: 17.8,
      leanBodyMassLbs: calculateLeanBodyMass(189.4, 17.8),
      muscleMassLbs: 76.2,
      notes: 'Week 1 baseline check-in',
      updatedAt: now,
    },
    {
      id: 'pp-sample-2',
      checkinDate: recentDate,
      poseTag: 'Front',
      storagePath: `sample/${recentDate}-front.svg`,
      localDataUrl: makeSampleSvgPhoto('Front', recentDate, 178.9, 12.4, '#a3e635'),
      bodyWeightLbs: 178.9,
      bodyFatPct: 12.4,
      leanBodyMassLbs: calculateLeanBodyMass(178.9, 12.4),
      muscleMassLbs: 79.1,
      notes: 'Week 10 lean-out check-in',
      updatedAt: now,
    },
  ];

  return {
    splits,
    exercises,
    workoutLogs: workoutLogs.slice().sort((a, b) => b.sessionDate.localeCompare(a.sessionDate)),
    cardioLogs: cardioLogs.slice().sort((a, b) => b.sessionDate.localeCompare(a.sessionDate)),
    bodyCompLogs: bodyCompLogs.slice().sort((a, b) => b.entryDate.localeCompare(a.entryDate)),
    progressPhotos: progressPhotos.slice().sort((a, b) => b.checkinDate.localeCompare(a.checkinDate)),
    settings: { ...DEFAULT_SETTINGS },
    isSampleData: true,
  };
}

export function createEmptyDataset(): TrackerDataState {
  return {
    splits: createDefaultSplits(),
    exercises: createDefaultExercises(),
    workoutLogs: [],
    cardioLogs: [],
    bodyCompLogs: [],
    progressPhotos: [],
    settings: { ...DEFAULT_SETTINGS },
    isSampleData: false,
  };
}

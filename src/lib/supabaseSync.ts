import {
  BodyCompLog,
  CardioLog,
  ExerciseItem,
  ProgressPhoto,
  SyncQueueItem,
  TrackerDataState,
  WorkoutLog,
  WorkoutSplitDay,
} from '@/types/tracker';
import { getSupabaseClient } from '@/lib/supabaseClient';

const PHOTO_BUCKET = 'progress-photos';

function dataUrlToBlob(dataUrl: string): Blob {
  const [header, data] = dataUrl.split(',');
  const mimeMatch = header.match(/data:([^;]+)/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
  if (header.includes(';base64')) {
    const bin = atob(data);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) {
      bytes[i] = bin.charCodeAt(i);
    }
    return new Blob([bytes], { type: mime });
  }
  return new Blob([decodeURIComponent(data)], { type: mime });
}

export async function pushSyncItemToSupabase(
  userId: string,
  item: SyncQueueItem
): Promise<boolean> {
  const supabase = getSupabaseClient();
  if (!supabase) return false;

  if (item.action === 'delete') {
    if (item.entity === 'progress_photos' && item.payload && typeof item.payload === 'object') {
      const storagePath = (item.payload as { storagePath?: string }).storagePath;
      if (storagePath && !storagePath.startsWith('sample/')) {
        await supabase.storage.from(PHOTO_BUCKET).remove([storagePath]);
      }
    }
    const { error } = await supabase
      .from(item.entity)
      .delete()
      .eq('id', item.recordId)
      .eq('user_id', userId);
    return !error;
  }

  switch (item.entity) {
    case 'workout_splits': {
      const s = item.payload as WorkoutSplitDay;
      const { error } = await supabase.from('workout_splits').upsert(
        {
          id: s.id,
          user_id: userId,
          day_index: s.dayIndex,
          day_name: s.dayName,
          split_label: s.splitLabel,
          is_rest_day: s.isRestDay,
          planned_exercises: s.plannedExercises,
          notes: s.notes,
        },
        { onConflict: 'user_id,day_index' }
      );
      return !error;
    }

    case 'exercises': {
      const ex = item.payload as ExerciseItem;
      const { error } = await supabase.from('exercises').upsert(
        {
          id: ex.id,
          user_id: userId,
          name: ex.name,
          muscle_group: ex.muscleGroup,
          default_day_index: ex.defaultDayIndex ?? null,
          notes: ex.notes ?? '',
        },
        { onConflict: 'user_id,name' }
      );
      return !error;
    }

    case 'workout_logs': {
      const w = item.payload as WorkoutLog;
      const { error } = await supabase.from('workout_logs').upsert({
        id: w.id,
        user_id: userId,
        exercise_name: w.exerciseName,
        session_date: w.sessionDate,
        day_index: w.dayIndex,
        split_label: w.splitLabel,
        sets: w.sets,
        notes: w.notes,
      });
      return !error;
    }

    case 'cardio_logs': {
      const c = item.payload as CardioLog;
      const { error } = await supabase.from('cardio_logs').upsert({
        id: c.id,
        user_id: userId,
        session_date: c.sessionDate,
        modality: c.modality,
        duration_seconds: c.durationSeconds,
        stairmaster_level: c.stairmasterLevel ?? null,
        total_steps: c.totalSteps ?? null,
        floors_climbed: c.floorsClimbed ?? null,
        perceived_intensity: c.perceivedIntensity ?? null,
        distance_miles: c.distanceMiles ?? null,
        avg_pace_sec_per_mile: c.avgPaceSecPerMile ?? null,
        incline_or_terrain: c.inclineOrTerrain ?? '',
        run_intensity_zone: c.runIntensityZone ?? '',
        avg_heart_rate: c.avgHeartRate ?? null,
        max_heart_rate: c.maxHeartRate ?? null,
        hr_zone: c.hrZone ?? null,
        estimated_calories: c.estimatedCalories ?? null,
        notes: c.notes,
      });
      return !error;
    }

    case 'body_comp_logs': {
      const b = item.payload as BodyCompLog;
      const { error } = await supabase.from('body_comp_logs').upsert(
        {
          id: b.id,
          user_id: userId,
          entry_date: b.entryDate,
          body_weight_lbs: b.bodyWeightLbs,
          body_fat_pct: b.bodyFatPct ?? null,
          lean_body_mass_lbs: b.leanBodyMassLbs ?? null,
          lean_mass_overridden: b.leanMassOverridden,
          muscle_mass_lbs: b.muscleMassLbs ?? null,
          calories_kcal: b.caloriesKcal ?? null,
          protein_g: b.proteinG ?? null,
          carbs_g: b.carbsG ?? null,
          fats_g: b.fatsG ?? null,
          notes: b.notes,
        },
        { onConflict: 'user_id,entry_date' }
      );
      return !error;
    }

    case 'progress_photos': {
      const p = item.payload as ProgressPhoto;
      let storagePath = p.storagePath;
      if (p.localDataUrl && !storagePath.startsWith(`${userId}/`)) {
        const ext = p.localDataUrl.includes('image/png') ? 'png' : 'jpg';
        storagePath = `${userId}/${p.checkinDate}-${p.id}.${ext}`;
      }
      if (p.localDataUrl && !p.localDataUrl.startsWith('data:image/svg+xml')) {
        const blob = dataUrlToBlob(p.localDataUrl);
        await supabase.storage
          .from(PHOTO_BUCKET)
          .upload(storagePath, blob, { upsert: true, contentType: blob.type });
      }
      const { error } = await supabase.from('progress_photos').upsert({
        id: p.id,
        user_id: userId,
        checkin_date: p.checkinDate,
        pose_tag: p.poseTag,
        storage_path: storagePath,
        body_weight_lbs: p.bodyWeightLbs ?? null,
        body_fat_pct: p.bodyFatPct ?? null,
        lean_body_mass_lbs: p.leanBodyMassLbs ?? null,
        muscle_mass_lbs: p.muscleMassLbs ?? null,
        notes: p.notes,
      });
      return !error;
    }
  }
}

export async function pullStateFromSupabase(
  userId: string,
  currentState: TrackerDataState
): Promise<TrackerDataState | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;

  const [splitsRes, exRes, workoutRes, cardioRes, bodyRes, photoRes] = await Promise.all([
    supabase.from('workout_splits').select('*').eq('user_id', userId).order('day_index'),
    supabase.from('exercises').select('*').eq('user_id', userId).order('name'),
    supabase.from('workout_logs').select('*').eq('user_id', userId).order('session_date', { ascending: false }),
    supabase.from('cardio_logs').select('*').eq('user_id', userId).order('session_date', { ascending: false }),
    supabase.from('body_comp_logs').select('*').eq('user_id', userId).order('entry_date', { ascending: false }),
    supabase.from('progress_photos').select('*').eq('user_id', userId).order('checkin_date', { ascending: false }),
  ]);

  if (
    splitsRes.error ||
    exRes.error ||
    workoutRes.error ||
    cardioRes.error ||
    bodyRes.error ||
    photoRes.error
  ) {
    return null;
  }

  const remoteSplits: WorkoutSplitDay[] = (splitsRes.data || []).map((r) => ({
    id: r.id,
    dayIndex: r.day_index,
    dayName: r.day_name,
    splitLabel: r.split_label,
    isRestDay: r.is_rest_day,
    plannedExercises: Array.isArray(r.planned_exercises) ? r.planned_exercises : [],
    notes: r.notes || '',
    updatedAt: r.updated_at,
  }));

  const remoteExercises: ExerciseItem[] = (exRes.data || []).map((r) => ({
    id: r.id,
    name: r.name,
    muscleGroup: r.muscle_group,
    defaultDayIndex: r.default_day_index ?? undefined,
    notes: r.notes || '',
    updatedAt: r.updated_at,
  }));

  const remoteWorkouts: WorkoutLog[] = (workoutRes.data || []).map((r) => ({
    id: r.id,
    exerciseId: r.exercise_id ?? undefined,
    exerciseName: r.exercise_name,
    sessionDate: r.session_date,
    dayIndex: r.day_index,
    splitLabel: r.split_label || '',
    sets: Array.isArray(r.sets) ? r.sets : [],
    notes: r.notes || '',
    updatedAt: r.updated_at,
  }));

  const remoteCardio: CardioLog[] = (cardioRes.data || []).map((r) => ({
    id: r.id,
    sessionDate: r.session_date,
    modality: r.modality,
    durationSeconds: r.duration_seconds,
    stairmasterLevel: r.stairmaster_level !== null ? Number(r.stairmaster_level) : undefined,
    totalSteps: r.total_steps ?? undefined,
    floorsClimbed: r.floors_climbed !== null ? Number(r.floors_climbed) : undefined,
    perceivedIntensity: r.perceived_intensity ?? undefined,
    distanceMiles: r.distance_miles !== null ? Number(r.distance_miles) : undefined,
    avgPaceSecPerMile: r.avg_pace_sec_per_mile ?? undefined,
    inclineOrTerrain: r.incline_or_terrain || undefined,
    runIntensityZone: r.run_intensity_zone || undefined,
    avgHeartRate: r.avg_heart_rate ?? undefined,
    maxHeartRate: r.max_heart_rate ?? undefined,
    hrZone: r.hr_zone ?? undefined,
    estimatedCalories: r.estimated_calories ?? undefined,
    notes: r.notes || '',
    updatedAt: r.updated_at,
  }));

  const remoteBody: BodyCompLog[] = (bodyRes.data || []).map((r) => ({
    id: r.id,
    entryDate: r.entry_date,
    bodyWeightLbs: Number(r.body_weight_lbs),
    bodyFatPct: r.body_fat_pct !== null ? Number(r.body_fat_pct) : undefined,
    leanBodyMassLbs: r.lean_body_mass_lbs !== null ? Number(r.lean_body_mass_lbs) : undefined,
    leanMassOverridden: Boolean(r.lean_mass_overridden),
    muscleMassLbs: r.muscle_mass_lbs !== null ? Number(r.muscle_mass_lbs) : undefined,
    caloriesKcal: r.calories_kcal ?? undefined,
    proteinG: r.protein_g !== null ? Number(r.protein_g) : undefined,
    carbsG: r.carbs_g !== null ? Number(r.carbs_g) : undefined,
    fatsG: r.fats_g !== null ? Number(r.fats_g) : undefined,
    notes: r.notes || '',
    updatedAt: r.updated_at,
  }));

  const localPhotoMap = new Map(currentState.progressPhotos.map((p) => [p.id, p]));
  const remotePhotos: ProgressPhoto[] = await Promise.all(
    (photoRes.data || []).map(async (r) => {
      let signedUrl: string | undefined;
      if (r.storage_path && !r.storage_path.startsWith('sample/')) {
        const { data } = await supabase.storage
          .from(PHOTO_BUCKET)
          .createSignedUrl(r.storage_path, 3600 * 24);
        signedUrl = data?.signedUrl;
      }
      const existingLocal = localPhotoMap.get(r.id);
      return {
        id: r.id,
        checkinDate: r.checkin_date,
        poseTag: r.pose_tag,
        storagePath: r.storage_path,
        localDataUrl: existingLocal?.localDataUrl,
        signedUrl,
        bodyWeightLbs: r.body_weight_lbs !== null ? Number(r.body_weight_lbs) : undefined,
        bodyFatPct: r.body_fat_pct !== null ? Number(r.body_fat_pct) : undefined,
        leanBodyMassLbs: r.lean_body_mass_lbs !== null ? Number(r.lean_body_mass_lbs) : undefined,
        muscleMassLbs: r.muscle_mass_lbs !== null ? Number(r.muscle_mass_lbs) : undefined,
        notes: r.notes || '',
        updatedAt: r.updated_at,
      };
    })
  );

  // If the remote account is completely empty on first sign-in, push non-sample local data or keep local splits
  const hasAnyRemote =
    remoteSplits.length > 0 ||
    remoteWorkouts.length > 0 ||
    remoteCardio.length > 0 ||
    remoteBody.length > 0 ||
    remotePhotos.length > 0;

  if (!hasAnyRemote) {
    return currentState;
  }

  return {
    splits: remoteSplits.length === 7 ? remoteSplits : currentState.splits,
    exercises: remoteExercises.length > 0 ? remoteExercises : currentState.exercises,
    workoutLogs: remoteWorkouts,
    cardioLogs: remoteCardio,
    bodyCompLogs: remoteBody,
    progressPhotos: remotePhotos,
    settings: currentState.settings,
    isSampleData: false,
  };
}

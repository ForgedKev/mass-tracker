import { DistanceUnit, TimeframeFilter, WorkoutSet } from '@/types/tracker';

const KM_PER_MILE = 1.60934;

export function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function daysAgoISO(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getMondayDayIndex(dateStr?: string): number {
  const d = dateStr ? new Date(`${dateStr}T12:00:00`) : new Date();
  const jsDay = d.getDay(); // 0 = Sun, 1 = Mon .. 6 = Sat
  return jsDay === 0 ? 6 : jsDay - 1;
}

export function formatShortDate(dateStr: string): string {
  if (!dateStr) return '';
  const d = new Date(`${dateStr}T12:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function formatFullDate(dateStr: string): string {
  if (!dateStr) return '';
  const d = new Date(`${dateStr}T12:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function getWeekStartISO(dateStr: string): string {
  const d = new Date(`${dateStr}T12:00:00`);
  const dayIdx = getMondayDayIndex(dateStr);
  d.setDate(d.getDate() - dayIdx);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function filterDateByTimeframe(dateStr: string, timeframe: TimeframeFilter): boolean {
  if (timeframe === 'all') return true;
  const days = timeframe === '4w' ? 28 : timeframe === '3m' ? 90 : 180;
  return dateStr >= daysAgoISO(days);
}

// Weight & Body Composition
export function calculateLeanBodyMass(weightLbs: number, bodyFatPct?: number): number | undefined {
  if (!Number.isFinite(weightLbs) || weightLbs <= 0) return undefined;
  if (bodyFatPct === undefined || !Number.isFinite(bodyFatPct) || bodyFatPct < 0 || bodyFatPct > 70) {
    return undefined;
  }
  return Math.round(weightLbs * (1 - bodyFatPct / 100) * 10) / 10;
}

// Strength calculations
export function estimate1RM(weightLbs: number, reps: number): number {
  if (weightLbs <= 0 || reps <= 0) return 0;
  if (reps === 1) return Math.round(weightLbs * 10) / 10;
  return Math.round(weightLbs * (1 + reps / 30) * 10) / 10;
}

export function getTopSet(sets: WorkoutSet[]): WorkoutSet | undefined {
  if (!sets.length) return undefined;
  return sets.reduce((best, curr) => {
    const currScore = estimate1RM(curr.weightLbs, curr.reps);
    const bestScore = estimate1RM(best.weightLbs, best.reps);
    if (currScore > bestScore) return curr;
    if (currScore === bestScore && curr.weightLbs > best.weightLbs) return curr;
    return best;
  }, sets[0]);
}

export function calculateSessionVolume(sets: WorkoutSet[]): number {
  return Math.round(sets.reduce((sum, s) => sum + s.weightLbs * s.reps, 0));
}

// Distance & Pace conversions
export function milesToKm(miles: number): number {
  return Math.round(miles * KM_PER_MILE * 100) / 100;
}

export function kmToMiles(km: number): number {
  return Math.round((km / KM_PER_MILE) * 1000) / 1000;
}

export function formatDistance(miles: number | undefined, unit: DistanceUnit): string {
  if (miles === undefined || !Number.isFinite(miles)) return '—';
  const val = unit === 'km' ? milesToKm(miles) : Math.round(miles * 100) / 100;
  return `${val} ${unit}`;
}

export function convertDistanceForDisplay(miles: number | undefined, unit: DistanceUnit): number | undefined {
  if (miles === undefined || !Number.isFinite(miles)) return undefined;
  return unit === 'km' ? milesToKm(miles) : Math.round(miles * 100) / 100;
}

export function calculatePaceSecPerMile(durationSeconds: number, distanceMiles: number): number | undefined {
  if (durationSeconds <= 0 || distanceMiles <= 0) return undefined;
  return Math.round(durationSeconds / distanceMiles);
}

export function formatPace(secPerMile: number | undefined, unit: DistanceUnit): string {
  if (!secPerMile || !Number.isFinite(secPerMile) || secPerMile <= 0) return '—';
  const secPerUnit = unit === 'km' ? Math.round(secPerMile / KM_PER_MILE) : Math.round(secPerMile);
  const mins = Math.floor(secPerUnit / 60);
  const secs = secPerUnit % 60;
  return `${mins}:${String(secs).padStart(2, '0')} /${unit}`;
}

export function formatDuration(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) return '0:00';
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = Math.floor(totalSeconds % 60);
  if (hrs > 0) {
    return `${hrs}h ${String(mins).padStart(2, '0')}m`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

// Heart Rate Zones (1-5)
export function calculateHrZone(
  avgHeartRate: number | undefined,
  maxHeartRate = 190
): 1 | 2 | 3 | 4 | 5 | undefined {
  if (!avgHeartRate || avgHeartRate <= 0 || maxHeartRate <= 0) return undefined;
  const pct = (avgHeartRate / maxHeartRate) * 100;
  if (pct < 60) return 1;
  if (pct < 70) return 2;
  if (pct < 80) return 3;
  if (pct < 90) return 4;
  return 5;
}

export function getHrZoneMeta(zone: 1 | 2 | 3 | 4 | 5): {
  label: string;
  badgeClass: string;
  description: string;
} {
  switch (zone) {
    case 1:
      return {
        label: 'Zone 1',
        badgeClass: 'bg-sky-500/15 text-sky-400 border-sky-500/40 light-zone-1',
        description: 'Recovery (<60% HRmax)',
      };
    case 2:
      return {
        label: 'Zone 2',
        badgeClass: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/40',
        description: 'Aerobic Base (60–70%)',
      };
    case 3:
      return {
        label: 'Zone 3',
        badgeClass: 'bg-amber-500/15 text-amber-400 border-amber-500/40',
        description: 'Tempo (70–80%)',
      };
    case 4:
      return {
        label: 'Zone 4',
        badgeClass: 'bg-orange-500/15 text-orange-400 border-orange-500/40',
        description: 'Threshold (80–90%)',
      };
    case 5:
      return {
        label: 'Zone 5',
        badgeClass: 'bg-rose-500/15 text-rose-400 border-rose-500/40',
        description: 'VO2 Max (90%+)',
      };
  }
}

export function formatDelta(val: number | undefined, unit = '', decimals = 1): string {
  if (val === undefined || !Number.isFinite(val)) return '—';
  const rounded = Number(val.toFixed(decimals));
  const prefix = rounded > 0 ? '+' : '';
  return `${prefix}${rounded}${unit ? ` ${unit}` : ''}`;
}

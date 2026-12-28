'use client';

import React, { useMemo, useState } from 'react';
import {
  Activity,
  Edit3,
  Flame,
  Footprints,
  HeartPulse,
  Plus,
  Timer,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { useTracker } from '@/context/TrackerContext';
import { CardioLog, CardioModality, PerceivedIntensity } from '@/types/tracker';
import {
  calculateHrZone,
  calculatePaceSecPerMile,
  convertDistanceForDisplay,
  createId,
  formatDelta,
  formatDistance,
  formatDuration,
  formatFullDate,
  formatPace,
  getHrZoneMeta,
  kmToMiles,
  todayISO,
} from '@/lib/calculations';

const PERCEIVED_LEVELS: PerceivedIntensity[] = ['Low', 'Moderate', 'High', 'HIIT'];
const RUN_ZONES = ['Recovery', 'Zone 2 Aerobic', 'Tempo', 'Threshold', 'Intervals / VO2'];

export function CardioTab() {
  const {
    state,
    upsertCardioLog,
    deleteCardioLog,
    requestConfirm,
    showToast,
  } = useTracker();

  const unit = state.settings.distanceUnit;
  const maxHrSetting = state.settings.maxHeartRate;

  const [editingId, setEditingId] = useState<string | null>(null);
  const [modality, setModality] = useState<CardioModality>('StairMaster');
  const [sessionDate, setSessionDate] = useState<string>(() => todayISO());
  const [durationMins, setDurationMins] = useState<string>('30');
  const [durationSecs, setDurationSecs] = useState<string>('0');

  // StairMaster state
  const [stairLevel, setStairLevel] = useState<string>('10');
  const [totalSteps, setTotalSteps] = useState<string>('2100');
  const [floorsClimbed, setFloorsClimbed] = useState<string>('131');
  const [perceivedIntensity, setPerceivedIntensity] = useState<PerceivedIntensity>('High');

  // Run state
  const [distanceInput, setDistanceInput] = useState<string>('3.5');
  const [manualPaceInput, setManualPaceInput] = useState<string>('');
  const [inclineTerrain, setInclineTerrain] = useState<string>('Flat Road');
  const [runIntensityZone, setRunIntensityZone] = useState<string>('Zone 2 Aerobic');

  // HR & Calories
  const [avgHr, setAvgHr] = useState<string>('152');
  const [maxHr, setMaxHr] = useState<string>('171');
  const [calories, setCalories] = useState<string>('380');
  const [notes, setNotes] = useState<string>('');

  // History filter
  const [historyFilter, setHistoryFilter] = useState<'All' | CardioModality>('All');

  const totalDurationSeconds = useMemo(() => {
    const m = Math.max(0, parseInt(durationMins || '0', 10) || 0);
    const s = Math.max(0, Math.min(59, parseInt(durationSecs || '0', 10) || 0));
    return m * 60 + s;
  }, [durationMins, durationSecs]);

  const distanceMilesComputed = useMemo(() => {
    const val = parseFloat(distanceInput);
    if (!Number.isFinite(val) || val <= 0) return undefined;
    return unit === 'km' ? kmToMiles(val) : val;
  }, [distanceInput, unit]);

  const autoPaceSecPerMile = useMemo(() => {
    if (manualPaceInput.trim()) {
      const parts = manualPaceInput.trim().split(':');
      if (parts.length === 2) {
        const pm = parseInt(parts[0], 10);
        const ps = parseInt(parts[1], 10);
        if (Number.isFinite(pm) && Number.isFinite(ps)) {
          const perUnit = pm * 60 + ps;
          return unit === 'km' ? Math.round(perUnit * 1.60934) : perUnit;
        }
      }
    }
    if (!distanceMilesComputed || totalDurationSeconds <= 0) return undefined;
    return calculatePaceSecPerMile(totalDurationSeconds, distanceMilesComputed);
  }, [manualPaceInput, distanceMilesComputed, totalDurationSeconds, unit]);

  const liveAvgHr = parseInt(avgHr, 10);
  const liveHrZone = calculateHrZone(
    Number.isFinite(liveAvgHr) ? liveAvgHr : undefined,
    maxHrSetting
  );

  // Previous session of the selected modality for live comparison
  const sameModalityLogs = useMemo(
    () => state.cardioLogs.filter((c) => c.modality === modality),
    [state.cardioLogs, modality]
  );

  const lastSameSession = useMemo(() => {
    if (editingId) {
      return sameModalityLogs.find((c) => c.id !== editingId);
    }
    return sameModalityLogs[0];
  }, [sameModalityLogs, editingId]);

  const resetForm = () => {
    setEditingId(null);
    setSessionDate(todayISO());
    setDurationMins('30');
    setDurationSecs('0');
    setStairLevel('10');
    setTotalSteps('2100');
    setFloorsClimbed('131');
    setPerceivedIntensity('High');
    setDistanceInput('3.5');
    setManualPaceInput('');
    setInclineTerrain('Flat Road');
    setRunIntensityZone('Zone 2 Aerobic');
    setAvgHr('');
    setMaxHr('');
    setCalories('');
    setNotes('');
  };

  const handleLoadForEdit = (log: CardioLog) => {
    setEditingId(log.id);
    setModality(log.modality);
    setSessionDate(log.sessionDate);
    setDurationMins(String(Math.floor(log.durationSeconds / 60)));
    setDurationSecs(String(log.durationSeconds % 60));
    setStairLevel(log.stairmasterLevel !== undefined ? String(log.stairmasterLevel) : '');
    setTotalSteps(log.totalSteps !== undefined ? String(log.totalSteps) : '');
    setFloorsClimbed(log.floorsClimbed !== undefined ? String(log.floorsClimbed) : '');
    setPerceivedIntensity(log.perceivedIntensity || 'Moderate');

    const dispDist = convertDistanceForDisplay(log.distanceMiles, unit);
    setDistanceInput(dispDist !== undefined ? String(dispDist) : '');
    setManualPaceInput('');
    setInclineTerrain(log.inclineOrTerrain || '');
    setRunIntensityZone(log.runIntensityZone || 'Zone 2 Aerobic');
    setAvgHr(log.avgHeartRate !== undefined ? String(log.avgHeartRate) : '');
    setMaxHr(log.maxHeartRate !== undefined ? String(log.maxHeartRate) : '');
    setCalories(log.estimatedCalories !== undefined ? String(log.estimatedCalories) : '');
    setNotes(log.notes || '');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (totalDurationSeconds <= 0) {
      showToast('Enter a session duration greater than 0 seconds.');
      return;
    }

    const avgHrVal = avgHr.trim() ? parseInt(avgHr, 10) : undefined;
    const maxHrVal = maxHr.trim() ? parseInt(maxHr, 10) : undefined;
    const calVal = calories.trim() ? parseInt(calories, 10) : undefined;

    const entry: CardioLog = {
      id: editingId || createId(),
      sessionDate,
      modality,
      durationSeconds: totalDurationSeconds,
      avgHeartRate: avgHrVal,
      maxHeartRate: maxHrVal,
      hrZone: calculateHrZone(avgHrVal, maxHrSetting),
      estimatedCalories: calVal,
      notes: notes.trim(),
      updatedAt: new Date().toISOString(),
    };

    if (modality === 'StairMaster') {
      entry.stairmasterLevel = stairLevel.trim() ? parseFloat(stairLevel) : undefined;
      entry.totalSteps = totalSteps.trim() ? parseInt(totalSteps, 10) : undefined;
      entry.floorsClimbed = floorsClimbed.trim() ? parseFloat(floorsClimbed) : undefined;
      entry.perceivedIntensity = perceivedIntensity;
    } else {
      entry.distanceMiles = distanceMilesComputed;
      entry.avgPaceSecPerMile = autoPaceSecPerMile;
      entry.inclineOrTerrain = inclineTerrain.trim();
      entry.runIntensityZone = runIntensityZone;
    }

    upsertCardioLog(entry);
    showToast(
      editingId
        ? `Updated ${modality} session on ${formatFullDate(sessionDate)}.`
        : `Logged ${modality} session (${formatDuration(totalDurationSeconds)}).`
    );
    resetForm();
  };

  const filteredLogs = useMemo(() => {
    if (historyFilter === 'All') return state.cardioLogs;
    return state.cardioLogs.filter((c) => c.modality === historyFilter);
  }, [state.cardioLogs, historyFilter]);

  return (
    <div className="space-y-6">
      {/* Modality Switcher & Logger Form */}
      <section className="rounded-2xl border border-strong bg-surface p-4 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-primary sm:text-xl">
              {editingId ? `Edit ${modality} Session` : 'Log Cardio Session'}
            </h2>
            <p className="text-xs text-muted">
              Track StairMaster climb metrics, Run pace &amp; terrain, and automated HR zones.
            </p>
          </div>

          {/* Modality Switcher */}
          <div className="grid grid-cols-2 gap-2 rounded-xl border border-strong bg-elevated p-1 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setModality('StairMaster')}
              className={`touch-target inline-flex items-center justify-center gap-2 rounded-lg px-4 text-sm font-extrabold transition-colors ${
                modality === 'StairMaster'
                  ? 'accent-btn shadow-sm'
                  : 'text-secondary hover:text-primary'
              }`}
            >
              <TrendingUp className="h-4 w-4" />
              StairMaster
            </button>
            <button
              type="button"
              onClick={() => setModality('Run')}
              className={`touch-target inline-flex items-center justify-center gap-2 rounded-lg px-4 text-sm font-extrabold transition-colors ${
                modality === 'Run'
                  ? 'accent-btn shadow-sm'
                  : 'text-secondary hover:text-primary'
              }`}
            >
              <Footprints className="h-4 w-4" />
              Run
            </button>
          </div>
        </div>

        {/* Last Session Benchmark Comparison */}
        {lastSameSession && (
          <div className="mt-4 rounded-xl border border-subtle bg-elevated/70 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wider secondary-text">
                Last {modality} Session ({formatFullDate(lastSameSession.sessionDate)})
              </span>
              {lastSameSession.hrZone && (
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                    getHrZoneMeta(lastSameSession.hrZone).badgeClass
                  }`}
                >
                  {getHrZoneMeta(lastSameSession.hrZone).label}
                </span>
              )}
            </div>
            <div className="mt-2 flex flex-wrap gap-3 text-xs font-semibold text-secondary tabular-nums">
              <span>Duration: {formatDuration(lastSameSession.durationSeconds)}</span>
              {modality === 'StairMaster' ? (
                <>
                  {lastSameSession.stairmasterLevel !== undefined && (
                    <span>Level {lastSameSession.stairmasterLevel}</span>
                  )}
                  {lastSameSession.floorsClimbed !== undefined && (
                    <span>{lastSameSession.floorsClimbed} floors</span>
                  )}
                  {lastSameSession.totalSteps !== undefined && (
                    <span>{lastSameSession.totalSteps} steps</span>
                  )}
                </>
              ) : (
                <>
                  <span>Distance: {formatDistance(lastSameSession.distanceMiles, unit)}</span>
                  <span>Pace: {formatPace(lastSameSession.avgPaceSecPerMile, unit)}</span>
                </>
              )}
              {lastSameSession.avgHeartRate !== undefined && (
                <span>Avg HR: {lastSameSession.avgHeartRate} bpm</span>
              )}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          {/* Date & Duration */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="cardio-date" className="mb-1.5 block text-xs font-bold text-muted">
                Session Date
              </label>
              <input
                id="cardio-date"
                type="date"
                required
                value={sessionDate}
                onChange={(e) => setSessionDate(e.target.value)}
                className="touch-target w-full rounded-xl border px-3 text-sm font-bold"
              />
            </div>

            <div>
              <label htmlFor="cardio-mins" className="mb-1.5 block text-xs font-bold text-muted">
                Duration — Minutes
              </label>
              <input
                id="cardio-mins"
                type="number"
                inputMode="numeric"
                min={0}
                required
                value={durationMins}
                onChange={(e) => setDurationMins(e.target.value)}
                className="touch-target w-full rounded-xl border px-3 text-base font-bold tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="cardio-secs" className="mb-1.5 block text-xs font-bold text-muted">
                Duration — Seconds
              </label>
              <input
                id="cardio-secs"
                type="number"
                inputMode="numeric"
                min={0}
                max={59}
                value={durationSecs}
                onChange={(e) => setDurationSecs(e.target.value)}
                className="touch-target w-full rounded-xl border px-3 text-base font-bold tabular-nums"
              />
            </div>
          </div>

          {/* Modality-Specific Fields */}
          {modality === 'StairMaster' ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
              <div>
                <label htmlFor="sm-level" className="mb-1.5 block text-xs font-bold text-muted">
                  Level / Speed (1–20)
                </label>
                <input
                  id="sm-level"
                  type="number"
                  inputMode="decimal"
                  min={1}
                  max={25}
                  step="0.5"
                  value={stairLevel}
                  onChange={(e) => setStairLevel(e.target.value)}
                  className="touch-target w-full rounded-xl border px-3 text-base font-bold tabular-nums"
                />
              </div>

              <div>
                <label htmlFor="sm-floors" className="mb-1.5 block text-xs font-bold text-muted">
                  Floors Climbed
                </label>
                <input
                  id="sm-floors"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="0.5"
                  value={floorsClimbed}
                  onChange={(e) => {
                    setFloorsClimbed(e.target.value);
                    const f = parseFloat(e.target.value);
                    if (Number.isFinite(f)) {
                      setTotalSteps(String(Math.round(f * 16)));
                    }
                  }}
                  className="touch-target w-full rounded-xl border px-3 text-base font-bold tabular-nums"
                />
              </div>

              <div>
                <label htmlFor="sm-steps" className="mb-1.5 block text-xs font-bold text-muted">
                  Total Steps
                </label>
                <input
                  id="sm-steps"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={totalSteps}
                  onChange={(e) => setTotalSteps(e.target.value)}
                  className="touch-target w-full rounded-xl border px-3 text-base font-bold tabular-nums"
                />
              </div>

              <div>
                <label htmlFor="sm-intensity" className="mb-1.5 block text-xs font-bold text-muted">
                  Perceived Intensity
                </label>
                <select
                  id="sm-intensity"
                  value={perceivedIntensity}
                  onChange={(e) => setPerceivedIntensity(e.target.value as PerceivedIntensity)}
                  className="touch-target w-full rounded-xl border px-3 text-sm font-bold"
                >
                  {PERCEIVED_LEVELS.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {lvl}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
              <div>
                <label htmlFor="run-dist" className="mb-1.5 block text-xs font-bold text-muted">
                  Distance ({unit})
                </label>
                <input
                  id="run-dist"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="0.01"
                  value={distanceInput}
                  onChange={(e) => setDistanceInput(e.target.value)}
                  className="touch-target w-full rounded-xl border px-3 text-base font-bold tabular-nums"
                />
              </div>

              <div>
                <label htmlFor="run-pace" className="mb-1.5 block text-xs font-bold text-muted">
                  Avg Pace ({unit === 'km' ? 'min/km' : 'min/mile'})
                </label>
                <input
                  id="run-pace"
                  type="text"
                  placeholder={
                    autoPaceSecPerMile
                      ? formatPace(autoPaceSecPerMile, unit)
                      : 'Auto (or mm:ss)'
                  }
                  value={manualPaceInput}
                  onChange={(e) => setManualPaceInput(e.target.value)}
                  className="touch-target w-full rounded-xl border px-3 text-sm font-bold tabular-nums"
                />
                {autoPaceSecPerMile && !manualPaceInput && (
                  <p className="mt-1 text-[11px] font-semibold secondary-text">
                    Auto-calculated: {formatPace(autoPaceSecPerMile, unit)}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="run-terrain" className="mb-1.5 block text-xs font-bold text-muted">
                  Incline / Terrain
                </label>
                <input
                  id="run-terrain"
                  type="text"
                  placeholder="e.g. Flat Road, 2% Treadmill"
                  value={inclineTerrain}
                  onChange={(e) => setInclineTerrain(e.target.value)}
                  className="touch-target w-full rounded-xl border px-3 text-sm font-semibold"
                />
              </div>

              <div>
                <label htmlFor="run-zone" className="mb-1.5 block text-xs font-bold text-muted">
                  Intensity Zone
                </label>
                <select
                  id="run-zone"
                  value={runIntensityZone}
                  onChange={(e) => setRunIntensityZone(e.target.value)}
                  className="touch-target w-full rounded-xl border px-3 text-sm font-bold"
                >
                  {RUN_ZONES.map((z) => (
                    <option key={z} value={z}>
                      {z}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* Heart Rate & Calories */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="cardio-avg-hr" className="text-xs font-bold text-muted">
                  Average Heart Rate (bpm)
                </label>
                {liveHrZone && (
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${
                      getHrZoneMeta(liveHrZone).badgeClass
                    }`}
                  >
                    {getHrZoneMeta(liveHrZone).label}
                  </span>
                )}
              </div>
              <input
                id="cardio-avg-hr"
                type="number"
                inputMode="numeric"
                min={40}
                max={230}
                placeholder="150"
                value={avgHr}
                onChange={(e) => setAvgHr(e.target.value)}
                className="touch-target w-full rounded-xl border px-3 text-base font-bold tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="cardio-max-hr" className="mb-1.5 block text-xs font-bold text-muted">
                Peak / Max Heart Rate (bpm)
              </label>
              <input
                id="cardio-max-hr"
                type="number"
                inputMode="numeric"
                min={40}
                max={240}
                placeholder="172"
                value={maxHr}
                onChange={(e) => setMaxHr(e.target.value)}
                className="touch-target w-full rounded-xl border px-3 text-base font-bold tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="cardio-cals" className="mb-1.5 block text-xs font-bold text-muted">
                Estimated Calories Burned (kcal)
              </label>
              <input
                id="cardio-cals"
                type="number"
                inputMode="numeric"
                min={0}
                placeholder="380"
                value={calories}
                onChange={(e) => setCalories(e.target.value)}
                className="touch-target w-full rounded-xl border px-3 text-base font-bold tabular-nums"
              />
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional session notes (breathing, cadence, incline splits)..."
              className="touch-target flex-1 rounded-xl border px-3 text-sm"
            />
            <div className="flex gap-2">
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="touch-target rounded-xl border border-strong bg-elevated px-4 text-sm font-bold text-secondary"
                >
                  Cancel Edit
                </button>
              )}
              <button
                type="submit"
                className="touch-target inline-flex flex-1 items-center justify-center gap-2 rounded-xl accent-btn px-6 text-sm font-extrabold shadow-sm sm:flex-initial"
              >
                <Plus className="h-4 w-4" />
                {editingId ? 'Update Cardio Session' : `Log ${modality} Session`}
              </button>
            </div>
          </div>
        </form>
      </section>

      {/* Cardio History & Comparison Log */}
      <section className="rounded-2xl border border-strong bg-surface p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Activity className="h-5 w-5 accent-text" />
            <h2 className="text-lg font-extrabold text-primary">
              Cardio History ({filteredLogs.length})
            </h2>
          </div>

          <div className="flex gap-1.5">
            {(['All', 'StairMaster', 'Run'] as const).map((filter) => (
              <button
                key={filter}
                type="button"
                onClick={() => setHistoryFilter(filter)}
                className={`touch-target rounded-xl border px-3.5 text-xs font-bold ${
                  historyFilter === filter
                    ? 'accent-btn border-transparent'
                    : 'border-strong bg-elevated text-secondary hover:text-primary'
                }`}
              >
                {filter}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 space-y-3">
          {filteredLogs.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted">
              No cardio sessions logged yet for this filter.
            </p>
          ) : (
            filteredLogs.map((log) => {
              // Find previous session of the same modality older than or after this index
              const sameType = state.cardioLogs.filter((c) => c.modality === log.modality);
              const idx = sameType.findIndex((c) => c.id === log.id);
              const prevSame = idx >= 0 && idx + 1 < sameType.length ? sameType[idx + 1] : undefined;
              const hrMeta = log.hrZone ? getHrZoneMeta(log.hrZone) : null;

              return (
                <div
                  key={log.id}
                  className="rounded-xl border border-subtle bg-elevated/60 p-4 space-y-2.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-lg px-2.5 py-1 text-xs font-extrabold ${
                          log.modality === 'StairMaster'
                            ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                            : 'bg-sky-500/15 text-sky-400 border border-sky-500/30'
                        }`}
                      >
                        {log.modality}
                      </span>
                      <span className="text-sm font-extrabold text-primary">
                        {formatFullDate(log.sessionDate)}
                      </span>
                      {hrMeta && (
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${hrMeta.badgeClass}`}
                        >
                          {hrMeta.label} • {hrMeta.description}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleLoadForEdit(log)}
                        className="touch-target inline-flex items-center gap-1 rounded-xl border border-strong bg-surface px-3 text-xs font-bold text-primary"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          requestConfirm({
                            title: `Delete ${log.modality} Session?`,
                            message: `Permanently remove the ${formatDuration(
                              log.durationSeconds
                            )} ${log.modality} session from ${formatFullDate(log.sessionDate)}?`,
                            onConfirm: () => deleteCardioLog(log.id),
                          })
                        }
                        aria-label={`Delete ${log.modality} session from ${log.sessionDate}`}
                        className="touch-target flex w-11 items-center justify-center rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-400 hover:bg-rose-500/20"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Metrics Grid */}
                  <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                    <div className="rounded-lg border border-subtle bg-surface p-2.5">
                      <div className="flex items-center gap-1 text-muted">
                        <Timer className="h-3.5 w-3.5" /> Duration
                      </div>
                      <div className="mt-1 text-sm font-extrabold text-primary tabular-nums">
                        {formatDuration(log.durationSeconds)}
                      </div>
                    </div>

                    {log.modality === 'StairMaster' ? (
                      <div className="rounded-lg border border-subtle bg-surface p-2.5">
                        <div className="text-muted">Level &amp; Climb</div>
                        <div className="mt-1 text-sm font-extrabold text-primary tabular-nums">
                          {log.stairmasterLevel ? `Lvl ${log.stairmasterLevel}` : '—'}
                          {log.floorsClimbed ? ` • ${log.floorsClimbed} fl` : ''}
                        </div>
                        <div className="text-[11px] text-muted">
                          {log.totalSteps ? `${log.totalSteps} steps` : ''}{' '}
                          {log.perceivedIntensity ? `(${log.perceivedIntensity})` : ''}
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-lg border border-subtle bg-surface p-2.5">
                        <div className="text-muted">Distance &amp; Pace</div>
                        <div className="mt-1 text-sm font-extrabold text-primary tabular-nums">
                          {formatDistance(log.distanceMiles, unit)}
                        </div>
                        <div className="text-[11px] text-muted tabular-nums">
                          {formatPace(log.avgPaceSecPerMile, unit)}
                          {log.inclineOrTerrain ? ` • ${log.inclineOrTerrain}` : ''}
                        </div>
                      </div>
                    )}

                    <div className="rounded-lg border border-subtle bg-surface p-2.5">
                      <div className="flex items-center gap-1 text-muted">
                        <HeartPulse className="h-3.5 w-3.5" /> Heart Rate
                      </div>
                      <div className="mt-1 text-sm font-extrabold text-primary tabular-nums">
                        {log.avgHeartRate ? `${log.avgHeartRate} bpm avg` : '—'}
                      </div>
                      <div className="text-[11px] text-muted tabular-nums">
                        {log.maxHeartRate ? `Peak ${log.maxHeartRate} bpm` : ''}
                      </div>
                    </div>

                    <div className="rounded-lg border border-subtle bg-surface p-2.5">
                      <div className="flex items-center gap-1 text-muted">
                        <Flame className="h-3.5 w-3.5" /> Burn &amp; Delta
                      </div>
                      <div className="mt-1 text-sm font-extrabold text-primary tabular-nums">
                        {log.estimatedCalories ? `${log.estimatedCalories} kcal` : '—'}
                      </div>
                      {prevSame && (
                        <div className="text-[11px] font-semibold secondary-text tabular-nums">
                          {log.modality === 'StairMaster' &&
                          log.floorsClimbed !== undefined &&
                          prevSame.floorsClimbed !== undefined
                            ? `vs prev: ${formatDelta(
                                log.floorsClimbed - prevSame.floorsClimbed,
                                'fl'
                              )}`
                            : log.modality === 'Run' &&
                              log.distanceMiles !== undefined &&
                              prevSame.distanceMiles !== undefined
                            ? `vs prev: ${formatDelta(
                                (convertDistanceForDisplay(log.distanceMiles, unit) || 0) -
                                  (convertDistanceForDisplay(prevSame.distanceMiles, unit) || 0),
                                unit,
                                2
                              )}`
                            : `vs prev: ${formatDelta(
                                (log.durationSeconds - prevSame.durationSeconds) / 60,
                                'min'
                              )}`}
                        </div>
                      )}
                    </div>
                  </div>

                  {log.notes && <p className="text-xs text-muted italic">{log.notes}</p>}
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}

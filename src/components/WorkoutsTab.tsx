'use client';

import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Dumbbell,
  Edit3,
  History,
  Plus,
  Save,
  Settings2,
  Trash2,
} from 'lucide-react';
import { useTracker } from '@/context/TrackerContext';
import { WorkoutLog, WorkoutSet, WorkoutSplitDay } from '@/types/tracker';
import {
  calculateSessionVolume,
  createId,
  estimate1RM,
  formatFullDate,
  formatShortDate,
  getMondayDayIndex,
  getTopSet,
  todayISO,
} from '@/lib/calculations';

interface DraftExerciseCardProps {
  exerciseName: string;
  existingLog?: WorkoutLog;
  previousLog?: WorkoutLog;
  dayIndex: number;
  splitLabel: string;
  sessionDate: string;
  onSave: (log: WorkoutLog) => void;
  onDeleteLog?: (id: string) => void;
}

function ExerciseLoggerCard({
  exerciseName,
  existingLog,
  previousLog,
  dayIndex,
  splitLabel,
  sessionDate,
  onSave,
  onDeleteLog,
}: DraftExerciseCardProps) {
  const { showToast, requestConfirm } = useTracker();

  const buildInitialSets = (): WorkoutSet[] => {
    if (existingLog && existingLog.sets.length > 0) {
      return existingLog.sets.map((s) => ({ ...s }));
    }
    if (previousLog && previousLog.sets.length > 0) {
      return [
        {
          id: createId(),
          setNumber: 1,
          weightLbs: previousLog.sets[0].weightLbs,
          reps: previousLog.sets[0].reps,
        },
      ];
    }
    return [{ id: createId(), setNumber: 1, weightLbs: 135, reps: 8 }];
  };

  const [sets, setSets] = useState<WorkoutSet[]>(buildInitialSets);
  const [notes, setNotes] = useState(existingLog?.notes || '');
  const [dirty, setDirty] = useState(!existingLog);

  // Sync if existingLog ID changes (e.g. switching date or selecting another exercise)
  const existingIdRef = React.useRef(existingLog?.id);
  React.useEffect(() => {
    if (existingLog?.id !== existingIdRef.current) {
      existingIdRef.current = existingLog?.id;
      setSets(buildInitialSets());
      setNotes(existingLog?.notes || '');
      setDirty(!existingLog);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [existingLog?.id, sessionDate, exerciseName]);

  const handleSetChange = (setId: string, field: 'weightLbs' | 'reps', rawValue: string) => {
    const val = rawValue === '' ? 0 : Math.max(0, Number(rawValue));
    setSets((prev) =>
      prev.map((s) => (s.id === setId ? { ...s, [field]: Number.isFinite(val) ? val : 0 } : s))
    );
    setDirty(true);
  };

  const handleAddSet = () => {
    setSets((prev) => {
      const nextNum = prev.length + 1;
      const prevSet = prev[prev.length - 1];
      const matchFromLastSession = previousLog?.sets[prev.length];
      return [
        ...prev,
        {
          id: createId(),
          setNumber: nextNum,
          weightLbs: matchFromLastSession?.weightLbs ?? prevSet?.weightLbs ?? 135,
          reps: matchFromLastSession?.reps ?? prevSet?.reps ?? 8,
        },
      ];
    });
    setDirty(true);
  };

  const handleDeleteSet = (setId: string) => {
    setSets((prev) => {
      const filtered = prev.filter((s) => s.id !== setId);
      return filtered.map((s, idx) => ({ ...s, setNumber: idx + 1 }));
    });
    setDirty(true);
  };

  const handleCopyPrevious = () => {
    if (!previousLog || previousLog.sets.length === 0) return;
    setSets(
      previousLog.sets.map((s, idx) => ({
        id: createId(),
        setNumber: idx + 1,
        weightLbs: s.weightLbs,
        reps: s.reps,
      }))
    );
    setDirty(true);
    showToast(`Copied ${previousLog.sets.length} sets from last ${exerciseName} session.`);
  };

  const handleSave = () => {
    const validSets = sets
      .filter((s) => s.reps > 0 || s.weightLbs > 0)
      .map((s, idx) => ({ ...s, setNumber: idx + 1 }));

    if (validSets.length === 0) {
      showToast('Add at least one set with weight or reps before saving.');
      return;
    }

    onSave({
      id: existingLog?.id || createId(),
      exerciseName,
      sessionDate,
      dayIndex,
      splitLabel,
      sets: validSets,
      notes: notes.trim(),
      updatedAt: new Date().toISOString(),
    });
    setDirty(false);
    showToast(`Saved ${exerciseName} (${validSets.length} sets).`);
  };

  const currentTop = getTopSet(sets);
  const currentEst1Rm = currentTop ? estimate1RM(currentTop.weightLbs, currentTop.reps) : 0;
  const prevTop = previousLog ? getTopSet(previousLog.sets) : undefined;
  const prevEst1Rm = prevTop ? estimate1RM(prevTop.weightLbs, prevTop.reps) : 0;

  return (
    <div className="rounded-2xl border border-strong bg-surface p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-extrabold text-primary sm:text-lg">{exerciseName}</h3>
            {existingLog && !dirty ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-400 border border-emerald-500/30">
                <Check className="h-3 w-3" /> Logged
              </span>
            ) : (
              <span className="inline-flex items-center rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-400 border border-amber-500/30">
                {existingLog ? 'Unsaved Edits' : 'Ready to Log'}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-muted tabular-nums">
            Volume: <strong className="text-secondary">{calculateSessionVolume(sets)} lbs</strong> •
            Est. 1RM: <strong className="text-secondary">{currentEst1Rm} lbs</strong>
            {prevEst1Rm > 0 && currentEst1Rm > prevEst1Rm && (
              <span className="ml-2 font-bold accent-text">
                (+{(currentEst1Rm - prevEst1Rm).toFixed(1)} lbs 1RM PR)
              </span>
            )}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {existingLog && onDeleteLog && (
            <button
              type="button"
              onClick={() =>
                requestConfirm({
                  title: `Delete ${exerciseName} Log?`,
                  message: `Are you sure you want to delete your ${exerciseName} log from ${formatFullDate(
                    sessionDate
                  )}? This cannot be undone.`,
                  onConfirm: () => onDeleteLog(existingLog.id),
                })
              }
              aria-label={`Delete ${exerciseName} log`}
              className="touch-target flex w-11 items-center justify-center rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-400 hover:bg-rose-500/20"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Previous Performance Lookup Box */}
      <div className="mt-3 rounded-xl border border-subtle bg-elevated/80 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider secondary-text">
            <History className="h-3.5 w-3.5" />
            <span>Previous Performance</span>
          </div>
          {previousLog ? (
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-muted">
                {formatShortDate(previousLog.sessionDate)}
                {prevTop ? ` • Top: ${prevTop.weightLbs} lbs × ${prevTop.reps}` : ''}
              </span>
              <button
                type="button"
                onClick={handleCopyPrevious}
                className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-strong bg-surface px-2.5 text-[11px] font-bold text-primary hover:opacity-90"
              >
                <Copy className="h-3 w-3" />
                Copy Last
              </button>
            </div>
          ) : (
            <span className="text-xs text-muted">No previous log recorded yet</span>
          )}
        </div>

        {previousLog && previousLog.sets.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {previousLog.sets.map((ps) => (
              <span
                key={ps.id}
                className="inline-flex items-center rounded-lg border border-subtle bg-surface px-2.5 py-1 text-xs font-bold text-secondary tabular-nums"
              >
                Set {ps.setNumber}: {ps.weightLbs} lbs × {ps.reps}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Active Set Inputs */}
      <div className="mt-4 space-y-2.5">
        <div className="grid grid-cols-[48px_1fr_1fr_44px] items-center gap-2 px-1 text-[11px] font-bold uppercase tracking-wider text-muted">
          <span>Set</span>
          <span>Weight (lbs)</span>
          <span>Reps</span>
          <span className="text-right">Del</span>
        </div>

        {sets.map((setItem) => (
          <div
            key={setItem.id}
            className="grid grid-cols-[48px_1fr_1fr_44px] items-center gap-2"
          >
            <div className="touch-target flex items-center justify-center rounded-xl border border-subtle bg-elevated text-sm font-extrabold text-primary tabular-nums">
              #{setItem.setNumber}
            </div>
            <input
              type="number"
              inputMode="decimal"
              min={0}
              step="2.5"
              aria-label={`${exerciseName} set ${setItem.setNumber} weight in lbs`}
              value={setItem.weightLbs === 0 ? '' : setItem.weightLbs}
              placeholder="0"
              onChange={(e) => handleSetChange(setItem.id, 'weightLbs', e.target.value)}
              className="touch-target w-full rounded-xl border px-3 text-base font-bold tabular-nums"
            />
            <input
              type="number"
              inputMode="numeric"
              min={0}
              step="1"
              aria-label={`${exerciseName} set ${setItem.setNumber} reps`}
              value={setItem.reps === 0 ? '' : setItem.reps}
              placeholder="0"
              onChange={(e) => handleSetChange(setItem.id, 'reps', e.target.value)}
              className="touch-target w-full rounded-xl border px-3 text-base font-bold tabular-nums"
            />
            <button
              type="button"
              onClick={() => handleDeleteSet(setItem.id)}
              disabled={sets.length <= 1}
              aria-label={`Remove set ${setItem.setNumber}`}
              className="touch-target flex items-center justify-center rounded-xl border border-subtle bg-elevated text-muted hover:text-rose-400 disabled:opacity-35"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>

      {/* Notes & Actions */}
      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <input
          type="text"
          value={notes}
          onChange={(e) => {
            setNotes(e.target.value);
            setDirty(true);
          }}
          placeholder="Optional set notes (RPE, tempo, cue)..."
          className="touch-target flex-1 rounded-xl border px-3 text-sm"
        />
        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleAddSet}
            className="touch-target inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-strong bg-elevated px-4 text-sm font-bold text-primary hover:opacity-90 sm:flex-initial"
          >
            <Plus className="h-4 w-4" />
            Add Set
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="touch-target inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl accent-btn px-5 text-sm font-extrabold shadow-sm sm:flex-initial"
          >
            <Save className="h-4 w-4" />
            Save Exercise
          </button>
        </div>
      </div>
    </div>
  );
}

export function WorkoutsTab() {
  const {
    state,
    updateSplitDay,
    ensureExerciseInLibrary,
    upsertWorkoutLog,
    deleteWorkoutLog,
    requestConfirm,
    showToast,
  } = useTracker();

  const [selectedDayIndex, setSelectedDayIndex] = useState<number>(() => getMondayDayIndex());
  const [sessionDate, setSessionDate] = useState<string>(() => todayISO());
  const [editingSplit, setEditingSplit] = useState(false);
  const [newExerciseName, setNewExerciseName] = useState('');
  const [adHocExercises, setAdHocExercises] = useState<string[]>([]);
  const [historyFilter, setHistoryFilter] = useState('');
  const [showHistory, setShowHistory] = useState(true);

  const selectedSplit = useMemo(
    () => state.splits.find((s) => s.dayIndex === selectedDayIndex) || state.splits[0],
    [state.splits, selectedDayIndex]
  );

  // Split editor local form state
  const [splitLabelDraft, setSplitLabelDraft] = useState(selectedSplit?.splitLabel || '');
  const [isRestDraft, setIsRestDraft] = useState(selectedSplit?.isRestDay || false);
  const [plannedDraft, setPlannedDraft] = useState<string[]>(
    selectedSplit?.plannedExercises || []
  );
  const [plannedInput, setPlannedInput] = useState('');
  const [splitNotesDraft, setSplitNotesDraft] = useState(selectedSplit?.notes || '');

  React.useEffect(() => {
    if (!selectedSplit) return;
    setSplitLabelDraft(selectedSplit.splitLabel);
    setIsRestDraft(selectedSplit.isRestDay);
    setPlannedDraft(selectedSplit.plannedExercises);
    setSplitNotesDraft(selectedSplit.notes);
    setAdHocExercises([]);
  }, [selectedSplit]);

  const handleSaveSplitDay = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSplit) return;
    const updated: WorkoutSplitDay = {
      ...selectedSplit,
      splitLabel: splitLabelDraft.trim() || (isRestDraft ? 'Rest' : 'Training'),
      isRestDay: isRestDraft,
      plannedExercises: plannedDraft,
      notes: splitNotesDraft.trim(),
      updatedAt: new Date().toISOString(),
    };
    updateSplitDay(updated);
    for (const exName of plannedDraft) {
      ensureExerciseInLibrary(exName, 'Custom', selectedSplit.dayIndex);
    }
    setEditingSplit(false);
    showToast(`Updated ${selectedSplit.dayName} split to "${updated.splitLabel}".`);
  };

  // Logs on the currently selected sessionDate & dayIndex (or matching exercise names)
  const logsForSession = useMemo(
    () =>
      state.workoutLogs.filter(
        (l) => l.sessionDate === sessionDate && l.dayIndex === selectedDayIndex
      ),
    [state.workoutLogs, sessionDate, selectedDayIndex]
  );

  // Combine planned exercises + already logged exercises + ad-hoc added exercises
  const activeExerciseNames = useMemo(() => {
    const ordered: string[] = [];
    const seen = new Set<string>();
    const addUnique = (name: string) => {
      const key = name.trim().toLowerCase();
      if (!key || seen.has(key)) return;
      seen.add(key);
      ordered.push(name.trim());
    };
    for (const l of logsForSession) addUnique(l.exerciseName);
    for (const name of selectedSplit?.plannedExercises || []) addUnique(name);
    for (const name of adHocExercises) addUnique(name);
    return ordered;
  }, [logsForSession, selectedSplit?.plannedExercises, adHocExercises]);

  const findPreviousLog = (exerciseName: string, currentLogId?: string): WorkoutLog | undefined => {
    const target = exerciseName.trim().toLowerCase();
    const matches = state.workoutLogs
      .filter(
        (l) =>
          l.exerciseName.toLowerCase() === target &&
          l.id !== currentLogId &&
          l.sessionDate <= sessionDate
      )
      .sort((a, b) => {
        const byDate = b.sessionDate.localeCompare(a.sessionDate);
        return byDate !== 0 ? byDate : b.updatedAt.localeCompare(a.updatedAt);
      });
    return matches[0];
  };

  const handleAddAdHocExercise = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newExerciseName.trim();
    if (!trimmed) return;
    ensureExerciseInLibrary(trimmed, 'Custom', selectedDayIndex);
    setAdHocExercises((prev) =>
      prev.some((x) => x.toLowerCase() === trimmed.toLowerCase()) ? prev : [...prev, trimmed]
    );
    setNewExerciseName('');
    showToast(`Added "${trimmed}" to today's workout.`);
  };

  const filteredHistory = useMemo(() => {
    const q = historyFilter.trim().toLowerCase();
    if (!q) return state.workoutLogs;
    return state.workoutLogs.filter(
      (l) =>
        l.exerciseName.toLowerCase().includes(q) ||
        l.splitLabel.toLowerCase().includes(q) ||
        l.sessionDate.includes(q)
    );
  }, [state.workoutLogs, historyFilter]);

  return (
    <div className="space-y-6">
      {/* 7-Day Weekly Split Manager */}
      <section className="rounded-2xl border border-strong bg-surface p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-primary sm:text-xl">
              7-Day Weekly Training Split
            </h2>
            <p className="text-xs text-muted">
              Select a day to log sets or customize your Monday–Sunday split schedule.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 rounded-xl border border-strong bg-elevated px-3 py-1">
              <Calendar className="h-4 w-4 accent-text" />
              <input
                type="date"
                aria-label="Workout session date"
                value={sessionDate}
                onChange={(e) => setSessionDate(e.target.value)}
                className="min-h-[36px] border-0 bg-transparent text-xs font-bold text-primary focus:outline-none sm:text-sm"
              />
            </div>
            <button
              type="button"
              onClick={() => setEditingSplit((v) => !v)}
              className="touch-target inline-flex items-center gap-1.5 rounded-xl border border-strong bg-elevated px-3.5 text-xs font-bold text-primary hover:opacity-90"
            >
              <Settings2 className="h-4 w-4 accent-text" />
              <span>{editingSplit ? 'Close Split Editor' : 'Customize Day'}</span>
            </button>
          </div>
        </div>

        {/* 7-Day Selector Strip */}
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
          {state.splits.map((day) => {
            const active = day.dayIndex === selectedDayIndex;
            return (
              <button
                key={day.id}
                type="button"
                onClick={() => setSelectedDayIndex(day.dayIndex)}
                className={`touch-target flex flex-col items-start justify-between rounded-xl border p-3 text-left transition-all ${
                  active
                    ? 'accent-btn border-transparent shadow-md'
                    : 'border-strong bg-elevated/70 text-primary hover:bg-elevated'
                }`}
              >
                <span
                  className={`text-[11px] font-bold uppercase tracking-wider ${
                    active ? 'opacity-80' : 'text-muted'
                  }`}
                >
                  {day.dayName.slice(0, 3)}
                </span>
                <span className="mt-1 truncate max-w-full text-sm font-extrabold">
                  {day.isRestDay ? 'Rest' : day.splitLabel}
                </span>
                <span
                  className={`mt-1 text-[11px] font-semibold ${
                    active ? 'opacity-80' : 'text-muted'
                  }`}
                >
                  {day.isRestDay
                    ? 'Recovery'
                    : `${day.plannedExercises.length} exercises`}
                </span>
              </button>
            );
          })}
        </div>

        {/* Inline Split Day Configurator */}
        {editingSplit && selectedSplit && (
          <form
            onSubmit={handleSaveSplitDay}
            className="mt-4 rounded-xl border border-strong bg-elevated p-4 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-primary">
                Configure {selectedSplit.dayName} Split
              </h3>
              <label className="touch-target inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-secondary">
                <input
                  type="checkbox"
                  checked={isRestDraft}
                  onChange={(e) => setIsRestDraft(e.target.checked)}
                  className="h-5 w-5 rounded border-strong accent-lime-400"
                />
                Mark as Rest / Recovery Day
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-muted">
                  Day Split Name (e.g., Push, Pull, Legs, Upper, Lower)
                </label>
                <input
                  type="text"
                  value={splitLabelDraft}
                  onChange={(e) => setSplitLabelDraft(e.target.value)}
                  placeholder="Push"
                  className="touch-target w-full rounded-xl border px-3 text-sm font-bold"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-muted">Day Focus Notes</label>
                <input
                  type="text"
                  value={splitNotesDraft}
                  onChange={(e) => setSplitNotesDraft(e.target.value)}
                  placeholder="Progressive overload targets..."
                  className="touch-target w-full rounded-xl border px-3 text-sm"
                />
              </div>
            </div>

            {!isRestDraft && (
              <div>
                <label className="mb-1.5 block text-xs font-bold text-muted">
                  Default Planned Exercises for {selectedSplit.dayName}
                </label>
                <div className="flex flex-wrap gap-2 mb-2.5">
                  {plannedDraft.map((name, idx) => (
                    <span
                      key={`${name}-${idx}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-strong bg-surface px-3 py-1.5 text-xs font-bold text-primary"
                    >
                      {name}
                      <button
                        type="button"
                        onClick={() =>
                          setPlannedDraft((prev) => prev.filter((_, i) => i !== idx))
                        }
                        aria-label={`Remove ${name} from ${selectedSplit.dayName}`}
                        className="text-muted hover:text-rose-400"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    list="exercise-library-options"
                    value={plannedInput}
                    onChange={(e) => setPlannedInput(e.target.value)}
                    placeholder="Add planned exercise..."
                    className="touch-target flex-1 rounded-xl border px-3 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const val = plannedInput.trim();
                      if (!val) return;
                      if (!plannedDraft.some((p) => p.toLowerCase() === val.toLowerCase())) {
                        setPlannedDraft((prev) => [...prev, val]);
                      }
                      setPlannedInput('');
                    }}
                    className="touch-target rounded-xl border border-strong bg-surface px-4 text-xs font-bold text-primary"
                  >
                    + Add to Day
                  </button>
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingSplit(false)}
                className="touch-target rounded-xl border border-strong bg-surface px-4 text-xs font-bold text-secondary"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="touch-target rounded-xl accent-btn px-5 text-xs font-extrabold"
              >
                Save Split Day
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Active Day Header + Add Exercise Bar */}
      <section className="rounded-2xl border border-strong bg-surface p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Dumbbell className="h-5 w-5 accent-text" />
              <h2 className="text-lg font-extrabold text-primary">
                {selectedSplit?.dayName}: {selectedSplit?.isRestDay ? 'Rest Day' : selectedSplit?.splitLabel}
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-muted">
              Session Date: <strong className="text-secondary">{formatFullDate(sessionDate)}</strong>
              {selectedSplit?.notes ? ` • ${selectedSplit.notes}` : ''}
            </p>
          </div>

          <form onSubmit={handleAddAdHocExercise} className="flex w-full gap-2 sm:w-auto">
            <input
              type="text"
              list="exercise-library-options"
              value={newExerciseName}
              onChange={(e) => setNewExerciseName(e.target.value)}
              placeholder="Add exercise (e.g., Bench Press)..."
              className="touch-target flex-1 rounded-xl border px-3 text-sm sm:w-64"
            />
            <button
              type="submit"
              className="touch-target inline-flex items-center gap-1.5 rounded-xl accent-btn px-4 text-sm font-extrabold"
            >
              <Plus className="h-4 w-4" />
              <span>Add</span>
            </button>
          </form>
        </div>

        <datalist id="exercise-library-options">
          {state.exercises.map((ex) => (
            <option key={ex.id} value={ex.name} />
          ))}
        </datalist>
      </section>

      {/* Exercise Cards */}
      {selectedSplit?.isRestDay && activeExerciseNames.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-strong bg-surface p-8 text-center">
          <p className="text-base font-bold text-primary">Rest &amp; Recovery Day</p>
          <p className="mt-1 text-sm text-muted">
            Recover, hydrate, and hit your protein target. You can still add an exercise above if
            you decide to train today.
          </p>
        </div>
      ) : activeExerciseNames.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-strong bg-surface p-8 text-center">
          <p className="text-base font-bold text-primary">No exercises planned for this day yet</p>
          <p className="mt-1 text-sm text-muted">
            Add an exercise above or click &ldquo;Customize Day&rdquo; to set your weekly template.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {activeExerciseNames.map((exerciseName) => {
            const existingLog = logsForSession.find(
              (l) => l.exerciseName.toLowerCase() === exerciseName.toLowerCase()
            );
            const previousLog = findPreviousLog(exerciseName, existingLog?.id);

            return (
              <ExerciseLoggerCard
                key={`${selectedDayIndex}-${sessionDate}-${exerciseName}`}
                exerciseName={exerciseName}
                existingLog={existingLog}
                previousLog={previousLog}
                dayIndex={selectedDayIndex}
                splitLabel={selectedSplit?.splitLabel || ''}
                sessionDate={sessionDate}
                onSave={(log) => {
                  ensureExerciseInLibrary(log.exerciseName, 'Custom', selectedDayIndex);
                  upsertWorkoutLog(log);
                }}
                onDeleteLog={deleteWorkoutLog}
              />
            );
          })}
        </div>
      )}

      {/* Historical Workout Logs */}
      <section className="rounded-2xl border border-strong bg-surface p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setShowHistory((v) => !v)}
            className="touch-target flex items-center gap-2 text-left text-base font-extrabold text-primary"
          >
            <History className="h-5 w-5 accent-text" />
            <span>Workout History ({state.workoutLogs.length})</span>
            {showHistory ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>

          {showHistory && (
            <input
              type="search"
              value={historyFilter}
              onChange={(e) => setHistoryFilter(e.target.value)}
              placeholder="Filter by exercise, split, or date..."
              className="touch-target w-full rounded-xl border px-3 text-sm sm:w-72"
            />
          )}
        </div>

        {showHistory && (
          <div className="mt-4 space-y-2.5">
            {filteredHistory.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted">No matching workout logs found.</p>
            ) : (
              filteredHistory.slice(0, 30).map((log) => {
                const top = getTopSet(log.sets);
                return (
                  <div
                    key={log.id}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-subtle bg-elevated/60 p-3.5 sm:flex-row sm:items-center"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-extrabold text-primary">
                          {log.exerciseName}
                        </span>
                        <span className="rounded-md border border-strong bg-surface px-2 py-0.5 text-[11px] font-bold text-secondary">
                          {log.splitLabel || 'Workout'}
                        </span>
                        <span className="text-xs font-semibold text-muted tabular-nums">
                          {formatFullDate(log.sessionDate)}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {log.sets.map((s) => (
                          <span
                            key={s.id}
                            className="rounded-md bg-surface px-2 py-0.5 text-xs font-semibold text-secondary border border-subtle tabular-nums"
                          >
                            #{s.setNumber}: {s.weightLbs} lbs × {s.reps}
                          </span>
                        ))}
                      </div>
                      {top && (
                        <p className="text-[11px] text-muted tabular-nums">
                          Top Set: {top.weightLbs} lbs × {top.reps} • Est. 1RM:{' '}
                          {estimate1RM(top.weightLbs, top.reps)} lbs
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedDayIndex(log.dayIndex);
                          setSessionDate(log.sessionDate);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="touch-target inline-flex items-center gap-1 rounded-xl border border-strong bg-surface px-3 text-xs font-bold text-primary"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          requestConfirm({
                            title: `Delete ${log.exerciseName} Log?`,
                            message: `Permanently delete the ${log.sets.length}-set ${
                              log.exerciseName
                            } session from ${formatFullDate(log.sessionDate)}?`,
                            onConfirm: () => deleteWorkoutLog(log.id),
                          })
                        }
                        aria-label={`Delete ${log.exerciseName} log from ${log.sessionDate}`}
                        className="touch-target flex w-11 items-center justify-center rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-400 hover:bg-rose-500/20"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </section>
    </div>
  );
}

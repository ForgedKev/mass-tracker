'use client';

import React, { useMemo, useState } from 'react';
import { Edit3, Plus, Scale, Trash2, Utensils } from 'lucide-react';
import { useTracker } from '@/context/TrackerContext';
import { BodyCompLog } from '@/types/tracker';
import {
  calculateLeanBodyMass,
  createId,
  formatFullDate,
  todayISO,
} from '@/lib/calculations';

export function BodyCompTab() {
  const {
    state,
    upsertBodyCompLog,
    deleteBodyCompLog,
    requestConfirm,
    showToast,
  } = useTracker();

  const latest = state.bodyCompLogs[0];

  const [editingId, setEditingId] = useState<string | null>(null);
  const [entryDate, setEntryDate] = useState<string>(() => todayISO());
  const [weightLbs, setWeightLbs] = useState<string>(
    latest ? String(latest.bodyWeightLbs) : '180'
  );
  const [bodyFatPct, setBodyFatPct] = useState<string>(
    latest?.bodyFatPct !== undefined ? String(latest.bodyFatPct) : '13.5'
  );
  const [manualLeanOverride, setManualLeanOverride] = useState<boolean>(false);
  const [leanMassOverrideVal, setLeanMassOverrideVal] = useState<string>('');
  const [muscleMassLbs, setMuscleMassLbs] = useState<string>(
    latest?.muscleMassLbs !== undefined ? String(latest.muscleMassLbs) : '78.5'
  );
  const [caloriesKcal, setCaloriesKcal] = useState<string>(
    latest?.caloriesKcal !== undefined ? String(latest.caloriesKcal) : '2500'
  );
  const [proteinG, setProteinG] = useState<string>(
    latest?.proteinG !== undefined ? String(latest.proteinG) : '215'
  );
  const [carbsG, setCarbsG] = useState<string>(
    latest?.carbsG !== undefined ? String(latest.carbsG) : '255'
  );
  const [fatsG, setFatsG] = useState<string>(
    latest?.fatsG !== undefined ? String(latest.fatsG) : '68'
  );
  const [notes, setNotes] = useState<string>('');
  const [filterText, setFilterText] = useState<string>('');

  const parsedWeight = parseFloat(weightLbs);
  const parsedBf = parseFloat(bodyFatPct);
  const autoLeanMass = useMemo(
    () =>
      calculateLeanBodyMass(
        parsedWeight,
        Number.isFinite(parsedBf) ? parsedBf : undefined
      ),
    [parsedWeight, parsedBf]
  );

  const effectiveLeanMass = manualLeanOverride
    ? parseFloat(leanMassOverrideVal) || undefined
    : autoLeanMass;

  const macroKcalEstimate = useMemo(() => {
    const p = parseFloat(proteinG) || 0;
    const c = parseFloat(carbsG) || 0;
    const f = parseFloat(fatsG) || 0;
    const total = Math.round(p * 4 + c * 4 + f * 9);
    return total > 0 ? total : null;
  }, [proteinG, carbsG, fatsG]);

  const resetForm = () => {
    setEditingId(null);
    setEntryDate(todayISO());
    setManualLeanOverride(false);
    setLeanMassOverrideVal('');
    setNotes('');
  };

  const handleLoadEdit = (row: BodyCompLog) => {
    setEditingId(row.id);
    setEntryDate(row.entryDate);
    setWeightLbs(String(row.bodyWeightLbs));
    setBodyFatPct(row.bodyFatPct !== undefined ? String(row.bodyFatPct) : '');
    setManualLeanOverride(row.leanMassOverridden);
    setLeanMassOverrideVal(
      row.leanBodyMassLbs !== undefined ? String(row.leanBodyMassLbs) : ''
    );
    setMuscleMassLbs(row.muscleMassLbs !== undefined ? String(row.muscleMassLbs) : '');
    setCaloriesKcal(row.caloriesKcal !== undefined ? String(row.caloriesKcal) : '');
    setProteinG(row.proteinG !== undefined ? String(row.proteinG) : '');
    setCarbsG(row.carbsG !== undefined ? String(row.carbsG) : '');
    setFatsG(row.fatsG !== undefined ? String(row.fatsG) : '');
    setNotes(row.notes || '');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!Number.isFinite(parsedWeight) || parsedWeight <= 0) {
      showToast('Please enter a valid Body Weight in lbs.');
      return;
    }

    const entry: BodyCompLog = {
      id: editingId || createId(),
      entryDate,
      bodyWeightLbs: Math.round(parsedWeight * 10) / 10,
      bodyFatPct: Number.isFinite(parsedBf) ? Math.round(parsedBf * 10) / 10 : undefined,
      leanBodyMassLbs:
        effectiveLeanMass !== undefined ? Math.round(effectiveLeanMass * 10) / 10 : undefined,
      leanMassOverridden: manualLeanOverride,
      muscleMassLbs: muscleMassLbs.trim() ? parseFloat(muscleMassLbs) : undefined,
      caloriesKcal: caloriesKcal.trim() ? parseInt(caloriesKcal, 10) : undefined,
      proteinG: proteinG.trim() ? parseFloat(proteinG) : undefined,
      carbsG: carbsG.trim() ? parseFloat(carbsG) : undefined,
      fatsG: fatsG.trim() ? parseFloat(fatsG) : undefined,
      notes: notes.trim(),
      updatedAt: new Date().toISOString(),
    };

    upsertBodyCompLog(entry);
    showToast(
      editingId
        ? `Updated entry for ${formatFullDate(entryDate)}.`
        : `Saved body comp & nutrition log for ${formatFullDate(entryDate)}.`
    );
    resetForm();
  };

  const filteredLogs = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return state.bodyCompLogs;
    return state.bodyCompLogs.filter(
      (l) =>
        l.entryDate.includes(q) ||
        String(l.bodyWeightLbs).includes(q) ||
        l.notes.toLowerCase().includes(q)
    );
  }, [state.bodyCompLogs, filterText]);

  return (
    <div className="space-y-6">
      {/* Entry Form */}
      <section className="rounded-2xl border border-strong bg-surface p-4 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-extrabold text-primary sm:text-xl">
              {editingId ? 'Edit Body Comp & Nutrition Entry' : 'Log Body Composition & Macros'}
            </h2>
            <p className="text-xs text-muted">
              Record weight (lbs), body fat %, auto-calculated lean mass, muscle mass, and daily macros.
            </p>
          </div>
          {latest && (
            <div className="rounded-xl border border-subtle bg-elevated px-3 py-1.5 text-xs font-bold text-secondary tabular-nums">
              Latest: {latest.bodyWeightLbs} lbs
              {latest.bodyFatPct !== undefined ? ` • ${latest.bodyFatPct}% BF` : ''}
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          {/* Body Composition Section */}
          <div>
            <div className="mb-2.5 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider secondary-text">
              <Scale className="h-4 w-4" />
              <span>Body Composition Metrics</span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <div>
                <label htmlFor="bc-date" className="mb-1.5 block text-xs font-bold text-muted">
                  Date of Entry
                </label>
                <input
                  id="bc-date"
                  type="date"
                  required
                  value={entryDate}
                  onChange={(e) => setEntryDate(e.target.value)}
                  className="touch-target w-full rounded-xl border px-3 text-sm font-bold"
                />
              </div>

              <div>
                <label htmlFor="bc-weight" className="mb-1.5 block text-xs font-bold text-muted">
                  Body Weight (lbs)
                </label>
                <input
                  id="bc-weight"
                  type="number"
                  inputMode="decimal"
                  required
                  min={40}
                  max={600}
                  step="0.1"
                  value={weightLbs}
                  onChange={(e) => setWeightLbs(e.target.value)}
                  className="touch-target w-full rounded-xl border px-3 text-base font-bold tabular-nums"
                />
              </div>

              <div>
                <label htmlFor="bc-bf" className="mb-1.5 block text-xs font-bold text-muted">
                  Body Fat (%)
                </label>
                <input
                  id="bc-bf"
                  type="number"
                  inputMode="decimal"
                  min={2}
                  max={65}
                  step="0.1"
                  value={bodyFatPct}
                  onChange={(e) => setBodyFatPct(e.target.value)}
                  className="touch-target w-full rounded-xl border px-3 text-base font-bold tabular-nums"
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label htmlFor="bc-lbm" className="text-xs font-bold text-muted">
                    Lean Body Mass (lbs)
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-bold secondary-text">
                    <input
                      type="checkbox"
                      checked={manualLeanOverride}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setManualLeanOverride(checked);
                        if (checked && !leanMassOverrideVal && autoLeanMass !== undefined) {
                          setLeanMassOverrideVal(String(autoLeanMass));
                        }
                      }}
                      className="h-3.5 w-3.5 rounded"
                    />
                    Override
                  </label>
                </div>
                <input
                  id="bc-lbm"
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  disabled={!manualLeanOverride}
                  value={
                    manualLeanOverride
                      ? leanMassOverrideVal
                      : autoLeanMass !== undefined
                      ? String(autoLeanMass)
                      : ''
                  }
                  onChange={(e) => setLeanMassOverrideVal(e.target.value)}
                  placeholder="Auto"
                  className="touch-target w-full rounded-xl border px-3 text-base font-bold tabular-nums disabled:opacity-75"
                />
              </div>

              <div>
                <label htmlFor="bc-muscle" className="mb-1.5 block text-xs font-bold text-muted">
                  Muscle Mass (lbs)
                </label>
                <input
                  id="bc-muscle"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="0.1"
                  value={muscleMassLbs}
                  onChange={(e) => setMuscleMassLbs(e.target.value)}
                  className="touch-target w-full rounded-xl border px-3 text-base font-bold tabular-nums"
                />
              </div>
            </div>
          </div>

          {/* Nutrition & Macros Section */}
          <div>
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider accent-text">
                <Utensils className="h-4 w-4" />
                <span>Daily Nutrition &amp; Macros</span>
              </div>
              {macroKcalEstimate !== null && (
                <span className="text-xs font-semibold text-muted tabular-nums">
                  From macros: ~{macroKcalEstimate} kcal
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <div>
                <label htmlFor="bc-cals" className="mb-1.5 block text-xs font-bold text-muted">
                  Calories (kcal)
                </label>
                <input
                  id="bc-cals"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={caloriesKcal}
                  onChange={(e) => setCaloriesKcal(e.target.value)}
                  className="touch-target w-full rounded-xl border px-3 text-base font-bold tabular-nums"
                />
              </div>

              <div>
                <label htmlFor="bc-protein" className="mb-1.5 block text-xs font-bold text-muted">
                  Protein (g)
                </label>
                <input
                  id="bc-protein"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="0.5"
                  value={proteinG}
                  onChange={(e) => setProteinG(e.target.value)}
                  className="touch-target w-full rounded-xl border px-3 text-base font-bold tabular-nums"
                />
              </div>

              <div>
                <label htmlFor="bc-carbs" className="mb-1.5 block text-xs font-bold text-muted">
                  Carbs (g)
                </label>
                <input
                  id="bc-carbs"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="0.5"
                  value={carbsG}
                  onChange={(e) => setCarbsG(e.target.value)}
                  className="touch-target w-full rounded-xl border px-3 text-base font-bold tabular-nums"
                />
              </div>

              <div>
                <label htmlFor="bc-fats" className="mb-1.5 block text-xs font-bold text-muted">
                  Fats (g)
                </label>
                <input
                  id="bc-fats"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="0.5"
                  value={fatsG}
                  onChange={(e) => setFatsG(e.target.value)}
                  className="touch-target w-full rounded-xl border px-3 text-base font-bold tabular-nums"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional check-in notes (fasted weigh-in, sodium, hydration)..."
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
                {editingId ? 'Update Entry' : 'Save Check-In'}
              </button>
            </div>
          </div>
        </form>
      </section>

      {/* Editable History Table / Cards */}
      <section className="rounded-2xl border border-strong bg-surface p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-extrabold text-primary">
            Body Comp &amp; Nutrition History ({filteredLogs.length})
          </h2>
          <input
            type="search"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="Filter by date (YYYY-MM), weight, or note..."
            className="touch-target w-full rounded-xl border px-3 text-sm sm:w-72"
          />
        </div>

        {/* Mobile Cards */}
        <div className="mt-4 space-y-3 md:hidden">
          {filteredLogs.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted">No entries found.</p>
          ) : (
            filteredLogs.map((row) => (
              <div
                key={row.id}
                className="rounded-xl border border-subtle bg-elevated/60 p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-extrabold text-primary">
                    {formatFullDate(row.entryDate)}
                  </span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleLoadEdit(row)}
                      className="touch-target inline-flex items-center gap-1 rounded-xl border border-strong bg-surface px-3 text-xs font-bold text-primary"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        requestConfirm({
                          title: 'Delete Check-In Entry?',
                          message: `Permanently remove body composition & nutrition entry from ${formatFullDate(
                            row.entryDate
                          )} (${row.bodyWeightLbs} lbs)?`,
                          onConfirm: () => deleteBodyCompLog(row.id),
                        })
                      }
                      aria-label={`Delete entry from ${row.entryDate}`}
                      className="touch-target flex w-11 items-center justify-center rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs tabular-nums">
                  <div>
                    <span className="text-muted">Weight:</span>{' '}
                    <strong className="text-primary">{row.bodyWeightLbs} lbs</strong>
                  </div>
                  <div>
                    <span className="text-muted">Body Fat:</span>{' '}
                    <strong className="text-primary">
                      {row.bodyFatPct !== undefined ? `${row.bodyFatPct}%` : '—'}
                    </strong>
                  </div>
                  <div>
                    <span className="text-muted">Lean Mass:</span>{' '}
                    <strong className="text-primary">
                      {row.leanBodyMassLbs !== undefined ? `${row.leanBodyMassLbs} lbs` : '—'}
                    </strong>
                  </div>
                  <div>
                    <span className="text-muted">Muscle:</span>{' '}
                    <strong className="text-primary">
                      {row.muscleMassLbs !== undefined ? `${row.muscleMassLbs} lbs` : '—'}
                    </strong>
                  </div>
                  <div className="col-span-2 pt-1 border-t border-subtle">
                    <span className="text-muted">Nutrition:</span>{' '}
                    <strong className="text-secondary">
                      {row.caloriesKcal ?? '—'} kcal • P {row.proteinG ?? '—'}g / C{' '}
                      {row.carbsG ?? '—'}g / F {row.fatsG ?? '—'}g
                    </strong>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Desktop Table */}
        <div className="mt-4 hidden overflow-x-auto md:block">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-strong text-xs font-extrabold uppercase tracking-wider text-muted">
                <th className="py-3 pr-3">Date</th>
                <th className="py-3 px-3">Weight</th>
                <th className="py-3 px-3">Body Fat</th>
                <th className="py-3 px-3">Lean Mass</th>
                <th className="py-3 px-3">Muscle</th>
                <th className="py-3 px-3">Calories</th>
                <th className="py-3 px-3">P / C / F (g)</th>
                <th className="py-3 pl-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-subtle tabular-nums">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-muted">
                    No matching entries found.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((row) => (
                  <tr key={row.id} className="hover:bg-elevated/50">
                    <td className="py-3 pr-3 font-bold text-primary whitespace-nowrap">
                      {formatFullDate(row.entryDate)}
                    </td>
                    <td className="py-3 px-3 font-extrabold text-primary">
                      {row.bodyWeightLbs} lbs
                    </td>
                    <td className="py-3 px-3 text-secondary">
                      {row.bodyFatPct !== undefined ? `${row.bodyFatPct}%` : '—'}
                    </td>
                    <td className="py-3 px-3 text-secondary">
                      {row.leanBodyMassLbs !== undefined ? `${row.leanBodyMassLbs} lbs` : '—'}
                    </td>
                    <td className="py-3 px-3 text-secondary">
                      {row.muscleMassLbs !== undefined ? `${row.muscleMassLbs} lbs` : '—'}
                    </td>
                    <td className="py-3 px-3 font-semibold text-primary">
                      {row.caloriesKcal !== undefined ? `${row.caloriesKcal} kcal` : '—'}
                    </td>
                    <td className="py-3 px-3 text-xs font-semibold text-secondary whitespace-nowrap">
                      {row.proteinG ?? '—'} / {row.carbsG ?? '—'} / {row.fatsG ?? '—'}
                    </td>
                    <td className="py-3 pl-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleLoadEdit(row)}
                          className="touch-target inline-flex items-center gap-1 rounded-lg border border-strong bg-elevated px-2.5 text-xs font-bold text-primary"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            requestConfirm({
                              title: 'Delete Check-In Entry?',
                              message: `Permanently delete the ${formatFullDate(
                                row.entryDate
                              )} entry (${row.bodyWeightLbs} lbs)?`,
                              onConfirm: () => deleteBodyCompLog(row.id),
                            })
                          }
                          aria-label={`Delete entry from ${row.entryDate}`}
                          className="touch-target inline-flex w-10 items-center justify-center rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-400 hover:bg-rose-500/20"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

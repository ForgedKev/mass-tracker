'use client';

import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, Dumbbell, Flame, HeartPulse, Scale, TrendingDown } from 'lucide-react';
import { useTracker } from '@/context/TrackerContext';
import { TimeframeFilter } from '@/types/tracker';
import {
  convertDistanceForDisplay,
  estimate1RM,
  filterDateByTimeframe,
  formatShortDate,
  getTopSet,
  getWeekStartISO,
} from '@/lib/calculations';

const TIMEFRAMES: Array<{ id: TimeframeFilter; label: string }> = [
  { id: '4w', label: '4 Weeks' },
  { id: '3m', label: '3 Months' },
  { id: '6m', label: '6 Months' },
  { id: 'all', label: 'All Time' },
];

export function AnalyticsTab() {
  const { state } = useTracker();
  const isDark = state.settings.theme === 'dark';
  const unit = state.settings.distanceUnit;

  const [timeframe, setTimeframe] = useState<TimeframeFilter>('3m');
  const [macroView, setMacroView] = useState<'daily' | 'weekly'>('daily');

  // Theme-aware chart palette
  const palette = useMemo(
    () => ({
      grid: isDark ? '#243042' : '#CBD5E1',
      axis: isDark ? '#94A3B8' : '#334155',
      tooltipBg: isDark ? '#0E131B' : '#FFFFFF',
      tooltipBorder: isDark ? '#334155' : '#94A3B8',
      tooltipText: isDark ? '#FFFFFF' : '#090D16',
      lime: isDark ? '#A3E635' : '#15803D',
      sky: isDark ? '#38BDF8' : '#0369A1',
      amber: isDark ? '#FBBF24' : '#B45309',
      rose: isDark ? '#FB7185' : '#BE123C',
      violet: isDark ? '#A78BFA' : '#6D28D9',
      emerald: isDark ? '#34D399' : '#047857',
    }),
    [isDark]
  );

  const tooltipStyle = {
    backgroundColor: palette.tooltipBg,
    border: `1px solid ${palette.tooltipBorder}`,
    borderRadius: '12px',
    color: palette.tooltipText,
    fontSize: '12px',
    fontWeight: 600,
  };

  // Available exercises from workoutLogs
  const loggedExerciseNames = useMemo(() => {
    const names = Array.from(new Set(state.workoutLogs.map((w) => w.exerciseName)));
    return names.sort((a, b) => a.localeCompare(b));
  }, [state.workoutLogs]);

  const [selectedExercise, setSelectedExercise] = useState<string>(() =>
    loggedExerciseNames.includes('Barbell Bench Press')
      ? 'Barbell Bench Press'
      : loggedExerciseNames[0] || ''
  );

  const activeExercise = useMemo(() => {
    if (selectedExercise && loggedExerciseNames.includes(selectedExercise)) {
      return selectedExercise;
    }
    return loggedExerciseNames[0] || '';
  }, [selectedExercise, loggedExerciseNames]);

  // 1-3. Body Composition series (sorted ascending by date)
  const bodySeries = useMemo(() => {
    const rows = state.bodyCompLogs
      .filter((b) => filterDateByTimeframe(b.entryDate, timeframe))
      .slice()
      .sort((a, b) => a.entryDate.localeCompare(b.entryDate));

    // Compute weekly averages by weekStart
    const weekMap = new Map<string, number[]>();
    for (const r of rows) {
      const wk = getWeekStartISO(r.entryDate);
      const arr = weekMap.get(wk) || [];
      arr.push(r.bodyWeightLbs);
      weekMap.set(wk, arr);
    }

    return rows.map((r) => {
      const wk = getWeekStartISO(r.entryDate);
      const wkVals = weekMap.get(wk) || [r.bodyWeightLbs];
      const wkAvg =
        Math.round((wkVals.reduce((s, v) => s + v, 0) / wkVals.length) * 10) / 10;

      return {
        date: r.entryDate,
        label: formatShortDate(r.entryDate),
        weightLbs: r.bodyWeightLbs,
        weeklyAvgLbs: wkAvg,
        bodyFatPct: r.bodyFatPct,
        leanMassLbs: r.leanBodyMassLbs,
        muscleMassLbs: r.muscleMassLbs,
        caloriesKcal: r.caloriesKcal,
        proteinG: r.proteinG,
        carbsG: r.carbsG,
        fatsG: r.fatsG,
      };
    });
  }, [state.bodyCompLogs, timeframe]);

  // 4. Strength Progression alongside Body Weight (dual axis)
  const strengthVsWeightSeries = useMemo(() => {
    if (!activeExercise) return [];

    const liftByDate = new Map<string, { topSetLbs: number; est1RmLbs: number }>();
    for (const log of state.workoutLogs) {
      if (log.exerciseName !== activeExercise) continue;
      if (!filterDateByTimeframe(log.sessionDate, timeframe)) continue;
      const top = getTopSet(log.sets);
      if (!top) continue;
      const est = estimate1RM(top.weightLbs, top.reps);
      const prev = liftByDate.get(log.sessionDate);
      if (!prev || est > prev.est1RmLbs) {
        liftByDate.set(log.sessionDate, { topSetLbs: top.weightLbs, est1RmLbs: est });
      }
    }

    const weightByDate = new Map<string, number>();
    for (const b of state.bodyCompLogs) {
      if (!filterDateByTimeframe(b.entryDate, timeframe)) continue;
      weightByDate.set(b.entryDate, b.bodyWeightLbs);
    }

    const allDates = Array.from(
      new Set([...liftByDate.keys(), ...weightByDate.keys()])
    ).sort((a, b) => a.localeCompare(b));

    return allDates.map((d) => ({
      date: d,
      label: formatShortDate(d),
      topSetLbs: liftByDate.get(d)?.topSetLbs ?? null,
      est1RmLbs: liftByDate.get(d)?.est1RmLbs ?? null,
      bodyWeightLbs: weightByDate.get(d) ?? null,
    }));
  }, [activeExercise, state.workoutLogs, state.bodyCompLogs, timeframe]);

  // 5. Daily vs Weekly Average Calorie & Macro Trends
  const nutritionSeries = useMemo(() => {
    const daily = bodySeries
      .filter(
        (d) =>
          d.caloriesKcal !== undefined ||
          d.proteinG !== undefined ||
          d.carbsG !== undefined ||
          d.fatsG !== undefined
      )
      .map((d) => ({
        label: d.label,
        caloriesKcal: d.caloriesKcal ?? 0,
        proteinG: d.proteinG ?? 0,
        carbsG: d.carbsG ?? 0,
        fatsG: d.fatsG ?? 0,
      }));

    if (macroView === 'daily') return daily;

    const weekBuckets = new Map<
      string,
      { cals: number[]; p: number[]; c: number[]; f: number[] }
    >();
    for (const row of bodySeries) {
      const wk = getWeekStartISO(row.date);
      const b = weekBuckets.get(wk) || { cals: [], p: [], c: [], f: [] };
      if (row.caloriesKcal !== undefined) b.cals.push(row.caloriesKcal);
      if (row.proteinG !== undefined) b.p.push(row.proteinG);
      if (row.carbsG !== undefined) b.c.push(row.carbsG);
      if (row.fatsG !== undefined) b.f.push(row.fatsG);
      weekBuckets.set(wk, b);
    }

    const avg = (arr: number[]) =>
      arr.length ? Math.round(arr.reduce((s, v) => s + v, 0) / arr.length) : 0;

    return Array.from(weekBuckets.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([wk, b]) => ({
        label: `Wk ${formatShortDate(wk)}`,
        caloriesKcal: avg(b.cals),
        proteinG: avg(b.p),
        carbsG: avg(b.c),
        fatsG: avg(b.f),
      }));
  }, [bodySeries, macroView]);

  // 6. Cardio Endurance & Heart Rate Trends
  const cardioWeeklySeries = useMemo(() => {
    const filtered = state.cardioLogs.filter((c) =>
      filterDateByTimeframe(c.sessionDate, timeframe)
    );
    const weekMap = new Map<
      string,
      {
        durationMins: number;
        hrs: number[];
        stairFloors: number;
        runDistDisplay: number;
      }
    >();

    for (const c of filtered) {
      const wk = getWeekStartISO(c.sessionDate);
      const entry = weekMap.get(wk) || {
        durationMins: 0,
        hrs: [],
        stairFloors: 0,
        runDistDisplay: 0,
      };
      entry.durationMins += Math.round(c.durationSeconds / 60);
      if (c.avgHeartRate) entry.hrs.push(c.avgHeartRate);
      if (c.modality === 'StairMaster' && c.floorsClimbed) {
        entry.stairFloors += c.floorsClimbed;
      }
      if (c.modality === 'Run' && c.distanceMiles) {
        entry.runDistDisplay += convertDistanceForDisplay(c.distanceMiles, unit) || 0;
      }
      weekMap.set(wk, entry);
    }

    return Array.from(weekMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([wk, v]) => ({
        label: `Wk ${formatShortDate(wk)}`,
        durationMins: v.durationMins,
        avgHr: v.hrs.length
          ? Math.round(v.hrs.reduce((s, x) => s + x, 0) / v.hrs.length)
          : null,
        stairFloors: Math.round(v.stairFloors * 10) / 10,
        runDistance: Math.round(v.runDistDisplay * 100) / 100,
      }));
  }, [state.cardioLogs, timeframe, unit]);

  const cardioSessionTrend = useMemo(() => {
    return state.cardioLogs
      .filter((c) => filterDateByTimeframe(c.sessionDate, timeframe))
      .slice()
      .sort((a, b) => a.sessionDate.localeCompare(b.sessionDate))
      .map((c) => ({
        label: formatShortDate(c.sessionDate),
        modality: c.modality,
        avgHr: c.avgHeartRate ?? null,
        stairLevel: c.modality === 'StairMaster' ? c.stairmasterLevel ?? null : null,
        stairFloors: c.modality === 'StairMaster' ? c.floorsClimbed ?? null : null,
        runPaceMin:
          c.modality === 'Run' && c.avgPaceSecPerMile
            ? Math.round(
                ((unit === 'km' ? c.avgPaceSecPerMile / 1.60934 : c.avgPaceSecPerMile) / 60) *
                  100
              ) / 100
            : null,
        runDistance:
          c.modality === 'Run' && c.distanceMiles
            ? convertDistanceForDisplay(c.distanceMiles, unit) ?? null
            : null,
      }));
  }, [state.cardioLogs, timeframe, unit]);

  // Summary KPIs
  const latestBody = bodySeries[bodySeries.length - 1];
  const firstBody = bodySeries[0];
  const weightDelta =
    latestBody && firstBody
      ? Math.round((latestBody.weightLbs - firstBody.weightLbs) * 10) / 10
      : null;

  return (
    <div className="space-y-6">
      {/* Header & Timeframe Filter */}
      <section className="rounded-2xl border border-strong bg-surface p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5 accent-text" />
              <h2 className="text-lg font-extrabold text-primary sm:text-xl">
                Automated Analytics &amp; Progression
              </h2>
            </div>
            <p className="text-xs text-muted">
              Theme-aware charts across body weight (lbs), strength 1RM, macros, and cardio endurance.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {TIMEFRAMES.map((tf) => (
              <button
                key={tf.id}
                type="button"
                onClick={() => setTimeframe(tf.id)}
                className={`touch-target rounded-xl border px-3.5 text-xs font-extrabold ${
                  timeframe === tf.id
                    ? 'accent-btn border-transparent shadow-sm'
                    : 'border-strong bg-elevated text-secondary hover:text-primary'
                }`}
              >
                {tf.label}
              </button>
            ))}
          </div>
        </div>

        {/* Quick KPI Strip */}
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-subtle bg-elevated/70 p-3">
            <div className="text-[11px] font-bold uppercase text-muted">Latest Weight</div>
            <div className="mt-1 text-lg font-extrabold text-primary tabular-nums">
              {latestBody ? `${latestBody.weightLbs} lbs` : '—'}
            </div>
            {weightDelta !== null && (
              <div className="text-xs font-bold secondary-text tabular-nums">
                {weightDelta > 0 ? `+${weightDelta}` : weightDelta} lbs in period
              </div>
            )}
          </div>
          <div className="rounded-xl border border-subtle bg-elevated/70 p-3">
            <div className="text-[11px] font-bold uppercase text-muted">Body Fat %</div>
            <div className="mt-1 text-lg font-extrabold text-primary tabular-nums">
              {latestBody?.bodyFatPct !== undefined ? `${latestBody.bodyFatPct}%` : '—'}
            </div>
            <div className="text-xs text-muted">
              Lean: {latestBody?.leanMassLbs ? `${latestBody.leanMassLbs} lbs` : '—'}
            </div>
          </div>
          <div className="rounded-xl border border-subtle bg-elevated/70 p-3">
            <div className="text-[11px] font-bold uppercase text-muted">Muscle Mass</div>
            <div className="mt-1 text-lg font-extrabold text-primary tabular-nums">
              {latestBody?.muscleMassLbs !== undefined ? `${latestBody.muscleMassLbs} lbs` : '—'}
            </div>
            <div className="text-xs text-muted">
              Calories: {latestBody?.caloriesKcal ? `${latestBody.caloriesKcal} kcal` : '—'}
            </div>
          </div>
          <div className="rounded-xl border border-subtle bg-elevated/70 p-3">
            <div className="text-[11px] font-bold uppercase text-muted">Logged Sessions</div>
            <div className="mt-1 text-lg font-extrabold text-primary tabular-nums">
              {state.workoutLogs.length} lifts • {state.cardioLogs.length} cardio
            </div>
            <div className="text-xs text-muted">Units: lbs &amp; {unit}</div>
          </div>
        </div>
      </section>

      {/* Grid of Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* 1. Body Weight Progression */}
        <section className="rounded-2xl border border-strong bg-surface p-4 shadow-sm sm:p-5">
          <div className="mb-3 flex items-center gap-2">
            <Scale className="h-4 w-4 accent-text" />
            <h3 className="text-base font-extrabold text-primary">
              Body Weight Progression (lbs)
            </h3>
          </div>
          <div className="h-[270px] w-full">
            {bodySeries.length === 0 ? (
              <EmptyChartMessage text="Log body composition entries to see weight trends." />
            ) : (
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <LineChart data={bodySeries} margin={{ top: 8, right: 12, left: -8, bottom: 0 }}>
                  <CartesianGrid stroke={palette.grid} strokeDasharray="3 3" />
                  <XAxis dataKey="label" stroke={palette.axis} tick={{ fontSize: 11 }} />
                  <YAxis
                    stroke={palette.axis}
                    tick={{ fontSize: 11 }}
                    domain={['dataMin - 2', 'dataMax + 2']}
                    unit=" lb"
                  />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(val, name) => [
                      `${val} lbs`,
                      name === 'weeklyAvgLbs' ? 'Weekly Avg' : 'Weight',
                    ]}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Line
                    type="monotone"
                    dataKey="weightLbs"
                    name="Body Weight (lbs)"
                    stroke={palette.lime}
                    strokeWidth={3}
                    dot={{ r: 4 }}
                    activeDot={{ r: 6 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="weeklyAvgLbs"
                    name="Weekly Average (lbs)"
                    stroke={palette.sky}
                    strokeWidth={2}
                    strokeDasharray="5 4"
                    dot={{ r: 3 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        {/* 2. Body Fat Percentage Changes */}
        <section className="rounded-2xl border border-strong bg-surface p-4 shadow-sm sm:p-5">
          <div className="mb-3 flex items-center gap-2">
            <TrendingDown className="h-4 w-4 secondary-text" />
            <h3 className="text-base font-extrabold text-primary">
              Body Fat Percentage Changes (%)
            </h3>
          </div>
          <div className="h-[270px] w-full">
            {bodySeries.filter((b) => b.bodyFatPct !== undefined).length === 0 ? (
              <EmptyChartMessage text="Add Body Fat % to your check-ins to chart shifts." />
            ) : (
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <AreaChart data={bodySeries} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <defs>
                    <linearGradient id="bfGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={palette.sky} stopOpacity={0.4} />
                      <stop offset="95%" stopColor={palette.sky} stopOpacity={0.03} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke={palette.grid} strokeDasharray="3 3" />
                  <XAxis dataKey="label" stroke={palette.axis} tick={{ fontSize: 11 }} />
                  <YAxis
                    stroke={palette.axis}
                    tick={{ fontSize: 11 }}
                    domain={['dataMin - 1', 'dataMax + 1']}
                    unit="%"
                  />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(val) => [`${val}%`, 'Body Fat']}
                  />
                  <Area
                    type="monotone"
                    dataKey="bodyFatPct"
                    name="Body Fat %"
                    stroke={palette.sky}
                    strokeWidth={3}
                    fill="url(#bfGrad)"
                    connectNulls
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        {/* 3. Lean Mass & Muscle Mass Progression */}
        <section className="rounded-2xl border border-strong bg-surface p-4 shadow-sm sm:p-5">
          <div className="mb-3 flex items-center gap-2">
            <Scale className="h-4 w-4 accent-text" />
            <h3 className="text-base font-extrabold text-primary">
              Lean Mass &amp; Muscle Mass Progression (lbs)
            </h3>
          </div>
          <div className="h-[270px] w-full">
            {bodySeries.filter(
              (b) => b.leanMassLbs !== undefined || b.muscleMassLbs !== undefined
            ).length === 0 ? (
              <EmptyChartMessage text="Record Lean Body Mass and Muscle Mass to track hypertrophy." />
            ) : (
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <LineChart data={bodySeries} margin={{ top: 8, right: 12, left: -8, bottom: 0 }}>
                  <CartesianGrid stroke={palette.grid} strokeDasharray="3 3" />
                  <XAxis dataKey="label" stroke={palette.axis} tick={{ fontSize: 11 }} />
                  <YAxis
                    stroke={palette.axis}
                    tick={{ fontSize: 11 }}
                    domain={['auto', 'auto']}
                    unit=" lb"
                  />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(val, name) => [`${val} lbs`, name]}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Line
                    type="monotone"
                    dataKey="leanMassLbs"
                    name="Lean Body Mass (lbs)"
                    stroke={palette.emerald}
                    strokeWidth={3}
                    dot={{ r: 3 }}
                    connectNulls
                  />
                  <Line
                    type="monotone"
                    dataKey="muscleMassLbs"
                    name="Muscle Mass (lbs)"
                    stroke={palette.amber}
                    strokeWidth={3}
                    dot={{ r: 3 }}
                    connectNulls
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        {/* 4. Strength Progression Alongside Body Weight (Dual Axis) */}
        <section className="rounded-2xl border border-strong bg-surface p-4 shadow-sm sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Dumbbell className="h-4 w-4 accent-text" />
              <h3 className="text-base font-extrabold text-primary">
                Strength vs. Body Weight (lbs)
              </h3>
            </div>
            <select
              aria-label="Select exercise for strength comparison"
              value={activeExercise}
              onChange={(e) => setSelectedExercise(e.target.value)}
              className="min-h-[38px] rounded-xl border px-2.5 text-xs font-bold"
            >
              {loggedExerciseNames.length === 0 ? (
                <option value="">No logged exercises</option>
              ) : (
                loggedExerciseNames.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))
              )}
            </select>
          </div>
          <div className="h-[270px] w-full">
            {strengthVsWeightSeries.length === 0 ? (
              <EmptyChartMessage text="Log sets for an exercise to plot Est. 1RM alongside Body Weight." />
            ) : (
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <LineChart
                  data={strengthVsWeightSeries}
                  margin={{ top: 8, right: 8, left: -8, bottom: 0 }}
                >
                  <CartesianGrid stroke={palette.grid} strokeDasharray="3 3" />
                  <XAxis dataKey="label" stroke={palette.axis} tick={{ fontSize: 11 }} />
                  <YAxis
                    yAxisId="left"
                    stroke={palette.lime}
                    tick={{ fontSize: 11 }}
                    domain={['auto', 'auto']}
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    stroke={palette.sky}
                    tick={{ fontSize: 11 }}
                    domain={['auto', 'auto']}
                  />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(val, name) => [`${val} lbs`, name]}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Line
                    yAxisId="left"
                    type="monotone"
                    dataKey="est1RmLbs"
                    name={`${activeExercise} Est. 1RM (lbs)`}
                    stroke={palette.lime}
                    strokeWidth={3}
                    dot={{ r: 4 }}
                    connectNulls
                  />
                  <Line
                    yAxisId="left"
                    type="monotone"
                    dataKey="topSetLbs"
                    name="Top Set (lbs)"
                    stroke={palette.amber}
                    strokeWidth={2}
                    strokeDasharray="4 4"
                    dot={{ r: 3 }}
                    connectNulls
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="bodyWeightLbs"
                    name="Body Weight (lbs)"
                    stroke={palette.sky}
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                    connectNulls
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        {/* 5. Daily & Weekly Calorie and Macro Trends */}
        <section className="rounded-2xl border border-strong bg-surface p-4 shadow-sm sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Flame className="h-4 w-4 accent-text" />
              <h3 className="text-base font-extrabold text-primary">
                Calorie &amp; Macro Trends
              </h3>
            </div>
            <div className="flex gap-1 rounded-xl border border-strong bg-elevated p-0.5">
              <button
                type="button"
                onClick={() => setMacroView('daily')}
                className={`min-h-[34px] rounded-lg px-3 text-xs font-bold ${
                  macroView === 'daily' ? 'accent-btn' : 'text-secondary'
                }`}
              >
                Daily
              </button>
              <button
                type="button"
                onClick={() => setMacroView('weekly')}
                className={`min-h-[34px] rounded-lg px-3 text-xs font-bold ${
                  macroView === 'weekly' ? 'accent-btn' : 'text-secondary'
                }`}
              >
                Weekly Avg
              </button>
            </div>
          </div>
          <div className="h-[280px] w-full">
            {nutritionSeries.length === 0 ? (
              <EmptyChartMessage text="Log calories and macros in Body Comp & Nutrition." />
            ) : (
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <ComposedChart
                  data={nutritionSeries}
                  margin={{ top: 8, right: 8, left: -8, bottom: 0 }}
                >
                  <CartesianGrid stroke={palette.grid} strokeDasharray="3 3" />
                  <XAxis dataKey="label" stroke={palette.axis} tick={{ fontSize: 11 }} />
                  <YAxis yAxisId="macros" stroke={palette.axis} tick={{ fontSize: 11 }} unit="g" />
                  <YAxis
                    yAxisId="kcal"
                    orientation="right"
                    stroke={palette.rose}
                    tick={{ fontSize: 11 }}
                  />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar
                    yAxisId="macros"
                    dataKey="proteinG"
                    stackId="m"
                    name="Protein (g)"
                    fill={palette.emerald}
                    radius={[0, 0, 0, 0]}
                  />
                  <Bar
                    yAxisId="macros"
                    dataKey="carbsG"
                    stackId="m"
                    name="Carbs (g)"
                    fill={palette.sky}
                  />
                  <Bar
                    yAxisId="macros"
                    dataKey="fatsG"
                    stackId="m"
                    name="Fats (g)"
                    fill={palette.amber}
                    radius={[4, 4, 0, 0]}
                  />
                  <Line
                    yAxisId="kcal"
                    type="monotone"
                    dataKey="caloriesKcal"
                    name="Calories (kcal)"
                    stroke={palette.rose}
                    strokeWidth={3}
                    dot={{ r: 3 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        {/* 6. Cardio Endurance & Heart Rate Trends */}
        <section className="rounded-2xl border border-strong bg-surface p-4 shadow-sm sm:p-5">
          <div className="mb-3 flex items-center gap-2">
            <HeartPulse className="h-4 w-4 secondary-text" />
            <h3 className="text-base font-extrabold text-primary">
              Cardio Duration &amp; Heart Rate Trends
            </h3>
          </div>
          <div className="h-[280px] w-full">
            {cardioWeeklySeries.length === 0 ? (
              <EmptyChartMessage text="Log StairMaster or Run sessions to view cardio trends." />
            ) : (
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <ComposedChart
                  data={cardioWeeklySeries}
                  margin={{ top: 8, right: 8, left: -8, bottom: 0 }}
                >
                  <CartesianGrid stroke={palette.grid} strokeDasharray="3 3" />
                  <XAxis dataKey="label" stroke={palette.axis} tick={{ fontSize: 11 }} />
                  <YAxis yAxisId="mins" stroke={palette.axis} tick={{ fontSize: 11 }} unit="m" />
                  <YAxis
                    yAxisId="hr"
                    orientation="right"
                    stroke={palette.rose}
                    tick={{ fontSize: 11 }}
                    domain={[100, 200]}
                  />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar
                    yAxisId="mins"
                    dataKey="durationMins"
                    name="Weekly Cardio (mins)"
                    fill={palette.sky}
                    radius={[6, 6, 0, 0]}
                  />
                  <Line
                    yAxisId="hr"
                    type="monotone"
                    dataKey="avgHr"
                    name="Avg Heart Rate (bpm)"
                    stroke={palette.rose}
                    strokeWidth={3}
                    dot={{ r: 4 }}
                    connectNulls
                  />
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>
      </div>

      {/* Modality-Specific Cardio Output Chart (StairMaster Floors/Level & Run Distance/Pace) */}
      <section className="rounded-2xl border border-strong bg-surface p-4 shadow-sm sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <HeartPulse className="h-4 w-4 accent-text" />
            <h3 className="text-base font-extrabold text-primary">
              StairMaster Climb &amp; Running Pace Progression
            </h3>
          </div>
          <span className="text-xs text-muted">
            StairMaster floors climbed alongside Run pace (min/{unit}) &amp; distance ({unit})
          </span>
        </div>
        <div className="h-[270px] w-full">
          {cardioSessionTrend.length === 0 ? (
            <EmptyChartMessage text="Log StairMaster and Run workouts to compare modality output." />
          ) : (
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <ComposedChart
                data={cardioSessionTrend}
                margin={{ top: 8, right: 12, left: -8, bottom: 0 }}
              >
                <CartesianGrid stroke={palette.grid} strokeDasharray="3 3" />
                <XAxis dataKey="label" stroke={palette.axis} tick={{ fontSize: 11 }} />
                <YAxis yAxisId="floors" stroke={palette.amber} tick={{ fontSize: 11 }} />
                <YAxis
                  yAxisId="run"
                  orientation="right"
                  stroke={palette.lime}
                  tick={{ fontSize: 11 }}
                />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar
                  yAxisId="floors"
                  dataKey="stairFloors"
                  name="StairMaster Floors"
                  fill={palette.amber}
                  radius={[6, 6, 0, 0]}
                />
                <Line
                  yAxisId="run"
                  type="monotone"
                  dataKey="runPaceMin"
                  name={`Run Pace (min/${unit})`}
                  stroke={palette.violet}
                  strokeWidth={3}
                  dot={{ r: 4 }}
                  connectNulls
                />
                <Line
                  yAxisId="run"
                  type="monotone"
                  dataKey="runDistance"
                  name={`Run Distance (${unit})`}
                  stroke={palette.lime}
                  strokeWidth={3}
                  dot={{ r: 4 }}
                  connectNulls
                />
              </ComposedChart>
            </ResponsiveContainer>
          )}
        </div>
      </section>
    </div>
  );
}

function EmptyChartMessage({ text }: { text: string }) {
  return (
    <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-strong bg-elevated/40 p-6 text-center text-sm text-muted">
      {text}
    </div>
  );
}

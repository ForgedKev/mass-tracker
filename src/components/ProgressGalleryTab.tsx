'use client';

import React, { useMemo, useRef, useState } from 'react';
import { ArrowLeftRight, Camera, ImagePlus, Trash2, Upload } from 'lucide-react';
import { useTracker } from '@/context/TrackerContext';
import { PoseTag, ProgressPhoto } from '@/types/tracker';
import { createId, formatDelta, formatFullDate, todayISO } from '@/lib/calculations';

const POSE_TAGS: PoseTag[] = ['Front', 'Side', 'Back'];

async function resizeImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected image file.'));
    reader.onload = () => {
      const rawUrl = String(reader.result || '');
      if (file.type === 'image/svg+xml') {
        resolve(rawUrl);
        return;
      }
      const img = new Image();
      img.onload = () => {
        const maxDim = 1200;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = () => resolve(rawUrl);
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}

export function ProgressGalleryTab() {
  const { state, addProgressPhoto, deleteProgressPhoto, requestConfirm, showToast } =
    useTracker();

  const [checkinDate, setCheckinDate] = useState<string>(() => todayISO());
  const [poseTag, setPoseTag] = useState<PoseTag>('Front');
  const [notes, setNotes] = useState<string>('');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [galleryPoseFilter, setGalleryPoseFilter] = useState<'All' | PoseTag>('All');
  const [comparePoseFilter, setComparePoseFilter] = useState<'All' | PoseTag>('Front');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Automatically look up body comp entry for selected check-in date (or closest prior)
  const linkedBodyStats = useMemo(() => {
    const exact = state.bodyCompLogs.find((b) => b.entryDate === checkinDate);
    if (exact) return { entry: exact, exact: true };
    const prior = state.bodyCompLogs.find((b) => b.entryDate <= checkinDate);
    return prior ? { entry: prior, exact: false } : null;
  }, [state.bodyCompLogs, checkinDate]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const dataUrl = await resizeImageToDataUrl(file);
      setPreviewUrl(dataUrl);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Image processing failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleSavePhoto = (e: React.FormEvent) => {
    e.preventDefault();
    if (!previewUrl) {
      showToast('Select a progress photo first.');
      return;
    }

    const stats = linkedBodyStats?.entry;
    const id = createId();
    const photo: ProgressPhoto = {
      id,
      checkinDate,
      poseTag,
      storagePath: `local/${checkinDate}-${poseTag.toLowerCase()}-${id}.jpg`,
      localDataUrl: previewUrl,
      bodyWeightLbs: stats?.bodyWeightLbs,
      bodyFatPct: stats?.bodyFatPct,
      leanBodyMassLbs: stats?.leanBodyMassLbs,
      muscleMassLbs: stats?.muscleMassLbs,
      notes: notes.trim(),
      updatedAt: new Date().toISOString(),
    };

    addProgressPhoto(photo);
    setPreviewUrl(null);
    setNotes('');
    if (fileInputRef.current) fileInputRef.current.value = '';
    showToast(`Saved ${poseTag} progress photo for ${formatFullDate(checkinDate)}.`);
  };

  // Available dates with photos for Side-by-Side Comparison
  const photoDates = useMemo(() => {
    const set = new Set(state.progressPhotos.map((p) => p.checkinDate));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [state.progressPhotos]);

  const [dateA, setDateA] = useState<string>(() => photoDates[0] || '');
  const [dateB, setDateB] = useState<string>(() => photoDates[photoDates.length - 1] || '');

  const effectiveDateA = useMemo(() => {
    if (dateA && photoDates.includes(dateA)) return dateA;
    return photoDates[0] || '';
  }, [dateA, photoDates]);

  const effectiveDateB = useMemo(() => {
    if (dateB && photoDates.includes(dateB)) return dateB;
    return photoDates[photoDates.length - 1] || '';
  }, [dateB, photoDates]);

  const findPhotoForDate = (targetDate: string) => {
    if (!targetDate) return undefined;
    const candidates = state.progressPhotos.filter((p) => p.checkinDate === targetDate);
    if (comparePoseFilter !== 'All') {
      const exactPose = candidates.find((p) => p.poseTag === comparePoseFilter);
      if (exactPose) return exactPose;
    }
    return candidates[0];
  };

  const photoA = findPhotoForDate(effectiveDateA);
  const photoB = findPhotoForDate(effectiveDateB);

  const getStatsForDate = (targetDate: string, photo?: ProgressPhoto) => {
    const body = state.bodyCompLogs.find((b) => b.entryDate === targetDate);
    return {
      weight: body?.bodyWeightLbs ?? photo?.bodyWeightLbs,
      bf: body?.bodyFatPct ?? photo?.bodyFatPct,
      lean: body?.leanBodyMassLbs ?? photo?.leanBodyMassLbs,
      muscle: body?.muscleMassLbs ?? photo?.muscleMassLbs,
    };
  };

  const statsA = getStatsForDate(effectiveDateA, photoA);
  const statsB = getStatsForDate(effectiveDateB, photoB);

  const filteredGallery = useMemo(() => {
    if (galleryPoseFilter === 'All') return state.progressPhotos;
    return state.progressPhotos.filter((p) => p.poseTag === galleryPoseFilter);
  }, [state.progressPhotos, galleryPoseFilter]);

  return (
    <div className="space-y-6">
      {/* Photo Uploader */}
      <section className="rounded-2xl border border-strong bg-surface p-4 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <Camera className="h-5 w-5 accent-text" />
              <h2 className="text-lg font-extrabold text-primary sm:text-xl">
                Upload Check-In Progress Photo
              </h2>
            </div>
            <p className="text-xs text-muted">
              Tag Front, Side, or Back poses and automatically link them to your weight &amp; body fat stats.
            </p>
          </div>
        </div>

        <form onSubmit={handleSavePhoto} className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-[1fr_280px]">
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="pp-date" className="mb-1.5 block text-xs font-bold text-muted">
                  Check-In Date
                </label>
                <input
                  id="pp-date"
                  type="date"
                  required
                  value={checkinDate}
                  onChange={(e) => setCheckinDate(e.target.value)}
                  className="touch-target w-full rounded-xl border px-3 text-sm font-bold"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-muted">Pose Tag</label>
                <div className="grid grid-cols-3 gap-2">
                  {POSE_TAGS.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => setPoseTag(tag)}
                      className={`touch-target rounded-xl border text-xs font-extrabold ${
                        poseTag === tag
                          ? 'accent-btn border-transparent'
                          : 'border-strong bg-elevated text-secondary hover:text-primary'
                      }`}
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Linked Body Comp Banner */}
            <div className="rounded-xl border border-subtle bg-elevated/70 p-3.5 text-xs">
              <div className="font-extrabold uppercase tracking-wider secondary-text">
                {linkedBodyStats
                  ? linkedBodyStats.exact
                    ? `Linked to ${formatFullDate(checkinDate)} Body Stats`
                    : `Auto-Linked to Nearest Prior Check-In (${formatFullDate(
                        linkedBodyStats.entry.entryDate
                      )})`
                  : 'No Body Comp Stats Recorded Yet for This Date'}
              </div>
              {linkedBodyStats && (
                <div className="mt-1.5 flex flex-wrap gap-3 font-bold text-primary tabular-nums">
                  <span>Weight: {linkedBodyStats.entry.bodyWeightLbs} lbs</span>
                  {linkedBodyStats.entry.bodyFatPct !== undefined && (
                    <span>Body Fat: {linkedBodyStats.entry.bodyFatPct}%</span>
                  )}
                  {linkedBodyStats.entry.leanBodyMassLbs !== undefined && (
                    <span>Lean Mass: {linkedBodyStats.entry.leanBodyMassLbs} lbs</span>
                  )}
                  {linkedBodyStats.entry.muscleMassLbs !== undefined && (
                    <span>Muscle: {linkedBodyStats.entry.muscleMassLbs} lbs</span>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Lighting, morning fasted, pump notes..."
                className="touch-target flex-1 rounded-xl border px-3 text-sm"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="touch-target inline-flex items-center justify-center gap-2 rounded-xl border border-strong bg-elevated px-4 text-sm font-bold text-primary hover:opacity-90"
              >
                <ImagePlus className="h-4 w-4 accent-text" />
                {uploading ? 'Processing...' : 'Choose Photo'}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>

            <button
              type="submit"
              disabled={!previewUrl || uploading}
              className="touch-target inline-flex w-full items-center justify-center gap-2 rounded-xl accent-btn px-5 text-sm font-extrabold disabled:opacity-50 sm:w-auto"
            >
              <Upload className="h-4 w-4" />
              Save Progress Photo
            </button>
          </div>

          {/* Preview Box */}
          <div className="flex aspect-[3/4] items-center justify-center overflow-hidden rounded-2xl border border-dashed border-strong bg-elevated/50">
            {previewUrl ? (
              <img
                src={previewUrl}
                alt="Progress check-in preview"
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="p-6 text-center text-xs text-muted">
                <Camera className="mx-auto mb-2 h-8 w-8 opacity-60" />
                Tap &ldquo;Choose Photo&rdquo; to select or take a progress check-in picture.
              </div>
            )}
          </div>
        </form>
      </section>

      {/* Side-by-Side Comparison Tool */}
      <section className="rounded-2xl border border-strong bg-surface p-4 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ArrowLeftRight className="h-5 w-5 secondary-text" />
            <div>
              <h2 className="text-lg font-extrabold text-primary">
                Side-by-Side Progress Comparison
              </h2>
              <p className="text-xs text-muted">
                Compare any two check-in dates alongside exact body composition deltas.
              </p>
            </div>
          </div>

          <select
            aria-label="Filter comparison pose"
            value={comparePoseFilter}
            onChange={(e) => setComparePoseFilter(e.target.value as 'All' | PoseTag)}
            className="touch-target rounded-xl border px-3 text-xs font-bold"
          >
            <option value="All">Any Pose</option>
            {POSE_TAGS.map((tag) => (
              <option key={tag} value={tag}>
                {tag} Pose
              </option>
            ))}
          </select>
        </div>

        {photoDates.length === 0 ? (
          <p className="mt-6 py-8 text-center text-sm text-muted">
            Upload progress photos on at least two dates to compare transformations side by side.
          </p>
        ) : (
          <div className="mt-5 space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {/* Left / Date A */}
              <div className="rounded-xl border border-subtle bg-elevated/60 p-3 space-y-3">
                <div>
                  <label htmlFor="compare-a" className="mb-1 block text-xs font-bold text-muted">
                    Date A (Baseline)
                  </label>
                  <select
                    id="compare-a"
                    value={effectiveDateA}
                    onChange={(e) => setDateA(e.target.value)}
                    className="touch-target w-full rounded-xl border px-3 text-sm font-bold"
                  >
                    {photoDates.map((d) => (
                      <option key={d} value={d}>
                        {formatFullDate(d)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="aspect-[3/4] overflow-hidden rounded-xl border border-subtle bg-surface">
                  {photoA && (photoA.signedUrl || photoA.localDataUrl) ? (
                    <img
                      src={photoA.signedUrl || photoA.localDataUrl}
                      alt={`Progress ${photoA.poseTag} on ${effectiveDateA}`}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center p-4 text-center text-xs text-muted">
                      No photo for {effectiveDateA}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs tabular-nums">
                  <div className="rounded-lg bg-surface p-2 border border-subtle">
                    <span className="text-muted">Weight:</span>{' '}
                    <strong className="text-primary">
                      {statsA.weight !== undefined ? `${statsA.weight} lbs` : '—'}
                    </strong>
                  </div>
                  <div className="rounded-lg bg-surface p-2 border border-subtle">
                    <span className="text-muted">Body Fat:</span>{' '}
                    <strong className="text-primary">
                      {statsA.bf !== undefined ? `${statsA.bf}%` : '—'}
                    </strong>
                  </div>
                  <div className="rounded-lg bg-surface p-2 border border-subtle">
                    <span className="text-muted">Lean Mass:</span>{' '}
                    <strong className="text-primary">
                      {statsA.lean !== undefined ? `${statsA.lean} lbs` : '—'}
                    </strong>
                  </div>
                  <div className="rounded-lg bg-surface p-2 border border-subtle">
                    <span className="text-muted">Muscle:</span>{' '}
                    <strong className="text-primary">
                      {statsA.muscle !== undefined ? `${statsA.muscle} lbs` : '—'}
                    </strong>
                  </div>
                </div>
              </div>

              {/* Right / Date B */}
              <div className="rounded-xl border border-subtle bg-elevated/60 p-3 space-y-3">
                <div>
                  <label htmlFor="compare-b" className="mb-1 block text-xs font-bold text-muted">
                    Date B (Comparison)
                  </label>
                  <select
                    id="compare-b"
                    value={effectiveDateB}
                    onChange={(e) => setDateB(e.target.value)}
                    className="touch-target w-full rounded-xl border px-3 text-sm font-bold"
                  >
                    {photoDates.map((d) => (
                      <option key={d} value={d}>
                        {formatFullDate(d)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="aspect-[3/4] overflow-hidden rounded-xl border border-subtle bg-surface">
                  {photoB && (photoB.signedUrl || photoB.localDataUrl) ? (
                    <img
                      src={photoB.signedUrl || photoB.localDataUrl}
                      alt={`Progress ${photoB.poseTag} on ${effectiveDateB}`}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center p-4 text-center text-xs text-muted">
                      No photo for {effectiveDateB}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs tabular-nums">
                  <div className="rounded-lg bg-surface p-2 border border-subtle">
                    <span className="text-muted">Weight:</span>{' '}
                    <strong className="text-primary">
                      {statsB.weight !== undefined ? `${statsB.weight} lbs` : '—'}
                    </strong>
                  </div>
                  <div className="rounded-lg bg-surface p-2 border border-subtle">
                    <span className="text-muted">Body Fat:</span>{' '}
                    <strong className="text-primary">
                      {statsB.bf !== undefined ? `${statsB.bf}%` : '—'}
                    </strong>
                  </div>
                  <div className="rounded-lg bg-surface p-2 border border-subtle">
                    <span className="text-muted">Lean Mass:</span>{' '}
                    <strong className="text-primary">
                      {statsB.lean !== undefined ? `${statsB.lean} lbs` : '—'}
                    </strong>
                  </div>
                  <div className="rounded-lg bg-surface p-2 border border-subtle">
                    <span className="text-muted">Muscle:</span>{' '}
                    <strong className="text-primary">
                      {statsB.muscle !== undefined ? `${statsB.muscle} lbs` : '—'}
                    </strong>
                  </div>
                </div>
              </div>
            </div>

            {/* Body Composition Delta Summary */}
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-strong bg-elevated p-4 sm:grid-cols-4">
              <div>
                <div className="text-[11px] font-bold uppercase text-muted">Weight Change</div>
                <div className="mt-1 text-base font-extrabold accent-text tabular-nums">
                  {statsA.weight !== undefined && statsB.weight !== undefined
                    ? formatDelta(statsB.weight - statsA.weight, 'lbs')
                    : '—'}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase text-muted">Body Fat Change</div>
                <div className="mt-1 text-base font-extrabold secondary-text tabular-nums">
                  {statsA.bf !== undefined && statsB.bf !== undefined
                    ? formatDelta(statsB.bf - statsA.bf, '%')
                    : '—'}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase text-muted">Lean Mass Change</div>
                <div className="mt-1 text-base font-extrabold text-primary tabular-nums">
                  {statsA.lean !== undefined && statsB.lean !== undefined
                    ? formatDelta(statsB.lean - statsA.lean, 'lbs')
                    : '—'}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase text-muted">Muscle Mass Change</div>
                <div className="mt-1 text-base font-extrabold text-primary tabular-nums">
                  {statsA.muscle !== undefined && statsB.muscle !== undefined
                    ? formatDelta(statsB.muscle - statsA.muscle, 'lbs')
                    : '—'}
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Gallery Grid */}
      <section className="rounded-2xl border border-strong bg-surface p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-extrabold text-primary">
            All Progress Photos ({filteredGallery.length})
          </h2>
          <div className="flex gap-1.5">
            {(['All', 'Front', 'Side', 'Back'] as const).map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => setGalleryPoseFilter(tag)}
                className={`touch-target rounded-xl border px-3 text-xs font-bold ${
                  galleryPoseFilter === tag
                    ? 'accent-btn border-transparent'
                    : 'border-strong bg-elevated text-secondary'
                }`}
              >
                {tag}
              </button>
            ))}
          </div>
        </div>

        {filteredGallery.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted">No progress photos saved yet.</p>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredGallery.map((p) => {
              const src = p.signedUrl || p.localDataUrl;
              return (
                <article
                  key={p.id}
                  className="overflow-hidden rounded-2xl border border-subtle bg-elevated/60"
                >
                  <div className="aspect-[3/4] bg-surface">
                    {src ? (
                      <img
                        src={src}
                        alt={`${p.poseTag} check-in on ${p.checkinDate}`}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center p-4 text-xs text-muted">
                        Photo synced in cloud storage ({p.storagePath})
                      </div>
                    )}
                  </div>
                  <div className="p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="rounded-md border border-strong bg-surface px-2 py-0.5 text-[11px] font-extrabold text-primary">
                          {p.poseTag}
                        </span>
                        <span className="ml-2 text-xs font-bold text-primary">
                          {formatFullDate(p.checkinDate)}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          requestConfirm({
                            title: 'Delete Progress Photo?',
                            message: `Permanently delete your ${p.poseTag} check-in photo from ${formatFullDate(
                              p.checkinDate
                            )}?`,
                            onConfirm: () => deleteProgressPhoto(p.id),
                          })
                        }
                        aria-label={`Delete ${p.poseTag} photo from ${p.checkinDate}`}
                        className="touch-target flex w-10 items-center justify-center rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-400 hover:bg-rose-500/20"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-2 text-xs font-semibold text-secondary tabular-nums">
                      {p.bodyWeightLbs !== undefined && <span>{p.bodyWeightLbs} lbs</span>}
                      {p.bodyFatPct !== undefined && <span>• {p.bodyFatPct}% BF</span>}
                      {p.leanBodyMassLbs !== undefined && (
                        <span>• {p.leanBodyMassLbs} lbs lean</span>
                      )}
                    </div>
                    {p.notes && <p className="text-xs text-muted italic">{p.notes}</p>}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

import { useMemo, useRef } from 'react';
import { Plus, Repeat, Scissors } from 'lucide-react';
import {
  buildTemplateSlots,
  getBeatAlignedClipIndex,
  type MediaClipInput,
  type TemplateSlotSpec,
} from '../../lib/templateVideoEngine';

export { buildTemplateSlots, type TemplateSlotSpec };

interface TemplateBeatTimelineStripProps {
  duration: number;
  currentTime: number;
  bpm: number;
  clips: MediaClipInput[];
  beatSyncEnabled: boolean;
  onSeek: (timeSec: number) => void;
  onAddClip: () => void;
  onSelectClipSlot: (slotIndex: number) => void;
}

export function TemplateBeatTimelineStrip({
  duration,
  currentTime,
  bpm,
  clips,
  beatSyncEnabled,
  onSeek,
  onAddClip,
  onSelectClipSlot,
}: TemplateBeatTimelineStripProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const safeDur = Math.max(2, duration);
  const playheadPct = Math.max(0, Math.min(100, (currentTime / safeDur) * 100));

  const slots = useMemo(() => buildTemplateSlots(safeDur, bpm), [safeDur, bpm]);

  // Compute beat marker dots capped sensibly for very long uploaded videos
  const beatDots = useMemo(() => {
    const safeBpm = Math.max(60, Math.min(200, bpm || 120));
    const interval = 60 / safeBpm;
    const rawCount = Math.floor(safeDur / interval);
    const step = rawCount > 48 ? Math.ceil(rawCount / 48) : 1;
    const dots: Array<{ pct: number; isDownbeat: boolean }> = [];
    for (let i = 0; i <= rawCount; i += step) {
      const t = i * interval;
      if (t > safeDur) break;
      dots.push({
        pct: (t / safeDur) * 100,
        isDownbeat: i % 4 === 0,
      });
    }
    return dots;
  }, [safeDur, bpm]);

  const handleTrackClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    onSeek(ratio * safeDur);
  };

  return (
    <div className="mt-2.5 w-full max-w-sm rounded-xl border border-white/10 bg-[#0d101b] p-2.5">
      {/* Header Row */}
      <div className="mb-1.5 flex items-center justify-between gap-2 text-[9.5px]">
        <span className="inline-flex items-center gap-1 font-semibold text-white/90">
          <Scissors className="h-3 w-3 text-amber-300" />
          Beat Timeline · {clips.length > 0 ? `${clips.length} clips` : `${slots.length} slots`}
        </span>
        <span className="font-mono text-amber-200/90">
          {beatSyncEnabled ? `● ${bpm} BPM Sync` : `${bpm} BPM`}
        </span>
      </div>

      {/* Scrubbable Track + Beat Dots + Numbered Clip Slots */}
      <div
        ref={trackRef}
        onClick={handleTrackClick}
        role="slider"
        tabIndex={0}
        aria-label="Template beat timeline scrubber"
        aria-valuemin={0}
        aria-valuemax={Math.round(safeDur)}
        aria-valuenow={Number(currentTime.toFixed(1))}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') onSeek(Math.min(safeDur, currentTime + 0.5));
          if (e.key === 'ArrowLeft') onSeek(Math.max(0, currentTime - 0.5));
        }}
        className="relative cursor-pointer select-none overflow-hidden rounded-lg bg-black/50 p-1"
      >
        {/* Amber Beat-Dot Strip */}
        <div className="relative mb-1 h-3 w-full rounded-sm bg-white/[0.03]">
          {beatDots.map((dot, idx) => (
            <span
              key={idx}
              style={{ left: `${dot.pct}%` }}
              className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full transition-opacity ${
                dot.isDownbeat
                  ? beatSyncEnabled
                    ? 'h-2 w-2 bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.8)]'
                    : 'h-1.5 w-1.5 bg-amber-400/50'
                  : beatSyncEnabled
                  ? 'h-1 w-1 bg-amber-200/75'
                  : 'h-1 w-1 bg-white/25'
              }`}
            />
          ))}
        </div>

        {/* Numbered Clip Slots Track (beat-aligned identically in preview & export) */}
        <div className="flex h-11 w-full items-stretch gap-1">
          {clips.length > 0
            ? slots.map((slot) => {
                const clipIdx = slot.index % clips.length;
                const clip = clips[clipIdx];
                const { slotIndex: activeSlotIdx } = getBeatAlignedClipIndex(
                  currentTime,
                  safeDur,
                  bpm,
                  clips.length
                );
                const isActive = activeSlotIdx === slot.index;
                return (
                  <button
                    key={slot.index}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectClipSlot(clipIdx);
                      onSeek(slot.startSec);
                    }}
                    style={{ flexGrow: slot.durationSec }}
                    title={`Beat Slot ${slot.index + 1} (${slot.durationSec}s) · ${clip.name} (Tap to replace)`}
                    className={`group relative min-w-0 overflow-hidden rounded-md border text-left transition ${
                      isActive
                        ? 'border-emerald-400 ring-1 ring-emerald-400/60'
                        : 'border-white/15 hover:border-white/40'
                    }`}
                  >
                    {clip.type === 'image' ? (
                      <img src={clip.url} alt="" className="h-full w-full object-cover opacity-80" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-violet-700/70 to-sky-700/70">
                        <span className="truncate px-1 text-[8px] font-medium text-white/90">
                          {clip.name.replace(/\.[^.]+$/, '')}
                        </span>
                      </div>
                    )}
                    <span className="absolute left-0.5 top-0.5 rounded bg-black/75 px-1 font-mono text-[8px] font-bold text-white">
                      {slot.index + 1}
                    </span>
                    <span className="absolute bottom-0.5 right-0.5 rounded bg-black/75 px-1 font-mono text-[7.5px] text-emerald-200">
                      {slot.durationSec}s
                    </span>
                    <span className="absolute inset-0 flex items-center justify-center bg-black/50 opacity-0 transition group-hover:opacity-100">
                      <Repeat className="h-3 w-3 text-white" />
                    </span>
                  </button>
                );
              })
            : slots.map((slot) => {
                const isActive =
                  currentTime >= slot.startSec && currentTime < slot.startSec + slot.durationSec;
                return (
                  <button
                    key={slot.index}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onAddClip();
                    }}
                    style={{ flexGrow: slot.durationSec }}
                    title={`Slot ${slot.index + 1} (${slot.durationSec}s) — Tap to add video or photo`}
                    className={`relative flex min-w-0 flex-col items-center justify-center rounded-md border border-dashed px-1 transition ${
                      isActive
                        ? 'border-fuchsia-400 bg-fuchsia-500/20 text-white'
                        : 'border-white/20 bg-white/[0.04] text-[#CBD5E1] hover:border-emerald-400/60 hover:bg-emerald-500/10'
                    }`}
                  >
                    <Plus className="h-2.5 w-2.5 opacity-80" />
                    <span className="font-mono text-[8px] font-bold leading-tight">
                      {slot.index + 1}·{slot.durationSec}s
                    </span>
                  </button>
                );
              })}
        </div>

        {/* Live White Playhead Line */}
        <div
          style={{ left: `${playheadPct}%` }}
          className="pointer-events-none absolute bottom-0 top-0 z-10 w-[2px] -translate-x-1/2 bg-white shadow-[0_0_8px_rgba(255,255,255,0.9)]"
        >
          <span className="absolute -top-0.5 left-1/2 h-2 w-2 -translate-x-1/2 rounded-full bg-white" />
        </div>
      </div>

      <div className="mt-1.5 flex items-center justify-between text-[9px] text-[#94A3B8]">
        <span>Tap beat track to seek · Tap slot to replace/add</span>
        <button
          type="button"
          onClick={onAddClip}
          className="inline-flex items-center gap-0.5 rounded bg-white/10 px-1.5 py-0.5 font-semibold text-white hover:bg-emerald-600"
        >
          <Plus className="h-2.5 w-2.5" /> Add
        </button>
      </div>
    </div>
  );
}

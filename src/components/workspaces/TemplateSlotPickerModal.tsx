import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  Film,
  Loader2,
  Monitor,
  Music,
  Pause,
  Play,
  Plus,
  Smartphone,
  Sparkles,
  Square,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { AspectRatio } from '../pro-editor/types';
import type { StudioTemplate } from '../../data/templateLibrary';
import { getDefaultSongForTemplate, resolveTrackAudioUrl } from '../../data/smartMusicLibrary';
import { unlockAudioNow } from '../../lib/templateAudioEngine';
import {
  buildTemplateSlots,
  getBeatAlignedClipIndex,
  inferTemplateBpm,
  renderTemplateFrame,
  type MediaClipInput,
} from '../../lib/templateVideoEngine';
import { formatVideoDuration, processLargeMediaInChunks } from '../../lib/videoFrameAnalyzer';

interface TemplateSlotPickerModalProps {
  template: StudioTemplate;
  initialAspectRatio?: AspectRatio;
  defaultMedia?: MediaClipInput | null;
  onClose: () => void;
  onProceed: (clips: MediaClipInput[], aspectRatio: AspectRatio, autoGenerate?: boolean) => void;
  onNotify: (payload: { title: string; message?: string; kind: 'success' | 'info' | 'warning' | 'error' }) => void;
}

export function TemplateSlotPickerModal({
  template,
  initialAspectRatio,
  defaultMedia,
  onClose,
  onProceed,
  onNotify,
}: TemplateSlotPickerModalProps) {
  const bpm = useMemo(() => inferTemplateBpm(template), [template]);
  const slots = useMemo(() => buildTemplateSlots(template.duration, bpm), [template.duration, bpm]);
  const defaultSong = useMemo(() => getDefaultSongForTemplate(template), [template]);
  const trackUrl = useMemo(() => resolveTrackAudioUrl(defaultSong.id), [defaultSong.id]);

  const [slotClips, setSlotClips] = useState<Array<MediaClipInput | null>>(() => {
    const initial: Array<MediaClipInput | null> = slots.map(() => null);
    if (defaultMedia) {
      initial[0] = defaultMedia;
    }
    return initial;
  });
  const [activeSlotIdx, setActiveSlotIdx] = useState<number>(defaultMedia && slots.length > 1 ? 1 : 0);
  const [selectedRatio, setSelectedRatio] = useState<AspectRatio>(initialAspectRatio ?? template.aspectRatio);
  const [processing, setProcessing] = useState<{ label: string; pct: number } | null>(null);

  // Automatic pre-attached song playback state (just like CapCut templates!)
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(false);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [audioLoading, setAudioLoading] = useState(true);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const singleInputRef = useRef<HTMLInputElement | null>(null);
  const batchInputRef = useRef<HTMLInputElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const vidCacheRef = useRef<Map<string, HTMLVideoElement>>(new Map());
  const slotClipsRef = useRef(slotClips);
  slotClipsRef.current = slotClips;

  const filledCount = slotClips.filter(Boolean).length;
  const previewW = selectedRatio === '9:16' ? 270 : selectedRatio === '1:1' ? 320 : 480;
  const previewH = selectedRatio === '9:16' ? 480 : selectedRatio === '1:1' ? 320 : 270;

  // Keep image/video preview elements warm so chosen clips immediately show inside the beat-synced preview!
  useEffect(() => {
    slotClips.forEach((clip) => {
      if (!clip) return;
      if (clip.type === 'image' && !imgCacheRef.current.has(clip.url)) {
        const img = new Image();
        img.onload = () => imgCacheRef.current.set(clip.url, img);
        img.src = clip.url;
      } else if (clip.type === 'video' && !vidCacheRef.current.has(clip.url)) {
        const v = document.createElement('video');
        v.src = clip.url;
        v.muted = true;
        v.loop = true;
        v.playsInline = true;
        v.preload = 'auto';
        v.play().catch(() => {});
        vidCacheRef.current.set(clip.url, v);
      }
    });
  }, [slotClips]);

  // Clean up cached preview videos on unmount
  useEffect(() => {
    return () => {
      vidCacheRef.current.forEach((v) => {
        v.pause();
        v.removeAttribute('src');
        v.load();
      });
      vidCacheRef.current.clear();
      imgCacheRef.current.clear();
    };
  }, []);

  // AUTO-PLAY the template's pre-attached song immediately when opened!
  useEffect(() => {
    unlockAudioNow();
    const audio = new Audio();
    audio.src = trackUrl;
    audio.preload = 'auto';
    audio.loop = true;
    audio.volume = 0.72;
    audioRef.current = audio;
    setAudioLoading(true);

    const onCanPlay = () => setAudioLoading(false);
    const onPlaying = () => {
      setAudioLoading(false);
      setAudioBlocked(false);
    };
    const onError = () => {
      setAudioLoading(false);
    };
    audio.addEventListener('canplay', onCanPlay);
    audio.addEventListener('playing', onPlaying);
    audio.addEventListener('error', onError);

    if (defaultSong.defaultTrimStart > 0) {
      audio.addEventListener(
        'loadedmetadata',
        () => {
          if (Number.isFinite(audio.duration) && defaultSong.defaultTrimStart < audio.duration - 1) {
            try {
              audio.currentTime = defaultSong.defaultTrimStart;
            } catch {
              // ignore
            }
          }
        },
        { once: true }
      );
    }

    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        setAudioBlocked(true);
        setAudioLoading(false);
      });
    }

    return () => {
      audio.removeEventListener('canplay', onCanPlay);
      audio.removeEventListener('playing', onPlaying);
      audio.removeEventListener('error', onError);
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      if (audioRef.current === audio) audioRef.current = null;
    };
  }, [trackUrl, defaultSong.defaultTrimStart]);

  // Sync play/pause & mute state to the pre-attached audio element
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.muted = isMuted;
    if (isPlaying) {
      const p = audio.play();
      if (p && typeof p.catch === 'function') {
        p.then(() => setAudioBlocked(false)).catch(() => setAudioBlocked(true));
      }
    } else {
      audio.pause();
    }
  }, [isPlaying, isMuted]);

  // Live beat-synced preview canvas reflecting either sample template visuals OR user's chosen slot clips!
  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const dur = Math.max(3, template.duration);

    const draw = (now: number) => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const audio = audioRef.current;
          // Drive preview clock directly from the pre-attached song when playing!
          const t =
            isPlaying && audio && !audio.paused && Number.isFinite(audio.currentTime)
              ? Math.max(0, audio.currentTime - (defaultSong.defaultTrimStart || 0)) % dur
              : isPlaying
              ? ((now - start) / 1000) % dur
              : 0;

          const filled = slotClipsRef.current.filter((c): c is MediaClipInput => Boolean(c));
          const { clipIndex, cutFlash } = getBeatAlignedClipIndex(t, dur, bpm, filled.length);
          const activeClip = clipIndex >= 0 ? filled[clipIndex] : null;
          const mediaEl =
            activeClip?.type === 'image'
              ? imgCacheRef.current.get(activeClip.url) || null
              : activeClip?.type === 'video'
              ? vidCacheRef.current.get(activeClip.url) || null
              : null;
          const mw =
            mediaEl instanceof HTMLVideoElement
              ? mediaEl.videoWidth || 0
              : mediaEl instanceof HTMLImageElement
              ? mediaEl.naturalWidth || 0
              : 0;
          const mh =
            mediaEl instanceof HTMLVideoElement
              ? mediaEl.videoHeight || 0
              : mediaEl instanceof HTMLImageElement
              ? mediaEl.naturalHeight || 0
              : 0;

          renderTemplateFrame(ctx, canvas.width, canvas.height, {
            tpl: template,
            custom: { bpm, beatSync: true, aspectRatio: selectedRatio },
            time: t,
            duration: dur,
            mediaEl,
            mediaWidth: mw,
            mediaHeight: mh,
            isVideo: activeClip?.type === 'video',
          });

          if (cutFlash > 0.01) {
            ctx.save();
            ctx.fillStyle = `rgba(255, 255, 255, ${cutFlash.toFixed(3)})`;
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.restore();
          }
        }
      }
      raf = window.requestAnimationFrame(draw);
    };
    raf = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(raf);
  }, [template, bpm, isPlaying, defaultSong.defaultTrimStart, selectedRatio]);

  const stopAudioImmediately = () => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      audioRef.current = null;
    }
  };

  const handleTapEnableSound = () => {
    unlockAudioNow();
    setIsMuted(false);
    setIsPlaying(true);
    setAudioBlocked(false);
    const audio = audioRef.current;
    if (audio) {
      audio.muted = false;
      audio.play().catch(() => setAudioBlocked(true));
    }
  };

  const handleAssignFileToSlot = async (file: File | undefined, slotIdx: number) => {
    if (!file) return;
    const isVid = file.type.startsWith('video/') || /\.(mp4|mov|webm|m4v|mkv|avi|3gp)$/i.test(file.name);
    const isImg = file.type.startsWith('image/') || /\.(jpe?g|png|webp|gif)$/i.test(file.name);
    if (!isVid && !isImg) {
      onNotify({ title: 'Unsupported file', message: 'Pick a video (MP4/MOV/WebM) or photo.', kind: 'warning' });
      return;
    }

    setProcessing({ label: `Loading ${file.name}...`, pct: 10 });
    try {
      const url = await processLargeMediaInChunks(file, (info) => {
        setProcessing({ label: info.stage, pct: info.pct });
      });
      const clip: MediaClipInput = {
        id: `slot_${slotIdx}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        url,
        type: isVid ? 'video' : 'image',
        name: file.name,
        duration: slots[slotIdx]?.durationSec,
      };
      setSlotClips((prev) => {
        const next = [...prev];
        next[slotIdx] = clip;
        return next;
      });
      const nextEmpty = slotClips.findIndex((c, i) => i > slotIdx && !c);
      if (nextEmpty >= 0) setActiveSlotIdx(nextEmpty);
    } catch (err) {
      onNotify({
        title: 'Could not load clip',
        message: err instanceof Error ? err.message : 'Try another video or photo.',
        kind: 'error',
      });
    } finally {
      setProcessing(null);
    }
  };

  const handleBatchFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const valid = Array.from(fileList).filter(
      (f) =>
        f.type.startsWith('video/') ||
        f.type.startsWith('image/') ||
        /\.(mp4|mov|webm|m4v|mkv|avi|3gp|jpe?g|png|webp|gif)$/i.test(f.name)
    );
    if (valid.length === 0) {
      onNotify({ title: 'No valid media found', message: 'Please pick videos or photos.', kind: 'warning' });
      return;
    }

    const updated = [...slotClips];
    let slotCursor = 0;

    for (let i = 0; i < valid.length; i += 1) {
      while (slotCursor < updated.length && updated[slotCursor]) slotCursor += 1;
      const targetIdx = slotCursor < updated.length ? slotCursor : i % updated.length;
      const file = valid[i];
      const isVid = file.type.startsWith('video/') || /\.(mp4|mov|webm|m4v|mkv|avi|3gp)$/i.test(file.name);
      setProcessing({ label: `Processing ${i + 1}/${valid.length}: ${file.name}`, pct: 10 });
      try {
        const url = await processLargeMediaInChunks(file, (info) => {
          const overall = Math.round(((i + info.pct / 100) / valid.length) * 100);
          setProcessing({ label: `Loading ${i + 1}/${valid.length} (${overall}%)`, pct: overall });
        });
        updated[targetIdx] = {
          id: `batch_${targetIdx}_${Date.now()}_${i}`,
          url,
          type: isVid ? 'video' : 'image',
          name: file.name,
          duration: slots[targetIdx]?.durationSec,
        };
        slotCursor = targetIdx + 1;
      } catch {
        onNotify({ title: `Skipped ${file.name}`, message: 'File could not be processed.', kind: 'warning' });
      }
    }

    setSlotClips(updated);
    setProcessing(null);
    onNotify({
      title: `${updated.filter(Boolean).length}/${slots.length} clips synced to beats!`,
      message: `Template song "${defaultSong.title}", transitions & effects are intact.`,
      kind: 'success',
    });
  };

  const handleRemoveSlot = (idx: number) => {
    setSlotClips((prev) => {
      const next = [...prev];
      next[idx] = null;
      return next;
    });
    setActiveSlotIdx(idx);
  };

  const handleProceed = (autoGenerate = false) => {
    stopAudioImmediately();
    const selected = slotClips.filter((c): c is MediaClipInput => Boolean(c));
    onProceed(selected, selectedRatio, autoGenerate);
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#06070c]/98 backdrop-blur-md">
      {/* Hidden File Pickers */}
      <input
        ref={singleInputRef}
        type="file"
        accept="video/*,image/*"
        className="hidden"
        onChange={(e) => {
          void handleAssignFileToSlot(e.target.files?.[0], activeSlotIdx);
          e.target.value = '';
        }}
      />
      <input
        ref={batchInputRef}
        type="file"
        accept="video/*,image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          void handleBatchFiles(e.target.files);
          e.target.value = '';
        }}
      />

      {/* Top Bar */}
      <div className="flex items-center justify-between gap-3 border-b border-white/10 bg-[#0b0d16] px-4 py-3">
        <button
          type="button"
          onClick={() => {
            stopAudioImmediately();
            onClose();
          }}
          aria-label="Close slot picker"
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.05] text-white hover:bg-white/10"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="min-w-0 flex-1 text-center">
          <p className="truncate font-display text-sm font-bold text-white">{template.name}</p>
          <p className="truncate text-[10.5px] text-[#94A3B8]">
            {selectedRatio} · {formatVideoDuration(template.duration)} · {slots.length} beat cuts · {bpm} BPM
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            stopAudioImmediately();
            onProceed([], selectedRatio);
          }}
          className="shrink-0 rounded-xl border border-white/15 bg-white/[0.06] px-3 py-2 text-[11px] font-semibold text-white hover:bg-white/15"
        >
          Preview
        </button>
      </div>

      {/* Live Beat-Synced Preview Canvas Area (with Pre-Attached Song Auto-Playing!) */}
      <div className="flex flex-1 flex-col items-center justify-center overflow-hidden px-4 py-2.5">
        {/* One-Tap Portrait / Landscape / Square Switcher */}
        <div className="mb-2 inline-flex items-center gap-1 rounded-xl border border-white/10 bg-[#0d101b] p-1">
          {(
            [
              { id: '9:16' as AspectRatio, label: 'Portrait 9:16', Icon: Smartphone },
              { id: '16:9' as AspectRatio, label: 'Landscape 16:9', Icon: Monitor },
              { id: '1:1' as AspectRatio, label: '1:1', Icon: Square },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setSelectedRatio(id)}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[10.5px] font-bold transition ${
                selectedRatio === id
                  ? id === '16:9'
                    ? 'bg-sky-500 text-[#03131d]'
                    : 'bg-emerald-400 text-[#041310]'
                  : 'text-[#CBD5E1] hover:bg-white/10 hover:text-white'
              }`}
            >
              <Icon className="h-3 w-3" /> {label}
            </button>
          ))}
        </div>

        <div
          className="relative cursor-pointer overflow-hidden rounded-2xl border border-white/15 bg-black shadow-2xl"
          onClick={() => {
            if (audioBlocked) {
              handleTapEnableSound();
            } else {
              setIsPlaying((p) => !p);
            }
          }}
        >
          <canvas
            ref={canvasRef}
            width={previewW}
            height={previewH}
            className={`block bg-black ${
              selectedRatio === '9:16'
                ? 'max-h-[40vh] w-auto max-w-[72vw]'
                : selectedRatio === '1:1'
                ? 'max-h-[36vh] w-auto max-w-[78vw]'
                : 'max-h-[36vh] w-auto max-w-[92vw]'
            }`}
          />

          {/* Pre-Attached Song Playing Pill */}
          <div className="absolute left-2.5 top-2.5 flex max-w-[68%] items-center gap-1.5 rounded-full bg-black/75 px-2.5 py-1 text-[10px] font-semibold text-emerald-200 backdrop-blur">
            {audioLoading ? (
              <Loader2 className="h-3 w-3 shrink-0 animate-spin text-sky-300" />
            ) : (
              <Music className="h-3 w-3 shrink-0 text-emerald-300" />
            )}
            <span className="truncate">{defaultSong.title}</span>
          </div>

          {/* Sound / Autoplay Unlock Button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (audioBlocked) {
                handleTapEnableSound();
              } else {
                unlockAudioNow();
                setIsMuted((m) => !m);
              }
            }}
            className={`absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold backdrop-blur transition ${
              audioBlocked
                ? 'bg-amber-400 text-black shadow-lg animate-pulse'
                : isMuted
                ? 'bg-black/75 text-amber-200'
                : 'bg-emerald-500/90 text-[#041310]'
            }`}
          >
            {audioBlocked ? (
              <>
                <VolumeX className="h-3 w-3" /> Tap Sound
              </>
            ) : isMuted ? (
              <VolumeX className="h-3 w-3" />
            ) : (
              <>
                <Volume2 className="h-3 w-3" /> ON
              </>
            )}
          </button>

          {/* Subtle Center Pause Indicator */}
          {!isPlaying && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/35">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-black/70 text-white backdrop-blur">
                <Play className="h-5 w-5 fill-white" />
              </div>
            </div>
          )}

          {/* Bottom Beat-Sync Status */}
          <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2 text-[9.5px]">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsPlaying((p) => !p);
              }}
              className="inline-flex items-center gap-1 rounded-full bg-black/70 px-2 py-0.5 font-semibold text-white backdrop-blur"
            >
              {isPlaying ? <Pause className="h-2.5 w-2.5" /> : <Play className="h-2.5 w-2.5 fill-white" />}
              {isPlaying ? 'Beat-Synced' : 'Paused'}
            </button>
            <span className="rounded-full bg-black/70 px-2 py-0.5 font-mono text-emerald-200 backdrop-blur">
              Song Included · {bpm} BPM
            </span>
          </div>
        </div>

        <p className="mt-2.5 flex items-center gap-1.5 text-center text-[11px] text-[#CBD5E1]">
          <Sparkles className="h-3.5 w-3.5 text-emerald-300" />
          Music, beats, transitions &amp; effects are ready — just select your photos or videos
        </p>

        {processing && (
          <div className="mt-2 w-full max-w-sm rounded-xl border border-sky-400/35 bg-sky-500/15 px-3 py-2 text-[10.5px] text-sky-100">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> {processing.label}
              </span>
              <span className="font-mono font-bold">{processing.pct}%</span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-black/40">
              <div className="h-full rounded-full bg-sky-400 transition-all" style={{ width: `${processing.pct}%` }} />
            </div>
          </div>
        )}
      </div>

      {/* Bottom Mobile Slot-Picker Tray */}
      <div className="border-t border-white/10 bg-[#0d101b] px-4 pb-5 pt-3.5">
        <div className="mx-auto max-w-2xl space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-white">
                Select {slots.length} Clips <span className="font-mono text-emerald-300">({filledCount}/{slots.length})</span>
              </p>
              <p className="text-[10px] text-[#94A3B8]">
                Replaces sample clips automatically — song timing &amp; beat cuts stay locked.
              </p>
            </div>
            <button
              type="button"
              onClick={() => batchInputRef.current?.click()}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-sky-400/40 bg-sky-500/15 px-3 py-2 text-[11px] font-semibold text-sky-100 hover:bg-sky-500/25"
            >
              <Upload className="h-3.5 w-3.5" /> Multi-Select
            </button>
          </div>

          {/* Horizontal Numbered Slot Strip */}
          <div className="flex gap-2.5 overflow-x-auto pb-1.5 vision-subtle-scroll">
            {slots.map((slot) => {
              const clip = slotClips[slot.index];
              const isSelected = activeSlotIdx === slot.index;
              return (
                <div key={slot.index} className="relative shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveSlotIdx(slot.index);
                      singleInputRef.current?.click();
                    }}
                    className={`relative flex h-24 w-20 flex-col items-center justify-center overflow-hidden rounded-xl border-2 transition ${
                      clip
                        ? 'border-emerald-400 bg-emerald-950/40'
                        : isSelected
                        ? 'border-fuchsia-400 bg-fuchsia-500/15'
                        : 'border-dashed border-white/25 bg-white/[0.04] hover:border-white/50'
                    }`}
                  >
                    {clip ? (
                      clip.type === 'image' ? (
                        <img src={clip.url} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-violet-700/75 to-sky-700/75 px-1.5 text-center">
                          <Film className="h-5 w-5 text-white" />
                          <span className="mt-1 line-clamp-2 text-[8.5px] font-medium text-white/95">
                            {clip.name.replace(/\.[^.]+$/, '')}
                          </span>
                        </div>
                      )
                    ) : (
                      <>
                        <Plus className="h-5 w-5 text-white/75" />
                        <span className="mt-1 text-[9px] font-semibold text-white/80">{slot.label}</span>
                      </>
                    )}

                    {/* Slot Number Badge */}
                    <span className="absolute left-1 top-1 flex h-4 min-w-[16px] items-center justify-center rounded bg-black/80 px-1 font-mono text-[9px] font-bold text-white">
                      {slot.index + 1}
                    </span>

                    {/* Exact Beat Slot Duration Badge */}
                    <span className="absolute bottom-1 left-1 right-1 rounded bg-black/80 px-1 py-0.5 text-center font-mono text-[9px] font-semibold text-emerald-200">
                      {slot.durationSec}s
                    </span>

                    {clip && (
                      <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-black">
                        <Check className="h-2.5 w-2.5 stroke-[3]" />
                      </span>
                    )}
                  </button>

                  {clip && (
                    <button
                      type="button"
                      onClick={() => handleRemoveSlot(slot.index)}
                      aria-label={`Remove clip ${slot.index + 1}`}
                      className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full border border-white/20 bg-rose-600 text-white shadow hover:bg-rose-500"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Footer Action Row */}
          <div className="flex items-center justify-between gap-3 pt-1">
            <div className="min-w-0 text-[11px] text-[#CBD5E1]">
              {filledCount === 0 ? (
                <span>No song needed · Tap a slot to add media</span>
              ) : (
                <span className="font-semibold text-emerald-200">
                  {filledCount} / {slots.length} clips · Ready to export with music
                </span>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {filledCount > 0 && (
                <button
                  type="button"
                  onClick={() => handleProceed(true)}
                  disabled={Boolean(processing)}
                  className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-fuchsia-400/50 bg-fuchsia-600/25 px-3.5 py-2.5 text-xs font-bold text-fuchsia-100 transition hover:bg-fuchsia-600/40 disabled:opacity-60"
                >
                  <Sparkles className="h-3.5 w-3.5" /> Auto-Generate
                </button>
              )}
              <button
                type="button"
                onClick={() => handleProceed(false)}
                disabled={Boolean(processing)}
                className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 px-5 py-2.5 text-sm font-bold text-[#041310] shadow-lg shadow-emerald-950/50 transition hover:brightness-110 disabled:opacity-60"
              >
                {filledCount > 0 ? 'Preview' : 'Open Editor'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Heart,
  Loader2,
  Monitor,
  Music,
  Pause,
  Play,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Square,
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
  inferTemplateBpm,
  renderTemplateFrame,
} from '../../lib/templateVideoEngine';
import { formatVideoDuration } from '../../lib/videoFrameAnalyzer';

interface TemplateFullScreenPreviewModalProps {
  templates: StudioTemplate[];
  initialIndex: number;
  favoriteIds: string[];
  onToggleFavorite: (id: string) => void;
  onClose: () => void;
  onUseTemplate: (tpl: StudioTemplate, aspectRatio: AspectRatio) => void;
}

export function TemplateFullScreenPreviewModal({
  templates,
  initialIndex,
  favoriteIds,
  onToggleFavorite,
  onClose,
  onUseTemplate,
}: TemplateFullScreenPreviewModalProps) {
  const safeInitial = Math.max(0, Math.min(templates.length - 1, initialIndex));
  const [idx, setIdx] = useState(safeInitial);
  const template = templates[idx] ?? templates[0];

  const [selectedRatio, setSelectedRatio] = useState<AspectRatio>(template?.aspectRatio ?? '9:16');
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(false);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [audioLoading, setAudioLoading] = useState(true);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const touchStartYRef = useRef<number | null>(null);

  const bpm = useMemo(() => (template ? inferTemplateBpm(template) : 120), [template]);
  const slots = useMemo(
    () => (template ? buildTemplateSlots(template.duration, bpm) : []),
    [template, bpm]
  );
  const defaultSong = useMemo(
    () => (template ? getDefaultSongForTemplate(template) : null),
    [template]
  );
  const trackUrl = useMemo(() => (defaultSong ? resolveTrackAudioUrl(defaultSong.id) : ''), [defaultSong]);

  // Reset orientation to template default when swiping to next/previous template
  useEffect(() => {
    if (template) {
      setSelectedRatio(template.aspectRatio);
      setIsPlaying(true);
    }
  }, [template?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-play the active template's pre-attached music track immediately!
  useEffect(() => {
    if (!trackUrl || !defaultSong) return;
    unlockAudioNow();
    const audio = new Audio();
    audio.src = trackUrl;
    audio.preload = 'auto';
    audio.loop = true;
    audio.volume = 0.78;
    audio.muted = isMuted;
    audioRef.current = audio;
    setAudioLoading(true);

    const onCanPlay = () => setAudioLoading(false);
    const onPlaying = () => {
      setAudioLoading(false);
      setAudioBlocked(false);
    };
    const onError = () => setAudioLoading(false);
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

    const p = audio.play();
    if (p && typeof p.catch === 'function') {
      p.catch(() => {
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
  }, [trackUrl, defaultSong?.id]); // eslint-disable-line react-hooks/exhaustive-deps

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

  // Live full-screen animated preview canvas synced to the pre-attached music clock
  const previewW = selectedRatio === '9:16' ? 360 : selectedRatio === '1:1' ? 420 : 640;
  const previewH = selectedRatio === '9:16' ? 640 : selectedRatio === '1:1' ? 420 : 360;

  useEffect(() => {
    if (!template || !defaultSong) return;
    let raf = 0;
    const start = performance.now();
    const dur = Math.max(3, template.duration);

    const draw = (now: number) => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const audio = audioRef.current;
          const t =
            isPlaying && audio && !audio.paused && Number.isFinite(audio.currentTime)
              ? Math.max(0, audio.currentTime - (defaultSong.defaultTrimStart || 0)) % dur
              : isPlaying
              ? ((now - start) / 1000) % dur
              : 0;
          renderTemplateFrame(ctx, canvas.width, canvas.height, {
            tpl: template,
            custom: { bpm, beatSync: true, aspectRatio: selectedRatio },
            time: t,
            duration: dur,
            mediaEl: null,
            mediaWidth: 0,
            mediaHeight: 0,
            isVideo: false,
          });
        }
      }
      raf = window.requestAnimationFrame(draw);
    };
    raf = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(raf);
  }, [template, defaultSong, bpm, isPlaying, selectedRatio]);

  // Keyboard navigation
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
        setIdx((cur) => (cur + 1) % templates.length);
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
        setIdx((cur) => (cur - 1 + templates.length) % templates.length);
      } else if (e.key === ' ') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, templates.length]);

  const stopAudio = () => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      audioRef.current = null;
    }
  };

  if (!template || !defaultSong) return null;
  const isFav = favoriteIds.includes(template.id);
  const fxTags: string[] = [
    template.effectPreset,
    ...(template.defaultFx?.lightning ? ['Flash/Lightning'] : []),
    ...(template.defaultFx?.cameraShake ? ['Shake'] : []),
    ...(template.defaultFx?.motionBlur ? ['Blur'] : []),
    ...(template.speedMode === 'slowmo' ? ['Slow-Mo'] : []),
    ...(template.speedMode === 'speed_ramp' ? ['Speed Ramp'] : []),
  ].slice(0, 4);

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-black text-white select-none"
      onTouchStart={(e) => {
        touchStartYRef.current = e.touches[0]?.clientY ?? null;
      }}
      onTouchEnd={(e) => {
        if (touchStartYRef.current === null) return;
        const endY = e.changedTouches[0]?.clientY ?? touchStartYRef.current;
        const delta = touchStartYRef.current - endY;
        touchStartYRef.current = null;
        if (Math.abs(delta) > 55) {
          if (delta > 0) setIdx((cur) => (cur + 1) % templates.length);
          else setIdx((cur) => (cur - 1 + templates.length) % templates.length);
        }
      }}
    >
      {/* Top Overlay Bar */}
      <div className="absolute inset-x-0 top-0 z-30 flex items-center justify-between gap-2 bg-gradient-to-b from-black/85 via-black/45 to-transparent px-3 pb-6 pt-3 sm:px-5">
        <button
          type="button"
          onClick={() => {
            stopAudio();
            onClose();
          }}
          aria-label="Close full-screen preview"
          className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur hover:bg-white/20"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Portrait / Landscape Switcher */}
        <div className="inline-flex items-center gap-0.5 rounded-full border border-white/15 bg-black/60 p-1 backdrop-blur">
          {(
            [
              { id: '9:16' as AspectRatio, label: '9:16', Icon: Smartphone },
              { id: '16:9' as AspectRatio, label: '16:9', Icon: Monitor },
              { id: '1:1' as AspectRatio, label: '1:1', Icon: Square },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setSelectedRatio(id)}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10.5px] font-bold transition ${
                selectedRatio === id
                  ? id === '16:9'
                    ? 'bg-sky-500 text-[#03131d]'
                    : 'bg-emerald-400 text-[#041310]'
                  : 'text-white/80 hover:text-white'
              }`}
            >
              <Icon className="h-3 w-3" /> {label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            if (audioBlocked) {
              unlockAudioNow();
              setIsMuted(false);
              setIsPlaying(true);
              setAudioBlocked(false);
              audioRef.current?.play().catch(() => {});
            } else {
              unlockAudioNow();
              setIsMuted((m) => !m);
            }
          }}
          className={`inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-[11px] font-bold backdrop-blur transition ${
            audioBlocked
              ? 'bg-amber-400 text-black animate-pulse'
              : isMuted
              ? 'bg-black/60 text-amber-200'
              : 'bg-emerald-500/90 text-[#041310]'
          }`}
        >
          {audioBlocked ? (
            <>
              <VolumeX className="h-4 w-4" /> Sound
            </>
          ) : isMuted ? (
            <VolumeX className="h-4 w-4" />
          ) : (
            <Volume2 className="h-4 w-4" />
          )}
        </button>
      </div>

      {/* Main Full-Screen Live Preview Canvas */}
      <div
        className="relative flex flex-1 items-center justify-center overflow-hidden"
        onClick={() => {
          if (audioBlocked) {
            unlockAudioNow();
            setIsMuted(false);
            setIsPlaying(true);
            setAudioBlocked(false);
            audioRef.current?.play().catch(() => {});
          } else {
            setIsPlaying((p) => !p);
          }
        }}
      >
        <canvas
          ref={canvasRef}
          width={previewW}
          height={previewH}
          className={
            selectedRatio === '9:16'
              ? 'h-full w-auto max-w-full object-contain'
              : selectedRatio === '1:1'
              ? 'max-h-[82vh] max-w-[92vw] object-contain rounded-2xl'
              : 'w-full max-w-4xl max-h-[76vh] object-contain rounded-xl'
          }
        />

        {!isPlaying && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/30">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-black/70 text-white backdrop-blur">
              <Play className="h-7 w-7 fill-white" />
            </div>
          </div>
        )}
      </div>

      {/* Right-Side CapCut/Reels Navigation & Like Controls */}
      <div className="absolute right-3 top-1/2 z-30 flex -translate-y-1/2 flex-col items-center gap-3 sm:right-5">
        <button
          type="button"
          onClick={() => setIdx((cur) => (cur - 1 + templates.length) % templates.length)}
          aria-label="Previous template"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur hover:bg-white/20"
        >
          <ChevronUp className="h-5 w-5" />
        </button>
        <span className="font-mono text-[10px] font-bold text-white/80">
          {idx + 1}/{templates.length}
        </span>
        <button
          type="button"
          onClick={() => setIdx((cur) => (cur + 1) % templates.length)}
          aria-label="Next template"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur hover:bg-white/20"
        >
          <ChevronDown className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={() => onToggleFavorite(template.id)}
          aria-label={isFav ? 'Remove favorite' : 'Favorite template'}
          className={`mt-2 flex h-11 w-11 items-center justify-center rounded-full bg-black/60 backdrop-blur transition ${
            isFav ? 'text-rose-400' : 'text-white hover:text-rose-300'
          }`}
        >
          <Heart className="h-5 w-5" fill={isFav ? 'currentColor' : 'none'} />
        </button>
        <button
          type="button"
          onClick={() => setIsPlaying((p) => !p)}
          aria-label={isPlaying ? 'Pause preview' : 'Play preview'}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur hover:bg-white/20"
        >
          {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 fill-white" />}
        </button>
      </div>

      {/* Bottom Info & Bold "Use Template" CTA */}
      <div className="absolute inset-x-0 bottom-0 z-30 bg-gradient-to-t from-black via-black/85 to-transparent px-4 pb-6 pt-12 sm:px-6">
        <div className="mx-auto flex max-w-3xl flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0 flex-1 pr-12 sm:pr-0">
            <div className="mb-1.5 flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
              <span className="rounded-md bg-white/15 px-2 py-0.5 text-white">
                {formatVideoDuration(template.duration)} · {slots.length} clips
              </span>
              <span className="rounded-md bg-emerald-500/20 px-2 py-0.5 text-emerald-200">
                {bpm} BPM Beat-Sync
              </span>
              <span className="inline-flex items-center gap-1 rounded-md bg-sky-500/20 px-2 py-0.5 text-sky-200">
                <ShieldCheck className="h-3 w-3" /> No Watermark
              </span>
            </div>
            <h2 className="truncate font-display text-lg font-extrabold text-white sm:text-xl">
              {template.name}
            </h2>
            <p className="mt-0.5 line-clamp-1 text-xs text-white/75">{template.description}</p>
            <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px]">
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-950/90 px-2.5 py-1 font-semibold text-emerald-200 ring-1 ring-emerald-400/35">
                {audioLoading ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Music className="h-3 w-3" />
                )}
                {defaultSong.title}
              </span>
              {fxTags.map((fx) => (
                <span key={fx} className="rounded-full bg-white/10 px-2 py-0.5 text-white/85">
                  {fx}
                </span>
              ))}
            </div>
            <p className="mt-1.5 text-[10px] text-white/50">
              Swipe up/down for more templates · Music included automatically
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              stopAudio();
              onUseTemplate(template, selectedRatio);
            }}
            className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-400 to-teal-400 px-7 py-3 text-sm font-extrabold text-[#041310] shadow-xl shadow-emerald-950/60 transition hover:brightness-110"
          >
            <Sparkles className="h-4 w-4" /> Use Template
          </button>
        </div>
      </div>
    </div>
  );
}

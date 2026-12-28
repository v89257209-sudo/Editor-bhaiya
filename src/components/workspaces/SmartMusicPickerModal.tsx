import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, Check, Loader2, Music, Pause, Play, RotateCcw, Search, Upload, X } from 'lucide-react';
import {
  MUSIC_CATEGORIES,
  MusicCategory,
  searchMusicLibrary,
  SmartMusicTrack,
} from '../../data/smartMusicLibrary';
import { getMusicTrackUrl } from '../../lib/musicTrackUrl';

interface Props {
  open: boolean;
  selectedTrackId?: string;
  defaultTrack: SmartMusicTrack;
  onSelectTrack: (track: SmartMusicTrack) => void;
  onRestoreDefault: () => void;
  onUploadCustomSong: () => void;
  onClose: () => void;
}

export function SmartMusicPickerModal({
  open,
  selectedTrackId,
  defaultTrack,
  onSelectTrack,
  onRestoreDefault,
  onUploadCustomSong,
  onClose,
}: Props) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<MusicCategory>('All');
  const [previewingId, setPreviewingId] = useState<string | null>(null);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string>('');
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const stopPreview = () => {
    if (audioRef.current) {
      audioRef.current.oncanplay = null;
      audioRef.current.onplaying = null;
      audioRef.current.onerror = null;
      audioRef.current.onended = null;
      audioRef.current.pause();
      audioRef.current.removeAttribute('src');
      audioRef.current.load();
      audioRef.current = null;
    }
    setPreviewingId(null);
    setLoadingId(null);
  };

  useEffect(() => {
    if (!open) {
      stopPreview();
      setLoadError('');
    }
    return () => stopPreview();
  }, [open]);

  const results = useMemo(() => searchMusicLibrary(query, category), [query, category]);

  if (!open) return null;

  const togglePreview = (track: SmartMusicTrack) => {
    setLoadError('');
    if (previewingId === track.id || loadingId === track.id) {
      stopPreview();
      return;
    }

    // Stop previous audio completely before loading the new song
    stopPreview();

    const url = getMusicTrackUrl(track.id);
    const aud = new Audio();
    aud.preload = 'auto';
    aud.loop = true;
    aud.volume = 0.85;
    aud.src = url;
    audioRef.current = aud;
    setLoadingId(track.id);

    aud.onplaying = () => {
      if (audioRef.current !== aud) return;
      setLoadingId(null);
      setPreviewingId(track.id);
    };

    aud.onerror = () => {
      if (audioRef.current !== aud) return;
      stopPreview();
      setLoadError(`Could not load audio for "${track.title}". Check your connection and try again.`);
    };

    aud.play().catch((err) => {
      if (audioRef.current !== aud) return;
      stopPreview();
      const msg = err instanceof Error ? err.message : '';
      if (/notallowed|gesture|interact/i.test(msg)) {
        setLoadError('Tap the Play button again to allow sound playback in your browser.');
      } else {
        setLoadError(`Audio playback failed for "${track.title}". Please try again.`);
      }
    });
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/85 p-3 backdrop-blur-sm"
      onClick={() => {
        stopPreview();
        onClose();
      }}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0F1220] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] bg-[#14182a] px-4 py-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-sky-600 text-white">
              <Music className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h3 className="truncate font-display text-base font-bold text-white">Smart Music Library</h3>
              <p className="text-[11px] text-[#94A3B8]">
                {results.length} real studio WAV tracks · tap Play to hear, Use Song to apply
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              stopPreview();
              onClose();
            }}
            aria-label="Close music library"
            className="rounded-xl p-2 text-[#94A3B8] hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Search + Quick Actions */}
        <div className="space-y-2.5 border-b border-white/[0.08] bg-[#111424] p-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-300" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search song name, artist, category, or mood (Rangdari, Hanuman, Mahadev, Sad...)"
                className="w-full rounded-xl border border-white/15 bg-[#090B14] py-2.5 pl-9 pr-8 text-xs text-white placeholder-[#687394] outline-none focus:border-emerald-400"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                stopPreview();
                onUploadCustomSong();
              }}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-sky-400/40 bg-sky-500/15 px-3 py-2 text-xs font-semibold text-sky-100 hover:bg-sky-500/25"
            >
              <Upload className="h-3.5 w-3.5" /> Upload My Song
            </button>
            <button
              type="button"
              onClick={() => {
                stopPreview();
                onRestoreDefault();
              }}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.05] px-3 py-2 text-xs font-medium text-[#E2E8F0] hover:bg-white/[0.1]"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Default
            </button>
          </div>

          {/* Inline Error Alert */}
          {loadError && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-400/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span className="flex-1">{loadError}</span>
              <button
                type="button"
                onClick={() => setLoadError('')}
                className="text-rose-200/80 hover:text-white"
                aria-label="Dismiss error"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* Category Pills */}
          <div className="flex gap-1.5 overflow-x-auto pb-0.5 vision-subtle-scroll">
            {MUSIC_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`whitespace-nowrap shrink-0 rounded-full px-3 py-1.5 text-[11px] font-medium transition ${
                  category === cat
                    ? 'bg-emerald-600 text-white'
                    : 'border border-white/10 bg-[#0B0D16] text-[#CBD5E1] hover:border-emerald-400/40 hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Song Results List */}
        <div className="flex-1 overflow-y-auto p-3 vision-subtle-scroll">
          {results.length === 0 ? (
            <div className="py-12 text-center text-xs text-[#94A3B8]">
              No songs matched &ldquo;{query}&rdquo;. Try Rangdari, Attitude, Bajrang Bali, Mahadev, Romantic, or Sad.
            </div>
          ) : (
            <div className="space-y-2">
              {results.map((track) => {
                const isSelected = selectedTrackId === track.id;
                const isLoading = loadingId === track.id;
                const isPlaying = previewingId === track.id;
                const isDefault = defaultTrack.id === track.id;
                return (
                  <div
                    key={track.id}
                    className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 transition ${
                      isSelected
                        ? 'border-emerald-400/70 bg-emerald-500/12'
                        : 'border-white/[0.08] bg-[#14182a] hover:border-white/20'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => togglePreview(track)}
                      aria-label={isPlaying ? `Pause ${track.title}` : `Preview ${track.title}`}
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition ${
                        isPlaying
                          ? 'bg-amber-500 text-black'
                          : isLoading
                          ? 'bg-sky-600 text-white'
                          : 'bg-emerald-600/25 text-emerald-200 hover:bg-emerald-600 hover:text-white'
                      }`}
                    >
                      {isLoading ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : isPlaying ? (
                        <Pause className="h-4 w-4" />
                      ) : (
                        <Play className="h-4 w-4" />
                      )}
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-xs font-semibold text-white">{track.title}</span>
                        {isLoading && (
                          <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[9px] font-semibold text-sky-200">
                            Loading audio...
                          </span>
                        )}
                        {isPlaying && (
                          <span className="inline-flex items-end gap-[2px] h-3" aria-label="Playing">
                            <span className="w-[3px] h-2 bg-amber-400 rounded-full animate-pulse" />
                            <span className="w-[3px] h-3 bg-emerald-400 rounded-full animate-bounce" />
                            <span className="w-[3px] h-1.5 bg-amber-400 rounded-full animate-pulse" />
                          </span>
                        )}
                        {isDefault && (
                          <span className="rounded bg-violet-500/25 px-1.5 py-0.5 text-[9px] font-semibold text-violet-200">
                            Template Default
                          </span>
                        )}
                      </div>
                      <p className="truncate text-[10px] text-[#94A3B8]">
                        {track.artist} · {track.category} · {track.mood} · {track.bpm} BPM
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        stopPreview();
                        onSelectTrack(track);
                        onClose();
                      }}
                      className={`inline-flex shrink-0 min-h-[34px] items-center gap-1 rounded-lg px-3 py-1.5 text-[11px] font-semibold transition ${
                        isSelected
                          ? 'bg-emerald-600 text-white'
                          : 'border border-emerald-400/40 bg-emerald-500/15 text-emerald-100 hover:bg-emerald-600 hover:text-white'
                      }`}
                    >
                      {isSelected ? <Check className="h-3.5 w-3.5" /> : null}
                      {isSelected ? 'Selected' : 'Use Song'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

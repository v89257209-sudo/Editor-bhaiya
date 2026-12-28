import { useEffect, useRef, useState } from 'react';
import {
  Download,
  Film,
  Loader2,
  Music,
  Pause,
  Play,
  Plus,
  Scissors,
  Sparkles,
  Subtitles,
  Trash2,
  Upload,
} from 'lucide-react';
import { downloadTextFile, fileToBase64, formatSrt, transcribeAudio } from '../lib/studioApi';
import { SubtitleCue } from '../types/studio';

interface ClipItem {
  id: string;
  name: string;
  url: string;
  file: File;
  duration: number;
}

const FILTER_PRESETS = [
  { id: 'none', label: 'Natural', css: '' },
  { id: 'cinema', label: 'Cinema Cool', css: 'contrast(112%) saturate(92%) hue-rotate(8deg)' },
  { id: 'warm', label: 'Warm Film', css: 'sepia(24%) contrast(108%) saturate(118%)' },
  { id: 'noir', label: 'Noir B&W', css: 'grayscale(100%) contrast(125%)' },
  { id: 'vivid', label: 'Vivid Neon', css: 'contrast(115%) saturate(145%)' },
];

export function VideoEditorWorkspace() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgMusicRef = useRef<HTMLAudioElement | null>(null);
  const clipInputRef = useRef<HTMLInputElement | null>(null);
  const musicInputRef = useRef<HTMLInputElement | null>(null);
  const rafRef = useRef<number | null>(null);

  const [clips, setClips] = useState<ClipItem[]>([]);
  const [activeClipIdx, setActiveClipIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(10);
  const [currentTime, setCurrentTime] = useState(0);
  const [speed, setSpeed] = useState(1);

  // Filters & Effects
  const [filterPreset, setFilterPreset] = useState('none');
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [saturate, setSaturate] = useState(100);
  const [transition, setTransition] = useState<'none' | 'fade'>('fade');

  // Green Screen
  const [chromaEnabled, setChromaEnabled] = useState(false);
  const [chromaColor, setChromaColor] = useState('#00c853');
  const [chromaTolerance, setChromaTolerance] = useState(65);

  // Music
  const [musicName, setMusicName] = useState('');
  const [musicUrl, setMusicUrl] = useState<string | null>(null);
  const [musicVolume, setMusicVolume] = useState(0.35);

  // Subtitles / Auto Captions
  const [cues, setCues] = useState<SubtitleCue[]>([
    { id: 1, start: '00:00:00,000', end: '00:00:04,000', text: 'VISION AI STUDIO — Edit in Browser' },
  ]);
  const [showCaptions, setShowCaptions] = useState(true);
  const [transcribing, setTranscribing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeClip = clips[activeClipIdx] || null;

  const exportTimerRef = useRef<number | null>(null);

  const handleAddClips = (fileList: FileList | null) => {
    if (!fileList) return;
    setError(null);
    Array.from(fileList).forEach((file) => {
      if (!file.type.startsWith('video/')) {
        setError(`Skipped "${file.name}" — please select video files (MP4, WebM, MOV).`);
        return;
      }
      const url = URL.createObjectURL(file);
      const probe = document.createElement('video');
      probe.preload = 'metadata';
      probe.src = url;
      probe.onloadedmetadata = () => {
        const dur = Number.isFinite(probe.duration) ? probe.duration : 10;
        setClips((prev) => {
          const next = [
            ...prev,
            { id: `${Date.now()}-${Math.random()}`, name: file.name, url, file, duration: dur },
          ];
          if (prev.length === 0) {
            setTrimStart(0);
            setTrimEnd(Math.max(1, Number(dur.toFixed(1))));
          }
          return next;
        });
      };
      probe.onerror = () => {
        URL.revokeObjectURL(url);
        setError(`Could not load "${file.name}". Try an MP4 or WebM video clip.`);
      };
    });
    if (clipInputRef.current) clipInputRef.current.value = '';
  };

  useEffect(() => {
    if (activeClip) {
      setTrimStart(0);
      setTrimEnd(Math.max(1, Number(activeClip.duration.toFixed(1))));
      setCurrentTime(0);
      if (playing && videoRef.current) {
        videoRef.current.currentTime = 0;
        void videoRef.current.play().catch(() => {});
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeClipIdx, activeClip?.id]);

  useEffect(() => {
    return () => {
      if (exportTimerRef.current) window.clearTimeout(exportTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = speed;
    }
  }, [speed]);

  useEffect(() => {
    if (bgMusicRef.current) {
      bgMusicRef.current.volume = musicVolume;
    }
  }, [musicVolume]);

  // Continuous render loop onto canvas so Green Screen, Filters, Transitions, and Subtitles burn in live
  useEffect(() => {
    const drawFrame = () => {
      const canvas = canvasRef.current;
      const video = videoRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          ctx.clearRect(0, 0, w, h);

          // Studio dark backdrop behind green-screen cutouts
          const bgGrad = ctx.createLinearGradient(0, 0, w, h);
          bgGrad.addColorStop(0, '#0F172A');
          bgGrad.addColorStop(0.5, '#1E1B4B');
          bgGrad.addColorStop(1, '#09090F');
          ctx.fillStyle = bgGrad;
          ctx.fillRect(0, 0, w, h);

          if (video && activeClip && video.readyState >= 2) {
            const presetCss = FILTER_PRESETS.find((p) => p.id === filterPreset)?.css || '';
            ctx.filter = `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturate}%) ${presetCss}`;

            const vRatio = (video.videoWidth || 16) / (video.videoHeight || 9);
            const cRatio = w / h;
            let dw = w;
            let dh = h;
            if (vRatio > cRatio) {
              dw = w;
              dh = w / vRatio;
            } else {
              dh = h;
              dw = h * vRatio;
            }
            const dx = (w - dw) / 2;
            const dy = (h - dh) / 2;

            // Fade transition near clip trim boundaries
            let alpha = 1;
            if (transition === 'fade') {
              const t = video.currentTime;
              if (t - trimStart < 0.4) alpha = Math.max(0.15, (t - trimStart) / 0.4);
              else if (trimEnd - t < 0.4) alpha = Math.max(0.15, (trimEnd - t) / 0.4);
            }
            ctx.globalAlpha = alpha;
            ctx.drawImage(video, dx, dy, dw, dh);
            ctx.globalAlpha = 1;
            ctx.filter = 'none';

            if (chromaEnabled) {
              const frame = ctx.getImageData(0, 0, w, h);
              const d = frame.data;
              const rT = parseInt(chromaColor.slice(1, 3), 16);
              const gT = parseInt(chromaColor.slice(3, 5), 16);
              const bT = parseInt(chromaColor.slice(5, 7), 16);
              const maxD = chromaTolerance * 2.2;
              for (let i = 0; i < d.length; i += 4) {
                const dist = Math.hypot(d[i] - rT, d[i + 1] - gT, d[i + 2] - bT);
                if (dist < maxD) {
                  // Replace keyed pixel with gradient backdrop
                  d[i] = 20;
                  d[i + 1] = 24;
                  d[i + 2] = 52;
                }
              }
              ctx.putImageData(frame, 0, 0);
            }

            // Subtitle overlay
            if (showCaptions) {
              const t = video.currentTime;
              const activeCue = cues.find((c) => t >= timecodeToSec(c.start) && t <= timecodeToSec(c.end));
              if (activeCue) {
                ctx.font = '600 28px "Plus Jakarta Sans", system-ui, sans-serif';
                ctx.textAlign = 'center';
                const metrics = ctx.measureText(activeCue.text);
                const padX = 24;
                const boxW = Math.min(w - 60, metrics.width + padX * 2);
                ctx.fillStyle = 'rgba(9, 9, 15, 0.78)';
                ctx.beginPath();
                ctx.roundRect((w - boxW) / 2, h - 98, boxW, 52, 12);
                ctx.fill();
                ctx.fillStyle = '#FFFFFF';
                ctx.fillText(activeCue.text, w / 2, h - 63, w - 80);
                ctx.textAlign = 'left';
              }
            }
          }
        }
      }
      rafRef.current = requestAnimationFrame(drawFrame);
    };
    rafRef.current = requestAnimationFrame(drawFrame);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [
    activeClip,
    filterPreset,
    brightness,
    contrast,
    saturate,
    transition,
    trimStart,
    trimEnd,
    chromaEnabled,
    chromaColor,
    chromaTolerance,
    showCaptions,
    cues,
  ]);

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v || !activeClip) return;
    if (v.paused) {
      if (v.currentTime < trimStart || v.currentTime >= trimEnd) {
        v.currentTime = trimStart;
      }
      void v.play();
      if (bgMusicRef.current && musicUrl) void bgMusicRef.current.play();
      setPlaying(true);
    } else {
      v.pause();
      bgMusicRef.current?.pause();
      setPlaying(false);
    }
  };

  const handleTimeUpdate = () => {
    const v = videoRef.current;
    if (!v) return;
    setCurrentTime(v.currentTime);
    if (v.currentTime >= trimEnd) {
      if (activeClipIdx < clips.length - 1) {
        setActiveClipIdx((i) => i + 1);
      } else {
        v.pause();
        bgMusicRef.current?.pause();
        setPlaying(false);
      }
    }
  };

  const handleAutoCaptions = async () => {
    if (!activeClip) {
      setError('Upload a video clip first to generate auto captions.');
      return;
    }
    if (activeClip.file.size > 12 * 1024 * 1024) {
      setError('Auto captions require a clip under 12 MB for cloud transcription.');
      return;
    }
    setTranscribing(true);
    setError(null);
    try {
      const { base64, mimeType } = await fileToBase64(activeClip.file);
      const res = await transcribeAudio({
        audioBase64: base64,
        mimeType,
        prompt: 'Transcribe all spoken dialogue cleanly into short caption sentences.',
      });
      const sentences = res.transcript
        .split(/(?<=[.!?])\s+/)
        .map((s) => s.trim())
        .filter(Boolean);
      const perCue = Math.max(2, activeClip.duration / Math.max(1, sentences.length));
      setCues(
        sentences.map((text, idx) => ({
          id: idx + 1,
          start: secToTimecode(idx * perCue),
          end: secToTimecode(Math.min(activeClip.duration, (idx + 1) * perCue)),
          text,
        }))
      );
      setShowCaptions(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Auto caption transcription failed.');
    } finally {
      setTranscribing(false);
    }
  };

  const handleExportWebM = async () => {
    if (!canvasRef.current || !videoRef.current || !activeClip) {
      setError('Add a video clip before exporting.');
      return;
    }
    setExporting(true);
    setError(null);
    try {
      const stream = canvasRef.current.captureStream(30);
      const preferredMimes = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'];
      const chosenMime = preferredMimes.find((m) => MediaRecorder.isTypeSupported(m));
      const recorder = chosenMime ? new MediaRecorder(stream, { mimeType: chosenMime }) : new MediaRecorder(stream);
      const ext = (recorder.mimeType || chosenMime || 'video/webm').includes('mp4') ? 'mp4' : 'webm';
      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: recorder.mimeType || chosenMime || 'video/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `vision-edited-video.${ext}`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 2000);
        setExporting(false);
      };

      const v = videoRef.current;
      v.currentTime = trimStart;
      recorder.start();
      await v.play();
      const exportDurationMs = Math.max(500, ((trimEnd - trimStart) / speed) * 1000);
      if (exportTimerRef.current) window.clearTimeout(exportTimerRef.current);
      exportTimerRef.current = window.setTimeout(() => {
        v.pause();
        if (recorder.state !== 'inactive') recorder.stop();
      }, Math.min(exportDurationMs, 30000));
    } catch {
      setError('Video export is not supported in this browser session.');
      setExporting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      {/* Main Monitor & Timeline */}
      <div className="space-y-4 xl:col-span-8">
        <div className="rounded-2xl border border-white/[0.08] bg-[#11131E] p-4 sm:p-5">
          <div className="relative overflow-hidden rounded-xl border border-white/[0.06] bg-[#09090F]">
            <canvas ref={canvasRef} width={960} height={540} className="aspect-video w-full object-contain" />
            {!activeClip && (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
                <Film className="mb-3 h-10 w-10 text-violet-300/70" />
                <p className="font-display text-lg font-semibold text-white">Drop in video clips to start editing</p>
                <p className="mt-1 max-w-sm text-xs text-[#717994]">
                  Trim, merge, slow motion, green screen, filters, auto captions, subtitles, and background music — all rendered live in your browser.
                </p>
                <button
                  type="button"
                  onClick={() => clipInputRef.current?.click()}
                  className="vision-gradient-btn mt-5 inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-medium text-white"
                >
                  <Upload className="h-4 w-4" />
                  Add Video Clips
                </button>
              </div>
            )}
          </div>

          <video
            ref={videoRef}
            src={activeClip?.url}
            onTimeUpdate={handleTimeUpdate}
            onEnded={() => setPlaying(false)}
            className="hidden"
            playsInline
          />
          {musicUrl && <audio ref={bgMusicRef} src={musicUrl} loop className="hidden" />}

          {/* Transport Bar */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={togglePlay}
                disabled={!activeClip}
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-600 text-white hover:bg-violet-500 disabled:opacity-40"
                aria-label={playing ? 'Pause preview' : 'Play preview'}
              >
                {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              </button>
              <div className="font-mono text-xs tabular-nums text-[#E2E6F5]">
                {currentTime.toFixed(1)}s / {(activeClip?.duration || 0).toFixed(1)}s
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <input
                ref={clipInputRef}
                type="file"
                accept="video/*"
                multiple
                onChange={(e) => handleAddClips(e.target.files)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => clipInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-medium text-white hover:bg-white/[0.08]"
              >
                <Plus className="h-3.5 w-3.5" />
                Add / Merge Clip
              </button>
              <button
                type="button"
                onClick={handleExportWebM}
                disabled={exporting || !activeClip}
                className="vision-gradient-btn inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-white disabled:opacity-40"
              >
                {exporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                {exporting ? 'Recording WebM...' : 'Export WebM'}
              </button>
            </div>
          </div>

          {error && <p className="mt-3 text-xs text-rose-300">{error}</p>}
        </div>

        {/* Clip Timeline */}
        <div className="rounded-2xl border border-white/[0.08] bg-[#11131E] p-4">
          <div className="mb-3 flex items-center justify-between text-xs text-[#A1A8C0]">
            <span>Timeline Clips ({clips.length})</span>
            {activeClip && (
              <span className="font-mono tabular-nums text-[#717994]">
                Trim: {trimStart.toFixed(1)}s → {trimEnd.toFixed(1)}s
              </span>
            )}
          </div>
          {clips.length === 0 ? (
            <p className="rounded-lg border border-white/[0.05] bg-[#0B0D16] py-5 text-center text-xs text-[#717994]">
              No clips loaded yet. Add one or more videos to cut and merge.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {clips.map((clip, i) => (
                <div
                  key={clip.id}
                  onClick={() => setActiveClipIdx(i)}
                  className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs transition ${
                    i === activeClipIdx
                      ? 'border-violet-400/60 bg-violet-500/20 text-white'
                      : 'border-white/10 bg-[#0B0D16] text-[#A1A8C0]'
                  }`}
                >
                  <span className="max-w-[140px] truncate">{clip.name}</span>
                  <span className="font-mono tabular-nums text-[11px] text-[#717994]">
                    {clip.duration.toFixed(1)}s
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      URL.revokeObjectURL(clip.url);
                      setPlaying(false);
                      setClips((prev) => prev.filter((_, idx) => idx !== i));
                      setActiveClipIdx(0);
                    }}
                    className="text-[#717994] hover:text-rose-300"
                    aria-label="Remove clip"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {activeClip && (
            <div className="mt-4 grid grid-cols-1 gap-3 border-t border-white/[0.06] pt-4 sm:grid-cols-2">
              <div>
                <div className="mb-1 flex justify-between text-xs text-[#A1A8C0]">
                  <span className="inline-flex items-center gap-1">
                    <Scissors className="h-3 w-3" /> In Point
                  </span>
                  <span className="font-mono tabular-nums">{trimStart.toFixed(1)}s</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={Math.max(0, trimEnd - 0.5)}
                  step={0.1}
                  value={trimStart}
                  onChange={(e) => setTrimStart(Number(e.target.value))}
                  className="w-full accent-violet-500"
                />
              </div>
              <div>
                <div className="mb-1 flex justify-between text-xs text-[#A1A8C0]">
                  <span className="inline-flex items-center gap-1">
                    <Scissors className="h-3 w-3" /> Out Point
                  </span>
                  <span className="font-mono tabular-nums">{trimEnd.toFixed(1)}s</span>
                </div>
                <input
                  type="range"
                  min={Math.min(activeClip.duration, trimStart + 0.5)}
                  max={activeClip.duration}
                  step={0.1}
                  value={trimEnd}
                  onChange={(e) => setTrimEnd(Number(e.target.value))}
                  className="w-full accent-violet-500"
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Right Tools Panel */}
      <div className="space-y-4 xl:col-span-4">
        <div className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#11131E] p-5">
          {/* Speed / Slow Motion */}
          <div>
            <p className="mb-2 text-xs font-medium text-white">Speed & Slow Motion</p>
            <div className="grid grid-cols-5 gap-1.5">
              {[0.25, 0.5, 1, 1.5, 2].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSpeed(s)}
                  className={`rounded-lg py-1.5 font-mono text-xs transition ${
                    speed === s ? 'bg-violet-600 text-white' : 'border border-white/10 text-[#A1A8C0]'
                  }`}
                >
                  {s}×
                </button>
              ))}
            </div>
          </div>

          {/* Transitions */}
          <div className="border-t border-white/[0.06] pt-3">
            <p className="mb-2 text-xs font-medium text-white">Clip Transition</p>
            <div className="flex gap-2">
              {(['none', 'fade'] as const).map((tr) => (
                <button
                  key={tr}
                  type="button"
                  onClick={() => setTransition(tr)}
                  className={`flex-1 rounded-lg py-1.5 text-xs capitalize transition ${
                    transition === tr ? 'bg-violet-600 text-white' : 'border border-white/10 text-[#A1A8C0]'
                  }`}
                >
                  {tr === 'none' ? 'Hard Cut' : 'Smooth Fade'}
                </button>
              ))}
            </div>
          </div>

          {/* Filters */}
          <div className="border-t border-white/[0.06] pt-3">
            <p className="mb-2 text-xs font-medium text-white">Color Filters</p>
            <div className="flex flex-wrap gap-1.5">
              {FILTER_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setFilterPreset(p.id)}
                  className={`rounded-lg px-2.5 py-1.5 text-xs transition ${
                    filterPreset === p.id ? 'bg-violet-600 text-white' : 'border border-white/10 text-[#A1A8C0]'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <div className="mt-3 space-y-2">
              <MiniSlider label="Brightness" value={brightness} min={50} max={180} onChange={setBrightness} />
              <MiniSlider label="Contrast" value={contrast} min={50} max={180} onChange={setContrast} />
              <MiniSlider label="Saturation" value={saturate} min={0} max={200} onChange={setSaturate} />
            </div>
          </div>

          {/* Green Screen */}
          <div className="border-t border-white/[0.06] pt-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-medium text-white">Green Screen Chroma Key</span>
              <input
                type="checkbox"
                checked={chromaEnabled}
                onChange={(e) => setChromaEnabled(e.target.checked)}
                className="accent-violet-500"
              />
            </div>
            {chromaEnabled && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-[#A1A8C0]">
                  <span>Screen Color</span>
                  <input
                    type="color"
                    value={chromaColor}
                    onChange={(e) => setChromaColor(e.target.value)}
                    className="h-6 w-10 rounded border border-white/10 bg-transparent"
                  />
                </div>
                <MiniSlider label="Tolerance" value={chromaTolerance} min={10} max={140} onChange={setChromaTolerance} />
              </div>
            )}
          </div>

          {/* Background Music */}
          <div className="border-t border-white/[0.06] pt-3">
            <input
              ref={musicInputRef}
              type="file"
              accept="audio/*"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                if (musicUrl) URL.revokeObjectURL(musicUrl);
                setMusicName(file.name);
                setMusicUrl(URL.createObjectURL(file));
                if (musicInputRef.current) musicInputRef.current.value = '';
              }}
              className="hidden"
            />
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-white">
                <Music className="h-3.5 w-3.5 text-violet-300" /> Background Music
              </span>
              <button
                type="button"
                onClick={() => musicInputRef.current?.click()}
                className="text-xs text-violet-300 hover:text-violet-200"
              >
                {musicName ? 'Replace' : 'Add Track'}
              </button>
            </div>
            {musicName && (
              <div className="mt-2 space-y-2">
                <p className="truncate text-[11px] text-[#717994]">{musicName}</p>
                <MiniSlider
                  label="Volume"
                  value={Math.round(musicVolume * 100)}
                  min={0}
                  max={100}
                  onChange={(v) => setMusicVolume(v / 100)}
                />
              </div>
            )}
          </div>

          {/* Auto Captions & Subtitles */}
          <div className="border-t border-white/[0.06] pt-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-white">
                <Subtitles className="h-3.5 w-3.5 text-sky-300" /> Subtitles & Captions
              </span>
              <label className="flex items-center gap-1.5 text-[11px] text-[#A1A8C0]">
                <input
                  type="checkbox"
                  checked={showCaptions}
                  onChange={(e) => setShowCaptions(e.target.checked)}
                  className="accent-violet-500"
                />
                Show
              </label>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleAutoCaptions}
                disabled={transcribing || !activeClip}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-violet-400/30 bg-violet-500/15 py-2 text-xs font-medium text-violet-100 hover:bg-violet-500/25 disabled:opacity-40"
              >
                {transcribing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                Auto Captions
              </button>
              <button
                type="button"
                onClick={() => downloadTextFile('vision-captions.srt', formatSrt(cues))}
                className="inline-flex items-center justify-center gap-1 rounded-lg border border-white/10 px-3 py-2 text-xs text-white hover:bg-white/5"
              >
                SRT
              </button>
            </div>
            <div className="mt-2.5 max-h-40 space-y-2 overflow-y-auto vision-subtle-scroll">
              {cues.map((cue, idx) => (
                <input
                  key={cue.id}
                  value={cue.text}
                  onChange={(e) => {
                    const next = [...cues];
                    next[idx] = { ...cue, text: e.target.value };
                    setCues(next);
                  }}
                  className="w-full rounded-lg border border-white/10 bg-[#0B0D16] px-2.5 py-1.5 text-xs text-white outline-none focus:border-violet-500/60"
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function MiniSlider({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (n: number) => void;
}) {
  return (
    <div>
      <div className="flex justify-between text-[11px] text-[#A1A8C0]">
        <span>{label}</span>
        <span className="font-mono tabular-nums">{value}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-violet-500"
      />
    </div>
  );
}

function timecodeToSec(tc: string): number {
  const [hms, ms = '0'] = tc.replace('.', ',').split(',');
  const [h = 0, m = 0, s = 0] = hms.split(':').map(Number);
  return h * 3600 + m * 60 + s + Number(ms) / 1000;
}

function secToTimecode(sec: number): string {
  const whole = Math.floor(sec);
  const ms = Math.round((sec - whole) * 1000);
  const h = Math.floor(whole / 3600);
  const m = Math.floor((whole % 3600) / 60);
  const s = whole % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

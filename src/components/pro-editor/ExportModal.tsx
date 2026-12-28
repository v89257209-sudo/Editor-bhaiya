import { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Download, Film, Loader2, ShieldCheck, X } from 'lucide-react';
import {
  AspectRatio,
  ExportFps,
  ExportHistoryEntry,
  ExportResolution,
  ExportSettings,
  getExportDimensions,
  makeId,
  ProEditorProject,
} from './types';
import { renderCompositionFrame } from './renderEngine';

interface Props {
  open: boolean;
  project: ProEditorProject;
  totalDuration: number;
  mediaMap: Map<string, HTMLVideoElement | HTMLImageElement>;
  audioMap?: Map<string, HTMLAudioElement>;
  onClose: () => void;
  onExportComplete: (entry: ExportHistoryEntry) => void;
}

export function ExportModal({
  open,
  project,
  totalDuration,
  mediaMap,
  audioMap,
  onClose,
  onExportComplete,
}: Props) {
  const supportsNativeMp4 = useMemo(() => {
    if (typeof MediaRecorder === 'undefined') return false;
    return (
      MediaRecorder.isTypeSupported('video/mp4;codecs=avc1.42E01E,mp4a.40.2') ||
      MediaRecorder.isTypeSupported('video/mp4')
    );
  }, []);

  const [settings, setSettings] = useState<ExportSettings>({
    resolution: '1080p',
    fps: project.fps,
    aspectRatio: project.aspectRatio,
    format: supportsNativeMp4 ? 'mp4' : 'webm',
    quality: 'high',
    watermarkFree: true,
  });

  const [rendering, setRendering] = useState(false);
  const [progress, setProgress] = useState(0);
  const [outputUrl, setOutputUrl] = useState<string | null>(null);
  const [outputExt, setOutputExt] = useState<'mp4' | 'webm'>('webm');
  const [error, setError] = useState<string | null>(null);
  const cancelRef = useRef(false);

  useEffect(() => {
    if (open) {
      setSettings((s) => ({
        ...s,
        fps: project.fps,
        aspectRatio: project.aspectRatio,
      }));
      setError(null);
      setProgress(0);
      if (outputUrl) {
        URL.revokeObjectURL(outputUrl);
        setOutputUrl(null);
      }
      cancelRef.current = false;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, project.aspectRatio, project.fps]);

  if (!open) return null;

  const dims = getExportDimensions(settings.resolution, settings.aspectRatio);
  const effectiveDuration = Math.max(2, Math.min(totalDuration || 5, 180));

  const chooseMimeType = (): { mime: string; ext: 'mp4' | 'webm' } => {
    const can = (t: string) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(t);
    if (settings.format === 'mp4') {
      if (can('video/mp4;codecs=avc1.42E01E,mp4a.40.2')) {
        return { mime: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4' };
      }
      if (can('video/mp4')) {
        return { mime: 'video/mp4', ext: 'mp4' };
      }
    }
    if (can('video/webm;codecs=vp9')) {
      return { mime: 'video/webm;codecs=vp9', ext: 'webm' };
    }
    if (can('video/webm;codecs=vp8')) {
      return { mime: 'video/webm;codecs=vp8', ext: 'webm' };
    }
    return { mime: 'video/webm', ext: 'webm' };
  };

  const handleStartExport = async () => {
    setRendering(true);
    setProgress(0);
    setError(null);
    cancelRef.current = false;

    try {
      const offscreen = document.createElement('canvas');
      offscreen.width = dims.width;
      offscreen.height = dims.height;
      const ctx = offscreen.getContext('2d');
      if (!ctx) throw new Error('Unable to initialize render canvas.');

      const { mime, ext } = chooseMimeType();
      setOutputExt(ext);
      const bitrateMap = {
        standard: settings.resolution === '4k' ? 12_000_000 : 4_500_000,
        high: settings.resolution === '4k' ? 24_000_000 : 8_000_000,
        ultra: settings.resolution === '4k' ? 40_000_000 : 14_000_000,
      };

      const canvasStream = offscreen.captureStream(settings.fps);
      const recorder = MediaRecorder.isTypeSupported(mime)
        ? new MediaRecorder(canvasStream, { mimeType: mime, videoBitsPerSecond: bitrateMap[settings.quality] })
        : new MediaRecorder(canvasStream, { videoBitsPerSecond: bitrateMap[settings.quality] });

      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };

      const pauseAllMedia = () => {
        mediaMap.forEach((media) => {
          if (media instanceof HTMLVideoElement) media.pause();
        });
        audioMap?.forEach((aud) => aud.pause());
      };

      const done = new Promise<void>((resolve) => {
        recorder.onstop = () => {
          pauseAllMedia();
          if (!cancelRef.current) {
            const actualMime = recorder.mimeType || mime;
            const blob = new Blob(chunks, { type: actualMime });
            const url = URL.createObjectURL(blob);
            setOutputUrl(url);
            onExportComplete({
              id: makeId('exp'),
              projectName: project.name,
              resolution: settings.resolution,
              fps: settings.fps,
              aspectRatio: settings.aspectRatio,
              format: ext.toUpperCase(),
              duration: Number(effectiveDuration.toFixed(1)),
              watermarkFree: true,
              exportedAt: new Date().toISOString(),
            });
          }
          resolve();
        };
      });

      const mutedTrackIds = new Set(project.tracks.filter((t) => t.muted).map((t) => t.id));
      pauseAllMedia();
      recorder.start();
      const startPerf = performance.now();
      const durationMs = effectiveDuration * 1000;

      const tick = () => {
        if (cancelRef.current) {
          pauseAllMedia();
          if (recorder.state !== 'inactive') recorder.stop();
          return;
        }
        const elapsedMs = performance.now() - startPerf;
        const currentSec = elapsedMs / 1000;

        // Sync video & audio elements to their exact timeline offsets
        project.clips.forEach((clip) => {
          const inRange = currentSec >= clip.startTime && currentSec < clip.startTime + clip.duration;
          const localTime = Math.max(0, currentSec - clip.startTime);
          const media = mediaMap.get(clip.id);
          if (media instanceof HTMLVideoElement) {
            media.playbackRate = Math.max(0.25, Math.min(4, clip.speed));
            media.muted = true; // canvas capture stream is visual-only; audio muxing requires ffmpeg server
            if (inRange) {
              const target = clip.inPoint + localTime * clip.speed;
              if (Math.abs(media.currentTime - target) > 0.35) media.currentTime = target;
              if (media.paused) void media.play().catch(() => {});
            } else if (!media.paused) {
              media.pause();
            }
          }
          const aud = audioMap?.get(clip.id);
          if (aud) {
            aud.muted = mutedTrackIds.has(clip.trackId);
            if (inRange) {
              const target = clip.inPoint + localTime * clip.speed;
              if (Math.abs(aud.currentTime - target) > 0.35) aud.currentTime = target;
              if (aud.paused) void aud.play().catch(() => {});
            } else if (!aud.paused) {
              aud.pause();
            }
          }
        });

        renderCompositionFrame({
          ctx,
          width: dims.width,
          height: dims.height,
          currentTime: currentSec,
          tracks: project.tracks,
          clips: project.clips,
          mediaMap,
          showSafeZones: false,
        });

        setProgress(Math.min(99, Math.round((elapsedMs / durationMs) * 100)));

        if (elapsedMs < durationMs) {
          window.requestAnimationFrame(tick);
        } else {
          setProgress(100);
          pauseAllMedia();
          if (recorder.state !== 'inactive') recorder.stop();
        }
      };

      window.requestAnimationFrame(tick);
      await done;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export failed in this browser.');
    } finally {
      setRendering(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      onClick={() => !rendering && onClose()}
    >
      <div
        className="w-full max-w-xl rounded-2xl border border-white/10 bg-[#11131E] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-white/[0.08] pb-4">
          <div>
            <h3 className="font-display text-xl font-semibold text-white">Export Video</h3>
            <p className="mt-0.5 text-xs text-[#717994]">
              {project.name} · {dims.width}×{dims.height} · {effectiveDuration.toFixed(1)}s
            </p>
          </div>
          <button
            type="button"
            disabled={rendering}
            onClick={onClose}
            aria-label="Close export modal"
            className="rounded-lg p-1.5 text-[#717994] hover:bg-white/5 hover:text-white disabled:opacity-40"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          {/* Resolution */}
          <div>
            <p className="mb-2 text-xs font-medium text-[#A1A8C0]">Resolution</p>
            <div className="grid grid-cols-4 gap-2">
              {(['720p', '1080p', '2k', '4k'] as ExportResolution[]).map((res) => (
                <button
                  key={res}
                  type="button"
                  disabled={rendering}
                  onClick={() => setSettings((s) => ({ ...s, resolution: res }))}
                  className={`rounded-xl py-2 text-xs font-semibold uppercase transition ${
                    settings.resolution === res
                      ? 'vision-gradient-btn text-white'
                      : 'border border-white/10 bg-[#0B0D16] text-[#A1A8C0] hover:text-white'
                  }`}
                >
                  {res}
                </button>
              ))}
            </div>
          </div>

          {/* FPS & Aspect */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="mb-2 text-xs font-medium text-[#A1A8C0]">Frame Rate</p>
              <div className="grid grid-cols-4 gap-1.5">
                {([24, 30, 60, 120] as ExportFps[]).map((fps) => (
                  <button
                    key={fps}
                    type="button"
                    disabled={rendering}
                    onClick={() => setSettings((s) => ({ ...s, fps }))}
                    className={`rounded-lg py-2 font-mono text-xs transition ${
                      settings.fps === fps
                        ? 'bg-violet-600 text-white'
                        : 'border border-white/10 bg-[#0B0D16] text-[#A1A8C0]'
                    }`}
                  >
                    {fps}
                  </button>
                ))}
              </div>
              {settings.fps === 120 && (
                <p className="mt-1.5 text-[10px] text-amber-300">
                  120 FPS capture depends on your display refresh rate & GPU encoder.
                </p>
              )}
            </div>
            <div>
              <p className="mb-2 text-xs font-medium text-[#A1A8C0]">Aspect Ratio</p>
              <div className="grid grid-cols-3 gap-1.5">
                {(['16:9', '9:16', '1:1'] as AspectRatio[]).map((ar) => (
                  <button
                    key={ar}
                    type="button"
                    disabled={rendering}
                    onClick={() => setSettings((s) => ({ ...s, aspectRatio: ar }))}
                    className={`rounded-lg py-2 font-mono text-xs transition ${
                      settings.aspectRatio === ar
                        ? 'bg-violet-600 text-white'
                        : 'border border-white/10 bg-[#0B0D16] text-[#A1A8C0]'
                    }`}
                  >
                    {ar}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Format & Quality */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="mb-2 text-xs font-medium text-[#A1A8C0]">Container Format</p>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  disabled={rendering}
                  onClick={() => setSettings((s) => ({ ...s, format: 'mp4' }))}
                  className={`rounded-lg py-2 text-xs font-medium transition ${
                    settings.format === 'mp4'
                      ? 'bg-violet-600 text-white'
                      : 'border border-white/10 bg-[#0B0D16] text-[#A1A8C0]'
                  }`}
                >
                  MP4 {!supportsNativeMp4 && '*'}
                </button>
                <button
                  type="button"
                  disabled={rendering}
                  onClick={() => setSettings((s) => ({ ...s, format: 'webm' }))}
                  className={`rounded-lg py-2 text-xs font-medium transition ${
                    settings.format === 'webm'
                      ? 'bg-violet-600 text-white'
                      : 'border border-white/10 bg-[#0B0D16] text-[#A1A8C0]'
                  }`}
                >
                  WebM
                </button>
              </div>
              {!supportsNativeMp4 && settings.format === 'mp4' && (
                <p className="mt-1.5 text-[10px] text-amber-300">
                  * This browser encoder outputs native WebM VP9/VP8. MP4 H.264 exports automatically where supported.
                </p>
              )}
            </div>
            <div>
              <p className="mb-2 text-xs font-medium text-[#A1A8C0]">Render Quality</p>
              <select
                value={settings.quality}
                disabled={rendering}
                onChange={(e) => setSettings((s) => ({ ...s, quality: e.target.value as ExportSettings['quality'] }))}
                className="w-full rounded-lg border border-white/10 bg-[#0B0D16] px-3 py-2 text-xs text-white outline-none"
              >
                <option value="standard">Standard Bitrate</option>
                <option value="high">High Quality (Recommended)</option>
                <option value="ultra">Ultra Master Bitrate</option>
              </select>
            </div>
          </div>

          {/* Watermark-free guarantee */}
          <div className="flex items-start gap-3 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.08] p-3.5 text-xs text-emerald-100">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
            <div>
              <p className="font-semibold">Watermark-Free Export Enabled</p>
              <p className="mt-0.5 text-[11px] text-emerald-100/75">
                No automatic VISION AI branding is stamped on your original projects. Respect copyright and ownership of any third-party media you import. Browser canvas export encodes visual layers directly; multi-track audio muxing requires server-side FFmpeg (not yet enabled).
              </p>
            </div>
          </div>

          {error && <p className="text-xs text-rose-300">{error}</p>}

          {rendering && (
            <div className="space-y-2 rounded-xl border border-violet-400/25 bg-[#0B0D16] p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-2 text-white">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-violet-300" />
                  Rendering {dims.width}×{dims.height} @ {settings.fps}fps
                </span>
                <span className="font-mono tabular-nums text-violet-300">{progress}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-violet-500 to-sky-400 transition-all"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  cancelRef.current = true;
                }}
                className="text-xs text-rose-300 hover:text-rose-200"
              >
                Cancel Render
              </button>
            </div>
          )}

          {outputUrl && !rendering && (
            <div className="space-y-3 rounded-xl border border-emerald-400/30 bg-[#0B0D16] p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium text-emerald-300">
                  <CheckCircle2 className="h-4 w-4" />
                  Export Complete ({outputExt.toUpperCase()})
                </span>
                <a
                  href={outputUrl}
                  download={`${project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${settings.resolution}.${outputExt}`}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download File
                </a>
              </div>
              <video controls src={outputUrl} className="max-h-52 w-full rounded-lg bg-black" />
            </div>
          )}

          {!rendering && !outputUrl && (
            <button
              type="button"
              onClick={handleStartExport}
              className="vision-gradient-btn flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold text-white"
            >
              <Film className="h-4 w-4" />
              Render & Export Watermark-Free
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

import { useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, Download, Share2, X } from 'lucide-react';
import { probeBrowserCapabilities } from '../lib/mediaCapabilities';
import { AppView } from '../types/studio';
import { useToast } from '../contexts/ToastContext';

type ExportCategory = 'video' | 'image' | 'audio' | 'pdf' | 'gif';

const RESOLUTION_PRESETS = {
  '720p': { w: 1280, h: 720, bitrateMbps: 4 },
  '1080p': { w: 1920, h: 1080, bitrateMbps: 8 },
  '2k': { w: 2560, h: 1440, bitrateMbps: 16 },
  '4k': { w: 3840, h: 2160, bitrateMbps: 32 },
};

const RATIOS: Array<{ id: string; label: string; factor: [number, number] }> = [
  { id: '16:9', label: '16:9 Landscape', factor: [16, 9] },
  { id: '9:16', label: '9:16 Vertical', factor: [9, 16] },
  { id: '1:1', label: '1:1 Square', factor: [1, 1] },
  { id: '4:5', label: '4:5 Portrait', factor: [4, 5] },
];

interface Props {
  open: boolean;
  onClose: () => void;
  onNavigate: (view: AppView) => void;
}

export function QuickExportModal({ open, onClose, onNavigate }: Props) {
  const caps = useMemo(() => probeBrowserCapabilities(), []);
  const { notify } = useToast();

  const [category, setCategory] = useState<ExportCategory>('video');
  const [resKey, setResKey] = useState<'720p' | '1080p' | '2k' | '4k'>('1080p');
  const [ratio, setRatio] = useState('16:9');
  const [durationSec, setDurationSec] = useState(30);
  const [format, setFormat] = useState('mp4');
  const [customW, setCustomW] = useState(1920);
  const [customH, setCustomH] = useState(1080);
  const [useCustom, setUseCustom] = useState(false);

  if (!open) return null;

  const base = RESOLUTION_PRESETS[resKey];
  const rObj = RATIOS.find((r) => r.id === ratio) || RATIOS[0];
  const estW = useCustom
    ? Math.max(160, customW)
    : ratio === '16:9'
    ? base.w
    : ratio === '9:16'
    ? base.h
    : ratio === '1:1'
    ? base.h
    : Math.round(base.h * 0.8);
  const estH = useCustom
    ? Math.max(160, customH)
    : ratio === '16:9'
    ? base.h
    : ratio === '9:16'
    ? base.w
    : base.h;

  const estSizeMb = (() => {
    if (category === 'video') {
      return ((base.bitrateMbps * Math.max(1, durationSec)) / 8).toFixed(1);
    }
    if (category === 'image') {
      const px = estW * estH;
      return ((px * (format === 'png' ? 1.4 : 0.35)) / (1024 * 1024)).toFixed(2);
    }
    if (category === 'audio') {
      // 44.1kHz stereo 16-bit PCM ~10.6 MB/min
      return (((durationSec * 44100 * 4) / (1024 * 1024))).toFixed(1);
    }
    if (category === 'pdf') return '0.8–4.0';
    return ((Math.max(1, durationSec) * 0.55)).toFixed(1);
  })();

  const targetWorkspace: Record<ExportCategory, { label: string; view: AppView }> = {
    video: { label: 'Open Pro Editor Export', view: 'pro-editor' },
    image: { label: 'Open Export Center / Converter', view: 'export-center' },
    audio: { label: 'Open Audio & WAV Master', view: 'audio-lab' },
    pdf: { label: 'Open Docs & PDF Export', view: 'document-studio' },
    gif: { label: 'Open Animation GIF Export', view: 'animation-studio' },
  };

  const handleShare = async () => {
    const shareUrl = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: 'VISION AI STUDIO', text: 'Create videos, photos, 3D, audio & PDFs in one studio.', url: shareUrl });
      } else {
        await navigator.clipboard.writeText(shareUrl);
        notify({ title: 'Link copied', message: 'Studio URL copied to clipboard.', kind: 'success' });
      }
    } catch {
      notify({ title: 'Share cancelled', kind: 'info' });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-4" onClick={onClose}>
      <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-white/10 bg-[#10121e] shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-4">
          <div>
            <h2 className="font-display text-lg font-bold text-white">Simple Export Planner</h2>
            <p className="text-xs text-[#717994]">Watermark-free export · Live device format check & file size estimate</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close export panel" className="rounded-lg p-2 text-[#717994] hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <div className="flex flex-wrap gap-1.5 rounded-xl bg-[#0b0d16] p-1">
            {(['video', 'image', 'audio', 'pdf', 'gif'] as ExportCategory[]).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => {
                  setCategory(c);
                  setFormat(c === 'video' ? (caps.videoMp4 ? 'mp4' : 'webm') : c === 'image' ? 'png' : c === 'audio' ? 'wav' : c);
                }}
                className={`flex-1 rounded-lg px-3 py-2 text-xs font-medium capitalize ${
                  category === c ? 'bg-violet-600 text-white' : 'text-[#A1A8C0] hover:text-white'
                }`}
              >
                {c}
              </button>
            ))}
          </div>

          {(category === 'video' || category === 'image') && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="space-y-1 text-xs">
                <span className="text-[#A1A8C0]">Quality / Resolution</span>
                <select value={resKey} onChange={(e) => { setUseCustom(false); setResKey(e.target.value as typeof resKey); }} className="w-full rounded-lg border border-white/10 bg-[#0b0d16] px-3 py-2.5 text-white">
                  <option value="720p">720p HD</option>
                  <option value="1080p">1080p Full HD</option>
                  <option value="2k">2K QHD</option>
                  <option value="4k" disabled={!caps.supports4kCanvas}>4K Ultra HD</option>
                </select>
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-[#A1A8C0]">Aspect Ratio</span>
                <select value={ratio} onChange={(e) => { setUseCustom(false); setRatio(e.target.value); }} className="w-full rounded-lg border border-white/10 bg-[#0b0d16] px-3 py-2.5 text-white">
                  {RATIOS.map((r) => (
                    <option key={r.id} value={r.id}>{r.label}</option>
                  ))}
                </select>
              </label>
              <label className="flex items-center gap-2 text-xs text-[#CBD5E1] sm:col-span-2">
                <input type="checkbox" checked={useCustom} onChange={(e) => setUseCustom(e.target.checked)} className="accent-violet-500" />
                Use custom resolution ({rObj.id})
              </label>
              {useCustom && (
                <>
                  <input type="number" min={160} max={caps.maxCanvasSide} value={customW} onChange={(e) => setCustomW(Number(e.target.value))} className="rounded-lg border border-white/10 bg-[#0b0d16] px-3 py-2 text-xs text-white" placeholder="Width" />
                  <input type="number" min={160} max={caps.maxCanvasSide} value={customH} onChange={(e) => setCustomH(Number(e.target.value))} className="rounded-lg border border-white/10 bg-[#0b0d16] px-3 py-2 text-xs text-white" placeholder="Height" />
                </>
              )}
            </div>
          )}

          {(category === 'video' || category === 'audio' || category === 'gif') && (
            <label className="block space-y-1 text-xs">
              <div className="flex justify-between text-[#A1A8C0]">
                <span>Estimated Duration</span>
                <span className="font-mono tabular-nums text-white">{durationSec}s</span>
              </div>
              <input type="range" min={3} max={180} value={durationSec} onChange={(e) => setDurationSec(Number(e.target.value))} className="w-full accent-violet-500" />
            </label>
          )}

          <div className="grid grid-cols-2 gap-3 text-xs">
            <label className="space-y-1">
              <span className="text-[#A1A8C0]">Format</span>
              <select value={format} onChange={(e) => setFormat(e.target.value)} className="w-full rounded-lg border border-white/10 bg-[#0b0d16] px-3 py-2 text-white">
                {category === 'video' && (
                  <>
                    <option value="mp4">{caps.videoMp4 ? 'MP4 (Native H.264)' : 'MP4 (browser uses WebM fallback)'}</option>
                    <option value="webm">WebM (VP9 / VP8)</option>
                  </>
                )}
                {category === 'image' && (
                  <>
                    <option value="png">PNG (Transparent OK)</option>
                    <option value="jpeg">JPG</option>
                    <option value="webp">WEBP</option>
                  </>
                )}
                {category === 'audio' && <option value="wav">WAV (16-bit stereo PCM)</option>}
                {category === 'pdf' && <option value="pdf">PDF (Multi-page)</option>}
                {category === 'gif' && <option value="gif">GIF (Animated GIF89a)</option>}
              </select>
            </label>
            <div className="flex flex-col justify-center rounded-xl border border-white/[0.08] bg-[#0b0d16] px-3.5 py-2">
              <span className="text-[11px] text-[#717994]">Est. Size · Dimensions</span>
              <span className="font-mono text-sm font-semibold tabular-nums text-sky-300">~{estSizeMb} MB</span>
              {(category === 'video' || category === 'image') && (
                <span className="font-mono text-[10px] text-[#717994]">{estW}×{estH}px</span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-emerald-400/20 bg-emerald-500/[0.07] px-3.5 py-2.5 text-xs text-emerald-100">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            <span>Zero forced watermarks on your original exports.</span>
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                onNavigate(targetWorkspace[category].view);
                onClose();
                notify({
                  title: `Ready to export ${category.toUpperCase()}`,
                  message: `Opened ${targetWorkspace[category].label.replace('Open ', '')}.`,
                  kind: 'info',
                });
              }}
              className="vision-gradient-btn flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs font-semibold text-white"
            >
              <Download className="h-4 w-4" />
              {targetWorkspace[category].label}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => void handleShare()}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-[#0b0d16] px-4 py-3 text-xs font-medium text-white hover:border-violet-400/40"
            >
              <Share2 className="h-3.5 w-3.5" />
              Share
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

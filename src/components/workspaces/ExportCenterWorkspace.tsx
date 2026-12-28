import { useMemo, useRef, useState } from 'react';
import { Calendar, CheckCircle2, Download, Plus, Sparkles, Trash2, Upload, XCircle } from 'lucide-react';
import { PDFDocument } from 'pdf-lib';
import { probeBrowserCapabilities, triggerBlobDownload } from '../../lib/mediaCapabilities';

interface CalendarEntry {
  id: string;
  date: string;
  platform: string;
  title: string;
  hashtags: string;
}

const CAL_KEY = 'vision_content_calendar_v1';

function loadCalendar(): CalendarEntry[] {
  try {
    const raw = localStorage.getItem(CAL_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function ExportCenterWorkspace() {
  const caps = useMemo(() => probeBrowserCapabilities(), []);
  const convRef = useRef<HTMLInputElement | null>(null);
  const importBackupRef = useRef<HTMLInputElement | null>(null);

  const [convSrc, setConvSrc] = useState<string | null>(null);
  const [convName, setConvName] = useState('export');
  const [convFmt, setConvFmt] = useState<'png' | 'jpeg' | 'webp' | 'pdf'>('webp');
  const [convPreset, setConvPreset] = useState<'original' | '720p' | '1080p' | '2k' | '4k' | '8k'>('original');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Content Calendar & AI Hashtags
  const [entries, setEntries] = useState<CalendarEntry[]>(loadCalendar);
  const [calDate, setCalDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [calPlatform, setCalPlatform] = useState('YouTube Shorts');
  const [calTitle, setCalTitle] = useState('');
  const [hashtagTopic, setHashtagTopic] = useState('');
  const [hashtagsOut, setHashtagsOut] = useState('');
  const [aiBusy, setAiBusy] = useState(false);

  const saveEntries = (next: CalendarEntry[]) => {
    setEntries(next);
    try {
      localStorage.setItem(CAL_KEY, JSON.stringify(next));
    } catch {
      // Storage full
    }
  };

  const handleConvertUpload = (files: FileList | null) => {
    const f = files?.[0];
    if (!f || !f.type.startsWith('image/')) return;
    setConvName(f.name.replace(/\.[^.]+$/, ''));
    const r = new FileReader();
    r.onload = () => setConvSrc(String(r.result));
    r.readAsDataURL(f);
    if (convRef.current) convRef.current.value = '';
  };

  const runConversion = async () => {
    if (!convSrc) return;
    if (convPreset === '8k' && !caps.supports8kCanvas) {
      setStatusMsg('This browser/GPU reports less than 8192px max canvas size. Try 4K instead.');
      return;
    }
    const img = await new Promise<HTMLImageElement | null>((res) => {
      const el = new Image();
      el.onload = () => res(el);
      el.onerror = () => res(null);
      el.src = convSrc;
    });
    if (!img) return;
    const widths: Record<typeof convPreset, number> = {
      original: img.naturalWidth,
      '720p': 1280,
      '1080p': 1920,
      '2k': 2560,
      '4k': 3840,
      '8k': 7680,
    };
    const tw = Math.min(caps.maxCanvasSide, widths[convPreset]);
    const th = Math.max(1, Math.round((img.naturalHeight / Math.max(1, img.naturalWidth)) * tw));
    const c = document.createElement('canvas');
    c.width = tw;
    c.height = th;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    if (convFmt === 'jpeg') {
      ctx.fillStyle = '#09090F';
      ctx.fillRect(0, 0, tw, th);
    }
    ctx.drawImage(img, 0, 0, tw, th);

    if (convFmt === 'pdf') {
      const doc = await PDFDocument.create();
      const embedded = await doc.embedPng(c.toDataURL('image/png'));
      const page = doc.addPage([tw, th]);
      page.drawImage(embedded, { x: 0, y: 0, width: tw, height: th });
      const bytes = await doc.save();
      triggerBlobDownload(new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }), `${convName}-${convPreset}.pdf`);
    } else {
      const blob = await new Promise<Blob | null>((res) =>
        c.toBlob(res, `image/${convFmt}`, convFmt === 'png' ? undefined : 0.92)
      );
      if (blob) triggerBlobDownload(blob, `${convName}-${convPreset}.${convFmt === 'jpeg' ? 'jpg' : convFmt}`);
    }
    setStatusMsg(`Converted ${tw}×${th} ${convFmt.toUpperCase()} (watermark-free).`);
  };

  const generateHashtags = async () => {
    if (!hashtagTopic.trim()) return;
    setAiBusy(true);
    try {
      const res = await fetch('/api/ai/write', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          toolId: 'social-hashtags',
          prompt: `Provide 12 concise, relevant hashtags and a 1-sentence hook caption for: ${hashtagTopic.trim()}`,
          style: 'Clean',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to generate hashtags.');
      setHashtagsOut(data.output || '');
    } catch (e) {
      setStatusMsg(e instanceof Error ? e.message : 'Hashtag helper failed.');
    } finally {
      setAiBusy(false);
    }
  };

  const exportFullBackup = () => {
    const payload = {
      app: 'VISION AI STUDIO',
      exportedAt: new Date().toISOString(),
      calendar: entries,
      proEditorProjects: localStorage.getItem('vision_pro_editor_projects_v1') || null,
    };
    triggerBlobDownload(
      new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }),
      'vision-studio-backup.vision.json'
    );
    setStatusMsg('Exported local studio backup (.vision.json).');
  };

  const importFullBackup = (files: FileList | null) => {
    const f = files?.[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        const parsed = JSON.parse(String(r.result));
        if (Array.isArray(parsed.calendar)) saveEntries(parsed.calendar);
        if (typeof parsed.proEditorProjects === 'string') {
          localStorage.setItem('vision_pro_editor_projects_v1', parsed.proEditorProjects);
        }
        setStatusMsg('Imported studio backup successfully.');
      } catch {
        setStatusMsg('Invalid .vision.json backup file.');
      }
    };
    r.readAsText(f);
    if (importBackupRef.current) importBackupRef.current.value = '';
  };

  const capabilityRows = [
    { label: 'WebGL2 3D Engine', ok: caps.webgl2, detail: caps.isSoftwareGl ? 'Software WebGL fallback active' : 'Hardware GPU acceleration' },
    { label: 'WebGPU API', ok: caps.webgpu, detail: caps.webgpu ? 'Available in this browser' : 'Not supported in this browser' },
    { label: 'MP4 Video Export', ok: caps.videoMp4, detail: caps.videoMp4 ? 'Native H.264 MediaRecorder supported' : 'Falls back to WebM VP9/VP8' },
    { label: 'WebM VP9 / VP8 Export', ok: caps.videoWebmVp9 || caps.videoWebmVp8, detail: caps.videoWebmVp9 ? 'VP9 & VP8 supported' : caps.videoWebmVp8 ? 'VP8 supported' : 'Unavailable' },
    { label: 'MOV (QuickTime) Recording', ok: caps.videoMov, detail: caps.videoMov ? 'Supported' : 'Not supported by browser MediaRecorder' },
    { label: 'WAV Audio Mastering', ok: caps.audioOfflineRender, detail: caps.audioOfflineRender ? 'OfflineAudioContext available' : 'Unavailable' },
    { label: '4K / 8K Canvas Export', ok: caps.supports4kCanvas, detail: `Max texture side: ${caps.maxCanvasSide}px (${caps.supports8kCanvas ? '4K & 8K ok' : 'up to 4K'})` },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold text-white">Export Center, Social Calendar & Backup</h2>
        <p className="text-xs text-[#A1A8C0]">
          Live browser capability matrix · Quick image/PDF converter · AI hashtag helper · Content calendar · Local backup snapshots
        </p>
      </div>

      {statusMsg && <div className="rounded-xl border border-sky-400/25 bg-sky-500/10 px-4 py-2.5 text-xs text-sky-100">{statusMsg}</div>}

      {/* Live Capability Probe */}
      <section className="rounded-2xl border border-white/[0.08] bg-[#11131E] p-5">
        <h3 className="font-display text-base font-semibold text-white">Live Device Format & Resolution Support</h3>
        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {capabilityRows.map((row) => (
            <div key={row.label} className="flex items-start gap-2.5 rounded-xl border border-white/[0.06] bg-[#0B0D16] p-3">
              {row.ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" /> : <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />}
              <div>
                <p className="text-xs font-medium text-white">{row.label}</p>
                <p className="text-[11px] text-[#717994]">{row.detail}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Quick Format Converter */}
        <section className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#11131E] p-5">
          <h3 className="font-display text-base font-semibold text-white">Quick Image & PDF Converter</h3>
          <input ref={convRef} type="file" accept="image/*" className="hidden" onChange={(e) => handleConvertUpload(e.target.files)} />
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => convRef.current?.click()} className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#0B0D16] px-3.5 py-2 text-xs text-white">
              <Upload className="h-3.5 w-3.5" />
              Select Image
            </button>
            <select value={convPreset} onChange={(e) => setConvPreset(e.target.value as typeof convPreset)} className="rounded-lg border border-white/10 bg-[#0B0D16] px-2.5 py-2 text-xs text-white">
              <option value="original">Original Size</option>
              <option value="720p">720p (1280w)</option>
              <option value="1080p">1080p (1920w)</option>
              <option value="2k">2K (2560w)</option>
              <option value="4k">4K (3840w)</option>
              <option value="8k" disabled={!caps.supports8kCanvas}>8K (7680w){!caps.supports8kCanvas ? ' — unsupported' : ''}</option>
            </select>
            <select value={convFmt} onChange={(e) => setConvFmt(e.target.value as typeof convFmt)} className="rounded-lg border border-white/10 bg-[#0B0D16] px-2.5 py-2 text-xs text-white">
              <option value="png">PNG</option>
              <option value="jpeg">JPG</option>
              <option value="webp">WEBP</option>
              <option value="pdf">PDF</option>
            </select>
            <button type="button" disabled={!convSrc} onClick={() => void runConversion()} className="vision-gradient-btn inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-white disabled:opacity-40">
              <Download className="h-3.5 w-3.5" />
              Convert
            </button>
          </div>
          {convSrc && <img src={convSrc} alt="Conversion preview" className="max-h-40 rounded-lg border border-white/10 object-contain" />}

          <div className="border-t border-white/[0.07] pt-4">
            <h4 className="text-xs font-semibold text-white">Local Studio Backup (.vision.json)</h4>
            <p className="mt-1 text-[11px] text-[#717994]">Export or restore your local content calendar and Pro Editor snapshot history.</p>
            <input ref={importBackupRef} type="file" accept=".json" className="hidden" onChange={(e) => importFullBackup(e.target.files)} />
            <div className="mt-3 flex gap-2">
              <button type="button" onClick={exportFullBackup} className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#0B0D16] px-3 py-2 text-xs text-white">
                <Download className="h-3.5 w-3.5" />
                Export Backup
              </button>
              <button type="button" onClick={() => importBackupRef.current?.click()} className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#0B0D16] px-3 py-2 text-xs text-white">
                <Upload className="h-3.5 w-3.5" />
                Import Backup
              </button>
            </div>
          </div>
        </section>

        {/* Content Calendar & AI Hashtags */}
        <section className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#11131E] p-5">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-violet-300" />
            <h3 className="font-display text-base font-semibold text-white">Social Content Calendar & Hashtags</h3>
          </div>

          <div className="flex gap-2">
            <input value={hashtagTopic} onChange={(e) => setHashtagTopic(e.target.value)} placeholder="Video topic for AI hashtags..." className="flex-1 rounded-lg border border-white/10 bg-[#0B0D16] px-3 py-2 text-xs text-white outline-none" />
            <button type="button" disabled={aiBusy} onClick={() => void generateHashtags()} className="vision-gradient-btn inline-flex items-center gap-1 rounded-lg px-3 py-2 text-xs font-semibold text-white disabled:opacity-50 whitespace-nowrap">
              <Sparkles className="h-3.5 w-3.5" />
              {aiBusy ? '...' : 'Suggest'}
            </button>
          </div>
          {hashtagsOut && <div className="max-h-28 overflow-y-auto whitespace-pre-wrap rounded-lg border border-white/[0.07] bg-[#0B0D16] p-3 text-[11px] text-[#CBD5E1]">{hashtagsOut}</div>}

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <input type="date" value={calDate} onChange={(e) => setCalDate(e.target.value)} className="rounded-lg border border-white/10 bg-[#0B0D16] px-2.5 py-2 text-xs text-white" />
            <select value={calPlatform} onChange={(e) => setCalPlatform(e.target.value)} className="rounded-lg border border-white/10 bg-[#0B0D16] px-2.5 py-2 text-xs text-white">
              <option>YouTube Shorts</option>
              <option>YouTube Video</option>
              <option>Instagram Reels</option>
              <option>Facebook Video</option>
              <option>TikTok</option>
            </select>
            <input value={calTitle} onChange={(e) => setCalTitle(e.target.value)} placeholder="Post title" className="rounded-lg border border-white/10 bg-[#0B0D16] px-2.5 py-2 text-xs text-white" />
          </div>
          <button
            type="button"
            onClick={() => {
              if (!calTitle.trim()) return;
              saveEntries([{ id: `c-${Date.now()}`, date: calDate, platform: calPlatform, title: calTitle.trim(), hashtags: hashtagsOut.slice(0, 120) }, ...entries]);
              setCalTitle('');
            }}
            className="inline-flex items-center gap-1 rounded-lg bg-violet-600 px-3.5 py-2 text-xs font-medium text-white"
          >
            <Plus className="h-3.5 w-3.5" />
            Schedule Slot
          </button>

          <div className="max-h-40 space-y-1.5 overflow-y-auto vision-subtle-scroll">
            {entries.length === 0 ? (
              <p className="py-4 text-center text-xs text-[#717994]">No scheduled posts yet.</p>
            ) : (
              entries.map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.06] bg-[#0B0D16] px-3 py-2 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-white">{item.title}</p>
                    <p className="text-[11px] text-[#717994]">{item.date} · {item.platform}</p>
                  </div>
                  <button type="button" onClick={() => saveEntries(entries.filter((x) => x.id !== item.id))} className="text-[#717994] hover:text-rose-400">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

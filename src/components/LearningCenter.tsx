import { useMemo, useState } from 'react';
import { ArrowRight, BookOpen, HardDrive, Keyboard, Search, Sparkles, Wrench } from 'lucide-react';
import { AppView, StudioSectionId } from '../types/studio';
import { estimateLocalStorageUsage } from '../hooks/useStudioPrefs';
import { useToast } from '../contexts/ToastContext';

const LESSONS: Array<{ title: string; level: string; duration: string; summary: string; view: AppView; section?: StudioSectionId; toolId?: string }> = [
  { title: 'Edit Your First Short or Reel', level: 'Beginner', duration: '3 min', summary: 'Import clips, split on beats, add captions, and export 9:16 watermark-free.', view: 'pro-editor' },
  { title: 'Color Grade Photos with RGB Curves', level: 'Beginner', duration: '2 min', summary: 'Use presets, lift/gamma/gain wheels, and batch grade multiple photos.', view: 'photo-studio' },
  { title: 'Design a YouTube Thumbnail or Logo', level: 'Beginner', duration: '3 min', summary: 'Pick a template, apply Neon/3D/Curved text, and export SVG or PNG.', view: 'design-studio' },
  { title: 'Build & Export a 3D Logo Scene', level: 'Intermediate', duration: '4 min', summary: 'Add extruded 3D text, switch lighting rigs, and export GLB or transparent PNG.', view: 'studio-3d' },
  { title: 'Animate a Talking Avatar or GIF', level: 'Intermediate', duration: '3 min', summary: 'Use onion-skin frames or live audio lip-sync and export animated GIF89a.', view: 'animation-studio' },
  { title: 'Produce a Beat & Master to WAV', level: 'Intermediate', duration: '4 min', summary: 'Program drums, tweak 3-band EQ, record voiceover, and render stereo WAV.', view: 'audio-lab' },
  { title: 'Turn Images & Slides into PDFs', level: 'Beginner', duration: '2 min', summary: 'Draft AI slides, merge PDFs with page numbers, or scan paper documents.', view: 'document-studio' },
];

const FAQS = [
  { q: 'Are my exported videos and images watermark-free?', a: 'Yes. Original exports created in Pro Editor, Photo Studio, Design Studio, 3D Studio, Animation Lab, Audio Lab, and Docs & PDF never add a forced VISION AI watermark.' },
  { q: 'Why do some AI video or image tools say unavailable?', a: 'Direct AI video synthesis, neural image generation, and AI music audio rendering require a paid external API key. Storyboards, scripts, TTS voiceovers, transcription, and all local creative studios work immediately for free.' },
  { q: 'How do I fix a blurry or dark photo?', a: 'Open Photo & Color Studio, try the "Crisp Portrait" preset, raise Shadows (+18) and Exposure (+6), and adjust Sharpen slightly before exporting PNG/JPG/WEBP.' },
  { q: 'Why does video export save as WebM instead of MP4?', a: 'Some browsers (like Chrome desktop/Android) record native WebM VP9/VP8 when H.264 MP4 recording is not exposed by MediaRecorder. You can check live codec support inside Export Center.' },
  { q: 'How do I avoid losing project work on reload?', a: 'Text scripts, storyboards, and Pro Editor snapshots auto-save locally and can be backed up to Firebase when signed in. Raw multi-MB video/audio files stay on your device, so keep originals and re-link them if needed.' },
  { q: 'Does VISION AI STUDIO work well on Android phones?', a: 'Yes. Heavy editing studios are lazy-loaded for speed, timeline drag handles are touch-sized, and mobile navigation keeps key tools reachable without horizontal scrolling.' },
];

const SHORTCUTS = [
  { keys: '⌘K / Ctrl+K', action: 'Global search across every studio and tool' },
  { keys: 'Space', action: 'Play / pause in Pro Editor' },
  { keys: 'Ctrl+Z / Ctrl+Shift+Z', action: 'Undo / redo editing step' },
  { keys: 'Delete / Backspace', action: 'Remove selected timeline clip' },
  { keys: 'G / R / S', action: 'Move / Rotate / Scale gizmo in 3D Studio' },
  { keys: 'H', action: 'Collapse or expand 3D control dock' },
];

interface Props {
  onNavigate: (view: AppView, section?: StudioSectionId, toolId?: string) => void;
  onOpenAssistant: () => void;
}

export function LearningCenter({ onNavigate, onOpenAssistant }: Props) {
  const [faqQuery, setFaqQuery] = useState('');
  const { history, clearHistory } = useToast();
  const storage = useMemo(() => estimateLocalStorageUsage(), []);

  const filteredFaqs = FAQS.filter(
    (f) =>
      !faqQuery.trim() ||
      f.q.toLowerCase().includes(faqQuery.toLowerCase()) ||
      f.a.toLowerCase().includes(faqQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">Help & Learning Center</h2>
          <p className="mt-1 text-xs text-[#A1A8C0]">
            Quick guides, sample workflows, keyboard shortcuts, searchable FAQs, and device storage health.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenAssistant}
          className="vision-gradient-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold text-white"
        >
          <Sparkles className="h-3.5 w-3.5" />
          Ask Troubleshooting Assistant
        </button>
      </div>

      {/* Quick Lessons */}
      <section className="rounded-2xl border border-white/[0.08] bg-[#11131E] p-5">
        <div className="mb-4 flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-violet-300" />
          <h3 className="font-display text-base font-semibold text-white">Step-by-Step Studio Guides</h3>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {LESSONS.map((l) => (
            <button
              key={l.title}
              type="button"
              onClick={() => onNavigate(l.view, l.section, l.toolId)}
              className="group flex flex-col justify-between rounded-xl border border-white/[0.07] bg-[#0B0D16] p-4 text-left transition hover:border-violet-400/45"
            >
              <div>
                <p className="text-[11px] text-[#717994]">{l.level} · {l.duration}</p>
                <p className="mt-1 text-sm font-semibold text-white group-hover:text-violet-200">{l.title}</p>
                <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">{l.summary}</p>
              </div>
              <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-sky-300">
                Try it now
                <ArrowRight className="h-3 w-3" />
              </span>
            </button>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Searchable FAQs */}
        <section className="space-y-3 rounded-2xl border border-white/[0.08] bg-[#11131E] p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-semibold text-white">Frequently Asked Questions</h3>
            <div className="relative w-full sm:w-56">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#5B637E]" />
              <input
                value={faqQuery}
                onChange={(e) => setFaqQuery(e.target.value)}
                placeholder="Search help..."
                className="w-full rounded-lg border border-white/10 bg-[#0B0D16] py-1.5 pl-8 pr-3 text-xs text-white outline-none focus:border-violet-400"
              />
            </div>
          </div>
          <div className="space-y-2.5">
            {filteredFaqs.map((f) => (
              <div key={f.q} className="rounded-xl border border-white/[0.06] bg-[#0B0D16] p-3.5">
                <p className="text-xs font-semibold text-white">{f.q}</p>
                <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">{f.a}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Shortcuts, Storage & Recent Notifications */}
        <div className="space-y-5 lg:col-span-5">
          <section className="rounded-2xl border border-white/[0.08] bg-[#11131E] p-5">
            <div className="mb-3 flex items-center gap-2">
              <Keyboard className="h-4 w-4 text-sky-300" />
              <h3 className="font-display text-base font-semibold text-white">Keyboard Shortcuts</h3>
            </div>
            <div className="space-y-2">
              {SHORTCUTS.map((s) => (
                <div key={s.keys} className="flex items-center justify-between gap-3 border-b border-white/[0.05] pb-2 text-xs last:border-0 last:pb-0">
                  <span className="text-[#CBD5E1]">{s.action}</span>
                  <kbd className="shrink-0 rounded border border-white/15 bg-[#0B0D16] px-2 py-0.5 font-mono text-[10px] text-violet-200">{s.keys}</kbd>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-white/[0.08] bg-[#11131E] p-5">
            <div className="mb-2 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <HardDrive className="h-4 w-4 text-emerald-300" />
                <h3 className="font-display text-base font-semibold text-white">Local Storage Usage</h3>
              </div>
              <span className="font-mono text-xs tabular-nums text-[#A1A8C0]">
                {storage.usedKb} KB / {Math.round(storage.quotaKb / 1024)} MB
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
              <div
                className={`h-full rounded-full ${storage.percent > 80 ? 'bg-amber-400' : 'bg-gradient-to-r from-violet-500 to-sky-400'}`}
                style={{ width: `${Math.max(2, storage.percent)}%` }}
              />
            </div>
            <p className="mt-2 text-[11px] text-[#717994]">
              Exports & uploaded videos stay outside browser storage. Use Export Center to download `.vision.json` backups anytime.
            </p>
          </section>

          <section className="rounded-2xl border border-white/[0.08] bg-[#11131E] p-5">
            <div className="mb-2 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Wrench className="h-4 w-4 text-amber-300" />
                <h3 className="font-display text-base font-semibold text-white">Recent Activity Log</h3>
              </div>
              {history.length > 0 && (
                <button type="button" onClick={clearHistory} className="text-[11px] text-[#717994] hover:text-white">
                  Clear
                </button>
              )}
            </div>
            {history.length === 0 ? (
              <p className="text-xs text-[#717994]">Notifications from exports, saves, and errors appear here.</p>
            ) : (
              <div className="max-h-36 space-y-1.5 overflow-y-auto vision-subtle-scroll">
                {history.slice(0, 8).map((item) => (
                  <div key={item.id} className="text-xs">
                    <span className="font-medium text-white">{item.title}</span>
                    {item.message && <span className="text-[#717994]"> · {item.message}</span>}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

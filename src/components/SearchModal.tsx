import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Search, X } from 'lucide-react';
import { STUDIO_SECTIONS, STUDIO_TOOLS } from '../data/catalog';
import { AppView, StudioSectionId } from '../types/studio';

interface Props {
  open: boolean;
  onClose: () => void;
  onSelectTool: (section: StudioSectionId, toolId: string) => void;
  onOpenProEditor?: () => void;
  onOpenWorkspace?: (view: AppView) => void;
}

const PRO_EDITOR_SEARCH_TERMS = [
  'pro editor',
  'vision ai pro editor',
  'capcut',
  'multi-layer',
  'timeline',
  'keyframe',
  'lut',
  'color grading',
  'karaoke',
  'auto captions',
  'glitch',
  'vhs',
  '4k',
  'export',
  'template',
  'beat sync',
  'scene detection',
  'equalizer',
  'watermark',
];

const EXTRA_WORKSPACES: Array<{ view: AppView; title: string; subtitle: string; desc: string; terms: string[] }> = [
  { view: 'photo-studio', title: 'Photo Editing & Color Studio', subtitle: 'Photo & Color', desc: 'Multi-layer canvas, RGB curves, color wheels, healing blur, clone stamp, batch grading', terms: ['photo', 'curves', 'hsl', 'color wheel', 'clone', 'retouch', 'heal', 'batch', 'hdr', 'layers'] },
  { view: 'design-studio', title: 'Graphic Design & Typography Studio', subtitle: 'Design & Type', desc: 'Logo, poster, flyer, card, magazine templates, vector SVG, neon/3D/curved text', terms: ['graphic', 'logo', 'poster', 'banner', 'flyer', 'business card', 'brochure', 'magazine', 'svg', 'vector', 'typography', 'curved', 'neon', 'font'] },
  { view: 'studio-3d', title: '3D Creation Studio', subtitle: 'WebGL 3D', desc: 'Composite 3D models, extruded 3D text, PBR materials, lighting rigs, GLB/OBJ import & export', terms: ['3d', 'webgl', 'glb', 'gltf', 'obj', 'model', 'material', 'lighting', 'rig', 'character', 'camera'] },
  { view: 'animation-studio', title: '2D Animation & Motion Studio', subtitle: 'Animation', desc: 'Frame-by-frame onion-skinning, motion-path logos, live audio lip-sync, real GIF & video export', terms: ['animation', '2d', 'gif', 'onion', 'frame', 'motion', 'path', 'lip sync', 'talking'] },
  { view: 'audio-lab', title: 'Audio Production & Beat Lab', subtitle: 'Audio DAW', desc: '6-track 16-step sequencer, drums & bass synth, 3-band EQ, mic recorder, stereo WAV master', terms: ['beat', 'daw', 'music', 'sequencer', 'drums', 'master', 'wav', 'mix', 'equalizer', 'voiceover'] },
  { view: 'document-studio', title: 'Document, Presentation & PDF Designer', subtitle: 'Docs & PDF', desc: 'AI slides, multi-page PDF export, image-to-PDF, PDF merge, PDF-to-image, document scanner', terms: ['pdf', 'document', 'scanner', 'slide', 'presentation', 'infographic', 'merge', 'convert'] },
  { view: 'template-center', title: 'Template Center & Creator', subtitle: 'Templates', desc: 'Editable video, photo, graphic, typography & social media templates with live preview & customizer', terms: ['template', 'templates', 'reel template', 'youtube intro', 'thumbnail template', 'poster template', 'typography', 'preset', 'टेम्पलेट'] },
  { view: 'export-center', title: 'Export Center, Calendar & Backup', subtitle: 'Export & Hub', desc: 'Live codec/4K/8K probe, quick converter, AI hashtags, social calendar, .vision.json backup', terms: ['export', 'calendar', 'hashtag', 'backup', '8k', '4k', 'mov', 'mp4', 'webp', 'capability'] },
];

export function SearchModal({ open, onClose, onSelectTool, onOpenProEditor, onOpenWorkspace }: Props) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [open]);

  if (!open) return null;

  const q = query.trim().toLowerCase();
  const showProEditor =
    Boolean(onOpenProEditor) &&
    (!q || PRO_EDITOR_SEARCH_TERMS.some((term) => term.includes(q) || q.includes(term)));

  const wsMatches = onOpenWorkspace
    ? EXTRA_WORKSPACES.filter(
        (w) =>
          !q ||
          w.title.toLowerCase().includes(q) ||
          w.desc.toLowerCase().includes(q) ||
          w.terms.some((t) => t.includes(q) || q.includes(t))
      )
    : [];

  const matches = STUDIO_TOOLS.filter(
    (t) =>
      !q ||
      t.name.toLowerCase().includes(q) ||
      t.shortDesc.toLowerCase().includes(q) ||
      t.section.toLowerCase().includes(q)
  ).slice(0, 14);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/75 p-4 pt-20 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-2xl border border-white/10 bg-[#11131E] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-white/[0.08] px-4 py-3.5">
          <Search className="h-4 w-4 text-[#818CF8]" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search all 8 creative studios & tools (e.g. Subtitle, Green Screen, TTS)..."
            className="w-full bg-transparent text-sm text-white placeholder-[#5B637E] outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="rounded-lg p-1 text-[#717994] hover:bg-white/5 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto vision-subtle-scroll p-2">
          {showProEditor && onOpenProEditor && (
            <button
              type="button"
              onClick={() => {
                onOpenProEditor();
                onClose();
              }}
              className="mb-1 flex w-full items-center justify-between gap-3 rounded-xl border border-violet-500/25 bg-violet-500/10 px-3.5 py-3 text-left transition hover:border-violet-400/50 hover:bg-violet-500/15"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-white">VISION AI PRO EDITOR</span>
                  <span className="text-[11px] text-violet-300">· Multi-Layer NLE Suite</span>
                </div>
                <p className="truncate text-xs text-[#CBD5E1]">
                  Multi-layer timeline, keyframes, LUT color grading, effects, audio EQ, 10 templates, watermark-free export
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-[11px] font-medium text-sky-300">Live</span>
                <ArrowRight className="h-3.5 w-3.5 text-violet-300" />
              </div>
            </button>
          )}
          {wsMatches.map((ws) => (
            <button
              key={ws.view}
              type="button"
              onClick={() => {
                onOpenWorkspace?.(ws.view);
                onClose();
              }}
              className="mb-1 flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left transition hover:bg-white/[0.06]"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-white">{ws.title}</span>
                  <span className="text-[11px] text-sky-300">· {ws.subtitle}</span>
                </div>
                <p className="truncate text-xs text-[#94A3B8]">{ws.desc}</p>
              </div>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#5B637E]" />
            </button>
          ))}
          {matches.length === 0 && !showProEditor && wsMatches.length === 0 ? (
            <p className="p-8 text-center text-xs text-[#717994]">No matching tools found.</p>
          ) : (
            matches.map((tool) => {
              const sec = STUDIO_SECTIONS.find((s) => s.id === tool.section);
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => {
                    onSelectTool(tool.section, tool.id);
                    onClose();
                  }}
                  className="flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-3 text-left transition hover:bg-white/[0.05]"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-white">{tool.name}</span>
                      <span className="text-[11px] text-[#717994]">
                        · {sec?.shortTitle}
                      </span>
                    </div>
                    <p className="truncate text-xs text-[#94A3B8]">{tool.shortDesc}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[11px] text-[#818CF8]">
                      {tool.availability === 'live'
                        ? 'Live'
                        : tool.availability === 'hybrid'
                        ? 'Blueprint'
                        : 'Soon'}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-[#5B637E]" />
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

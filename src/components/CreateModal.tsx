import {
  Box,
  Clapperboard,
  FilePenLine,
  FileText,
  Layers,
  LayoutTemplate,
  Mic,
  Music,
  Palette,
  PenTool,
  Share2,
  X,
} from 'lucide-react';
import { AppView, StudioSectionId } from '../types/studio';

interface CreateChoice {
  label: string;
  desc: string;
  view: AppView;
  section?: StudioSectionId;
  toolId?: string;
  icon: typeof Clapperboard;
}

const CHOICES: CreateChoice[] = [
  { label: 'Start from Template', desc: '661 beat-synced templates with matched music & license upload', view: 'template-center', icon: LayoutTemplate },
  { label: 'Video Project', desc: 'Multi-layer timeline, cuts, LUTs & keyframes', view: 'pro-editor', icon: Clapperboard },
  { label: 'Edit a Photo', desc: 'Layers, RGB curves, color wheels & retouch', view: 'photo-studio', icon: Palette },
  { label: 'Logo or Poster', desc: '10 templates, SVG vectors & 3D/curved text', view: 'design-studio', icon: PenTool },
  { label: '3D Scene / Text', desc: 'Interactive WebGL models, GLB & PNG export', view: 'studio-3d', icon: Box },
  { label: 'GIF / Animation', desc: 'Onion-skin frames, motion paths & lip-sync', view: 'animation-studio', icon: Layers },
  { label: 'Beat or Mix', desc: '16-step sequencer, EQ & stereo WAV master', view: 'audio-lab', icon: Music },
  { label: 'PDF Deck or Scan', desc: 'AI slides, PDF merge, convert & scan', view: 'document-studio', icon: FileText },
  { label: 'Script / Storyboard', desc: 'Write scenes, ads & shot lists with Gemini', view: 'writing', section: 'writing', toolId: 'storyboard-generator', icon: FilePenLine },
  { label: 'AI Voiceover', desc: 'Natural single or dual-speaker WAV narration', view: 'audio', section: 'audio', toolId: 'text-to-speech', icon: Mic },
  { label: 'Reel / Short', desc: '9:16 social framing with safe-zone guides', view: 'social', section: 'social', toolId: 'instagram-reels-maker', icon: Share2 },
];

interface Props {
  open: boolean;
  onClose: () => void;
  onSelect: (view: AppView, section?: StudioSectionId, toolId?: string) => void;
}

export function CreateModal({ open, onClose, onSelect }: Props) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl overflow-hidden rounded-2xl border border-white/10 bg-[#10121e] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-4">
          <div>
            <h2 className="font-display text-lg font-bold text-white">What would you like to create?</h2>
            <p className="text-xs text-[#717994]">Choose a project type to jump straight into the right workspace.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Create menu"
            className="rounded-lg p-2 text-[#717994] hover:bg-white/5 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid max-h-[72vh] grid-cols-1 gap-2.5 overflow-y-auto p-4 vision-subtle-scroll sm:grid-cols-2">
          {CHOICES.map((c) => {
            const Icon = c.icon;
            return (
              <button
                key={c.label}
                type="button"
                onClick={() => {
                  onSelect(c.view, c.section, c.toolId);
                  onClose();
                }}
                className="flex min-h-[68px] items-center gap-3.5 rounded-xl border border-white/[0.07] bg-[#0b0d16] p-3.5 text-left transition hover:border-violet-400/45 hover:bg-violet-500/[0.07]"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300">
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white">{c.label}</p>
                  <p className="truncate text-xs text-[#94A3B8]">{c.desc}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

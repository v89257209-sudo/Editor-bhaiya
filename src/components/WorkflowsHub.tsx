import { ArrowRight, Box, Clapperboard, Film, Image as ImageIcon, Layers, Music, Share2, Sparkles, Subtitles } from 'lucide-react';
import { AppView, StudioSectionId } from '../types/studio';

export interface WorkflowPreset {
  id: string;
  title: string;
  summary: string;
  steps: string[];
  targetView: AppView;
  section?: StudioSectionId;
  toolId?: string;
  seedPrompt?: string;
  note?: string;
  icon: typeof Film;
}

export const ONE_CLICK_WORKFLOWS: WorkflowPreset[] = [
  {
    id: 'text-to-complete-video',
    title: 'Text to Complete Video',
    summary: 'Turn an idea into a timed storyboard, shot prompts, and narration.',
    steps: ['Generate shot-by-shot storyboard', 'Create voiceover audio', 'Assemble clips in Pro Editor'],
    targetView: 'writing',
    section: 'writing',
    toolId: 'storyboard-generator',
    seedPrompt: 'A 30-second product launch film introducing an effortless creator workspace.',
    note: 'Storyboard & narration are live; direct AI video rendering needs a paid video key.',
    icon: Film,
  },
  {
    id: 'photo-to-cinematic-video',
    title: 'Photo to Cinematic Video',
    summary: 'Animate still photos with zoom, pan keyframes, LUT color & transitions.',
    steps: ['Open Pro Editor timeline', 'Drop your photos & add keyframe motion', 'Apply cinematic LUT & export'],
    targetView: 'pro-editor',
    icon: Clapperboard,
  },
  {
    id: 'script-to-youtube',
    title: 'Script to YouTube Video',
    summary: 'Draft a full script, chapter beats, voiceover, and 1280×720 thumbnail.',
    steps: ['Write structured YouTube script', 'Generate voiceover WAV', 'Design high-contrast thumbnail'],
    targetView: 'writing',
    section: 'writing',
    toolId: 'script-writer',
    seedPrompt: 'Write an engaging 5-minute YouTube tutorial on editing cinematic videos on a phone.',
    icon: Sparkles,
  },
  {
    id: 'photo-to-poster',
    title: 'Photo to Professional Poster',
    summary: 'Drop any photo onto a print-ready poster artboard with 3D/gradient type.',
    steps: ['Choose Event Poster template', 'Upload your photo layer', 'Export crisp PNG or PDF'],
    targetView: 'design-studio',
    icon: ImageIcon,
  },
  {
    id: 'text-to-animated-video',
    title: 'Text to Animated Video',
    summary: 'Create kinetic motion-path logo animations or frame-by-frame GIFs.',
    steps: ['Open Animation Lab', 'Pick Motion Path or Frame-by-Frame', 'Export animated GIF or video clip'],
    targetView: 'animation-studio',
    icon: Layers,
  },
  {
    id: 'audio-to-music-video',
    title: 'Audio to Music Video',
    summary: 'Build a beat or import music, then sync cuts to the rhythm.',
    steps: ['Produce or load audio in Audio Lab', 'Export stereo WAV master', 'Use Beat Sync in Pro Editor'],
    targetView: 'audio-lab',
    icon: Music,
  },
  {
    id: 'video-to-reel',
    title: 'Video to Professional Reel',
    summary: 'Reframe clips into 9:16 vertical Reels, Shorts, or TikTok with safe zones.',
    steps: ['Open Social Creator 9:16 canvas', 'Verify caption & button safe zones', 'Export vertical clip'],
    targetView: 'social',
    section: 'social',
    toolId: 'instagram-reels-maker',
    icon: Share2,
  },
  {
    id: 'photo-to-3d',
    title: 'Photo to 3D Scene / Logo',
    summary: 'Build extruded 3D text, emblems, and composite models in WebGL.',
    steps: ['Open 3D Creation Studio', 'Choose preset or import GLB/OBJ', 'Render PNG or export GLB'],
    targetView: 'studio-3d',
    note: 'Interactive 3D builder is live; automatic neural photo-to-mesh needs an external API.',
    icon: Box,
  },
  {
    id: 'video-to-subtitled',
    title: 'Video to Subtitled Video',
    summary: 'Transcribe speech audio into clean captions and translate subtitles.',
    steps: ['Upload audio/video clip', 'Transcribe via Gemini', 'Export SRT or burn captions'],
    targetView: 'advanced',
    section: 'advanced',
    toolId: 'subtitle-translator',
    icon: Subtitles,
  },
  {
    id: 'social-package',
    title: 'Complete Social Media Package',
    summary: 'Generate captions, hashtags, schedule slots, and resize assets.',
    steps: ['Generate AI hashtags & hook', 'Schedule post dates in calendar', 'Convert assets per platform'],
    targetView: 'export-center',
    icon: Share2,
  },
];

interface Props {
  onLaunch: (wf: WorkflowPreset) => void;
  compact?: boolean;
}

export function WorkflowsHub({ onLaunch, compact = false }: Props) {
  const list = compact ? ONE_CLICK_WORKFLOWS.slice(0, 6) : ONE_CLICK_WORKFLOWS;
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
      {list.map((wf) => {
        const Icon = wf.icon;
        return (
          <button
            key={wf.id}
            type="button"
            onClick={() => onLaunch(wf)}
            className="group flex min-h-[144px] flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#11131E] p-4 text-left transition duration-150 hover:-translate-y-0.5 hover:border-violet-400/45"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <Icon className="h-5 w-5 text-violet-300" />
                <ArrowRight className="h-3.5 w-3.5 text-[#5B637E] transition group-hover:translate-x-0.5 group-hover:text-violet-300" />
              </div>
              <h4 className="mt-2.5 font-display text-sm font-semibold text-white group-hover:text-violet-200">
                {wf.title}
              </h4>
              <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">{wf.summary}</p>
            </div>
            {wf.note && <p className="mt-2 text-[10px] text-amber-200/80">{wf.note}</p>}
          </button>
        );
      })}
    </div>
  );
}

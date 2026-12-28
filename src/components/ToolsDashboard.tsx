import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Box,
  Clapperboard,
  Download,
  FilePenLine,
  FileText,
  Film,
  History,
  Image as ImageIcon,
  Layers,
  LayoutTemplate,
  Mic,
  Music,
  Palette,
  PenTool,
  Plus,
  Search,
  Share2,
  SlidersHorizontal,
  Star,
  Wand2,
  X,
} from 'lucide-react';
import { AppView, StudioSectionId } from '../types/studio';
import { STUDIO_SECTIONS, STUDIO_TOOLS } from '../data/catalog';
import { STUDIO_TEMPLATES } from '../data/templateLibrary';
import { RecentItem } from '../hooks/useStudioPrefs';

export type DashboardCategory =
  | 'All'
  | 'Video Editing'
  | 'Photo Editing'
  | 'Graphic Design'
  | 'Animation'
  | 'Audio'
  | '3D Studio'
  | 'Document Studio'
  | 'Template Center'
  | 'AI Studios';

const CATEGORIES: DashboardCategory[] = [
  'All',
  'Video Editing',
  'Photo Editing',
  'Graphic Design',
  'Animation',
  'Audio',
  '3D Studio',
  'Document Studio',
  'Template Center',
  'AI Studios',
];

interface DashboardToolItem {
  id: string;
  label: string;
  subtitle: string;
  category: Exclude<DashboardCategory, 'All'>;
  view: AppView;
  section?: StudioSectionId;
  toolId?: string;
  icon: typeof Film;
  colorClass: string;
  keywords: string[];
  badge?: string;
}

const SECTION_KEYWORDS: Record<StudioSectionId, string[]> = {
  video: ['video', 'clip', 'movie', 'cinema', 'वीडियो', 'मूवी', 'रील'],
  image: ['image', 'photo', 'pic', 'thumbnail', 'logo', 'poster', 'फोटो', 'इमेज', 'पोस्टर', 'लोगो', 'थंबनेल'],
  audio: ['audio', 'voice', 'music', 'tts', 'song', 'sound', 'आवाज', 'ऑडियो', 'गाना', 'संगीत'],
  editor: ['edit', 'editor', 'green screen', 'chroma', 'cut', 'एडिट', 'वीडियो एडिट'],
  animation: ['animation', 'animate', 'motion', 'cartoon', 'एनीमेशन', 'कार्टून'],
  social: ['social', 'reel', 'shorts', 'instagram', 'youtube', 'tiktok', 'facebook', 'रील', 'शॉर्ट्स', 'सोशल'],
  writing: ['script', 'story', 'write', 'dialogue', 'ad', 'storyboard', 'स्क्रिप्ट', 'कहानी', 'लिखना'],
  advanced: ['translate', 'subtitle', 'summary', 'screen record', 'presentation', 'pdf', 'enhance', 'सबटाइटल', 'अनुवाद'],
};

const SECTION_ICON_MAP: Record<StudioSectionId, { icon: typeof Film; color: string; cat: Exclude<DashboardCategory, 'All'> }> = {
  video: { icon: Film, color: 'from-violet-600/25 to-indigo-600/15 text-violet-300 border-violet-500/25', cat: 'Video Editing' },
  image: { icon: ImageIcon, color: 'from-fuchsia-600/25 to-pink-600/15 text-fuchsia-300 border-fuchsia-500/25', cat: 'Photo Editing' },
  audio: { icon: Mic, color: 'from-emerald-600/25 to-teal-600/15 text-emerald-300 border-emerald-500/25', cat: 'Audio' },
  editor: { icon: Clapperboard, color: 'from-sky-600/25 to-blue-600/15 text-sky-300 border-sky-500/25', cat: 'Video Editing' },
  animation: { icon: Layers, color: 'from-amber-600/25 to-orange-600/15 text-amber-300 border-amber-500/25', cat: 'Animation' },
  social: { icon: Share2, color: 'from-rose-600/25 to-pink-600/15 text-rose-300 border-rose-500/25', cat: 'AI Studios' },
  writing: { icon: FilePenLine, color: 'from-indigo-600/25 to-violet-600/15 text-indigo-300 border-indigo-500/25', cat: 'AI Studios' },
  advanced: { icon: Wand2, color: 'from-cyan-600/25 to-sky-600/15 text-cyan-300 border-cyan-500/25', cat: 'AI Studios' },
};

const FEATURED_WORKSPACE_TOOLS: DashboardToolItem[] = [
  {
    id: 'pro-editor',
    label: 'Pro Editor',
    subtitle: 'Multi-track NLE',
    category: 'Video Editing',
    view: 'pro-editor',
    icon: SlidersHorizontal,
    colorClass: 'from-violet-600/35 to-sky-500/25 text-sky-200 border-violet-400/40',
    keywords: ['pro editor', 'video editor', 'timeline', 'capcut', 'mask', 'reverse', 'freeze', '4k', 'lut', 'वीडियो एडिट', 'प्रो एडिटर'],
    badge: 'PRO',
  },
  {
    id: 'template-center',
    label: 'Template Center',
    subtitle: '65+ Editable',
    category: 'Template Center',
    view: 'template-center',
    icon: Layers,
    colorClass: 'from-fuchsia-600/30 to-violet-600/20 text-fuchsia-200 border-fuchsia-400/35',
    keywords: ['template', 'templates', 'preset', 'reel template', 'intro', 'poster', 'creator', 'टेम्पलेट'],
    badge: 'NEW',
  },
  {
    id: 'photo-studio',
    label: 'Photo & Color',
    subtitle: 'Layers & Curves',
    category: 'Photo Editing',
    view: 'photo-studio',
    icon: Palette,
    colorClass: 'from-pink-600/25 to-rose-600/15 text-pink-200 border-pink-500/30',
    keywords: ['photo', 'color', 'curves', 'hsl', 'retouch', 'heal', 'clone', 'filter', 'फोटो', 'एडिट'],
  },
  {
    id: 'design-studio',
    label: 'Design & Type',
    subtitle: 'Logos & Posters',
    category: 'Graphic Design',
    view: 'design-studio',
    icon: PenTool,
    colorClass: 'from-amber-600/25 to-yellow-600/15 text-amber-200 border-amber-500/30',
    keywords: ['design', 'graphic', 'logo', 'poster', 'banner', 'flyer', 'card', 'svg', 'vector', 'typography', 'डिजाइन', 'लोगो', 'पोस्टर'],
  },
  {
    id: 'animation-studio',
    label: 'Animation Lab',
    subtitle: '2D & GIF Export',
    category: 'Animation',
    view: 'animation-studio',
    icon: Layers,
    colorClass: 'from-orange-600/25 to-amber-600/15 text-orange-200 border-orange-500/30',
    keywords: ['animation', '2d', 'gif', 'onion skin', 'motion', 'lip sync', 'एनीमेशन', 'मोशन'],
  },
  {
    id: 'audio-lab',
    label: 'Audio & Beats',
    subtitle: '6-Track DAW',
    category: 'Audio',
    view: 'audio-lab',
    icon: Music,
    colorClass: 'from-emerald-600/25 to-cyan-600/15 text-emerald-200 border-emerald-500/30',
    keywords: ['audio', 'beat', 'music', 'daw', 'wav', 'eq', 'recorder', 'mixer', 'ऑडियो', 'गाना', 'बीट', 'संगीत'],
  },
  {
    id: 'studio-3d',
    label: '3D Studio',
    subtitle: 'WebGL & GLB',
    category: '3D Studio',
    view: 'studio-3d',
    icon: Box,
    colorClass: 'from-indigo-600/25 to-blue-600/15 text-indigo-200 border-indigo-500/30',
    keywords: ['3d', 'webgl', 'model', 'glb', 'obj', 'lighting', 'render', '३डी', 'थ्रीडी'],
  },
  {
    id: 'document-studio',
    label: 'Docs & PDF',
    subtitle: 'Slides & Scan',
    category: 'Document Studio',
    view: 'document-studio',
    icon: FileText,
    colorClass: 'from-teal-600/25 to-emerald-600/15 text-teal-200 border-teal-500/30',
    keywords: ['document', 'pdf', 'merge', 'slide', 'presentation', 'scan', 'पीडीएफ', 'डॉक्यूमेंट'],
  },
  {
    id: 'export-center',
    label: 'Export Center',
    subtitle: 'Backup & Probe',
    category: 'Document Studio',
    view: 'export-center',
    icon: Download,
    colorClass: 'from-sky-600/25 to-indigo-600/15 text-sky-200 border-sky-500/30',
    keywords: ['export', 'backup', 'codec', '4k', '8k', 'calendar', 'hashtag', 'एक्सपोर्ट', 'बैकअप'],
  },
];

export function ToolsDashboard({
  favorites,
  recents,
  onToggleFavorite,
  onMoveFavorite,
  onOpenTool,
  onOpenCreate,
  onOpenAssistant,
  onOpenLiveVoice,
  onOpenTemplates,
  projectCount,
}: {
  favorites: string[];
  recents: RecentItem[];
  onToggleFavorite: (id: string) => void;
  onMoveFavorite: (id: string, dir: -1 | 1) => void;
  onOpenTool: (view: AppView, section?: StudioSectionId, toolId?: string, label?: string) => void;
  onOpenCreate: () => void;
  onOpenAssistant: () => void;
  onOpenLiveVoice: () => void;
  onOpenTemplates?: (templateId?: string) => void;
  projectCount: number;
}) {
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<DashboardCategory>('All');

  const featuredTemplates = useMemo(
    () => [...STUDIO_TEMPLATES].sort((a, b) => b.popularity - a.popularity).slice(0, 6),
    []
  );

  // Auto-discover every registered workspace + every studio tool (zero hardcoding missed tools!)
  const allTools = useMemo<DashboardToolItem[]>(() => {
    const fromCatalog: DashboardToolItem[] = STUDIO_TOOLS.map((tool) => {
      const meta = SECTION_ICON_MAP[tool.section];
      const secMeta = STUDIO_SECTIONS.find((s) => s.id === tool.section);
      return {
        id: tool.id,
        label: tool.name,
        subtitle: secMeta?.shortTitle || tool.section,
        category: meta.cat,
        view: tool.section,
        section: tool.section,
        toolId: tool.id,
        icon: meta.icon,
        colorClass: meta.color,
        keywords: [
          tool.name.toLowerCase(),
          tool.shortDesc.toLowerCase(),
          tool.section,
          ...(SECTION_KEYWORDS[tool.section] || []),
        ],
        badge: tool.availability === 'coming_soon' ? 'SOON' : undefined,
      };
    });
    return [...FEATURED_WORKSPACE_TOOLS, ...fromCatalog];
  }, []);

  const toolById = useMemo(() => {
    const map = new Map<string, DashboardToolItem>();
    allTools.forEach((t) => map.set(t.id, t));
    return map;
  }, [allTools]);

  const filteredTools = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allTools.filter((t) => {
      if (activeCategory !== 'All' && t.category !== activeCategory) return false;
      if (!q) return true;
      return (
        t.label.toLowerCase().includes(q) ||
        t.subtitle.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.keywords.some((k) => k.includes(q))
      );
    });
  }, [allTools, activeCategory, query]);

  const groupedSections = useMemo(() => {
    const order = CATEGORIES.filter((c): c is Exclude<DashboardCategory, 'All'> => c !== 'All');
    return order
      .map((cat) => ({
        category: cat,
        items: filteredTools.filter((t) => t.category === cat),
      }))
      .filter((g) => g.items.length > 0);
  }, [filteredTools]);

  return (
    <div className="space-y-7">
      {/* Compact Clean Dashboard Header (NO chat input box!) */}
      <section className="rounded-3xl border border-white/[0.08] bg-gradient-to-br from-[#141628] via-[#10121E] to-[#0C1220] p-5 sm:p-7">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-violet-300">
              One Studio. All Tools. One Dashboard. Infinite Creativity.
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Everything Made Easy.{' '}
              <span className="vision-gradient-text">Creativity Without Limits.</span>
            </h2>
            <p className="mt-1 text-xs text-[#94A3B8]">
              {allTools.length} tools organized across {CATEGORIES.length - 1} creative suites · {projectCount} saved projects
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenCreate}
              className="vision-gradient-btn inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white"
            >
              <Plus className="h-3.5 w-3.5" /> Create
            </button>
            <button
              type="button"
              onClick={() =>
                onOpenTemplates
                  ? onOpenTemplates()
                  : onOpenTool('template-center', undefined, undefined, 'Template Center')
              }
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-fuchsia-400/35 bg-fuchsia-500/15 px-3.5 py-2 text-xs font-semibold text-fuchsia-100 hover:bg-fuchsia-500/25"
            >
              <LayoutTemplate className="h-3.5 w-3.5 text-fuchsia-300" /> Templates
            </button>
            <button
              type="button"
              onClick={onOpenLiveVoice}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-blue-400/35 bg-blue-600/20 px-3.5 py-2 text-xs font-medium text-sky-100 hover:bg-blue-600/30"
              aria-label="Open Live AI Voice Mode"
            >
              <Mic className="h-3.5 w-3.5" /> Voice Mode
            </button>
            <button
              type="button"
              onClick={onOpenAssistant}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-[#E2E6F5] hover:bg-white/[0.08]"
            >
              <Wand2 className="h-3.5 w-3.5 text-violet-300" /> Assistant
            </button>
          </div>
        </div>

        {/* Instant Smart Search (English + Hindi) */}
        <div className="relative mt-5">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#717994]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search any tool in English or Hindi (e.g. video, photo, logo, pdf, 3d, template, वीडियो, फोटो, लोगो)..."
            className="w-full rounded-2xl border border-white/10 bg-[#090B14] py-3 pl-11 pr-10 text-sm text-white placeholder-[#5B637E] outline-none transition focus:border-violet-400/70"
            aria-label="Search all tools"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-[#717994] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Category Filter Tabs */}
        <div className="mt-4 flex gap-1.5 overflow-x-auto pb-1 vision-subtle-scroll">
          {CATEGORIES.map((cat) => {
            const active = activeCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`whitespace-nowrap shrink-0 rounded-xl px-3.5 py-2 text-xs font-medium transition ${
                  active
                    ? 'bg-violet-600 text-white shadow-sm'
                    : 'border border-white/[0.08] bg-[#0B0D16] text-[#A1A8C0] hover:border-violet-400/35 hover:text-white'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </section>

      {/* Pinned Favorites (with reorder controls!) */}
      {!query && activeCategory === 'All' && favorites.length > 0 && (
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="flex items-center gap-2 font-display text-sm font-semibold text-white">
              <Star className="h-4 w-4 fill-amber-300 text-amber-300" />
              Pinned Favorites
            </h3>
            <span className="text-[11px] text-[#717994]">Pin or reorder your top tools</span>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {favorites.map((fid, idx) => {
              const item = toolById.get(fid);
              if (!item) return null;
              const Icon = item.icon;
              return (
                <div
                  key={fid}
                  className="group relative flex flex-col items-center rounded-2xl border border-amber-400/20 bg-[#11131E] p-3 text-center transition hover:border-violet-400/50"
                >
                  <div className="absolute top-1.5 right-1.5 flex items-center gap-0.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => onMoveFavorite(fid, -1)}
                      aria-label={`Move ${item.label} left`}
                      className="rounded p-0.5 text-[#717994] hover:text-white disabled:opacity-25"
                    >
                      <ArrowLeft className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === favorites.length - 1}
                      onClick={() => onMoveFavorite(fid, 1)}
                      aria-label={`Move ${item.label} right`}
                      className="rounded p-0.5 text-[#717994] hover:text-white disabled:opacity-25"
                    >
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenTool(item.view, item.section, item.toolId, item.label)}
                    className="flex w-full flex-col items-center pt-1"
                  >
                    <div
                      className={`flex h-11 w-11 items-center justify-center rounded-2xl border bg-gradient-to-br ${item.colorClass}`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="mt-2.5 line-clamp-1 text-xs font-semibold text-white">
                      {item.label}
                    </span>
                    <span className="text-[10px] text-[#717994]">{item.subtitle}</span>
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Ready-Made Templates Shelf */}
      {!query && activeCategory === 'All' && featuredTemplates.length > 0 && (
        <section>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 font-display text-sm font-semibold text-white">
              <LayoutTemplate className="h-4 w-4 text-fuchsia-300" />
              Ready-Made Templates
            </h3>
            <button
              type="button"
              onClick={() =>
                onOpenTemplates
                  ? onOpenTemplates()
                  : onOpenTool('template-center', undefined, undefined, 'Template Center')
              }
              className="inline-flex items-center gap-1 text-xs font-medium text-fuchsia-300 transition hover:text-fuchsia-200"
            >
              View All {STUDIO_TEMPLATES.length}+ Templates
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
            {featuredTemplates.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() =>
                  onOpenTemplates
                    ? onOpenTemplates(tpl.id)
                    : onOpenTool('template-center', undefined, undefined, 'Template Center')
                }
                className="group overflow-hidden rounded-2xl border border-white/[0.08] bg-[#11131E] text-left transition hover:border-fuchsia-400/50"
              >
                <div
                  className="flex h-20 flex-col justify-between p-2.5"
                  style={{
                    background: `linear-gradient(135deg, ${tpl.gradientFrom}, ${tpl.gradientTo})`,
                  }}
                >
                  <div className="flex items-center justify-between text-[9px] font-mono text-white/90">
                    <span className="rounded bg-black/35 px-1.5 py-0.5">{tpl.aspectRatio}</span>
                    <span className="rounded bg-black/35 px-1.5 py-0.5">{tpl.duration}s</span>
                  </div>
                  <p className="truncate text-[10px] font-bold tracking-tight text-white drop-shadow">
                    {tpl.headline}
                  </p>
                </div>
                <div className="p-2.5">
                  <p className="truncate text-xs font-semibold text-white group-hover:text-fuchsia-200">
                    {tpl.name}
                  </p>
                  <p className="truncate text-[10px] text-[#717994]">{tpl.category}</p>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Recently Used */}
      {!query && activeCategory === 'All' && recents.length > 0 && (
        <section>
          <div className="mb-2.5 flex items-center gap-2">
            <History className="h-3.5 w-3.5 text-sky-300" />
            <h3 className="font-display text-sm font-semibold text-white">Recently Used</h3>
          </div>
          <div className="flex gap-2 overflow-x-auto pb-1 vision-subtle-scroll">
            {recents.slice(0, 8).map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => onOpenTool(item.view, item.section, item.toolId, item.label)}
                className="inline-flex min-h-[38px] whitespace-nowrap shrink-0 items-center gap-2 rounded-xl border border-white/10 bg-[#11131E] px-3.5 py-2 text-xs text-[#CBD5E1] transition hover:border-sky-400/45 hover:text-white"
              >
                <History className="h-3 w-3 text-sky-300" />
                {item.label}
              </button>
            ))}
          </div>
        </section>
      )}

      {/* All Tools Organized by Category */}
      {groupedSections.length === 0 ? (
        <div className="rounded-2xl border border-white/[0.08] bg-[#11131E] p-12 text-center">
          <p className="text-sm text-[#94A3B8]">No tools matched &ldquo;{query}&rdquo;.</p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setActiveCategory('All');
            }}
            className="mt-3 rounded-lg border border-white/10 px-4 py-2 text-xs text-white hover:bg-white/5"
          >
            Show All Tools
          </button>
        </div>
      ) : (
        <div className="space-y-7">
          {groupedSections.map((group) => (
            <section key={group.category}>
              <div className="mb-3 flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-white">
                  {group.category}
                  <span className="ml-2 font-mono text-xs font-normal text-[#717994]">
                    {group.items.length}
                  </span>
                </h3>
                {activeCategory === 'All' && group.items.length > 6 && (
                  <button
                    type="button"
                    onClick={() => setActiveCategory(group.category)}
                    className="text-xs font-medium text-violet-300 hover:text-violet-200"
                  >
                    Filter →
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
                {group.items.map((tool) => {
                  const Icon = tool.icon;
                  const pinned = favorites.includes(tool.id);
                  return (
                    <div
                      key={tool.id}
                      className="group relative flex flex-col items-center rounded-2xl border border-white/[0.08] bg-[#11131E] p-3.5 text-center transition hover:-translate-y-0.5 hover:border-violet-400/45"
                    >
                      <button
                        type="button"
                        onClick={() => onToggleFavorite(tool.id)}
                        aria-label={pinned ? `Unpin ${tool.label}` : `Pin ${tool.label}`}
                        className={`absolute top-2 right-2 rounded-md p-1 transition ${
                          pinned
                            ? 'text-amber-300'
                            : 'text-[#5B637E] opacity-100 sm:opacity-0 sm:group-hover:opacity-100 hover:text-amber-300'
                        }`}
                      >
                        <Star className={`h-3 w-3 ${pinned ? 'fill-amber-300' : ''}`} />
                      </button>

                      {tool.badge && (
                        <span className="absolute top-2 left-2 rounded bg-white/10 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-sky-200">
                          {tool.badge}
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={() => onOpenTool(tool.view, tool.section, tool.toolId, tool.label)}
                        className="flex w-full flex-col items-center pt-2"
                      >
                        <div
                          className={`flex h-12 w-12 items-center justify-center rounded-2xl border bg-gradient-to-br transition-transform group-hover:scale-105 ${tool.colorClass}`}
                        >
                          <Icon className="h-5 w-5" />
                        </div>
                        <span className="mt-2.5 line-clamp-1 text-xs font-semibold text-white group-hover:text-violet-200">
                          {tool.label}
                        </span>
                        <span className="mt-0.5 line-clamp-1 text-[10px] text-[#717994]">
                          {tool.subtitle}
                        </span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

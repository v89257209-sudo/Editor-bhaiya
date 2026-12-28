import { useMemo, useState } from 'react';
import {
  ChevronRight,
  Clock,
  Film,
  Flame,
  Music,
  Play,
  Plus,
  Search,
  Sparkles,
  Subtitles,
  Volume2,
  Wand2,
} from 'lucide-react';
import { STUDIO_TEMPLATES, type StudioTemplate } from '../data/templateLibrary';
import {
  ALL_TEMPLATE_CATEGORIES_50,
  resolveTemplatesForCategory,
  VIDEO_EDITING_CATEGORIES,
} from '../data/studioDiscoveryCatalog';
import { getDefaultSongForTemplate } from '../data/smartMusicLibrary';
import { buildTemplateSlots, inferTemplateBpm } from '../lib/templateVideoEngine';
import { formatVideoDuration } from '../lib/videoFrameAnalyzer';
import type { AppView, StudioSectionId } from '../types/studio';

interface CapCutHomeShowcaseProps {
  onNewProject: () => void;
  onOpenTemplatesWithQuery: (query?: string, templateId?: string) => void;
  onOpenAiTool: (view: AppView, section?: StudioSectionId, toolId?: string) => void;
}

const RECENT_KEY = 'vision_recent_templates_v1';

export function CapCutHomeShowcase({
  onNewProject,
  onOpenTemplatesWithQuery,
  onOpenAiTool,
}: CapCutHomeShowcaseProps) {
  const [searchText, setSearchText] = useState('');
  const [showAllEditing, setShowAllEditing] = useState(false);
  const [showAllTplCats, setShowAllTplCats] = useState(false);

  const trendingTemplates = useMemo(
    () =>
      [...STUDIO_TEMPLATES]
        .filter((t) => t.badges.includes('Trending'))
        .sort((a, b) => (b.usageCount ?? 0) - (a.usageCount ?? 0))
        .slice(0, 10),
    []
  );

  const newTemplates = useMemo(
    () =>
      [...STUDIO_TEMPLATES]
        .sort((a, b) => b.createdAt - a.createdAt)
        .slice(0, 8),
    []
  );

  const recentTemplates = useMemo(() => {
    try {
      const raw = localStorage.getItem(RECENT_KEY);
      const ids = raw ? (JSON.parse(raw) as string[]) : [];
      const found = ids
        .map((id) => STUDIO_TEMPLATES.find((t) => t.id === id))
        .filter((t): t is StudioTemplate => Boolean(t));
      return found.length > 0 ? found.slice(0, 6) : trendingTemplates.slice(0, 4);
    } catch {
      return trendingTemplates.slice(0, 4);
    }
  }, [trendingTemplates]);

  const editingList = showAllEditing
    ? VIDEO_EDITING_CATEGORIES
    : VIDEO_EDITING_CATEGORIES.slice(0, 10);

  const tplCatList = showAllTplCats
    ? ALL_TEMPLATE_CATEGORIES_50
    : ALL_TEMPLATE_CATEGORIES_50.slice(0, 16);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onOpenTemplatesWithQuery(searchText.trim());
  };

  return (
    <div className="space-y-6">
      {/* HERO: Search Bar + New Project CTA */}
      <div className="rounded-3xl border border-white/10 bg-gradient-to-br from-[#171230] via-[#0e1120] to-[#0a1d24] p-4 shadow-2xl sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="inline-flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-wider text-emerald-300">
              <Sparkles className="h-3.5 w-3.5" /> Ready-Made Beat-Sync Templates
            </p>
            <h2 className="mt-0.5 font-display text-xl font-extrabold text-white sm:text-2xl">
              Edit Like a Pro in One Tap
            </h2>
            <p className="mt-0.5 text-xs text-[#94A3B8]">
              {STUDIO_TEMPLATES.length > 0
                ? `${STUDIO_TEMPLATES.length} templates with pre-attached licensed music · 2K/4K watermark-free export`
                : 'Start a fresh video in Pro Editor or use any AI studio tool below'}
            </p>
          </div>
          <button
            type="button"
            onClick={onNewProject}
            className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-400 to-teal-400 px-5 py-2.5 text-sm font-extrabold text-[#041310] shadow-lg shadow-emerald-950/50 transition hover:brightness-110"
          >
            <Plus className="h-4 w-4 stroke-[3]" /> New Project
          </button>
        </div>

        {/* Search Bar for Templates */}
        <form onSubmit={handleSearchSubmit} className="mt-3.5 flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-fuchsia-300" />
            <input
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Search Love, Attitude, Birthday, Slow Motion, Beat Sync, 3D, Cinematic..."
              className="w-full rounded-2xl border border-white/15 bg-black/45 py-3 pl-10 pr-4 text-sm text-white placeholder-[#7A84A3] outline-none transition focus:border-emerald-400"
            />
          </div>
          <button
            type="submit"
            className="shrink-0 rounded-2xl bg-violet-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-violet-500"
          >
            Search
          </button>
        </form>

        {/* Quick AI Editing Tools Strip */}
        <div className="mt-3.5 flex gap-2 overflow-x-auto pb-1 vision-subtle-scroll">
          {[
            { label: 'AI BG Remove', icon: Wand2, color: 'text-fuchsia-300', view: 'image' as AppView, section: 'image' as StudioSectionId, tool: 'bg-remover' },
            { label: 'AI Image Gen', icon: Sparkles, color: 'text-sky-300', view: 'image' as AppView, section: 'image' as StudioSectionId, tool: 'text-to-image' },
            { label: 'AI Video Gen', icon: Film, color: 'text-emerald-300', view: 'video' as AppView, section: 'video' as StudioSectionId, tool: 'text-to-video' },
            { label: 'Auto Subtitles', icon: Subtitles, color: 'text-amber-300', view: 'editor' as AppView, section: 'editor' as StudioSectionId, tool: 'auto-caption' },
            { label: 'AI Voice Gen', icon: Volume2, color: 'text-rose-300', view: 'audio' as AppView, section: 'audio' as StudioSectionId, tool: 'voice-generator' },
            { label: 'Beat Sync Lab', icon: Music, color: 'text-violet-300', view: 'audio-lab' as AppView },
          ].map(({ label, icon: Icon, color, view, section, tool }) => (
            <button
              key={label}
              type="button"
              onClick={() => onOpenAiTool(view, section, tool)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.05] px-3 py-2 text-[11px] font-semibold text-white transition hover:border-emerald-400/45 hover:bg-white/10"
            >
              <Icon className={`h-3.5 w-3.5 ${color}`} />
              {label}
            </button>
          ))}
        </div>
      </div>

      {STUDIO_TEMPLATES.length > 0 && (
        <>
      {/* SECTION: Trending Templates */}
      <section>
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-1.5 font-display text-base font-extrabold text-white">
            <Flame className="h-4 w-4 text-orange-400" /> Trending Templates
          </h3>
          <button
            type="button"
            onClick={() => onOpenTemplatesWithQuery('trending')}
            className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-emerald-300 hover:text-emerald-200"
          >
            See all <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="flex gap-3 overflow-x-auto pb-2 vision-subtle-scroll">
          {trendingTemplates.map((tpl) => {
            const song = getDefaultSongForTemplate(tpl);
            const slots = buildTemplateSlots(tpl.duration, inferTemplateBpm(tpl)).length;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => onOpenTemplatesWithQuery(undefined, tpl.id)}
                className="group relative flex w-36 shrink-0 flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0d101b] text-left shadow-lg transition hover:border-emerald-400/60 sm:w-40"
              >
                <div
                  className="relative flex aspect-[9/14] w-full flex-col items-center justify-center overflow-hidden p-2.5 text-center"
                  style={{ background: `linear-gradient(155deg, ${tpl.gradientFrom}, ${tpl.gradientTo})` }}
                >
                  <div
                    className="pointer-events-none absolute -left-6 -top-6 h-24 w-24 rounded-full opacity-50 blur-2xl"
                    style={{ backgroundColor: tpl.accentColor }}
                  />
                  <span className="relative z-10 mb-1.5 inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/35 bg-black/45 backdrop-blur-sm transition group-hover:scale-110">
                    <Play className="h-3.5 w-3.5 fill-white text-white pl-0.5" />
                  </span>
                  <span className="relative z-10 line-clamp-2 font-display text-xs font-extrabold text-white drop-shadow">
                    {tpl.headline}
                  </span>
                  <div className="absolute left-1.5 right-1.5 top-1.5 flex items-center justify-between font-mono text-[8.5px] font-bold">
                    <span className="rounded bg-black/65 px-1.5 py-0.5 text-white">
                      {formatVideoDuration(tpl.duration)}
                    </span>
                    <span className="rounded bg-emerald-500/85 px-1.5 py-0.5 text-[#041310]">
                      {slots} clips
                    </span>
                  </div>
                  <div className="absolute bottom-1.5 left-1.5 right-1.5 truncate rounded bg-black/65 px-1.5 py-0.5 text-[8.5px] font-medium text-emerald-200 backdrop-blur-sm">
                    <Music className="mr-0.5 inline h-2.5 w-2.5" /> {song.title}
                  </div>
                </div>
                <div className="p-2">
                  <p className="truncate text-[11px] font-bold text-white">{tpl.name}</p>
                  <p className="truncate text-[9.5px] text-[#94A3B8]">
                    {tpl.aspectRatio} · {tpl.resolutionTag || '1080p'}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* SECTION: Popular Video Editing Categories (All 25) */}
      <section>
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <h3 className="font-display text-base font-extrabold text-white">
            Video Editing Styles <span className="font-mono text-xs text-sky-300">(25)</span>
          </h3>
          <button
            type="button"
            onClick={() => setShowAllEditing((s) => !s)}
            className="text-[11px] font-semibold text-sky-300 hover:text-sky-200"
          >
            {showAllEditing ? 'Show less' : 'View all 25'}
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-5">
          {editingList.map((cat) => {
            const count = resolveTemplatesForCategory(cat).length;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onOpenTemplatesWithQuery(cat.query)}
                className="group relative flex h-24 flex-col justify-between overflow-hidden rounded-2xl border border-white/10 p-3 text-left transition hover:scale-[1.02] hover:border-white/35"
                style={{ background: `linear-gradient(135deg, ${cat.gradientFrom}, ${cat.gradientTo})` }}
              >
                <div
                  className="pointer-events-none absolute -bottom-5 -right-5 h-20 w-20 rounded-full opacity-40 blur-xl"
                  style={{ backgroundColor: cat.accent }}
                />
                <span className="relative z-10 w-fit rounded-md bg-black/50 px-1.5 py-0.5 font-mono text-[9px] font-bold text-white backdrop-blur-sm">
                  {cat.badge}
                </span>
                <div className="relative z-10">
                  <p className="line-clamp-1 text-xs font-extrabold text-white drop-shadow">{cat.label}</p>
                  <p className="font-mono text-[9.5px] text-white/75">{count} templates</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* SECTION: Recently Used Templates */}
      <section>
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-1.5 font-display text-base font-extrabold text-white">
            <Clock className="h-4 w-4 text-violet-300" /> Recently Used
          </h3>
          <button
            type="button"
            onClick={() => onOpenTemplatesWithQuery('')}
            className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-violet-300 hover:text-violet-200"
          >
            Browse all <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {recentTemplates.slice(0, 4).map((tpl) => {
            const song = getDefaultSongForTemplate(tpl);
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => onOpenTemplatesWithQuery(undefined, tpl.id)}
                className="flex items-center gap-2.5 rounded-2xl border border-white/10 bg-[#11131E] p-2.5 text-left transition hover:border-violet-400/50"
              >
                <div
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl"
                  style={{ background: `linear-gradient(135deg, ${tpl.gradientFrom}, ${tpl.gradientTo})` }}
                >
                  <Play className="h-4 w-4 fill-white text-white" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[11.5px] font-bold text-white">{tpl.name}</p>
                  <p className="truncate text-[9.5px] text-emerald-200/80">
                    <Music className="mr-0.5 inline h-2.5 w-2.5" /> {song.title}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* SECTION: All 50 Template Categories */}
      <section>
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <h3 className="font-display text-base font-extrabold text-white">
            All Template Categories <span className="font-mono text-xs text-emerald-300">(50)</span>
          </h3>
          <button
            type="button"
            onClick={() => setShowAllTplCats((s) => !s)}
            className="text-[11px] font-semibold text-emerald-300 hover:text-emerald-200"
          >
            {showAllTplCats ? 'Show less' : 'Show all 50'}
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6">
          {tplCatList.map((cat) => {
            const count = resolveTemplatesForCategory(cat).length;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onOpenTemplatesWithQuery(cat.query)}
                className="flex items-center gap-2 rounded-xl border border-white/10 p-2 text-left transition hover:border-emerald-400/50"
                style={{ background: `linear-gradient(135deg, ${cat.gradientFrom}cc, ${cat.gradientTo}dd)` }}
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-black/45 text-[11px] font-bold text-white">
                  {cat.badge}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[11px] font-bold text-white">{cat.label}</p>
                  <p className="font-mono text-[9px] text-white/70">{count}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* SECTION: New Templates */}
      <section>
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <h3 className="font-display text-base font-extrabold text-white">New Templates</h3>
          <button
            type="button"
            onClick={() => onOpenTemplatesWithQuery('')}
            className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-fuchsia-300 hover:text-fuchsia-200"
          >
            Explore all <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {newTemplates.slice(0, 4).map((tpl) => {
            const slots = buildTemplateSlots(tpl.duration, inferTemplateBpm(tpl)).length;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => onOpenTemplatesWithQuery(undefined, tpl.id)}
                className="overflow-hidden rounded-2xl border border-white/10 bg-[#11131E] text-left transition hover:border-fuchsia-400/55"
              >
                <div
                  className="relative flex aspect-video items-center justify-center p-2 text-center"
                  style={{ background: `linear-gradient(135deg, ${tpl.gradientFrom}, ${tpl.gradientTo})` }}
                >
                  <span className="line-clamp-1 font-display text-xs font-extrabold text-white drop-shadow">
                    {tpl.headline}
                  </span>
                  <span className="absolute right-1.5 top-1.5 rounded bg-black/65 px-1.5 py-0.5 font-mono text-[8.5px] font-bold text-white">
                    {formatVideoDuration(tpl.duration)} · {slots} slots
                  </span>
                </div>
                <div className="p-2">
                  <p className="truncate text-[11px] font-bold text-white">{tpl.name}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>
        </>
      )}
    </div>
  );
}

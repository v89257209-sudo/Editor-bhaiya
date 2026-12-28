import { useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  Link2,
  Music,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Shield,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  getAllAvailableMusicTracks,
  getStrictSongLinkStatus,
  resolveTrackAudioUrl,
  type MusicCategory,
} from '../../data/smartMusicLibrary';
import {
  CORE_MUSIC_LANGUAGES,
  REQUESTED_20_CATEGORIES,
} from '../../data/studioTemplateCatalog';
import {
  TEMPLATE_CATEGORIES,
  type SpeedMode,
  type StudioTemplate,
  type TemplateCategory,
} from '../../data/templateLibrary';
import type { AspectRatio } from '../pro-editor/types';
import {
  ADMIN_MUSIC_CATEGORIES,
  ADMIN_MUSIC_STYLE_OPTIONS,
  type AdminCustomSong,
  type TemplateRegistryState,
} from '../../lib/templateRegistryStore';
import type { MusicTrackStyle } from '../../data/themeAudioPacks';

interface Props {
  open: boolean;
  onClose: () => void;
  allActiveTemplates: StudioTemplate[];
  rawBuiltInCount: number;
  registry: TemplateRegistryState;
  onCreateTemplate: (tpl: StudioTemplate) => void;
  onDeleteCustomTemplate: (id: string) => void;
  onHideBuiltInTemplate: (id: string) => void;
  onRestoreHiddenTemplate: (id: string) => void;
  onRestoreAllHidden: () => void;
  onAddAdminSong: (song: AdminCustomSong) => void;
  onRemoveAdminSong: (songId: string) => void;
  onLinkTemplateSong: (templateId: string, musicId: string) => void;
  onUpdateTemplateCategory: (templateId: string, category: TemplateCategory, subcategory: string) => void;
  onRunAutoUpdate: () => void;
  onNotify: (payload: { title: string; message?: string; kind: 'success' | 'info' | 'warning' | 'error' }) => void;
}

type AdminTab = 'analytics' | 'add-template' | 'add-song' | 'link' | 'manage';

export function TemplateAdminPanelModal({
  open,
  onClose,
  allActiveTemplates,
  rawBuiltInCount,
  registry,
  onCreateTemplate,
  onDeleteCustomTemplate,
  onHideBuiltInTemplate,
  onRestoreHiddenTemplate,
  onRestoreAllHidden,
  onAddAdminSong,
  onRemoveAdminSong,
  onLinkTemplateSong,
  onUpdateTemplateCategory,
  onRunAutoUpdate,
  onNotify,
}: Props) {
  const [tab, setTab] = useState<AdminTab>('analytics');
  const [searchQ, setSearchQ] = useState('');
  const [playingSongId, setPlayingSongId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Add Template form state
  const [tplName, setTplName] = useState('');
  const [tplCategory, setTplCategory] = useState<TemplateCategory>('Social Media Center');
  const [tplSubcat, setTplSubcat] = useState('भोजपुरी रंगदारी और भौकाल');
  const [tplLang, setTplLang] = useState<string>('Bhojpuri');
  const [tplHeadline, setTplHeadline] = useState('देसी भौकाल 4K');
  const [tplSubtitle, setTplSubtitle] = useState('Auto Beat Sync • Royalty-Free Audio');
  const [tplRatio, setTplRatio] = useState<AspectRatio>('9:16');
  const [tplDuration, setTplDuration] = useState(14);
  const [tplRes, setTplRes] = useState<'4K' | '1080p'>('4K');
  const [tplSpeed, setTplSpeed] = useState<SpeedMode>('speed_ramp');
  const [tplEffect, setTplEffect] = useState<StudioTemplate['effectPreset']>('cinematic');
  const [tplFrom, setTplFrom] = useState('#3f0a0a');
  const [tplTo, setTplTo] = useState('#090b14');
  const [tplAccent, setTplAccent] = useState('#f59e0b');
  const [tplSongId, setTplSongId] = useState<string>('w-bhf-13');

  // Add Licensed Song form state
  const [songTitle, setSongTitle] = useState('');
  const [songArtist, setSongArtist] = useState('VISION Studio Audio');
  const [songLang, setSongLang] = useState<string>('Bhojpuri');
  const [songCat, setSongCat] = useState<Exclude<MusicCategory, 'All'>>('Rangdari Songs');
  const [songMood, setSongMood] = useState('Power Bass');
  const [songStyle, setSongStyle] = useState<MusicTrackStyle>('rangdari_808');
  const [songBpm, setSongBpm] = useState(98);
  const [songLicense, setSongLicense] = useState('Authorized Royalty-Free Studio License');
  const [songAudioUrl, setSongAudioUrl] = useState('');
  const [songFileName, setSongFileName] = useState('');
  const [songFallbackId, setSongFallbackId] = useState('w-bhf-13');

  const allSongs = useMemo(() => getAllAvailableMusicTracks(), [registry.adminSongs]);

  const sameLangSongsForTpl = useMemo(
    () => allSongs.filter((s) => s.language.toLowerCase() === tplLang.toLowerCase()),
    [allSongs, tplLang]
  );

  const stats = useMemo(() => {
    let linkedOk = 0;
    let issues = 0;
    let totalRealUses = 0;
    const byLang: Record<string, number> = {};
    for (const t of allActiveTemplates) {
      const st = getStrictSongLinkStatus(t);
      if (st.status === 'linked') linkedOk += 1;
      else issues += 1;
      const l = t.musicLanguage || 'Other';
      byLang[l] = (byLang[l] ?? 0) + 1;
      totalRealUses += registry.usageDeltas[t.id] ?? 0;
    }
    const topPopular = [...allActiveTemplates]
      .sort((a, b) => (b.usageCount ?? 0) - (a.usageCount ?? 0))
      .slice(0, 10);

    return { linkedOk, issues, totalRealUses, byLang, topPopular };
  }, [allActiveTemplates, registry.usageDeltas]);

  const filteredTemplates = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    const list = q
      ? allActiveTemplates.filter(
          (t) =>
            t.name.toLowerCase().includes(q) ||
            t.id.toLowerCase().includes(q) ||
            t.subcategory.toLowerCase().includes(q) ||
            (t.musicLanguage || '').toLowerCase().includes(q) ||
            (t.assignedMusicId || '').toLowerCase().includes(q)
        )
      : allActiveTemplates;
    return list.slice(0, 40);
  }, [allActiveTemplates, searchQ]);

  if (!open) return null;

  const stopPreview = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setPlayingSongId(null);
  };

  const togglePreviewSong = (songId: string) => {
    if (playingSongId === songId) {
      stopPreview();
      return;
    }
    const url = resolveTrackAudioUrl(songId);
    if (!url) {
      onNotify({ title: 'Audio unavailable for this ID', kind: 'warning' });
      return;
    }
    if (!audioRef.current) {
      audioRef.current = new Audio();
      audioRef.current.loop = true;
    }
    audioRef.current.pause();
    audioRef.current.src = url;
    audioRef.current.currentTime = 0;
    audioRef.current.play().catch(() => {
      onNotify({ title: 'Audio preview blocked', message: 'Tap again to play.', kind: 'warning' });
    });
    setPlayingSongId(songId);
  };

  const handleClose = () => {
    stopPreview();
    onClose();
  };

  const handleSubmitTemplate = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = tplName.trim();
    if (!cleanName) {
      onNotify({ title: 'Enter a template name', kind: 'warning' });
      return;
    }
    const pickedSong = allSongs.find((s) => s.id === tplSongId) || sameLangSongsForTpl[0];
    if (!pickedSong) {
      onNotify({ title: 'Select a valid licensed song matching the language', kind: 'warning' });
      return;
    }
    const created: StudioTemplate = {
      id: `admin_tpl_${Date.now()}`,
      name: cleanName,
      category: tplCategory,
      subcategory: tplSubcat,
      description: `${tplSubcat} • Linked to ${pickedSong.title} (${pickedSong.language}) • Admin Published.`,
      aspectRatio: tplRatio,
      fps: tplRes === '4K' ? 60 : 30,
      duration: Math.max(4, Math.min(30, tplDuration)),
      gradientFrom: tplFrom,
      gradientTo: tplTo,
      accentColor: tplAccent,
      headline: tplHeadline.trim() || cleanName,
      subtitle: tplSubtitle.trim() || `${pickedSong.language} Beat Sync`,
      textTemplate: 'neon_hook',
      textAnimation: 'pop',
      transition: 'zoom_in',
      lut: 'noir_contrast',
      effectPreset: tplEffect,
      badges: ['New', 'Trending', 'Free'],
      popularity: 99,
      createdAt: Date.now(),
      keywords: [cleanName.toLowerCase(), tplSubcat.toLowerCase(), tplLang.toLowerCase(), 'admin', 'new'],
      mood: pickedSong.mood,
      musicMood: 'attitude',
      musicLanguage: tplLang,
      assignedMusicId: pickedSong.id,
      bpm: pickedSong.bpm,
      speedMode: tplSpeed,
      defaultFx: { beatSync: true, glowText: true, cameraShake: true },
      resolutionTag: tplRes,
      usageCount: 1000,
      isCustom: true,
    };
    onCreateTemplate(created);
    setTplName('');
    onNotify({
      title: `Template published: "${cleanName}"`,
      message: `Strictly linked to ${pickedSong.title} (${pickedSong.language})`,
      kind: 'success',
    });
    setTab('analytics');
  };

  const handleSongFileUpload = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('audio/')) {
      onNotify({ title: 'Upload an audio file (MP3/WAV/M4A)', kind: 'warning' });
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      onNotify({ title: 'Keep uploaded song under 8 MB', kind: 'warning' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setSongAudioUrl(reader.result);
        setSongFileName(file.name);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitSong = (e: React.FormEvent) => {
    e.preventDefault();
    const title = songTitle.trim();
    if (!title) {
      onNotify({ title: 'Enter song title', kind: 'warning' });
      return;
    }
    const newId = `adm-mus-${Date.now()}`;
    const newSong: AdminCustomSong = {
      id: newId,
      title,
      artist: songArtist.trim() || 'VISION Studio Audio',
      language: songLang,
      category: songCat,
      mood: songMood.trim() || 'Trending',
      style: songStyle,
      bpm: Math.max(60, Math.min(180, songBpm)),
      durationSec: 30,
      defaultTrimStart: 0,
      license: songLicense.trim() || 'Authorized Royalty-Free License',
      tags: [title.toLowerCase(), songLang.toLowerCase(), songMood.toLowerCase(), 'admin'],
      isUserCustom: true,
      hasUploadedAudio: Boolean(songAudioUrl),
      audioUrl: songAudioUrl || undefined,
      fallbackWavTrackId: songAudioUrl ? undefined : songFallbackId,
      addedAt: Date.now(),
    };
    onAddAdminSong(newSong);
    setSongTitle('');
    setSongAudioUrl('');
    setSongFileName('');
    onNotify({
      title: `Added licensed song: "${title}"`,
      message: `${songLang} · ${songCat} · ID: ${newId}`,
      kind: 'success',
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-md sm:p-5">
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-violet-400/30 bg-[#0d101b] shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#131727] px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-fuchsia-600 text-white">
              <Shield className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="font-display text-sm font-bold text-white sm:text-base">
                Template & Licensed Song Admin Panel
              </h2>
              <p className="text-[10.5px] text-[#94A3B8]">
                {allActiveTemplates.length} active templates · {allSongs.length} licensed songs · 100% unique-ID link protection
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onRunAutoUpdate}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-3 py-1.5 text-[11px] font-bold text-emerald-100 hover:bg-emerald-500/25"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Sync Latest Updates
            </button>
            <button
              type="button"
              onClick={handleClose}
              aria-label="Close Admin Panel"
              className="rounded-lg border border-white/10 bg-white/[0.05] p-1.5 text-[#CBD5E1] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Tab Bar */}
        <div className="flex gap-1.5 overflow-x-auto border-b border-white/[0.07] bg-[#0b0e18] px-4 py-2 vision-subtle-scroll">
          {(
            [
              { id: 'analytics' as const, label: 'Popularity & Stats', Icon: BarChart3 },
              { id: 'add-template' as const, label: 'Add Template', Icon: Plus },
              { id: 'add-song' as const, label: 'Add Licensed Song', Icon: Music },
              { id: 'link' as const, label: 'Link Song & Category', Icon: Link2 },
              { id: 'manage' as const, label: 'Remove / Restore', Icon: Trash2 },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] font-semibold transition ${
                tab === id
                  ? 'bg-violet-600 text-white shadow'
                  : 'border border-white/[0.07] bg-white/[0.03] text-[#CBD5E1] hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5" /> {label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          {tab === 'analytics' && (
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl border border-white/10 bg-[#131727] p-3">
                  <p className="text-[10.5px] text-[#94A3B8]">Active Templates</p>
                  <p className="mt-1 font-display text-xl font-bold text-white">{allActiveTemplates.length}</p>
                  <p className="text-[10px] text-emerald-300">of {rawBuiltInCount} built-in + custom</p>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#131727] p-3">
                  <p className="text-[10.5px] text-[#94A3B8]">Licensed Songs</p>
                  <p className="mt-1 font-display text-xl font-bold text-white">{allSongs.length}</p>
                  <p className="text-[10px] text-sky-300">{registry.adminSongs.length} admin added</p>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#131727] p-3">
                  <p className="text-[10.5px] text-[#94A3B8]">Exact Song Matches</p>
                  <p className="mt-1 font-display text-xl font-bold text-emerald-300">{stats.linkedOk}</p>
                  <p className="text-[10px] text-[#94A3B8]">{stats.issues} needing review</p>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#131727] p-3">
                  <p className="text-[10.5px] text-[#94A3B8]">Hidden / Removed</p>
                  <p className="mt-1 font-display text-xl font-bold text-amber-300">{registry.hiddenTemplateIds.length}</p>
                  <p className="text-[10px] text-[#94A3B8]">{stats.totalRealUses} local uses tracked</p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="rounded-2xl border border-white/10 bg-[#131727] p-4">
                  <h3 className="mb-3 text-xs font-bold text-white">🔥 Top 10 Most Popular Templates</h3>
                  <div className="space-y-2">
                    {stats.topPopular.map((t, i) => (
                      <div key={t.id} className="flex items-center justify-between gap-2 rounded-lg bg-black/25 px-2.5 py-1.5 text-[11px]">
                        <span className="truncate text-[#E2E8F0]">
                          <span className="mr-1.5 font-mono text-amber-300">#{i + 1}</span>
                          {t.name}
                        </span>
                        <span className="shrink-0 font-mono text-[10px] text-emerald-300">
                          {((t.usageCount ?? 0) / 1000).toFixed(1)}k uses
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-white/10 bg-[#131727] p-4">
                  <h3 className="mb-3 text-xs font-bold text-white">🌐 Templates by Language</h3>
                  <div className="space-y-2">
                    {CORE_MUSIC_LANGUAGES.map((lang) => {
                      const cnt = stats.byLang[lang] ?? 0;
                      const pct = allActiveTemplates.length > 0 ? Math.min(100, Math.round((cnt / allActiveTemplates.length) * 100)) : 0;
                      return (
                        <div key={lang} className="space-y-1">
                          <div className="flex justify-between text-[10.5px]">
                            <span className="text-[#E2E8F0]">{lang}</span>
                            <span className="font-mono text-[#94A3B8]">{cnt}</span>
                          </div>
                          <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-sky-400"
                              style={{ width: `${Math.max(2, pct * 2.2)}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'add-template' && (
            <form onSubmit={handleSubmitTemplate} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="space-y-1 text-xs text-[#CBD5E1]">
                <span>Template Name</span>
                <input
                  value={tplName}
                  onChange={(e) => setTplName(e.target.value)}
                  placeholder="e.g. भोजपुरी भौकाल न्यू ड्रॉप 4K"
                  className="w-full rounded-xl border border-white/15 bg-[#090B14] px-3 py-2 text-xs text-white outline-none focus:border-violet-400"
                />
              </label>
              <label className="space-y-1 text-xs text-[#CBD5E1]">
                <span>Main Category</span>
                <select
                  value={tplCategory}
                  onChange={(e) => setTplCategory(e.target.value as TemplateCategory)}
                  className="w-full rounded-xl border border-white/15 bg-[#090B14] px-3 py-2 text-xs text-white"
                >
                  {TEMPLATE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1 text-xs text-[#CBD5E1]">
                <span>Subcategory / Style</span>
                <select
                  value={tplSubcat}
                  onChange={(e) => setTplSubcat(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-[#090B14] px-3 py-2 text-xs text-white"
                >
                  <option value="भोजपुरी रंगदारी और भौकाल">भोजपुरी रंगदारी और भौकाल</option>
                  <option value="भोजपुरी दबंगई स्टेटस">भोजपुरी दबंगई स्टेटस</option>
                  <option value="भोजपुरी DJ">भोजपुरी DJ</option>
                  {REQUESTED_20_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.label}>{c.label}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1 text-xs text-[#CBD5E1]">
                <span>Language (Strict Song Filter)</span>
                <select
                  value={tplLang}
                  onChange={(e) => {
                    const nextLang = e.target.value;
                    setTplLang(nextLang);
                    const first = allSongs.find((s) => s.language.toLowerCase() === nextLang.toLowerCase());
                    if (first) setTplSongId(first.id);
                  }}
                  className="w-full rounded-xl border border-white/15 bg-[#090B14] px-3 py-2 text-xs text-white"
                >
                  {CORE_MUSIC_LANGUAGES.map((l) => (
                    <option key={l} value={l}>{l}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1 text-xs text-[#CBD5E1] sm:col-span-2">
                <span>Linked Licensed Song ({sameLangSongsForTpl.length} matching {tplLang} tracks)</span>
                <div className="flex items-center gap-2">
                  <select
                    value={tplSongId}
                    onChange={(e) => setTplSongId(e.target.value)}
                    className="flex-1 rounded-xl border border-emerald-400/35 bg-[#090B14] px-3 py-2 text-xs text-emerald-100"
                  >
                    {sameLangSongsForTpl.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.title} — {s.mood} · {s.bpm} BPM ({s.id})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => togglePreviewSong(tplSongId)}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-emerald-400/35 bg-emerald-500/20 px-3 text-xs font-bold text-emerald-100"
                  >
                    {playingSongId === tplSongId ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                    {playingSongId === tplSongId ? 'Stop' : 'Play'}
                  </button>
                </div>
              </label>
              <label className="space-y-1 text-xs text-[#CBD5E1]">
                <span>Headline Text</span>
                <input
                  value={tplHeadline}
                  onChange={(e) => setTplHeadline(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-[#090B14] px-3 py-2 text-xs text-white"
                />
              </label>
              <label className="space-y-1 text-xs text-[#CBD5E1]">
                <span>Subtitle</span>
                <input
                  value={tplSubtitle}
                  onChange={(e) => setTplSubtitle(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-[#090B14] px-3 py-2 text-xs text-white"
                />
              </label>
              <div className="grid grid-cols-3 gap-2">
                <label className="space-y-1 text-xs text-[#CBD5E1]">
                  <span>Ratio</span>
                  <select value={tplRatio} onChange={(e) => setTplRatio(e.target.value as AspectRatio)} className="w-full rounded-xl border border-white/15 bg-[#090B14] px-2 py-2 text-xs text-white">
                    <option value="9:16">9:16</option>
                    <option value="16:9">16:9</option>
                    <option value="1:1">1:1</option>
                  </select>
                </label>
                <label className="space-y-1 text-xs text-[#CBD5E1]">
                  <span>Duration</span>
                  <input type="number" min={4} max={30} value={tplDuration} onChange={(e) => setTplDuration(Number(e.target.value))} className="w-full rounded-xl border border-white/15 bg-[#090B14] px-2 py-2 text-xs text-white" />
                </label>
                <label className="space-y-1 text-xs text-[#CBD5E1]">
                  <span>Quality</span>
                  <select value={tplRes} onChange={(e) => setTplRes(e.target.value as '4K' | '1080p')} className="w-full rounded-xl border border-white/15 bg-[#090B14] px-2 py-2 text-xs text-white">
                    <option value="4K">4K</option>
                    <option value="1080p">1080p</option>
                  </select>
                </label>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1 text-xs text-[#CBD5E1]">
                  <span>Speed Mode</span>
                  <select value={tplSpeed} onChange={(e) => setTplSpeed(e.target.value as SpeedMode)} className="w-full rounded-xl border border-white/15 bg-[#090B14] px-2 py-2 text-xs text-white">
                    <option value="speed_ramp">Velocity Ramp</option>
                    <option value="slowmo">Slow Motion</option>
                    <option value="normal">Normal</option>
                  </select>
                </label>
                <label className="space-y-1 text-xs text-[#CBD5E1]">
                  <span>Effect Preset</span>
                  <select value={tplEffect} onChange={(e) => setTplEffect(e.target.value as StudioTemplate['effectPreset'])} className="w-full rounded-xl border border-white/15 bg-[#090B14] px-2 py-2 text-xs text-white">
                    <option value="cinematic">Cinematic</option>
                    <option value="glow">Glow</option>
                    <option value="glitch">Glitch</option>
                    <option value="grain">Grain</option>
                    <option value="vhs">VHS</option>
                    <option value="clean">Clean</option>
                  </select>
                </label>
              </div>
              <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
                <label className="flex items-center gap-2 text-xs text-[#CBD5E1]">
                  From <input type="color" value={tplFrom} onChange={(e) => setTplFrom(e.target.value)} className="h-7 w-9 bg-transparent" />
                </label>
                <label className="flex items-center gap-2 text-xs text-[#CBD5E1]">
                  To <input type="color" value={tplTo} onChange={(e) => setTplTo(e.target.value)} className="h-7 w-9 bg-transparent" />
                </label>
                <label className="flex items-center gap-2 text-xs text-[#CBD5E1]">
                  Accent <input type="color" value={tplAccent} onChange={(e) => setTplAccent(e.target.value)} className="h-7 w-9 bg-transparent" />
                </label>
                <button
                  type="submit"
                  className="vision-gradient-btn ml-auto inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-5 text-xs font-bold text-white"
                >
                  <Plus className="h-4 w-4" /> Publish Template
                </button>
              </div>
            </form>
          )}

          {tab === 'add-song' && (
            <div className="space-y-5">
              <form onSubmit={handleSubmitSong} className="grid grid-cols-1 gap-3.5 rounded-2xl border border-white/10 bg-[#131727] p-4 sm:grid-cols-2">
                <label className="space-y-1 text-xs text-[#CBD5E1]">
                  <span>Song Title</span>
                  <input value={songTitle} onChange={(e) => setSongTitle(e.target.value)} placeholder="e.g. Purvanchal Thunder Beat" className="w-full rounded-xl border border-white/15 bg-[#090B14] px-3 py-2 text-xs text-white" />
                </label>
                <label className="space-y-1 text-xs text-[#CBD5E1]">
                  <span>Artist / Studio</span>
                  <input value={songArtist} onChange={(e) => setSongArtist(e.target.value)} className="w-full rounded-xl border border-white/15 bg-[#090B14] px-3 py-2 text-xs text-white" />
                </label>
                <label className="space-y-1 text-xs text-[#CBD5E1]">
                  <span>Language</span>
                  <select value={songLang} onChange={(e) => setSongLang(e.target.value)} className="w-full rounded-xl border border-white/15 bg-[#090B14] px-3 py-2 text-xs text-white">
                    {CORE_MUSIC_LANGUAGES.map((l) => (
                      <option key={l} value={l}>{l}</option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1 text-xs text-[#CBD5E1]">
                  <span>Music Category / Mood</span>
                  <select value={songCat} onChange={(e) => setSongCat(e.target.value as Exclude<MusicCategory, 'All'>)} className="w-full rounded-xl border border-white/15 bg-[#090B14] px-3 py-2 text-xs text-white">
                    {ADMIN_MUSIC_CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <label className="space-y-1 text-xs text-[#CBD5E1]">
                    <span>Mood Label</span>
                    <input value={songMood} onChange={(e) => setSongMood(e.target.value)} className="w-full rounded-xl border border-white/15 bg-[#090B14] px-2.5 py-2 text-xs text-white" />
                  </label>
                  <label className="space-y-1 text-xs text-[#CBD5E1]">
                    <span>BPM</span>
                    <input type="number" min={60} max={180} value={songBpm} onChange={(e) => setSongBpm(Number(e.target.value))} className="w-full rounded-xl border border-white/15 bg-[#090B14] px-2.5 py-2 text-xs text-white" />
                  </label>
                </div>
                <label className="space-y-1 text-xs text-[#CBD5E1]">
                  <span>Synth Style</span>
                  <select value={songStyle} onChange={(e) => setSongStyle(e.target.value as MusicTrackStyle)} className="w-full rounded-xl border border-white/15 bg-[#090B14] px-3 py-2 text-xs text-white">
                    {ADMIN_MUSIC_STYLE_OPTIONS.map((o) => (
                      <option key={o.id} value={o.id}>{o.label}</option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1 text-xs text-[#CBD5E1] sm:col-span-2">
                  <span>License Declaration</span>
                  <input value={songLicense} onChange={(e) => setSongLicense(e.target.value)} className="w-full rounded-xl border border-emerald-400/25 bg-[#090B14] px-3 py-2 text-xs text-emerald-100" />
                </label>
                <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-sky-400/35 bg-sky-500/15 px-3 py-2 text-xs font-semibold text-sky-100 hover:bg-sky-500/25">
                    <Upload className="h-3.5 w-3.5" />
                    {songFileName ? `Audio: ${songFileName}` : 'Upload Licensed Audio (MP3/WAV)'}
                    <input type="file" accept="audio/*" className="hidden" onChange={(e) => handleSongFileUpload(e.target.files?.[0])} />
                  </label>
                  {!songAudioUrl && (
                    <select
                      value={songFallbackId}
                      onChange={(e) => setSongFallbackId(e.target.value)}
                      className="rounded-xl border border-white/15 bg-[#090B14] px-2.5 py-2 text-xs text-[#CBD5E1]"
                    >
                      {allSongs.filter((s) => !s.isUserCustom).slice(0, 50).map((s) => (
                        <option key={s.id} value={s.id}>Base WAV: {s.title} ({s.language})</option>
                      ))}
                    </select>
                  )}
                  <button
                    type="submit"
                    className="vision-gradient-btn ml-auto inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-5 text-xs font-bold text-white"
                  >
                    <Music className="h-3.5 w-3.5" /> Save Song to Library
                  </button>
                </div>
              </form>

              <div className="space-y-2">
                <h3 className="text-xs font-bold text-white">Admin-Added Songs ({registry.adminSongs.length})</h3>
                {registry.adminSongs.length === 0 ? (
                  <p className="rounded-xl border border-white/[0.06] bg-[#131727] p-4 text-xs text-[#94A3B8]">
                    No custom songs added yet. All 247 built-in royalty-free tracks remain active.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {registry.adminSongs.map((s) => (
                      <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#131727] px-3 py-2 text-xs">
                        <div className="min-w-0">
                          <p className="font-semibold text-white truncate">{s.title}</p>
                          <p className="text-[10.5px] text-[#94A3B8]">
                            {s.language} · {s.category} · {s.bpm} BPM · {s.license}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button type="button" onClick={() => togglePreviewSong(s.id)} className="rounded-lg bg-emerald-500/20 px-2.5 py-1 text-[10.5px] font-bold text-emerald-100">
                            {playingSongId === s.id ? 'Stop' : 'Play'}
                          </button>
                          <button type="button" onClick={() => onRemoveAdminSong(s.id)} className="rounded-lg bg-rose-500/15 p-1.5 text-rose-300 hover:bg-rose-500/25">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {(tab === 'link' || tab === 'manage') && (
            <div className="space-y-4">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
                <input
                  value={searchQ}
                  onChange={(e) => setSearchQ(e.target.value)}
                  placeholder="Search template by name, ID, language, subcategory or song ID..."
                  className="w-full rounded-xl border border-white/15 bg-[#090B14] py-2.5 pl-9 pr-3 text-xs text-white outline-none focus:border-violet-400"
                />
              </div>

              {tab === 'manage' && registry.hiddenTemplateIds.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-100">
                  <span>{registry.hiddenTemplateIds.length} built-in templates currently removed/hidden.</span>
                  <button
                    type="button"
                    onClick={onRestoreAllHidden}
                    className="inline-flex items-center gap-1 rounded-lg bg-amber-400 px-2.5 py-1 text-[10.5px] font-bold text-black"
                  >
                    <RotateCcw className="h-3 w-3" /> Restore All
                  </button>
                </div>
              )}

              <div className="space-y-2">
                {filteredTemplates.map((t) => {
                  const linkStatus = getStrictSongLinkStatus(t);
                  const langPool = allSongs.filter(
                    (s) => !t.musicLanguage || s.language.toLowerCase() === t.musicLanguage.toLowerCase()
                  );
                  return (
                    <div key={t.id} className="rounded-xl border border-white/10 bg-[#131727] p-3 text-xs">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="font-bold text-white">{t.name}</p>
                            {linkStatus.status === 'linked' ? (
                              <span className="inline-flex items-center gap-0.5 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9.5px] font-bold text-emerald-200">
                                <CheckCircle2 className="h-2.5 w-2.5" /> Exact Match
                              </span>
                            ) : (
                              <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[9.5px] font-bold text-rose-200">
                                {linkStatus.status.toUpperCase()}
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 font-mono text-[10px] text-[#94A3B8]">
                            ID: {t.id} · Lang: {t.musicLanguage || 'Any'} · Uses: {t.usageCount ?? 0}
                          </p>
                        </div>
                        {tab === 'manage' && (
                          <button
                            type="button"
                            onClick={() => {
                              if (t.isCustom) onDeleteCustomTemplate(t.id);
                              else onHideBuiltInTemplate(t.id);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-400/35 bg-rose-500/15 px-2.5 py-1 text-[10.5px] font-semibold text-rose-200 hover:bg-rose-500/25"
                          >
                            <Trash2 className="h-3 w-3" /> {t.isCustom ? 'Delete' : 'Remove'}
                          </button>
                        )}
                      </div>

                      {tab === 'link' && (
                        <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                          <div className="flex items-center gap-1.5">
                            <select
                              value={t.assignedMusicId || ''}
                              onChange={(e) => {
                                if (!e.target.value) return;
                                onLinkTemplateSong(t.id, e.target.value);
                                onNotify({ title: 'Template song updated', message: `${t.name} → ${e.target.value}`, kind: 'success' });
                              }}
                              className="flex-1 rounded-lg border border-emerald-400/30 bg-[#090B14] px-2 py-1.5 text-[11px] text-emerald-100"
                            >
                              {langPool.map((s) => (
                                <option key={s.id} value={s.id}>
                                  {s.title} ({s.language} · {s.bpm} BPM)
                                </option>
                              ))}
                            </select>
                            {t.assignedMusicId && (
                              <button
                                type="button"
                                onClick={() => togglePreviewSong(t.assignedMusicId!)}
                                className="rounded-lg bg-emerald-500/20 px-2 py-1.5 text-[10.5px] font-bold text-emerald-100"
                              >
                                {playingSongId === t.assignedMusicId ? 'Stop' : 'Play'}
                              </button>
                            )}
                          </div>
                          <select
                            value={t.category}
                            onChange={(e) => {
                              onUpdateTemplateCategory(t.id, e.target.value as TemplateCategory, t.subcategory);
                              onNotify({ title: 'Category updated', message: `${t.name} → ${e.target.value}`, kind: 'success' });
                            }}
                            className="rounded-lg border border-white/15 bg-[#090B14] px-2 py-1.5 text-[11px] text-white"
                          >
                            {TEMPLATE_CATEGORIES.map((c) => (
                              <option key={c} value={c}>{c}</option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>
                  );
                })}
                {tab === 'manage' && registry.hiddenTemplateIds.length > 0 && (
                  <div className="pt-2">
                    <p className="mb-1.5 text-[11px] font-semibold text-amber-200">Hidden Template IDs</p>
                    <div className="flex flex-wrap gap-1.5">
                      {registry.hiddenTemplateIds.map((hid) => (
                        <button
                          key={hid}
                          type="button"
                          onClick={() => onRestoreHiddenTemplate(hid)}
                          className="inline-flex items-center gap-1 rounded-lg border border-amber-400/30 bg-amber-500/10 px-2 py-1 font-mono text-[10px] text-amber-100 hover:bg-amber-500/20"
                        >
                          <RotateCcw className="h-2.5 w-2.5" /> {hid}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

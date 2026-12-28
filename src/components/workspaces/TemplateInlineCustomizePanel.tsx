import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Globe2,
  Loader2,
  MessageSquareQuote,
  Music,
  Pause,
  Play,
  Plus,
  Quote,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import {
  BUILTIN_MUSIC_LANGUAGES,
  type DetectedMusicTheme,
  getLanguageBadge,
  getMusicCategoryVisuals,
  MUSIC_CATEGORIES,
  type MusicCategory,
  type ScoredMusicTrack,
  searchMusicLibrary,
  SELECTABLE_MUSIC_THEMES,
  type SmartMusicTrack,
} from '../../data/smartMusicLibrary';
import { getMusicTrackUrl } from '../../lib/musicTrackUrl';
import {
  type CustomMusicLanguage,
  type CustomMusicTrackRecord,
  getCustomSynthWavUrl,
  loadCustomAudioBlob,
  loadCustomMusicLanguages,
  loadCustomMusicTracks,
  removeCustomMusicTrack,
} from '../../lib/customMusicStore';
import {
  DIALOGUE_CATEGORIES,
  type DialogueCategory,
  searchDialogueLibrary,
  type SearchableDialogueItem,
  searchSfxLibrary,
  searchShayariLibrary,
  SFX_CATEGORIES,
  type SfxCategory,
  SHAYARI_CATEGORIES,
  type ShayariCategory,
} from '../../data/templateInlineCatalog';
import type { AudioThemeId, SfxPresetId, ThemeDialogueLine } from '../../data/themeAudioPacks';
import { unlockAudioNow } from '../../lib/templateAudioEngine';
import { VIDEO_EFFECTS_500 } from '../../data/videoEffects500';
import { VideoEffects500Panel } from './VideoEffects500Panel';
import { WorldMusicAddDrawer } from './WorldMusicAddDrawer';

export type InlineCustomizeTab = 'song' | 'shayari' | 'dialogue' | 'sfx' | 'effects';

interface Props {
  activeSection: InlineCustomizeTab;
  onChangeSection: (tab: InlineCustomizeTab) => void;
  // Song state
  selectedSong: SmartMusicTrack;
  defaultSong: SmartMusicTrack;
  recommendedSongs: ScoredMusicTrack[];
  detectedTheme: DetectedMusicTheme;
  themeOverride: AudioThemeId | 'trending' | null;
  onChangeThemeOverride: (theme: AudioThemeId | 'trending' | null) => void;
  customMusicName: string;
  musicVolume: number;
  musicTrimStart: number;
  musicTrimEnd: number;
  musicStartOffset: number;
  songMaxDur: number;
  beatSyncEnabled: boolean;
  autoDuckEnabled: boolean;
  onSelectSong: (track: SmartMusicTrack, customAudioUrl?: string) => void;
  onRestoreDefaultSong: () => void;
  onUploadCustomSong: () => void;
  onPauseTemplatePreview: () => void;
  onChangeMusicVolume: (val: number) => void;
  onChangeTrimStart: (val: number) => void;
  onChangeTrimEnd: (val: number) => void;
  onChangeStartOffset: (val: number) => void;
  onToggleBeatSync: (on: boolean) => void;
  onToggleAutoDuck: (on: boolean) => void;
  // Shayari state
  selectedShayari: string;
  showShayariOverlay: boolean;
  extraShayariLines: string[];
  onToggleShayariVisible: (show: boolean) => void;
  onReplaceShayari: (text: string) => void;
  onAddExtraShayari: (text: string) => void;
  onRemoveExtraShayari: (index: number) => void;
  onClearShayari: () => void;
  // Dialogue state
  activeDialogueText: string;
  hasDialogueAudio: boolean;
  dialogueTtsBusy: boolean;
  extraDialogues: Array<{ id: string; label: string; text: string; startSec: number }>;
  duration: number;
  onSelectDialogue: (dlg: ThemeDialogueLine, mode: 'replace' | 'add') => void;
  onRemoveExtraDialogue: (id: string) => void;
  // SFX state
  activeSfxPreset: SfxPresetId;
  extraSfxPresets: Array<{ id: string; label: string; timeSec: number }>;
  onPreviewSfx: (id: SfxPresetId) => void;
  onReplaceSfx: (id: SfxPresetId, label: string) => void;
  onAddExtraSfx: (id: SfxPresetId, label: string, timeSec: number) => void;
  onUpdateExtraSfxTime: (index: number, timeSec: number) => void;
  onRemoveExtraSfx: (index: number) => void;
  // 540+ Video Effects state
  appliedEffectIds: string[];
  effectIntensity: number;
  animationTiming: number;
  onToggleEffect: (id: string) => void;
  onClearAllEffects: () => void;
  onChangeEffectIntensity: (val: number) => void;
  onChangeAnimationTiming: (val: number) => void;
}

export function TemplateInlineCustomizePanel({
  activeSection,
  onChangeSection,
  selectedSong,
  defaultSong,
  recommendedSongs,
  detectedTheme,
  themeOverride,
  onChangeThemeOverride,
  customMusicName,
  musicVolume,
  musicTrimStart,
  musicTrimEnd,
  musicStartOffset,
  songMaxDur,
  beatSyncEnabled,
  autoDuckEnabled,
  onSelectSong,
  onRestoreDefaultSong,
  onUploadCustomSong,
  onPauseTemplatePreview,
  onChangeMusicVolume,
  onChangeTrimStart,
  onChangeTrimEnd,
  onChangeStartOffset,
  onToggleBeatSync,
  onToggleAutoDuck,
  selectedShayari,
  showShayariOverlay,
  extraShayariLines,
  onToggleShayariVisible,
  onReplaceShayari,
  onAddExtraShayari,
  onRemoveExtraShayari,
  onClearShayari,
  activeDialogueText,
  hasDialogueAudio,
  dialogueTtsBusy,
  extraDialogues,
  duration,
  onSelectDialogue,
  onRemoveExtraDialogue,
  activeSfxPreset,
  extraSfxPresets,
  onPreviewSfx,
  onReplaceSfx,
  onAddExtraSfx,
  onUpdateExtraSfxTime,
  onRemoveExtraSfx,
  appliedEffectIds,
  effectIntensity,
  animationTiming,
  onToggleEffect,
  onClearAllEffects,
  onChangeEffectIntensity,
  onChangeAnimationTiming,
}: Props) {
  // Song search + world languages + custom extensible library state
  const [songQuery, setSongQuery] = useState('');
  const [songCategory, setSongCategory] = useState<MusicCategory>('All');
  const [songLanguage, setSongLanguage] = useState<string>('All');
  const [showAddDrawer, setShowAddDrawer] = useState(false);
  const [showThemePicker, setShowThemePicker] = useState(false);
  const [customLanguages, setCustomLanguages] = useState<CustomMusicLanguage[]>(() => loadCustomMusicLanguages());
  const [customTracks, setCustomTracks] = useState<CustomMusicTrackRecord[]>(() => loadCustomMusicTracks());
  const [playingSongId, setPlayingSongId] = useState<string | null>(null);
  const [loadingSongId, setLoadingSongId] = useState<string | null>(null);
  const [songError, setSongError] = useState('');
  const songAudioRef = useRef<HTMLAudioElement | null>(null);
  const previewBlobUrlRef = useRef<string | null>(null);

  // Shayari search + custom input state
  const [shayariQuery, setShayariQuery] = useState('');
  const [shayariCategory, setShayariCategory] = useState<ShayariCategory>('All');
  const [customShayariDraft, setCustomShayariDraft] = useState('');

  // Dialogue search + instant speech preview state
  const [dialogueQuery, setDialogueQuery] = useState('');
  const [dialogueCategory, setDialogueCategory] = useState<DialogueCategory>('All');
  const [speakingDlgId, setSpeakingDlgId] = useState<string | null>(null);

  // SFX search state
  const [sfxQuery, setSfxQuery] = useState('');
  const [sfxCategory, setSfxCategory] = useState<SfxCategory>('All');

  const stopSongPreview = () => {
    if (songAudioRef.current) {
      songAudioRef.current.onplaying = null;
      songAudioRef.current.onerror = null;
      songAudioRef.current.onended = null;
      songAudioRef.current.pause();
      songAudioRef.current.removeAttribute('src');
      songAudioRef.current.load();
      songAudioRef.current = null;
    }
    if (previewBlobUrlRef.current) {
      URL.revokeObjectURL(previewBlobUrlRef.current);
      previewBlobUrlRef.current = null;
    }
    setPlayingSongId(null);
    setLoadingSongId(null);
  };

  const stopDialogueSpeech = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    setSpeakingDlgId(null);
  };

  useEffect(() => {
    return () => {
      stopSongPreview();
      stopDialogueSpeech();
    };
  }, []);

  // Stop previews when switching inline section
  useEffect(() => {
    if (activeSection !== 'song') stopSongPreview();
    if (activeSection !== 'dialogue') stopDialogueSpeech();
  }, [activeSection]);

  const userCustomSmartTracks = useMemo<SmartMusicTrack[]>(
    () =>
      customTracks.map((r) => ({
        id: r.id,
        title: r.title,
        artist: r.artist,
        language: r.language,
        regionProfile: r.regionProfile as SmartMusicTrack['regionProfile'],
        category: r.category,
        mood: r.mood,
        style: r.style,
        bpm: r.bpm,
        durationSec: r.durationSec,
        defaultTrimStart: 0,
        license: r.hasUploadedAudio ? 'User Uploaded Audio' : 'Custom Studio Synth WAV',
        tags: r.tags,
        isUserCustom: true,
        hasUploadedAudio: r.hasUploadedAudio,
      })),
    [customTracks]
  );

  const allLanguageChips = useMemo(
    () => [
      ...BUILTIN_MUSIC_LANGUAGES.map((l) => ({
        id: l.id,
        label: l.label,
        nativeLabel: l.nativeLabel,
        badge: l.badge,
      })),
      ...customLanguages.map((l) => ({
        id: l.label,
        label: l.label,
        nativeLabel: l.nativeLabel,
        badge: l.badge,
      })),
    ],
    [customLanguages]
  );

  const songResults = useMemo(
    () =>
      searchMusicLibrary(
        songQuery,
        songCategory,
        songLanguage,
        userCustomSmartTracks,
        detectedTheme.allowedCategories
      ),
    [songQuery, songCategory, songLanguage, userCustomSmartTracks, detectedTheme.allowedCategories]
  );
  const shayariResults = useMemo(
    () => searchShayariLibrary(shayariQuery, shayariCategory),
    [shayariQuery, shayariCategory]
  );
  const dialogueResults = useMemo(
    () => searchDialogueLibrary(dialogueQuery, dialogueCategory),
    [dialogueQuery, dialogueCategory]
  );
  const sfxResults = useMemo(
    () => searchSfxLibrary(sfxQuery, sfxCategory),
    [sfxQuery, sfxCategory]
  );

  const resolvePlayableUrlForTrack = async (track: SmartMusicTrack): Promise<{ url: string; isBlob: boolean }> => {
    if (track.isUserCustom) {
      if (track.hasUploadedAudio) {
        const blob = await loadCustomAudioBlob(track.id);
        if (blob) {
          return { url: URL.createObjectURL(blob), isBlob: true };
        }
      }
      return {
        url: getCustomSynthWavUrl({
          style: track.style,
          bpm: track.bpm,
          seed: track.id,
          regionProfile: track.regionProfile,
        }),
        isBlob: false,
      };
    }
    return { url: getMusicTrackUrl(track.id), isBlob: false };
  };

  const handleSelectSongItem = async (track: SmartMusicTrack) => {
    stopSongPreview();
    if (track.isUserCustom) {
      const resolved = await resolvePlayableUrlForTrack(track);
      onSelectSong(track, resolved.url);
    } else {
      onSelectSong(track);
    }
  };

  const handlePreviewSong = async (track: SmartMusicTrack) => {
    setSongError('');
    if (playingSongId === track.id || loadingSongId === track.id) {
      stopSongPreview();
      return;
    }
    stopDialogueSpeech();
    stopSongPreview();
    onPauseTemplatePreview();
    unlockAudioNow();

    setLoadingSongId(track.id);
    const resolved = await resolvePlayableUrlForTrack(track);
    if (resolved.isBlob) {
      previewBlobUrlRef.current = resolved.url;
    }

    const aud = new Audio();
    aud.preload = 'auto';
    aud.loop = true;
    aud.volume = 0.85;
    aud.src = resolved.url;
    songAudioRef.current = aud;

    aud.onplaying = () => {
      if (songAudioRef.current !== aud) return;
      setLoadingSongId(null);
      setPlayingSongId(track.id);
    };
    aud.onerror = () => {
      if (songAudioRef.current !== aud) return;
      stopSongPreview();
      setSongError(`Could not load "${track.title}". Please try another song.`);
    };
    aud.play().catch((err) => {
      if (songAudioRef.current !== aud) return;
      stopSongPreview();
      const msg = err instanceof Error ? err.message : '';
      setSongError(
        /notallowed|gesture|interact/i.test(msg)
          ? 'Tap Play again to enable audio playback in your browser.'
          : `Playback failed for "${track.title}".`
      );
    });
  };

  const handlePreviewDialogue = (item: SearchableDialogueItem) => {
    if (speakingDlgId === item.id) {
      stopDialogueSpeech();
      return;
    }
    stopSongPreview();
    stopDialogueSpeech();
    onPauseTemplatePreview();
    unlockAudioNow();

    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return;
    }
    try {
      const utter = new SpeechSynthesisUtterance(item.text);
      utter.lang = item.language === 'hi' ? 'hi-IN' : item.language === 'hinglish' ? 'en-IN' : 'en-US';
      utter.rate = item.category === 'Rangdari' || item.category === 'Royal' ? 0.88 : 0.96;
      utter.pitch = item.category === 'Rangdari' || item.category === 'Devotional' ? 0.82 : 1.0;
      const voices = window.speechSynthesis.getVoices();
      const matched = voices.find((v) =>
        item.language === 'hi' ? /hi|hindi/i.test(v.lang) : /en-IN|en-US|en-GB/i.test(v.lang)
      );
      if (matched) utter.voice = matched;
      utter.onend = () => setSpeakingDlgId(null);
      utter.onerror = () => setSpeakingDlgId(null);
      setSpeakingDlgId(item.id);
      window.speechSynthesis.speak(utter);
    } catch {
      setSpeakingDlgId(null);
    }
  };

  const sections: Array<{ id: InlineCustomizeTab; label: string; icon: typeof Music; count?: number }> = [
    { id: 'effects', label: `Effects (${VIDEO_EFFECTS_500.length})`, icon: Sparkles, count: appliedEffectIds.length },
    { id: 'song', label: 'Change Song', icon: Music },
    { id: 'shayari', label: 'Shayari', icon: Quote, count: extraShayariLines.length + (selectedShayari ? 1 : 0) },
    { id: 'dialogue', label: 'Dialogue', icon: MessageSquareQuote, count: extraDialogues.length + (activeDialogueText ? 1 : 0) },
    { id: 'sfx', label: 'Sound FX', icon: Volume2, count: extraSfxPresets.length + (activeSfxPreset !== 'none' ? 1 : 0) },
  ];

  return (
    <div className="rounded-2xl border border-emerald-400/25 bg-[#0e1222] p-3 shadow-lg">
      {/* Inline Section Selector Bar — Stays inside the exact same template screen */}
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
        {sections.map(({ id, label, icon: Icon, count }) => {
          const active = activeSection === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onChangeSection(id)}
              className={`flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-[11px] font-bold transition ${
                active
                  ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-100 shadow'
                  : 'border-white/10 bg-[#14192d] text-[#A8B2CC] hover:border-white/25 hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{label}</span>
              {typeof count === 'number' && count > 0 && (
                <span className="rounded-full bg-white/10 px-1.5 py-0.5 font-mono text-[9px] leading-none text-white">
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ================= 1. CHANGE SONG (WORLD LANGUAGES AI SMART MUSIC) ================= */}
      {activeSection === 'song' && (
        <div className="mt-3 space-y-2.5">
          {/* Active Song Header with Album Cover Thumbnail + AI Theme Badge */}
          {(() => {
            const activeVis = getMusicCategoryVisuals(selectedSong.category);
            return (
              <div
                className="space-y-2 rounded-xl border border-emerald-400/35 px-3 py-2.5"
                style={{ background: `linear-gradient(120deg, ${activeVis.from}, #0f172a)` }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    <div
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/20 text-lg shadow-md"
                      style={{ background: `linear-gradient(135deg, ${activeVis.accent}55, ${activeVis.to})` }}
                    >
                      {activeVis.badge}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="text-[9px] font-bold uppercase tracking-wider text-emerald-300">
                          {detectedTheme.emoji} {detectedTheme.label}
                        </p>
                        <span className="rounded bg-white/15 px-1.5 py-0.5 text-[8.5px] font-semibold text-white">
                          {getLanguageBadge(selectedSong.language)} {selectedSong.language}
                        </span>
                      </div>
                      <p className="truncate text-xs font-bold text-white">
                        {customMusicName || selectedSong.title}
                      </p>
                      <p className="truncate text-[10px] text-[#B8C4DA]">
                        {customMusicName
                          ? 'Custom audio active'
                          : `${selectedSong.artist} · ${selectedSong.category} · ${selectedSong.bpm} BPM`}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowThemePicker((v) => !v)}
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-400/40 bg-amber-500/15 px-2 py-1.5 text-[10px] font-semibold text-amber-100 hover:bg-amber-500/30"
                    >
                      <Sparkles className="h-3 w-3" /> Theme
                    </button>
                    <button
                      type="button"
                      onClick={onRestoreDefaultSong}
                      className="inline-flex items-center gap-1 rounded-lg border border-white/20 bg-black/35 px-2 py-1.5 text-[10px] font-medium text-[#E2E8F0] hover:bg-black/55"
                    >
                      <RotateCcw className="h-3 w-3" /> Restore Original
                    </button>
                    <button
                      type="button"
                      onClick={onUploadCustomSong}
                      className="inline-flex items-center gap-1 rounded-lg border border-sky-400/45 bg-sky-500/20 px-2 py-1.5 text-[10px] font-semibold text-sky-100 hover:bg-sky-500/35"
                    >
                      <Upload className="h-3 w-3" /> Upload
                    </button>
                  </div>
                </div>

                {/* Inline AI Theme Prompt when theme is unclear or user taps Theme */}
                {(showThemePicker || detectedTheme.confidence === 'low') && (
                  <div className="rounded-lg border border-amber-400/30 bg-black/35 p-2">
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <p className="text-[10px] font-semibold text-amber-200">
                        {detectedTheme.confidence === 'low'
                          ? 'Choose your video theme for the best auto-matched songs:'
                          : 'Switch AI Music Theme:'}
                      </p>
                      {themeOverride && (
                        <button
                          type="button"
                          onClick={() => {
                            onChangeThemeOverride(null);
                            setShowThemePicker(false);
                          }}
                          className="text-[9.5px] font-semibold text-emerald-300 hover:underline"
                        >
                          Auto Detect
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {SELECTABLE_MUSIC_THEMES.map((item) => {
                        const active = detectedTheme.theme === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              onChangeThemeOverride(item.id);
                              setShowThemePicker(false);
                            }}
                            className={`rounded-full px-2.5 py-1 text-[9.5px] font-semibold transition ${
                              active
                                ? 'bg-amber-500 text-black'
                                : 'border border-white/15 bg-white/5 text-[#E2E8F0] hover:bg-white/15'
                            }`}
                          >
                            {item.emoji} {item.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {/* Inline Professional Audio Controls (Volume, Trim, Start Point, Beat Sync, Auto-Duck) */}
          <div className="space-y-2 rounded-xl border border-white/10 bg-[#0b1020] p-2.5">
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <label className="block space-y-0.5 text-[9.5px] text-[#B8C0D8]">
                <span>Music Vol ({Math.round(musicVolume * 100)}%)</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={musicVolume}
                  onChange={(e) => onChangeMusicVolume(Number(e.target.value))}
                  className="w-full accent-emerald-400"
                />
              </label>
              <label className="block space-y-0.5 text-[9.5px] text-[#B8C0D8]">
                <span>Trim Start ({musicTrimStart}s)</span>
                <input
                  type="range"
                  min={0}
                  max={Math.max(1, songMaxDur - 2)}
                  value={Math.min(songMaxDur - 2, musicTrimStart)}
                  onChange={(e) => onChangeTrimStart(Number(e.target.value))}
                  className="w-full accent-sky-400"
                />
              </label>
              <label className="block space-y-0.5 text-[9.5px] text-[#B8C0D8]">
                <span>Trim End ({musicTrimEnd}s)</span>
                <input
                  type="range"
                  min={Math.min(songMaxDur, musicTrimStart + 2)}
                  max={Math.max(4, songMaxDur)}
                  value={Math.min(songMaxDur, musicTrimEnd)}
                  onChange={(e) => onChangeTrimEnd(Number(e.target.value))}
                  className="w-full accent-sky-400"
                />
              </label>
              <label className="block space-y-0.5 text-[9.5px] text-[#B8C0D8]">
                <span>Start Pt ({musicStartOffset}s)</span>
                <input
                  type="range"
                  min={musicTrimStart}
                  max={Math.max(musicTrimStart, musicTrimEnd - 1)}
                  value={Math.max(musicTrimStart, Math.min(musicStartOffset, musicTrimEnd - 1))}
                  onChange={(e) => onChangeStartOffset(Number(e.target.value))}
                  className="w-full accent-amber-400"
                />
              </label>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-1.5 text-[10px] text-[#CBD5E1]">
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={beatSyncEnabled}
                    onChange={(e) => onToggleBeatSync(e.target.checked)}
                    className="h-3 w-3 accent-emerald-400"
                  />
                  Sync Video Beats & Effects
                </label>
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={autoDuckEnabled}
                    onChange={(e) => onToggleAutoDuck(e.target.checked)}
                    className="h-3 w-3 accent-violet-400"
                  />
                  Auto-Lower Music During Dialogue
                </label>
              </div>
              <button
                type="button"
                onClick={() => setShowAddDrawer((v) => !v)}
                className="inline-flex items-center gap-1 rounded-lg border border-sky-400/40 bg-sky-500/15 px-2.5 py-1 text-[9.5px] font-bold text-sky-200 hover:bg-sky-500/30"
              >
                <Globe2 className="h-3 w-3" /> + Add Language / Song
              </button>
            </div>
          </div>

          {/* Extensible Add New Language / Song Drawer */}
          {showAddDrawer && (
            <WorldMusicAddDrawer
              customLanguages={customLanguages}
              onClose={() => setShowAddDrawer(false)}
              onLanguageAdded={(lang) => {
                setCustomLanguages(loadCustomMusicLanguages());
                setSongLanguage(lang.label);
              }}
              onTrackAdded={(trackObj, _record, audioUrl) => {
                setCustomTracks(loadCustomMusicTracks());
                setSongLanguage(trackObj.language);
                setSongCategory('All');
                setSongQuery('');
                onSelectSong(
                  trackObj,
                  audioUrl ||
                    getCustomSynthWavUrl({
                      style: trackObj.style,
                      bpm: trackObj.bpm,
                      seed: trackObj.id,
                      regionProfile: trackObj.regionProfile,
                    })
                );
              }}
            />
          )}

          {/* Multilingual Search */}
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
            <input
              type="text"
              value={songQuery}
              onChange={(e) => setSongQuery(e.target.value)}
              placeholder="Search any language, singer, song: भोजपुरी, रंगदारी, हनुमान, महादेव, punjabi, tamil, arabic, kpop..."
              className="w-full rounded-xl border border-white/10 bg-[#090B14] py-2 pl-8 pr-8 text-xs text-white outline-none focus:border-emerald-400"
            />
            {songQuery && (
              <button
                type="button"
                onClick={() => setSongQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-white"
                aria-label="Clear song search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* World Languages Filter Bar (23+ Built-In + User-Added Languages) */}
          <div className="flex gap-1 overflow-x-auto pb-1 vision-subtle-scroll">
            {allLanguageChips.map((lang) => {
              const active = songLanguage.toLowerCase() === lang.id.toLowerCase();
              return (
                <button
                  key={`lang-${lang.id}`}
                  type="button"
                  onClick={() => setSongLanguage(lang.id)}
                  className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-semibold transition ${
                    active
                      ? 'bg-sky-600 text-white shadow'
                      : 'border border-white/10 bg-[#10182b] text-[#B8C4DA] hover:text-white'
                  }`}
                >
                  {lang.badge} {lang.label}
                  {lang.id !== 'All' && lang.nativeLabel !== lang.label ? ` (${lang.nativeLabel})` : ''}
                </button>
              );
            })}
          </div>

          {/* Category Filter Bar */}
          <div className="flex gap-1 overflow-x-auto pb-1 vision-subtle-scroll">
            {MUSIC_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSongCategory(cat)}
                className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-semibold transition ${
                  songCategory === cat
                    ? 'bg-emerald-600 text-white'
                    : 'border border-white/10 bg-[#14182b] text-[#A8B2CC] hover:text-white'
                }`}
              >
                {cat === 'Cinematic Background Music'
                  ? 'Cinematic'
                  : cat === 'Birthday & Festival Songs'
                  ? 'Birthday/Fest'
                  : cat.replace(' Songs', '').replace(' Music', '')}
              </button>
            ))}
          </div>

          {songError && (
            <div className="flex items-center gap-1.5 rounded-xl border border-rose-400/40 bg-rose-500/15 px-2.5 py-1.5 text-[10.5px] text-rose-200">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              <span>{songError}</span>
            </div>
          )}

          {/* AI Recommended Matches Strip (shown when browsing without typing a query) */}
          {!songQuery.trim() && songCategory === 'All' && songLanguage === 'All' && recommendedSongs.length > 0 && (
            <div className="space-y-1.5 rounded-xl border border-emerald-400/20 bg-emerald-500/[0.05] p-2">
              <p className="flex items-center gap-1 text-[10px] font-bold text-emerald-300">
                <Sparkles className="h-3 w-3" />
                AI Recommended For {detectedTheme.label} ({recommendedSongs.length} exact theme matches across languages)
              </p>
              <div className="flex gap-2 overflow-x-auto pb-1 vision-subtle-scroll">
                {recommendedSongs.slice(0, 8).map(({ track, matchScore, isTrending }) => {
                  const vis = getMusicCategoryVisuals(track.category);
                  const isSel = !customMusicName && selectedSong.id === track.id;
                  const isPlay = playingSongId === track.id;
                  const isLoad = loadingSongId === track.id;
                  return (
                    <div
                      key={`rec-${track.id}`}
                      className={`w-[172px] shrink-0 rounded-xl border p-2 transition ${
                        isSel
                          ? 'border-emerald-400/70 bg-emerald-500/15'
                          : 'border-white/10 bg-[#12172a]'
                      }`}
                    >
                      <div
                        className="flex h-12 w-full items-center justify-between rounded-lg px-2"
                        style={{ background: `linear-gradient(135deg, ${vis.from}, ${vis.accent}55)` }}
                      >
                        <span className="text-lg">{vis.badge}</span>
                        <div className="flex flex-col items-end gap-0.5">
                          <span className="rounded bg-black/55 px-1.5 py-0.5 font-mono text-[8.5px] font-bold text-emerald-200">
                            {matchScore}% Match
                          </span>
                          <span className="rounded bg-black/55 px-1.5 py-0.5 text-[7.5px] font-semibold text-sky-200">
                            {track.language}
                            {isTrending ? ' · 🔥' : ''}
                          </span>
                        </div>
                      </div>
                      <p className="mt-1.5 truncate text-[10.5px] font-bold text-white">{track.title}</p>
                      <p className="truncate text-[9px] text-[#94A3B8]">{track.artist} · {track.bpm} BPM</p>
                      <div className="mt-1.5 flex gap-1">
                        <button
                          type="button"
                          onClick={() => void handlePreviewSong(track)}
                          className="inline-flex h-6 w-7 shrink-0 items-center justify-center rounded-md border border-white/15 bg-white/5 text-white hover:bg-white/15"
                          aria-label={`Preview ${track.title}`}
                        >
                          {isLoad ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : isPlay ? (
                            <Pause className="h-3 w-3 text-amber-300" />
                          ) : (
                            <Play className="h-3 w-3" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleSelectSongItem(track)}
                          className={`flex-1 rounded-md py-1 text-[9.5px] font-bold ${
                            isSel ? 'bg-emerald-600 text-white' : 'bg-violet-600 text-white hover:bg-violet-500'
                          }`}
                        >
                          {isSel ? 'Active' : 'Add Song'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Matching Songs List with Thumbnails + Language Badges */}
          <div className="max-h-64 space-y-1.5 overflow-y-auto pr-0.5 vision-subtle-scroll">
            <p className="text-[9.5px] text-[#94A3B8]">
              {songResults.length} matching real playable songs
              {songLanguage !== 'All' ? ` in ${songLanguage}` : ` across ${allLanguageChips.length - 1} languages`}
              {' · theme matches shown first'}
            </p>
            {songResults.map((track) => {
              const vis = getMusicCategoryVisuals(track.category);
              const isSelected = !customMusicName && selectedSong.id === track.id;
              const isPlaying = playingSongId === track.id;
              const isLoading = loadingSongId === track.id;
              const isDef = defaultSong.id === track.id;
              const isThemeMatch = detectedTheme.allowedCategories.includes(track.category);
              const recInfo = recommendedSongs.find((r) => r.track.id === track.id);
              return (
                <div
                  key={track.id}
                  className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-2.5 py-2 transition ${
                    isSelected
                      ? 'border-emerald-400/55 bg-emerald-500/12'
                      : 'border-white/[0.08] bg-[#13172a] hover:border-white/20'
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <div
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/15 text-sm shadow"
                      style={{ background: `linear-gradient(135deg, ${vis.from}, ${vis.accent}66)` }}
                    >
                      {isPlaying ? (
                        <div className="flex h-3.5 items-end gap-0.5">
                          <span className="h-3 w-0.5 animate-pulse bg-white" />
                          <span className="h-2 w-0.5 animate-pulse bg-emerald-200" />
                          <span className="h-3.5 w-0.5 animate-pulse bg-white" />
                        </div>
                      ) : (
                        vis.badge
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-[11.5px] font-bold text-white">{track.title}</span>
                        <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[8.5px] font-semibold text-sky-200">
                          {getLanguageBadge(track.language)} {track.language}
                        </span>
                        {isDef && (
                          <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[8.5px] font-semibold text-amber-200">
                            Original
                          </span>
                        )}
                        {recInfo ? (
                          <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[8.5px] font-semibold text-emerald-200">
                            {recInfo.matchScore}% Match
                          </span>
                        ) : isThemeMatch ? (
                          <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[8.5px] font-semibold text-emerald-200">
                            Theme Match
                          </span>
                        ) : null}
                        {track.isUserCustom && (
                          <span className="rounded bg-fuchsia-500/20 px-1.5 py-0.5 text-[8.5px] font-semibold text-fuchsia-200">
                            Custom
                          </span>
                        )}
                      </div>
                      <p className="truncate text-[9.5px] text-[#94A3B8]">
                        {track.artist} · {track.category.replace(' Songs', '').replace(' Music', '')} · {track.mood} · {track.bpm} BPM
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handlePreviewSong(track)}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[10px] font-semibold transition ${
                        isLoading
                          ? 'bg-sky-600 text-white'
                          : isPlaying
                          ? 'bg-amber-500 text-black'
                          : 'border border-white/15 bg-white/5 text-white hover:bg-white/15'
                      }`}
                    >
                      {isLoading ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : isPlaying ? (
                        <Pause className="h-3 w-3" />
                      ) : (
                        <Play className="h-3 w-3" />
                      )}
                      {isLoading ? 'Loading' : isPlaying ? 'Pause' : 'Play'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleSelectSongItem(track)}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[10px] font-bold transition ${
                        isSelected
                          ? 'bg-emerald-600 text-white'
                          : 'bg-violet-600 text-white hover:bg-violet-500'
                      }`}
                    >
                      {isSelected ? <Check className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
                      {isSelected ? 'Added' : 'Add Song'}
                    </button>
                    {track.isUserCustom && (
                      <button
                        type="button"
                        onClick={() => {
                          if (playingSongId === track.id) stopSongPreview();
                          setCustomTracks(removeCustomMusicTrack(track.id));
                        }}
                        className="rounded-lg border border-white/10 p-1.5 text-[#94A3B8] hover:text-rose-300"
                        aria-label={`Remove ${track.title}`}
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
            {songResults.length === 0 && (
              <div className="space-y-2 py-4 text-center">
                <p className="text-xs text-[#94A3B8]">
                  No songs matched &ldquo;{songQuery || songLanguage}&rdquo;.
                </p>
                <button
                  type="button"
                  onClick={() => setShowAddDrawer(true)}
                  className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-3 py-1.5 text-[10.5px] font-bold text-white hover:bg-sky-500"
                >
                  <Plus className="h-3 w-3" /> Add This Language / Song
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================= 2. CHANGE SHAYARI ================= */}
      {activeSection === 'shayari' && (
        <div className="mt-3 space-y-2.5">
          {/* Active Shayari Display */}
          <div className="rounded-xl border border-fuchsia-400/30 bg-[#1a132c] px-3 py-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[9.5px] font-semibold uppercase tracking-wider text-fuchsia-300">
                Active Shayari on Video
              </span>
              <div className="flex items-center gap-2">
                <label className="inline-flex items-center gap-1 text-[10px] text-[#CBD5E1]">
                  <input
                    type="checkbox"
                    checked={showShayariOverlay}
                    onChange={(e) => onToggleShayariVisible(e.target.checked)}
                    className="h-3 w-3 accent-fuchsia-500"
                  />
                  Show
                </label>
                {selectedShayari && (
                  <button
                    type="button"
                    onClick={onClearShayari}
                    className="text-[10px] text-rose-300 hover:underline"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>
            <p className="mt-1 text-xs italic text-white">
              {selectedShayari ? `“${selectedShayari}”` : 'No shayari added yet — pick one below or write your own!'}
            </p>
            {extraShayariLines.length > 0 && (
              <div className="mt-2 space-y-1 border-t border-white/10 pt-1.5">
                <p className="text-[9.5px] text-fuchsia-200/80">
                  Additional rotating shayari lines ({extraShayariLines.length}):
                </p>
                {extraShayariLines.map((line, idx) => (
                  <div key={`${idx}-${line.slice(0, 12)}`} className="flex items-center justify-between gap-2 rounded-lg bg-black/25 px-2 py-1 text-[10px] text-[#E2E8F0]">
                    <span className="truncate">#{idx + 2} &ldquo;{line}&rdquo;</span>
                    <button
                      type="button"
                      onClick={() => onRemoveExtraShayari(idx)}
                      className="text-[#94A3B8] hover:text-rose-300"
                      aria-label="Remove shayari line"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Search & Categories */}
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
            <input
              type="text"
              value={shayariQuery}
              onChange={(e) => setShayariQuery(e.target.value)}
              placeholder="Search shayari: attitude, rangdari, royal, pyaar, sad, mahadev, dosti..."
              className="w-full rounded-xl border border-white/10 bg-[#090B14] py-2 pl-8 pr-8 text-xs text-white outline-none focus:border-fuchsia-400"
            />
            {shayariQuery && (
              <button
                type="button"
                onClick={() => setShayariQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex gap-1 overflow-x-auto pb-1 vision-subtle-scroll">
            {SHAYARI_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setShayariCategory(cat)}
                className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-semibold transition ${
                  shayariCategory === cat
                    ? 'bg-fuchsia-600 text-white'
                    : 'border border-white/10 bg-[#14182b] text-[#A8B2CC] hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Custom Shayari Quick Add */}
          <div className="flex gap-1.5">
            <input
              type="text"
              value={customShayariDraft}
              onChange={(e) => setCustomShayariDraft(e.target.value)}
              placeholder="Or type your own custom shayari..."
              className="flex-1 rounded-xl border border-white/10 bg-[#090B14] px-3 py-1.5 text-[11px] text-white outline-none focus:border-fuchsia-400"
            />
            <button
              type="button"
              disabled={!customShayariDraft.trim()}
              onClick={() => {
                onReplaceShayari(customShayariDraft.trim());
                setCustomShayariDraft('');
              }}
              className="shrink-0 rounded-xl bg-fuchsia-600 px-3 py-1.5 text-[10px] font-bold text-white disabled:opacity-40"
            >
              Apply
            </button>
          </div>

          {/* Matching Shayari List */}
          <div className="max-h-56 space-y-1.5 overflow-y-auto pr-0.5 vision-subtle-scroll">
            <p className="text-[9.5px] text-[#94A3B8]">{shayariResults.length} matching shayaris</p>
            {shayariResults.map((item) => {
              const isActive = selectedShayari.trim() === item.text.trim();
              return (
                <div
                  key={item.id}
                  className={`rounded-xl border px-2.5 py-2 transition ${
                    isActive ? 'border-fuchsia-400/60 bg-fuchsia-500/12' : 'border-white/[0.08] bg-[#13172a]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[10.5px] font-bold text-fuchsia-200">{item.title}</span>
                        <span className="rounded bg-white/10 px-1.5 py-0.5 text-[8.5px] text-[#CBD5E1]">
                          {item.category}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] italic leading-snug text-white">&ldquo;{item.text}&rdquo;</p>
                    </div>
                  </div>
                  <div className="mt-2 flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => onAddExtraShayari(item.text)}
                      className="inline-flex items-center gap-1 rounded-lg border border-fuchsia-400/35 bg-fuchsia-500/10 px-2.5 py-1 text-[9.5px] font-semibold text-fuchsia-100 hover:bg-fuchsia-500/25"
                    >
                      <Plus className="h-3 w-3" /> Stack Line
                    </button>
                    <button
                      type="button"
                      onClick={() => onReplaceShayari(item.text)}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[10px] font-bold ${
                        isActive ? 'bg-emerald-600 text-white' : 'bg-fuchsia-600 text-white hover:bg-fuchsia-500'
                      }`}
                    >
                      {isActive ? <Check className="h-3 w-3" /> : null}
                      {isActive ? 'Active' : 'Add to Template'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ================= 3. CHANGE DIALOGUE ================= */}
      {activeSection === 'dialogue' && (
        <div className="mt-3 space-y-2.5">
          {/* Active Dialogue Header */}
          <div className="rounded-xl border border-violet-400/30 bg-[#17122e] px-3 py-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[9.5px] font-semibold uppercase tracking-wider text-violet-300">
                Active Dialogue
              </span>
              <span className="inline-flex items-center gap-1 text-[9.5px] text-emerald-300">
                {dialogueTtsBusy ? (
                  <>
                    <Loader2 className="h-3 w-3 animate-spin" /> Generating AI Voice...
                  </>
                ) : hasDialogueAudio ? (
                  <>
                    <Sparkles className="h-3 w-3" /> AI Voice Ready
                  </>
                ) : (
                  'Caption active (click Add to generate AI voice)'
                )}
              </span>
            </div>
            <p className="mt-1 text-xs text-white">{activeDialogueText || 'No dialogue selected.'}</p>
            {extraDialogues.length > 0 && (
              <div className="mt-2 space-y-1 border-t border-white/10 pt-1.5">
                {extraDialogues.map((ed) => (
                  <div key={ed.id} className="flex items-center justify-between gap-2 rounded-lg bg-black/25 px-2 py-1 text-[10px] text-[#E2E8F0]">
                    <span className="truncate">
                      @{ed.startSec.toFixed(1)}s · {ed.label}: {ed.text}
                    </span>
                    <button
                      type="button"
                      onClick={() => onRemoveExtraDialogue(ed.id)}
                      className="text-[#94A3B8] hover:text-rose-300"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Search & Categories */}
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
            <input
              type="text"
              value={dialogueQuery}
              onChange={(e) => setDialogueQuery(e.target.value)}
              placeholder="Search dialogues: attitude, rangdari, royal, bajrang bali, mahadev, cinematic..."
              className="w-full rounded-xl border border-white/10 bg-[#090B14] py-2 pl-8 pr-8 text-xs text-white outline-none focus:border-violet-400"
            />
            {dialogueQuery && (
              <button
                type="button"
                onClick={() => setDialogueQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex gap-1 overflow-x-auto pb-1 vision-subtle-scroll">
            {DIALOGUE_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setDialogueCategory(cat)}
                className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-semibold transition ${
                  dialogueCategory === cat
                    ? 'bg-violet-600 text-white'
                    : 'border border-white/10 bg-[#14182b] text-[#A8B2CC] hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Matching Dialogues List */}
          <div className="max-h-60 space-y-1.5 overflow-y-auto pr-0.5 vision-subtle-scroll">
            <p className="text-[9.5px] text-[#94A3B8]">{dialogueResults.length} matching dialogues</p>
            {dialogueResults.map((dlg) => {
              const isSelected = activeDialogueText.trim() === dlg.text.trim();
              const isSpeaking = speakingDlgId === dlg.id;
              return (
                <div
                  key={dlg.id}
                  className={`rounded-xl border px-2.5 py-2 transition ${
                    isSelected ? 'border-violet-400/60 bg-violet-500/12' : 'border-white/[0.08] bg-[#13172a]'
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10.5px] font-bold text-violet-200">{dlg.label}</span>
                    <span className="rounded bg-white/10 px-1.5 py-0.5 text-[8.5px] text-[#CBD5E1]">
                      {dlg.category}
                    </span>
                    <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-[8.5px] uppercase text-sky-200">
                      {dlg.language}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] leading-snug text-white">{dlg.text}</p>
                  <div className="mt-2 flex flex-wrap items-center justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => handlePreviewDialogue(dlg)}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[10px] font-semibold ${
                        isSpeaking
                          ? 'bg-amber-500 text-black'
                          : 'border border-white/15 bg-white/5 text-white hover:bg-white/15'
                      }`}
                    >
                      {isSpeaking ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                      {isSpeaking ? 'Stop' : 'Play Preview'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        stopDialogueSpeech();
                        onSelectDialogue(dlg, 'add');
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-violet-400/35 bg-violet-500/15 px-2.5 py-1 text-[9.5px] font-semibold text-violet-100 hover:bg-violet-500/25"
                    >
                      <Plus className="h-3 w-3" /> Add Extra
                    </button>
                    <button
                      type="button"
                      disabled={dialogueTtsBusy}
                      onClick={() => {
                        stopDialogueSpeech();
                        onSelectDialogue(dlg, 'replace');
                      }}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[10px] font-bold disabled:opacity-50 ${
                        isSelected ? 'bg-emerald-600 text-white' : 'bg-violet-600 text-white hover:bg-violet-500'
                      }`}
                    >
                      {isSelected ? <Check className="h-3 w-3" /> : null}
                      {isSelected ? 'Selected' : 'Add to Template'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ================= 4. SOUND EFFECTS ================= */}
      {activeSection === 'sfx' && (
        <div className="mt-3 space-y-2.5">
          {/* Active SFX Summary */}
          <div className="rounded-xl border border-amber-400/30 bg-[#1e1a12] px-3 py-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[9.5px] font-semibold uppercase tracking-wider text-amber-300">
                Active Sound Effects ({(activeSfxPreset !== 'none' ? 1 : 0) + extraSfxPresets.length})
              </span>
              <span className="font-mono text-[10px] text-amber-100">
                Intro: {activeSfxPreset.replace(/_/g, ' ')}
              </span>
            </div>
            {extraSfxPresets.length > 0 && (
              <div className="mt-2 space-y-1.5 border-t border-white/10 pt-1.5">
                {extraSfxPresets.map((item, idx) => (
                  <div key={`${item.id}-${idx}`} className="flex flex-wrap items-center gap-2 rounded-lg bg-black/30 px-2 py-1 text-[10px] text-[#E2E8F0]">
                    <span className="min-w-[100px] flex-1 truncate font-semibold">{item.label}</span>
                    <label className="flex items-center gap-1.5 font-mono text-[9.5px] text-amber-200">
                      @{item.timeSec.toFixed(1)}s
                      <input
                        type="range"
                        min={0.1}
                        max={Math.max(1, duration - 0.3)}
                        step={0.1}
                        value={Math.min(duration - 0.3, item.timeSec)}
                        onChange={(e) => onUpdateExtraSfxTime(idx, Number(e.target.value))}
                        className="w-20 accent-amber-400"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => onPreviewSfx(item.id as SfxPresetId)}
                      className="rounded bg-white/10 px-1.5 py-0.5 text-white hover:bg-white/20"
                      aria-label="Preview SFX"
                    >
                      <Play className="h-2.5 w-2.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveExtraSfx(idx)}
                      className="text-[#94A3B8] hover:text-rose-300"
                      aria-label="Remove SFX"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Search & Categories */}
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
            <input
              type="text"
              value={sfxQuery}
              onChange={(e) => setSfxQuery(e.target.value)}
              placeholder="Search sound effects: bass boom, shankh, bell, damru, thunder, fireworks..."
              className="w-full rounded-xl border border-white/10 bg-[#090B14] py-2 pl-8 pr-8 text-xs text-white outline-none focus:border-amber-400"
            />
            {sfxQuery && (
              <button
                type="button"
                onClick={() => setSfxQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex gap-1 overflow-x-auto pb-1 vision-subtle-scroll">
            {SFX_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSfxCategory(cat)}
                className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-semibold transition ${
                  sfxCategory === cat
                    ? 'bg-amber-500 text-black'
                    : 'border border-white/10 bg-[#14182b] text-[#A8B2CC] hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Matching SFX List */}
          <div className="max-h-60 space-y-1.5 overflow-y-auto pr-0.5 vision-subtle-scroll">
            <p className="text-[9.5px] text-[#94A3B8]">{sfxResults.length} sound effects</p>
            {sfxResults.map((sfx) => {
              const isIntro = activeSfxPreset === sfx.id;
              return (
                <div
                  key={sfx.id}
                  className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-2.5 py-2 transition ${
                    isIntro ? 'border-amber-400/55 bg-amber-500/12' : 'border-white/[0.08] bg-[#13172a]'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-bold text-white">{sfx.label}</span>
                      <span className="rounded bg-white/10 px-1.5 py-0.5 text-[8.5px] text-[#CBD5E1]">
                        {sfx.category}
                      </span>
                    </div>
                    <p className="truncate text-[9.5px] text-[#94A3B8]">{sfx.desc}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {sfx.id !== 'none' && (
                      <button
                        type="button"
                        onClick={() => onPreviewSfx(sfx.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[10px] font-semibold text-white hover:bg-white/15"
                      >
                        <Volume2 className="h-3 w-3" /> Preview
                      </button>
                    )}
                    {sfx.id !== 'none' && (
                      <button
                        type="button"
                        onClick={() =>
                          onAddExtraSfx(
                            sfx.id,
                            sfx.label,
                            Math.min(Math.max(1, duration - 1), 1.5 + extraSfxPresets.length * 2.2)
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-400/40 bg-amber-500/15 px-2 py-1.5 text-[9.5px] font-semibold text-amber-100 hover:bg-amber-500/30"
                      >
                        <Plus className="h-3 w-3" /> Stack
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onReplaceSfx(sfx.id, sfx.label)}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[10px] font-bold ${
                        isIntro ? 'bg-emerald-600 text-white' : 'bg-amber-500 text-black hover:bg-amber-400'
                      }`}
                    >
                      {isIntro ? <Check className="h-3 w-3" /> : null}
                      {isIntro ? 'Intro Active' : 'Set Intro'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ================= 5. 540+ REAL VIDEO EFFECTS ================= */}
      {activeSection === 'effects' && (
        <VideoEffects500Panel
          appliedEffectIds={appliedEffectIds}
          effectIntensity={effectIntensity}
          animationTiming={animationTiming}
          onToggleEffect={onToggleEffect}
          onClearAllEffects={onClearAllEffects}
          onChangeIntensity={onChangeEffectIntensity}
          onChangeTiming={onChangeAnimationTiming}
        />
      )}
    </div>
  );
}

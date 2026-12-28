import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  Film,
  Image as ImageIcon,
  Loader2,
  Maximize2,
  Music,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Save,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Subtitles,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  Wand2,
  X,
  Zap,
} from 'lucide-react';
import type { AspectRatio, ProEditorProject, TransitionType } from '../pro-editor/types';
import {
  buildTemplateProject,
  ExportResOption,
  SpeedMode,
  StudioTemplate,
  SubtitleCue,
  TemplateCustomization,
  VoiceEffectType,
} from '../../data/templateLibrary';
import {
  computeSpeedAtTime,
  connectWithVoiceEffect,
  detectBestVideoRecorderMime,
  ExportResult,
  exportTemplateVideo,
  getBeatAlignedClipIndex,
  getExportDimensions,
  inferMusicMood,
  inferTemplateBpm,
  MediaClipInput,
  renderTemplateFrame,
  STICKER_PRESETS,
  triggerVideoDownload,
  VOICE_EFFECT_OPTIONS,
} from '../../lib/templateVideoEngine';
import {
  getThemeAudioPack,
  type SfxPresetId,
  type ThemeDialogueLine,
} from '../../data/themeAudioPacks';
import {
  generateDialogueAudio,
  getUnlockedAudioContext,
  playThemeSfx,
  unlockAudioNow,
  type ThemeMusicController,
} from '../../lib/templateAudioEngine';
import {
  detectTemplateMusicTheme,
  findMusicById,
  getDefaultSongForTemplate,
  getStrictSongLinkStatus,
  resolveTrackAudioUrl,
  getRecommendedSongsForTemplate,
  pickFreshSongForTemplate,
  recordPlayedMusicId,
  type SmartMusicTrack,
} from '../../data/smartMusicLibrary';
import {
  analyzeUploadedVideoWithAi,
  formatVideoDuration,
  imageFileToSampleFrame,
  MAX_VIDEO_DURATION_SEC,
  probeVideoAndExtractFrames,
  processLargeMediaInChunks,
  type VideoAiAnalysisResult,
} from '../../lib/videoFrameAnalyzer';
import type { AudioThemeId } from '../../data/themeAudioPacks';
import { getMusicTrackUrl } from '../../lib/musicTrackUrl';
import { getDefaultShayariForTemplate } from '../../data/templateInlineCatalog';
import {
  findVideoEffectById,
  getRecommendedEffectsForTemplate,
} from '../../data/videoEffects500';
import {
  TemplateInlineCustomizePanel,
  type InlineCustomizeTab,
} from './TemplateInlineCustomizePanel';
import { TemplateBeatTimelineStrip } from './TemplateBeatTimelineStrip';

const MUSIC_PREFS_KEY = 'vision_template_music_v1';

interface SavedMusicPref {
  musicId: string;
  musicTrackStyle: string;
  bpm: number;
  musicVolume: number;
  musicTrimStart: number;
  musicTrimEnd: number;
  musicStartOffset: number;
  syncMusicWithVideo: boolean;
  musicEnabled: boolean;
  userExplicit?: boolean;
}

function readSavedMusicPref(tplId: string): SavedMusicPref | null {
  try {
    const raw = localStorage.getItem(MUSIC_PREFS_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, SavedMusicPref>;
    return map[tplId] || null;
  } catch {
    return null;
  }
}

function writeSavedMusicPref(tplId: string, pref: SavedMusicPref) {
  try {
    const raw = localStorage.getItem(MUSIC_PREFS_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, SavedMusicPref>) : {};
    map[tplId] = pref;
    localStorage.setItem(MUSIC_PREFS_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota
  }
}

function clearSavedMusicPref(tplId: string) {
  try {
    const raw = localStorage.getItem(MUSIC_PREFS_KEY);
    if (!raw) return;
    const map = JSON.parse(raw) as Record<string, SavedMusicPref>;
    delete map[tplId];
    localStorage.setItem(MUSIC_PREFS_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

interface Props {
  template: StudioTemplate;
  initialAspectRatio?: AspectRatio;
  initialExportResolution?: ExportResOption;
  autoExportOnOpen?: boolean;
  initialMedia?: MediaClipInput | null;
  initialClips?: MediaClipInput[];
  onClose: () => void;
  onOpenInProEditor: (project: ProEditorProject) => void;
  onSaveAsMyTemplate: (custom: TemplateCustomization) => void;
  onNotify: (payload: { title: string; message?: string; kind: 'success' | 'info' | 'warning' | 'error' }) => void;
}

type StudioTab = 'ai' | 'fx' | 'text' | 'audio' | 'export';

interface StoryboardScene {
  sceneNumber: number;
  timecode: string;
  title: string;
  visualPrompt: string;
  cameraMove: string;
  narration: string;
}

export function TemplateAutoEditorModal({
  template,
  initialAspectRatio,
  initialExportResolution,
  autoExportOnOpen = false,
  initialMedia,
  initialClips,
  onClose,
  onOpenInProEditor,
  onSaveAsMyTemplate,
  onNotify,
}: Props) {
  const themePack = useMemo(() => getThemeAudioPack(template), [template]);
  const [musicThemeOverride, setMusicThemeOverride] = useState<AudioThemeId | 'trending' | null>(null);
  const detectedMusicTheme = useMemo(
    () => detectTemplateMusicTheme(template, musicThemeOverride),
    [template, musicThemeOverride]
  );
  const strictSongStatus = useMemo(() => getStrictSongLinkStatus(template), [template]);
  const defaultSong = useMemo(() => getDefaultSongForTemplate(template), [template]);
  // Every template ships with its OWN pre-attached signature song locked in (CapCut-style)!
  const initialFreshSong = useMemo(() => {
    const saved = readSavedMusicPref(template.id);
    if (saved?.userExplicit) {
      const explicitTrack = findMusicById(saved.musicId);
      if (explicitTrack) {
        recordPlayedMusicId(explicitTrack.id);
        return explicitTrack;
      }
    }
    recordPlayedMusicId(defaultSong.id);
    return defaultSong;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [template.id, defaultSong.id]);
  const recommendedSongs = useMemo(
    () => getRecommendedSongsForTemplate(template, 16, musicThemeOverride),
    [template, musicThemeOverride]
  );
  const [tab, setTab] = useState<StudioTab>('ai');
  const [custom, setCustom] = useState<TemplateCustomization>(() => {
    const initialPack = getThemeAudioPack(template);
    const saved = readSavedMusicPref(template.id);
    const activeSong = initialFreshSong;
    const defaultSfx = initialPack.sfx[0];
    const defaultDialogue = initialPack.dialogues[0];
    return {
      headline: template.headline,
      subtitle: template.subtitle,
      gradientFrom: template.gradientFrom,
      gradientTo: template.gradientTo,
      accentColor: template.accentColor,
      transition: template.transition,
      effectPreset: template.effectPreset,
      duration: template.duration,
      aspectRatio: initialAspectRatio ?? template.aspectRatio,
      fitMode: 'cover',
      headlineSize: 1,
      musicEnabled: saved?.musicEnabled ?? true,
      musicVolume: saved?.musicVolume ?? 0.68,
      originalAudioVolume: 0.85,
      bpm: saved?.bpm ?? template.bpm ?? activeSong.bpm,
      beatSync: saved?.syncMusicWithVideo ?? template.defaultFx?.beatSync ?? true,
      speedMode: template.speedMode ?? 'normal',
      lightning: template.defaultFx?.lightning ?? false,
      cameraShake: template.defaultFx?.cameraShake ?? false,
      motionBlur: template.defaultFx?.motionBlur ?? false,
      glowText: template.defaultFx?.glowText ?? true,
      effect3D: template.defaultFx?.effect3D ?? false,
      voiceEffect: 'none',
      chromaKeyEnabled: false,
      chromaKeyColor: '#00C853',
      chromaKeyTolerance: 95,
      bgImageUrl: '',
      sticker: template.defaultSticker ?? '',
      subtitles: [],
      exportResolution: initialExportResolution ?? '1080p',
      exportFps: template.fps === 60 ? 60 : 30,
      musicTrackStyle: saved?.musicTrackStyle ?? activeSong.style,
      customMusicUrl: '',
      sfxPreset: defaultSfx.id,
      sfxVolume: 0.72,
      dialogueText: defaultDialogue.text,
      dialogueAudioUrl: '',
      dialogueStartSec: 0.4,
      dialogueVolume: 0.95,
      autoDuckMusic: true,
      showDialogueCaption: true,
      musicId: activeSong.id,
      musicTrimStart: saved?.musicTrimStart ?? activeSong.defaultTrimStart,
      musicTrimEnd: saved?.musicTrimEnd ?? activeSong.durationSec,
      musicStartOffset: saved?.musicStartOffset ?? activeSong.defaultTrimStart,
      syncMusicWithVideo: saved?.syncMusicWithVideo ?? true,
      selectedShayari: getDefaultShayariForTemplate(template),
      showShayariOverlay: true,
      extraShayariLines: [],
      extraSfxPresets: [],
      extraDialogues: [],
      appliedEffectIds: getRecommendedEffectsForTemplate(template),
      effectIntensity: 0.85,
      animationTiming: 1.0,
    };
  });

  // Theme Dialogue & Audio UI state
  const [selectedVoice, setSelectedVoice] = useState<ThemeDialogueLine['voice']>(
    () => getThemeAudioPack(template).dialogues[0].voice
  );
  const [selectedDlgLang, setSelectedDlgLang] = useState<ThemeDialogueLine['language']>(
    () => getThemeAudioPack(template).dialogues[0].language
  );
  const [selectedDlgStyle, setSelectedDlgStyle] = useState<string>(
    () => getThemeAudioPack(template).dialogues[0].style
  );
  const [customMusicName, setCustomMusicName] = useState('');
  const [customMusicDuration, setCustomMusicDuration] = useState(0);
  const [customDialogueName, setCustomDialogueName] = useState('');
  const [inlineSection, setInlineSection] = useState<InlineCustomizeTab>('song');
  const [soloPreviewPlaying, setSoloPreviewPlaying] = useState(false);
  const [musicLoading, setMusicLoading] = useState(false);
  const [musicLoadError, setMusicLoadError] = useState('');
  const [ttsBusy, setTtsBusy] = useState(false);
  const [audioError, setAudioError] = useState('');
  const musicUploadRef = useRef<HTMLInputElement | null>(null);
  const dialogueUploadRef = useRef<HTMLInputElement | null>(null);
  const previewDialogueElRef = useRef<HTMLAudioElement | null>(null);
  const previewCustomMusicElRef = useRef<HTMLAudioElement | null>(null);
  const previewDlgTriggeredRef = useRef(false);
  const previewExtraSfxFiredRef = useRef<Set<string>>(new Set());
  const inlinePanelRef = useRef<HTMLDivElement | null>(null);
  const musicCtrlRef = useRef<ThemeMusicController | null>(null);
  const soloCtxRef = useRef<AudioContext | null>(null);
  const soloCtrlRef = useRef<ThemeMusicController | null>(null);
  const soloAudioRef = useRef<HTMLAudioElement | null>(null);

  const focusInlineSection = (section: InlineCustomizeTab) => {
    setInlineSection(section);
    window.setTimeout(() => {
      inlinePanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 30);
  };

  const [clips, setClips] = useState<MediaClipInput[]>(() => {
    if (initialClips && initialClips.length > 0) return initialClips;
    if (initialMedia) return [initialMedia];
    return [];
  });
  const [uploadError, setUploadError] = useState('');
  const [uploadProgress, setUploadProgress] = useState<{ pct: number; stage: string } | null>(null);
  const [videoAnalyzing, setVideoAnalyzing] = useState(false);
  const [aiVideoAnalysis, setAiVideoAnalysis] = useState<VideoAiAnalysisResult | null>(null);
  const [detectedVideoDurationSec, setDetectedVideoDurationSec] = useState(0);
  const [detectedVideoResolution, setDetectedVideoResolution] = useState('');
  const analyzedUrlsRef = useRef<Set<string>>(new Set());

  // AI Auto-Edit & Storyboard state
  const [aiNotes, setAiNotes] = useState('');
  const [aiLang, setAiLang] = useState<'en' | 'hi' | 'hinglish'>('hinglish');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiSummaryNote, setAiSummaryNote] = useState('');
  const [sceneBusy, setSceneBusy] = useState(false);
  const [sceneBlueprint, setSceneBlueprint] = useState<StoryboardScene[] | null>(null);
  const [transcribeBusy, setTranscribeBusy] = useState(false);

  // Playback state — sound ON by default (unlocked on template card tap)
  const [playing, setPlaying] = useState(true);
  const [previewMuted, setPreviewMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);

  // Export state
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportError, setExportError] = useState('');
  const [exported, setExported] = useState<ExportResult | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRefs = useRef<Map<string, HTMLVideoElement>>(new Map());
  const imageRefs = useRef<Map<string, HTMLImageElement>>(new Map());
  const bgImageRef = useRef<HTMLImageElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const replaceClipIdxRef = useRef<number | null>(null);
  const bgInputRef = useRef<HTMLInputElement | null>(null);
  const exportAbortRef = useRef<AbortController | null>(null);
  const musicCtxRef = useRef<AudioContext | null>(null);
  const stopMusicRef = useRef<(() => void) | null>(null);
  const voiceCtxRef = useRef<AudioContext | null>(null);
  const voiceSourceMapRef = useRef<WeakMap<HTMLVideoElement, MediaElementAudioSourceNode>>(new WeakMap());
  const voiceCleanupRef = useRef<(() => void) | null>(null);

  const aspectRatio: AspectRatio = custom.aspectRatio ?? template.aspectRatio;
  // Zero 30s hard cap: supports 10s, 30s, 1 min, 5 min, 10 min, up to 60 min (matching real uploaded video length!)
  const duration = Math.max(3, Math.min(MAX_VIDEO_DURATION_SEC, custom.duration ?? template.duration));
  const bpm = inferTemplateBpm(template, custom);
  const speedMode: SpeedMode = custom.speedMode ?? 'normal';
  const resolution: ExportResOption = custom.exportResolution ?? '1080p';
  const exportFps: 30 | 60 = custom.exportFps ?? 30;
  const recorderSupport = useMemo(() => detectBestVideoRecorderMime(), []);
  const musicMood = useMemo(() => inferMusicMood(template), [template]);
  const canNativeShare = useMemo(
    () => typeof navigator !== 'undefined' && typeof navigator.share === 'function',
    []
  );

  const stopSoloPreview = () => {
    soloCtrlRef.current?.stop();
    soloCtrlRef.current = null;
    if (soloAudioRef.current) {
      soloAudioRef.current.onloadedmetadata = null;
      soloAudioRef.current.ontimeupdate = null;
      soloAudioRef.current.onplaying = null;
      soloAudioRef.current.onerror = null;
      soloAudioRef.current.onended = null;
      soloAudioRef.current.pause();
      soloAudioRef.current.removeAttribute('src');
      soloAudioRef.current.load();
      soloAudioRef.current = null;
    }
    soloCtxRef.current = null;
    setSoloPreviewPlaying(false);
  };

  const stopPreviewMusic = () => {
    musicCtrlRef.current?.stop();
    musicCtrlRef.current = null;
    stopMusicRef.current?.();
    stopMusicRef.current = null;
    if (previewCustomMusicElRef.current) {
      previewCustomMusicElRef.current.onloadedmetadata = null;
      previewCustomMusicElRef.current.ontimeupdate = null;
      previewCustomMusicElRef.current.onplaying = null;
      previewCustomMusicElRef.current.onerror = null;
      previewCustomMusicElRef.current.oncanplay = null;
      previewCustomMusicElRef.current.pause();
      previewCustomMusicElRef.current.removeAttribute('src');
      previewCustomMusicElRef.current.load();
      previewCustomMusicElRef.current = null;
    }
    if (previewDialogueElRef.current) {
      previewDialogueElRef.current.pause();
    }
    previewDlgTriggeredRef.current = false;
    musicCtxRef.current = null;
    setMusicLoading(false);
  };

  const selectedLibrarySong = useMemo(
    () => findMusicById(custom.musicId) || defaultSong,
    [custom.musicId, defaultSong]
  );

  const activeSongMaxDur = custom.customMusicUrl && customMusicDuration > 1
    ? Math.round(customMusicDuration)
    : selectedLibrarySong.durationSec;

  const activeMusicUrl =
    custom.customMusicUrl ||
    resolveTrackAudioUrl(selectedLibrarySong.id) ||
    (strictSongStatus.status === 'linked' ? getMusicTrackUrl(selectedLibrarySong.id) : '');

  const handleToggleSoloSongPreview = () => {
    setMusicLoadError('');
    if (soloPreviewPlaying) {
      stopSoloPreview();
      return;
    }
    // Single-song guarantee: stop video preview audio before starting standalone song preview
    stopPreviewMusic();
    setPreviewMuted(true);
    stopSoloPreview();
    unlockAudioNow();

    const aud = new Audio();
    aud.preload = 'auto';
    aud.loop = true;
    aud.volume = Math.max(0, Math.min(1, custom.musicVolume ?? 0.68));
    aud.src = activeMusicUrl;
    soloAudioRef.current = aud;
    setMusicLoading(true);

    aud.onloadedmetadata = () => {
      if (soloAudioRef.current !== aud) return;
      const startSec = Math.max(0, custom.musicStartOffset ?? custom.musicTrimStart ?? 0);
      if (Number.isFinite(aud.duration) && startSec < aud.duration - 0.5) {
        try {
          aud.currentTime = startSec;
        } catch {
          // ignore
        }
      }
    };

    aud.ontimeupdate = () => {
      if (soloAudioRef.current !== aud) return;
      const trimStart = Math.max(0, custom.musicTrimStart ?? 0);
      const trimEnd = Math.max(trimStart + 2, custom.musicTrimEnd ?? (Number.isFinite(aud.duration) ? aud.duration : 999));
      if (Number.isFinite(aud.duration) && trimEnd < aud.duration - 0.25 && aud.currentTime >= trimEnd) {
        try {
          aud.currentTime = trimStart;
        } catch {
          // ignore
        }
      }
    };

    aud.onplaying = () => {
      if (soloAudioRef.current !== aud) return;
      setMusicLoading(false);
      setSoloPreviewPlaying(true);
    };

    aud.onerror = () => {
      if (soloAudioRef.current !== aud) return;
      stopSoloPreview();
      setMusicLoading(false);
      setMusicLoadError(`Could not load audio for "${customMusicName || selectedLibrarySong.title}".`);
    };

    aud.play().catch((err) => {
      if (soloAudioRef.current !== aud) return;
      stopSoloPreview();
      setMusicLoading(false);
      const msg = err instanceof Error ? err.message : '';
      if (/notallowed|gesture|interact/i.test(msg)) {
        setMusicLoadError('Tap Play again to allow audio playback in your browser.');
      } else {
        setMusicLoadError(`Could not play "${customMusicName || selectedLibrarySong.title}".`);
      }
    });
  };

  const handleSelectLibraryTrack = (track: SmartMusicTrack, customAudioUrl?: string) => {
    stopSoloPreview();
    stopPreviewMusic();
    unlockAudioNow();
    if (custom.customMusicUrl?.startsWith('blob:') && custom.customMusicUrl !== customAudioUrl) {
      URL.revokeObjectURL(custom.customMusicUrl);
    }
    setCustomMusicName(customAudioUrl ? track.title : '');
    setCustomMusicDuration(0);
    setMusicLoadError('');
    setCustom((c) => ({
      ...c,
      musicId: track.id,
      musicTrackStyle: track.style,
      customMusicUrl: customAudioUrl || '',
      bpm: track.bpm,
      musicEnabled: true,
      musicTrimStart: track.defaultTrimStart,
      musicTrimEnd: track.durationSec,
      musicStartOffset: track.defaultTrimStart,
    }));
    setPreviewMuted(false);
    setPlaying(true);
    setExported(null);
    recordPlayedMusicId(track.id);
    if (!customAudioUrl) {
      writeSavedMusicPref(template.id, {
        musicId: track.id,
        musicTrackStyle: track.style,
        bpm: track.bpm,
        musicVolume: custom.musicVolume ?? 0.68,
        musicTrimStart: track.defaultTrimStart,
        musicTrimEnd: track.durationSec,
        musicStartOffset: track.defaultTrimStart,
        syncMusicWithVideo: custom.syncMusicWithVideo ?? true,
        musicEnabled: true,
        userExplicit: true,
      });
    }
    onNotify({ title: `Playing: ${track.title}`, message: `${track.language} · ${track.category} · ${track.bpm} BPM`, kind: 'success' });
  };

  const handlePickAnotherFreshSong = (overrideThemeArg?: AudioThemeId | 'trending' | null, preferredLangArg?: string) => {
    const fresh = pickFreshSongForTemplate(template, {
      overrideTheme: overrideThemeArg !== undefined ? overrideThemeArg : musicThemeOverride,
      excludeIds: [selectedLibrarySong.id],
      preferredLanguage: preferredLangArg,
    });
    handleSelectLibraryTrack(fresh);
  };

  const handleRestoreDefaultMusic = () => {
    stopSoloPreview();
    stopPreviewMusic();
    unlockAudioNow();
    if (custom.customMusicUrl?.startsWith('blob:')) URL.revokeObjectURL(custom.customMusicUrl);
    setCustomMusicName('');
    setCustomMusicDuration(0);
    setMusicLoadError('');
    clearSavedMusicPref(template.id);
    setCustom((c) => ({
      ...c,
      musicId: defaultSong.id,
      musicTrackStyle: defaultSong.style,
      customMusicUrl: '',
      bpm: template.bpm ?? defaultSong.bpm,
      musicVolume: 0.68,
      musicEnabled: true,
      musicTrimStart: defaultSong.defaultTrimStart,
      musicTrimEnd: defaultSong.durationSec,
      musicStartOffset: defaultSong.defaultTrimStart,
      syncMusicWithVideo: true,
      beatSync: true,
    }));
    setPreviewMuted(false);
    setPlaying(true);
    setExported(null);
    onNotify({ title: 'Original template music restored!', message: defaultSong.title, kind: 'info' });
  };

  useEffect(() => {
    return () => {
      stopSoloPreview();
      stopPreviewMusic();
      voiceCleanupRef.current?.();
      exportAbortRef.current?.abort();
    };
  }, []);

  // Preload image clip elements into ref map
  useEffect(() => {
    clips.forEach((c) => {
      if (c.type === 'image' && !imageRefs.current.has(c.id)) {
        const img = new Image();
        img.onload = () => {
          imageRefs.current.set(c.id, img);
        };
        img.onerror = () => setUploadError(`Could not load "${c.name}". Try JPG, PNG or WebP.`);
        img.src = c.url;
      }
    });
  }, [clips]);

  // Load optional background replacement image
  useEffect(() => {
    if (custom.bgImageUrl) {
      const img = new Image();
      img.onload = () => {
        bgImageRef.current = img;
      };
      img.onerror = () => {
        bgImageRef.current = null;
      };
      img.src = custom.bgImageUrl;
    } else {
      bgImageRef.current = null;
    }
  }, [custom.bgImageUrl]);

  // Real-time Canvas render loop
  const stateRef = useRef({ template, custom, duration, clips, playing, currentTime, speedMode, bpm });
  stateRef.current = { template, custom, duration, clips, playing, currentTime, speedMode, bpm };

  useEffect(() => {
    if (exported) return;
    let rafId = 0;
    let lastTs = performance.now();
    let t = stateRef.current.currentTime;

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastTs) / 1000);
      lastTs = now;
      const st = stateRef.current;

      if (st.playing) {
        t += dt;
        if (t >= st.duration) {
          t = 0;
          videoRefs.current.forEach((v) => {
            try {
              v.currentTime = 0;
            } catch {
              // ignore
            }
          });
        }
        setCurrentTime(t);
      } else {
        t = st.currentTime;
      }

      const beatSlot = getBeatAlignedClipIndex(t, st.duration, st.bpm, st.clips.length);
      const activeClip =
        beatSlot.clipIndex >= 0 && beatSlot.clipIndex < st.clips.length
          ? st.clips[beatSlot.clipIndex]
          : null;

      if (activeClip?.type === 'video') {
        const vid = videoRefs.current.get(activeClip.id);
        if (vid) {
          const targetRate = computeSpeedAtTime(t, st.duration, st.speedMode);
          if (Math.abs(vid.playbackRate - targetRate) > 0.08) {
            try {
              vid.playbackRate = targetRate;
            } catch {
              // ignore
            }
          }
        }
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          let mediaEl: HTMLVideoElement | HTMLImageElement | null = null;
          let mw = 0;
          let mh = 0;
          if (activeClip?.type === 'video') {
            const vid = videoRefs.current.get(activeClip.id) || null;
            mediaEl = vid;
            mw = vid?.videoWidth || 0;
            mh = vid?.videoHeight || 0;
          } else if (activeClip?.type === 'image') {
            const img = imageRefs.current.get(activeClip.id) || null;
            mediaEl = img;
            mw = img?.naturalWidth || 0;
            mh = img?.naturalHeight || 0;
          }
          renderTemplateFrame(ctx, canvas.width, canvas.height, {
            tpl: st.template,
            custom: st.custom,
            time: t,
            duration: st.duration,
            mediaEl,
            mediaWidth: mw,
            mediaHeight: mh,
            isVideo: activeClip?.type === 'video',
            bgImageEl: bgImageRef.current,
          });
          if (beatSlot.cutFlash > 0.01 && (st.custom.beatSync ?? true)) {
            ctx.save();
            ctx.fillStyle = `rgba(255, 255, 255, ${beatSlot.cutFlash.toFixed(3)})`;
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.restore();
          }
        }
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [exported]);

  // Sync hidden video elements & Web Audio voice effect chain during preview
  useEffect(() => {
    const beatSlot = getBeatAlignedClipIndex(currentTime, duration, bpm, clips.length);
    const activeClip =
      beatSlot.clipIndex >= 0 && beatSlot.clipIndex < clips.length
        ? clips[beatSlot.clipIndex]
        : null;

    videoRefs.current.forEach((vid, id) => {
      const isCurrent = activeClip?.id === id;
      vid.volume = Math.max(0, Math.min(1, custom.originalAudioVolume ?? 0.85));
      vid.muted = previewMuted || !isCurrent || (custom.originalAudioVolume ?? 0.85) <= 0.01;
      if (playing && isCurrent && !exported) {
        vid.play().catch(() => {});
      } else {
        vid.pause();
      }
    });

    // Apply live Web Audio voice FX when preview is unmuted on a video clip
    voiceCleanupRef.current?.();
    voiceCleanupRef.current = null;
    if (!previewMuted && playing && !exported && activeClip?.type === 'video') {
      const vid = videoRefs.current.get(activeClip.id);
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (vid && AudioCtx && (custom.voiceEffect ?? 'none') !== 'none') {
        try {
          if (!voiceCtxRef.current) voiceCtxRef.current = new AudioCtx();
          const vCtx = voiceCtxRef.current;
          if (vCtx.state === 'suspended') vCtx.resume().catch(() => {});
          let src = voiceSourceMapRef.current.get(vid);
          if (!src) {
            src = vCtx.createMediaElementSource(vid);
            voiceSourceMapRef.current.set(vid, src);
          }
          voiceCleanupRef.current = connectWithVoiceEffect(
            vCtx,
            src,
            vCtx.destination,
            custom.voiceEffect ?? 'none',
            custom.originalAudioVolume ?? 0.85
          );
        } catch {
          // ignore if browser already routed node
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, previewMuted, clips, custom.originalAudioVolume, custom.voiceEffect, exported, Math.floor(currentTime * 2)]);

  // Sync REAL audio file (/api/music/:id.wav or uploaded song) + SFX to live video preview player
  useEffect(() => {
    stopPreviewMusic();
    setMusicLoadError('');
    if (!playing || previewMuted || exported) return;

    const mVol = Math.max(0, Math.min(1, custom.musicVolume ?? 0.68));
    const sfxId = (custom.sfxPreset || themePack.sfx[0].id) as SfxPresetId;

    if (custom.musicEnabled ?? true) {
      const aud = new Audio();
      aud.preload = 'auto';
      aud.loop = true;
      aud.volume = mVol;
      aud.src = activeMusicUrl;
      previewCustomMusicElRef.current = aud;
      setMusicLoading(true);

      aud.onloadedmetadata = () => {
        if (previewCustomMusicElRef.current !== aud) return;
        const startOffset = Math.max(0, custom.musicStartOffset ?? custom.musicTrimStart ?? 0);
        if (Number.isFinite(aud.duration) && startOffset < aud.duration - 0.5) {
          try {
            aud.currentTime = startOffset;
          } catch {
            // ignore
          }
        }
      };

      aud.ontimeupdate = () => {
        if (previewCustomMusicElRef.current !== aud) return;
        const trimStart = Math.max(0, custom.musicTrimStart ?? 0);
        const trimEnd = Math.max(trimStart + 2, custom.musicTrimEnd ?? (Number.isFinite(aud.duration) ? aud.duration : 999));
        if (Number.isFinite(aud.duration) && trimEnd < aud.duration - 0.25 && aud.currentTime >= trimEnd) {
          try {
            aud.currentTime = trimStart;
          } catch {
            // ignore
          }
        }
      };

      aud.onplaying = () => {
        if (previewCustomMusicElRef.current !== aud) return;
        setMusicLoading(false);
        setMusicLoadError('');
      };

      aud.onerror = () => {
        if (previewCustomMusicElRef.current !== aud) return;
        setMusicLoading(false);
        setMusicLoadError(`Failed to load song "${customMusicName || selectedLibrarySong.title}". Try another song or upload MP3.`);
      };

      aud.play().catch((err) => {
        if (previewCustomMusicElRef.current !== aud) return;
        setMusicLoading(false);
        const msg = err instanceof Error ? err.message : '';
        if (/notallowed|gesture|interact/i.test(msg)) {
          setMusicLoadError('Browser paused autoplay — tap "Sound ON" or Play to hear the song.');
        } else {
          setMusicLoadError(`Could not play "${customMusicName || selectedLibrarySong.title}".`);
        }
      });
    }

    // Play intro SFX cleanly via unlocked Web Audio context
    const ctx = getUnlockedAudioContext();
    if (ctx && sfxId !== 'none' && (custom.sfxVolume ?? 0.75) > 0.01) {
      try {
        musicCtxRef.current = ctx;
        playThemeSfx(ctx, ctx.destination, sfxId, custom.sfxVolume ?? 0.75, 0.04);
      } catch {
        // ignore if blocked
      }
    }

    return () => stopPreviewMusic();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    playing,
    previewMuted,
    custom.musicEnabled,
    activeMusicUrl,
    custom.sfxPreset,
    exported,
    themePack,
  ]);

  // Smooth live volume slider update WITHOUT stopping or resetting the song
  useEffect(() => {
    const v = Math.max(0, Math.min(1, custom.musicVolume ?? 0.68));
    musicCtrlRef.current?.setVolume(v);
    soloCtrlRef.current?.setVolume(v);
    if (previewCustomMusicElRef.current) previewCustomMusicElRef.current.volume = v;
    if (soloAudioRef.current) soloAudioRef.current.volume = v;
  }, [custom.musicVolume]);

  // Synchronize dialogue playback & automatic music ducking in preview
  useEffect(() => {
    if (!playing || previewMuted || exported || !custom.dialogueAudioUrl) {
      musicCtrlRef.current?.setDucking(false);
      if (previewCustomMusicElRef.current) {
        previewCustomMusicElRef.current.volume = Math.max(0, Math.min(1, custom.musicVolume ?? 0.68));
      }
      return;
    }
    const startSec = custom.dialogueStartSec ?? 0.4;
    if (currentTime < 0.25) {
      previewDlgTriggeredRef.current = false;
    }
    if (!previewDlgTriggeredRef.current && currentTime >= startSec) {
      previewDlgTriggeredRef.current = true;
      if (previewDialogueElRef.current) {
        previewDialogueElRef.current.pause();
      }
      const dAud = new Audio(custom.dialogueAudioUrl);
      dAud.volume = Math.max(0, Math.min(1, custom.dialogueVolume ?? 0.95));
      dAud.onplay = () => {
        if (custom.autoDuckMusic ?? true) {
          musicCtrlRef.current?.setDucking(true);
          if (previewCustomMusicElRef.current) {
            previewCustomMusicElRef.current.volume = Math.max(0, (custom.musicVolume ?? 0.68) * 0.26);
          }
        }
      };
      dAud.onended = () => {
        musicCtrlRef.current?.setDucking(false);
        if (previewCustomMusicElRef.current) {
          previewCustomMusicElRef.current.volume = Math.max(0, Math.min(1, custom.musicVolume ?? 0.68));
        }
      };
      dAud.play().catch(() => {});
      previewDialogueElRef.current = dAud;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Math.floor(currentTime * 4), playing, previewMuted, exported, custom.dialogueAudioUrl, custom.dialogueStartSec, custom.autoDuckMusic]);

  // Trigger stacked inline Sound Effects live at their exact timestamps during video preview
  useEffect(() => {
    if (!playing || previewMuted || exported) return;
    const extras = custom.extraSfxPresets ?? [];
    if (extras.length === 0) return;
    if (currentTime < 0.25) {
      previewExtraSfxFiredRef.current.clear();
    }
    extras.forEach((item, idx) => {
      const key = `${item.id}_${idx}_${item.timeSec.toFixed(1)}`;
      if (!previewExtraSfxFiredRef.current.has(key) && currentTime >= item.timeSec) {
        previewExtraSfxFiredRef.current.add(key);
        const ctx = getUnlockedAudioContext();
        const preset = item.id as SfxPresetId;
        if (ctx && preset !== 'none') {
          try {
            playThemeSfx(ctx, ctx.destination, preset, (custom.sfxVolume ?? 0.72) * 0.9, 0);
          } catch {
            // ignore if audio blocked
          }
        }
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Math.floor(currentTime * 5), playing, previewMuted, exported, custom.extraSfxPresets, custom.sfxVolume]);

  const handleGenerateDialogueVoice = async (overrideText?: string, overrideVoice?: ThemeDialogueLine['voice'], overrideLang?: ThemeDialogueLine['language'], overrideStyle?: string) => {
    const text = (overrideText ?? custom.dialogueText ?? '').trim();
    if (!text) {
      setAudioError('Enter or select a dialogue line first.');
      return;
    }
    setAudioError('');
    setTtsBusy(true);
    try {
      const result = await generateDialogueAudio({
        text,
        voice: overrideVoice ?? selectedVoice,
        language: overrideLang ?? selectedDlgLang,
        style: overrideStyle ?? selectedDlgStyle,
      });
      setCustom((c) => ({ ...c, dialogueText: text, dialogueAudioUrl: result.url }));
      setCustomDialogueName('');
      setExported(null);
      // Immediately let user hear their new generated voice line!
      const aud = new Audio(result.url);
      aud.volume = Math.max(0, Math.min(1, custom.dialogueVolume ?? 0.95));
      aud.play().catch(() => {});
      onNotify({
        title: 'Dialogue Voice Ready!',
        message: 'Auto-synced with music ducking in preview & video export.',
        kind: 'success',
      });
    } catch (err) {
      setAudioError(err instanceof Error ? err.message : 'Failed to generate dialogue voice.');
    } finally {
      setTtsBusy(false);
    }
  };

  const handleTestSfx = (sfxId: SfxPresetId) => {
    if (sfxId === 'none') return;
    const ctx = unlockAudioNow();
    if (!ctx) return;
    playThemeSfx(ctx, ctx.destination, sfxId, custom.sfxVolume ?? 0.75, 0);
  };

  const runAiVideoAnalysisForClip = async (clip: MediaClipInput, fileSizeBytes = 0) => {
    if (analyzedUrlsRef.current.has(clip.url)) return;
    analyzedUrlsRef.current.add(clip.url);
    setVideoAnalyzing(true);
    try {
      let durSec = duration;
      let frames: string[] = [];
      if (clip.type === 'video') {
        const info = await probeVideoAndExtractFrames(clip.url, fileSizeBytes, 3);
        durSec = info.durationSec;
        frames = info.sampleFrames;
        setDetectedVideoDurationSec(info.durationSec);
        setDetectedVideoResolution(`${info.width}×${info.height}`);
      } else {
        frames = await imageFileToSampleFrame(clip.url);
      }

      const analysis = await analyzeUploadedVideoWithAi({
        fileName: clip.name,
        durationSec: durSec,
        templateName: template.name,
        templateSubcategory: template.subcategory,
        frames,
      });

      setAiVideoAnalysis(analysis);
      // CapCut-style lock: keep the template's pre-attached song, timing, beat cuts, transitions & effects intact!
      onNotify({
        title: `Media synced to "${selectedLibrarySong.title}"`,
        message: `${analysis.subject} · Song timing, beat sync & effects preserved.`,
        kind: 'success',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not analyze video metadata.';
      setUploadError(msg);
    } finally {
      setVideoAnalyzing(false);
    }
  };

  // Also analyze pre-attached videos opened from Template Center so they NEVER reuse stale music!
  useEffect(() => {
    const firstClip = clips[0];
    if (firstClip && !aiVideoAnalysis && !analyzedUrlsRef.current.has(firstClip.url)) {
      void runAiVideoAnalysisForClip(firstClip, 0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [template.id]);

  const handleFilesPicked = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploadError('');
    setExported(null);

    const added: MediaClipInput[] = [];
    for (const file of Array.from(fileList)) {
      const isVid = file.type.startsWith('video/') || /\.(mp4|mov|webm|m4v|mkv|avi|3gp)$/i.test(file.name);
      try {
        setUploadProgress({ pct: 5, stage: `Checking "${file.name}"...` });
        const url = await processLargeMediaInChunks(file, (info) => {
          setUploadProgress({ pct: info.pct, stage: info.stage });
        });
        const clipObj: MediaClipInput = {
          id: `clip_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          url,
          type: isVid ? 'video' : 'image',
          name: file.name,
        };
        added.push(clipObj);

        if (added.length === 1) {
          setUploadProgress({ pct: 98, stage: 'Analyzing video length & scenes with AI...' });
          const replaceIdx = replaceClipIdxRef.current;
          replaceClipIdxRef.current = null;
          setClips((prev) => {
            if (replaceIdx !== null && replaceIdx >= 0 && replaceIdx < prev.length) {
              const old = prev[replaceIdx];
              if (old?.url.startsWith('blob:')) URL.revokeObjectURL(old.url);
              const next = [...prev];
              next[replaceIdx] = clipObj;
              return next;
            }
            return [...prev, clipObj].slice(0, 8);
          });
          setCurrentTime(0);
          setPlaying(true);
          await runAiVideoAnalysisForClip(clipObj, file.size);
        }
      } catch (err) {
        setUploadError(err instanceof Error ? err.message : `Failed to load "${file.name}".`);
      } finally {
        setUploadProgress(null);
      }
    }

    if (added.length > 1) {
      setClips((prev) => [...prev, ...added.slice(1)].slice(0, 8));
      onNotify({
        title: `${added.length} clips added!`,
        message: 'Original quality & audio preserved with AI-matched fresh music.',
        kind: 'success',
      });
    }
  };

  const handleRemoveClip = (id: string) => {
    setClips((prev) => {
      const target = prev.find((c) => c.id === id);
      if (target?.url.startsWith('blob:')) URL.revokeObjectURL(target.url);
      imageRefs.current.delete(id);
      videoRefs.current.delete(id);
      return prev.filter((c) => c.id !== id);
    });
    setExported(null);
  };

  const handleBgImagePicked = (file: File | undefined) => {
    if (!file || !file.type.startsWith('image/')) return;
    if (custom.bgImageUrl?.startsWith('blob:')) URL.revokeObjectURL(custom.bgImageUrl);
    const url = URL.createObjectURL(file);
    setCustom((c) => ({ ...c, bgImageUrl: url, chromaKeyEnabled: true }));
    setExported(null);
    onNotify({ title: 'Background replaced!', message: 'Green screen chroma key turned on.', kind: 'success' });
  };

  const handleOneClickAiEdit = async () => {
    setAiError('');
    setAiSummaryNote('');
    setAiBusy(true);
    try {
      const resp = await fetch('/api/ai/template-auto-edit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          templateName: template.name,
          mood: template.mood || template.subcategory,
          subcategory: template.subcategory,
          mediaNames: clips.map((c) => c.name),
          duration,
          language: aiLang,
          userNotes: aiNotes.trim(),
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data?.plan) {
        throw new Error(data?.error || 'AI auto-edit failed.');
      }
      const p = data.plan;
      setCustom((c) => ({
        ...c,
        headline: typeof p.headline === 'string' && p.headline.trim() ? p.headline.trim() : c.headline,
        subtitle: typeof p.subtitle === 'string' ? p.subtitle.trim() : c.subtitle,
        bpm: Number.isFinite(p.bpm) ? Math.max(65, Math.min(165, Number(p.bpm))) : c.bpm,
        speedMode: ['normal', 'slowmo', 'speed_ramp'].includes(p.recommendedSpeedMode) ? p.recommendedSpeedMode : c.speedMode,
        transition: ['none', 'fade', 'cross_dissolve', 'slide_left', 'zoom_in', 'wipe', 'flash_white'].includes(p.recommendedTransition)
          ? p.recommendedTransition
          : c.transition,
        effectPreset: ['clean', 'cinematic', 'glitch', 'vhs', 'glow', 'grain'].includes(p.recommendedEffectPreset)
          ? p.recommendedEffectPreset
          : c.effectPreset,
        voiceEffect: ['none', 'deep_boss', 'echo_hall', 'robot', 'radio', 'chipmunk'].includes(p.voiceEffect)
          ? p.voiceEffect
          : c.voiceEffect,
        sticker: typeof p.recommendedSticker === 'string' ? p.recommendedSticker : c.sticker,
        lightning: Boolean(p.lightning),
        cameraShake: Boolean(p.cameraShake),
        motionBlur: Boolean(p.motionBlur),
        glowText: Boolean(p.glowText),
        effect3D: Boolean(p.effect3D),
        beatSync: Boolean(p.beatSync),
        subtitles: Array.isArray(p.subtitles)
          ? p.subtitles
              .filter((s: SubtitleCue) => s && typeof s.text === 'string' && Number.isFinite(s.start) && Number.isFinite(s.end))
              .slice(0, 6)
          : c.subtitles,
      }));
      setAiSummaryNote(typeof p.colorNote === 'string' ? p.colorNote : 'AI edit plan applied to preview.');
      setExported(null);
      setCurrentTime(0);
      setPlaying(true);
      onNotify({ title: 'AI Auto-Edit Applied!', message: 'Effects, BPM beat-sync, text & subtitles updated live.', kind: 'success' });
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to reach AI auto-edit service.');
    } finally {
      setAiBusy(false);
    }
  };

  const handleGenerateSceneBlueprint = async () => {
    setAiError('');
    setSceneBusy(true);
    try {
      const resp = await fetch('/api/ai/storyboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: `${template.name} (${template.mood || template.subcategory}). ${aiNotes.trim() || 'Cinematic viral edit with strong opening hook and beat drops.'}`,
          style: template.mood || 'Cinematic',
          duration: `${duration}s`,
          aspectRatio,
          sceneCount: 4,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data?.storyboard?.scenes) {
        throw new Error(data?.error || 'Could not generate scene blueprint.');
      }
      const scenes = data.storyboard.scenes as StoryboardScene[];
      setSceneBlueprint(scenes);
      // Convert narration cues into editable subtitles on the video automatically
      const perScene = duration / Math.max(1, scenes.length);
      const cues: SubtitleCue[] = scenes.map((s, idx) => ({
        start: Number((idx * perScene).toFixed(1)),
        end: Number(((idx + 1) * perScene - 0.1).toFixed(1)),
        text: (s.narration || s.title).slice(0, 60),
      }));
      setCustom((c) => ({ ...c, subtitles: cues }));
      onNotify({ title: 'AI Scene Blueprint Ready!', message: '4 cinematic scenes & timed captions applied.', kind: 'success' });
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Scene blueprint failed.');
    } finally {
      setSceneBusy(false);
    }
  };

  const handleAutoTranscribeClip = async () => {
    const vidClip = clips.find((c) => c.type === 'video');
    if (!vidClip) {
      setAiError('Upload a video clip first to extract spoken subtitles.');
      return;
    }
    setTranscribeBusy(true);
    setAiError('');
    try {
      const blob = await fetch(vidClip.url).then((r) => r.blob());
      if (blob.size > 14 * 1024 * 1024) {
        throw new Error('Video file is larger than 14 MB for direct subtitle transcription. Use AI Auto-Edit captions or a shorter clip.');
      }
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const result = String(reader.result || '');
          resolve(result.includes(',') ? result.split(',')[1] : result);
        };
        reader.onerror = () => reject(new Error('Could not read audio data.'));
        reader.readAsDataURL(blob);
      });
      const resp = await fetch('/api/ai/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64: base64,
          mimeType: blob.type || 'video/mp4',
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data?.transcript) {
        throw new Error(data?.error || 'Transcription failed.');
      }
      const text = String(data.transcript).trim();
      const chunks = text.split(/(?<=[.!?।])\s+/).filter(Boolean).slice(0, 6);
      const step = duration / Math.max(1, chunks.length);
      const cues: SubtitleCue[] = chunks.map((t, i) => ({
        start: Number((i * step).toFixed(1)),
        end: Number(((i + 1) * step - 0.1).toFixed(1)),
        text: t.slice(0, 68),
      }));
      setCustom((c) => ({ ...c, subtitles: cues }));
      onNotify({ title: 'Auto-Subtitles Generated!', message: `${cues.length} caption lines synced to timeline.`, kind: 'success' });
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Auto-transcription failed.');
    } finally {
      setTranscribeBusy(false);
    }
  };

  const handleSeek = (nextSec: number) => {
    const safeSec = Math.max(0, Math.min(duration, nextSec));
    setCurrentTime(safeSec);
    if (clips.length > 0) {
      const slot = getBeatAlignedClipIndex(safeSec, duration, bpm, clips.length);
      const active = slot.clipIndex >= 0 ? clips[slot.clipIndex] : null;
      const vid = active ? videoRefs.current.get(active.id) : null;
      if (vid && vid.duration) {
        try {
          vid.currentTime = safeSec % Math.max(0.5, vid.duration);
        } catch {
          // ignore
        }
      }
    }
    const musicEl = previewCustomMusicElRef.current;
    if (musicEl && Number.isFinite(musicEl.duration) && musicEl.duration > 0.5) {
      const trimStart = Math.max(0, custom.musicStartOffset ?? custom.musicTrimStart ?? 0);
      const trimEnd = Math.max(trimStart + 2, custom.musicTrimEnd ?? musicEl.duration);
      const span = Math.max(1, trimEnd - trimStart);
      try {
        musicEl.currentTime = trimStart + (safeSec % span);
      } catch {
        // ignore
      }
    }
  };

  const handleExportVideo = async () => {
    setExportError('');
    setExportProgress(0);
    setPlaying(false);
    stopPreviewMusic();
    voiceCleanupRef.current?.();
    voiceCleanupRef.current = null;

    if (exported?.url) {
      URL.revokeObjectURL(exported.url);
      setExported(null);
    }

    const ctrl = new AbortController();
    exportAbortRef.current = ctrl;
    setExporting(true);

    try {
      const result = await exportTemplateVideo({
        tpl: template,
        custom,
        clips,
        duration,
        onProgress: setExportProgress,
        signal: ctrl.signal,
      });
      setExported(result);
      onNotify({
        title: `Video ready (${result.resolution.toUpperCase()} ${result.extension.toUpperCase()})!`,
        message: 'Download to gallery or share directly to social media.',
        kind: 'success',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Export failed.';
      if (msg !== 'Export cancelled.') setExportError(msg);
    } finally {
      setExporting(false);
      exportAbortRef.current = null;
    }
  };

  const handleShareFinished = async () => {
    if (!exported) return;
    const file = new File([exported.blob], exported.fileName, { type: exported.mimeType });
    if (canNativeShare && navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({
          files: [file],
          title: template.name,
          text: `${custom.headline || template.name} — created with VISION AI Studio`,
        });
        onNotify({ title: 'Shared successfully!', kind: 'success' });
      } catch {
        // user cancelled share sheet
      }
    } else {
      triggerVideoDownload(exported.url, exported.fileName);
      onNotify({
        title: 'Direct file share unavailable on this browser',
        message: 'Video downloaded instead — upload it directly to Instagram Reels, YouTube Shorts, or WhatsApp.',
        kind: 'info',
      });
    }
  };

  const handleEditAgain = () => {
    if (exported?.url) URL.revokeObjectURL(exported.url);
    setExported(null);
    setExportError('');
    setCurrentTime(0);
    setPlaying(true);
  };

  const handleOpenProEditor = () => {
    const firstClip = clips[0];
    const project = buildTemplateProject(template, {
      ...custom,
      mediaUrl: firstClip?.url,
      mediaType: firstClip?.type,
    });
    onOpenInProEditor(project);
    onClose();
  };

  // Auto-generate final video immediately when opened from the Slot Picker "Auto-Generate" button
  const autoExportFiredRef = useRef(false);
  useEffect(() => {
    if (!autoExportOnOpen || autoExportFiredRef.current) return;
    autoExportFiredRef.current = true;
    const t = window.setTimeout(() => {
      setTab('export');
      void handleExportVideo();
    }, 350);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoExportOnOpen]);

  const dims = getExportDimensions(aspectRatio, resolution);
  const previewW = aspectRatio === '9:16' ? 360 : aspectRatio === '1:1' ? 480 : 640;
  const previewH = Math.round(previewW * (dims.height / dims.width));
  const fxCount = [
    custom.beatSync,
    custom.lightning,
    custom.cameraShake,
    custom.motionBlur,
    custom.effect3D,
    custom.glowText,
    custom.chromaKeyEnabled,
  ].filter(Boolean).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/88 p-2 backdrop-blur-sm sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[95vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0F1220] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        onPointerDown={() => unlockAudioNow()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] bg-[#131627] px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded bg-fuchsia-500/20 px-2 py-0.5 text-[10px] font-semibold text-fuchsia-200">
                {template.subcategory}
              </span>
              <span className="rounded bg-sky-500/15 px-2 py-0.5 font-mono text-[10px] text-sky-200">
                {bpm} BPM · {fxCount} FX Active
              </span>
              <span className="font-mono text-[10px] text-[#94A3B8]">
                {aspectRatio} · {duration}s · {resolution.toUpperCase()} {exportFps}fps
              </span>
              <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-200">
                No Watermark
              </span>
            </div>
            <h2 className="mt-0.5 truncate font-display text-base font-bold text-white sm:text-lg">
              {template.name}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close studio"
            className="rounded-xl p-2 text-[#94A3B8] hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Hidden multi-clip video sources */}
        <div className="hidden">
          {clips
            .filter((c) => c.type === 'video')
            .map((c) => (
              <video
                key={c.id}
                ref={(el) => {
                  if (el) videoRefs.current.set(c.id, el);
                  else videoRefs.current.delete(c.id);
                }}
                src={c.url}
                playsInline
                loop
                muted={previewMuted}
                onLoadedMetadata={(e) => {
                  const vid = e.currentTarget;
                  if (vid.duration && Number.isFinite(vid.duration)) {
                    setDetectedVideoDurationSec(Math.round(vid.duration));
                  }
                }}
              />
            ))}
        </div>

        {/* Hidden pickers */}
        <input
          ref={fileInputRef}
          type="file"
          accept="video/*,image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            handleFilesPicked(e.target.files);
            e.target.value = '';
          }}
        />
        <input
          ref={bgInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            handleBgImagePicked(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        <input
          ref={musicUploadRef}
          type="file"
          accept="audio/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file && file.type.startsWith('audio/')) {
              stopSoloPreview();
              stopPreviewMusic();
              unlockAudioNow();
              if (custom.customMusicUrl?.startsWith('blob:')) URL.revokeObjectURL(custom.customMusicUrl);
              const url = URL.createObjectURL(file);
              setMusicLoadError('');
              setCustom((c) => ({
                ...c,
                customMusicUrl: url,
                musicEnabled: true,
                musicTrimStart: 0,
                musicStartOffset: 0,
              }));
              setCustomMusicName(file.name);
              const probe = new Audio(url);
              probe.onloadedmetadata = () => {
                if (Number.isFinite(probe.duration) && probe.duration > 0) {
                  const d = Math.round(probe.duration);
                  setCustomMusicDuration(d);
                  setCustom((c) => ({ ...c, musicTrimEnd: d }));
                }
              };
              setPreviewMuted(false);
              setPlaying(true);
              setExported(null);
              onNotify({ title: 'Custom song replaced active track!', message: file.name, kind: 'success' });
            }
            e.target.value = '';
          }}
        />
        <input
          ref={dialogueUploadRef}
          type="file"
          accept="audio/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file && file.type.startsWith('audio/')) {
              if (custom.dialogueAudioUrl?.startsWith('blob:')) URL.revokeObjectURL(custom.dialogueAudioUrl);
              setCustom((c) => ({ ...c, dialogueAudioUrl: URL.createObjectURL(file) }));
              setCustomDialogueName(file.name);
              setExported(null);
              onNotify({ title: 'Custom dialogue audio loaded!', message: file.name, kind: 'success' });
            }
            e.target.value = '';
          }}
        />

        {/* Body */}
        <div className="grid flex-1 grid-cols-1 gap-4 overflow-y-auto p-4 vision-subtle-scroll lg:grid-cols-12 sm:p-5">
          {/* LEFT: Live Canvas Preview / Exported Video */}
          <div className="flex flex-col items-center lg:col-span-5">
            {exported ? (
              <div className="flex w-full flex-col items-center">
                <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-200">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Ready ({exported.resolution.toUpperCase()} · {exported.fps}fps · {exported.extension.toUpperCase()})
                </div>
                <video
                  src={exported.url}
                  controls
                  autoPlay
                  playsInline
                  className={`w-full rounded-2xl border border-emerald-400/35 bg-black shadow-2xl ${
                    aspectRatio === '9:16' ? 'max-h-[420px] max-w-[260px]' : 'max-h-[340px]'
                  }`}
                />
                <p className="mt-2 text-center text-[11px] text-[#94A3B8]">
                  {exported.fileName} · {(exported.blob.size / (1024 * 1024)).toFixed(2)} MB
                </p>
                {!exported.isMp4 && (
                  <p className="mt-1 max-w-xs text-center text-[10px] text-amber-200/90">
                    Your browser encodes native WebM. Browsers with hardware H.264 output direct MP4.
                  </p>
                )}
              </div>
            ) : (
              <div className="flex w-full flex-col items-center">
                {/* Visible Portrait / Landscape / Square Switcher */}
                <div className="mb-2 inline-flex items-center gap-1 rounded-xl border border-white/10 bg-[#101321] p-1">
                  {(
                    [
                      { id: '9:16' as AspectRatio, label: 'Portrait 9:16' },
                      { id: '16:9' as AspectRatio, label: 'Landscape 16:9' },
                      { id: '1:1' as AspectRatio, label: 'Square 1:1' },
                    ] as const
                  ).map(({ id, label }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        setCustom((c) => ({ ...c, aspectRatio: id }));
                        setExported(null);
                      }}
                      className={`rounded-lg px-2.5 py-1 text-[10px] font-bold transition ${
                        aspectRatio === id
                          ? id === '16:9'
                            ? 'bg-sky-500 text-[#03131d]'
                            : 'bg-emerald-400 text-[#041310]'
                          : 'text-[#CBD5E1] hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="relative overflow-hidden rounded-2xl border border-white/15 bg-black shadow-2xl">
                  <canvas
                    ref={canvasRef}
                    width={previewW}
                    height={previewH}
                    className={`block bg-black ${
                      aspectRatio === '9:16'
                        ? 'max-h-[395px] w-auto max-w-full'
                        : aspectRatio === '1:1'
                        ? 'max-h-[340px] w-auto max-w-full'
                        : 'max-h-[300px] w-full'
                    }`}
                  />
                  <span className="absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-lg bg-black/65 px-2 py-0.5 font-mono text-[10px] text-white backdrop-blur">
                    <Clock className="h-3 w-3" /> {currentTime.toFixed(1)}s / {duration}s
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      unlockAudioNow();
                      setPreviewMuted((m) => !m);
                    }}
                    className={`absolute right-2.5 top-2.5 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[10px] font-bold backdrop-blur transition ${
                      previewMuted
                        ? 'bg-amber-500 text-black shadow-lg animate-pulse'
                        : 'bg-emerald-600/85 text-white'
                    }`}
                  >
                    {previewMuted ? (
                      <>
                        <VolumeX className="h-3 w-3" /> Tap For Sound
                      </>
                    ) : (
                      <>
                        <Volume2 className="h-3 w-3" /> Sound ON
                      </>
                    )}
                  </button>
                  {speedMode !== 'normal' && (
                    <span className="absolute bottom-2.5 left-2.5 rounded-lg bg-amber-500/80 px-2 py-0.5 font-mono text-[10px] font-bold text-black">
                      {computeSpeedAtTime(currentTime, duration, speedMode).toFixed(2)}× {speedMode === 'speed_ramp' ? 'RAMP' : 'SLOW'}
                    </span>
                  )}
                </div>

                {/* Playback Controls */}
                <div className="mt-3 flex w-full max-w-sm items-center gap-2 rounded-xl border border-white/10 bg-[#14182a] px-3 py-2">
                  <button
                    type="button"
                    onClick={() => {
                      unlockAudioNow();
                      setPlaying((p) => !p);
                    }}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-600 text-white hover:bg-violet-500"
                    aria-label={playing ? 'Pause' : 'Play'}
                  >
                    {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={duration}
                    step={0.1}
                    value={Math.min(duration, currentTime)}
                    onChange={(e) => handleSeek(Number(e.target.value))}
                    className="flex-1 accent-violet-500"
                  />
                  <button
                    type="button"
                    onClick={() => handleSeek(0)}
                    aria-label="Restart"
                    className="rounded-lg p-1.5 text-[#CBD5E1] hover:bg-white/10"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      unlockAudioNow();
                      setPreviewMuted((m) => !m);
                    }}
                    aria-label={previewMuted ? 'Unmute sound' : 'Mute sound'}
                    className={`rounded-lg p-1.5 transition ${
                      previewMuted ? 'text-amber-300 hover:bg-white/10' : 'bg-sky-500/20 text-sky-200'
                    }`}
                  >
                    {previewMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                  </button>
                </div>

                {/* CapCut-style Beat-Dot Timeline Strip with Numbered Clip Slots */}
                <TemplateBeatTimelineStrip
                  duration={duration}
                  currentTime={currentTime}
                  bpm={bpm}
                  clips={clips}
                  beatSyncEnabled={custom.syncMusicWithVideo ?? true}
                  onSeek={handleSeek}
                  onAddClip={() => {
                    replaceClipIdxRef.current = null;
                    fileInputRef.current?.click();
                  }}
                  onSelectClipSlot={(slotIndex) => {
                    replaceClipIdxRef.current = slotIndex;
                    fileInputRef.current?.click();
                  }}
                />

                {/* Compact Mobile-First Template Quick Toolbar */}
                <div className="mt-2 grid w-full max-w-sm grid-cols-6 gap-1 rounded-xl border border-white/10 bg-[#101321] p-1">
                  <button
                    type="button"
                    onClick={() => {
                      replaceClipIdxRef.current = clips.length > 0 ? 0 : null;
                      fileInputRef.current?.click();
                    }}
                    className="flex flex-col items-center justify-center gap-0.5 rounded-lg py-1.5 text-[9px] font-semibold text-[#CBD5E1] transition hover:bg-white/10 hover:text-white"
                  >
                    <Upload className="h-3.5 w-3.5 text-sky-300" />
                    <span>{clips.length > 0 ? 'Replace' : 'Clips'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => focusInlineSection('song')}
                    className={`flex flex-col items-center justify-center gap-0.5 rounded-lg py-1.5 text-[9px] font-semibold transition ${
                      inlineSection === 'song'
                        ? 'bg-emerald-500/20 text-emerald-200'
                        : 'text-[#CBD5E1] hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <Music className="h-3.5 w-3.5 text-emerald-300" />
                    <span>Audio</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => focusInlineSection('shayari')}
                    className={`flex flex-col items-center justify-center gap-0.5 rounded-lg py-1.5 text-[9px] font-semibold transition ${
                      inlineSection === 'shayari'
                        ? 'bg-fuchsia-500/20 text-fuchsia-200'
                        : 'text-[#CBD5E1] hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <Subtitles className="h-3.5 w-3.5 text-fuchsia-300" />
                    <span>Text</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => focusInlineSection('effects')}
                    className={`flex flex-col items-center justify-center gap-0.5 rounded-lg py-1.5 text-[9px] font-semibold transition ${
                      inlineSection === 'effects'
                        ? 'bg-amber-500/20 text-amber-200'
                        : 'text-[#CBD5E1] hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <Zap className="h-3.5 w-3.5 text-amber-300" />
                    <span>FX 540</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const order: AspectRatio[] = ['9:16', '16:9', '1:1'];
                      const next = order[(order.indexOf(aspectRatio) + 1) % order.length];
                      setCustom((c) => ({ ...c, aspectRatio: next }));
                      setExported(null);
                    }}
                    className="flex flex-col items-center justify-center gap-0.5 rounded-lg py-1.5 text-[9px] font-semibold text-[#CBD5E1] transition hover:bg-white/10 hover:text-white"
                  >
                    <Maximize2 className="h-3.5 w-3.5 text-violet-300" />
                    <span>{aspectRatio}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleExportVideo()}
                    className="flex flex-col items-center justify-center gap-0.5 rounded-lg bg-emerald-500 py-1.5 text-[9px] font-extrabold text-[#041310] transition hover:bg-emerald-400"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Export</span>
                  </button>
                </div>

                {/* Visible Smart Music Quick Bar (Preview + Loading + Error + Change Song) */}
                <div className="mt-2.5 w-full max-w-sm space-y-1.5">
                  <div className="flex items-center gap-2 rounded-xl border border-emerald-400/30 bg-[#101c1f] px-2.5 py-2">
                    <button
                      type="button"
                      onClick={handleToggleSoloSongPreview}
                      aria-label={soloPreviewPlaying ? 'Pause song preview' : 'Preview selected song'}
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white ${
                        musicLoading ? 'bg-sky-600' : soloPreviewPlaying ? 'bg-amber-500 text-black' : 'bg-emerald-600 hover:bg-emerald-500'
                      }`}
                    >
                      {musicLoading ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : soloPreviewPlaying ? (
                        <Pause className="h-3.5 w-3.5" />
                      ) : (
                        <Play className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[11px] font-semibold text-white">
                        {customMusicName || selectedLibrarySong.title}
                      </p>
                      <p className="truncate text-[9.5px] text-emerald-200/85">
                        {musicLoading
                          ? 'Loading pre-attached song...'
                          : customMusicName
                          ? `Custom Audio · ${custom.musicTrimStart ?? 0}s–${custom.musicTrimEnd ?? activeSongMaxDur}s`
                          : `Included · Beat-Synced · ${bpm} BPM · ${selectedLibrarySong.language}`}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => focusInlineSection('song')}
                        className="shrink-0 rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-1.5 text-[10px] font-semibold text-white/90 hover:bg-white/15"
                      >
                        Optional Swap
                      </button>
                    </div>
                  </div>
                  {musicLoadError && (
                    <p className="rounded-lg border border-rose-400/40 bg-rose-500/15 px-2.5 py-1.5 text-[10.5px] text-rose-200">
                      {musicLoadError}
                    </p>
                  )}

                  {/* Real Chunk Upload & Background Processing Progress */}
                  {uploadProgress && (
                    <div className="space-y-1 rounded-lg border border-sky-400/35 bg-sky-500/10 p-2 text-[10px] text-sky-100">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-semibold">
                          <Loader2 className="h-3 w-3 animate-spin" /> {uploadProgress.stage}
                        </span>
                        <span className="font-mono font-bold">{uploadProgress.pct}%</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/40">
                        <div
                          className="h-full rounded-full bg-sky-400 transition-all"
                          style={{ width: `${uploadProgress.pct}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {/* Real AI Video Analysis Status Card */}
                  {videoAnalyzing && (
                    <div className="flex items-center gap-2 rounded-lg border border-violet-400/35 bg-violet-500/15 px-2.5 py-2 text-[10.5px] text-violet-100">
                      <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                      <span>AI is analyzing your uploaded video scenes, mood & length to pick a fresh song...</span>
                    </div>
                  )}
                  {aiVideoAnalysis && !videoAnalyzing && (
                    <div className="space-y-1 rounded-lg border border-violet-400/35 bg-[#15122b] px-2.5 py-2 text-[10px] text-[#E2E8F0]">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="font-bold text-violet-200">
                          AI Video Match: {aiVideoAnalysis.subject}
                        </span>
                        <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[8.5px] text-emerald-200">
                          {detectedVideoDurationSec > 0 ? formatVideoDuration(detectedVideoDurationSec) : formatVideoDuration(duration)}
                          {detectedVideoResolution ? ` · ${detectedVideoResolution}` : ''}
                        </span>
                      </div>
                      <p className="text-[9.5px] text-[#B8C4DA]">
                        Mood: <strong className="text-white">{aiVideoAnalysis.mood}</strong> · Category:{' '}
                        <strong className="text-white">{aiVideoAnalysis.category}</strong> · {aiVideoAnalysis.reason}
                      </p>
                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <span className="text-[9px] text-violet-300/80">
                          {aiVideoAnalysis.analyzedBy === 'gemini-vision'
                            ? 'Analyzed video frames with AI Vision'
                            : 'Smart theme match'}
                        </span>
                        <button
                          type="button"
                          onClick={() => handlePickAnotherFreshSong(aiVideoAnalysis.theme, aiVideoAnalysis.preferredLanguage)}
                          className="rounded bg-violet-600/80 px-2 py-0.5 text-[9px] font-bold text-white hover:bg-violet-500"
                        >
                          Try Another Fresh Song
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Upload Multiple Videos / Photos (Any Length — 10s, 30s, 1m, 5m, 10m+) */}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="vision-gradient-btn mt-3 inline-flex min-h-[42px] w-full max-w-sm items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white"
                >
                  <Upload className="h-4 w-4" />
                  {clips.length > 0 ? 'Add More Videos / Photos' : 'Upload My Video (Any Length)'}
                </button>
                {uploadError && <p className="mt-1.5 text-center text-[11px] text-rose-300">{uploadError}</p>}

                {/* Uploaded Clip Strip */}
                {clips.length > 0 && (
                  <div className="mt-2.5 flex w-full max-w-sm gap-1.5 overflow-x-auto pb-1 vision-subtle-scroll">
                    {clips.map((c, idx) => (
                      <div
                        key={c.id}
                        className="relative flex shrink-0 items-center gap-1.5 rounded-lg border border-emerald-400/35 bg-emerald-500/10 px-2 py-1 text-[10px] text-emerald-100"
                      >
                        <span className="font-mono text-emerald-300">#{idx + 1}</span>
                        <span className="max-w-[90px] truncate">{c.name}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveClip(c.id)}
                          aria-label={`Remove ${c.name}`}
                          className="text-emerald-200 hover:text-rose-300"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* RIGHT: Inline Song/Shayari/Dialogue/SFX + Tabbed Pro Controls */}
          <div className="flex flex-col justify-between lg:col-span-7">
            <div className="space-y-3.5">
              {/* Inline Song, Shayari, Dialogue & Sound Effects — directly inside the selected template */}
              <div ref={inlinePanelRef}>
                <TemplateInlineCustomizePanel
                  activeSection={inlineSection}
                  onChangeSection={setInlineSection}
                  selectedSong={selectedLibrarySong}
                  defaultSong={defaultSong}
                  recommendedSongs={recommendedSongs}
                  detectedTheme={detectedMusicTheme}
                  themeOverride={musicThemeOverride}
                  onChangeThemeOverride={setMusicThemeOverride}
                  customMusicName={customMusicName}
                  musicVolume={custom.musicVolume ?? 0.68}
                  musicTrimStart={custom.musicTrimStart ?? 0}
                  musicTrimEnd={custom.musicTrimEnd ?? activeSongMaxDur}
                  musicStartOffset={custom.musicStartOffset ?? 0}
                  songMaxDur={activeSongMaxDur}
                  beatSyncEnabled={custom.syncMusicWithVideo ?? true}
                  autoDuckEnabled={custom.autoDuckMusic ?? true}
                  onSelectSong={(track, audioUrl) => handleSelectLibraryTrack(track, audioUrl)}
                  onRestoreDefaultSong={handleRestoreDefaultMusic}
                  onUploadCustomSong={() => musicUploadRef.current?.click()}
                  onPauseTemplatePreview={() => {
                    stopSoloPreview();
                    stopPreviewMusic();
                    setPreviewMuted(true);
                  }}
                  onChangeMusicVolume={(val) => setCustom((c) => ({ ...c, musicVolume: val }))}
                  onChangeTrimStart={(val) =>
                    setCustom((c) => ({
                      ...c,
                      musicTrimStart: val,
                      musicTrimEnd: Math.max(val + 2, c.musicTrimEnd ?? activeSongMaxDur),
                      musicStartOffset: Math.max(val, c.musicStartOffset ?? val),
                    }))
                  }
                  onChangeTrimEnd={(val) => setCustom((c) => ({ ...c, musicTrimEnd: val }))}
                  onChangeStartOffset={(val) => {
                    setCustom((c) => ({ ...c, musicStartOffset: val }));
                    const el = soloAudioRef.current || previewCustomMusicElRef.current;
                    if (el && Number.isFinite(el.duration) && val < el.duration - 0.5) {
                      try {
                        el.currentTime = val;
                      } catch {
                        // ignore
                      }
                    }
                  }}
                  onToggleBeatSync={(on) =>
                    setCustom((c) => ({ ...c, syncMusicWithVideo: on, beatSync: on }))
                  }
                  onToggleAutoDuck={(on) => setCustom((c) => ({ ...c, autoDuckMusic: on }))}
                  selectedShayari={custom.selectedShayari ?? ''}
                  showShayariOverlay={custom.showShayariOverlay ?? true}
                  extraShayariLines={custom.extraShayariLines ?? []}
                  onToggleShayariVisible={(show) => {
                    setCustom((c) => ({ ...c, showShayariOverlay: show }));
                    setExported(null);
                  }}
                  onReplaceShayari={(text) => {
                    setCustom((c) => ({ ...c, selectedShayari: text, showShayariOverlay: true }));
                    setExported(null);
                    onNotify({ title: 'Shayari added to template!', message: text.slice(0, 48), kind: 'success' });
                  }}
                  onAddExtraShayari={(text) => {
                    setCustom((c) => ({
                      ...c,
                      showShayariOverlay: true,
                      extraShayariLines: [...(c.extraShayariLines ?? []), text].slice(0, 5),
                    }));
                    setExported(null);
                    onNotify({ title: 'Extra shayari line stacked!', message: 'Lines rotate automatically in preview & export.', kind: 'success' });
                  }}
                  onRemoveExtraShayari={(idx) => {
                    setCustom((c) => ({
                      ...c,
                      extraShayariLines: (c.extraShayariLines ?? []).filter((_, i) => i !== idx),
                    }));
                    setExported(null);
                  }}
                  onClearShayari={() => {
                    setCustom((c) => ({ ...c, selectedShayari: '', extraShayariLines: [] }));
                    setExported(null);
                  }}
                  activeDialogueText={custom.dialogueText ?? ''}
                  hasDialogueAudio={Boolean(custom.dialogueAudioUrl)}
                  dialogueTtsBusy={ttsBusy}
                  extraDialogues={custom.extraDialogues ?? []}
                  duration={duration}
                  onSelectDialogue={(dlg, mode) => {
                    if (mode === 'add') {
                      const nextStart = Number(
                        Math.min(Math.max(0.8, duration - 2), 2.5 + (custom.extraDialogues?.length ?? 0) * 3.0).toFixed(1)
                      );
                      setCustom((c) => ({
                        ...c,
                        extraDialogues: [
                          ...(c.extraDialogues ?? []),
                          {
                            id: `xd_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
                            label: dlg.label,
                            text: dlg.text,
                            startSec: nextStart,
                            voice: dlg.voice,
                            language: dlg.language,
                            style: dlg.style,
                          },
                        ].slice(0, 4),
                      }));
                      setExported(null);
                      onNotify({ title: `Dialogue added @${nextStart}s`, message: dlg.label, kind: 'success' });
                    } else {
                      setSelectedVoice(dlg.voice);
                      setSelectedDlgLang(dlg.language);
                      setSelectedDlgStyle(dlg.style);
                      setCustomDialogueName('');
                      setCustom((c) => ({ ...c, dialogueText: dlg.text, dialogueAudioUrl: '', showDialogueCaption: true }));
                      setExported(null);
                      void handleGenerateDialogueVoice(dlg.text, dlg.voice, dlg.language, dlg.style);
                    }
                  }}
                  onRemoveExtraDialogue={(id) => {
                    setCustom((c) => ({
                      ...c,
                      extraDialogues: (c.extraDialogues ?? []).filter((d) => d.id !== id),
                    }));
                    setExported(null);
                  }}
                  activeSfxPreset={(custom.sfxPreset || themePack.sfx[0].id) as SfxPresetId}
                  extraSfxPresets={custom.extraSfxPresets ?? []}
                  onPreviewSfx={(id) => handleTestSfx(id)}
                  onReplaceSfx={(id, label) => {
                    setCustom((c) => ({ ...c, sfxPreset: id }));
                    handleTestSfx(id);
                    setExported(null);
                    onNotify({ title: `Intro SFX: ${label}`, kind: 'success' });
                  }}
                  onAddExtraSfx={(id, label, timeSec) => {
                    previewExtraSfxFiredRef.current.clear();
                    setCustom((c) => ({
                      ...c,
                      extraSfxPresets: [...(c.extraSfxPresets ?? []), { id, label, timeSec: Number(timeSec.toFixed(1)) }].slice(0, 6),
                    }));
                    handleTestSfx(id);
                    setExported(null);
                    onNotify({ title: `Added SFX: ${label} @${timeSec.toFixed(1)}s`, kind: 'success' });
                  }}
                  onUpdateExtraSfxTime={(idx, timeSec) => {
                    previewExtraSfxFiredRef.current.clear();
                    setCustom((c) => ({
                      ...c,
                      extraSfxPresets: (c.extraSfxPresets ?? []).map((item, i) =>
                        i === idx ? { ...item, timeSec: Number(timeSec.toFixed(1)) } : item
                      ),
                    }));
                    setExported(null);
                  }}
                  onRemoveExtraSfx={(idx) => {
                    previewExtraSfxFiredRef.current.clear();
                    setCustom((c) => ({
                      ...c,
                      extraSfxPresets: (c.extraSfxPresets ?? []).filter((_, i) => i !== idx),
                    }));
                    setExported(null);
                  }}
                  appliedEffectIds={custom.appliedEffectIds ?? []}
                  effectIntensity={custom.effectIntensity ?? 0.85}
                  animationTiming={custom.animationTiming ?? 1.0}
                  onToggleEffect={(fxId) => {
                    const fx = findVideoEffectById(fxId);
                    setCustom((c) => {
                      const prev = c.appliedEffectIds ?? [];
                      const exists = prev.includes(fxId);
                      if (exists) {
                        return { ...c, appliedEffectIds: prev.filter((id) => id !== fxId) };
                      }
                      if (prev.length >= 6) {
                        onNotify({ title: 'Max 6 stacked effects', message: 'Remove one effect first to keep Android export smooth.', kind: 'warning' });
                        return c;
                      }
                      onNotify({ title: `Applied: ${fx?.name || 'Effect'}`, message: fx?.category, kind: 'success' });
                      return {
                        ...c,
                        appliedEffectIds: [...prev, fxId],
                        speedMode: fx?.speedHint ? fx.speedHint : c.speedMode,
                      };
                    });
                    setExported(null);
                  }}
                  onClearAllEffects={() => {
                    setCustom((c) => ({ ...c, appliedEffectIds: [] }));
                    setExported(null);
                  }}
                  onChangeEffectIntensity={(val) => {
                    setCustom((c) => ({ ...c, effectIntensity: val }));
                    setExported(null);
                  }}
                  onChangeAnimationTiming={(val) => {
                    setCustom((c) => ({ ...c, animationTiming: val }));
                    setExported(null);
                  }}
                />
              </div>

              {/* Mobile-Friendly Tabs */}
              <div className="grid grid-cols-5 gap-1 rounded-xl border border-white/[0.08] bg-[#14182a] p-1">
                {(
                  [
                    { id: 'ai', label: 'AI Auto', icon: Wand2 },
                    { id: 'fx', label: 'FX & 3D', icon: Zap },
                    { id: 'text', label: 'Text/Sub', icon: Subtitles },
                    { id: 'audio', label: 'Audio/BG', icon: Music },
                    { id: 'export', label: 'Export', icon: Download },
                  ] as const
                ).map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setTab(id)}
                    className={`flex flex-col items-center justify-center gap-0.5 rounded-lg py-2 text-[10px] font-semibold transition sm:flex-row sm:gap-1.5 sm:text-xs ${
                      tab === id ? 'bg-violet-600 text-white shadow' : 'text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>

              {/* TAB: AI AUTO */}
              {tab === 'ai' && (
                <div className="space-y-3">
                  <div className="rounded-xl border border-fuchsia-400/30 bg-gradient-to-br from-[#1d1534] to-[#121629] p-3.5">
                    <p className="flex items-center gap-1.5 text-xs font-bold text-white">
                      <Sparkles className="h-4 w-4 text-fuchsia-300" />
                      One-Click AI Auto-Edit (Gemini Powered)
                    </p>
                    <p className="mt-1 text-[11px] text-[#B8C0D8]">
                      Automatically picks punchy headline, BPM beat-sync, slow-mo/ramp curve, lightning, 3D tilt, sticker, voice effect & timed subtitles tailored to your video.
                    </p>

                    <div className="mt-3 flex flex-wrap gap-2">
                      {(['hinglish', 'hi', 'en'] as const).map((lng) => (
                        <button
                          key={lng}
                          type="button"
                          onClick={() => setAiLang(lng)}
                          className={`rounded-lg px-2.5 py-1 text-[10px] font-semibold uppercase ${
                            aiLang === lng ? 'bg-fuchsia-600 text-white' : 'border border-white/10 bg-black/30 text-[#CBD5E1]'
                          }`}
                        >
                          {lng === 'hi' ? 'Hindi' : lng === 'en' ? 'English' : 'Hinglish'}
                        </button>
                      ))}
                    </div>

                    <textarea
                      value={aiNotes}
                      onChange={(e) => setAiNotes(e.target.value)}
                      rows={2}
                      placeholder="Optional: Tell AI your vibe (e.g. 'royal slow-mo entry with bass drop & Mahadev caption')"
                      className="mt-2.5 w-full rounded-xl border border-white/10 bg-[#090B14] px-3 py-2 text-xs text-white outline-none focus:border-fuchsia-400"
                    />

                    <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <button
                        type="button"
                        disabled={aiBusy}
                        onClick={() => void handleOneClickAiEdit()}
                        className="vision-gradient-btn inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
                      >
                        {aiBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wand2 className="h-3.5 w-3.5" />}
                        {aiBusy ? 'AI Editing...' : 'Auto-Edit With AI'}
                      </button>
                      <button
                        type="button"
                        disabled={sceneBusy}
                        onClick={() => void handleGenerateSceneBlueprint()}
                        className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl border border-sky-400/35 bg-sky-500/15 px-3 py-2 text-xs font-semibold text-sky-100 hover:bg-sky-500/25 disabled:opacity-50"
                      >
                        {sceneBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Film className="h-3.5 w-3.5" />}
                        {sceneBusy ? 'Planning...' : 'AI Scene Blueprint'}
                      </button>
                    </div>
                  </div>

                  {aiSummaryNote && (
                    <div className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-[11px] text-emerald-200">
                      ✓ {aiSummaryNote}
                    </div>
                  )}
                  {aiError && (
                    <div className="rounded-xl border border-rose-400/35 bg-rose-500/10 px-3 py-2 text-[11px] text-rose-200">
                      {aiError}
                    </div>
                  )}

                  {sceneBlueprint && (
                    <div className="space-y-1.5 rounded-xl border border-white/10 bg-[#14182a] p-3">
                      <p className="text-[11px] font-semibold text-sky-200">
                        Generated Cinematic Scene Blueprint (subtitles auto-synced)
                      </p>
                      <div className="max-h-36 space-y-1.5 overflow-y-auto vision-subtle-scroll">
                        {sceneBlueprint.map((s) => (
                          <div key={s.sceneNumber} className="rounded-lg bg-black/30 px-2.5 py-1.5 text-[10px]">
                            <span className="font-mono text-fuchsia-300">{s.timecode}</span>{' '}
                            <strong className="text-white">{s.title}</strong> —{' '}
                            <span className="text-[#A1A8C0]">{s.cameraMove}</span>
                            <p className="text-[#CBD5E1]">{s.narration}</p>
                          </div>
                        ))}
                      </div>
                      <p className="text-[9.5px] text-amber-200/80">
                        Note: Raw AI-rendered video frames (Veo/Omni) require a paid Gemini API key in Settings &gt; Secrets.
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* TAB: FX & 3D */}
              {tab === 'fx' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {(
                      [
                        { key: 'beatSync', label: 'Beat-Sync Zoom' },
                        { key: 'lightning', label: '⚡ Lightning FX' },
                        { key: 'cameraShake', label: 'Camera Shake' },
                        { key: 'motionBlur', label: 'Motion Blur' },
                        { key: 'effect3D', label: '3D Perspective' },
                        { key: 'glowText', label: 'Glowing Text' },
                      ] as const
                    ).map((fx) => {
                      const on = Boolean(custom[fx.key]);
                      return (
                        <button
                          key={fx.key}
                          type="button"
                          onClick={() => {
                            setCustom((c) => ({ ...c, [fx.key]: !on }));
                            setExported(null);
                          }}
                          className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                            on
                              ? 'border-fuchsia-400/60 bg-fuchsia-600/25 text-white'
                              : 'border-white/10 bg-[#0B0D16] text-[#94A3B8] hover:text-white'
                          }`}
                        >
                          {fx.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Speed Ramping / Slow Motion */}
                  <div className="space-y-1 text-xs text-[#A1A8C0]">
                    <span>Slow Motion & Speed Ramping</span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: 'normal', label: 'Normal 1×' },
                          { id: 'slowmo', label: 'Slow-Mo 0.5×' },
                          { id: 'speed_ramp', label: 'Speed Ramp' },
                        ] as const
                      ).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            setCustom((c) => ({ ...c, speedMode: m.id }));
                            setExported(null);
                          }}
                          className={`rounded-lg py-2 text-[11px] font-semibold ${
                            speedMode === m.id ? 'bg-amber-500 text-black' : 'border border-white/10 bg-[#0B0D16] text-[#A1A8C0]'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <label className="block space-y-1 text-xs text-[#A1A8C0]">
                      <span>Transition</span>
                      <select
                        value={custom.transition ?? template.transition}
                        onChange={(e) => {
                          setCustom((c) => ({ ...c, transition: e.target.value as TransitionType }));
                          setExported(null);
                        }}
                        className="w-full rounded-xl border border-white/10 bg-[#0B0D16] px-3 py-2 text-xs text-white"
                      >
                        <option value="none">Hard Cut</option>
                        <option value="fade">Fade</option>
                        <option value="cross_dissolve">Cross Dissolve</option>
                        <option value="slide_left">Slide</option>
                        <option value="zoom_in">Zoom Punch</option>
                        <option value="wipe">Wipe Reveal</option>
                        <option value="flash_white">Flash White</option>
                      </select>
                    </label>
                    <label className="block space-y-1 text-xs text-[#A1A8C0]">
                      <span>Color / Film FX</span>
                      <select
                        value={custom.effectPreset ?? template.effectPreset}
                        onChange={(e) => {
                          setCustom((c) => ({ ...c, effectPreset: e.target.value as StudioTemplate['effectPreset'] }));
                          setExported(null);
                        }}
                        className="w-full rounded-xl border border-white/10 bg-[#0B0D16] px-3 py-2 text-xs text-white"
                      >
                        <option value="clean">Clean HD</option>
                        <option value="cinematic">Cinematic Bars</option>
                        <option value="glow">Glow & Sparks</option>
                        <option value="grain">Film Grain</option>
                        <option value="glitch">Glitch RGB</option>
                        <option value="vhs">Retro VHS</option>
                      </select>
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1 text-xs text-[#A1A8C0]">
                      <span>Aspect Ratio</span>
                      <div className="grid grid-cols-3 gap-1">
                        {(['9:16', '16:9', '1:1'] as AspectRatio[]).map((ar) => (
                          <button
                            key={ar}
                            type="button"
                            onClick={() => {
                              setCustom((c) => ({ ...c, aspectRatio: ar }));
                              setExported(null);
                            }}
                            className={`rounded-lg py-1.5 font-mono text-[11px] ${
                              aspectRatio === ar ? 'bg-violet-600 text-white' : 'border border-white/10 bg-[#0B0D16] text-[#A1A8C0]'
                            }`}
                          >
                            {ar}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="space-y-1 text-xs text-[#A1A8C0]">
                      <span className="inline-flex items-center gap-1"><Maximize2 className="h-3 w-3" /> Video Fit</span>
                      <div className="grid grid-cols-2 gap-1">
                        {[{ id: 'cover' as const, label: 'Fill Frame' }, { id: 'contain' as const, label: 'Fit Full' }].map((o) => (
                          <button
                            key={o.id}
                            type="button"
                            onClick={() => setCustom((c) => ({ ...c, fitMode: o.id }))}
                            className={`rounded-lg py-1.5 text-[11px] font-medium ${
                              (custom.fitMode ?? 'cover') === o.id ? 'bg-sky-600 text-white' : 'border border-white/10 bg-[#0B0D16] text-[#A1A8C0]'
                            }`}
                          >
                            {o.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB: TEXT & SUBTITLES */}
              {tab === 'text' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <label className="block space-y-1 text-xs text-[#A1A8C0]">
                      <span>Headline</span>
                      <input
                        value={custom.headline ?? ''}
                        onChange={(e) => {
                          setCustom((c) => ({ ...c, headline: e.target.value }));
                          setExported(null);
                        }}
                        className="w-full rounded-xl border border-white/10 bg-[#0B0D16] px-3 py-2 text-sm text-white outline-none focus:border-violet-400"
                      />
                    </label>
                    <label className="block space-y-1 text-xs text-[#A1A8C0]">
                      <span>Subtitle</span>
                      <input
                        value={custom.subtitle ?? ''}
                        onChange={(e) => {
                          setCustom((c) => ({ ...c, subtitle: e.target.value }));
                          setExported(null);
                        }}
                        className="w-full rounded-xl border border-white/10 bg-[#0B0D16] px-3 py-2 text-sm text-white outline-none focus:border-violet-400"
                      />
                    </label>
                  </div>

                  {/* Sticker Picker */}
                  <div className="space-y-1 text-xs text-[#A1A8C0]">
                    <span>Sticker Badge Overlay</span>
                    <div className="flex gap-1.5 overflow-x-auto pb-1 vision-subtle-scroll">
                      {STICKER_PRESETS.map((st) => (
                        <button
                          key={st || 'none'}
                          type="button"
                          onClick={() => setCustom((c) => ({ ...c, sticker: st }))}
                          className={`whitespace-nowrap shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                            (custom.sticker ?? '') === st
                              ? 'bg-fuchsia-600 text-white'
                              : 'border border-white/10 bg-[#0B0D16] text-[#CBD5E1]'
                          }`}
                        >
                          {st || 'No Sticker'}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Auto-Subtitles */}
                  <div className="rounded-xl border border-white/10 bg-[#14182a] p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-white">Timed Subtitles ({(custom.subtitles || []).length})</span>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          disabled={transcribeBusy}
                          onClick={() => void handleAutoTranscribeClip()}
                          className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-2.5 py-1 text-[10px] font-semibold text-white hover:bg-sky-500 disabled:opacity-50"
                        >
                          {transcribeBusy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Subtitles className="h-3 w-3" />}
                          Auto-Transcribe
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const nextStart = Math.min(duration - 1.5, ((custom.subtitles || []).length * 2) % duration);
                            setCustom((c) => ({
                              ...c,
                              subtitles: [
                                ...(c.subtitles || []),
                                { start: Number(nextStart.toFixed(1)), end: Number(Math.min(duration, nextStart + 2.2).toFixed(1)), text: 'Your caption here' },
                              ],
                            }));
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2 py-1 text-[10px] text-white"
                        >
                          <Plus className="h-3 w-3" /> Line
                        </button>
                      </div>
                    </div>

                    {(custom.subtitles || []).length > 0 && (
                      <div className="mt-2 max-h-32 space-y-1.5 overflow-y-auto vision-subtle-scroll">
                        {(custom.subtitles || []).map((cue, idx) => (
                          <div key={idx} className="flex items-center gap-1.5 text-[10px]">
                            <span className="w-16 shrink-0 font-mono text-sky-300">
                              {cue.start}–{cue.end}s
                            </span>
                            <input
                              value={cue.text}
                              onChange={(e) =>
                                setCustom((c) => ({
                                  ...c,
                                  subtitles: (c.subtitles || []).map((item, i) =>
                                    i === idx ? { ...item, text: e.target.value } : item
                                  ),
                                }))
                              }
                              className="flex-1 rounded-lg border border-white/10 bg-[#090B14] px-2 py-1 text-white outline-none"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setCustom((c) => ({
                                  ...c,
                                  subtitles: (c.subtitles || []).filter((_, i) => i !== idx),
                                }))
                              }
                              className="p-1 text-[#94A3B8] hover:text-rose-300"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                    {aiError && <p className="mt-1.5 text-[10px] text-rose-300">{aiError}</p>}
                  </div>
                </div>
              )}

              {/* TAB: INTELLIGENT MUSIC, SFX, DIALOGUE & BACKGROUND */}
              {tab === 'audio' && (
                <div className="space-y-3">
                  {/* Auto-Detected Theme Pack Header */}
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-fuchsia-400/30 bg-gradient-to-r from-[#1f1438] to-[#12192f] px-3 py-2.5">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white">
                        {themePack.emoji} Auto-Matched: {themePack.label}
                      </p>
                      <p className="text-[10px] text-[#B8C0D8] truncate">{themePack.description}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setPreviewMuted(false);
                        handleSeek(0);
                        setPlaying(true);
                      }}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[10px] font-semibold text-white hover:bg-emerald-500"
                    >
                      <Play className="h-3 w-3" /> Preview Mix
                    </button>
                  </div>

                  {/* Smart Music Control Card */}
                  <div className="space-y-2.5 rounded-xl border border-emerald-400/25 bg-[#111b24] p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                        <Music className="h-3.5 w-3.5 text-emerald-300" /> Smart Music System
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={handleRestoreDefaultMusic}
                          className="rounded-lg border border-white/15 bg-white/[0.05] px-2 py-1 text-[10px] font-medium text-[#CBD5E1] hover:text-white"
                          title="Restore original template music"
                        >
                          <RotateCcw className="mr-1 inline h-2.5 w-2.5" /> Restore Default
                        </button>
                        <input
                          type="checkbox"
                          checked={custom.musicEnabled ?? true}
                          onChange={(e) => setCustom((c) => ({ ...c, musicEnabled: e.target.checked }))}
                          className="h-3.5 w-3.5 accent-emerald-500"
                          title="Enable background music"
                        />
                      </div>
                    </div>

                    {/* Selected Active Song Row */}
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0A0E1A] p-2.5">
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={handleToggleSoloSongPreview}
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white ${
                            musicLoading ? 'bg-sky-600' : soloPreviewPlaying ? 'bg-amber-500 text-black' : 'bg-emerald-600 hover:bg-emerald-500'
                          }`}
                          aria-label={soloPreviewPlaying ? 'Pause song' : 'Preview song'}
                        >
                          {musicLoading ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : soloPreviewPlaying ? (
                            <Pause className="h-4 w-4" />
                          ) : (
                            <Play className="h-4 w-4" />
                          )}
                        </button>
                        <div className="min-w-0">
                          <div className="truncate text-xs font-bold text-white">
                            {customMusicName || selectedLibrarySong.title}
                          </div>
                          <div className="truncate text-[10px] text-[#94A3B8]">
                            {musicLoading
                              ? 'Loading audio track...'
                              : customMusicName
                              ? 'Uploaded Song (replaces default)'
                              : `${selectedLibrarySong.artist} · ${selectedLibrarySong.category} · ${selectedLibrarySong.license}`}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => focusInlineSection('song')}
                          className="rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-500"
                        >
                          Change Song
                        </button>
                        <button
                          type="button"
                          onClick={() => musicUploadRef.current?.click()}
                          className="rounded-lg border border-sky-400/35 bg-sky-500/15 px-2.5 py-1.5 text-[10px] font-medium text-sky-100 hover:bg-sky-500/25"
                        >
                          <Upload className="mr-1 inline h-3 w-3" /> Upload
                        </button>
                      </div>
                    </div>

                    {musicLoadError && (
                      <p className="rounded-lg border border-rose-400/40 bg-rose-500/15 px-2.5 py-1.5 text-[10.5px] text-rose-200">
                        {musicLoadError}
                      </p>
                    )}

                    {/* Volume & BPM */}
                    <div className="grid grid-cols-2 gap-3">
                      <label className="block space-y-0.5 text-[10px] text-[#A1A8C0]">
                        <span>Music Vol ({Math.round((custom.musicVolume ?? 0.68) * 100)}%)</span>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.05}
                          value={custom.musicVolume ?? 0.68}
                          onChange={(e) => setCustom((c) => ({ ...c, musicVolume: Number(e.target.value) }))}
                          className="w-full accent-emerald-500"
                        />
                      </label>
                      <label className="block space-y-0.5 text-[10px] text-[#A1A8C0]">
                        <span>Tempo ({bpm} BPM)</span>
                        <input
                          type="range"
                          min={64}
                          max={160}
                          value={bpm}
                          onChange={(e) => setCustom((c) => ({ ...c, bpm: Number(e.target.value) }))}
                          className="w-full accent-fuchsia-500"
                        />
                      </label>
                    </div>

                    {/* Trim Song & Starting Point Controls */}
                    <div className="grid grid-cols-3 gap-2 rounded-lg border border-white/[0.06] bg-[#0B0E19] p-2">
                      <label className="block space-y-0.5 text-[9.5px] text-[#A1A8C0]">
                        <span>Trim Start ({custom.musicTrimStart ?? 0}s)</span>
                        <input
                          type="range"
                          min={0}
                          max={Math.max(1, activeSongMaxDur - 2)}
                          value={Math.min(activeSongMaxDur - 2, custom.musicTrimStart ?? 0)}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            setCustom((c) => ({
                              ...c,
                              musicTrimStart: val,
                              musicTrimEnd: Math.max(val + 2, c.musicTrimEnd ?? activeSongMaxDur),
                              musicStartOffset: Math.max(val, c.musicStartOffset ?? val),
                            }));
                          }}
                          className="w-full accent-sky-400"
                        />
                      </label>
                      <label className="block space-y-0.5 text-[9.5px] text-[#A1A8C0]">
                        <span>Trim End ({custom.musicTrimEnd ?? activeSongMaxDur}s)</span>
                        <input
                          type="range"
                          min={Math.min(activeSongMaxDur, (custom.musicTrimStart ?? 0) + 2)}
                          max={Math.max(4, activeSongMaxDur)}
                          value={Math.min(activeSongMaxDur, custom.musicTrimEnd ?? activeSongMaxDur)}
                          onChange={(e) =>
                            setCustom((c) => ({ ...c, musicTrimEnd: Number(e.target.value) }))
                          }
                          className="w-full accent-sky-400"
                        />
                      </label>
                      <label className="block space-y-0.5 text-[9.5px] text-[#A1A8C0]">
                        <span>Start Point ({custom.musicStartOffset ?? 0}s)</span>
                        <input
                          type="range"
                          min={custom.musicTrimStart ?? 0}
                          max={Math.max(custom.musicTrimStart ?? 0, (custom.musicTrimEnd ?? activeSongMaxDur) - 1)}
                          value={Math.max(
                            custom.musicTrimStart ?? 0,
                            Math.min(custom.musicStartOffset ?? 0, (custom.musicTrimEnd ?? activeSongMaxDur) - 1)
                          )}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            setCustom((c) => ({ ...c, musicStartOffset: val }));
                            const el = soloAudioRef.current || previewCustomMusicElRef.current;
                            if (el && Number.isFinite(el.duration) && val < el.duration - 0.5) {
                              try {
                                el.currentTime = val;
                              } catch {
                                // ignore
                              }
                            }
                          }}
                          className="w-full accent-amber-400"
                        />
                      </label>
                    </div>

                    {/* Synchronize Music with Video */}
                    <label className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.06] bg-[#0B0E19] px-2.5 py-1.5 text-[10.5px] text-[#CBD5E1]">
                      <span>Synchronize Music Beats with Video Transitions</span>
                      <input
                        type="checkbox"
                        checked={custom.syncMusicWithVideo ?? true}
                        onChange={(e) =>
                          setCustom((c) => ({
                            ...c,
                            syncMusicWithVideo: e.target.checked,
                            beatSync: e.target.checked,
                          }))
                        }
                        className="h-3.5 w-3.5 accent-emerald-500"
                      />
                    </label>
                  </div>

                  {/* Theme Sound Effects (Bell, Shankh, Damru, Bass Boom, Party Pop...) */}
                  <div className="space-y-1.5 rounded-xl border border-white/10 bg-[#14182a] p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-white">Theme Sound Effects (Intro & Cuts)</span>
                      <button
                        type="button"
                        onClick={() => handleTestSfx((custom.sfxPreset || themePack.sfx[0].id) as SfxPresetId)}
                        className="rounded-lg border border-amber-400/35 bg-amber-500/15 px-2.5 py-1 text-[10px] font-semibold text-amber-100 hover:bg-amber-500/25"
                      >
                        Test SFX
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                      {themePack.sfx.map((s) => {
                        const active = (custom.sfxPreset || themePack.sfx[0].id) === s.id;
                        return (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => {
                              setCustom((c) => ({ ...c, sfxPreset: s.id }));
                              handleTestSfx(s.id);
                              setExported(null);
                            }}
                            className={`rounded-lg border px-2 py-1.5 text-left transition ${
                              active ? 'border-amber-400 bg-amber-500/20 text-white' : 'border-white/10 bg-[#0B0D16] text-[#CBD5E1]'
                            }`}
                          >
                            <div className="truncate text-[10px] font-semibold">{s.label}</div>
                            <div className="truncate text-[9px] text-[#94A3B8]">{s.desc}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Theme Dialogues & AI Voiceover (Gemini TTS + Auto-Ducking) */}
                  <div className="space-y-2 rounded-xl border border-violet-400/25 bg-[#14182a] p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-white">Theme Dialogue & AI Voiceover</span>
                      <div className="flex items-center gap-2">
                        <label className="inline-flex items-center gap-1 text-[10px] text-emerald-200">
                          <input
                            type="checkbox"
                            checked={custom.autoDuckMusic ?? true}
                            onChange={(e) => setCustom((c) => ({ ...c, autoDuckMusic: e.target.checked }))}
                            className="h-3 w-3 accent-emerald-500"
                          />
                          Auto-Duck Music
                        </label>
                        <button
                          type="button"
                          onClick={() => dialogueUploadRef.current?.click()}
                          className="rounded-lg border border-sky-400/35 bg-sky-500/15 px-2 py-1 text-[10px] text-sky-100"
                        >
                          Upload Voice
                        </button>
                      </div>
                    </div>

                    <div className="flex gap-1.5 overflow-x-auto pb-1 vision-subtle-scroll">
                      {themePack.dialogues.map((d) => {
                        const active = (custom.dialogueText || '').trim() === d.text.trim();
                        return (
                          <button
                            key={d.id}
                            type="button"
                            onClick={() => {
                              setCustom((c) => ({ ...c, dialogueText: d.text, dialogueAudioUrl: '' }));
                              setCustomDialogueName('');
                              setSelectedVoice(d.voice);
                              setSelectedDlgLang(d.language);
                              setSelectedDlgStyle(d.style);
                            }}
                            className={`whitespace-nowrap shrink-0 rounded-full px-2.5 py-1 text-[10px] font-medium ${
                              active ? 'bg-violet-600 text-white' : 'border border-white/10 bg-[#0B0D16] text-[#CBD5E1]'
                            }`}
                          >
                            {d.label}
                          </button>
                        );
                      })}
                    </div>

                    <textarea
                      rows={2}
                      value={custom.dialogueText ?? ''}
                      onChange={(e) => setCustom((c) => ({ ...c, dialogueText: e.target.value, dialogueAudioUrl: '' }))}
                      placeholder="Select a preset dialogue or type your own custom dialogue (Hindi / Hinglish / English)..."
                      className="w-full rounded-xl border border-white/10 bg-[#090B14] px-3 py-2 text-xs text-white outline-none focus:border-violet-400"
                    />

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={ttsBusy}
                        onClick={() => void handleGenerateDialogueVoice()}
                        className="vision-gradient-btn inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] font-semibold text-white disabled:opacity-50"
                      >
                        {ttsBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                        {ttsBusy ? 'Generating Voice...' : custom.dialogueAudioUrl ? 'Regenerate Dialogue Voice' : 'Generate AI Dialogue Voice'}
                      </button>
                      {custom.dialogueAudioUrl && (
                        <button
                          type="button"
                          onClick={() => {
                            const aud = new Audio(custom.dialogueAudioUrl);
                            aud.volume = Math.max(0, Math.min(1, custom.dialogueVolume ?? 0.95));
                            aud.play().catch(() => {});
                          }}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-emerald-400/40 bg-emerald-500/20 px-3 py-1.5 text-[11px] font-semibold text-emerald-100"
                        >
                          <Volume2 className="h-3.5 w-3.5" /> Play
                        </button>
                      )}
                    </div>

                    {custom.dialogueAudioUrl && (
                      <p className="text-[10px] text-emerald-300">
                        ✓ Dialogue audio ready{customDialogueName ? ` (${customDialogueName})` : ''} — synced at {(custom.dialogueStartSec ?? 0.4).toFixed(1)}s with automatic music ducking!
                      </p>
                    )}
                    {audioError && <p className="text-[10px] text-rose-300">{audioError}</p>}

                    <div className="grid grid-cols-2 gap-3 pt-0.5 text-[10px] text-[#A1A8C0]">
                      <label className="block space-y-0.5">
                        <span>Start Time ({(custom.dialogueStartSec ?? 0.4).toFixed(1)}s)</span>
                        <input
                          type="range"
                          min={0}
                          max={Math.max(1, duration - 2)}
                          step={0.1}
                          value={Math.min(duration - 2, custom.dialogueStartSec ?? 0.4)}
                          onChange={(e) => setCustom((c) => ({ ...c, dialogueStartSec: Number(e.target.value) }))}
                          className="w-full accent-violet-500"
                        />
                      </label>
                      <label className="flex items-center gap-1.5 pt-3 text-[#CBD5E1]">
                        <input
                          type="checkbox"
                          checked={custom.showDialogueCaption ?? true}
                          onChange={(e) => setCustom((c) => ({ ...c, showDialogueCaption: e.target.checked }))}
                          className="h-3.5 w-3.5 accent-violet-500"
                        />
                        Show Dialogue Caption
                      </label>
                    </div>
                  </div>

                  {/* AI Voice Effects (on uploaded video clip audio) */}
                  <div className="space-y-1.5 text-xs text-[#A1A8C0]">
                    <span>Video Voice Effect</span>
                    <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                      {VOICE_EFFECT_OPTIONS.map((v) => (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => setCustom((c) => ({ ...c, voiceEffect: v.id as VoiceEffectType }))}
                          className={`rounded-xl border px-2.5 py-1.5 text-left transition ${
                            (custom.voiceEffect ?? 'none') === v.id
                              ? 'border-sky-400 bg-sky-500/20 text-white'
                              : 'border-white/10 bg-[#0B0D16] text-[#CBD5E1]'
                          }`}
                        >
                          <div className="text-[10.5px] font-semibold">{v.label}</div>
                          <div className="text-[9px] text-[#94A3B8]">{v.desc}</div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Green Screen / Chroma Key & Background Replacement */}
                  <div className="space-y-2 rounded-xl border border-emerald-500/25 bg-[#14182a] p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-white">Green Screen / AI BG Replacement</span>
                      <input
                        type="checkbox"
                        checked={Boolean(custom.chromaKeyEnabled)}
                        onChange={(e) => setCustom((c) => ({ ...c, chromaKeyEnabled: e.target.checked }))}
                        className="h-4 w-4 accent-emerald-500"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#CBD5E1]">
                      <label className="flex items-center gap-1.5">
                        Key Color
                        <input
                          type="color"
                          value={custom.chromaKeyColor || '#00C853'}
                          onChange={(e) => setCustom((c) => ({ ...c, chromaKeyColor: e.target.value }))}
                          className="h-6 w-8 rounded bg-transparent"
                        />
                      </label>
                      <label className="flex flex-1 items-center gap-2 min-w-[140px]">
                        Tolerance
                        <input
                          type="range"
                          min={25}
                          max={165}
                          value={custom.chromaKeyTolerance ?? 95}
                          onChange={(e) => setCustom((c) => ({ ...c, chromaKeyTolerance: Number(e.target.value) }))}
                          className="flex-1 accent-emerald-500"
                        />
                      </label>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => bgInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/35 bg-emerald-500/15 px-3 py-1.5 text-[11px] font-medium text-emerald-100 hover:bg-emerald-500/25"
                      >
                        <ImageIcon className="h-3.5 w-3.5" />
                        {custom.bgImageUrl ? 'Change Background Image' : 'Upload Replacement Background'}
                      </button>
                      {custom.bgImageUrl && (
                        <button
                          type="button"
                          onClick={() => {
                            if (custom.bgImageUrl?.startsWith('blob:')) URL.revokeObjectURL(custom.bgImageUrl);
                            setCustom((c) => ({ ...c, bgImageUrl: '' }));
                          }}
                          className="rounded-lg px-2 py-1.5 text-[11px] text-rose-300 hover:bg-rose-500/10"
                        >
                          Clear BG
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB: EXPORT */}
              {tab === 'export' && (
                <div className="space-y-3">
                  <div className="space-y-1 text-xs text-[#A1A8C0]">
                    <span>Export Resolution</span>
                    <div className="grid grid-cols-4 gap-1.5">
                      {(['720p', '1080p', '2k', '4k'] as ExportResOption[]).map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => {
                            setCustom((c) => ({ ...c, exportResolution: r }));
                            setExported(null);
                          }}
                          className={`rounded-xl py-2.5 text-[11px] font-bold uppercase ${
                            resolution === r ? 'vision-gradient-btn text-white' : 'border border-white/10 bg-[#0B0D16] text-[#CBD5E1]'
                          }`}
                        >
                          {r === '4k' ? '4K' : r === '2k' ? '2K' : r}
                        </button>
                      ))}
                    </div>
                    {(resolution === '4k' || resolution === '2k') && (
                      <p className="text-[10px] text-amber-200/90">
                        {resolution.toUpperCase()} ({dims.width}×{dims.height}) uses more phone memory and takes longer to encode. Use 1080p if your device slows down.
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1 text-xs text-[#A1A8C0]">
                      <span>Frame Rate</span>
                      <div className="grid grid-cols-2 gap-1.5">
                        {([30, 60] as const).map((f) => (
                          <button
                            key={f}
                            type="button"
                            onClick={() => {
                              setCustom((c) => ({ ...c, exportFps: f }));
                              setExported(null);
                            }}
                            className={`rounded-xl py-2 font-mono text-xs font-semibold ${
                              exportFps === f ? 'bg-violet-600 text-white' : 'border border-white/10 bg-[#0B0D16] text-[#CBD5E1]'
                            }`}
                          >
                            {f} FPS
                          </button>
                        ))}
                      </div>
                    </div>
                    <label className="block space-y-1 text-xs text-[#A1A8C0]">
                      <div className="flex items-center justify-between gap-2">
                        <span>Duration ({formatVideoDuration(duration)})</span>
                        {detectedVideoDurationSec > 0 && duration !== detectedVideoDurationSec && (
                          <button
                            type="button"
                            onClick={() => {
                              setCustom((c) => ({ ...c, duration: detectedVideoDurationSec }));
                              setExported(null);
                            }}
                            className="text-[10px] font-semibold text-emerald-300 hover:underline"
                          >
                            Match Video ({formatVideoDuration(detectedVideoDurationSec)})
                          </button>
                        )}
                      </div>
                      <input
                        type="range"
                        min={3}
                        max={Math.min(MAX_VIDEO_DURATION_SEC, Math.max(60, detectedVideoDurationSec || 0, duration, 600))}
                        value={Math.min(duration, Math.min(MAX_VIDEO_DURATION_SEC, Math.max(60, detectedVideoDurationSec || 0, duration, 600)))}
                        onChange={(e) => {
                          setCustom((c) => ({ ...c, duration: Number(e.target.value) }));
                          setExported(null);
                        }}
                        className="mt-2.5 w-full accent-violet-500"
                      />
                    </label>
                  </div>

                  <div className="rounded-xl border border-white/10 bg-[#14182a] p-3 text-[11px] text-[#CBD5E1]">
                    Output: <strong>{dims.width}×{dims.height}</strong> @ <strong>{exportFps} FPS</strong> · Format:{' '}
                    <strong>{recorderSupport.isMp4 ? 'MP4 (H.264)' : 'WebM (Browser native)'}</strong>
                    {!recorderSupport.isMp4 && (
                      <p className="mt-1 text-[10px] text-amber-200/85">
                        Note: This browser does not include a native MP4 encoder, so it exports a real playable WebM file honestly.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Export Progress / Errors */}
            <div className="mt-4 space-y-2.5 border-t border-white/[0.08] pt-3">
              {exporting && (
                <div className="rounded-xl border border-sky-400/35 bg-sky-500/10 p-3">
                  <div className="flex items-center justify-between text-xs font-medium text-sky-100">
                    <span>Rendering {resolution.toUpperCase()} {exportFps}fps ({recorderSupport.extension.toUpperCase()})...</span>
                    <span className="font-mono">{exportProgress}%</span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-violet-500 to-sky-400 transition-[width] duration-150"
                      style={{ width: `${exportProgress}%` }}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => exportAbortRef.current?.abort()}
                    className="mt-1.5 text-[11px] font-medium text-amber-200 hover:text-white"
                  >
                    Cancel Export
                  </button>
                </div>
              )}

              {exportError && (
                <div className="rounded-xl border border-rose-400/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                  {exportError}
                </div>
              )}

              {exported ? (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <button
                    type="button"
                    onClick={() => {
                      triggerVideoDownload(exported.url, exported.fileName);
                      onNotify({ title: 'Downloading video...', message: exported.fileName, kind: 'success' });
                    }}
                    className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
                  >
                    <Download className="h-4 w-4" />
                    Download ({exported.extension.toUpperCase()})
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleShareFinished()}
                    className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-3 py-2 text-xs font-semibold text-white hover:bg-sky-500"
                  >
                    <Share2 className="h-4 w-4" />
                    Share Social
                  </button>
                  <button
                    type="button"
                    onClick={handleEditAgain}
                    className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.06] px-3 py-2 text-xs font-semibold text-white hover:bg-white/[0.12]"
                  >
                    <SlidersHorizontal className="h-4 w-4" />
                    Edit Again
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={exporting}
                  onClick={() => void handleExportVideo()}
                  className="vision-gradient-btn flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                >
                  <Download className="h-4 w-4" />
                  {exporting
                    ? `Rendering ${exportProgress}%...`
                    : `Export & Download (${resolution.toUpperCase()} · ${exportFps}fps · ${recorderSupport.isMp4 ? 'MP4' : 'WebM'})`}
                </button>
              )}

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleOpenProEditor}
                  className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-violet-400/35 bg-violet-500/15 px-3 py-2 text-xs font-medium text-violet-100 hover:bg-violet-500/25"
                >
                  <Film className="h-3.5 w-3.5" /> Multi-Track Pro Editor
                </button>
                <button
                  type="button"
                  onClick={() => onSaveAsMyTemplate(custom)}
                  className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.04] px-3 py-2 text-xs font-medium text-white hover:bg-white/[0.08]"
                >
                  <Save className="h-3.5 w-3.5" /> Save Template
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

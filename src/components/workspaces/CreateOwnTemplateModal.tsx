import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Globe,
  ImagePlus,
  Loader2,
  Lock,
  Music,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Save,
  Scissors,
  Sliders,
  Sparkles,
  Trash2,
  Type,
  Upload,
  X,
} from 'lucide-react';
import type {
  AspectRatio,
  LutPreset,
  TextAnimation,
  TextTemplate,
  TransitionType,
} from '../pro-editor/types';
import {
  TEMPLATE_CATEGORIES,
  type ExportResOption,
  type SpeedMode,
  type StudioTemplate,
  type TemplateCategory,
  type TemplateCustomization,
} from '../../data/templateLibrary';
import {
  getAllAvailableMusicTracks,
  resolveTrackAudioUrl,
} from '../../data/smartMusicLibrary';
import {
  exportTemplateVideo,
  getBeatAlignedClipIndex,
  renderTemplateFrame,
  type ExportResult,
  type MediaClipInput,
} from '../../lib/templateVideoEngine';
import { unlockAudioNow } from '../../lib/templateAudioEngine';
import {
  saveUserTemplate,
  upsertLocalCreatedTemplate,
  userTemplateDocToStudioTemplate,
  type SaveUserTemplateInput,
  type TemplateVisibility,
  type UserTemplateDoc,
} from '../../lib/userTemplateStore';

interface CreateOwnTemplateModalProps {
  open: boolean;
  onClose: () => void;
  editingTemplate?: UserTemplateDoc | null;
  userId?: string | null;
  userDisplayName?: string;
  onRequireSignIn?: () => Promise<void>;
  onSaved: (saved: UserTemplateDoc, isCloud: boolean) => void;
  onNotify: (msg: { title: string; message?: string; kind: 'info' | 'success' | 'warning' }) => void;
}

type EditorTab = 'media' | 'text' | 'effects' | 'music' | 'publish';

const EMOJI_CHOICES = [
  '',
  '🔥',
  '👑',
  '😎',
  '❤️',
  '💔',
  '🎬',
  '⚡',
  '🎉',
  '🎂',
  '💍',
  '🔱',
  '🚩',
  '✨',
  '💯',
  '🎵',
  '🚀',
];

const GRADIENT_PRESETS: Array<{ label: string; from: string; to: string; accent: string }> = [
  { label: 'Royal Violet', from: '#312E81', to: '#0F172A', accent: '#38BDF8' },
  { label: 'Rangdari Fire', from: '#450A0A', to: '#09090B', accent: '#F97316' },
  { label: 'Neon Cyber', from: '#0F172A', to: '#1E1B4B', accent: '#00E5FF' },
  { label: 'Rose Romance', from: '#500724', to: '#1C0A14', accent: '#FB7185' },
  { label: 'Gold Luxury', from: '#291D04', to: '#0A0908', accent: '#FBBF24' },
  { label: 'Emerald Vibe', from: '#022C22', to: '#090D16', accent: '#34D399' },
];

const MUSIC_LANGUAGES = [
  'Bhojpuri',
  'Hindi',
  'Punjabi',
  'Tamil',
  'Telugu',
  'English',
  'Haryanvi',
  'Marathi',
  'Bengali',
  'Malayalam',
  'Kannada',
];

const TRANSITION_OPTIONS: Array<{ id: TransitionType; label: string }> = [
  { id: 'cross_dissolve', label: 'Cross Dissolve' },
  { id: 'fade', label: 'Fade' },
  { id: 'slide_left', label: 'Slide Left' },
  { id: 'zoom_in', label: 'Zoom In' },
  { id: 'wipe', label: 'Wipe' },
  { id: 'flash_white', label: 'Flash Beat' },
  { id: 'none', label: 'Cut (None)' },
];

const LUT_OPTIONS: Array<{ id: LutPreset; label: string }> = [
  { id: 'none', label: 'Natural' },
  { id: 'teal_orange', label: 'Teal & Orange' },
  { id: 'film_2383', label: 'Cinema Film' },
  { id: 'moody_violet', label: 'Moody Violet' },
  { id: 'golden_hour', label: 'Golden Hour' },
  { id: 'noir_contrast', label: 'Noir B&W' },
  { id: 'cyber_cobalt', label: 'Cyber Cobalt' },
  { id: 'bleach_bypass', label: 'Bleach Bypass' },
];

const EFFECT_PRESETS: Array<{ id: StudioTemplate['effectPreset']; label: string }> = [
  { id: 'clean', label: 'Clean' },
  { id: 'cinematic', label: 'Cinematic' },
  { id: 'glow', label: 'Glow' },
  { id: 'glitch', label: 'Glitch' },
  { id: 'vhs', label: 'VHS Retro' },
  { id: 'grain', label: 'Film Grain' },
];

const TEXT_STYLES: Array<{ id: TextTemplate; label: string }> = [
  { id: 'title_card', label: 'Title Card' },
  { id: 'neon_hook', label: 'Neon Hook' },
  { id: 'lower_third', label: 'Lower Third' },
  { id: 'cinema_sub', label: 'Cinema Sub' },
  { id: 'karaoke_bar', label: 'Karaoke Bar' },
  { id: 'none', label: 'No Box' },
];

const TEXT_ANIMS: Array<{ id: TextAnimation; label: string }> = [
  { id: 'pop', label: 'Pop' },
  { id: 'fade', label: 'Fade' },
  { id: 'slide_up', label: 'Slide Up' },
  { id: 'typewriter', label: 'Typewriter' },
  { id: 'karaoke', label: 'Karaoke' },
  { id: 'none', label: 'Static' },
];

export function CreateOwnTemplateModal({
  open,
  onClose,
  editingTemplate,
  userId,
  userDisplayName,
  onRequireSignIn,
  onSaved,
  onNotify,
}: CreateOwnTemplateModalProps) {
  const [tab, setTab] = useState<EditorTab>('media');

  // Metadata & Publish
  const [name, setName] = useState('');
  const [category, setCategory] = useState<TemplateCategory>('Video Editing');
  const [subcategory, setSubcategory] = useState('Viral Reel');
  const [description, setDescription] = useState('');
  const [creatorName, setCreatorName] = useState(userDisplayName || 'Creator');
  const [visibility, setVisibility] = useState<TemplateVisibility>('private');
  const [musicLicensedConfirmed, setMusicLicensedConfirmed] = useState(true);

  // Canvas & Visuals
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('9:16');
  const [duration, setDuration] = useState(12);
  const [gradientFrom, setGradientFrom] = useState('#312E81');
  const [gradientTo, setGradientTo] = useState('#0F172A');
  const [accentColor, setAccentColor] = useState('#38BDF8');

  // Text & Emoji
  const [headline, setHeadline] = useState('YOUR VIRAL TITLE');
  const [subtitle, setSubtitle] = useState('Created in VISION AI Studio');
  const [emojiSticker, setEmojiSticker] = useState('🔥');
  const [textTemplate, setTextTemplate] = useState<TextTemplate>('title_card');
  const [textAnimation, setTextAnimation] = useState<TextAnimation>('pop');

  // Effects, Transitions, Trim, Crop, Speed
  const [transition, setTransition] = useState<TransitionType>('cross_dissolve');
  const [lut, setLut] = useState<LutPreset>('teal_orange');
  const [effectPreset, setEffectPreset] = useState<StudioTemplate['effectPreset']>('cinematic');
  const [speedMode, setSpeedMode] = useState<SpeedMode>('normal');
  const [speedFactor, setSpeedFactor] = useState(1);
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(12);
  const [cropZoom, setCropZoom] = useState(1);
  const [slotCount, setSlotCount] = useState(3);

  // Music & Beat Sync
  const [musicLanguage, setMusicLanguage] = useState('Bhojpuri');
  const [assignedMusicId, setAssignedMusicId] = useState('w-bhf-13');
  const [bpm, setBpm] = useState(118);
  const [beatSync, setBeatSync] = useState(true);
  const [musicOffsetSec, setMusicOffsetSec] = useState(0);
  const [customAudioFile, setCustomAudioFile] = useState<{ name: string; url: string } | null>(null);
  const [customAudioRightsOk, setCustomAudioRightsOk] = useState(false);

  // Local media clips (never uploaded to Firestore!)
  const [clips, setClips] = useState<MediaClipInput[]>([]);
  const [replaceIndex, setReplaceIndex] = useState<number | null>(null);

  // Playback & Preview
  const [playing, setPlaying] = useState(true);
  const [previewTime, setPreviewTime] = useState(0);
  const [audioPreviewing, setAudioPreviewing] = useState(false);

  // Save & Export status
  const [saving, setSaving] = useState(false);
  const [exportRes, setExportRes] = useState<ExportResOption>('1080p');
  const [exporting, setExporting] = useState(false);
  const [exportPct, setExportPct] = useState(0);
  const [exportResult, setExportResult] = useState<ExportResult | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fileAddRef = useRef<HTMLInputElement | null>(null);
  const fileReplaceRef = useRef<HTMLInputElement | null>(null);
  const audioUploadRef = useRef<HTMLInputElement | null>(null);
  const clipElsRef = useRef<Map<string, HTMLImageElement | HTMLVideoElement>>(new Map());
  const exportAbortRef = useRef<AbortController | null>(null);

  // Authorized library tracks (royalty-free only for Public sharing)
  const libraryTracks = useMemo(() => {
    const all = getAllAvailableMusicTracks().filter((t) => !t.isUserCustom);
    return all.filter((t) => (t.language || '').toLowerCase() === musicLanguage.toLowerCase());
  }, [musicLanguage]);

  const fallbackAllTracks = useMemo(
    () => getAllAvailableMusicTracks().filter((t) => !t.isUserCustom),
    []
  );

  const effectiveTracks = libraryTracks.length > 0 ? libraryTracks : fallbackAllTracks;

  const selectedTrack = useMemo(
    () =>
      effectiveTracks.find((t) => t.id === assignedMusicId) ||
      fallbackAllTracks.find((t) => t.id === assignedMusicId) ||
      effectiveTracks[0],
    [effectiveTracks, fallbackAllTracks, assignedMusicId]
  );

  // Sync editingTemplate when modal opens
  useEffect(() => {
    if (!open) return;
    setTab('media');
    setExportResult((prev) => {
      if (prev?.url) URL.revokeObjectURL(prev.url);
      return null;
    });
    if (editingTemplate) {
      setName(editingTemplate.name);
      setCategory(editingTemplate.category);
      setSubcategory(editingTemplate.subcategory);
      setDescription(editingTemplate.description);
      setCreatorName(editingTemplate.creatorName || userDisplayName || 'Creator');
      setVisibility(editingTemplate.visibility);
      setMusicLicensedConfirmed(editingTemplate.musicLicensedConfirmed || true);
      setAspectRatio(editingTemplate.aspectRatio);
      setDuration(editingTemplate.duration);
      setGradientFrom(editingTemplate.gradientFrom);
      setGradientTo(editingTemplate.gradientTo);
      setAccentColor(editingTemplate.accentColor);
      setHeadline(editingTemplate.headline);
      setSubtitle(editingTemplate.subtitle);
      setEmojiSticker(editingTemplate.emojiSticker);
      setTextTemplate(editingTemplate.textTemplate);
      setTextAnimation(editingTemplate.textAnimation);
      setTransition(editingTemplate.transition);
      setLut(editingTemplate.lut);
      setEffectPreset(editingTemplate.effectPreset);
      setSpeedMode(editingTemplate.speedMode);
      setSpeedFactor(editingTemplate.speedFactor);
      setTrimStart(editingTemplate.trimStart);
      setTrimEnd(editingTemplate.trimEnd);
      setCropZoom(editingTemplate.cropZoom);
      setSlotCount(editingTemplate.slotCount);
      setMusicLanguage(editingTemplate.musicLanguage);
      setAssignedMusicId(editingTemplate.assignedMusicId);
      setBpm(editingTemplate.bpm);
      setBeatSync(editingTemplate.beatSync);
      setMusicOffsetSec(editingTemplate.musicOffsetSec);
    } else {
      setName('');
      setCategory('Video Editing');
      setSubcategory('Viral Reel');
      setDescription('');
      setCreatorName(userDisplayName || 'Creator');
      setVisibility('private');
      setMusicLicensedConfirmed(true);
      setAspectRatio('9:16');
      setDuration(12);
      setGradientFrom('#312E81');
      setGradientTo('#0F172A');
      setAccentColor('#38BDF8');
      setHeadline('YOUR VIRAL TITLE');
      setSubtitle('Created in VISION AI Studio');
      setEmojiSticker('🔥');
      setTextTemplate('title_card');
      setTextAnimation('pop');
      setTransition('cross_dissolve');
      setLut('teal_orange');
      setEffectPreset('cinematic');
      setSpeedMode('normal');
      setSpeedFactor(1);
      setTrimStart(0);
      setTrimEnd(12);
      setCropZoom(1);
      setSlotCount(3);
      setMusicLanguage('Bhojpuri');
      const firstBho = getAllAvailableMusicTracks().find(
        (t) => !t.isUserCustom && (t.language || '').toLowerCase() === 'bhojpuri'
      );
      if (firstBho) {
        setAssignedMusicId(firstBho.id);
        setBpm(firstBho.bpm);
      }
      setBeatSync(true);
      setMusicOffsetSec(0);
    }
  }, [open, editingTemplate, userDisplayName]);

  // Keep trimEnd strictly > trimStart and <= duration
  useEffect(() => {
    setTrimEnd((cur) => Math.max(trimStart + 1, Math.min(duration, cur)));
  }, [duration, trimStart]);

  // Ensure selected track matches chosen language when switching language
  const handleLanguageChange = (nextLang: string) => {
    setMusicLanguage(nextLang);
    const matched = fallbackAllTracks.find(
      (t) => (t.language || '').toLowerCase() === nextLang.toLowerCase()
    );
    if (matched) {
      setAssignedMusicId(matched.id);
      setBpm(matched.bpm);
    }
    stopAudioPreview();
  };

  // Preload clip DOM elements for smooth real-time canvas preview
  useEffect(() => {
    const map = clipElsRef.current;
    const activeIds = new Set(clips.map((c) => c.id));
    for (const [id, el] of map.entries()) {
      if (!activeIds.has(id)) {
        if (el instanceof HTMLVideoElement) {
          el.pause();
          el.src = '';
        }
        map.delete(id);
      }
    }
    for (const clip of clips) {
      if (map.has(clip.id)) continue;
      if (clip.type === 'video') {
        const vid = document.createElement('video');
        vid.src = clip.url;
        vid.loop = true;
        vid.muted = true;
        vid.playsInline = true;
        vid.play().catch(() => {});
        map.set(clip.id, vid);
      } else {
        const img = new Image();
        img.src = clip.url;
        map.set(clip.id, img);
      }
    }
  }, [clips]);

  // Clean up object URLs on unmount
  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      exportAbortRef.current?.abort();
    };
  }, []);

  const stopAudioPreview = () => {
    if (audioRef.current) {
      audioRef.current.pause();
    }
    setAudioPreviewing(false);
  };

  const toggleAudioPreview = () => {
    unlockAudioNow();
    if (audioPreviewing) {
      stopAudioPreview();
      return;
    }
    const url =
      customAudioFile && customAudioRightsOk
        ? customAudioFile.url
        : selectedTrack
        ? resolveTrackAudioUrl(selectedTrack.id)
        : '';
    if (!url) {
      onNotify({ title: 'Audio preview unavailable', kind: 'warning' });
      return;
    }
    if (!audioRef.current) {
      audioRef.current = new Audio();
      audioRef.current.loop = true;
      audioRef.current.volume = 0.85;
    }
    const el = audioRef.current;
    el.pause();
    el.src = url;
    el.currentTime = Math.max(0, musicOffsetSec);
    el.play().catch(() => {
      onNotify({ title: 'Tap Play again to enable audio', kind: 'warning' });
    });
    setAudioPreviewing(true);
  };

  // Stop audio when closing
  useEffect(() => {
    if (!open) stopAudioPreview();
  }, [open]);

  const activeTemplateSpec = useMemo<StudioTemplate>(() => {
    const tempDoc: UserTemplateDoc = {
      id: editingTemplate?.id || 'draft_preview',
      ownerId: userId || 'local',
      creatorName: creatorName || 'Creator',
      name: name.trim() || 'My Custom Template',
      category,
      subcategory: subcategory || 'User Created',
      description,
      visibility,
      aspectRatio,
      duration,
      gradientFrom,
      gradientTo,
      accentColor,
      headline: headline || 'MY TITLE',
      subtitle,
      emojiSticker,
      textTemplate,
      textAnimation,
      transition,
      lut,
      effectPreset,
      speedMode,
      speedFactor,
      slotCount,
      trimStart,
      trimEnd,
      cropZoom,
      bpm,
      beatSync,
      musicLanguage,
      assignedMusicId: selectedTrack?.id || assignedMusicId,
      musicOffsetSec,
      musicLicensedConfirmed,
      likesCount: 0,
      usesCount: 0,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    return userTemplateDocToStudioTemplate(tempDoc);
  }, [
    editingTemplate?.id,
    userId,
    creatorName,
    name,
    category,
    subcategory,
    description,
    visibility,
    aspectRatio,
    duration,
    gradientFrom,
    gradientTo,
    accentColor,
    headline,
    subtitle,
    emojiSticker,
    textTemplate,
    textAnimation,
    transition,
    lut,
    effectPreset,
    speedMode,
    speedFactor,
    slotCount,
    trimStart,
    trimEnd,
    cropZoom,
    bpm,
    beatSync,
    musicLanguage,
    selectedTrack?.id,
    assignedMusicId,
    musicOffsetSec,
    musicLicensedConfirmed,
  ]);

  const activeCustom = useMemo<TemplateCustomization>(
    () => ({
      headline: headline || 'MY TITLE',
      subtitle,
      gradientFrom,
      gradientTo,
      accentColor,
      transition,
      effectPreset,
      duration,
      aspectRatio,
      speedMode,
      bpm,
      beatSync,
      sticker: emojiSticker || undefined,
      musicId: selectedTrack?.id || assignedMusicId,
      musicStartOffset: musicOffsetSec,
      musicTrimStart: musicOffsetSec,
      customMusicUrl: customAudioFile && customAudioRightsOk ? customAudioFile.url : undefined,
      musicEnabled: true,
      musicVolume: 0.85,
      exportResolution: exportRes,
      exportFps: 30,
    }),
    [
      headline,
      subtitle,
      gradientFrom,
      gradientTo,
      accentColor,
      transition,
      effectPreset,
      duration,
      aspectRatio,
      speedMode,
      bpm,
      beatSync,
      emojiSticker,
      selectedTrack?.id,
      assignedMusicId,
      musicOffsetSec,
      customAudioFile,
      customAudioRightsOk,
      exportRes,
    ]
  );

  // Canvas dimensions based on aspect ratio
  const canvasDims = useMemo(() => {
    if (aspectRatio === '9:16') return { w: 360, h: 640 };
    if (aspectRatio === '1:1') return { w: 480, h: 480 };
    return { w: 640, h: 360 };
  }, [aspectRatio]);

  // Real-time preview loop respecting trim bounds, speedFactor, cropZoom, and beat-aligned slots
  useEffect(() => {
    if (!open) return;
    let raf = 0;
    let lastNow = performance.now();
    let localTime = Math.max(trimStart, Math.min(trimEnd, previewTime));
    const span = Math.max(1, trimEnd - trimStart);

    const drawFrame = (now: number) => {
      const dt = Math.min(0.1, (now - lastNow) / 1000);
      lastNow = now;
      if (playing) {
        const effSpeed =
          speedMode === 'slowmo'
            ? Math.min(speedFactor, 0.65)
            : speedMode === 'speed_ramp'
            ? speedFactor * (0.7 + 0.7 * Math.abs(Math.sin(localTime * 1.4)))
            : speedFactor;
        localTime += dt * effSpeed;
        if (localTime >= trimEnd || localTime < trimStart) {
          localTime = trimStart + ((localTime - trimStart + span) % span);
        }
        if (Math.round(now) % 6 === 0) setPreviewTime(localTime);
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const clipCount = clips.length;
          let mediaEl: HTMLImageElement | HTMLVideoElement | null = null;
          let mw = 0;
          let mh = 0;
          let isVid = false;
          if (clipCount > 0) {
            const resolved = getBeatAlignedClipIndex(localTime, duration, bpm, clipCount);
            const chosen = clips[Math.max(0, Math.min(clipCount - 1, resolved.clipIndex))];
            const el = clipElsRef.current.get(chosen.id) || null;
            mediaEl = el;
            isVid = chosen.type === 'video' && el instanceof HTMLVideoElement;
            mw = el instanceof HTMLVideoElement ? el.videoWidth : el instanceof HTMLImageElement ? el.naturalWidth : 0;
            mh = el instanceof HTMLVideoElement ? el.videoHeight : el instanceof HTMLImageElement ? el.naturalHeight : 0;
          }

          ctx.save();
          if (cropZoom > 1.01) {
            ctx.translate(canvas.width / 2, canvas.height / 2);
            ctx.scale(cropZoom, cropZoom);
            ctx.translate(-canvas.width / 2, -canvas.height / 2);
          }
          renderTemplateFrame(ctx, canvas.width, canvas.height, {
            tpl: activeTemplateSpec,
            custom: activeCustom,
            time: localTime,
            duration,
            mediaEl,
            mediaWidth: mw,
            mediaHeight: mh,
            isVideo: isVid,
          });
          ctx.restore();
        }
      }
      raf = window.requestAnimationFrame(drawFrame);
    };

    raf = window.requestAnimationFrame(drawFrame);
    return () => window.cancelAnimationFrame(raf);
  }, [open, playing, clips, duration, bpm, trimStart, trimEnd, speedFactor, speedMode, cropZoom, activeTemplateSpec, activeCustom, previewTime]);

  const handleAddFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const additions: MediaClipInput[] = [];
    Array.from(files).forEach((file) => {
      const isVid = file.type.startsWith('video/');
      const isImg = file.type.startsWith('image/');
      if (!isVid && !isImg) return;
      additions.push({
        id: `clip_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        url: URL.createObjectURL(file),
        type: isVid ? 'video' : 'image',
        name: file.name,
      });
    });
    if (additions.length === 0) {
      onNotify({ title: 'Pick photo or video files (JPG/PNG/MP4/MOV)', kind: 'warning' });
      return;
    }
    setClips((prev) => {
      const next = [...prev, ...additions].slice(0, 12);
      setSlotCount((s) => Math.max(s, next.length));
      return next;
    });
    onNotify({ title: `Added ${additions.length} clip(s)`, kind: 'success' });
  };

  const handleReplaceFile = (file: File | undefined) => {
    const idx = replaceIndex;
    setReplaceIndex(null);
    if (!file || idx === null) return;
    const isVid = file.type.startsWith('video/');
    const isImg = file.type.startsWith('image/');
    if (!isVid && !isImg) {
      onNotify({ title: 'Unsupported file type', kind: 'warning' });
      return;
    }
    const newUrl = URL.createObjectURL(file);
    setClips((prev) => {
      const old = prev[idx];
      if (old?.url.startsWith('blob:')) URL.revokeObjectURL(old.url);
      return prev.map((c, i) =>
        i === idx
          ? { id: `clip_${Date.now()}_${idx}`, url: newUrl, type: isVid ? 'video' : 'image', name: file.name }
          : c
      );
    });
    onNotify({ title: `Replaced slot #${idx + 1}`, kind: 'success' });
  };

  const handleRemoveClip = (idx: number) => {
    setClips((prev) => {
      const old = prev[idx];
      if (old?.url.startsWith('blob:')) URL.revokeObjectURL(old.url);
      return prev.filter((_, i) => i !== idx);
    });
  };

  const handleCustomAudioUpload = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('audio/')) {
      onNotify({ title: 'Please choose an MP3, WAV, or M4A audio file.', kind: 'warning' });
      return;
    }
    if (customAudioFile?.url.startsWith('blob:')) URL.revokeObjectURL(customAudioFile.url);
    const url = URL.createObjectURL(file);
    setCustomAudioFile({ name: file.name, url });
    setCustomAudioRightsOk(false);
    if (visibility === 'public') {
      setVisibility('private');
      onNotify({
        title: 'Switched to Private',
        message: 'Uploaded audio stays local for preview/export only. Public templates use authorized library tracks.',
        kind: 'info',
      });
    }
  };

  const handleSave = async () => {
    const cleanName = name.trim();
    if (!cleanName) {
      setTab('publish');
      onNotify({ title: 'Please enter a template name.', kind: 'warning' });
      return;
    }
    if (visibility === 'public' && customAudioFile) {
      onNotify({
        title: 'Custom audio cannot be published publicly',
        message: 'Remove your local MP3 or switch visibility to Private to avoid copyright issues.',
        kind: 'warning',
      });
      return;
    }
    if (visibility === 'public' && !musicLicensedConfirmed) {
      onNotify({
        title: 'Please confirm music rights',
        message: 'Check the authorized music confirmation box before publishing publicly.',
        kind: 'warning',
      });
      return;
    }

    const input: SaveUserTemplateInput = {
      id: editingTemplate?.id,
      creatorName: creatorName.trim() || userDisplayName || 'Creator',
      name: cleanName,
      category,
      subcategory: subcategory.trim() || 'User Created',
      description: description.trim(),
      visibility,
      aspectRatio,
      duration,
      gradientFrom,
      gradientTo,
      accentColor,
      headline: headline.trim() || cleanName.toUpperCase(),
      subtitle: subtitle.trim(),
      emojiSticker,
      textTemplate,
      textAnimation,
      transition,
      lut,
      effectPreset,
      speedMode,
      speedFactor,
      slotCount,
      trimStart,
      trimEnd,
      cropZoom,
      bpm,
      beatSync,
      musicLanguage,
      assignedMusicId: selectedTrack?.id || assignedMusicId,
      musicOffsetSec,
      musicLicensedConfirmed,
    };

    setSaving(true);
    try {
      if (userId) {
        const saved = await saveUserTemplate(userId, input);
        onSaved(saved, true);
        onNotify({
          title: editingTemplate ? 'Template updated!' : visibility === 'public' ? 'Published publicly!' : 'Saved to My Templates!',
          message:
            visibility === 'public'
              ? 'Other creators can now preview, like, and use your template.'
              : 'Your template is saved safely to your cloud account.',
          kind: 'success',
        });
        onClose();
      } else {
        if (visibility === 'public' && onRequireSignIn) {
          onNotify({
            title: 'Sign in required for Public sharing',
            message: 'Sign in with Google to publish templates publicly or save to the cloud.',
            kind: 'info',
          });
          setSaving(false);
          await onRequireSignIn();
          return;
        }
        const savedLocal = upsertLocalCreatedTemplate(input, creatorName.trim() || 'Guest Creator');
        onSaved(savedLocal, false);
        onNotify({
          title: 'Saved locally on this device!',
          message: 'Sign in with Google anytime to sync to cloud & publish publicly.',
          kind: 'success',
        });
        onClose();
      }
    } catch (err) {
      onNotify({
        title: 'Could not save template',
        message: err instanceof Error ? err.message.slice(0, 140) : 'Please try again.',
        kind: 'warning',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleExport = async (res: ExportResOption) => {
    if (customAudioFile && !customAudioRightsOk) {
      setTab('music');
      onNotify({
        title: 'Confirm audio rights first',
        message: 'Confirm you have rights/license for your uploaded audio before exporting.',
        kind: 'warning',
      });
      return;
    }
    stopAudioPreview();
    setExportRes(res);
    setExporting(true);
    setExportPct(0);
    setExportResult((prev) => {
      if (prev?.url) URL.revokeObjectURL(prev.url);
      return null;
    });
    const controller = new AbortController();
    exportAbortRef.current = controller;
    try {
      const safeDur = Math.max(2, Math.min(duration, trimEnd - trimStart));
      const result = await exportTemplateVideo({
        tpl: activeTemplateSpec,
        custom: { ...activeCustom, exportResolution: res, exportFps: 30 },
        clips,
        duration: safeDur,
        onProgress: (p) => setExportPct(Math.round(p)),
        signal: controller.signal,
      });
      setExportResult(result);
      onNotify({
        title: `${res.toUpperCase()} Video Ready!`,
        message: `${result.fileName} exported (${result.width}x${result.height}).`,
        kind: 'success',
      });
    } catch (err) {
      onNotify({
        title: 'Export stopped',
        message: err instanceof Error ? err.message : 'Try 720p export.',
        kind: 'warning',
      });
    } finally {
      setExporting(false);
      exportAbortRef.current = null;
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-2 backdrop-blur-sm sm:p-4">
      <div className="flex h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0C0E18] shadow-2xl">
        {/* Hidden File Inputs */}
        <input
          ref={fileAddRef}
          type="file"
          accept="image/*,video/*"
          multiple
          className="hidden"
          onChange={(e) => {
            handleAddFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <input
          ref={fileReplaceRef}
          type="file"
          accept="image/*,video/*"
          className="hidden"
          onChange={(e) => {
            handleReplaceFile(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        <input
          ref={audioUploadRef}
          type="file"
          accept="audio/*"
          className="hidden"
          onChange={(e) => {
            handleCustomAudioUpload(e.target.files?.[0]);
            e.target.value = '';
          }}
        />

        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-[#121526] px-4 py-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-fuchsia-500 to-violet-600 text-white">
              <Sparkles className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate font-display text-sm font-bold text-white sm:text-base">
                {editingTemplate ? `Edit Template: ${editingTemplate.name}` : 'Create Your Own Template'}
              </h2>
              <p className="truncate text-[10.5px] text-[#94A3B8]">
                Upload clips, add music, effects, text, trim/crop/speed & export 720p/1080p
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 px-3 py-1.5 text-xs font-bold text-[#041310] hover:brightness-110 disabled:opacity-60"
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{editingTemplate ? 'Update' : 'Save Template'}</span>
              <span className="sm:hidden">Save</span>
            </button>
            <button
              type="button"
              onClick={() => {
                exportAbortRef.current?.abort();
                stopAudioPreview();
                onClose();
              }}
              className="rounded-lg border border-white/10 bg-white/[0.05] p-2 text-[#CBD5E1] hover:bg-white/10 hover:text-white"
              aria-label="Close Template Studio"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body: Preview Left + Controls Right */}
        <div className="grid flex-1 grid-cols-1 overflow-hidden lg:grid-cols-12">
          {/* Live Preview Stage */}
          <div className="flex flex-col items-center justify-between gap-2 border-b border-white/10 bg-[#070911] p-3 lg:col-span-5 lg:border-b-0 lg:border-r lg:p-4">
            <div className="flex w-full items-center justify-between text-[11px] text-[#94A3B8]">
              <div className="flex items-center gap-1.5">
                {(['9:16', '16:9', '1:1'] as AspectRatio[]).map((ar) => (
                  <button
                    key={ar}
                    type="button"
                    onClick={() => setAspectRatio(ar)}
                    className={`rounded-lg px-2 py-1 font-mono text-[10px] font-bold transition ${
                      aspectRatio === ar
                        ? 'bg-violet-600 text-white'
                        : 'border border-white/10 bg-white/[0.04] text-[#CBD5E1]'
                    }`}
                  >
                    {ar}
                  </button>
                ))}
              </div>
              <span className="rounded bg-white/[0.06] px-2 py-0.5 font-mono text-[10px] text-white">
                {previewTime.toFixed(1)}s / {duration}s
              </span>
            </div>

            <div className="relative flex flex-1 w-full items-center justify-center overflow-hidden py-1">
              <canvas
                ref={canvasRef}
                width={canvasDims.w}
                height={canvasDims.h}
                className={`rounded-xl border border-white/15 bg-black shadow-2xl ${
                  aspectRatio === '9:16'
                    ? 'max-h-[30vh] lg:max-h-[60vh] w-auto'
                    : aspectRatio === '1:1'
                    ? 'max-h-[28vh] lg:max-h-[54vh] w-auto'
                    : 'max-h-[26vh] lg:max-h-[48vh] w-full max-w-md'
                }`}
              />
            </div>

            <div className="flex w-full flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPlaying((p) => !p)}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
                >
                  {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  {playing ? 'Pause' : 'Play'}
                </button>
                <button
                  type="button"
                  onClick={toggleAudioPreview}
                  className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold ${
                    audioPreviewing
                      ? 'bg-emerald-400 text-[#041310]'
                      : 'border border-emerald-400/35 bg-emerald-500/15 text-emerald-100'
                  }`}
                >
                  <Music className="h-3.5 w-3.5" />
                  {audioPreviewing ? 'Stop Music' : 'Play Song'}
                </button>
              </div>
              <span className="truncate text-[10px] text-cyan-200">
                {customAudioFile && customAudioRightsOk
                  ? `Local: ${customAudioFile.name}`
                  : `🎵 ${selectedTrack?.title || 'Track'} (${musicLanguage})`}
              </span>
            </div>
          </div>

          {/* Controls Panel */}
          <div className="flex flex-1 flex-col overflow-hidden lg:col-span-7">
            {/* Tabs */}
            <div className="flex gap-1 overflow-x-auto border-b border-white/10 bg-[#101322] px-3 py-2 vision-subtle-scroll">
              {(
                [
                  { id: 'media' as const, label: 'Media & Trim', icon: ImagePlus },
                  { id: 'text' as const, label: 'Text & Emoji', icon: Type },
                  { id: 'effects' as const, label: 'FX & Speed', icon: Sliders },
                  { id: 'music' as const, label: 'Music & Sync', icon: Music },
                  { id: 'publish' as const, label: 'Save & Export', icon: Download },
                ] as const
              ).map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-1.5 text-[11px] font-bold transition ${
                      tab === t.id
                        ? 'bg-violet-600 text-white shadow'
                        : 'border border-white/10 bg-white/[0.03] text-[#CBD5E1] hover:bg-white/[0.08]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {t.label}
                  </button>
                );
              })}
            </div>

            {/* Tab Content */}
            <div className="flex-1 space-y-4 overflow-y-auto p-4 text-xs">
              {tab === 'media' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-bold text-white">Photo & Video Clips ({clips.length}/{slotCount})</h3>
                      <p className="text-[11px] text-[#94A3B8]">
                        Clips stay private on your device for preview & 720p/1080p export.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => fileAddRef.current?.click()}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl bg-violet-600 px-3 py-1.5 font-bold text-white hover:bg-violet-500"
                    >
                      <Upload className="h-3.5 w-3.5" /> Upload Photos / Videos
                    </button>
                  </div>

                  {clips.length === 0 ? (
                    <button
                      type="button"
                      onClick={() => fileAddRef.current?.click()}
                      className="flex w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-violet-400/40 bg-violet-500/5 p-6 text-center hover:bg-violet-500/10"
                    >
                      <ImagePlus className="h-8 w-8 text-violet-300" />
                      <span className="font-semibold text-white">Tap to add multiple photos or video clips</span>
                      <span className="text-[11px] text-[#94A3B8]">Supports JPG, PNG, WebP, MP4, MOV, WebM</span>
                    </button>
                  ) : (
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                      {clips.map((clip, idx) => (
                        <div key={clip.id} className="overflow-hidden rounded-xl border border-white/10 bg-[#121629]">
                          <div className="relative aspect-[4/3] w-full bg-black">
                            {clip.type === 'video' ? (
                              <video src={clip.url} muted playsInline className="h-full w-full object-cover" />
                            ) : (
                              <img src={clip.url} alt={clip.name} className="h-full w-full object-cover" />
                            )}
                            <span className="absolute left-1.5 top-1.5 rounded bg-black/75 px-1.5 py-0.5 text-[9px] font-bold text-white">
                              Slot #{idx + 1} · {clip.type}
                            </span>
                          </div>
                          <div className="flex items-center gap-1 p-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setReplaceIndex(idx);
                                fileReplaceRef.current?.click();
                              }}
                              className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-sky-500/20 px-2 py-1 text-[10px] font-semibold text-sky-200 hover:bg-sky-500/30"
                            >
                              <RefreshCw className="h-3 w-3" /> Replace
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveClip(idx)}
                              className="rounded-lg bg-rose-500/20 p-1 text-rose-200 hover:bg-rose-500/30"
                              aria-label={`Remove slot ${idx + 1}`}
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      ))}
                      {clips.length < 12 && (
                        <button
                          type="button"
                          onClick={() => fileAddRef.current?.click()}
                          className="flex min-h-[110px] flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-white/20 bg-white/[0.03] text-[#CBD5E1] hover:border-violet-400"
                        >
                          <Plus className="h-5 w-5" />
                          <span className="text-[10.5px] font-semibold">Add Clip</span>
                        </button>
                      )}
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-3 rounded-xl border border-white/10 bg-[#121629] p-3 sm:grid-cols-2">
                    <label className="space-y-1 text-[#CBD5E1]">
                      <div className="flex justify-between">
                        <span>Total Duration</span>
                        <span className="font-mono text-white">{duration}s</span>
                      </div>
                      <input
                        type="range"
                        min={3}
                        max={45}
                        value={duration}
                        onChange={(e) => setDuration(Number(e.target.value))}
                        className="w-full accent-violet-500"
                      />
                    </label>

                    <label className="space-y-1 text-[#CBD5E1]">
                      <div className="flex justify-between">
                        <span>Photo Slots for Users</span>
                        <span className="font-mono text-white">{slotCount}</span>
                      </div>
                      <input
                        type="range"
                        min={1}
                        max={12}
                        value={slotCount}
                        onChange={(e) => setSlotCount(Number(e.target.value))}
                        className="w-full accent-violet-500"
                      />
                    </label>

                    <label className="space-y-1 text-[#CBD5E1]">
                      <div className="flex justify-between">
                        <span className="inline-flex items-center gap-1"><Scissors className="h-3 w-3" /> Trim Start</span>
                        <span className="font-mono text-white">{trimStart.toFixed(1)}s</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={Math.max(0, duration - 1)}
                        step={0.5}
                        value={trimStart}
                        onChange={(e) => setTrimStart(Number(e.target.value))}
                        className="w-full accent-emerald-500"
                      />
                    </label>

                    <label className="space-y-1 text-[#CBD5E1]">
                      <div className="flex justify-between">
                        <span className="inline-flex items-center gap-1"><Scissors className="h-3 w-3" /> Trim End</span>
                        <span className="font-mono text-white">{trimEnd.toFixed(1)}s</span>
                      </div>
                      <input
                        type="range"
                        min={Math.min(duration, trimStart + 1)}
                        max={duration}
                        step={0.5}
                        value={trimEnd}
                        onChange={(e) => setTrimEnd(Number(e.target.value))}
                        className="w-full accent-emerald-500"
                      />
                    </label>

                    <label className="space-y-1 text-[#CBD5E1] sm:col-span-2">
                      <div className="flex justify-between">
                        <span>Crop / Zoom</span>
                        <span className="font-mono text-white">{cropZoom.toFixed(2)}x</span>
                      </div>
                      <input
                        type="range"
                        min={1}
                        max={2.2}
                        step={0.05}
                        value={cropZoom}
                        onChange={(e) => setCropZoom(Number(e.target.value))}
                        className="w-full accent-sky-500"
                      />
                    </label>
                  </div>
                </div>
              )}

              {tab === 'text' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="space-y-1 text-[#CBD5E1]">
                      <span>Headline Text</span>
                      <input
                        value={headline}
                        onChange={(e) => setHeadline(e.target.value)}
                        maxLength={120}
                        placeholder="Enter bold headline..."
                        className="w-full rounded-xl border border-white/10 bg-[#0B0D16] px-3 py-2 text-white outline-none focus:border-violet-400"
                      />
                    </label>
                    <label className="space-y-1 text-[#CBD5E1]">
                      <span>Subtitle / Caption</span>
                      <input
                        value={subtitle}
                        onChange={(e) => setSubtitle(e.target.value)}
                        maxLength={160}
                        placeholder="Add subtitle..."
                        className="w-full rounded-xl border border-white/10 bg-[#0B0D16] px-3 py-2 text-white outline-none focus:border-violet-400"
                      />
                    </label>
                  </div>

                  <div className="space-y-1.5">
                    <span className="text-[#CBD5E1]">Emoji Sticker</span>
                    <div className="flex flex-wrap gap-1.5">
                      {EMOJI_CHOICES.map((em) => (
                        <button
                          key={em || 'none'}
                          type="button"
                          onClick={() => setEmojiSticker(em)}
                          className={`flex h-9 min-w-[36px] items-center justify-center rounded-xl px-2 text-sm transition ${
                            emojiSticker === em
                              ? 'bg-violet-600 text-white ring-2 ring-violet-300'
                              : 'border border-white/10 bg-[#121629] text-[#CBD5E1] hover:bg-white/10'
                          }`}
                        >
                          {em || 'Off'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="space-y-1 text-[#CBD5E1]">
                      <span>Text Style</span>
                      <select
                        value={textTemplate}
                        onChange={(e) => setTextTemplate(e.target.value as TextTemplate)}
                        className="w-full rounded-xl border border-white/10 bg-[#0B0D16] px-3 py-2 text-white outline-none focus:border-violet-400"
                      >
                        {TEXT_STYLES.map((s) => (
                          <option key={s.id} value={s.id}>{s.label}</option>
                        ))}
                      </select>
                    </label>
                    <label className="space-y-1 text-[#CBD5E1]">
                      <span>Text Animation</span>
                      <select
                        value={textAnimation}
                        onChange={(e) => setTextAnimation(e.target.value as TextAnimation)}
                        className="w-full rounded-xl border border-white/10 bg-[#0B0D16] px-3 py-2 text-white outline-none focus:border-violet-400"
                      >
                        {TEXT_ANIMS.map((a) => (
                          <option key={a.id} value={a.id}>{a.label}</option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <div className="space-y-2 rounded-xl border border-white/10 bg-[#121629] p-3">
                    <span className="font-semibold text-white">Background Color Themes</span>
                    <div className="flex flex-wrap gap-1.5">
                      {GRADIENT_PRESETS.map((p) => (
                        <button
                          key={p.label}
                          type="button"
                          onClick={() => {
                            setGradientFrom(p.from);
                            setGradientTo(p.to);
                            setAccentColor(p.accent);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-black/30 px-2.5 py-1 text-[10.5px] text-white hover:border-violet-400"
                        >
                          <span
                            className="h-3 w-3 rounded-full"
                            style={{ background: `linear-gradient(135deg, ${p.from}, ${p.accent})` }}
                          />
                          {p.label}
                        </button>
                      ))}
                    </div>
                    <div className="flex flex-wrap items-center gap-4 pt-1 text-[#CBD5E1]">
                      <label className="flex items-center gap-2">
                        Color 1 <input type="color" value={gradientFrom} onChange={(e) => setGradientFrom(e.target.value)} className="h-7 w-9 rounded bg-transparent" />
                      </label>
                      <label className="flex items-center gap-2">
                        Color 2 <input type="color" value={gradientTo} onChange={(e) => setGradientTo(e.target.value)} className="h-7 w-9 rounded bg-transparent" />
                      </label>
                      <label className="flex items-center gap-2">
                        Accent <input type="color" value={accentColor} onChange={(e) => setAccentColor(e.target.value)} className="h-7 w-9 rounded bg-transparent" />
                      </label>
                    </div>
                  </div>
                </div>
              )}

              {tab === 'effects' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="space-y-1 text-[#CBD5E1]">
                      <span>Transition</span>
                      <select
                        value={transition}
                        onChange={(e) => setTransition(e.target.value as TransitionType)}
                        className="w-full rounded-xl border border-white/10 bg-[#0B0D16] px-3 py-2 text-white outline-none focus:border-violet-400"
                      >
                        {TRANSITION_OPTIONS.map((tr) => (
                          <option key={tr.id} value={tr.id}>{tr.label}</option>
                        ))}
                      </select>
                    </label>
                    <label className="space-y-1 text-[#CBD5E1]">
                      <span>Filter / Color LUT</span>
                      <select
                        value={lut}
                        onChange={(e) => setLut(e.target.value as LutPreset)}
                        className="w-full rounded-xl border border-white/10 bg-[#0B0D16] px-3 py-2 text-white outline-none focus:border-violet-400"
                      >
                        {LUT_OPTIONS.map((l) => (
                          <option key={l.id} value={l.id}>{l.label}</option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <div className="space-y-1.5">
                    <span className="text-[#CBD5E1]">Video Effect Preset</span>
                    <div className="grid grid-cols-3 gap-2">
                      {EFFECT_PRESETS.map((ef) => (
                        <button
                          key={ef.id}
                          type="button"
                          onClick={() => setEffectPreset(ef.id)}
                          className={`rounded-xl px-2.5 py-2 text-[11px] font-bold transition ${
                            effectPreset === ef.id
                              ? 'bg-violet-600 text-white'
                              : 'border border-white/10 bg-[#121629] text-[#CBD5E1] hover:bg-white/10'
                          }`}
                        >
                          {ef.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-3 rounded-xl border border-white/10 bg-[#121629] p-3">
                    <span className="font-semibold text-white">Video Speed Control</span>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { id: 'normal' as const, label: 'Normal' },
                          { id: 'slowmo' as const, label: 'Slow Motion' },
                          { id: 'speed_ramp' as const, label: 'Speed Ramp' },
                        ] as const
                      ).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            setSpeedMode(m.id);
                            if (m.id === 'slowmo') setSpeedFactor(0.6);
                            else if (m.id === 'normal') setSpeedFactor(1);
                          }}
                          className={`rounded-xl px-2 py-2 text-[11px] font-bold ${
                            speedMode === m.id
                              ? 'bg-emerald-500 text-[#041310]'
                              : 'border border-white/10 bg-black/30 text-[#CBD5E1]'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                    <label className="block space-y-1 text-[#CBD5E1]">
                      <div className="flex justify-between">
                        <span>Playback Speed</span>
                        <span className="font-mono text-white">{speedFactor.toFixed(2)}x</span>
                      </div>
                      <input
                        type="range"
                        min={0.5}
                        max={2}
                        step={0.1}
                        value={speedFactor}
                        onChange={(e) => setSpeedFactor(Number(e.target.value))}
                        className="w-full accent-emerald-500"
                      />
                    </label>
                  </div>
                </div>
              )}

              {tab === 'music' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="space-y-1 text-[#CBD5E1]">
                      <span>Music Language</span>
                      <select
                        value={musicLanguage}
                        onChange={(e) => handleLanguageChange(e.target.value)}
                        className="w-full rounded-xl border border-white/10 bg-[#0B0D16] px-3 py-2 text-white outline-none focus:border-violet-400"
                      >
                        {MUSIC_LANGUAGES.map((lang) => (
                          <option key={lang} value={lang}>{lang}</option>
                        ))}
                      </select>
                    </label>
                    <label className="space-y-1 text-[#CBD5E1]">
                      <span>Authorized Royalty-Free Song</span>
                      <select
                        value={selectedTrack?.id || assignedMusicId}
                        onChange={(e) => {
                          const id = e.target.value;
                          setAssignedMusicId(id);
                          const tr = effectiveTracks.find((x) => x.id === id);
                          if (tr) setBpm(tr.bpm);
                          stopAudioPreview();
                        }}
                        className="w-full rounded-xl border border-white/10 bg-[#0B0D16] px-3 py-2 text-white outline-none focus:border-violet-400"
                      >
                        {effectiveTracks.map((tr) => (
                          <option key={tr.id} value={tr.id}>
                            {tr.title} · {tr.bpm} BPM
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <div className="grid grid-cols-1 gap-3 rounded-xl border border-white/10 bg-[#121629] p-3 sm:grid-cols-2">
                    <label className="flex items-center gap-2 text-white sm:col-span-2">
                      <input
                        type="checkbox"
                        checked={beatSync}
                        onChange={(e) => setBeatSync(e.target.checked)}
                        className="h-4 w-4 accent-emerald-500"
                      />
                      <span className="font-semibold">Beat Sync (cut clips automatically on beat drops)</span>
                    </label>
                    <label className="space-y-1 text-[#CBD5E1]">
                      <div className="flex justify-between">
                        <span>Beat Tempo (BPM)</span>
                        <span className="font-mono text-white">{bpm}</span>
                      </div>
                      <input
                        type="range"
                        min={60}
                        max={180}
                        value={bpm}
                        onChange={(e) => setBpm(Number(e.target.value))}
                        className="w-full accent-cyan-400"
                      />
                    </label>
                    <label className="space-y-1 text-[#CBD5E1]">
                      <div className="flex justify-between">
                        <span>Music Start Offset</span>
                        <span className="font-mono text-white">{musicOffsetSec.toFixed(1)}s</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={30}
                        step={0.5}
                        value={musicOffsetSec}
                        onChange={(e) => setMusicOffsetSec(Number(e.target.value))}
                        className="w-full accent-cyan-400"
                      />
                    </label>
                  </div>

                  <div className="space-y-2 rounded-xl border border-amber-400/30 bg-amber-500/10 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="font-bold text-amber-100">Upload Your Own Licensed Audio (Private Only)</h4>
                        <p className="text-[10.5px] text-amber-100/80">
                          For local preview & export only. Unauthorized copyrighted songs are never allowed in Public templates.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => audioUploadRef.current?.click()}
                        className="inline-flex items-center gap-1 rounded-lg bg-amber-400 px-2.5 py-1.5 text-[11px] font-bold text-black hover:bg-amber-300"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        {customAudioFile ? 'Change Audio' : 'Upload MP3/WAV'}
                      </button>
                    </div>
                    {customAudioFile && (
                      <div className="space-y-2 rounded-lg bg-black/30 p-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate font-semibold text-white">🎵 {customAudioFile.name}</span>
                          <button
                            type="button"
                            onClick={() => {
                              if (customAudioFile.url.startsWith('blob:')) URL.revokeObjectURL(customAudioFile.url);
                              setCustomAudioFile(null);
                              setCustomAudioRightsOk(false);
                              stopAudioPreview();
                            }}
                            className="text-rose-300 hover:text-rose-200"
                          >
                            Remove
                          </button>
                        </div>
                        <label className="flex items-start gap-2 text-[11px] text-amber-100">
                          <input
                            type="checkbox"
                            checked={customAudioRightsOk}
                            onChange={(e) => setCustomAudioRightsOk(e.target.checked)}
                            className="mt-0.5 h-3.5 w-3.5 accent-emerald-400"
                          />
                          I confirm I own or hold a valid license for this audio file.
                        </label>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {tab === 'publish' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="space-y-1 text-[#CBD5E1]">
                      <span>Template Name *</span>
                      <input
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        maxLength={120}
                        placeholder="e.g. Royal Bhojpuri Beat Edit"
                        className="w-full rounded-xl border border-white/10 bg-[#0B0D16] px-3 py-2 text-white outline-none focus:border-violet-400"
                      />
                    </label>
                    <label className="space-y-1 text-[#CBD5E1]">
                      <span>Creator Name</span>
                      <input
                        value={creatorName}
                        onChange={(e) => setCreatorName(e.target.value)}
                        maxLength={80}
                        placeholder="Your name"
                        className="w-full rounded-xl border border-white/10 bg-[#0B0D16] px-3 py-2 text-white outline-none focus:border-violet-400"
                      />
                    </label>
                    <label className="space-y-1 text-[#CBD5E1]">
                      <span>Category</span>
                      <select
                        value={category}
                        onChange={(e) => setCategory(e.target.value as TemplateCategory)}
                        className="w-full rounded-xl border border-white/10 bg-[#0B0D16] px-3 py-2 text-white outline-none focus:border-violet-400"
                      >
                        {TEMPLATE_CATEGORIES.map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </label>
                    <label className="space-y-1 text-[#CBD5E1]">
                      <span>Mood / Style Tag</span>
                      <input
                        value={subcategory}
                        onChange={(e) => setSubcategory(e.target.value)}
                        maxLength={60}
                        placeholder="e.g. Attitude, Romantic, Beat Sync"
                        className="w-full rounded-xl border border-white/10 bg-[#0B0D16] px-3 py-2 text-white outline-none focus:border-violet-400"
                      />
                    </label>
                    <label className="space-y-1 text-[#CBD5E1] sm:col-span-2">
                      <span>Description (Optional)</span>
                      <textarea
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        maxLength={400}
                        rows={2}
                        placeholder="Describe transitions, vibe, or best clips to use..."
                        className="w-full rounded-xl border border-white/10 bg-[#0B0D16] px-3 py-2 text-white outline-none focus:border-violet-400"
                      />
                    </label>
                  </div>

                  {/* Private / Public Toggle */}
                  <div className="space-y-2 rounded-xl border border-white/10 bg-[#121629] p-3">
                    <span className="font-bold text-white">Template Visibility</span>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setVisibility('private')}
                        className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-bold transition ${
                          visibility === 'private'
                            ? 'bg-slate-600 text-white ring-2 ring-slate-300'
                            : 'border border-white/10 bg-black/30 text-[#CBD5E1]'
                        }`}
                      >
                        <Lock className="h-3.5 w-3.5" /> Private (Only Me)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (customAudioFile) {
                            onNotify({
                              title: 'Remove custom MP3 to publish publicly',
                              message: 'Public templates only share authorized royalty-free library music.',
                              kind: 'warning',
                            });
                            return;
                          }
                          setVisibility('public');
                        }}
                        className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-bold transition ${
                          visibility === 'public'
                            ? 'bg-emerald-500 text-[#041310] ring-2 ring-emerald-200'
                            : 'border border-white/10 bg-black/30 text-[#CBD5E1]'
                        }`}
                      >
                        <Globe className="h-3.5 w-3.5" /> Public (Community)
                      </button>
                    </div>
                    <label className="flex items-start gap-2 pt-1 text-[11px] text-[#CBD5E1]">
                      <input
                        type="checkbox"
                        checked={musicLicensedConfirmed}
                        onChange={(e) => setMusicLicensedConfirmed(e.target.checked)}
                        className="mt-0.5 h-3.5 w-3.5 accent-emerald-400"
                      />
                      I confirm this template uses authorized/licensed music only (no unauthorized copyrighted songs).
                    </label>
                  </div>

                  {/* Real 720p / 1080p Video Export */}
                  <div className="space-y-3 rounded-xl border border-cyan-400/30 bg-cyan-500/10 p-3">
                    <div>
                      <h4 className="font-bold text-cyan-100">Export Video (With Music, Effects & Transitions)</h4>
                      <p className="text-[10.5px] text-cyan-100/75">
                        Renders real {aspectRatio} video directly in your browser using your uploaded clips & audio.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={exporting}
                        onClick={() => handleExport('720p')}
                        className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-sky-500 px-3 py-2 text-xs font-bold text-[#041310] hover:bg-sky-400 disabled:opacity-60"
                      >
                        <Download className="h-3.5 w-3.5" /> Export 720p HD
                      </button>
                      <button
                        type="button"
                        disabled={exporting}
                        onClick={() => handleExport('1080p')}
                        className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 px-3 py-2 text-xs font-bold text-[#041310] hover:brightness-110 disabled:opacity-60"
                      >
                        <Download className="h-3.5 w-3.5" /> Export 1080p FHD
                      </button>
                    </div>

                    {exporting && (
                      <div className="space-y-1.5">
                        <div className="flex justify-between text-[11px] font-semibold text-white">
                          <span>Rendering {exportRes.toUpperCase()} video...</span>
                          <span>{exportPct}%</span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-black/50">
                          <div
                            className="h-full bg-gradient-to-r from-emerald-400 to-cyan-400 transition-all"
                            style={{ width: `${Math.max(4, exportPct)}%` }}
                          />
                        </div>
                      </div>
                    )}

                    {exportResult && !exporting && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3 py-2 text-xs text-emerald-100">
                        <span className="inline-flex items-center gap-1.5 font-semibold">
                          <CheckCircle2 className="h-4 w-4 text-emerald-300" />
                          {exportResult.fileName} ({exportResult.width}×{exportResult.height})
                        </span>
                        <a
                          href={exportResult.url}
                          download={exportResult.fileName}
                          className="rounded-lg bg-emerald-400 px-3 py-1 text-[11px] font-bold text-[#041310] hover:bg-emerald-300"
                        >
                          Download
                        </a>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

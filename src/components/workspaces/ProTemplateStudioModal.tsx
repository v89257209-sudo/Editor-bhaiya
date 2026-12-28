import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ClipboardPaste,
  Copy,
  Download,
  Eye,
  EyeOff,
  Film,
  Globe,
  ImagePlus,
  KeyRound,
  Layers,
  Link2,
  Loader2,
  Lock,
  Maximize2,
  Minimize2,
  Move,
  Music,
  Pause,
  Play,
  Plus,
  Redo2,
  Save,
  Scissors,
  Sliders,
  Sparkles,
  Trash2,
  Type,
  Undo2,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import type {
  AspectRatio,
  EasingType,
  LutPreset,
  MaskShape,
  ProEditorProject,
  TextAnimation,
  TextTemplate,
  TransitionType,
} from '../pro-editor/types';
import {
  TEMPLATE_CATEGORIES,
  type ExportResOption,
  type SpeedMode,
  type TemplateCategory,
} from '../../data/templateLibrary';
import { getAllAvailableMusicTracks, resolveTrackAudioUrl } from '../../data/smartMusicLibrary';
import { unlockAudioNow } from '../../lib/templateAudioEngine';
import {
  AI_EXAMPLE_PROMPTS,
  ASSET_STICKERS,
  createDefaultStudioDraft,
  evaluateKeyframes,
  exportProStudioVideo,
  extractAudioWaveform,
  FONT_CHOICES,
  generateBeatMarkers,
  renderProStudioFrame,
  studioDraftToProEditorProject,
  TEMPLATE_STYLE_PRESETS_20,
  type StudioEffectStack,
  type StudioKeyframe,
  type StudioLayer,
  type StudioLayerType,
  type StudioMotionPreset,
  type StudioProjectDraft,
} from '../../lib/proStudioEngine';
import {
  saveUserTemplate,
  upsertLocalCreatedTemplate,
  type SaveUserTemplateInput,
  type UserTemplateDoc,
} from '../../lib/userTemplateStore';
import type { ConnectedMusicTrack } from './MusicAppConnectModal';

interface ProTemplateStudioModalProps {
  open: boolean;
  onClose: () => void;
  userId?: string | null;
  userDisplayName?: string;
  onRequireSignIn?: () => Promise<void>;
  onOpenMusicApps: () => void;
  externalMusicTrack?: ConnectedMusicTrack | null;
  onConsumeExternalTrack?: () => void;
  onSaved: (saved: UserTemplateDoc, isCloud: boolean) => void;
  onOpenInProEditor: (project: ProEditorProject) => void;
  onNotify: (msg: { title: string; message?: string; kind: 'info' | 'success' | 'warning' }) => void;
}

type StudioTab = 'ai' | 'media' | 'motion' | 'fx' | 'text' | 'music';

const AUTO_SAVE_KEY = 'vision_pro_template_studio_draft_v1';

const MOTION_PRESETS: Array<{ id: StudioMotionPreset; label: string }> = [
  { id: 'none', label: 'Static' },
  { id: 'zoom_in', label: 'Zoom In' },
  { id: 'zoom_out', label: 'Zoom Out' },
  { id: 'pan_left', label: 'Pan Left' },
  { id: 'pan_right', label: 'Pan Right' },
  { id: 'pan_up', label: 'Pan Up' },
  { id: 'pan_down', label: 'Pan Down' },
  { id: 'rotate', label: 'Rotate' },
  { id: 'shake', label: 'Shake' },
  { id: 'bounce', label: 'Bounce' },
  { id: 'parallax', label: 'Parallax' },
  { id: 'tilt_3d', label: '3D Tilt' },
  { id: 'orbit_3d', label: '3D Orbit' },
];

const FX_SLIDERS: Array<{ key: keyof StudioEffectStack; label: string }> = [
  { key: 'cinematic', label: 'Cinematic Bars' },
  { key: 'glow', label: 'Neon / Glow' },
  { key: 'glitch', label: 'Glitch' },
  { key: 'rgbSplit', label: 'RGB Split' },
  { key: 'blur', label: 'Blur / Soft' },
  { key: 'vhs', label: 'VHS Retro' },
  { key: 'filmGrain', label: 'Film Grain' },
  { key: 'lightLeak', label: 'Light Leak' },
  { key: 'vignette', label: 'Vignette' },
  { key: 'shake', label: 'Camera Shake' },
  { key: 'particles', label: 'Particles' },
  { key: 'depth3D', label: '3D Depth Rings' },
];

export function ProTemplateStudioModal({
  open,
  onClose,
  userId,
  userDisplayName,
  onRequireSignIn,
  onOpenMusicApps,
  externalMusicTrack,
  onConsumeExternalTrack,
  onSaved,
  onOpenInProEditor,
  onNotify,
}: ProTemplateStudioModalProps) {
  const [draft, setDraft] = useState<StudioProjectDraft>(() => {
    try {
      const raw = localStorage.getItem(AUTO_SAVE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as StudioProjectDraft;
        if (parsed && Array.isArray(parsed.layers) && parsed.duration >= 3) {
          return parsed;
        }
      }
    } catch {
      // ignore corrupted draft
    }
    return createDefaultStudioDraft(userDisplayName || 'Creator');
  });

  const [historyPast, setHistoryPast] = useState<StudioProjectDraft[]>([]);
  const [historyFuture, setHistoryFuture] = useState<StudioProjectDraft[]>([]);
  const [selectedLayerIds, setSelectedLayerIds] = useState<string[]>(() =>
    draft.layers[0] ? [draft.layers[0].id] : []
  );
  const [clipboardLayer, setClipboardLayer] = useState<StudioLayer | null>(null);

  const [tab, setTab] = useState<StudioTab>('ai');
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiGenerating, setAiGenerating] = useState(false);

  const [playing, setPlaying] = useState(false);
  const [playhead, setPlayhead] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const [timelineZoom, setTimelineZoom] = useState(1);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [waveform, setWaveform] = useState<number[]>([]);

  const [musicPreviewing, setMusicPreviewing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportRes, setExportRes] = useState<ExportResOption>('1080p');
  const [exportPct, setExportPct] = useState(0);
  const [exportOut, setExportOut] = useState<{ url: string; fileName: string; width: number; height: number } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const mediaMapRef = useRef<Map<string, HTMLImageElement | HTMLVideoElement>>(new Map());
  const addMediaInputRef = useRef<HTMLInputElement | null>(null);
  const replaceMediaInputRef = useRef<HTMLInputElement | null>(null);
  const licensedAudioRef = useRef<HTMLInputElement | null>(null);
  const exportAbortRef = useRef<AbortController | null>(null);

  const allLibraryTracks = useMemo(
    () => getAllAvailableMusicTracks().filter((t) => !t.isUserCustom),
    []
  );

  const filteredTracks = useMemo(() => {
    const matched = allLibraryTracks.filter(
      (t) => (t.language || '').toLowerCase() === draft.musicLanguage.toLowerCase()
    );
    return matched.length > 0 ? matched : allLibraryTracks;
  }, [allLibraryTracks, draft.musicLanguage]);

  const beatMarkers = useMemo(
    () => generateBeatMarkers(draft.duration, draft.bpm),
    [draft.duration, draft.bpm]
  );

  const primaryLayerId = selectedLayerIds[0] || draft.layers[0]?.id || '';
  const selectedLayer = useMemo(
    () => draft.layers.find((l) => l.id === primaryLayerId) || null,
    [draft.layers, primaryLayerId]
  );

  // Undo-safe mutator
  const commitDraft = (updater: (prev: StudioProjectDraft) => StudioProjectDraft) => {
    setDraft((prev) => {
      const next = { ...updater(prev), updatedAt: Date.now() };
      setHistoryPast((p) => [...p.slice(-24), prev]);
      setHistoryFuture([]);
      return next;
    });
  };

  const handleUndo = () => {
    if (historyPast.length === 0) return;
    const prev = historyPast[historyPast.length - 1];
    setHistoryPast((p) => p.slice(0, -1));
    setHistoryFuture((f) => [draft, ...f.slice(0, 24)]);
    setDraft(prev);
  };

  const handleRedo = () => {
    if (historyFuture.length === 0) return;
    const next = historyFuture[0];
    setHistoryFuture((f) => f.slice(1));
    setHistoryPast((p) => [...p.slice(-24), draft]);
    setDraft(next);
  };

  // Auto-save draft locally (strip transient blob URLs before serializing)
  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => {
      try {
        const clean: StudioProjectDraft = {
          ...draft,
          customMusicUrl: draft.customMusicUrl?.startsWith('blob:') ? undefined : draft.customMusicUrl,
          layers: draft.layers.map((l) => ({
            ...l,
            mediaUrl: l.mediaUrl?.startsWith('blob:') ? undefined : l.mediaUrl,
          })),
        };
        localStorage.setItem(AUTO_SAVE_KEY, JSON.stringify(clean));
      } catch {
        // ignore quota
      }
    }, 800);
    return () => window.clearTimeout(t);
  }, [draft, open]);

  // Apply external track sent from Music App Connect modal
  useEffect(() => {
    if (!open || !externalMusicTrack) return;
    commitDraft((prev) => ({
      ...prev,
      musicLabel: `${externalMusicTrack.title} — ${externalMusicTrack.artist}`,
      bpm: externalMusicTrack.bpm || prev.bpm,
      customMusicUrl: externalMusicTrack.localAudioUrl || externalMusicTrack.previewUrl || undefined,
      customMusicName: externalMusicTrack.title,
      customMusicExportAllowed: externalMusicTrack.exportAllowed,
      musicOffsetSec: 0,
    }));
    onConsumeExternalTrack?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, externalMusicTrack]);

  // Extract real waveform for active audio track
  useEffect(() => {
    if (!open) return;
    const audioUrl = draft.customMusicUrl || resolveTrackAudioUrl(draft.assignedMusicId);
    if (!audioUrl) {
      setWaveform([]);
      return;
    }
    let alive = true;
    void extractAudioWaveform(audioUrl, 84).then((peaks) => {
      if (alive) setWaveform(peaks);
    });
    return () => {
      alive = false;
    };
  }, [open, draft.assignedMusicId, draft.customMusicUrl]);

  // Maintain DOM elements for media layers
  useEffect(() => {
    const map = mediaMapRef.current;
    const ids = new Set(draft.layers.map((l) => l.id));
    for (const [id, el] of map.entries()) {
      if (!ids.has(id)) {
        if (el instanceof HTMLVideoElement) {
          el.pause();
          el.src = '';
        }
        map.delete(id);
      }
    }
    for (const lyr of draft.layers) {
      if (!lyr.mediaUrl) continue;
      const cur = map.get(lyr.id);
      if (cur && cur.src === lyr.mediaUrl) continue;
      if (lyr.type === 'video') {
        const vid = document.createElement('video');
        vid.src = lyr.mediaUrl;
        vid.loop = true;
        vid.muted = true;
        vid.playsInline = true;
        vid.play().catch(() => {});
        map.set(lyr.id, vid);
      } else {
        const img = new Image();
        img.src = lyr.mediaUrl;
        map.set(lyr.id, img);
      }
    }
  }, [draft.layers]);

  // Real-time preview canvas loop
  const canvasDims = useMemo(() => {
    if (draft.aspectRatio === '9:16') return { w: 360, h: 640 };
    if (draft.aspectRatio === '1:1') return { w: 480, h: 480 };
    return { w: 640, h: 360 };
  }, [draft.aspectRatio]);

  useEffect(() => {
    if (!open) return;
    let raf = 0;
    let last = performance.now();
    let localT = playhead;

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (playing) {
        localT = (localT + dt * (draft.speedFactor || 1)) % Math.max(2, draft.duration);
        setPlayhead(localT);
      }
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          renderProStudioFrame(ctx, canvas.width, canvas.height, draft, playing ? localT : playhead, mediaMapRef.current);
        }
      }
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [open, playing, playhead, draft]);

  // Keyboard shortcuts
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) return;
      if (e.code === 'Space') {
        e.preventDefault();
        setPlaying((p) => !p);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      } else if (e.key.toLowerCase() === 's' && !e.metaKey && !e.ctrlKey && selectedLayer) {
        handleSplitLayer(selectedLayer.id);
      } else if (e.key === 'Delete' && selectedLayer) {
        handleDeleteLayer(selectedLayer.id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, selectedLayer, draft, historyPast, historyFuture]);

  // Clean up audio on close
  useEffect(() => {
    if (!open && audioRef.current) {
      audioRef.current.pause();
      setMusicPreviewing(false);
    }
  }, [open]);

  const stopMusicPreview = () => {
    if (audioRef.current) audioRef.current.pause();
    setMusicPreviewing(false);
  };

  const toggleMusicPreview = () => {
    unlockAudioNow();
    if (musicPreviewing) {
      stopMusicPreview();
      return;
    }
    const url = draft.customMusicUrl || resolveTrackAudioUrl(draft.assignedMusicId);
    if (!url) {
      onNotify({ title: 'No audio URL available', kind: 'warning' });
      return;
    }
    if (!audioRef.current) {
      audioRef.current = new Audio();
      audioRef.current.loop = true;
    }
    const el = audioRef.current;
    el.pause();
    el.src = url;
    el.volume = Math.max(0, Math.min(1, draft.musicVolume));
    el.currentTime = Math.max(0, draft.musicOffsetSec);
    el.play().catch(() => onNotify({ title: 'Tap again to enable audio', kind: 'warning' }));
    setMusicPreviewing(true);
  };

  // ===== AI PROMPT-TO-TEMPLATE GENERATOR =====
  const handleAiGenerate = async (promptOverride?: string) => {
    const promptText = (promptOverride ?? aiPrompt).trim();
    if (!promptText) {
      onNotify({ title: 'Write a prompt first', message: 'e.g. "एक Bhojpuri Rangdari Style Cinematic Template बनाओ"', kind: 'warning' });
      return;
    }
    setAiGenerating(true);
    try {
      const resp = await fetch('/api/templates/ai-generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: promptText }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        blueprint?: {
          name?: string;
          category?: TemplateCategory;
          subcategory?: string;
          description?: string;
          aspectRatio?: AspectRatio;
          duration?: number;
          bpm?: number;
          musicLanguage?: string;
          musicMood?: string;
          gradientFrom?: string;
          gradientTo?: string;
          accentColor?: string;
          headline?: string;
          subtitle?: string;
          emojiSticker?: string;
          textTemplate?: TextTemplate;
          textAnimation?: TextAnimation;
          transition?: TransitionType;
          transitionDuration?: number;
          lut?: LutPreset;
          motionPreset?: StudioMotionPreset;
          speedMode?: SpeedMode;
          speedFactor?: number;
          effectIntensities?: Partial<StudioEffectStack>;
          sceneHeadlines?: string[];
        };
        error?: string;
      };
      if (!resp.ok || !data.blueprint) {
        onNotify({ title: 'AI Generator Error', message: data.error || 'Could not generate template.', kind: 'warning' });
        return;
      }
      const bp = data.blueprint;
      const dur = Math.max(6, Math.min(35, Math.round(bp.duration || 12)));
      const lang = bp.musicLanguage || 'Hindi';
      const matchedTrack =
        allLibraryTracks.find((t) => (t.language || '').toLowerCase() === lang.toLowerCase()) ||
        allLibraryTracks[0];
      const accent = bp.accentColor || '#38bdf8';
      const scenes = Array.isArray(bp.sceneHeadlines) && bp.sceneHeadlines.length > 0
        ? bp.sceneHeadlines.slice(0, 4)
        : [bp.headline || 'EPIC EDIT'];
      const segDur = dur / scenes.length;

      const generatedLayers: StudioLayer[] = [
        {
          id: `lyr_bg_${Date.now()}`,
          type: 'shape',
          name: 'AI Frame',
          startTime: 0,
          duration: dur,
          zIndex: 1,
          shapeKind: 'frame',
          color: accent,
          motionPreset: bp.motionPreset || 'parallax',
          keyframes: [],
        },
        ...scenes.map((line, i) => ({
          id: `lyr_sc_${Date.now()}_${i}`,
          type: 'text' as StudioLayerType,
          name: `Scene ${i + 1}: ${line.slice(0, 14)}`,
          startTime: Number((i * segDur).toFixed(2)),
          duration: Number(Math.max(1.2, segDur).toFixed(2)),
          zIndex: 4 + i,
          text: line,
          fontFamily: FONT_CHOICES[1],
          fontSize: i === 0 ? 54 : 44,
          color: '#ffffff',
          accentColor: accent,
          strokeColor: '#000000',
          strokeWidth: 3,
          shadow3D: true,
          neonGlow: true,
          gradientText: i % 2 === 1,
          textTemplate: bp.textTemplate || 'title_card',
          textAnimation: bp.textAnimation || 'pop',
          motionPreset: bp.motionPreset || 'zoom_in',
          keyframes: [
            { id: `kf_a_${i}`, timeOffset: 0, x: 0, y: 8, scale: 0.78, rotation: 0, opacity: 0, speed: 1, volume: 1, easing: 'easeOut' as EasingType },
            { id: `kf_b_${i}`, timeOffset: Math.min(0.6, segDur * 0.3), x: 0, y: 0, scale: 1.0, rotation: 0, opacity: 1, speed: 1, volume: 1, easing: 'easeInOut' as EasingType },
          ],
        })),
        {
          id: `lyr_sub_${Date.now()}`,
          type: 'text',
          name: 'Subtitle',
          startTime: 0.5,
          duration: Math.max(1, dur - 0.8),
          zIndex: 9,
          text: bp.subtitle || 'AI Generated Template',
          fontFamily: FONT_CHOICES[0],
          fontSize: 22,
          color: '#e2e8f0',
          accentColor: accent,
          textTemplate: 'lower_third',
          textAnimation: 'slide_up',
          keyframes: [],
        },
        {
          id: `lyr_stk_${Date.now()}`,
          type: 'sticker',
          name: 'Mood Emoji',
          startTime: 0.2,
          duration: Math.max(1, dur - 0.4),
          zIndex: 10,
          text: bp.emojiSticker || '🔥',
          fontSize: 48,
          motionPreset: 'bounce',
          keyframes: [],
        },
      ];

      commitDraft((prev) => ({
        ...prev,
        id: `pro_ai_${Date.now()}`,
        name: bp.name || 'AI Custom Template',
        category: bp.category || 'Video Editing',
        subcategory: bp.subcategory || 'AI Generated',
        description: bp.description || promptText,
        aspectRatio: bp.aspectRatio || prev.aspectRatio,
        duration: dur,
        bpm: Math.max(65, Math.min(170, Math.round(bp.bpm || matchedTrack?.bpm || 118))),
        musicLanguage: lang,
        assignedMusicId: matchedTrack?.id || prev.assignedMusicId,
        musicLabel: matchedTrack?.title || 'Authorized Studio Track',
        gradientFrom: bp.gradientFrom || '#1e1b4b',
        gradientTo: bp.gradientTo || '#09090b',
        accentColor: accent,
        lut: bp.lut || 'teal_orange',
        transition: bp.transition || 'zoom_in',
        transitionDuration: Math.max(0.2, Math.min(1.5, bp.transitionDuration || 0.45)),
        speedMode: bp.speedMode || 'normal',
        speedFactor: Math.max(0.5, Math.min(2, bp.speedFactor || 1)),
        effects: {
          ...prev.effects,
          ...(bp.effectIntensities || {}),
        },
        layers: generatedLayers,
      }));
      setSelectedLayerIds(generatedLayers[1] ? [generatedLayers[1].id] : []);
      setPlayhead(0);
      setPlaying(true);
      onNotify({
        title: `AI Built: "${bp.name}"`,
        message: 'Every layer, motion, keyframe, effect & music beat is now editable!',
        kind: 'success',
      });
    } catch {
      onNotify({ title: 'Could not reach AI Template Creator', kind: 'warning' });
    } finally {
      setAiGenerating(false);
    }
  };

  const applyStylePreset = (preset: (typeof TEMPLATE_STYLE_PRESETS_20)[number]) => {
    const matched = allLibraryTracks.find((t) => (t.language || '').toLowerCase() === preset.lang.toLowerCase());
    commitDraft((prev) => ({
      ...prev,
      name: `${preset.label} Template`,
      category: preset.category,
      subcategory: preset.label,
      aspectRatio: preset.ratio,
      bpm: preset.bpm,
      musicLanguage: preset.lang,
      assignedMusicId: matched?.id || prev.assignedMusicId,
      musicLabel: matched?.title || prev.musicLabel,
      gradientFrom: preset.from,
      gradientTo: preset.to,
      accentColor: preset.accent,
      lut: preset.lut,
      transition: preset.transition,
      speedMode: preset.speedMode,
      layers: prev.layers.map((l, idx) =>
        idx === 1 && l.type === 'text'
          ? { ...l, text: preset.headline, accentColor: preset.accent, motionPreset: preset.motion }
          : idx === 2 && l.type === 'text'
          ? { ...l, text: preset.subtitle, accentColor: preset.accent }
          : l.type === 'sticker'
          ? { ...l, text: preset.sticker }
          : l
      ),
    }));
    onNotify({ title: `Applied "${preset.label}" preset`, kind: 'success' });
  };

  // ===== LAYER & KEYFRAME ACTIONS =====
  const updateLayer = (id: string, patch: Partial<StudioLayer>) => {
    commitDraft((prev) => ({
      ...prev,
      layers: prev.layers.map((l) => (l.id === id ? { ...l, ...patch } : l)),
    }));
  };

  const addLayer = (type: StudioLayerType, extra?: Partial<StudioLayer>) => {
    const newId = `lyr_${type}_${Date.now()}`;
    const newLayer: StudioLayer = {
      id: newId,
      type,
      name: extra?.name || `${type.toUpperCase()} Layer`,
      startTime: Number(Math.max(0, Math.min(draft.duration - 2, playhead)).toFixed(2)),
      duration: Math.min(4, Math.max(1.5, draft.duration - playhead)),
      zIndex: draft.layers.length + 2,
      text: type === 'text' ? 'NEW TEXT' : type === 'sticker' ? '🔥' : undefined,
      fontFamily: FONT_CHOICES[1],
      fontSize: type === 'sticker' ? 50 : 40,
      color: '#ffffff',
      accentColor: draft.accentColor,
      textTemplate: type === 'text' ? 'title_card' : undefined,
      textAnimation: type === 'text' ? 'pop' : undefined,
      motionPreset: type === 'sticker' ? 'bounce' : 'zoom_in',
      shapeKind: type === 'shape' ? 'circle' : undefined,
      keyframes: [],
      ...extra,
    };
    commitDraft((prev) => ({ ...prev, layers: [...prev.layers, newLayer] }));
    setSelectedLayerIds([newId]);
  };

  const handleDuplicateLayer = (id: string) => {
    const orig = draft.layers.find((l) => l.id === id);
    if (!orig) return;
    const copy: StudioLayer = {
      ...orig,
      id: `lyr_dup_${Date.now()}`,
      name: `${orig.name} Copy`,
      startTime: Math.min(draft.duration - 1, orig.startTime + 0.5),
      zIndex: draft.layers.length + 2,
    };
    commitDraft((prev) => ({ ...prev, layers: [...prev.layers, copy] }));
    setSelectedLayerIds([copy.id]);
  };

  const handleSplitLayer = (id: string) => {
    const orig = draft.layers.find((l) => l.id === id);
    if (!orig) return;
    if (playhead <= orig.startTime + 0.3 || playhead >= orig.startTime + orig.duration - 0.3) {
      onNotify({ title: 'Move playhead inside the layer to split', kind: 'info' });
      return;
    }
    const leftDur = Number((playhead - orig.startTime).toFixed(2));
    const rightDur = Number((orig.duration - leftDur).toFixed(2));
    const partB: StudioLayer = {
      ...orig,
      id: `lyr_spl_${Date.now()}`,
      name: `${orig.name} B`,
      startTime: Number(playhead.toFixed(2)),
      duration: rightDur,
    };
    commitDraft((prev) => ({
      ...prev,
      layers: prev.layers.flatMap((l) => (l.id === id ? [{ ...l, duration: leftDur }, partB] : [l])),
    }));
    setSelectedLayerIds([partB.id]);
    onNotify({ title: `Split "${orig.name}" at ${playhead.toFixed(1)}s`, kind: 'success' });
  };

  const handleDeleteLayer = (id: string) => {
    commitDraft((prev) => ({ ...prev, layers: prev.layers.filter((l) => l.id !== id) }));
    setSelectedLayerIds((prev) => prev.filter((x) => x !== id));
  };

  const handleAddMediaFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    Array.from(files).forEach((f, idx) => {
      const isVid = f.type.startsWith('video/');
      const isImg = f.type.startsWith('image/');
      if (!isVid && !isImg) return;
      const url = URL.createObjectURL(f);
      addLayer(isVid ? 'video' : 'image', {
        name: f.name.slice(0, 22),
        mediaUrl: url,
        mediaName: f.name,
        startTime: Number(Math.min(draft.duration - 2, idx * 2.5).toFixed(2)),
        duration: Math.min(draft.duration, 5),
        zIndex: 2 + idx,
        brightness: 100,
        contrast: 100,
        saturation: 100,
        temperature: 0,
        cropZoom: 1,
        maskShape: 'none',
      });
    });
    onNotify({ title: 'Media added to timeline!', kind: 'success' });
  };

  const handleReplaceSelectedMedia = (file: File | undefined) => {
    if (!file || !selectedLayer) return;
    const isVid = file.type.startsWith('video/');
    const isImg = file.type.startsWith('image/');
    if (!isVid && !isImg) return;
    const url = URL.createObjectURL(file);
    updateLayer(selectedLayer.id, {
      type: isVid ? 'video' : 'image',
      mediaUrl: url,
      mediaName: file.name,
      name: file.name.slice(0, 22),
    });
    onNotify({ title: 'Media replaced!', kind: 'success' });
  };

  const handleAddOrUpdateKeyframe = (easing: EasingType = 'easeInOut') => {
    if (!selectedLayer) return;
    const localT = Number(Math.max(0, Math.min(selectedLayer.duration, playhead - selectedLayer.startTime)).toFixed(2));
    const cur = evaluateKeyframes(selectedLayer, localT);
    const newKf: StudioKeyframe = {
      id: `kf_${Date.now()}`,
      timeOffset: localT,
      x: cur.x,
      y: cur.y,
      scale: cur.scale,
      rotation: cur.rotation,
      opacity: cur.opacity,
      speed: cur.speed,
      volume: cur.volume,
      easing,
    };
    const nextKfs = [...(selectedLayer.keyframes || []).filter((k) => Math.abs(k.timeOffset - localT) > 0.12), newKf]
      .sort((a, b) => a.timeOffset - b.timeOffset);
    updateLayer(selectedLayer.id, { keyframes: nextKfs });
    onNotify({ title: `Keyframe added at ${localT}s`, kind: 'success' });
  };

  const updateKeyframeField = (kfId: string, patch: Partial<StudioKeyframe>) => {
    if (!selectedLayer) return;
    updateLayer(selectedLayer.id, {
      keyframes: selectedLayer.keyframes.map((k) => (k.id === kfId ? { ...k, ...patch } : k)),
    });
  };

  // ===== SAVE TO MY TEMPLATES (FIRESTORE / LOCAL) =====
  const handleSaveTemplate = async (vis: 'private' | 'public') => {
    if (vis === 'public' && draft.customMusicUrl && !draft.customMusicExportAllowed) {
      onNotify({
        title: 'Public templates need authorized music',
        message: 'Switch back to a royalty-free library track before publishing publicly.',
        kind: 'warning',
      });
      return;
    }
    const headlineLayer = draft.layers.find((l) => l.type === 'text');
    const subLayer = draft.layers.filter((l) => l.type === 'text')[1];
    const stickerLayer = draft.layers.find((l) => l.type === 'sticker');
    const mediaCount = draft.layers.filter((l) => l.type === 'video' || l.type === 'image').length;

    const payload: SaveUserTemplateInput = {
      creatorName: draft.creatorName || userDisplayName || 'Creator',
      name: draft.name.trim() || 'Pro Studio Template',
      category: draft.category,
      subcategory: draft.subcategory.trim() || 'Pro Studio',
      description: draft.description.trim() || 'Created in PRO TEMPLATE STUDIO',
      visibility: vis,
      aspectRatio: draft.aspectRatio,
      duration: Math.max(3, Math.min(60, Math.round(draft.duration))),
      gradientFrom: draft.gradientFrom,
      gradientTo: draft.gradientTo,
      accentColor: draft.accentColor,
      headline: headlineLayer?.text || draft.name.toUpperCase(),
      subtitle: subLayer?.text || '',
      emojiSticker: stickerLayer?.text || '',
      textTemplate: headlineLayer?.textTemplate || 'title_card',
      textAnimation: headlineLayer?.textAnimation || 'pop',
      transition: draft.transition,
      lut: draft.lut,
      effectPreset: draft.effects.glitch > 20 ? 'glitch' : draft.effects.vhs > 20 ? 'vhs' : draft.effects.glow > 30 ? 'glow' : 'cinematic',
      speedMode: draft.speedMode,
      speedFactor: draft.speedFactor,
      slotCount: Math.max(1, Math.min(12, mediaCount || 3)),
      trimStart: 0,
      trimEnd: Math.max(2, Math.min(60, draft.duration)),
      cropZoom: 1,
      bpm: Math.max(60, Math.min(180, draft.bpm)),
      beatSync: draft.beatSync,
      musicLanguage: draft.musicLanguage,
      assignedMusicId: draft.assignedMusicId,
      musicOffsetSec: draft.musicOffsetSec,
      musicLicensedConfirmed: draft.musicLicensedConfirmed,
    };

    setSaving(true);
    try {
      if (userId) {
        const saved = await saveUserTemplate(userId, payload);
        onSaved(saved, true);
        onNotify({
          title: vis === 'public' ? 'Published to Community!' : 'Saved to My Templates!',
          kind: 'success',
        });
      } else {
        if (vis === 'public' && onRequireSignIn) {
          onNotify({ title: 'Sign in with Google to publish publicly', kind: 'info' });
          setSaving(false);
          await onRequireSignIn();
          return;
        }
        const local = upsertLocalCreatedTemplate(payload, draft.creatorName || 'Guest Creator');
        onSaved(local, false);
        onNotify({ title: 'Saved locally on this device!', kind: 'success' });
      }
    } catch (err) {
      onNotify({
        title: 'Save failed',
        message: err instanceof Error ? err.message.slice(0, 120) : 'Try again.',
        kind: 'warning',
      });
    } finally {
      setSaving(false);
    }
  };

  // ===== REAL 720p / 1080p / 2K / 4K EXPORT =====
  const handleExport = async (res: ExportResOption) => {
    stopMusicPreview();
    setExportRes(res);
    setExporting(true);
    setExportPct(0);
    setExportOut((prev) => {
      if (prev?.url) URL.revokeObjectURL(prev.url);
      return null;
    });
    const controller = new AbortController();
    exportAbortRef.current = controller;
    try {
      const out = await exportProStudioVideo({
        project: draft,
        resolution: res,
        onProgress: (p) => setExportPct(Math.round(p)),
        signal: controller.signal,
      });
      setExportOut(out);
      onNotify({
        title: `${res.toUpperCase()} Export Complete!`,
        message: `${out.fileName} (${out.width}×${out.height})`,
        kind: 'success',
      });
    } catch (err) {
      onNotify({
        title: 'Export stopped',
        message: err instanceof Error ? err.message : 'Try 1080p or 720p.',
        kind: 'warning',
      });
    } finally {
      setExporting(false);
      exportAbortRef.current = null;
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#06080F] text-white">
      <input
        ref={addMediaInputRef}
        type="file"
        accept="image/*,video/*"
        multiple
        className="hidden"
        onChange={(e) => {
          handleAddMediaFiles(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={replaceMediaInputRef}
        type="file"
        accept="image/*,video/*"
        className="hidden"
        onChange={(e) => {
          handleReplaceSelectedMedia(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <input
        ref={licensedAudioRef}
        type="file"
        accept="audio/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f && f.type.startsWith('audio/')) {
            const url = URL.createObjectURL(f);
            commitDraft((prev) => ({
              ...prev,
              customMusicUrl: url,
              customMusicName: f.name,
              musicLabel: f.name.replace(/\.[^/.]+$/, ''),
              customMusicExportAllowed: true,
              musicOffsetSec: 0,
            }));
            onNotify({ title: `Licensed audio loaded: ${f.name}`, kind: 'success' });
          }
          e.target.value = '';
        }}
      />

      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#0E1120] px-3 py-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-fuchsia-500 via-violet-500 to-cyan-400 text-white">
            <Sparkles className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h2 className="truncate font-display text-xs font-extrabold text-white sm:text-sm">
              PRO TEMPLATE STUDIO – Create Anything
            </h2>
            <input
              value={draft.name}
              onChange={(e) => setDraft((p) => ({ ...p, name: e.target.value }))}
              className="w-44 truncate rounded bg-transparent text-[10.5px] text-cyan-200 outline-none focus:bg-white/10 sm:w-64"
              aria-label="Template Name"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleUndo}
            disabled={historyPast.length === 0}
            className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-xs hover:bg-white/10 disabled:opacity-40"
            title="Undo (Ctrl+Z)"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={historyFuture.length === 0}
            className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-xs hover:bg-white/10 disabled:opacity-40"
            title="Redo (Ctrl+Y)"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onOpenMusicApps}
            className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-1 text-[10.5px] font-bold text-emerald-100 hover:bg-emerald-500/25"
          >
            <Link2 className="h-3.5 w-3.5" /> Music Apps
          </button>
          <button
            type="button"
            onClick={() => void handleSaveTemplate('private')}
            disabled={saving}
            className="inline-flex min-h-[30px] items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-[10.5px] font-bold text-white hover:bg-white/20"
          >
            {saving ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />} Save
          </button>
          <button
            type="button"
            onClick={() => void handleSaveTemplate('public')}
            disabled={saving}
            className="inline-flex min-h-[30px] items-center gap-1 rounded-lg bg-emerald-400 px-2.5 py-1 text-[10.5px] font-bold text-[#041310] hover:bg-emerald-300"
          >
            <Globe className="h-3 w-3" /> Publish
          </button>
          <button
            type="button"
            onClick={() => {
              onOpenInProEditor(studioDraftToProEditorProject(draft));
              onNotify({ title: 'Opened in Full Pro Editor!', kind: 'success' });
              onClose();
            }}
            className="hidden min-h-[30px] items-center gap-1 rounded-lg bg-violet-600 px-2.5 py-1 text-[10.5px] font-bold text-white hover:bg-violet-500 sm:inline-flex"
          >
            <Film className="h-3 w-3" /> Full Editor
          </button>
          <button
            type="button"
            onClick={() => {
              exportAbortRef.current?.abort();
              stopMusicPreview();
              onClose();
            }}
            className="rounded-lg border border-white/15 bg-white/5 p-1.5 hover:bg-white/15"
            aria-label="Close Pro Studio"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Main Split: Preview + Inspector */}
      <div className="grid flex-1 grid-cols-1 overflow-hidden lg:grid-cols-12">
        {/* Live Preview Stage */}
        <div
          className={`flex flex-col items-center justify-between bg-[#05070D] p-2.5 sm:p-3 ${
            fullscreen ? 'fixed inset-0 z-50' : 'lg:col-span-7 border-b border-white/10 lg:border-b-0 lg:border-r'
          }`}
        >
          {/* AI Prompt Bar right above preview */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleAiGenerate();
            }}
            className="flex w-full gap-1.5"
          >
            <input
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              placeholder='Prompt likho: "एक Bhojpuri Rangdari Cinematic Template बनाओ"...'
              className="flex-1 rounded-xl border border-fuchsia-400/40 bg-[#121024] px-3 py-1.5 text-xs text-white placeholder:text-fuchsia-200/50 outline-none focus:border-fuchsia-400"
            />
            <button
              type="submit"
              disabled={aiGenerating}
              className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-gradient-to-r from-fuchsia-500 to-violet-600 px-3 py-1.5 text-xs font-bold text-white hover:brightness-110 disabled:opacity-60"
            >
              {aiGenerating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wand2 className="h-3.5 w-3.5" />}
              AI Build
            </button>
          </form>

          {/* Canvas */}
          <div className="relative flex flex-1 w-full items-center justify-center overflow-hidden py-2">
            <canvas
              ref={canvasRef}
              width={canvasDims.w}
              height={canvasDims.h}
              className={`rounded-xl border border-white/15 bg-black shadow-2xl ${
                draft.aspectRatio === '9:16'
                  ? 'max-h-[30vh] lg:max-h-[48vh] w-auto'
                  : draft.aspectRatio === '1:1'
                  ? 'max-h-[28vh] lg:max-h-[46vh] w-auto'
                  : 'max-h-[26vh] lg:max-h-[45vh] w-full max-w-xl'
              }`}
            />
          </div>

          {/* Transport Bar */}
          <div className="flex w-full flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                className="inline-flex min-h-[30px] items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 font-bold hover:bg-white/20"
              >
                {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {playing ? 'Pause' : 'Play'}
              </button>
              <button
                type="button"
                onClick={toggleMusicPreview}
                className={`inline-flex min-h-[30px] items-center gap-1 rounded-lg px-2.5 py-1 font-bold ${
                  musicPreviewing
                    ? 'bg-emerald-400 text-[#041310]'
                    : 'border border-emerald-400/35 bg-emerald-500/15 text-emerald-100'
                }`}
              >
                <Music className="h-3.5 w-3.5" /> {musicPreviewing ? 'Stop' : 'Music'}
              </button>
              <span className="rounded bg-white/10 px-2 py-1 font-mono text-[10px]">
                {playhead.toFixed(2)}s / {draft.duration}s
              </span>
            </div>

            <div className="flex items-center gap-1">
              {(['9:16', '16:9', '1:1'] as AspectRatio[]).map((ar) => (
                <button
                  key={ar}
                  type="button"
                  onClick={() => commitDraft((p) => ({ ...p, aspectRatio: ar }))}
                  className={`rounded-md px-2 py-1 font-mono text-[10px] font-bold ${
                    draft.aspectRatio === ar ? 'bg-violet-600 text-white' : 'bg-white/5 text-[#CBD5E1]'
                  }`}
                >
                  {ar}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setFullscreen((f) => !f)}
                className="rounded-md bg-white/10 p-1.5 hover:bg-white/20"
                title="Toggle Fullscreen Preview"
              >
                {fullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>
        </div>

        {/* Right Inspector */}
        <div className="flex flex-1 flex-col overflow-hidden bg-[#0D1020] lg:col-span-5">
          <div className="flex gap-1 overflow-x-auto border-b border-white/10 bg-[#12162A] px-2 py-1.5 vision-subtle-scroll">
            {(
              [
                { id: 'ai' as const, label: 'AI & 20 Styles', icon: Wand2 },
                { id: 'media' as const, label: 'Media & Grade', icon: ImagePlus },
                { id: 'motion' as const, label: 'Motion & Keys', icon: Move },
                { id: 'fx' as const, label: 'FX & Trans', icon: Sliders },
                { id: 'text' as const, label: 'Text & Assets', icon: Type },
                { id: 'music' as const, label: 'Music & Export', icon: Download },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[10.5px] font-bold transition ${
                    tab === t.id ? 'bg-violet-600 text-white' : 'bg-white/5 text-[#CBD5E1] hover:bg-white/10'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" /> {t.label}
                </button>
              );
            })}
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto p-3 text-xs">
            {tab === 'ai' && (
              <div className="space-y-3">
                <div className="space-y-1.5 rounded-xl border border-fuchsia-400/30 bg-fuchsia-500/10 p-3">
                  <div className="font-bold text-fuchsia-100">Quick AI Template Prompts</div>
                  <div className="flex flex-wrap gap-1.5">
                    {AI_EXAMPLE_PROMPTS.map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => {
                          setAiPrompt(p);
                          void handleAiGenerate(p);
                        }}
                        className="rounded-lg border border-fuchsia-300/30 bg-black/30 px-2 py-1 text-[10px] text-fuchsia-100 hover:bg-fuchsia-500/30"
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="font-bold text-white">20 Ready-Made Template Styles</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {TEMPLATE_STYLE_PRESETS_20.map((pr) => (
                      <button
                        key={pr.id}
                        type="button"
                        onClick={() => applyStylePreset(pr)}
                        className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#141930] px-2.5 py-2 text-left text-[10.5px] font-semibold text-white hover:border-violet-400"
                      >
                        <span className="text-sm">{pr.sticker}</span>
                        <span className="truncate">{pr.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 rounded-xl border border-white/10 bg-[#141930] p-2.5">
                  <label className="space-y-1 text-[#CBD5E1]">
                    <span>Category</span>
                    <select
                      value={draft.category}
                      onChange={(e) => setDraft((p) => ({ ...p, category: e.target.value as TemplateCategory }))}
                      className="w-full rounded-lg border border-white/10 bg-black/40 px-2 py-1.5 text-white"
                    >
                      {TEMPLATE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </label>
                  <label className="space-y-1 text-[#CBD5E1]">
                    <span>Duration ({draft.duration}s)</span>
                    <input
                      type="range"
                      min={4}
                      max={45}
                      value={draft.duration}
                      onChange={(e) => commitDraft((p) => ({ ...p, duration: Number(e.target.value) }))}
                      className="w-full accent-violet-500"
                    />
                  </label>
                </div>
              </div>
            )}

            {tab === 'media' && (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => addMediaInputRef.current?.click()}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-violet-600 px-3 py-2 text-[11px] font-bold hover:bg-violet-500"
                  >
                    <Upload className="h-3.5 w-3.5" /> Add Photo / Video
                  </button>
                  {selectedLayer && (selectedLayer.type === 'video' || selectedLayer.type === 'image') && (
                    <button
                      type="button"
                      onClick={() => replaceMediaInputRef.current?.click()}
                      className="inline-flex items-center gap-1 rounded-xl border border-sky-400/35 bg-sky-500/15 px-3 py-2 text-[11px] font-bold text-sky-100"
                    >
                      Replace
                    </button>
                  )}
                </div>

                <div className="space-y-2 rounded-xl border border-white/10 bg-[#141930] p-3">
                  <div className="font-bold text-white">Color Grading & LUT</div>
                  <select
                    value={draft.lut}
                    onChange={(e) => commitDraft((p) => ({ ...p, lut: e.target.value as LutPreset }))}
                    className="w-full rounded-lg border border-white/10 bg-black/40 px-2 py-1.5 text-white"
                  >
                    {(['none', 'teal_orange', 'film_2383', 'moody_violet', 'golden_hour', 'noir_contrast', 'cyber_cobalt', 'bleach_bypass'] as LutPreset[]).map((l) => (
                      <option key={l} value={l}>{l.replace('_', ' ').toUpperCase()}</option>
                    ))}
                  </select>
                  <div className="flex items-center gap-3 text-[10.5px]">
                    <label className="flex items-center gap-1.5">BG 1 <input type="color" value={draft.gradientFrom} onChange={(e) => setDraft((p) => ({ ...p, gradientFrom: e.target.value }))} className="h-6 w-8 bg-transparent" /></label>
                    <label className="flex items-center gap-1.5">BG 2 <input type="color" value={draft.gradientTo} onChange={(e) => setDraft((p) => ({ ...p, gradientTo: e.target.value }))} className="h-6 w-8 bg-transparent" /></label>
                    <label className="flex items-center gap-1.5">Accent <input type="color" value={draft.accentColor} onChange={(e) => setDraft((p) => ({ ...p, accentColor: e.target.value }))} className="h-6 w-8 bg-transparent" /></label>
                  </div>

                  {selectedLayer && (selectedLayer.type === 'video' || selectedLayer.type === 'image' || selectedLayer.type === 'overlay') && (
                    <div className="space-y-2 pt-2 border-t border-white/10">
                      <label className="block"><div className="flex justify-between"><span>Crop / Zoom</span><span>{(selectedLayer.cropZoom ?? 1).toFixed(2)}x</span></div><input type="range" min={1} max={2.2} step={0.05} value={selectedLayer.cropZoom ?? 1} onChange={(e) => updateLayer(selectedLayer.id, { cropZoom: Number(e.target.value) })} className="w-full accent-sky-400" /></label>
                      <label className="block"><div className="flex justify-between"><span>Brightness</span><span>{selectedLayer.brightness ?? 100}%</span></div><input type="range" min={50} max={160} value={selectedLayer.brightness ?? 100} onChange={(e) => updateLayer(selectedLayer.id, { brightness: Number(e.target.value) })} className="w-full accent-amber-400" /></label>
                      <label className="block"><div className="flex justify-between"><span>Contrast</span><span>{selectedLayer.contrast ?? 100}%</span></div><input type="range" min={50} max={180} value={selectedLayer.contrast ?? 100} onChange={(e) => updateLayer(selectedLayer.id, { contrast: Number(e.target.value) })} className="w-full accent-amber-400" /></label>
                      <label className="block"><div className="flex justify-between"><span>Saturation</span><span>{selectedLayer.saturation ?? 100}%</span></div><input type="range" min={0} max={200} value={selectedLayer.saturation ?? 100} onChange={(e) => updateLayer(selectedLayer.id, { saturation: Number(e.target.value) })} className="w-full accent-pink-400" /></label>
                      <label className="block"><div className="flex justify-between"><span>Temperature</span><span>{selectedLayer.temperature ?? 0}</span></div><input type="range" min={-80} max={80} value={selectedLayer.temperature ?? 0} onChange={(e) => updateLayer(selectedLayer.id, { temperature: Number(e.target.value) })} className="w-full accent-orange-400" /></label>
                      <div className="grid grid-cols-2 gap-2">
                        <select value={selectedLayer.maskShape || 'none'} onChange={(e) => updateLayer(selectedLayer.id, { maskShape: e.target.value as MaskShape })} className="rounded-lg border border-white/10 bg-black/40 px-2 py-1 text-white">
                          <option value="none">No Mask</option>
                          <option value="circle">Circle Mask</option>
                          <option value="rounded">Rounded Mask</option>
                          <option value="cinema_bar">Cinema Bar</option>
                          <option value="split_left">Split Left</option>
                          <option value="split_right">Split Right</option>
                        </select>
                        <div className="flex gap-1">
                          <button type="button" onClick={() => updateLayer(selectedLayer.id, { flipX: !selectedLayer.flipX })} className={`flex-1 rounded-lg px-2 py-1 text-[10px] font-bold ${selectedLayer.flipX ? 'bg-violet-600' : 'bg-white/10'}`}>Flip X</button>
                          <button type="button" onClick={() => updateLayer(selectedLayer.id, { flipY: !selectedLayer.flipY })} className={`flex-1 rounded-lg px-2 py-1 text-[10px] font-bold ${selectedLayer.flipY ? 'bg-violet-600' : 'bg-white/10'}`}>Flip Y</button>
                        </div>
                      </div>
                      <label className="flex items-center gap-2 pt-1 text-[11px]">
                        <input type="checkbox" checked={Boolean(selectedLayer.chromaEnabled)} onChange={(e) => updateLayer(selectedLayer.id, { chromaEnabled: e.target.checked })} className="accent-emerald-400" />
                        Green Screen / Chroma Key
                        <input type="color" value={selectedLayer.chromaColor || '#00ff00'} onChange={(e) => updateLayer(selectedLayer.id, { chromaColor: e.target.value })} className="h-5 w-7 bg-transparent" />
                      </label>
                    </div>
                  )}
                </div>
              </div>
            )}

            {tab === 'motion' && (
              <div className="space-y-3">
                <div className="space-y-2 rounded-xl border border-white/10 bg-[#141930] p-3">
                  <div className="font-bold text-white">2D & 3D Motion System ({selectedLayer?.name || 'Select a layer'})</div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {MOTION_PRESETS.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        disabled={!selectedLayer}
                        onClick={() => selectedLayer && updateLayer(selectedLayer.id, { motionPreset: m.id })}
                        className={`rounded-lg px-2 py-1.5 text-[10px] font-bold transition ${
                          selectedLayer?.motionPreset === m.id
                            ? 'bg-cyan-400 text-[#041310]'
                            : 'bg-black/35 text-[#CBD5E1] hover:bg-white/10'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-2">
                    <select
                      value={draft.speedMode}
                      onChange={(e) => commitDraft((p) => ({ ...p, speedMode: e.target.value as SpeedMode }))}
                      className="rounded-lg border border-white/10 bg-black/40 px-2 py-1.5 text-white"
                    >
                      <option value="normal">Normal Speed</option>
                      <option value="slowmo">Slow Motion</option>
                      <option value="speed_ramp">Speed Ramp</option>
                    </select>
                    <label className="flex items-center gap-2 text-[10.5px]">
                      {draft.speedFactor.toFixed(1)}x
                      <input type="range" min={0.5} max={2} step={0.1} value={draft.speedFactor} onChange={(e) => setDraft((p) => ({ ...p, speedFactor: Number(e.target.value) }))} className="w-full accent-emerald-400" />
                    </label>
                  </div>
                </div>

                {/* Keyframe Editor */}
                {selectedLayer && (
                  <div className="space-y-2 rounded-xl border border-amber-400/30 bg-amber-500/10 p-3">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1 font-bold text-amber-100">
                        <KeyRound className="h-3.5 w-3.5" /> Keyframes ({selectedLayer.keyframes.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => handleAddOrUpdateKeyframe('easeInOut')}
                        className="rounded-lg bg-amber-400 px-2.5 py-1 text-[10px] font-bold text-black hover:bg-amber-300"
                      >
                        + Add Key @ {playhead.toFixed(1)}s
                      </button>
                    </div>
                    <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                      {selectedLayer.keyframes.map((kf) => (
                        <div key={kf.id} className="space-y-1.5 rounded-lg bg-black/40 p-2 text-[10px]">
                          <div className="flex items-center justify-between">
                            <span className="font-mono font-bold text-amber-200">t = {kf.timeOffset.toFixed(2)}s</span>
                            <select value={kf.easing} onChange={(e) => updateKeyframeField(kf.id, { easing: e.target.value as EasingType })} className="rounded bg-white/10 px-1.5 py-0.5 text-white">
                              <option value="linear">Linear</option>
                              <option value="easeIn">Ease In</option>
                              <option value="easeOut">Ease Out</option>
                              <option value="easeInOut">Ease In-Out</option>
                              <option value="bounce">Bounce</option>
                            </select>
                            <button type="button" onClick={() => updateLayer(selectedLayer.id, { keyframes: selectedLayer.keyframes.filter((x) => x.id !== kf.id) })} className="text-rose-300">
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                          <div className="grid grid-cols-2 gap-x-2 gap-y-1">
                            <label>X {kf.x.toFixed(0)}% <input type="range" min={-50} max={50} value={kf.x} onChange={(e) => updateKeyframeField(kf.id, { x: Number(e.target.value) })} className="w-full accent-amber-400" /></label>
                            <label>Y {kf.y.toFixed(0)}% <input type="range" min={-50} max={50} value={kf.y} onChange={(e) => updateKeyframeField(kf.id, { y: Number(e.target.value) })} className="w-full accent-amber-400" /></label>
                            <label>Scale {kf.scale.toFixed(2)} <input type="range" min={0.2} max={2.5} step={0.05} value={kf.scale} onChange={(e) => updateKeyframeField(kf.id, { scale: Number(e.target.value) })} className="w-full accent-cyan-400" /></label>
                            <label>Rot {kf.rotation.toFixed(0)}° <input type="range" min={-180} max={180} value={kf.rotation} onChange={(e) => updateKeyframeField(kf.id, { rotation: Number(e.target.value) })} className="w-full accent-pink-400" /></label>
                            <label>Opacity {(kf.opacity * 100).toFixed(0)}% <input type="range" min={0} max={1} step={0.05} value={kf.opacity} onChange={(e) => updateKeyframeField(kf.id, { opacity: Number(e.target.value) })} className="w-full accent-emerald-400" /></label>
                            <label>Speed {kf.speed.toFixed(1)}x <input type="range" min={0.5} max={2} step={0.1} value={kf.speed} onChange={(e) => updateKeyframeField(kf.id, { speed: Number(e.target.value) })} className="w-full accent-violet-400" /></label>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {tab === 'fx' && (
              <div className="space-y-3">
                <div className="space-y-2 rounded-xl border border-white/10 bg-[#141930] p-3">
                  <div className="font-bold text-white">Transition & Speed</div>
                  <div className="grid grid-cols-2 gap-2">
                    <select value={draft.transition} onChange={(e) => commitDraft((p) => ({ ...p, transition: e.target.value as TransitionType }))} className="rounded-lg border border-white/10 bg-black/40 px-2 py-1.5 text-white">
                      <option value="zoom_in">Smooth Zoom</option>
                      <option value="flash_white">Flash Beat</option>
                      <option value="cross_dissolve">Cross Dissolve</option>
                      <option value="fade">Fade</option>
                      <option value="slide_left">Swipe Left</option>
                      <option value="wipe">Wipe</option>
                      <option value="none">Hard Cut</option>
                    </select>
                    <label className="flex items-center gap-2 text-[10.5px]">
                      {draft.transitionDuration.toFixed(2)}s
                      <input type="range" min={0.2} max={1.8} step={0.05} value={draft.transitionDuration} onChange={(e) => setDraft((p) => ({ ...p, transitionDuration: Number(e.target.value) }))} className="w-full accent-violet-400" />
                    </label>
                  </div>
                </div>

                <div className="space-y-2 rounded-xl border border-white/10 bg-[#141930] p-3">
                  <div className="font-bold text-white">Multi-Effect Stack (Combine Freely)</div>
                  <div className="grid grid-cols-2 gap-x-3 gap-y-2">
                    {FX_SLIDERS.map(({ key, label }) => (
                      <label key={key} className="space-y-0.5 text-[10.5px] text-[#CBD5E1]">
                        <div className="flex justify-between">
                          <span>{label}</span>
                          <span className="font-mono text-white">{draft.effects[key]}%</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={draft.effects[key]}
                          onChange={(e) => setDraft((p) => ({ ...p, effects: { ...p.effects, [key]: Number(e.target.value) } }))}
                          className="w-full accent-fuchsia-500"
                        />
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {tab === 'text' && (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-1.5">
                  <button type="button" onClick={() => addLayer('text', { name: 'Text Layer', text: 'BOLD TITLE' })} className="inline-flex items-center gap-1 rounded-lg bg-violet-600 px-2.5 py-1.5 text-[10.5px] font-bold"><Plus className="h-3 w-3" /> Add Text</button>
                  <button type="button" onClick={() => addLayer('shape', { name: 'Frame Shape', shapeKind: 'frame' })} className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-2.5 py-1.5 text-[10.5px] font-bold"><Plus className="h-3 w-3" /> Frame</button>
                  <button type="button" onClick={() => addLayer('shape', { name: 'Circle Ring', shapeKind: 'circle' })} className="inline-flex items-center gap-1 rounded-lg bg-cyan-600 px-2.5 py-1.5 text-[10.5px] font-bold"><Plus className="h-3 w-3" /> Ring</button>
                  <button type="button" onClick={() => addLayer('shape', { name: 'Lower Bar', shapeKind: 'lower_bar' })} className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-[10.5px] font-bold"><Plus className="h-3 w-3" /> Bar</button>
                </div>

                {selectedLayer?.type === 'text' && (
                  <div className="space-y-2 rounded-xl border border-white/10 bg-[#141930] p-3">
                    <input value={selectedLayer.text || ''} onChange={(e) => updateLayer(selectedLayer.id, { text: e.target.value })} className="w-full rounded-lg border border-white/15 bg-black/40 px-2.5 py-1.5 text-white" />
                    <div className="grid grid-cols-2 gap-2">
                      <select value={selectedLayer.fontFamily || FONT_CHOICES[0]} onChange={(e) => updateLayer(selectedLayer.id, { fontFamily: e.target.value })} className="rounded-lg bg-black/40 px-2 py-1 text-white">
                        {FONT_CHOICES.map((f, i) => <option key={f} value={f}>Font Style {i + 1}</option>)}
                      </select>
                      <select value={selectedLayer.textTemplate || 'title_card'} onChange={(e) => updateLayer(selectedLayer.id, { textTemplate: e.target.value as TextTemplate })} className="rounded-lg bg-black/40 px-2 py-1 text-white">
                        <option value="title_card">Title Card</option>
                        <option value="neon_hook">Neon Hook</option>
                        <option value="lower_third">Lower Third</option>
                        <option value="cinema_sub">Cinema Sub</option>
                        <option value="karaoke_bar">Karaoke Bar</option>
                        <option value="none">Plain</option>
                      </select>
                      <select value={selectedLayer.textAnimation || 'pop'} onChange={(e) => updateLayer(selectedLayer.id, { textAnimation: e.target.value as TextAnimation })} className="rounded-lg bg-black/40 px-2 py-1 text-white">
                        <option value="pop">Pop</option>
                        <option value="fade">Fade</option>
                        <option value="slide_up">Slide Up</option>
                        <option value="typewriter">Typewriter</option>
                        <option value="karaoke">Karaoke</option>
                        <option value="none">Static</option>
                      </select>
                      <label className="flex items-center gap-1.5 text-[10.5px]">Size {selectedLayer.fontSize ?? 44}<input type="range" min={16} max={88} value={selectedLayer.fontSize ?? 44} onChange={(e) => updateLayer(selectedLayer.id, { fontSize: Number(e.target.value) })} className="w-full accent-violet-400" /></label>
                    </div>
                    <div className="flex flex-wrap gap-3 text-[10.5px]">
                      <label className="flex items-center gap-1"><input type="checkbox" checked={Boolean(selectedLayer.shadow3D)} onChange={(e) => updateLayer(selectedLayer.id, { shadow3D: e.target.checked })} /> 3D Shadow</label>
                      <label className="flex items-center gap-1"><input type="checkbox" checked={Boolean(selectedLayer.neonGlow)} onChange={(e) => updateLayer(selectedLayer.id, { neonGlow: e.target.checked })} /> Neon Glow</label>
                      <label className="flex items-center gap-1"><input type="checkbox" checked={Boolean(selectedLayer.gradientText)} onChange={(e) => updateLayer(selectedLayer.id, { gradientText: e.target.checked })} /> Gradient</label>
                    </div>
                  </div>
                )}

                <div className="space-y-1.5 rounded-xl border border-white/10 bg-[#141930] p-3">
                  <div className="font-bold text-white">Stickers & Animated Emoji Library</div>
                  <div className="flex flex-wrap gap-1.5">
                    {ASSET_STICKERS.map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => addLayer('sticker', { name: `Sticker ${em}`, text: em, fontSize: 52 })}
                        className="flex h-9 w-9 items-center justify-center rounded-lg bg-black/35 text-base hover:bg-violet-600"
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {tab === 'music' && (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={onOpenMusicApps} className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-2 text-[11px] font-bold text-[#041310] hover:bg-emerald-400">
                    <Link2 className="h-3.5 w-3.5" /> Connect Spotify / YT / Apple / SC
                  </button>
                  <button type="button" onClick={() => licensedAudioRef.current?.click()} className="inline-flex items-center gap-1 rounded-xl border border-sky-400/35 bg-sky-500/15 px-3 py-2 text-[11px] font-bold text-sky-100">
                    <Upload className="h-3.5 w-3.5" /> MP3/WAV
                  </button>
                </div>

                <div className="space-y-2 rounded-xl border border-white/10 bg-[#141930] p-3">
                  <div className="font-bold text-white">Active Song: <span className="text-cyan-200">{draft.musicLabel}</span></div>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={draft.musicLanguage}
                      onChange={(e) => {
                        const lang = e.target.value;
                        const match = allLibraryTracks.find((t) => (t.language || '').toLowerCase() === lang.toLowerCase());
                        commitDraft((p) => ({
                          ...p,
                          musicLanguage: lang,
                          assignedMusicId: match?.id || p.assignedMusicId,
                          musicLabel: match?.title || p.musicLabel,
                          customMusicUrl: undefined,
                          customMusicExportAllowed: true,
                        }));
                      }}
                      className="rounded-lg bg-black/40 px-2 py-1.5 text-white"
                    >
                      {['Bhojpuri', 'Hindi', 'Punjabi', 'Tamil', 'Telugu', 'English', 'Haryanvi', 'Marathi', 'Bengali', 'Malayalam', 'Kannada'].map((l) => <option key={l} value={l}>{l}</option>)}
                    </select>
                    <select
                      value={draft.assignedMusicId}
                      onChange={(e) => {
                        const tr = filteredTracks.find((x) => x.id === e.target.value);
                        commitDraft((p) => ({
                          ...p,
                          assignedMusicId: e.target.value,
                          musicLabel: tr?.title || p.musicLabel,
                          bpm: tr?.bpm || p.bpm,
                          customMusicUrl: undefined,
                          customMusicExportAllowed: true,
                        }));
                      }}
                      className="rounded-lg bg-black/40 px-2 py-1.5 text-white"
                    >
                      {filteredTracks.map((tr) => <option key={tr.id} value={tr.id}>{tr.title} ({tr.bpm})</option>)}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[10.5px]">
                    <label>BPM {draft.bpm}<input type="range" min={60} max={180} value={draft.bpm} onChange={(e) => setDraft((p) => ({ ...p, bpm: Number(e.target.value) }))} className="w-full accent-cyan-400" /></label>
                    <label>Volume {Math.round(draft.musicVolume * 100)}%<input type="range" min={0} max={1.2} step={0.05} value={draft.musicVolume} onChange={(e) => setDraft((p) => ({ ...p, musicVolume: Number(e.target.value) }))} className="w-full accent-emerald-400" /></label>
                    <label>Fade In {draft.musicFadeIn.toFixed(1)}s<input type="range" min={0} max={3} step={0.1} value={draft.musicFadeIn} onChange={(e) => setDraft((p) => ({ ...p, musicFadeIn: Number(e.target.value) }))} className="w-full accent-violet-400" /></label>
                    <label>Fade Out {draft.musicFadeOut.toFixed(1)}s<input type="range" min={0} max={4} step={0.1} value={draft.musicFadeOut} onChange={(e) => setDraft((p) => ({ ...p, musicFadeOut: Number(e.target.value) }))} className="w-full accent-violet-400" /></label>
                  </div>
                </div>

                {/* Real Export Panel (720p / 1080p / 2K / 4K) */}
                <div className="space-y-2 rounded-xl border border-cyan-400/35 bg-cyan-500/10 p-3">
                  <div className="font-bold text-cyan-100">Export Video (Real Render + Audio)</div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {(['720p', '1080p', '2k', '4k'] as ExportResOption[]).map((r) => (
                      <button
                        key={r}
                        type="button"
                        disabled={exporting}
                        onClick={() => void handleExport(r)}
                        className="rounded-xl bg-gradient-to-br from-sky-500 to-emerald-400 py-2 text-[10.5px] font-extrabold text-[#041310] hover:brightness-110 disabled:opacity-60"
                      >
                        {r.toUpperCase()}
                      </button>
                    ))}
                  </div>
                  {exporting && (
                    <div className="space-y-1">
                      <div className="flex justify-between text-[10.5px]"><span>Rendering {exportRes.toUpperCase()}...</span><span>{exportPct}%</span></div>
                      <div className="h-2 overflow-hidden rounded-full bg-black/50">
                        <div className="h-full bg-gradient-to-r from-emerald-400 to-cyan-400" style={{ width: `${Math.max(4, exportPct)}%` }} />
                      </div>
                    </div>
                  )}
                  {exportOut && !exporting && (
                    <div className="flex items-center justify-between gap-2 rounded-lg bg-emerald-500/20 px-2.5 py-2 text-[11px] text-emerald-100">
                      <span className="inline-flex items-center gap-1 truncate font-semibold">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" /> {exportOut.fileName}
                      </span>
                      <a href={exportOut.url} download={exportOut.fileName} className="shrink-0 rounded-lg bg-emerald-400 px-2.5 py-1 text-[10px] font-bold text-[#041310]">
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

      {/* Bottom Interactive Multi-Layer Timeline */}
      <div className="h-48 shrink-0 border-t border-white/15 bg-[#0A0D18] flex flex-col">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#111526] px-3 py-1.5 text-[10.5px]">
          <div className="flex items-center gap-1.5">
            <span className="inline-flex items-center gap-1 font-bold text-cyan-200"><Layers className="h-3.5 w-3.5" /> Timeline ({draft.layers.length})</span>
            {selectedLayer && (
              <>
                <button type="button" onClick={() => handleSplitLayer(selectedLayer.id)} className="inline-flex items-center gap-1 rounded bg-white/10 px-2 py-0.5 hover:bg-white/20" title="Split (S)"><Scissors className="h-3 w-3" /> Split</button>
                <button type="button" onClick={() => handleDuplicateLayer(selectedLayer.id)} className="inline-flex items-center gap-1 rounded bg-white/10 px-2 py-0.5 hover:bg-white/20" title="Duplicate"><Copy className="h-3 w-3" /> Dup</button>
                <button type="button" onClick={() => { setClipboardLayer(selectedLayer); onNotify({ title: 'Layer copied', kind: 'info' }); }} className="rounded bg-white/10 px-2 py-0.5 hover:bg-white/20">Copy</button>
                {clipboardLayer && (
                  <button type="button" onClick={() => addLayer(clipboardLayer.type, { ...clipboardLayer, name: `${clipboardLayer.name} Paste` })} className="inline-flex items-center gap-1 rounded bg-white/10 px-2 py-0.5 hover:bg-white/20"><ClipboardPaste className="h-3 w-3" /> Paste</button>
                )}
                <button type="button" onClick={() => handleDeleteLayer(selectedLayer.id)} className="inline-flex items-center gap-1 rounded bg-rose-500/20 px-2 py-0.5 text-rose-200 hover:bg-rose-500/35"><Trash2 className="h-3 w-3" /></button>
              </>
            )}
          </div>
          <div className="flex items-center gap-2">
            <label className="inline-flex items-center gap-1"><input type="checkbox" checked={snapEnabled} onChange={(e) => setSnapEnabled(e.target.checked)} className="accent-cyan-400" /> Snap</label>
            <label className="inline-flex items-center gap-1">Zoom <input type="range" min={1} max={3} step={0.25} value={timelineZoom} onChange={(e) => setTimelineZoom(Number(e.target.value))} className="w-16 accent-violet-400" /></label>
          </div>
        </div>

        <div className="flex-1 overflow-auto p-2 vision-subtle-scroll">
          <div className="relative space-y-1.5" style={{ minWidth: `${Math.max(100, timelineZoom * 100)}%` }}>
            {/* Scrubber Ruler + Beat Markers */}
            <div
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                let nextT = pct * draft.duration;
                if (snapEnabled && beatMarkers.length > 0) {
                  const nearest = beatMarkers.reduce((a, b) => (Math.abs(b - nextT) < Math.abs(a - nextT) ? b : a), 0);
                  if (Math.abs(nearest - nextT) < 0.2) nextT = nearest;
                }
                setPlayhead(Number(nextT.toFixed(2)));
              }}
              className="relative h-5 cursor-pointer rounded bg-white/[0.04]"
            >
              {beatMarkers.map((b) => (
                <div
                  key={b}
                  className="absolute top-0 h-full w-px bg-cyan-400/40"
                  style={{ left: `${(b / draft.duration) * 100}%` }}
                />
              ))}
              <div
                className="absolute top-0 h-full w-0.5 bg-fuchsia-400"
                style={{ left: `${(playhead / draft.duration) * 100}%` }}
              />
            </div>

            {/* Layer Rows */}
            {draft.layers.map((lyr) => {
              const isSel = selectedLayerIds.includes(lyr.id);
              const leftPct = (lyr.startTime / draft.duration) * 100;
              const widthPct = Math.max(4, (lyr.duration / draft.duration) * 100);
              return (
                <div key={lyr.id} className="relative flex h-7 items-center rounded bg-white/[0.03]">
                  <div
                    onClick={() => setSelectedLayerIds([lyr.id])}
                    className={`absolute top-0.5 bottom-0.5 flex cursor-pointer items-center justify-between overflow-hidden rounded-md px-2 text-[10px] font-semibold transition ${
                      isSel
                        ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white ring-1 ring-white'
                        : lyr.type === 'text'
                        ? 'bg-sky-700/75 text-sky-100'
                        : lyr.type === 'sticker'
                        ? 'bg-amber-600/75 text-amber-50'
                        : 'bg-emerald-700/75 text-emerald-50'
                    }`}
                    style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                  >
                    <span className="truncate">{lyr.name}</span>
                    <div className="flex items-center gap-1">
                      {lyr.keyframes.map((k) => (
                        <span
                          key={k.id}
                          className="h-2 w-2 rotate-45 bg-amber-300"
                          title={`Keyframe ${k.timeOffset}s`}
                        />
                      ))}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          updateLayer(lyr.id, { hidden: !lyr.hidden });
                        }}
                        className="opacity-80 hover:opacity-100"
                      >
                        {lyr.hidden ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          updateLayer(lyr.id, { locked: !lyr.locked });
                        }}
                        className="opacity-80 hover:opacity-100"
                      >
                        <Lock className={`h-2.5 w-2.5 ${lyr.locked ? 'text-amber-300' : 'opacity-40'}`} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}

            {/* Real Audio Waveform Track */}
            <div className="relative flex h-8 items-center gap-px overflow-hidden rounded bg-emerald-950/50 px-1">
              {(waveform.length > 0 ? waveform : Array.from({ length: 64 }, () => 0.25)).map((amp, i) => (
                <div
                  key={i}
                  className="flex-1 rounded-full bg-emerald-400/75"
                  style={{ height: `${Math.max(12, Math.round(amp * 100))}%` }}
                />
              ))}
              <span className="pointer-events-none absolute left-2 text-[9px] font-bold text-emerald-100 drop-shadow">
                🎵 {draft.musicLabel} ({draft.bpm} BPM)
              </span>
            </div>

            {/* Global Playhead */}
            <div
              className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-fuchsia-400"
              style={{ left: `${(playhead / draft.duration) * 100}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Film,
  FlipHorizontal2,
  FlipVertical2,
  FolderOpen,
  Layers,
  LayoutTemplate,
  Loader2,
  Maximize2,
  Music,
  Palette,
  Pause,
  Play,
  Plus,
  Redo2,
  RotateCw,
  Save,
  Snowflake,
  Sparkles,
  Subtitles,
  Trash2,
  Type,
  Undo2,
  Upload,
  Volume2,
  Wand2,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { fileToBase64 } from '../../lib/studioApi';
import { PRO_TEMPLATES } from './templates';
import {
  AspectRatio,
  DEFAULT_AUDIO,
  DEFAULT_CHROMA,
  DEFAULT_COLOR_GRADE,
  DEFAULT_EFFECTS,
  DEFAULT_KEYFRAME,
  EasingType,
  ExportFps,
  ExportHistoryEntry,
  LutPreset,
  makeId,
  MaskShape,
  ProEditorProject,
  TextAnimation,
  TextTemplate,
  TimelineClip,
  TimelineTrack,
  TrackType,
  TransitionType,
} from './types';
import {
  computeAutoColorGrade,
  detectAudioBeats,
  detectVideoScenes,
  formatTimecode,
  renderCompositionFrame,
} from './renderEngine';
import { TimelinePanel } from './TimelinePanel';
import { ExportModal } from './ExportModal';

type LeftTab = 'media' | 'templates' | 'text' | 'effects' | 'color' | 'audio' | 'keyframes' | 'ai';

const LOCAL_PROJECTS_KEY = 'vision_pro_editor_projects_v1';
const LOCAL_EXPORTS_KEY = 'vision_pro_editor_exports_v1';

const LUT_OPTIONS: { id: LutPreset; label: string }[] = [
  { id: 'none', label: 'Natural (No LUT)' },
  { id: 'teal_orange', label: 'Teal & Orange' },
  { id: 'film_2383', label: 'Kodak Film 2383' },
  { id: 'moody_violet', label: 'Moody Violet' },
  { id: 'golden_hour', label: 'Golden Hour' },
  { id: 'noir_contrast', label: 'Noir Contrast' },
  { id: 'cyber_cobalt', label: 'Cyber Cobalt' },
  { id: 'bleach_bypass', label: 'Bleach Bypass' },
];

const TRANSITIONS: { id: TransitionType; label: string }[] = [
  { id: 'none', label: 'Hard Cut' },
  { id: 'fade', label: 'Fade' },
  { id: 'cross_dissolve', label: 'Dissolve' },
  { id: 'slide_left', label: 'Slide' },
  { id: 'zoom_in', label: 'Zoom' },
  { id: 'wipe', label: 'Wipe' },
  { id: 'flash_white', label: 'Flash' },
];

const TEXT_FONTS = ['Outfit', 'Plus Jakarta Sans', 'JetBrains Mono', 'Georgia', 'Impact'];

export interface InitialCloudProProject {
  id: string;
  content: string;
}

export interface InitialExternalProProject {
  id: string;
  project: ProEditorProject;
}

export function ProEditorWorkspace({
  initialCloudProject,
  initialExternalProject,
  onBackToDashboard,
  onOpenTemplateCenter,
}: {
  initialCloudProject?: InitialCloudProProject | null;
  initialExternalProject?: InitialExternalProProject | null;
  onBackToDashboard?: () => void;
  onOpenTemplateCenter?: () => void;
}) {
  const { user, saveStudioProject } = useAuth();

  // Initialize with Cinematic Trailer template so the studio feels alive immediately
  const [project, setProject] = useState<ProEditorProject>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_PROJECTS_KEY);
      if (saved) {
        const list = JSON.parse(saved) as ProEditorProject[];
        if (Array.isArray(list) && list.length > 0 && list[0].tracks?.length > 0) {
          return list[0];
        }
      }
    } catch {
      // ignore corrupted local cache
    }
    return PRO_TEMPLATES[0].build();
  });
  const [cloudProjectId, setCloudProjectId] = useState<string | null>(null);

  const [savedProjects, setSavedProjects] = useState<ProEditorProject[]>(() => {
    try {
      const raw = localStorage.getItem(LOCAL_PROJECTS_KEY);
      return raw ? (JSON.parse(raw) as ProEditorProject[]) : [];
    } catch {
      return [];
    }
  });

  const [exportHistory, setExportHistory] = useState<ExportHistoryEntry[]>(() => {
    try {
      const raw = localStorage.getItem(LOCAL_EXPORTS_KEY);
      return raw ? (JSON.parse(raw) as ExportHistoryEntry[]) : [];
    } catch {
      return [];
    }
  });

  const [undoStack, setUndoStack] = useState<ProEditorProject[]>([]);
  const [redoStack, setRedoStack] = useState<ProEditorProject[]>([]);

  const [activeTab, setActiveTab] = useState<LeftTab>('templates');
  const [selectedClipId, setSelectedClipId] = useState<string | null>(
    () => project.clips[0]?.id || null
  );
  const [currentTime, setCurrentTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [showSafeZones, setShowSafeZones] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [projectsOpen, setProjectsOpen] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [aiBusy, setAiBusy] = useState<string | null>(null);
  const [aiMessage, setAiMessage] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const monitorWrapRef = useRef<HTMLDivElement | null>(null);
  const mediaInputRef = useRef<HTMLInputElement | null>(null);
  const lutInputRef = useRef<HTMLInputElement | null>(null);

  // Live DOM media elements, Web Audio 3-band EQ chains & uploaded File refs
  const mediaMapRef = useRef<Map<string, HTMLVideoElement | HTMLImageElement>>(new Map());
  const audioMapRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const audioEqCtxRef = useRef<AudioContext | null>(null);
  const audioEqNodesRef = useRef<
    Map<string, { low: BiquadFilterNode; mid: BiquadFilterNode; high: BiquadFilterNode }>
  >(new Map());
  const fileMapRef = useRef<Map<string, File>>(new Map());
  const [waveforms, setWaveforms] = useState<Record<string, number[]>>({});

  // Refs for pure Undo/Redo & zero-teardown 60 FPS RAF loop
  const projectRef = useRef(project);
  const undoRef = useRef(undoStack);
  const redoRef = useRef(redoStack);
  const currentTimeRef = useRef(currentTime);
  const playingRef = useRef(playing);
  const showSafeZonesRef = useRef(showSafeZones);

  useEffect(() => {
    projectRef.current = project;
  }, [project]);
  useEffect(() => {
    undoRef.current = undoStack;
  }, [undoStack]);
  useEffect(() => {
    redoRef.current = redoStack;
  }, [redoStack]);
  useEffect(() => {
    currentTimeRef.current = currentTime;
  }, [currentTime]);
  useEffect(() => {
    playingRef.current = playing;
  }, [playing]);
  useEffect(() => {
    showSafeZonesRef.current = showSafeZones;
  }, [showSafeZones]);

  // Load cloud-saved Pro Editor project when opened from Project Library
  useEffect(() => {
    if (!initialCloudProject?.content) return;
    try {
      const parsed = JSON.parse(initialCloudProject.content) as ProEditorProject;
      if (parsed && Array.isArray(parsed.tracks) && Array.isArray(parsed.clips) && parsed.tracks.length > 0) {
        setProject(parsed);
        setCloudProjectId(initialCloudProject.id);
        setSelectedClipId(parsed.clips[0]?.id || null);
        setUndoStack([]);
        setRedoStack([]);
        setCurrentTime(0);
        setPlaying(false);
        setSaveNotice('Loaded project from cloud backup');
        window.setTimeout(() => setSaveNotice(null), 3000);
      } else {
        setAiMessage('This cloud backup uses an incompatible format.');
      }
    } catch {
      setAiMessage('Unable to parse this cloud project backup.');
    }
  }, [initialCloudProject?.id, initialCloudProject?.content]);

  // Load external project sent from Template Center
  useEffect(() => {
    if (!initialExternalProject?.project) return;
    const incoming = initialExternalProject.project;
    if (Array.isArray(incoming.tracks) && Array.isArray(incoming.clips) && incoming.tracks.length > 0) {
      setUndoStack((u) => [...u.slice(-39), projectRef.current]);
      setRedoStack([]);
      setProject(incoming);
      setCloudProjectId(null);
      setSelectedClipId(incoming.clips[0]?.id || null);
      setCurrentTime(0);
      setPlaying(false);
      setSaveNotice(`Loaded template "${incoming.name}"`);
      window.setTimeout(() => setSaveNotice(null), 3200);
    }
  }, [initialExternalProject?.id, initialExternalProject?.project]);

  const totalDuration = useMemo(() => {
    const maxEnd = project.clips.reduce((acc, c) => Math.max(acc, c.startTime + c.duration), 8);
    return Number(maxEnd.toFixed(2));
  }, [project.clips]);
  const totalDurationRef = useRef(totalDuration);
  useEffect(() => {
    totalDurationRef.current = totalDuration;
  }, [totalDuration]);

  const selectedClip = useMemo(
    () => project.clips.find((c) => c.id === selectedClipId) || null,
    [project.clips, selectedClipId]
  );

  // Pure Undo snapshot helpers (never call setState inside another setState updater)
  const pushUndoSnapshot = useCallback(() => {
    const snap = projectRef.current;
    setUndoStack((u) => [...u.slice(-39), snap]);
    setRedoStack([]);
  }, []);

  const commitProject = useCallback((updater: (prev: ProEditorProject) => ProEditorProject) => {
    const prev = projectRef.current;
    setUndoStack((u) => [...u.slice(-39), prev]);
    setRedoStack([]);
    const next = { ...updater(prev), updatedAt: new Date().toISOString() };
    projectRef.current = next;
    setProject(next);
  }, []);

  const handleUndo = useCallback(() => {
    const u = undoRef.current;
    if (u.length === 0) return;
    const last = u[u.length - 1];
    const current = projectRef.current;
    setUndoStack(u.slice(0, -1));
    setRedoStack((r) => [...r.slice(-39), current]);
    projectRef.current = last;
    setProject(last);
  }, []);

  const handleRedo = useCallback(() => {
    const r = redoRef.current;
    if (r.length === 0) return;
    const last = r[r.length - 1];
    const current = projectRef.current;
    setRedoStack(r.slice(0, -1));
    setUndoStack((u) => [...u.slice(-39), current]);
    projectRef.current = last;
    setProject(last);
  }, []);

  // Auto-save to localStorage (debounced 1.5s, strips transient blob URLs)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const serializable: ProEditorProject = {
          ...project,
          clips: project.clips.map((c) => ({ ...c, sourceUrl: undefined })),
        };
        const updatedList = [
          serializable,
          ...savedProjects.filter((p) => p.id !== serializable.id),
        ].slice(0, 12);
        localStorage.setItem(LOCAL_PROJECTS_KEY, JSON.stringify(updatedList));
        setSavedProjects(updatedList);
      } catch {
        // Ignore storage quota issues
      }
    }, 1500);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project]);

  // Canvas dimensions from active aspect ratio
  const previewDims = useMemo(() => {
    if (project.aspectRatio === '9:16') return { w: 540, h: 960 };
    if (project.aspectRatio === '1:1') return { w: 720, h: 720 };
    return { w: 960, h: 540 };
  }, [project.aspectRatio]);

  // Smooth single RAF loop driven by refs (no per-frame teardown)
  useEffect(() => {
    let raf = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.1, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;

      let activeTime = currentTimeRef.current;
      if (playingRef.current) {
        const next = activeTime + dt;
        if (next >= totalDurationRef.current) {
          playingRef.current = false;
          setPlaying(false);
          activeTime = 0;
        } else {
          activeTime = next;
        }
        currentTimeRef.current = activeTime;
        setCurrentTime(activeTime);
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          renderCompositionFrame({
            ctx,
            width: canvas.width,
            height: canvas.height,
            currentTime: activeTime,
            tracks: projectRef.current.tracks,
            clips: projectRef.current.clips,
            mediaMap: mediaMapRef.current,
            showSafeZones: showSafeZonesRef.current,
          });
        }
      }
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  // Cleanup Web Audio EQ context on unmount
  useEffect(() => {
    return () => {
      mediaMapRef.current.forEach((m) => {
        if (m instanceof HTMLVideoElement) m.pause();
      });
      audioMapRef.current.forEach((a) => a.pause());
      if (audioEqCtxRef.current) {
        void audioEqCtxRef.current.close().catch(() => {});
        audioEqCtxRef.current = null;
      }
    };
  }, []);

  // Sync HTMLVideo / HTMLAudio playback & volume/speed with timeline clock
  useEffect(() => {
    const mutedTrackIds = new Set(project.tracks.filter((t) => t.muted).map((t) => t.id));

    project.clips.forEach((clip) => {
      const inRange = currentTime >= clip.startTime && currentTime < clip.startTime + clip.duration;
      const localTime = Math.max(0, currentTime - clip.startTime);

      // Video sync
      const vid = mediaMapRef.current.get(clip.id);
      if (vid instanceof HTMLVideoElement) {
        vid.playbackRate = Math.max(0.25, Math.min(4, clip.speed));
        vid.muted = mutedTrackIds.has(clip.trackId) || clip.audio.volume <= 0;
        vid.volume = Math.max(0, Math.min(1, clip.audio.volume));
        const rawTarget = clip.reversed
          ? Math.max(0, clip.outPoint - localTime * clip.speed)
          : clip.inPoint + localTime * clip.speed;
        if (playing && inRange) {
          if (Math.abs(vid.currentTime - rawTarget) > (clip.reversed ? 0.08 : 0.35)) {
            vid.currentTime = rawTarget;
          }
          if (clip.reversed) {
            if (!vid.paused) vid.pause();
          } else if (vid.paused) {
            void vid.play().catch(() => {});
          }
        } else {
          if (!vid.paused) vid.pause();
          if (inRange && Math.abs(vid.currentTime - rawTarget) > 0.08) {
            vid.currentTime = rawTarget;
          }
        }
      }

      // Audio sync with fade in/out gain envelope + real 3-band Web Audio EQ
      const aud = audioMapRef.current.get(clip.id);
      if (aud) {
        let gain = clip.audio.volume;
        if (clip.audio.fadeIn > 0 && localTime < clip.audio.fadeIn) {
          gain *= localTime / clip.audio.fadeIn;
        }
        const rem = clip.duration - localTime;
        if (clip.audio.fadeOut > 0 && rem < clip.audio.fadeOut) {
          gain *= Math.max(0, rem / clip.audio.fadeOut);
        }
        aud.muted = mutedTrackIds.has(clip.trackId);
        aud.volume = Math.max(0, Math.min(1, gain));

        const eqNodes = audioEqNodesRef.current.get(clip.id);
        if (eqNodes) {
          eqNodes.low.gain.value = clip.audio.eqLow;
          eqNodes.mid.gain.value = clip.audio.eqMid;
          eqNodes.high.gain.value = clip.audio.eqHigh;
        }

        if (playing && inRange) {
          if (audioEqCtxRef.current?.state === 'suspended') {
            void audioEqCtxRef.current.resume().catch(() => {});
          }
          const target = clip.inPoint + localTime * clip.speed;
          if (Math.abs(aud.currentTime - target) > 0.35) aud.currentTime = target;
          if (aud.paused) void aud.play().catch(() => {});
        } else if (!aud.paused) {
          aud.pause();
        }
      }
    });
  }, [playing, currentTime, project.clips, project.tracks]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space') {
        e.preventDefault();
        setPlaying((p) => !p);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if (e.key.toLowerCase() === 's' && !e.metaKey && !e.ctrlKey) {
        handleSplitClip();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedClipId) {
          e.preventDefault();
          handleDeleteClip();
        }
      } else if (e.key === 'ArrowLeft') {
        setCurrentTime((t) => Math.max(0, t - 1 / project.fps));
      } else if (e.key === 'ArrowRight') {
        setCurrentTime((t) => Math.min(totalDuration, t + 1 / project.fps));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const attachAudioEqChain = (clipId: string, audio: HTMLAudioElement) => {
    try {
      if (!audioEqCtxRef.current) audioEqCtxRef.current = new AudioContext();
      const ctx = audioEqCtxRef.current;
      const src = ctx.createMediaElementSource(audio);
      const low = ctx.createBiquadFilter();
      low.type = 'lowshelf';
      low.frequency.value = 220;
      const mid = ctx.createBiquadFilter();
      mid.type = 'peaking';
      mid.frequency.value = 1500;
      mid.Q.value = 1.0;
      const high = ctx.createBiquadFilter();
      high.type = 'highshelf';
      high.frequency.value = 5000;
      src.connect(low);
      low.connect(mid);
      mid.connect(high);
      high.connect(ctx.destination);
      audioEqNodesRef.current.set(clipId, { low, mid, high });
    } catch {
      // Fall back cleanly to plain HTMLAudioElement volume/fade playback
    }
  };

  // Upload real video, image, or audio media
  const handleUploadMedia = (files: FileList | null) => {
    if (!files) return;
    Array.from(files).forEach((file) => {
      const url = URL.createObjectURL(file);
      const id = makeId('clip');
      fileMapRef.current.set(id, file);

      if (file.type.startsWith('video/')) {
        const video = document.createElement('video');
        video.src = url;
        video.preload = 'auto';
        video.playsInline = true;
        video.onerror = () => {
          URL.revokeObjectURL(url);
          fileMapRef.current.delete(id);
          setAiMessage(`Could not load video "${file.name}". Try MP4 or WebM.`);
        };
        video.onloadedmetadata = () => {
          const dur = Number.isFinite(video.duration) ? Math.max(1, Number(video.duration.toFixed(2))) : 8;
          mediaMapRef.current.set(id, video);
          commitProject((prev) => {
            const videoTrack = prev.tracks.find((t) => t.type === 'video') || prev.tracks[0];
            const existingEnd = prev.clips
              .filter((c) => c.trackId === videoTrack.id)
              .reduce((m, c) => Math.max(m, c.startTime + c.duration), 0);
            return {
              ...prev,
              clips: [
                ...prev.clips,
                {
                  id,
                  trackId: videoTrack.id,
                  type: 'video',
                  name: file.name,
                  startTime: Number(existingEnd.toFixed(2)),
                  duration: dur,
                  inPoint: 0,
                  outPoint: dur,
                  speed: 1,
                  sourceDuration: dur,
                  sourceUrl: url,
                  colorGrade: { ...DEFAULT_COLOR_GRADE },
                  effects: { ...DEFAULT_EFFECTS },
                  transition: 'fade',
                  transitionDuration: 0.4,
                  chromaKey: { ...DEFAULT_CHROMA },
                  audio: { ...DEFAULT_AUDIO },
                  keyframes: [],
                  fitMode: 'cover',
                },
              ],
            };
          });
          setSelectedClipId(id);
        };
      } else if (file.type.startsWith('image/')) {
        const img = new Image();
        img.onerror = () => {
          URL.revokeObjectURL(url);
          fileMapRef.current.delete(id);
          setAiMessage(`Could not decode image "${file.name}". Try PNG, JPG, or WebP.`);
        };
        img.onload = () => {
          mediaMapRef.current.set(id, img);
          commitProject((prev) => {
            const overlayTrack = prev.tracks.find((t) => t.type === 'overlay') || prev.tracks[0];
            return {
              ...prev,
              clips: [
                ...prev.clips,
                {
                  id,
                  trackId: overlayTrack.id,
                  type: 'image',
                  name: file.name,
                  startTime: Number(currentTimeRef.current.toFixed(2)),
                  duration: 5,
                  inPoint: 0,
                  outPoint: 5,
                  speed: 1,
                  sourceDuration: 60,
                  sourceUrl: url,
                  colorGrade: { ...DEFAULT_COLOR_GRADE },
                  effects: { ...DEFAULT_EFFECTS },
                  transition: 'fade',
                  transitionDuration: 0.4,
                  chromaKey: { ...DEFAULT_CHROMA },
                  audio: { ...DEFAULT_AUDIO },
                  keyframes: [],
                  fitMode: 'contain',
                },
              ],
            };
          });
          setSelectedClipId(id);
        };
        img.src = url;
      } else if (file.type.startsWith('audio/')) {
        const audio = new Audio(url);
        audio.onerror = () => {
          URL.revokeObjectURL(url);
          fileMapRef.current.delete(id);
          setAiMessage(`Could not decode audio "${file.name}". Try MP3, WAV, or M4A.`);
        };
        audio.onloadedmetadata = () => {
          const dur = Number.isFinite(audio.duration) ? Math.max(1, Number(audio.duration.toFixed(2))) : 10;
          audioMapRef.current.set(id, audio);
          attachAudioEqChain(id, audio);
          commitProject((prev) => {
            const audioTrack = prev.tracks.find((t) => t.type === 'audio') || prev.tracks[prev.tracks.length - 1];
            return {
              ...prev,
              clips: [
                ...prev.clips,
                {
                  id,
                  trackId: audioTrack.id,
                  type: 'audio',
                  name: file.name,
                  startTime: Number(currentTimeRef.current.toFixed(2)),
                  duration: dur,
                  inPoint: 0,
                  outPoint: dur,
                  speed: 1,
                  sourceDuration: dur,
                  sourceUrl: url,
                  colorGrade: { ...DEFAULT_COLOR_GRADE },
                  effects: { ...DEFAULT_EFFECTS },
                  transition: 'none',
                  transitionDuration: 0,
                  chromaKey: { ...DEFAULT_CHROMA },
                  audio: { ...DEFAULT_AUDIO },
                  keyframes: [],
                  fitMode: 'contain',
                },
              ],
            };
          });
          setSelectedClipId(id);
          void detectAudioBeats(url).then(({ peaks }) => {
            if (peaks.length > 0) {
              setWaveforms((prev) => ({ ...prev, [id]: peaks }));
            }
          });
        };
      } else {
        URL.revokeObjectURL(url);
        fileMapRef.current.delete(id);
        setAiMessage(`Unsupported file type "${file.name}". Use video, image, or audio files.`);
      }
    });
    if (mediaInputRef.current) mediaInputRef.current.value = '';
  };

  const handleAddTextLayer = (template: TextTemplate, sampleText: string, animation: TextAnimation) => {
    const id = makeId('txt');
    const track = project.tracks.find((t) => t.type === 'text') || project.tracks[0];
    commitProject((prev) => ({
      ...prev,
      clips: [
        ...prev.clips,
        {
          id,
          trackId: track.id,
          type: 'text',
          name: sampleText.slice(0, 20),
          startTime: Number(currentTime.toFixed(2)),
          duration: 4,
          inPoint: 0,
          outPoint: 4,
          speed: 1,
          sourceDuration: 4,
          colorGrade: { ...DEFAULT_COLOR_GRADE },
          effects: { ...DEFAULT_EFFECTS },
          transition: 'fade',
          transitionDuration: 0.3,
          chromaKey: { ...DEFAULT_CHROMA },
          audio: { ...DEFAULT_AUDIO },
          keyframes: [],
          fitMode: 'contain',
          textStyle: {
            text: sampleText,
            fontFamily: 'Outfit',
            fontSize: template === 'title_card' ? 88 : template === 'lower_third' ? 46 : 62,
            color: '#FFFFFF',
            accentColor: '#38BDF8',
            strokeColor: '#09090F',
            strokeWidth: 0,
            shadow3D: template === 'title_card',
            animation,
            template,
            align: 'center',
          },
        },
      ],
    }));
    setSelectedClipId(id);
  };

  const updateSelectedClip = (updater: (clip: TimelineClip) => TimelineClip) => {
    if (!selectedClipId) return;
    commitProject((prev) => ({
      ...prev,
      clips: prev.clips.map((c) => (c.id === selectedClipId ? updater(c) : c)),
    }));
  };

  const handleSplitClip = () => {
    if (!selectedClip) return;
    if (currentTime <= selectedClip.startTime + 0.25 || currentTime >= selectedClip.startTime + selectedClip.duration - 0.25) {
      setAiMessage('Move the playhead inside the selected clip to split it.');
      return;
    }
    const offset = currentTime - selectedClip.startTime;
    const secondId = makeId('clip');
    const origMedia = mediaMapRef.current.get(selectedClip.id);
    if (origMedia) mediaMapRef.current.set(secondId, origMedia);
    const origAudio = audioMapRef.current.get(selectedClip.id);
    if (origAudio) audioMapRef.current.set(secondId, origAudio);
    const origFile = fileMapRef.current.get(selectedClip.id);
    if (origFile) fileMapRef.current.set(secondId, origFile);

    const firstHalf: TimelineClip = {
      ...selectedClip,
      duration: Number(offset.toFixed(2)),
      outPoint: Number((selectedClip.inPoint + offset * selectedClip.speed).toFixed(2)),
    };
    const secondHalf: TimelineClip = {
      ...selectedClip,
      id: secondId,
      name: `${selectedClip.name} (2)`,
      startTime: Number(currentTime.toFixed(2)),
      duration: Number((selectedClip.duration - offset).toFixed(2)),
      inPoint: Number((selectedClip.inPoint + offset * selectedClip.speed).toFixed(2)),
    };
    commitProject((prev) => ({
      ...prev,
      clips: prev.clips.flatMap((c) => (c.id === selectedClip.id ? [firstHalf, secondHalf] : [c])),
    }));
    setSelectedClipId(secondId);
  };

  const handleDeleteClip = () => {
    if (!selectedClipId) return;
    commitProject((prev) => ({
      ...prev,
      clips: prev.clips.filter((c) => c.id !== selectedClipId),
    }));
    setSelectedClipId(null);
  };

  const handleDuplicateClip = () => {
    if (!selectedClip) return;
    const newId = makeId('clip');
    const origMedia = mediaMapRef.current.get(selectedClip.id);
    if (origMedia) mediaMapRef.current.set(newId, origMedia);
    const origAudio = audioMapRef.current.get(selectedClip.id);
    if (origAudio) audioMapRef.current.set(newId, origAudio);
    const origFile = fileMapRef.current.get(selectedClip.id);
    if (origFile) fileMapRef.current.set(newId, origFile);
    const clone: TimelineClip = {
      ...selectedClip,
      id: newId,
      name: `${selectedClip.name} Copy`,
      startTime: Number((selectedClip.startTime + selectedClip.duration + 0.1).toFixed(2)),
    };
    commitProject((prev) => ({ ...prev, clips: [...prev.clips, clone] }));
    setSelectedClipId(newId);
  };

  const handleMergeAdjacent = () => {
    if (!selectedClip) return;
    const sameTrack = project.clips
      .filter((c) => c.trackId === selectedClip.trackId)
      .sort((a, b) => a.startTime - b.startTime);
    const idx = sameTrack.findIndex((c) => c.id === selectedClip.id);
    const next = sameTrack[idx + 1];
    if (!next) {
      setAiMessage('No adjacent clip to merge on this track.');
      return;
    }
    if (next.type !== selectedClip.type) {
      setAiMessage('Cannot merge different layer types on the same track.');
      return;
    }
    const mergedDuration = Number((next.startTime + next.duration - selectedClip.startTime).toFixed(2));
    const mergedOut = Number((selectedClip.inPoint + mergedDuration * selectedClip.speed).toFixed(2));
    commitProject((prev) => ({
      ...prev,
      clips: prev.clips
        .filter((c) => c.id !== next.id)
        .map((c) => (c.id === selectedClip.id ? { ...c, duration: mergedDuration, outPoint: mergedOut } : c)),
    }));
    setAiMessage(`Merged "${selectedClip.name}" and "${next.name}".`);
  };

  const handleAddTrack = (type: TrackType) => {
    const count = project.tracks.filter((t) => t.type === type).length + 1;
    const newTrack: TimelineTrack = {
      id: makeId(`tr_${type}`),
      name: `${type[0].toUpperCase() + type.slice(1)} ${count}`,
      type,
      muted: false,
      hidden: false,
      locked: false,
    };
    commitProject((prev) => ({
      ...prev,
      tracks: type === 'audio' ? [...prev.tracks, newTrack] : [newTrack, ...prev.tracks],
    }));
  };

  // Real AI Tools handlers
  const handleAutoColor = () => {
    if (!canvasRef.current || !selectedClip) {
      setAiMessage('Select a video, image, or background clip first.');
      return;
    }
    const patch = computeAutoColorGrade(canvasRef.current);
    updateSelectedClip((c) => ({ ...c, colorGrade: { ...c.colorGrade, ...patch } }));
    setAiMessage('Applied real pixel-histogram auto color balance.');
  };

  const handleSceneDetect = async () => {
    if (!selectedClip?.sourceUrl || selectedClip.type !== 'video') {
      setAiMessage('Upload and select a video clip to run scene change detection.');
      return;
    }
    setAiBusy('scenes');
    setAiMessage(null);
    const markers = await detectVideoScenes(selectedClip.sourceUrl, selectedClip.duration);
    commitProject((prev) => ({
      ...prev,
      sceneMarkers: Array.from(new Set([...prev.sceneMarkers, ...markers.map((m) => Number((selectedClip.startTime + m).toFixed(2)))])).sort((a, b) => a - b),
    }));
    setAiBusy(null);
    setAiMessage(`Detected ${markers.length} real scene transitions and pinned markers on the timeline.`);
  };

  const handleBeatSync = async () => {
    const audioClip =
      (selectedClip?.sourceUrl && (selectedClip.type === 'audio' || selectedClip.type === 'video')
        ? selectedClip
        : project.clips.find((c) => c.sourceUrl && (c.type === 'audio' || c.type === 'video'))) || null;
    if (!audioClip?.sourceUrl) {
      setAiMessage('Upload an audio or video clip first to detect musical beats.');
      return;
    }
    setAiBusy('beats');
    setAiMessage(null);
    const { beats, peaks } = await detectAudioBeats(audioClip.sourceUrl);
    if (peaks.length > 0) setWaveforms((prev) => ({ ...prev, [audioClip.id]: peaks }));
    commitProject((prev) => ({
      ...prev,
      beatMarkers: beats.map((b) => Number((audioClip.startTime + b).toFixed(2))),
    }));
    setAiBusy(null);
    setAiMessage(`Detected ${beats.length} beat peaks — magnetic snapping is now locked to the rhythm.`);
  };

  const handleAutoCaptions = async () => {
    const target =
      (selectedClip && fileMapRef.current.has(selectedClip.id) ? selectedClip : null) ||
      project.clips.find((c) => fileMapRef.current.has(c.id) && (c.type === 'video' || c.type === 'audio'));
    if (!target) {
      setAiMessage('Upload a video or audio clip first to generate AI Auto Captions.');
      return;
    }
    const file = fileMapRef.current.get(target.id);
    if (!file || file.size > 12 * 1024 * 1024) {
      setAiMessage('Auto captions require an uploaded clip under 12 MB.');
      return;
    }
    setAiBusy('captions');
    setAiMessage(null);
    try {
      const { base64, mimeType } = await fileToBase64(file);
      const res = await fetch('/api/ai/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64: base64,
          mimeType,
          prompt: 'Transcribe all speech accurately into short punchy caption lines.',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Transcription failed');
      const lines = String(data.transcript)
        .split(/(?<=[.!?])\s+/)
        .map((s) => s.trim())
        .filter(Boolean);
      const textTrack = project.tracks.find((t) => t.type === 'text') || project.tracks[0];
      const segDur = Math.max(2, target.duration / Math.max(1, lines.length));
      const newCaps: TimelineClip[] = lines.map((line, idx) => ({
        id: makeId('cap'),
        trackId: textTrack.id,
        type: 'text',
        name: line.slice(0, 18),
        startTime: Number((target.startTime + idx * segDur).toFixed(2)),
        duration: Number(segDur.toFixed(2)),
        inPoint: 0,
        outPoint: Number(segDur.toFixed(2)),
        speed: 1,
        sourceDuration: Number(segDur.toFixed(2)),
        colorGrade: { ...DEFAULT_COLOR_GRADE },
        effects: { ...DEFAULT_EFFECTS },
        transition: 'none',
        transitionDuration: 0,
        chromaKey: { ...DEFAULT_CHROMA },
        audio: { ...DEFAULT_AUDIO },
        keyframes: [],
        fitMode: 'contain',
        textStyle: {
          text: line,
          fontFamily: 'Outfit',
          fontSize: 56,
          color: '#FFFFFF',
          accentColor: '#38BDF8',
          strokeColor: '#09090F',
          strokeWidth: 0,
          shadow3D: false,
          animation: 'karaoke',
          template: 'karaoke_bar',
          align: 'center',
        },
      }));
      commitProject((prev) => ({ ...prev, clips: [...prev.clips, ...newCaps] }));
      setAiMessage(`Added ${newCaps.length} karaoke caption clips synced across your timeline.`);
    } catch (err) {
      setAiMessage(err instanceof Error ? err.message : 'Auto caption request failed.');
    } finally {
      setAiBusy(null);
    }
  };

  const handleSaveCloud = async () => {
    const cleanJson = JSON.stringify({
      ...project,
      clips: project.clips.map((c) => ({ ...c, sourceUrl: undefined })),
    });
    if (cleanJson.length > 24500) {
      setSaveNotice('Local Backup saved (project too large for single cloud snapshot — remove unused clips to back up).');
      window.setTimeout(() => setSaveNotice(null), 4000);
      return;
    }
    if (user) {
      try {
        const saved = await saveStudioProject({
          id: cloudProjectId || undefined,
          title: `PRO EDIT: ${project.name}`.slice(0, 120),
          section: 'editor',
          toolId: 'vision-pro-editor',
          prompt: `${project.clips.length} clips · ${project.aspectRatio} · ${project.fps}fps`,
          content: cleanJson,
          aspectRatio: project.aspectRatio,
          duration: `${totalDuration.toFixed(1)}s`,
          quality: `${project.fps}fps`,
          status: 'saved',
        });
        if (saved) {
          setCloudProjectId(saved.id);
          setSaveNotice('Saved to Cloud & Local Backup');
        }
      } catch {
        setSaveNotice('Saved locally (Cloud backup failed — check sign-in & connection)');
      }
    } else {
      setSaveNotice('Saved to Local Backup (Sign in for Cloud)');
    }
    window.setTimeout(() => setSaveNotice(null), 3500);
  };

  const handleDuplicateProject = () => {
    const dup: ProEditorProject = {
      ...project,
      id: makeId('proj'),
      name: `${project.name} (Copy)`,
      updatedAt: new Date().toISOString(),
    };
    setCloudProjectId(null);
    setProject(dup);
    setSaveNotice('Project duplicated');
    window.setTimeout(() => setSaveNotice(null), 2500);
  };

  const handleLutUpload = async (file: File | null) => {
    if (!file || !selectedClip) return;
    try {
      const text = await file.text();
      const lines = text.split('\n');
      const titleLine = lines.find((l) => l.startsWith('TITLE'));
      let rSum = 0;
      let bSum = 0;
      let gSum = 0;
      let count = 0;
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#') || /^[A-Z]/.test(trimmed)) continue;
        const parts = trimmed.split(/\s+/).map(Number);
        if (parts.length === 3 && parts.every((n) => Number.isFinite(n))) {
          rSum += parts[0];
          gSum += parts[1];
          bSum += parts[2];
          count += 1;
        }
      }
      if (count > 0) {
        const rBias = rSum / count - 0.5;
        const gBias = gSum / count - 0.5;
        const bBias = bSum / count - 0.5;
        const temperature = Math.max(-60, Math.min(60, Math.round((rBias - bBias) * 200)));
        const tint = Math.max(-60, Math.min(60, Math.round((gBias - (rBias + bBias) / 2) * 180)));
        updateSelectedClip((c) => ({
          ...c,
          colorGrade: { ...c.colorGrade, temperature, tint, contrast: Math.min(140, c.colorGrade.contrast + 8) },
        }));
        setAiMessage(
          `Applied .cube color bias${titleLine ? ` (${titleLine.replace('TITLE', '').trim()})` : ''}: Temp ${temperature}, Tint ${tint}.`
        );
      } else {
        setAiMessage('Could not read numeric RGB entries from this .cube file.');
      }
    } catch {
      setAiMessage('Unable to read LUT file.');
    }
    if (lutInputRef.current) lutInputRef.current.value = '';
  };

  const handleSaveFramePng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (!blob) {
        setAiMessage('Could not capture frame from canvas.');
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-frame-${Math.round(currentTime * 100)}.png`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      setSaveNotice(`Saved PNG frame @ ${formatTimecode(currentTime, project.fps)}`);
      window.setTimeout(() => setSaveNotice(null), 2600);
    }, 'image/png');
  };

  const handleFreezeFrame = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const dataUrl = canvas.toDataURL('image/png');
      const img = new Image();
      const id = makeId('frz');
      img.onload = () => {
        mediaMapRef.current.set(id, img);
        const track = project.tracks.find((t) => t.type === 'video') || project.tracks[0];
        if (!track) return;
        commitProject((prev) => ({
          ...prev,
          clips: [
            ...prev.clips,
            {
              id,
              trackId: track.id,
              type: 'image',
              name: `Freeze @ ${currentTime.toFixed(1)}s`,
              sourceUrl: dataUrl,
              startTime: Number(currentTime.toFixed(2)),
              duration: 2.5,
              inPoint: 0,
              outPoint: 2.5,
              speed: 1,
              sourceDuration: 2.5,
              colorGrade: { ...DEFAULT_COLOR_GRADE },
              effects: { ...DEFAULT_EFFECTS },
              transition: 'none',
              transitionDuration: 0.2,
              chromaKey: { ...DEFAULT_CHROMA },
              audio: { ...DEFAULT_AUDIO },
              keyframes: [],
              fitMode: 'contain',
              freezeFrame: true,
            },
          ],
        }));
        setSelectedClipId(id);
        setAiMessage(`Captured 2.5s Freeze Frame @ ${formatTimecode(currentTime, project.fps)}.`);
      };
      img.src = dataUrl;
    } catch {
      setAiMessage('Freeze frame blocked by cross-origin media security.');
    }
  };

  const handleExtractAudio = () => {
    if (!selectedClip || selectedClip.type !== 'video') {
      setAiMessage('Select a video clip on the timeline first to extract its audio.');
      return;
    }
    if (!selectedClip.sourceUrl) {
      setAiMessage('This clip has no active local media file to extract audio from.');
      return;
    }
    const existingAudioTrack = project.tracks.find((t) => t.type === 'audio');
    const audioTrackId = existingAudioTrack?.id || makeId('trk');
    const newId = makeId('aud');
    const aud = new Audio(selectedClip.sourceUrl);
    aud.preload = 'auto';
    audioMapRef.current.set(newId, aud);
    const fileRef = fileMapRef.current.get(selectedClip.id);
    if (fileRef) fileMapRef.current.set(newId, fileRef);

    commitProject((prev) => ({
      ...prev,
      tracks: existingAudioTrack
        ? prev.tracks
        : [...prev.tracks, { id: audioTrackId, name: 'Extracted Audio', type: 'audio', muted: false, hidden: false, locked: false }],
      clips: [
        ...prev.clips,
        {
          id: newId,
          trackId: audioTrackId,
          type: 'audio',
          name: `${selectedClip.name} Audio`,
          sourceUrl: selectedClip.sourceUrl,
          startTime: selectedClip.startTime,
          duration: selectedClip.duration,
          inPoint: selectedClip.inPoint,
          outPoint: selectedClip.outPoint,
          speed: selectedClip.speed,
          sourceDuration: selectedClip.sourceDuration,
          colorGrade: { ...DEFAULT_COLOR_GRADE },
          effects: { ...DEFAULT_EFFECTS },
          transition: 'none',
          transitionDuration: 0,
          chromaKey: { ...DEFAULT_CHROMA },
          audio: { ...selectedClip.audio },
          keyframes: [],
          fitMode: 'contain',
        },
      ],
    }));
    setSelectedClipId(newId);
    setAiMessage(`Extracted audio clip from "${selectedClip.name}".`);
  };

  const handleFullscreenPreview = () => {
    if (monitorWrapRef.current?.requestFullscreen) {
      void monitorWrapRef.current.requestFullscreen().catch(() => {
        setAiMessage('Fullscreen preview is blocked by this browser frame.');
      });
    } else {
      setAiMessage('Fullscreen preview is not supported in this browser.');
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Studio Command Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#11131E] px-4 py-3">
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          {onBackToDashboard && (
            <button
              type="button"
              onClick={onBackToDashboard}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-2 text-xs font-medium text-[#E2E6F5] transition hover:bg-white/[0.08]"
              aria-label="Back to Dashboard"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Dashboard</span>
            </button>
          )}
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-sky-500 text-white shrink-0">
            <Film className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-display text-sm font-bold tracking-tight text-white whitespace-nowrap">
                VISION AI PRO EDITOR
              </span>
              <span className="hidden sm:inline text-xs text-[#717994]">· Edit Beyond Limits.</span>
            </div>
            <input
              value={project.name}
              onChange={(e) => commitProject((p) => ({ ...p, name: e.target.value }))}
              className="w-48 bg-transparent text-xs text-[#A1A8C0] outline-none hover:text-white focus:text-white"
              aria-label="Project title"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleUndo}
            disabled={undoStack.length === 0}
            title="Undo (Ctrl+Z)"
            className="rounded-lg border border-white/10 p-2 text-[#A1A8C0] hover:text-white disabled:opacity-35"
          >
            <Undo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={redoStack.length === 0}
            title="Redo (Ctrl+Shift+Z)"
            className="rounded-lg border border-white/10 p-2 text-[#A1A8C0] hover:text-white disabled:opacity-35"
          >
            <Redo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setProjectsOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-2 text-xs font-medium text-[#E2E6F5] hover:bg-white/5"
          >
            <FolderOpen className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Projects</span>
          </button>
          <button
            type="button"
            onClick={handleDuplicateProject}
            title="Duplicate project"
            className="rounded-lg border border-white/10 p-2 text-[#A1A8C0] hover:text-white"
          >
            <Copy className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleSaveCloud}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-medium text-white hover:bg-white/[0.08]"
          >
            <Save className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Save</span>
          </button>
          <button
            type="button"
            onClick={() => setExportOpen(true)}
            className="vision-gradient-btn inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-white"
          >
            <Download className="h-3.5 w-3.5" />
            Export
          </button>
        </div>
      </div>

      {(saveNotice || aiMessage) && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-violet-400/25 bg-violet-500/[0.08] px-4 py-2.5 text-xs text-violet-100">
          <span className="inline-flex items-center gap-2">
            {saveNotice ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <Sparkles className="h-3.5 w-3.5 text-sky-300" />}
            {saveNotice || aiMessage}
          </span>
          <button
            type="button"
            onClick={() => {
              setSaveNotice(null);
              setAiMessage(null);
            }}
            className="text-[#A1A8C0] hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Main 3-Zone Workspace */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Left Tools Rail + Drawer */}
        <div className="flex flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#11131E] xl:col-span-4">
          {/* Tab Strip (scrollable on mobile) */}
          <div className="flex overflow-x-auto vision-subtle-scroll border-b border-white/[0.07] bg-[#0C0E18] px-1.5 py-1.5 gap-1">
            {[
              { id: 'templates' as const, label: 'Templates', icon: LayoutTemplate },
              { id: 'media' as const, label: 'Media', icon: Upload },
              { id: 'text' as const, label: 'Text', icon: Type },
              { id: 'effects' as const, label: 'Effects', icon: Sparkles },
              { id: 'color' as const, label: 'Color', icon: Palette },
              { id: 'audio' as const, label: 'Audio', icon: Music },
              { id: 'keyframes' as const, label: 'Motion', icon: Layers },
              { id: 'ai' as const, label: 'AI Tools', icon: Wand2 },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-[11px] font-medium whitespace-nowrap shrink-0 transition ${
                    active ? 'bg-violet-600 text-white' : 'text-[#A1A8C0] hover:bg-white/[0.05] hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="h-[360px] overflow-y-auto vision-subtle-scroll p-4 xl:h-[430px]">
            {/* TEMPLATES */}
            {activeTab === 'templates' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-[#717994]">10 built-in multi-layer templates:</p>
                  {onOpenTemplateCenter && (
                    <button
                      type="button"
                      onClick={onOpenTemplateCenter}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-fuchsia-400/35 bg-fuchsia-500/15 px-2.5 py-1 text-[11px] font-semibold text-fuchsia-200 transition hover:bg-fuchsia-500/25"
                    >
                      <LayoutTemplate className="h-3.5 w-3.5" />
                      Browse All 65+ Templates
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {PRO_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => {
                        const built = tpl.build();
                        setProject(built);
                        setSelectedClipId(built.clips[0]?.id || null);
                        setCurrentTime(0);
                        setPlaying(false);
                        setAiMessage(`Loaded "${tpl.name}" template (${tpl.aspectRatio} · ${tpl.fps}fps).`);
                      }}
                      className="group overflow-hidden rounded-xl border border-white/[0.08] bg-[#0B0D16] text-left transition hover:border-violet-400/50"
                    >
                      <div
                        className="flex h-16 items-end justify-between p-2.5"
                        style={{ background: `linear-gradient(135deg, ${tpl.gradientFrom}, ${tpl.gradientTo})` }}
                      >
                        <span className="font-mono text-[10px] text-white/90">{tpl.aspectRatio}</span>
                        <span className="font-mono text-[10px] text-white/90">{tpl.fps}fps</span>
                      </div>
                      <div className="p-2.5">
                        <p className="text-xs font-semibold text-white group-hover:text-violet-200">{tpl.name}</p>
                        <p className="mt-0.5 text-[10px] text-[#717994] line-clamp-2">{tpl.description}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* MEDIA */}
            {activeTab === 'media' && (
              <div className="space-y-4">
                <input
                  ref={mediaInputRef}
                  type="file"
                  accept="video/*,image/*,audio/*"
                  multiple
                  onChange={(e) => handleUploadMedia(e.target.files)}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => mediaInputRef.current?.click()}
                  className="flex w-full flex-col items-center justify-center rounded-xl border border-dashed border-white/20 bg-white/[0.02] p-6 text-center transition hover:border-violet-400/55 hover:bg-violet-500/[0.06]"
                >
                  <Upload className="mb-2 h-6 w-6 text-violet-300" />
                  <span className="text-xs font-semibold text-white">Import Video, Image, or Audio</span>
                  <span className="mt-1 text-[11px] text-[#717994]">MP4, WebM, PNG, JPG, MP3, WAV</span>
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const id = makeId('col');
                      const track = project.tracks.find((t) => t.type === 'video') || project.tracks[0];
                      commitProject((prev) => ({
                        ...prev,
                        clips: [
                          ...prev.clips,
                          {
                            id,
                            trackId: track.id,
                            type: 'color',
                            name: 'Cinema Gradient',
                            startTime: Number(currentTime.toFixed(2)),
                            duration: 4,
                            inPoint: 0,
                            outPoint: 4,
                            speed: 1,
                            sourceDuration: 4,
                            colorFill: '#1E1B4B',
                            colorAccent: '#2563EB',
                            colorGrade: { ...DEFAULT_COLOR_GRADE },
                            effects: { ...DEFAULT_EFFECTS },
                            transition: 'fade',
                            transitionDuration: 0.4,
                            chromaKey: { ...DEFAULT_CHROMA },
                            audio: { ...DEFAULT_AUDIO },
                            keyframes: [],
                            fitMode: 'cover',
                          },
                        ],
                      }));
                      setSelectedClipId(id);
                    }}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-[#0B0D16] py-2.5 text-xs text-white hover:border-violet-400/40"
                  >
                    <Plus className="h-3.5 w-3.5" /> Color Scene
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddTextLayer('title_card', 'NEW TITLE', 'pop')}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-[#0B0D16] py-2.5 text-xs text-white hover:border-violet-400/40"
                  >
                    <Plus className="h-3.5 w-3.5" /> Text Layer
                  </button>
                </div>

                <div className="space-y-1.5">
                  <p className="text-[11px] font-medium text-[#717994]">Clip Speed & Framing (Selected)</p>
                  {selectedClip ? (
                    <div className="space-y-3 rounded-xl border border-white/[0.07] bg-[#0B0D16] p-3">
                      <p className="truncate text-xs font-medium text-white">{selectedClip.name}</p>
                      <div className="grid grid-cols-5 gap-1">
                        {[0.25, 0.5, 1, 1.5, 2].map((sp) => (
                          <button
                            key={sp}
                            type="button"
                            onClick={() => updateSelectedClip((c) => ({ ...c, speed: sp }))}
                            className={`rounded py-1 font-mono text-[10px] ${
                              selectedClip.speed === sp ? 'bg-violet-600 text-white' : 'border border-white/10 text-[#A1A8C0]'
                            }`}
                          >
                            {sp}×
                          </button>
                        ))}
                      </div>
                      <div className="grid grid-cols-3 gap-1">
                        {(['contain', 'cover', 'blur_fill'] as const).map((fm) => (
                          <button
                            key={fm}
                            type="button"
                            onClick={() => updateSelectedClip((c) => ({ ...c, fitMode: fm }))}
                            className={`rounded py-1 text-[10px] capitalize ${
                              selectedClip.fitMode === fm ? 'bg-violet-600 text-white' : 'border border-white/10 text-[#A1A8C0]'
                            }`}
                          >
                            {fm.replace('_', ' ')}
                          </button>
                        ))}
                      </div>

                      {/* Transform, Flip, Rotate, Reverse */}
                      <div className="border-t border-white/[0.06] pt-2.5 space-y-2">
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-[#717994]">Transform & Playback</p>
                        <div className="grid grid-cols-4 gap-1">
                          <button
                            type="button"
                            onClick={() => updateSelectedClip((c) => ({ ...c, flipX: !c.flipX }))}
                            className={`inline-flex items-center justify-center gap-1 rounded py-1.5 text-[10px] ${
                              selectedClip.flipX ? 'bg-violet-600 text-white' : 'border border-white/10 text-[#A1A8C0] hover:text-white'
                            }`}
                            title="Mirror Horizontal"
                          >
                            <FlipHorizontal2 className="h-3 w-3" /> H
                          </button>
                          <button
                            type="button"
                            onClick={() => updateSelectedClip((c) => ({ ...c, flipY: !c.flipY }))}
                            className={`inline-flex items-center justify-center gap-1 rounded py-1.5 text-[10px] ${
                              selectedClip.flipY ? 'bg-violet-600 text-white' : 'border border-white/10 text-[#A1A8C0] hover:text-white'
                            }`}
                            title="Flip Vertical"
                          >
                            <FlipVertical2 className="h-3 w-3" /> V
                          </button>
                          <button
                            type="button"
                            onClick={() => updateSelectedClip((c) => ({ ...c, rotate: ((c.rotate || 0) + 90) % 360 }))}
                            className="inline-flex items-center justify-center gap-1 rounded border border-white/10 py-1.5 text-[10px] text-[#A1A8C0] hover:text-white"
                            title="Rotate 90°"
                          >
                            <RotateCw className="h-3 w-3" /> {selectedClip.rotate || 0}°
                          </button>
                          <button
                            type="button"
                            onClick={() => updateSelectedClip((c) => ({ ...c, reversed: !c.reversed }))}
                            className={`rounded py-1.5 text-[10px] font-medium ${
                              selectedClip.reversed ? 'bg-sky-600 text-white' : 'border border-white/10 text-[#A1A8C0] hover:text-white'
                            }`}
                            title="Toggle Reverse Playback"
                          >
                            Rev
                          </button>
                        </div>

                        <ProSlider
                          label="Crop / Zoom"
                          value={selectedClip.cropZoom ?? 1}
                          min={0.5}
                          max={3}
                          step={0.05}
                          onChange={(n) => updateSelectedClip((c) => ({ ...c, cropZoom: n }))}
                        />
                      </div>

                      {/* Mask Shapes */}
                      <div className="border-t border-white/[0.06] pt-2.5 space-y-2">
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-[#717994]">Mask Shape</p>
                        <div className="grid grid-cols-3 gap-1">
                          {(
                            [
                              ['none', 'None'],
                              ['circle', 'Circle'],
                              ['rounded', 'Rounded'],
                              ['split_left', 'Split L'],
                              ['split_right', 'Split R'],
                              ['cinema_bar', 'Cinema'],
                            ] as Array<[MaskShape, string]>
                          ).map(([id, label]) => (
                            <button
                              key={id}
                              type="button"
                              onClick={() => updateSelectedClip((c) => ({ ...c, maskShape: id }))}
                              className={`rounded py-1 text-[10px] ${
                                (selectedClip.maskShape || 'none') === id
                                  ? 'bg-violet-600 text-white'
                                  : 'border border-white/10 text-[#A1A8C0] hover:text-white'
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Border & Extract Audio */}
                      <div className="border-t border-white/[0.06] pt-2.5 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-semibold uppercase tracking-wide text-[#717994]">Border</span>
                          <input
                            type="color"
                            value={selectedClip.borderColor || '#ffffff'}
                            onChange={(e) => updateSelectedClip((c) => ({ ...c, borderColor: e.target.value }))}
                            className="h-5 w-7 cursor-pointer rounded bg-transparent"
                            aria-label="Border color"
                          />
                        </div>
                        <ProSlider
                          label="Border Width"
                          value={selectedClip.borderWidth ?? 0}
                          min={0}
                          max={24}
                          step={1}
                          onChange={(n) => updateSelectedClip((c) => ({ ...c, borderWidth: n }))}
                        />
                        {selectedClip.type === 'video' && (
                          <button
                            type="button"
                            onClick={handleExtractAudio}
                            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-emerald-400/30 bg-emerald-500/10 py-1.5 text-[11px] font-medium text-emerald-200 hover:bg-emerald-500/20"
                          >
                            <Volume2 className="h-3.5 w-3.5" /> Extract Audio to Track
                          </button>
                        )}
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-[#5B637E]">Select a clip on the timeline to tweak speed & framing.</p>
                  )}
                </div>
              </div>
            )}

            {/* TEXT & CAPTIONS */}
            {activeTab === 'text' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { tpl: 'title_card' as const, label: '3D Title Card', sample: 'EPIC TITLE', anim: 'pop' as const },
                    { tpl: 'neon_hook' as const, label: 'Neon Hook Bar', sample: 'WATCH THIS', anim: 'pop' as const },
                    { tpl: 'lower_third' as const, label: 'Lower Third', sample: 'Alex Morgan · Director', anim: 'slide_up' as const },
                    { tpl: 'cinema_sub' as const, label: 'Cinema Subtitle', sample: 'The story begins now.', anim: 'fade' as const },
                    { tpl: 'karaoke_bar' as const, label: 'Karaoke Captions', sample: 'Edit beyond limits with pro tools', anim: 'karaoke' as const },
                  ].map((item) => (
                    <button
                      key={item.tpl}
                      type="button"
                      onClick={() => handleAddTextLayer(item.tpl, item.sample, item.anim)}
                      className="rounded-xl border border-white/10 bg-[#0B0D16] p-3 text-left transition hover:border-violet-400/50"
                    >
                      <p className="text-xs font-semibold text-white">{item.label}</p>
                      <p className="mt-0.5 text-[10px] text-[#717994]">+ Add to timeline</p>
                    </button>
                  ))}
                </div>

                {selectedClip?.type === 'text' && selectedClip.textStyle ? (
                  <div className="space-y-3 border-t border-white/[0.07] pt-3">
                    <textarea
                      rows={2}
                      value={selectedClip.textStyle.text}
                      onChange={(e) =>
                        updateSelectedClip((c) => ({
                          ...c,
                          name: e.target.value.slice(0, 20) || 'Text',
                          textStyle: c.textStyle ? { ...c.textStyle, text: e.target.value } : undefined,
                        }))
                      }
                      className="w-full rounded-lg border border-white/10 bg-[#0B0D16] p-2.5 text-xs text-white outline-none focus:border-violet-500"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={selectedClip.textStyle.fontFamily}
                        onChange={(e) =>
                          updateSelectedClip((c) => ({
                            ...c,
                            textStyle: c.textStyle ? { ...c.textStyle, fontFamily: e.target.value } : undefined,
                          }))
                        }
                        className="rounded-lg border border-white/10 bg-[#0B0D16] px-2.5 py-2 text-xs text-white"
                      >
                        {TEXT_FONTS.map((f) => (
                          <option key={f} value={f}>{f}</option>
                        ))}
                      </select>
                      <select
                        value={selectedClip.textStyle.animation}
                        onChange={(e) =>
                          updateSelectedClip((c) => ({
                            ...c,
                            textStyle: c.textStyle
                              ? { ...c.textStyle, animation: e.target.value as TextAnimation }
                              : undefined,
                          }))
                        }
                        className="rounded-lg border border-white/10 bg-[#0B0D16] px-2.5 py-2 text-xs text-white"
                      >
                        {(['none', 'fade', 'pop', 'slide_up', 'typewriter', 'karaoke'] as TextAnimation[]).map((a) => (
                          <option key={a} value={a}>{a.replace('_', ' ')}</option>
                        ))}
                      </select>
                    </div>
                    <ProSlider
                      label="Font Size"
                      value={selectedClip.textStyle.fontSize}
                      min={24}
                      max={140}
                      onChange={(v) =>
                        updateSelectedClip((c) => ({
                          ...c,
                          textStyle: c.textStyle ? { ...c.textStyle, fontSize: v } : undefined,
                        }))
                      }
                    />
                    <div className="flex items-center justify-between gap-2 text-xs text-[#A1A8C0]">
                      <label className="flex items-center gap-1.5">
                        Text <input type="color" value={selectedClip.textStyle.color} onChange={(e) => updateSelectedClip((c) => ({ ...c, textStyle: c.textStyle ? { ...c.textStyle, color: e.target.value } : undefined }))} className="h-6 w-8 rounded bg-transparent" />
                      </label>
                      <label className="flex items-center gap-1.5">
                        Accent <input type="color" value={selectedClip.textStyle.accentColor} onChange={(e) => updateSelectedClip((c) => ({ ...c, textStyle: c.textStyle ? { ...c.textStyle, accentColor: e.target.value } : undefined }))} className="h-6 w-8 rounded bg-transparent" />
                      </label>
                      <label className="flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={selectedClip.textStyle.shadow3D}
                          onChange={(e) =>
                            updateSelectedClip((c) => ({
                              ...c,
                              textStyle: c.textStyle ? { ...c.textStyle, shadow3D: e.target.checked } : undefined,
                            }))
                          }
                          className="accent-violet-500"
                        />
                        3D Depth
                      </label>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-[#5B637E]">Add or select a Text layer on the timeline to customize styling.</p>
                )}
              </div>
            )}

            {/* EFFECTS & TRANSITIONS */}
            {activeTab === 'effects' && selectedClip && (
              <div className="space-y-4">
                <div>
                  <p className="mb-2 text-xs font-medium text-white">Transition</p>
                  <div className="flex flex-wrap gap-1.5">
                    {TRANSITIONS.map((tr) => (
                      <button
                        key={tr.id}
                        type="button"
                        onClick={() => updateSelectedClip((c) => ({ ...c, transition: tr.id }))}
                        className={`rounded-lg px-2.5 py-1.5 text-[11px] transition ${
                          selectedClip.transition === tr.id
                            ? 'bg-violet-600 text-white'
                            : 'border border-white/10 bg-[#0B0D16] text-[#A1A8C0]'
                        }`}
                      >
                        {tr.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-2.5 border-t border-white/[0.07] pt-3">
                  <p className="text-xs font-medium text-white">Cinematic & FX Intensity</p>
                  {([
                    ['cinematic', 'Cinematic Bars'],
                    ['glitch', 'Glitch Shift'],
                    ['rgbSplit', 'RGB Split'],
                    ['vhs', 'VHS Scanlines'],
                    ['motionBlur', 'Motion Blur'],
                    ['filmGrain', 'Film Grain'],
                    ['glow', 'Optical Glow'],
                    ['lightLeak', 'Light Leak'],
                    ['vignette', 'Vignette'],
                    ['blur', 'Gaussian Blur (px)', 20],
                  ] as const).map(([key, label, max]) => (
                    <ProSlider
                      key={key}
                      label={label}
                      value={selectedClip.effects[key]}
                      min={0}
                      max={max || 100}
                      onChange={(v) =>
                        updateSelectedClip((c) => ({
                          ...c,
                          effects: { ...c.effects, [key]: v },
                        }))
                      }
                    />
                  ))}
                  <button
                    type="button"
                    onClick={() => updateSelectedClip((c) => ({ ...c, effects: { ...DEFAULT_EFFECTS } }))}
                    className="w-full rounded-lg border border-white/10 py-1.5 text-xs text-[#A1A8C0] hover:text-white"
                  >
                    Reset All Effects
                  </button>
                </div>
              </div>
            )}

            {/* COLOR GRADING & LUTS */}
            {activeTab === 'color' && selectedClip && (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-medium text-white">LUT Presets</p>
                  <input
                    ref={lutInputRef}
                    type="file"
                    accept=".cube,.txt"
                    onChange={(e) => void handleLutUpload(e.target.files?.[0] || null)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => lutInputRef.current?.click()}
                    className="text-[11px] text-violet-300 hover:text-violet-200"
                  >
                    Import .cube
                  </button>
                </div>
                <select
                  value={selectedClip.colorGrade.lut}
                  onChange={(e) =>
                    updateSelectedClip((c) => ({
                      ...c,
                      colorGrade: { ...c.colorGrade, lut: e.target.value as LutPreset },
                    }))
                  }
                  className="w-full rounded-lg border border-white/10 bg-[#0B0D16] px-3 py-2 text-xs text-white"
                >
                  {LUT_OPTIONS.map((lut) => (
                    <option key={lut.id} value={lut.id}>{lut.label}</option>
                  ))}
                </select>
                <div className="space-y-2 border-t border-white/[0.07] pt-2">
                  <ProSlider label="Exposure" value={selectedClip.colorGrade.exposure} min={-100} max={100} onChange={(v) => updateSelectedClip((c) => ({ ...c, colorGrade: { ...c.colorGrade, exposure: v } }))} />
                  <ProSlider label="Brightness" value={selectedClip.colorGrade.brightness} min={20} max={200} onChange={(v) => updateSelectedClip((c) => ({ ...c, colorGrade: { ...c.colorGrade, brightness: v } }))} />
                  <ProSlider label="Contrast" value={selectedClip.colorGrade.contrast} min={20} max={200} onChange={(v) => updateSelectedClip((c) => ({ ...c, colorGrade: { ...c.colorGrade, contrast: v } }))} />
                  <ProSlider label="Saturation" value={selectedClip.colorGrade.saturation} min={0} max={220} onChange={(v) => updateSelectedClip((c) => ({ ...c, colorGrade: { ...c.colorGrade, saturation: v } }))} />
                  <ProSlider label="Temperature" value={selectedClip.colorGrade.temperature} min={-100} max={100} onChange={(v) => updateSelectedClip((c) => ({ ...c, colorGrade: { ...c.colorGrade, temperature: v } }))} />
                  <ProSlider label="Tint" value={selectedClip.colorGrade.tint} min={-100} max={100} onChange={(v) => updateSelectedClip((c) => ({ ...c, colorGrade: { ...c.colorGrade, tint: v } }))} />
                  <ProSlider label="Highlights" value={selectedClip.colorGrade.highlights} min={-100} max={100} onChange={(v) => updateSelectedClip((c) => ({ ...c, colorGrade: { ...c.colorGrade, highlights: v } }))} />
                  <ProSlider label="Shadows" value={selectedClip.colorGrade.shadows} min={-100} max={100} onChange={(v) => updateSelectedClip((c) => ({ ...c, colorGrade: { ...c.colorGrade, shadows: v } }))} />
                  <p className="pt-1 text-[11px] font-medium text-[#818CF8]">Curves (Lift / Gamma / Gain)</p>
                  <ProSlider label="Lift (Blacks)" value={selectedClip.colorGrade.curveLift} min={-50} max={50} onChange={(v) => updateSelectedClip((c) => ({ ...c, colorGrade: { ...c.colorGrade, curveLift: v } }))} />
                  <ProSlider label="Gamma (Mids)" value={selectedClip.colorGrade.curveGamma} min={-50} max={50} onChange={(v) => updateSelectedClip((c) => ({ ...c, colorGrade: { ...c.colorGrade, curveGamma: v } }))} />
                  <ProSlider label="Gain (Whites)" value={selectedClip.colorGrade.curveGain} min={-50} max={50} onChange={(v) => updateSelectedClip((c) => ({ ...c, colorGrade: { ...c.colorGrade, curveGain: v } }))} />
                  <button
                    type="button"
                    onClick={() => updateSelectedClip((c) => ({ ...c, colorGrade: { ...DEFAULT_COLOR_GRADE } }))}
                    className="w-full rounded-lg border border-white/10 py-1.5 text-xs text-[#A1A8C0] hover:text-white"
                  >
                    Reset Grade
                  </button>
                </div>
              </div>
            )}

            {/* AUDIO & EQ */}
            {activeTab === 'audio' && selectedClip && (
              <div className="space-y-3">
                <ProSlider label="Volume (%)" value={Math.round(selectedClip.audio.volume * 100)} min={0} max={200} onChange={(v) => updateSelectedClip((c) => ({ ...c, audio: { ...c.audio, volume: v / 100 } }))} />
                <ProSlider label="Fade In (s)" value={Number(selectedClip.audio.fadeIn.toFixed(1))} min={0} max={5} step={0.1} onChange={(v) => updateSelectedClip((c) => ({ ...c, audio: { ...c.audio, fadeIn: v } }))} />
                <ProSlider label="Fade Out (s)" value={Number(selectedClip.audio.fadeOut.toFixed(1))} min={0} max={5} step={0.1} onChange={(v) => updateSelectedClip((c) => ({ ...c, audio: { ...c.audio, fadeOut: v } }))} />
                <div className="space-y-2 border-t border-white/[0.07] pt-3">
                  <p className="text-xs font-medium text-white">3-Band Audio Equalizer (dB)</p>
                  <ProSlider label="Low (Bass)" value={selectedClip.audio.eqLow} min={-12} max={12} onChange={(v) => updateSelectedClip((c) => ({ ...c, audio: { ...c.audio, eqLow: v } }))} />
                  <ProSlider label="Mid (Vocals)" value={selectedClip.audio.eqMid} min={-12} max={12} onChange={(v) => updateSelectedClip((c) => ({ ...c, audio: { ...c.audio, eqMid: v } }))} />
                  <ProSlider label="High (Air)" value={selectedClip.audio.eqHigh} min={-12} max={12} onChange={(v) => updateSelectedClip((c) => ({ ...c, audio: { ...c.audio, eqHigh: v } }))} />
                </div>
                <div className="flex flex-col gap-2 border-t border-white/[0.07] pt-3 text-xs text-[#CBD5E1]">
                  <label className="flex items-center justify-between">
                    <span>Voice Enhancement Boost</span>
                    <input type="checkbox" checked={selectedClip.audio.voiceEnhance} onChange={(e) => updateSelectedClip((c) => ({ ...c, audio: { ...c.audio, voiceEnhance: e.target.checked, eqMid: e.target.checked ? 4 : 0, eqHigh: e.target.checked ? 2 : 0 } }))} className="accent-violet-500" />
                  </label>
                  <label className="flex items-center justify-between">
                    <span>Low-End Noise Reduction</span>
                    <input type="checkbox" checked={selectedClip.audio.noiseReduction} onChange={(e) => updateSelectedClip((c) => ({ ...c, audio: { ...c.audio, noiseReduction: e.target.checked, eqLow: e.target.checked ? -4 : 0 } }))} className="accent-violet-500" />
                  </label>
                </div>
              </div>
            )}

            {/* KEYFRAME ANIMATION */}
            {activeTab === 'keyframes' && selectedClip && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-white">Keyframes ({selectedClip.keyframes.length})</p>
                  <button
                    type="button"
                    onClick={() => {
                      const offset = Math.max(0, Math.min(selectedClip.duration, Number((currentTime - selectedClip.startTime).toFixed(2))));
                      const kf = { ...DEFAULT_KEYFRAME(1), timeOffset: offset };
                      updateSelectedClip((c) => ({
                        ...c,
                        keyframes: [...c.keyframes.filter((k) => Math.abs(k.timeOffset - offset) > 0.08), kf].sort(
                          (a, b) => a.timeOffset - b.timeOffset
                        ),
                      }));
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-violet-600 px-2.5 py-1.5 text-[11px] font-medium text-white hover:bg-violet-500"
                  >
                    <Plus className="h-3 w-3" /> Add @ {Math.max(0, currentTime - selectedClip.startTime).toFixed(1)}s
                  </button>
                </div>
                {selectedClip.keyframes.length === 0 ? (
                  <p className="rounded-xl border border-white/[0.06] bg-[#0B0D16] p-4 text-center text-xs text-[#717994]">
                    Add two or more keyframes to animate Position, Scale, Rotation, and Opacity smoothly.
                  </p>
                ) : (
                  selectedClip.keyframes.map((kf) => (
                    <div key={kf.id} className="space-y-2 rounded-xl border border-white/[0.08] bg-[#0B0D16] p-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono text-amber-300">◆ {kf.timeOffset.toFixed(2)}s</span>
                        <div className="flex items-center gap-2">
                          <select
                            value={kf.easing}
                            onChange={(e) =>
                              updateSelectedClip((c) => ({
                                ...c,
                                keyframes: c.keyframes.map((k) => (k.id === kf.id ? { ...k, easing: e.target.value as EasingType } : k)),
                              }))
                            }
                            className="rounded border border-white/10 bg-[#11131E] px-1.5 py-0.5 text-[10px] text-white"
                          >
                            {(['linear', 'easeIn', 'easeOut', 'easeInOut', 'bounce'] as EasingType[]).map((ea) => (
                              <option key={ea} value={ea}>{ea}</option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => updateSelectedClip((c) => ({ ...c, keyframes: c.keyframes.filter((k) => k.id !== kf.id) }))}
                            className="text-[#717994] hover:text-rose-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                      <ProSlider label="Pos X (%)" value={kf.x} min={-50} max={50} onChange={(v) => updateSelectedClip((c) => ({ ...c, keyframes: c.keyframes.map((k) => (k.id === kf.id ? { ...k, x: v } : k)) }))} />
                      <ProSlider label="Pos Y (%)" value={kf.y} min={-50} max={50} onChange={(v) => updateSelectedClip((c) => ({ ...c, keyframes: c.keyframes.map((k) => (k.id === kf.id ? { ...k, y: v } : k)) }))} />
                      <ProSlider label="Scale" value={kf.scale} min={0.2} max={2.5} step={0.05} onChange={(v) => updateSelectedClip((c) => ({ ...c, keyframes: c.keyframes.map((k) => (k.id === kf.id ? { ...k, scale: v } : k)) }))} />
                      <ProSlider label="Rotation (°)" value={kf.rotation} min={-180} max={180} onChange={(v) => updateSelectedClip((c) => ({ ...c, keyframes: c.keyframes.map((k) => (k.id === kf.id ? { ...k, rotation: v } : k)) }))} />
                      <ProSlider label="Opacity" value={kf.opacity} min={0} max={1} step={0.05} onChange={(v) => updateSelectedClip((c) => ({ ...c, keyframes: c.keyframes.map((k) => (k.id === kf.id ? { ...k, opacity: v } : k)) }))} />
                    </div>
                  ))
                )}
              </div>
            )}

            {/* AI TOOLS */}
            {activeTab === 'ai' && (
              <div className="space-y-2.5">
                <p className="text-[11px] font-medium text-emerald-300">Live AI & Real-Time Signal Tools</p>
                <AiActionCard
                  title="AI Auto Captions (Karaoke)"
                  desc="Transcribe speech into synced karaoke text clips via Gemini 3.5 Transcribe."
                  busy={aiBusy === 'captions'}
                  onClick={() => void handleAutoCaptions()}
                />
                <AiActionCard
                  title="AI Auto Color Correction"
                  desc="Analyze real frame luminance & RGB balance to set optimal exposure & contrast."
                  onClick={handleAutoColor}
                />
                <AiActionCard
                  title="AI Scene Detection"
                  desc="Scan uploaded video frames for hard cuts and drop timeline scene markers."
                  busy={aiBusy === 'scenes'}
                  onClick={() => void handleSceneDetect()}
                />
                <AiActionCard
                  title="AI Beat Sync Detection"
                  desc="Detect audio energy peaks via Web Audio and snap cuts directly to beats."
                  busy={aiBusy === 'beats'}
                  onClick={() => void handleBeatSync()}
                />
                <AiActionCard
                  title="Green Screen Background Removal"
                  desc="Toggle real chroma-key removal on the selected video/image clip."
                  onClick={() => {
                    if (!selectedClip) {
                      setAiMessage('Select a video or image clip first.');
                      return;
                    }
                    updateSelectedClip((c) => ({ ...c, chromaKey: { ...c.chromaKey, enabled: !c.chromaKey.enabled } }));
                    setAiMessage(`Chroma key ${selectedClip.chromaKey.enabled ? 'disabled' : 'enabled'} for ${selectedClip.name}.`);
                  }}
                />
                <AiActionCard
                  title="AI Auto Reframe (9:16 / 16:9 / 1:1)"
                  desc="Cycle aspect ratio and switch clip framing to smart blur-fill instantly."
                  onClick={() => {
                    const order: AspectRatio[] = ['16:9', '9:16', '1:1'];
                    const next = order[(order.indexOf(project.aspectRatio) + 1) % order.length];
                    commitProject((p) => ({
                      ...p,
                      aspectRatio: next,
                      clips: p.clips.map((c) => (c.type === 'video' || c.type === 'image' ? { ...c, fitMode: 'blur_fill' } : c)),
                    }));
                  }}
                />

                <div className="pt-2">
                  <p className="mb-2 flex items-center gap-1.5 text-[11px] font-medium text-indigo-300">
                    <AlertCircle className="h-3.5 w-3.5" /> Coming Soon (Cloud GPU API Required)
                  </p>
                  <div className="space-y-1.5 rounded-xl border border-indigo-400/20 bg-indigo-500/[0.06] p-3 text-[11px] text-indigo-100/80">
                    <p>• Neural Object Removal (inpainting)</p>
                    <p>• Person-Only Background Removal (no green screen)</p>
                    <p>• Optical-Flow Video Stabilization</p>
                  </div>
                </div>
              </div>
            )}

            {/* Empty prompt if tab needs selected clip */}
            {(activeTab === 'effects' || activeTab === 'color' || activeTab === 'audio' || activeTab === 'keyframes') &&
              !selectedClip && (
                <p className="mt-4 text-center text-xs text-[#717994]">
                  Select any clip on the timeline below to edit its properties.
                </p>
              )}
          </div>
        </div>

        {/* Center / Right Program Monitor */}
        <div
          ref={monitorWrapRef}
          className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#11131E] p-4 xl:col-span-8"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5">
              {(['16:9', '9:16', '1:1'] as AspectRatio[]).map((ar) => (
                <button
                  key={ar}
                  type="button"
                  onClick={() => commitProject((p) => ({ ...p, aspectRatio: ar }))}
                  className={`rounded-md px-2 py-1 font-mono text-[11px] transition ${
                    project.aspectRatio === ar ? 'bg-violet-600 text-white' : 'border border-white/10 text-[#A1A8C0]'
                  }`}
                >
                  {ar}
                </button>
              ))}
              <select
                value={project.fps}
                onChange={(e) => commitProject((p) => ({ ...p, fps: Number(e.target.value) as ExportFps }))}
                className="ml-1 rounded-md border border-white/10 bg-[#0B0D16] px-2 py-1 font-mono text-[11px] text-white"
              >
                <option value={24}>24fps</option>
                <option value={30}>30fps</option>
                <option value={60}>60fps</option>
                <option value={120}>120fps*</option>
              </select>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowSafeZones((s) => !s)}
                className={`rounded-md border px-2 py-1 text-[11px] ${
                  showSafeZones ? 'border-sky-400/40 bg-sky-500/15 text-sky-200' : 'border-white/10 text-[#717994]'
                }`}
              >
                Safe Zones
              </button>
              <button
                type="button"
                onClick={handleFullscreenPreview}
                aria-label="Fullscreen preview"
                className="rounded-md border border-white/10 p-1.5 text-[#A1A8C0] hover:text-white"
              >
                <Maximize2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="flex flex-1 items-center justify-center overflow-hidden rounded-xl border border-white/[0.06] bg-[#07080D] p-2">
            <canvas
              ref={canvasRef}
              width={previewDims.w}
              height={previewDims.h}
              className="max-h-[400px] max-w-full rounded-lg object-contain shadow-2xl"
            />
          </div>

          {/* Transport */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCurrentTime((t) => Math.max(0, t - 1 / project.fps))}
                aria-label="Previous frame"
                className="rounded-lg border border-white/10 p-2 text-[#A1A8C0] hover:text-white"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-blue-600 text-white shadow-lg shadow-violet-900/35 hover:brightness-110"
                aria-label={playing ? 'Pause' : 'Play'}
              >
                {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={() => setCurrentTime((t) => Math.min(totalDuration, t + 1 / project.fps))}
                aria-label="Next frame"
                className="rounded-lg border border-white/10 p-2 text-[#A1A8C0] hover:text-white"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              <span className="ml-2 font-mono text-xs tabular-nums text-white">
                {formatTimecode(currentTime, project.fps)}{' '}
                <span className="text-[#5B637E]">/ {formatTimecode(totalDuration, project.fps)}</span>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#717994]">
              <button
                type="button"
                onClick={handleFreezeFrame}
                title="Insert Freeze Frame clip at playhead"
                className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-2 py-1 text-[10px] font-medium text-[#CBD5E1] hover:border-sky-400/40 hover:text-white"
              >
                <Snowflake className="h-3 w-3 text-sky-300" /> Freeze
              </button>
              <button
                type="button"
                onClick={handleSaveFramePng}
                title="Save current frame as PNG"
                className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-2 py-1 text-[10px] font-medium text-[#CBD5E1] hover:border-emerald-400/40 hover:text-white"
              >
                <Camera className="h-3 w-3 text-emerald-300" /> Save Frame
              </button>
              <span className="hidden sm:inline-flex items-center gap-1.5">
                <Subtitles className="h-3.5 w-3.5" />
                <span>{project.clips.length} layers</span>
                <span>·</span>
                <span>{project.beatMarkers.length} beats</span>
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Multi-Layer Drag-and-Drop Timeline */}
      <TimelinePanel
        tracks={project.tracks}
        clips={project.clips}
        selectedClipId={selectedClipId}
        currentTime={currentTime}
        totalDuration={totalDuration}
        fps={project.fps}
        zoom={zoom}
        snapEnabled={snapEnabled}
        beatMarkers={project.beatMarkers}
        sceneMarkers={project.sceneMarkers}
        waveforms={waveforms}
        onSelectClip={setSelectedClipId}
        onSeek={(t) => setCurrentTime(t)}
        onZoomChange={setZoom}
        onToggleSnap={() => setSnapEnabled((s) => !s)}
        onDragStart={pushUndoSnapshot}
        onMoveClip={(clipId, newStart) => {
          setProject((prev) => ({
            ...prev,
            clips: prev.clips.map((c) => (c.id === clipId ? { ...c, startTime: newStart } : c)),
          }));
        }}
        onTrimClip={(clipId, side, deltaSec) => {
          setProject((prev) => ({
            ...prev,
            clips: prev.clips.map((c) => {
              if (c.id !== clipId) return c;
              if (side === 'left') {
                const clampedDelta = Math.max(-c.startTime, Math.min(c.duration - 0.5, deltaSec));
                return {
                  ...c,
                  startTime: Number((c.startTime + clampedDelta).toFixed(2)),
                  duration: Number((c.duration - clampedDelta).toFixed(2)),
                  inPoint: Math.max(0, Number((c.inPoint + clampedDelta * c.speed).toFixed(2))),
                };
              }
              return {
                ...c,
                duration: Math.max(0.5, Number((c.duration + deltaSec).toFixed(2))),
                outPoint: Math.max(0.5, Number((c.outPoint + deltaSec * c.speed).toFixed(2))),
              };
            }),
          }));
        }}
        onSplit={handleSplitClip}
        onDelete={handleDeleteClip}
        onDuplicate={handleDuplicateClip}
        onMergeAdjacent={handleMergeAdjacent}
        onAddTrack={handleAddTrack}
        onToggleTrack={(trackId, field) => {
          commitProject((prev) => ({
            ...prev,
            tracks: prev.tracks.map((t) => (t.id === trackId ? { ...t, [field]: !t[field] } : t)),
          }));
        }}
        onRenameTrack={(trackId, newName) => {
          commitProject((prev) => ({
            ...prev,
            tracks: prev.tracks.map((t) => (t.id === trackId ? { ...t, name: newName } : t)),
          }));
        }}
      />

      {/* Export Modal */}
      <ExportModal
        open={exportOpen}
        project={project}
        totalDuration={totalDuration}
        mediaMap={mediaMapRef.current}
        audioMap={audioMapRef.current}
        onClose={() => setExportOpen(false)}
        onExportComplete={(entry) => {
          const next = [entry, ...exportHistory].slice(0, 20);
          setExportHistory(next);
          try {
            localStorage.setItem(LOCAL_EXPORTS_KEY, JSON.stringify(next));
          } catch {
            // ignore
          }
        }}
      />

      {/* Projects & Export History Drawer */}
      {projectsOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm"
          onClick={() => setProjectsOpen(false)}
        >
          <div
            className="h-full w-full max-w-md overflow-y-auto vision-subtle-scroll border-l border-white/10 bg-[#11131E] p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
              <h3 className="font-display text-lg font-semibold text-white">Projects & Export History</h3>
              <button type="button" onClick={() => setProjectsOpen(false)} className="text-[#717994] hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 space-y-2.5">
              <p className="text-xs font-medium text-[#818CF8]">Auto-Saved Editing Projects ({savedProjects.length})</p>
              {savedProjects.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-xl border border-white/[0.08] bg-[#0B0D16] p-3"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setProject(p);
                      setSelectedClipId(p.clips[0]?.id || null);
                      setProjectsOpen(false);
                    }}
                    className="min-w-0 text-left"
                  >
                    <p className="truncate text-xs font-semibold text-white">{p.name}</p>
                    <p className="font-mono text-[10px] text-[#717994]">
                      {p.aspectRatio} · {p.fps}fps · {p.clips.length} clips
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const next = savedProjects.filter((sp) => sp.id !== p.id);
                      setSavedProjects(next);
                      localStorage.setItem(LOCAL_PROJECTS_KEY, JSON.stringify(next));
                    }}
                    className="text-[#717994] hover:text-rose-300"
                    aria-label="Delete project"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <div className="mt-7 space-y-2.5">
              <p className="text-xs font-medium text-emerald-300">Export History ({exportHistory.length})</p>
              {exportHistory.length === 0 ? (
                <p className="text-xs text-[#717994]">Completed exports will appear here.</p>
              ) : (
                exportHistory.map((ex) => (
                  <div key={ex.id} className="rounded-xl border border-white/[0.07] bg-[#0B0D16] p-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-white truncate">{ex.projectName}</span>
                      <span className="font-mono text-[10px] text-emerald-300">{ex.format}</span>
                    </div>
                    <p className="mt-0.5 font-mono text-[10px] text-[#717994]">
                      {ex.resolution.toUpperCase()} · {ex.aspectRatio} · {ex.fps}fps · {ex.duration}s · Watermark-free
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ProSlider({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (n: number) => void;
}) {
  return (
    <div>
      <div className="mb-0.5 flex items-center justify-between text-[11px]">
        <span className="text-[#A1A8C0]">{label}</span>
        <span className="font-mono tabular-nums text-[#E2E6F5]">{value}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-violet-500"
      />
    </div>
  );
}

function AiActionCard({
  title,
  desc,
  busy,
  onClick,
}: {
  title: string;
  desc: string;
  busy?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={busy}
      onClick={onClick}
      className="flex w-full items-start justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#0B0D16] p-3 text-left transition hover:border-violet-400/50 disabled:opacity-60"
    >
      <div>
        <p className="text-xs font-semibold text-white">{title}</p>
        <p className="mt-0.5 text-[10px] leading-relaxed text-[#94A3B8]">{desc}</p>
      </div>
      {busy && <Loader2 className="mt-1 h-4 w-4 shrink-0 animate-spin text-violet-300" />}
    </button>
  );
}

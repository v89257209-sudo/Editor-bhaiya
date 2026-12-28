import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Film,
  Globe,
  Heart,
  Layers,
  LayoutGrid,
  Lock,
  Monitor,
  Music,
  Music2,
  Pause,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Search,
  Shield,
  Smartphone,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Users,
  Wand2,
  X,
} from 'lucide-react';
import {
  buildTemplateProject,
  ExportResOption,
  smartSearchTemplates,
  STUDIO_TEMPLATES,
  StudioTemplate,
  TEMPLATE_CATEGORIES,
  TemplateCategory,
  TemplateCustomization,
} from '../../data/templateLibrary';
import { AspectRatio, ProEditorProject } from '../pro-editor/types';
import { useToast } from '../../contexts/ToastContext';
import { inferTemplateBpm, renderTemplateFrame, type MediaClipInput } from '../../lib/templateVideoEngine';
import { getThemeAudioPack } from '../../data/themeAudioPacks';
import {
  getDefaultSongForTemplate,
  getStrictSongLinkStatus,
  resolveTrackAudioUrl,
} from '../../data/smartMusicLibrary';
import { unlockAudioNow } from '../../lib/templateAudioEngine';
import {
  applyRegistryOverrides,
  buildLatestViralUpdatePack,
  loadTemplateRegistry,
  saveAdminSongs,
  saveCategoryOverrides,
  saveHiddenTemplateIds,
  saveSongLinks,
  saveUpdateMeta,
  saveUsageDeltas,
  type AdminCustomSong,
  type TemplateRegistryState,
} from '../../lib/templateRegistryStore';
import { TemplateAdminPanelModal } from './TemplateAdminPanelModal';
import { FILM_ALBUM_TEMPLATES } from '../../data/filmAlbumTemplates';
import { useAuth } from '../../contexts/AuthContext';
import { CreateOwnTemplateModal } from './CreateOwnTemplateModal';
import { MusicAppConnectModal, type ConnectedMusicTrack } from './MusicAppConnectModal';
import { ProTemplateStudioModal } from './ProTemplateStudioModal';
import {
  deleteLocalCreatedTemplate,
  deleteUserTemplate,
  incrementPublicTemplateUses,
  listLikedStatusForTemplates,
  listMyUserTemplates,
  listPublicUserTemplates,
  loadLocalCreatedTemplates,
  setUserTemplateVisibility,
  toggleLikePublicTemplate,
  userTemplateDocToStudioTemplate,
  type UserTemplateDoc,
} from '../../lib/userTemplateStore';

const CORE_TEMPLATE_LANGUAGES = [
  'Hindi',
  'Bhojpuri',
  'Tamil',
  'Telugu',
  'Punjabi',
  'English',
  'Haryanvi',
  'Marathi',
  'Bengali',
  'Malayalam',
  'Kannada',
] as const;
import { formatVideoDuration, MAX_VIDEO_FILE_BYTES } from '../../lib/videoFrameAnalyzer';
import { TemplateAutoEditorModal } from './TemplateAutoEditorModal';
import { TemplateSlotPickerModal } from './TemplateSlotPickerModal';
import { TemplateFullScreenPreviewModal } from './TemplateFullScreenPreviewModal';
import { buildTemplateSlots } from './TemplateBeatTimelineStrip';
import {
  ALL_TEMPLATE_CATEGORIES_50,
  resolveTemplatesForCategory,
  VIDEO_EDITING_CATEGORIES,
} from '../../data/studioDiscoveryCatalog';

const CUSTOM_KEY = 'vision_custom_templates_v1';
const FAV_KEY = 'vision_favorite_templates_v1';
const RECENT_KEY = 'vision_recent_templates_v1';

const PAGE_SIZE = 24;

type FilterChip =
  | 'All'
  | 'Trending'
  | 'Latest'
  | 'Most Popular'
  | 'Most Used'
  | 'Free'
  | 'Premium'
  | '4K'
  | 'Favorites'
  | 'Recently Used'
  | 'My Templates';

const THEME_QUICK_FILTERS: Array<{ label: string; query: string }> = [
  { label: 'All', query: '' },
  { label: '🔥 भोजपुरी रंगदारी और भौकाल', query: 'भोजपुरी रंगदारी' },
  { label: '💪 भोजपुरी दबंगई स्टेटस', query: 'भोजपुरी दबंगई' },
  { label: '❤️ भोजपुरी रोमांटिक', query: 'भोजपुरी रोमांटिक' },
  { label: '💔 भोजपुरी सैड स्टेटस', query: 'भोजपुरी सैड' },
  { label: '⚡ भोजपुरी वायरल रील्स', query: 'भोजपुरी वायरल' },
  { label: '💕 हिंदी रोमांटिक', query: 'हिंदी रोमांटिक' },
  { label: '😎 पंजाबी एटीट्यूड', query: 'पंजाबी एटीट्यूड' },
  { label: '🔥 तमिल ट्रेंडिंग', query: 'तमिल ट्रेंडिंग' },
  { label: '⚡ तेलुगु ट्रेंडिंग', query: 'तेलुगु ट्रेंडिंग' },
  { label: '🎬 इंग्लिश वायरल रील्स', query: 'english viral reels' },
  { label: '🧊 3D सिनेमैटिक', query: '3d cinematic' },
  { label: '🚀 वेलोसिटी एडिटिंग', query: 'velocity editing' },
  { label: '🐢 स्लो मोशन', query: 'slow motion' },
  { label: '🥁 बीट सिंक', query: 'beat sync' },
  { label: '🎂 बर्थडे स्पेशल', query: 'birthday special' },
  { label: '💍 वेडिंग स्पेशल', query: 'wedding special' },
  { label: '🤝 फ्रेंडशिप', query: 'friendship' },
  { label: '🤖 AI फोटो एनिमेशन', query: 'ai photo animation' },
  { label: '🎮 गेमिंग मोंटाज', query: 'gaming montage' },
  { label: '👑 रॉयल एंट्री', query: 'royal entry' },
];

/** Compact live animated video preview rendered directly on canvas inside a template card */
function CardLiveCanvasPreview({
  template,
  mediaUrl,
  mediaType,
  width = 320,
  height = 180,
}: {
  template: StudioTemplate;
  mediaUrl?: string;
  mediaType?: 'video' | 'image';
  width?: number;
  height?: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const vidRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (mediaUrl && mediaType === 'image') {
      const img = new Image();
      img.onload = () => {
        imgRef.current = img;
      };
      img.src = mediaUrl;
    } else {
      imgRef.current = null;
    }
  }, [mediaUrl, mediaType]);

  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const dur = Math.min(8, Math.max(4, template.duration));

    const draw = (now: number) => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const t = ((now - start) / 1000) % dur;
          const isVid = Boolean(mediaUrl && mediaType === 'video' && vidRef.current);
          const el = isVid ? vidRef.current : imgRef.current;
          const mw = isVid ? vidRef.current?.videoWidth || 0 : imgRef.current?.naturalWidth || 0;
          const mh = isVid ? vidRef.current?.videoHeight || 0 : imgRef.current?.naturalHeight || 0;
          renderTemplateFrame(ctx, canvas.width, canvas.height, {
            tpl: template,
            custom: {},
            time: t,
            duration: dur,
            mediaEl: el,
            mediaWidth: mw,
            mediaHeight: mh,
            isVideo: isVid,
          });
        }
      }
      raf = window.requestAnimationFrame(draw);
    };
    raf = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(raf);
  }, [template, mediaUrl, mediaType]);

  return (
    <>
      {mediaUrl && mediaType === 'video' && (
        <video ref={vidRef} src={mediaUrl} autoPlay loop muted playsInline className="hidden" />
      )}
      <canvas ref={canvasRef} width={width} height={height} className="h-full w-full object-cover" />
    </>
  );
}

/** Lightweight single-frame real canvas thumbnail so every card displays crisp FX artwork immediately */
function CardStaticCanvasThumbnail({
  template,
  width = 320,
  height = 180,
}: {
  template: StudioTemplate;
  width?: number;
  height?: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dur = Math.min(8, Math.max(4, template.duration));
    renderTemplateFrame(ctx, canvas.width, canvas.height, {
      tpl: template,
      custom: {},
      time: 1.6 + (template.popularity % 3) * 0.4,
      duration: dur,
      mediaEl: null,
      mediaWidth: 0,
      mediaHeight: 0,
      isVideo: false,
    });
  }, [template, width, height]);

  return <canvas ref={canvasRef} width={width} height={height} className="h-full w-full object-cover" />;
}

export function TemplateCenterWorkspace({
  onOpenInProEditor,
  onBackToDashboard,
  initialTemplateId,
  initialSearchQuery,
}: {
  onOpenInProEditor: (project: ProEditorProject) => void;
  onBackToDashboard?: () => void;
  initialTemplateId?: string | null;
  initialSearchQuery?: string | null;
}) {
  const { notify } = useToast();
  const { user, authReady, signInWithGoogle } = useAuth();

  const [createStudioOpen, setCreateStudioOpen] = useState(false);
  const [proStudioOpen, setProStudioOpen] = useState(false);
  const [musicAppsOpen, setMusicAppsOpen] = useState(false);
  const [selectedMusicAppTrack, setSelectedMusicAppTrack] = useState<ConnectedMusicTrack | null>(null);
  const [editingUserTpl, setEditingUserTpl] = useState<UserTemplateDoc | null>(null);
  const [myCloudTemplates, setMyCloudTemplates] = useState<UserTemplateDoc[]>([]);
  const [myLocalTemplates, setMyLocalTemplates] = useState<UserTemplateDoc[]>(() =>
    loadLocalCreatedTemplates()
  );
  const [publicTemplates, setPublicTemplates] = useState<UserTemplateDoc[]>([]);
  const [likedMap, setLikedMap] = useState<Record<string, boolean>>({});
  const [loadingCommunity, setLoadingCommunity] = useState(false);

  const [customTemplates, setCustomTemplates] = useState<StudioTemplate[]>(() => {
    try {
      const raw = localStorage.getItem(CUSTOM_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(FAV_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [recentIds, setRecentIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(RECENT_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [specialThemeId, setSpecialThemeId] = useState<string>('all');
  const [registry, setRegistry] = useState<TemplateRegistryState>(() => loadTemplateRegistry());
  const [adminOpen, setAdminOpen] = useState(false);
  const [defaultExportQuality, setDefaultExportQuality] = useState<ExportResOption>('1080p');
  const [editorExportRes, setEditorExportRes] = useState<ExportResOption | undefined>(undefined);
  const [filmLangFilter, setFilmLangFilter] = useState<'All' | 'Bhojpuri' | 'Hindi' | 'Punjabi' | 'Tamil'>('All');
  const attachAudioInputRef = useRef<HTMLInputElement | null>(null);
  const pendingAttachTplRef = useRef<StudioTemplate | null>(null);

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'All' | TemplateCategory>('All');
  const [ratioFilter, setRatioFilter] = useState<'All' | AspectRatio>('All');
  const [languageFilter, setLanguageFilter] = useState<string>('All');
  const [chip, setChip] = useState<FilterChip>('All');
  const [sortBy, setSortBy] = useState<'popular' | 'newest' | 'used' | 'trending'>('trending');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [pageMode, setPageMode] = useState<'scroll' | 'paged'>('scroll');
  const [currentPage, setCurrentPage] = useState(1);
  const [activeTab, setActiveTab] = useState<'browse' | 'create'>('browse');
  const [viewMode, setViewMode] = useState<'feed' | 'grid'>(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? 'feed' : 'grid'
  );
  const [hoveredPreviewId, setHoveredPreviewId] = useState<string | null>(null);
  const [playingSongTplId, setPlayingSongTplId] = useState<string | null>(null);
  const cardAudioRef = useRef<HTMLAudioElement | null>(null);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);
  const resultsTopRef = useRef<HTMLDivElement | null>(null);

  const stopCardSong = () => {
    const el = cardAudioRef.current;
    if (el) {
      el.pause();
      el.currentTime = 0;
    }
    setPlayingSongTplId(null);
  };

  const toggleCardSong = (tplId: string, songId: string, tplForCheck?: StudioTemplate) => {
    unlockAudioNow();
    if (playingSongTplId === tplId) {
      stopCardSong();
      return;
    }
    if (tplForCheck) {
      const strict = getStrictSongLinkStatus(tplForCheck);
      if (strict.status === 'missing' || strict.status === 'mismatch') {
        notify({
          title: 'Licensed song unavailable',
          message: `${strict.reason}. Link a valid song in Admin Panel.`,
          kind: 'warning',
        });
        return;
      }
    }
    const audioUrl = resolveTrackAudioUrl(songId);
    if (!audioUrl) {
      notify({ title: 'Audio track not found', message: 'Link a valid song in Admin Panel.', kind: 'warning' });
      return;
    }
    if (!cardAudioRef.current) {
      cardAudioRef.current = new Audio();
      cardAudioRef.current.loop = true;
      cardAudioRef.current.volume = 0.85;
    }
    const el = cardAudioRef.current;
    el.pause();
    el.src = audioUrl;
    el.currentTime = 0;
    el.play().catch(() => {
      notify({ title: 'Audio preview blocked', message: 'Tap again to play the song.', kind: 'warning' });
    });
    setPlayingSongTplId(tplId);
    setHoveredPreviewId(tplId);
  };

  useEffect(() => {
    return () => {
      if (cardAudioRef.current) {
        cardAudioRef.current.pause();
        cardAudioRef.current = null;
      }
    };
  }, []);


  // User's uploaded phone video kept across templates so they can test multiple templates effortlessly!
  const [uploadedMedia, setUploadedMedia] = useState<{
    url: string;
    type: 'video' | 'image';
    name: string;
    duration?: number;
  } | null>(null);
  const topUploadRef = useRef<HTMLInputElement | null>(null);
  const cardUploadRef = useRef<HTMLInputElement | null>(null);
  const pendingTemplateForUploadRef = useRef<StudioTemplate | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Full-Screen Preview + Slot Picker + Active Auto-Editor modal template
  const [fullScreenPreviewIdx, setFullScreenPreviewIdx] = useState<number | null>(null);
  const [slotPickerTemplate, setSlotPickerTemplate] = useState<StudioTemplate | null>(null);
  const [slotPickerRatio, setSlotPickerRatio] = useState<AspectRatio | undefined>(undefined);
  const [editorInitialClips, setEditorInitialClips] = useState<MediaClipInput[] | undefined>(undefined);
  const [editorInitialRatio, setEditorInitialRatio] = useState<AspectRatio | undefined>(undefined);
  const [editorAutoExport, setEditorAutoExport] = useState(false);
  const [selected, setSelected] = useState<StudioTemplate | null>(null);

  useEffect(() => {
    if (fullScreenPreviewIdx !== null || slotPickerTemplate !== null || selected !== null) {
      if (cardAudioRef.current) {
        cardAudioRef.current.pause();
        cardAudioRef.current.currentTime = 0;
      }
      setPlayingSongTplId(null);
    }
  }, [fullScreenPreviewIdx, slotPickerTemplate, selected]);

  // Template Creator state
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState<TemplateCategory>('Video Editing');
  const [newRatio, setNewRatio] = useState<AspectRatio>('9:16');
  const [newDuration, setNewDuration] = useState(10);
  const [newHeadline, setNewHeadline] = useState('YOUR EPIC HEADLINE');
  const [newSubtitle, setNewSubtitle] = useState('Created in VISION AI Studio');
  const [newFrom, setNewFrom] = useState('#312E81');
  const [newTo, setNewTo] = useState('#0F172A');
  const [newAccent, setNewAccent] = useState('#38BDF8');

  useEffect(() => {
    try {
      localStorage.setItem(CUSTOM_KEY, JSON.stringify(customTemplates));
    } catch {
      // ignore quota
    }
  }, [customTemplates]);

  useEffect(() => {
    if (typeof initialSearchQuery !== 'string') return;
    setQuery(initialSearchQuery);
    setCategory('All');
    setChip('All');
    setActiveTab('browse');
  }, [initialSearchQuery]);

  useEffect(() => {
    if (!initialTemplateId) return;
    const found = [...customTemplates, ...STUDIO_TEMPLATES].find((t) => t.id === initialTemplateId);
    if (found) {
      setSelected(found);
      setActiveTab('browse');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialTemplateId]);

  useEffect(() => {
    try {
      localStorage.setItem(FAV_KEY, JSON.stringify(favoriteIds));
    } catch {
      // ignore
    }
  }, [favoriteIds]);

  useEffect(() => {
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(recentIds));
    } catch {
      // ignore
    }
  }, [recentIds]);

  const allTemplates = useMemo(() => {
    const hiddenSet = new Set(registry.hiddenTemplateIds);
    return [...customTemplates, ...STUDIO_TEMPLATES]
      .filter((t) => !hiddenSet.has(t.id))
      .map((t) => applyRegistryOverrides(t, registry));
  }, [customTemplates, registry]);

  const myCreatedTemplates = useMemo(
    () => [...myCloudTemplates, ...myLocalTemplates].sort((a, b) => b.updatedAt - a.updatedAt),
    [myCloudTemplates, myLocalTemplates]
  );

  const refreshPublicTemplates = async () => {
    setLoadingCommunity(true);
    try {
      const pub = await listPublicUserTemplates();
      setPublicTemplates(pub);
      if (user?.uid && pub.length > 0) {
        const likes = await listLikedStatusForTemplates(
          pub.map((p) => p.id),
          user.uid
        );
        setLikedMap(likes);
      }
    } catch {
      // Keep UI usable if offline
    } finally {
      setLoadingCommunity(false);
    }
  };

  useEffect(() => {
    void refreshPublicTemplates();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.uid]);

  useEffect(() => {
    if (!authReady) return;
    if (!user?.uid) {
      setMyCloudTemplates([]);
      setLikedMap({});
      return;
    }
    let active = true;
    listMyUserTemplates(user.uid)
      .then((list) => {
        if (active) setMyCloudTemplates(list);
      })
      .catch(() => {
        // Handled by handleFirestoreError logging
      });
    return () => {
      active = false;
    };
  }, [authReady, user?.uid]);

  const handleUserTemplateSaved = (saved: UserTemplateDoc, isCloud: boolean) => {
    if (isCloud) {
      setMyCloudTemplates((prev) => {
        const exists = prev.some((x) => x.id === saved.id);
        return exists ? prev.map((x) => (x.id === saved.id ? saved : x)) : [saved, ...prev];
      });
      void refreshPublicTemplates();
    } else {
      setMyLocalTemplates(loadLocalCreatedTemplates());
    }
  };

  const handleDeleteUserTemplate = async (docItem: UserTemplateDoc) => {
    if (docItem.isLocalOnly) {
      deleteLocalCreatedTemplate(docItem.id);
      setMyLocalTemplates(loadLocalCreatedTemplates());
      notify({ title: 'Template deleted', kind: 'info' });
      return;
    }
    try {
      await deleteUserTemplate(docItem.id);
      setMyCloudTemplates((prev) => prev.filter((x) => x.id !== docItem.id));
      setPublicTemplates((prev) => prev.filter((x) => x.id !== docItem.id));
      notify({ title: 'Template deleted from cloud', kind: 'info' });
    } catch {
      notify({ title: 'Could not delete template', kind: 'warning' });
    }
  };

  const handleToggleUserTemplateVisibility = async (docItem: UserTemplateDoc) => {
    if (docItem.isLocalOnly) {
      notify({
        title: 'Sign in to publish publicly',
        message: 'Sign in with Google to share your template with the community.',
        kind: 'info',
      });
      await signInWithGoogle();
      return;
    }
    const nextVis = docItem.visibility === 'public' ? 'private' : 'public';
    try {
      await setUserTemplateVisibility(docItem.id, nextVis, true);
      setMyCloudTemplates((prev) =>
        prev.map((x) => (x.id === docItem.id ? { ...x, visibility: nextVis } : x))
      );
      notify({
        title: nextVis === 'public' ? 'Published to Community!' : 'Set to Private',
        message:
          nextVis === 'public'
            ? 'Anyone can now preview, like, and use your template.'
            : 'Only you can see this template now.',
        kind: 'success',
      });
      void refreshPublicTemplates();
    } catch {
      notify({ title: 'Could not update visibility', kind: 'warning' });
    }
  };

  const handleLikePublicTemplate = async (docItem: UserTemplateDoc) => {
    if (!user?.uid) {
      notify({
        title: 'Sign in to like templates',
        message: 'Sign in with Google to like community templates.',
        kind: 'info',
      });
      await signInWithGoogle();
      return;
    }
    try {
      const res = await toggleLikePublicTemplate(docItem.id, user.uid);
      setLikedMap((prev) => ({ ...prev, [docItem.id]: res.liked }));
      setPublicTemplates((prev) =>
        prev.map((x) =>
          x.id === docItem.id
            ? { ...x, likesCount: Math.max(0, x.likesCount + res.delta) }
            : x
        )
      );
    } catch {
      notify({ title: 'Could not update like', kind: 'warning' });
    }
  };

  const handleUseUserTemplate = (docItem: UserTemplateDoc, isPublicCard = false) => {
    if (isPublicCard && !docItem.isLocalOnly) {
      void incrementPublicTemplateUses(docItem.id);
      setPublicTemplates((prev) =>
        prev.map((x) => (x.id === docItem.id ? { ...x, usesCount: x.usesCount + 1 } : x))
      );
    }
    openTemplate(userTemplateDocToStudioTemplate(docItem));
  };

  const trendingShelfTemplates = useMemo(
    () =>
      [...allTemplates]
        .sort((a, b) => (b.usageCount ?? 0) - (a.usageCount ?? 0) || b.popularity - a.popularity)
        .slice(0, 12),
    [allTemplates]
  );

  const newShelfTemplates = useMemo(
    () =>
      [...allTemplates]
        .sort((a, b) => b.createdAt - a.createdAt || b.popularity - a.popularity)
        .slice(0, 12),
    [allTemplates]
  );

  const favoriteShelfTemplates = useMemo(
    () =>
      favoriteIds
        .map((id) => allTemplates.find((t) => t.id === id))
        .filter((t): t is StudioTemplate => Boolean(t)),
    [favoriteIds, allTemplates]
  );

  const bhojpuriSpecialFiltered = useMemo(() => {
    const bhoPool = allTemplates.filter(
      (t) =>
        (t.musicLanguage || '').toLowerCase() === 'bhojpuri' ||
        t.id.startsWith('bho-rg-sp-') ||
        t.subcategory.includes('भोजपुरी')
    );
    if (specialThemeId === 'all') {
      const sp = bhoPool.filter((t) => t.id.startsWith('bho-rg-sp-'));
      return sp.length > 0 ? sp : bhoPool.slice(0, 16);
    }
    const q = specialThemeId.toLowerCase();
    return bhoPool
      .filter((t) => {
        const hay = `${t.name} ${t.subcategory} ${t.mood || ''} ${t.keywords.join(' ')}`.toLowerCase();
        return hay.includes(q);
      })
      .slice(0, 16);
  }, [allTemplates, specialThemeId]);

  const bumpUsage = (id: string) => {
    setRegistry((prev) => {
      const nextDeltas = { ...prev.usageDeltas, [id]: (prev.usageDeltas[id] ?? 0) + 1 };
      saveUsageDeltas(nextDeltas);
      return { ...prev, usageDeltas: nextDeltas };
    });
  };

  const handleRunAutoUpdate = () => {
    const existingIds = new Set([...customTemplates, ...STUDIO_TEMPLATES].map((t) => t.id));
    const pack = buildLatestViralUpdatePack(existingIds);
    const now = Date.now();
    const nextPacks = registry.updatePacksInstalled.includes(pack.packId)
      ? registry.updatePacksInstalled
      : [...registry.updatePacksInstalled, pack.packId];
    saveUpdateMeta(nextPacks, now);
    setRegistry((prev) => ({ ...prev, updatePacksInstalled: nextPacks, lastUpdateCheckAt: now }));
    if (pack.templates.length > 0) {
      setCustomTemplates((prev) => [...pack.templates, ...prev]);
      notify({
        title: `Added ${pack.templates.length} new viral templates!`,
        message: 'All linked to authorized royalty-free tracks across Bhojpuri, Hindi, Punjabi, Tamil, Telugu, Haryanvi & English.',
        kind: 'success',
      });
    } else {
      notify({
        title: 'Library is up to date!',
        message: `All ${allTemplates.length} templates & licensed tracks are synced.`,
        kind: 'info',
      });
    }
  };

  const handleHideBuiltInTemplate = (id: string) => {
    setRegistry((prev) => {
      if (prev.hiddenTemplateIds.includes(id)) return prev;
      const next = [...prev.hiddenTemplateIds, id];
      saveHiddenTemplateIds(next);
      return { ...prev, hiddenTemplateIds: next };
    });
    notify({ title: 'Template removed from library', message: 'You can restore it anytime in Admin Panel.', kind: 'info' });
  };

  const handleRestoreHiddenTemplate = (id: string) => {
    setRegistry((prev) => {
      const next = prev.hiddenTemplateIds.filter((x) => x !== id);
      saveHiddenTemplateIds(next);
      return { ...prev, hiddenTemplateIds: next };
    });
    notify({ title: 'Template restored', kind: 'success' });
  };

  const handleRestoreAllHidden = () => {
    saveHiddenTemplateIds([]);
    setRegistry((prev) => ({ ...prev, hiddenTemplateIds: [] }));
    notify({ title: 'All hidden templates restored!', kind: 'success' });
  };

  const handleAddAdminSong = (song: AdminCustomSong) => {
    setRegistry((prev) => {
      const next = [song, ...prev.adminSongs];
      saveAdminSongs(next);
      return { ...prev, adminSongs: next };
    });
  };

  const handleRemoveAdminSong = (songId: string) => {
    setRegistry((prev) => {
      const next = prev.adminSongs.filter((s) => s.id !== songId);
      saveAdminSongs(next);
      return { ...prev, adminSongs: next };
    });
    notify({ title: 'Custom song removed', kind: 'info' });
  };

  const handleLinkTemplateSong = (templateId: string, musicId: string) => {
    setRegistry((prev) => {
      const nextLinks = { ...prev.songLinks, [templateId]: musicId };
      saveSongLinks(nextLinks);
      return { ...prev, songLinks: nextLinks };
    });
  };

  const handleUpdateTemplateCategory = (templateId: string, nextCat: TemplateCategory, subcategory: string) => {
    setRegistry((prev) => {
      const nextOv = { ...prev.categoryOverrides, [templateId]: { category: nextCat, subcategory } };
      saveCategoryOverrides(nextOv);
      return { ...prev, categoryOverrides: nextOv };
    });
  };

  const handleAttachLicensedAudioFile = (file: File | undefined) => {
    const tpl = pendingAttachTplRef.current;
    pendingAttachTplRef.current = null;
    if (!file || !tpl) return;
    if (!file.type.startsWith('audio/')) {
      notify({ title: 'Invalid audio file', message: 'Please select an authorized MP3, WAV, or M4A file.', kind: 'warning' });
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      notify({ title: 'Audio file too large', message: 'Keep uploaded licensed track under 10 MB.', kind: 'warning' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const newSongId = `lic-${tpl.id}-${Date.now()}`;
      const newSong: AdminCustomSong = {
        id: newSongId,
        title: tpl.referenceSongTitle || file.name.replace(/\.[^/.]+$/, ''),
        artist: tpl.referenceSinger || 'Authorized Licensed Track',
        language: tpl.musicLanguage || 'Hindi',
        category: 'Trending Songs',
        mood: tpl.mood || 'Viral',
        style: 'viral_beat',
        bpm: tpl.bpm || 110,
        durationSec: tpl.duration,
        defaultTrimStart: 0,
        license: 'User-Provided Authorized / Licensed Audio',
        tags: [tpl.id, (tpl.musicLanguage || '').toLowerCase(), 'licensed'],
        isUserCustom: true,
        hasUploadedAudio: true,
        audioUrl: reader.result,
        addedAt: Date.now(),
      };
      handleAddAdminSong(newSong);
      handleLinkTemplateSong(tpl.id, newSongId);
      notify({
        title: `Licensed audio attached!`,
        message: `"${newSong.title}" is now locked to "${tpl.name}" for preview & export.`,
        kind: 'success',
      });
    };
    reader.readAsDataURL(file);
  };

  const filmTemplatesLive = useMemo(() => {
    const hiddenSet = new Set(registry.hiddenTemplateIds);
    return FILM_ALBUM_TEMPLATES.filter((t) => !hiddenSet.has(t.id))
      .filter((t) => filmLangFilter === 'All' || t.musicLanguage === filmLangFilter)
      .map((t) => applyRegistryOverrides(t, registry));
  }, [registry, filmLangFilter]);

  const ratioCounts = useMemo(() => {
    const counts = { All: allTemplates.length, '9:16': 0, '16:9': 0, '1:1': 0 };
    for (const t of allTemplates) {
      if (t.aspectRatio === '9:16') counts['9:16'] += 1;
      else if (t.aspectRatio === '16:9') counts['16:9'] += 1;
      else if (t.aspectRatio === '1:1') counts['1:1'] += 1;
    }
    return counts;
  }, [allTemplates]);

  const languageCounts = useMemo(() => {
    const counts = new Map<string, number>();
    counts.set('All', allTemplates.length);
    for (const t of allTemplates) {
      const lang = t.musicLanguage || getDefaultSongForTemplate(t).language;
      counts.set(lang, (counts.get(lang) ?? 0) + 1);
    }
    return counts;
  }, [allTemplates]);

  const filtered = useMemo(() => {
    const langLower = languageFilter.toLowerCase();
    const base = allTemplates.filter((t) => {
      if (category !== 'All' && t.category !== category) return false;
      if (ratioFilter !== 'All' && t.aspectRatio !== ratioFilter) return false;
      if (languageFilter !== 'All') {
        const tLang = (t.musicLanguage || getDefaultSongForTemplate(t).language).toLowerCase();
        if (tLang !== langLower) return false;
      }
      if (chip === 'Favorites' && !favoriteIds.includes(t.id)) return false;
      if (chip === 'Recently Used' && !recentIds.includes(t.id)) return false;
      if (chip === 'My Templates' && !t.isCustom) return false;
      if (chip === '4K' && t.resolutionTag !== '4K') return false;
      if (chip === 'Trending' && !t.badges.includes('Trending')) return false;
      if (chip === 'Free' && !t.badges.includes('Free')) return false;
      if (chip === 'Premium' && !t.badges.includes('Premium')) return false;
      return true;
    });

    let searched = query.trim() ? smartSearchTemplates(base, query) : base;
    if (query.trim() && searched.length === 0) {
      const qLower = query.trim().toLowerCase();
      const catMatch = [...VIDEO_EDITING_CATEGORIES, ...ALL_TEMPLATE_CATEGORIES_50].find(
        (c) => c.query.toLowerCase() === qLower || c.label.toLowerCase() === qLower
      );
      if (catMatch) {
        searched = resolveTemplatesForCategory(catMatch, base);
      }
    }

    // Deduplicate strictly by id
    const seen = new Set<string>();
    const deduped = searched.filter((t) => {
      if (seen.has(t.id)) return false;
      seen.add(t.id);
      return true;
    });

    // When a search query is active and sort is default 'trending', keep relevance ranking first
    if (query.trim() && sortBy === 'trending') return deduped;

    const effectiveSort =
      chip === 'Latest'
        ? 'newest'
        : chip === 'Most Popular'
        ? 'popular'
        : chip === 'Most Used'
        ? 'used'
        : sortBy;

    return [...deduped].sort((a, b) => {
      if (effectiveSort === 'newest') return b.createdAt - a.createdAt;
      if (effectiveSort === 'used') return (b.usageCount ?? 0) - (a.usageCount ?? 0);
      if (effectiveSort === 'popular') return b.popularity - a.popularity;
      const trendScoreA = (a.badges.includes('Trending') ? 25 : 0) + a.popularity + (a.usageCount ?? 0) / 5000;
      const trendScoreB = (b.badges.includes('Trending') ? 25 : 0) + b.popularity + (b.usageCount ?? 0) / 5000;
      return trendScoreB - trendScoreA;
    });
  }, [allTemplates, category, ratioFilter, languageFilter, chip, favoriteIds, recentIds, query, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));

  // Reset pagination batch whenever search/filter/sort changes
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
    setCurrentPage(1);
    setPageMode('scroll');
  }, [query, category, ratioFilter, languageFilter, chip, sortBy]);

  const visibleTemplates = useMemo(() => {
    if (pageMode === 'paged') {
      const safePage = Math.min(Math.max(1, currentPage), totalPages);
      const start = (safePage - 1) * PAGE_SIZE;
      return filtered.slice(start, start + PAGE_SIZE);
    }
    return filtered.slice(0, visibleCount);
  }, [filtered, visibleCount, pageMode, currentPage, totalPages]);

  const hasMore = pageMode === 'scroll' && visibleCount < filtered.length;

  const goToPage = (page: number) => {
    const clamped = Math.min(Math.max(1, page), totalPages);
    setPageMode('paged');
    setCurrentPage(clamped);
    resultsTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // Automatic infinite scroll via IntersectionObserver
  useEffect(() => {
    if (!hasMore || activeTab !== 'browse') return;
    const node = loadMoreRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleCount((prev) => Math.min(filtered.length, prev + PAGE_SIZE));
        }
      },
      { rootMargin: '260px' }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, activeTab, filtered.length]);

  const toggleFavorite = (id: string) => {
    setFavoriteIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [id, ...prev]
    );
  };

  const recordRecent = (id: string) => {
    setRecentIds((prev) => [id, ...prev.filter((x) => x !== id)].slice(0, 16));
  };

  const openTemplate = (tpl: StudioTemplate, skipSlotPicker = false) => {
    stopCardSong();
    unlockAudioNow();
    recordRecent(tpl.id);
    bumpUsage(tpl.id);
    setEditorAutoExport(false);
    setEditorExportRes(defaultExportQuality);
    if (skipSlotPicker) {
      setEditorInitialClips(undefined);
      setSelected(tpl);
      return;
    }
    setSlotPickerTemplate(tpl);
  };

  const quickExportTemplate = (tpl: StudioTemplate, quality?: ExportResOption) => {
    stopCardSong();
    unlockAudioNow();
    recordRecent(tpl.id);
    bumpUsage(tpl.id);
    setEditorInitialClips(undefined);
    setEditorInitialRatio(tpl.aspectRatio);
    setEditorExportRes(quality ?? defaultExportQuality);
    setEditorAutoExport(true);
    setSelected(tpl);
  };

  const handleGlobalUpload = (file: File | undefined, autoOpenTpl?: StudioTemplate | null) => {
    if (!file) return;
    const isVid = file.type.startsWith('video/');
    const isImg = file.type.startsWith('image/');
    if (!isVid && !isImg) {
      notify({ title: 'Unsupported file', message: 'Please pick a video (MP4/MOV/WebM) or photo.', kind: 'warning' });
      return;
    }
    if (file.size > MAX_VIDEO_FILE_BYTES) {
      notify({ title: 'File too large', message: 'Maximum file size is 2 GB.', kind: 'warning' });
      return;
    }
    if (uploadedMedia?.url?.startsWith('blob:')) URL.revokeObjectURL(uploadedMedia.url);
    const url = URL.createObjectURL(file);
    const nextMedia = { url, type: isVid ? ('video' as const) : ('image' as const), name: file.name };
    setUploadedMedia(nextMedia);
    notify({
      title: isVid ? 'Video uploaded!' : 'Photo uploaded!',
      message: autoOpenTpl
        ? `Applying "${autoOpenTpl.name}" template...`
        : 'Tap any template to apply it automatically.',
      kind: 'success',
    });
    if (autoOpenTpl) {
      openTemplate(autoOpenTpl, true);
    }
  };

  const handleApplyToEditor = (tpl: StudioTemplate, overrides: TemplateCustomization = {}) => {
    recordRecent(tpl.id);
    const project = buildTemplateProject(tpl, {
      ...overrides,
      mediaUrl: overrides.mediaUrl ?? uploadedMedia?.url,
      mediaType: overrides.mediaType ?? uploadedMedia?.type,
    });
    onOpenInProEditor(project);
    notify({ title: `Opened "${tpl.name}" in Pro Editor`, kind: 'success' });
    setSelected(null);
  };

  const handleSaveAsMyTemplate = (custom: TemplateCustomization) => {
    if (!selected) return;
    const copy: StudioTemplate = {
      ...selected,
      id: `custom_${Date.now()}`,
      name: `${selected.name} (Custom)`,
      headline: custom.headline ?? selected.headline,
      subtitle: custom.subtitle ?? selected.subtitle,
      gradientFrom: custom.gradientFrom ?? selected.gradientFrom,
      gradientTo: custom.gradientTo ?? selected.gradientTo,
      accentColor: custom.accentColor ?? selected.accentColor,
      transition: custom.transition ?? selected.transition,
      effectPreset: custom.effectPreset ?? selected.effectPreset,
      duration: custom.duration ?? selected.duration,
      aspectRatio: custom.aspectRatio ?? selected.aspectRatio,
      badges: ['New', 'Free'],
      popularity: 100,
      createdAt: Date.now(),
      isCustom: true,
    };
    setCustomTemplates((prev) => [copy, ...prev]);
    notify({ title: 'Saved to My Templates', kind: 'success' });
  };

  const handleCreateTemplate = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newName.trim();
    if (!title) {
      notify({ title: 'Please enter a template name.', kind: 'warning' });
      return;
    }
    const created: StudioTemplate = {
      id: `custom_${Date.now()}`,
      name: title,
      category: newCategory,
      subcategory: 'Custom',
      mood: 'Custom',
      description: `Custom ${newCategory.toLowerCase()} template created by you.`,
      aspectRatio: newRatio,
      fps: 30,
      duration: Math.max(3, Math.min(30, newDuration)),
      gradientFrom: newFrom,
      gradientTo: newTo,
      accentColor: newAccent,
      headline: newHeadline.trim() || title.toUpperCase(),
      subtitle: newSubtitle.trim(),
      textTemplate: 'title_card',
      textAnimation: 'pop',
      transition: 'cross_dissolve',
      lut: 'none',
      effectPreset: 'glow',
      badges: ['New', 'Free'],
      popularity: 100,
      createdAt: Date.now(),
      keywords: [title.toLowerCase(), newCategory.toLowerCase(), 'custom'],
      isCustom: true,
    };
    setCustomTemplates((prev) => [created, ...prev]);
    setNewName('');
    setActiveTab('browse');
    setChip('My Templates');
    notify({ title: `Created "${title}" in My Templates`, kind: 'success' });
  };

  const handleDeleteCustom = (id: string) => {
    setCustomTemplates((prev) => prev.filter((t) => t.id !== id));
    setFavoriteIds((prev) => prev.filter((x) => x !== id));
    notify({ title: 'Template removed', kind: 'info' });
  };

  const handleDuplicateTemplate = (tpl: StudioTemplate) => {
    const dup: StudioTemplate = {
      ...tpl,
      id: `custom_${Date.now()}`,
      name: `${tpl.name} Copy`,
      createdAt: Date.now(),
      isCustom: true,
      badges: ['New', 'Free'],
    };
    setCustomTemplates((prev) => [dup, ...prev]);
    notify({ title: `Duplicated "${tpl.name}"`, kind: 'success' });
  };

  return (
    <div className="space-y-5">
      {/* Hidden File Pickers for Phone Gallery Upload */}
      <input
        ref={topUploadRef}
        type="file"
        accept="video/*,image/*"
        className="hidden"
        onChange={(e) => {
          handleGlobalUpload(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <input
        ref={cardUploadRef}
        type="file"
        accept="video/*,image/*"
        className="hidden"
        onChange={(e) => {
          handleGlobalUpload(e.target.files?.[0], pendingTemplateForUploadRef.current);
          pendingTemplateForUploadRef.current = null;
          e.target.value = '';
        }}
      />

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#11131E] p-4 sm:p-5">
        <div className="flex items-center gap-3 min-w-0">
          {onBackToDashboard && (
            <button
              type="button"
              onClick={onBackToDashboard}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-2 text-xs font-medium text-[#E2E6F5] hover:bg-white/[0.08]"
              aria-label="Back to Dashboard"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Dashboard</span>
            </button>
          )}
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-fuchsia-600 to-violet-600 text-white shrink-0">
            <Layers className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h1 className="font-display text-lg font-bold text-white truncate sm:text-xl">
              AI Video Template Marketplace & Studio
            </h1>
            <p className="text-xs text-[#94A3B8]">
              {allTemplates.length} templates · One-click AI edit, beat-sync FX, 3D, green screen & 4K export
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-xl border border-white/10 bg-[#090B14] p-0.5 text-[10.5px] font-bold">
            {(
              [
                { id: '720p' as ExportResOption, label: '720p HD' },
                { id: '1080p' as ExportResOption, label: '1080p' },
                { id: '4k' as ExportResOption, label: '4K' },
              ] as const
            ).map((q) => (
              <button
                key={q.id}
                type="button"
                onClick={() => setDefaultExportQuality(q.id)}
                className={`rounded-lg px-2 py-1.5 transition ${
                  defaultExportQuality === q.id
                    ? 'bg-emerald-500 text-[#041310]'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                {q.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingUserTpl(null);
              setCreateStudioOpen(true);
            }}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-gradient-to-r from-fuchsia-500 to-violet-600 px-3.5 py-2 text-xs font-bold text-white shadow-lg hover:brightness-110"
          >
            <Plus className="h-3.5 w-3.5" /> Create Your Own Template
          </button>
          <button
            type="button"
            onClick={() => setProStudioOpen(true)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-500 via-indigo-500 to-fuchsia-600 px-3.5 py-2 text-xs font-bold text-white shadow-lg hover:brightness-110"
          >
            <Wand2 className="h-3.5 w-3.5" /> PRO TEMPLATE STUDIO
          </button>
          <button
            type="button"
            onClick={() => setMusicAppsOpen(true)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-100 hover:bg-emerald-500/25"
          >
            <Music2 className="h-3.5 w-3.5" /> Connect Music Apps
          </button>
          <button
            type="button"
            onClick={() => topUploadRef.current?.click()}
            className="vision-gradient-btn inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-white"
          >
            <Upload className="h-3.5 w-3.5" />
            {uploadedMedia ? 'Change My Photo/Video' : 'One-Click Edit (Upload)'}
          </button>
          <button
            type="button"
            onClick={handleRunAutoUpdate}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-100 hover:bg-emerald-500/25"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Update
          </button>
          <button
            type="button"
            onClick={() => setAdminOpen(true)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-100 hover:bg-amber-500/25"
          >
            <Shield className="h-3.5 w-3.5" /> Admin
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('browse')}
            className={`min-h-[38px] rounded-xl px-3 py-2 text-xs font-semibold transition ${
              activeTab === 'browse'
                ? 'border border-violet-400/50 bg-violet-600/25 text-white'
                : 'border border-white/10 bg-white/[0.03] text-[#CBD5E1] hover:text-white'
            }`}
          >
            Library
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('create')}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
              activeTab === 'create'
                ? 'border border-violet-400/50 bg-violet-600/25 text-white'
                : 'border border-white/10 bg-white/[0.03] text-[#CBD5E1] hover:text-white'
            }`}
          >
            <Plus className="h-3.5 w-3.5" /> Create
          </button>
        </div>
      </div>

      {/* Uploaded Phone Video Ready Banner */}
      {uploadedMedia && activeTab === 'browse' && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-400/35 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-100">
          <div className="flex items-center gap-2 min-w-0">
            <Film className="h-4 w-4 shrink-0 text-emerald-300" />
            <span className="truncate">
              <strong>My {uploadedMedia.type === 'video' ? 'Video' : 'Photo'} Ready:</strong> {uploadedMedia.name} — tap any template below to apply it instantly!
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => topUploadRef.current?.click()}
              className="rounded-lg border border-emerald-400/40 bg-emerald-500/20 px-2.5 py-1 font-medium text-white hover:bg-emerald-500/30"
            >
              Replace
            </button>
            <button
              type="button"
              onClick={() => {
                if (uploadedMedia.url.startsWith('blob:')) URL.revokeObjectURL(uploadedMedia.url);
                setUploadedMedia(null);
              }}
              className="rounded-lg p-1 text-emerald-200 hover:text-white"
              aria-label="Remove uploaded video"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {activeTab === 'create' ? (
        <form
          onSubmit={handleCreateTemplate}
          className="grid grid-cols-1 gap-6 rounded-2xl border border-white/[0.08] bg-[#11131E] p-5 sm:p-6 lg:grid-cols-12"
        >
          <div className="space-y-4 lg:col-span-7">
            <h2 className="font-display text-lg font-semibold text-white">Create Reusable Template</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block space-y-1.5 text-xs text-[#A1A8C0]">
                <span>Template Name</span>
                <input
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Diwali Family Intro"
                  className="w-full rounded-xl border border-white/10 bg-[#0B0D16] px-3 py-2.5 text-sm text-white outline-none focus:border-violet-400"
                />
              </label>
              <label className="block space-y-1.5 text-xs text-[#A1A8C0]">
                <span>Category</span>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as TemplateCategory)}
                  className="w-full rounded-xl border border-white/10 bg-[#0B0D16] px-3 py-2.5 text-sm text-white outline-none focus:border-violet-400"
                >
                  {TEMPLATE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1.5 text-xs text-[#A1A8C0]">
                <span>Headline Text</span>
                <input
                  value={newHeadline}
                  onChange={(e) => setNewHeadline(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#0B0D16] px-3 py-2.5 text-sm text-white outline-none focus:border-violet-400"
                />
              </label>
              <label className="block space-y-1.5 text-xs text-[#A1A8C0]">
                <span>Subtitle</span>
                <input
                  value={newSubtitle}
                  onChange={(e) => setNewSubtitle(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#0B0D16] px-3 py-2.5 text-sm text-white outline-none focus:border-violet-400"
                />
              </label>
              <label className="block space-y-1.5 text-xs text-[#A1A8C0]">
                <span>Aspect Ratio</span>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['9:16', '16:9', '1:1'] as AspectRatio[]).map((ar) => (
                    <button
                      key={ar}
                      type="button"
                      onClick={() => setNewRatio(ar)}
                      className={`rounded-lg py-2 font-mono text-xs ${
                        newRatio === ar ? 'bg-violet-600 text-white' : 'border border-white/10 bg-[#0B0D16] text-[#A1A8C0]'
                      }`}
                    >
                      {ar}
                    </button>
                  ))}
                </div>
              </label>
              <label className="block space-y-1.5 text-xs text-[#A1A8C0]">
                <span>Duration ({newDuration}s)</span>
                <input
                  type="range"
                  min={3}
                  max={30}
                  value={newDuration}
                  onChange={(e) => setNewDuration(Number(e.target.value))}
                  className="mt-2 w-full accent-violet-500"
                />
              </label>
            </div>
            <div className="flex flex-wrap items-center gap-6 pt-1 text-xs text-[#A1A8C0]">
              <label className="flex items-center gap-2">
                Background 1 <input type="color" value={newFrom} onChange={(e) => setNewFrom(e.target.value)} className="h-7 w-9 rounded bg-transparent" />
              </label>
              <label className="flex items-center gap-2">
                Background 2 <input type="color" value={newTo} onChange={(e) => setNewTo(e.target.value)} className="h-7 w-9 rounded bg-transparent" />
              </label>
              <label className="flex items-center gap-2">
                Accent <input type="color" value={newAccent} onChange={(e) => setNewAccent(e.target.value)} className="h-7 w-9 rounded bg-transparent" />
              </label>
            </div>
            <button
              type="submit"
              className="vision-gradient-btn inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white"
            >
              <Sparkles className="h-4 w-4" /> Save Template to My Library
            </button>
          </div>

          <div className="flex flex-col items-center justify-center lg:col-span-5">
            <div
              className={`relative flex flex-col items-center justify-center overflow-hidden rounded-2xl border border-white/10 p-6 text-center shadow-2xl ${
                newRatio === '9:16'
                  ? 'aspect-[9/16] w-56'
                  : newRatio === '1:1'
                  ? 'aspect-square w-64'
                  : 'aspect-video w-full max-w-sm'
              }`}
              style={{ background: `linear-gradient(135deg, ${newFrom}, ${newTo})` }}
            >
              <span
                className="font-display text-xl font-bold leading-tight text-white drop-shadow-lg"
                style={{ textShadow: `0 2px 18px ${newAccent}66` }}
              >
                {newHeadline || 'YOUR TITLE'}
              </span>
              <span className="mt-2 text-xs text-white/80">{newSubtitle}</span>
              <span
                className="absolute bottom-3 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-medium text-white"
                style={{ backgroundColor: `${newAccent}33`, border: `1px solid ${newAccent}66` }}
              >
                {newRatio} · {newDuration}s
              </span>
            </div>
          </div>
        </form>
      ) : (
        <>
          {/* Hidden audio picker for attaching authorized/licensed song files */}
          <input
            ref={attachAudioInputRef}
            type="file"
            accept="audio/*"
            className="hidden"
            onChange={(e) => {
              handleAttachLicensedAudioFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />

          {/* MY CREATED TEMPLATES SECTION */}
          <section className="space-y-3 rounded-2xl border border-emerald-400/30 bg-gradient-to-br from-[#0b231e] via-[#101627] to-[#0b0d16] p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-extrabold text-white sm:text-lg">
                  ✨ My Created Templates ({myCreatedTemplates.length})
                </h2>
                <p className="text-[11px] text-emerald-100/80">
                  Your saved templates — re-edit, delete, export 720p/1080p, or toggle Private / Public.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingUserTpl(null);
                  setCreateStudioOpen(true);
                }}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl bg-emerald-400 px-3 py-1.5 text-xs font-bold text-[#041310] hover:bg-emerald-300"
              >
                <Plus className="h-3.5 w-3.5" /> Create Your Own Template
              </button>
            </div>

            {myCreatedTemplates.length === 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-emerald-400/30 bg-black/25 p-4 text-xs text-[#CBD5E1]">
                <span>
                  You haven&apos;t created a template yet. Upload photos/videos, add music, effects, text & emoji, then save it here!
                </span>
                {!user && (
                  <button
                    type="button"
                    onClick={() => void signInWithGoogle()}
                    className="rounded-lg border border-white/15 bg-white/10 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-white/20"
                  >
                    Sign In to Sync Cloud
                  </button>
                )}
              </div>
            ) : (
              <div className="flex gap-3 overflow-x-auto pb-2 vision-subtle-scroll">
                {myCreatedTemplates.map((item) => {
                  const studioTpl = userTemplateDocToStudioTemplate(item);
                  const isPlaying = playingSongTplId === item.id;
                  const isLive = hoveredPreviewId === item.id || isPlaying;
                  return (
                    <div
                      key={item.id}
                      onMouseEnter={() => setHoveredPreviewId(item.id)}
                      onMouseLeave={() => setHoveredPreviewId((c) => (c === item.id ? null : c))}
                      className="flex w-[248px] shrink-0 flex-col overflow-hidden rounded-2xl border border-emerald-400/25 bg-[#0b1019] shadow-lg"
                    >
                      <div
                        onClick={() => handleUseUserTemplate(item)}
                        className="relative aspect-[16/10] w-full cursor-pointer overflow-hidden"
                        style={{ background: `linear-gradient(135deg, ${item.gradientFrom}, ${item.gradientTo})` }}
                      >
                        {isLive ? (
                          <CardLiveCanvasPreview template={studioTpl} width={320} height={200} />
                        ) : (
                          <CardStaticCanvasThumbnail template={studioTpl} width={320} height={200} />
                        )}
                        <span
                          className={`absolute left-2 top-2 inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[9px] font-bold ${
                            item.visibility === 'public'
                              ? 'bg-emerald-400 text-[#041310]'
                              : 'bg-slate-800/90 text-slate-100'
                          }`}
                        >
                          {item.visibility === 'public' ? <Globe className="h-2.5 w-2.5" /> : <Lock className="h-2.5 w-2.5" />}
                          {item.visibility === 'public' ? 'Public' : 'Private'}
                        </span>
                        <span className="absolute right-2 top-2 rounded bg-black/70 px-1.5 py-0.5 font-mono text-[9px] text-white">
                          {item.aspectRatio} · {item.duration}s
                        </span>
                      </div>

                      <div className="flex flex-1 flex-col justify-between gap-2 p-2.5">
                        <div>
                          <h3 className="line-clamp-1 text-xs font-bold text-white">{item.name}</h3>
                          <p className="line-clamp-1 text-[10px] text-emerald-200/80">
                            🎵 {studioTpl.musicLabel} · {item.musicLanguage}
                          </p>
                          <p className="text-[9.5px] text-[#94A3B8]">
                            {item.isLocalOnly ? 'Saved on this device' : `Cloud • ❤️ ${item.likesCount} • ${item.usesCount} uses`}
                          </p>
                        </div>

                        <div className="space-y-1.5">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleUseUserTemplate(item)}
                              className="min-h-[30px] flex-1 rounded-lg bg-emerald-500 px-2 py-1 text-[10px] font-bold text-[#041310] hover:bg-emerald-400"
                            >
                              Use Template
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingUserTpl(item);
                                setCreateStudioOpen(true);
                              }}
                              className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2 py-1 text-[10px] font-semibold text-white hover:bg-white/15"
                              title="Edit Template"
                            >
                              <Pencil className="h-3 w-3" /> Edit
                            </button>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => void handleToggleUserTemplateVisibility(item)}
                              className="inline-flex min-h-[28px] flex-1 items-center justify-center gap-1 rounded-lg border border-sky-400/30 bg-sky-500/15 px-2 py-1 text-[9.5px] font-semibold text-sky-100 hover:bg-sky-500/25"
                            >
                              {item.visibility === 'public' ? <Lock className="h-3 w-3" /> : <Globe className="h-3 w-3" />}
                              {item.visibility === 'public' ? 'Make Private' : 'Make Public'}
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteUserTemplate(item)}
                              className="inline-flex min-h-[28px] items-center justify-center rounded-lg border border-rose-400/30 bg-rose-500/15 px-2 py-1 text-rose-200 hover:bg-rose-500/25"
                              title="Delete Template"
                              aria-label={`Delete ${item.name}`}
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* COMMUNITY PUBLIC TEMPLATES SECTION */}
          {(publicTemplates.length > 0 || loadingCommunity) && (
            <section className="space-y-3 rounded-2xl border border-cyan-400/30 bg-gradient-to-br from-[#0b1e2b] via-[#101424] to-[#0b0d16] p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="inline-flex items-center gap-1.5 font-display text-base font-extrabold text-white sm:text-lg">
                    <Users className="h-4.5 w-4.5 text-cyan-300" /> Community Public Templates ({publicTemplates.length})
                  </h2>
                  <p className="text-[11px] text-cyan-100/80">
                    Templates shared by creators with authorized music — preview, like, and use directly.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void refreshPublicTemplates()}
                  className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/35 bg-cyan-500/15 px-2.5 py-1 text-[10.5px] font-semibold text-cyan-100 hover:bg-cyan-500/25"
                >
                  <RefreshCw className={`h-3 w-3 ${loadingCommunity ? 'animate-spin' : ''}`} /> Refresh
                </button>
              </div>

              <div className="flex gap-3 overflow-x-auto pb-2 vision-subtle-scroll">
                {publicTemplates.map((item) => {
                  const studioTpl = userTemplateDocToStudioTemplate(item);
                  const isPlaying = playingSongTplId === item.id;
                  const isLive = hoveredPreviewId === item.id || isPlaying;
                  const liked = Boolean(likedMap[item.id]);
                  return (
                    <div
                      key={item.id}
                      onMouseEnter={() => setHoveredPreviewId(item.id)}
                      onMouseLeave={() => setHoveredPreviewId((c) => (c === item.id ? null : c))}
                      className="flex w-[248px] shrink-0 flex-col overflow-hidden rounded-2xl border border-cyan-400/25 bg-[#0b1019] shadow-lg"
                    >
                      <div
                        onClick={() => handleUseUserTemplate(item, true)}
                        className="relative aspect-[16/10] w-full cursor-pointer overflow-hidden"
                        style={{ background: `linear-gradient(135deg, ${item.gradientFrom}, ${item.gradientTo})` }}
                      >
                        {isLive ? (
                          <CardLiveCanvasPreview template={studioTpl} width={320} height={200} />
                        ) : (
                          <CardStaticCanvasThumbnail template={studioTpl} width={320} height={200} />
                        )}
                        <span className="absolute left-2 top-2 rounded bg-black/75 px-1.5 py-0.5 text-[9px] font-semibold text-cyan-200">
                          by {item.creatorName}
                        </span>
                        <span className="absolute right-2 top-2 rounded bg-black/70 px-1.5 py-0.5 font-mono text-[9px] text-white">
                          {item.aspectRatio} · {item.duration}s
                        </span>
                      </div>

                      <div className="flex flex-1 flex-col justify-between gap-2 p-2.5">
                        <div>
                          <h3 className="line-clamp-1 text-xs font-bold text-white">{item.name}</h3>
                          <p className="line-clamp-1 text-[10px] text-cyan-200/85">
                            🎵 {studioTpl.musicLabel} · {item.musicLanguage}
                          </p>
                          <p className="text-[9.5px] text-[#94A3B8]">
                            👤 {item.creatorName} • {item.usesCount} uses
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => toggleCardSong(item.id, item.assignedMusicId, studioTpl)}
                            className={`inline-flex min-h-[30px] items-center justify-center rounded-lg px-2 py-1 text-[10px] font-bold ${
                              isPlaying
                                ? 'bg-emerald-400 text-[#041310]'
                                : 'border border-emerald-400/35 bg-emerald-500/15 text-emerald-100'
                            }`}
                            title="Play Music Preview"
                          >
                            {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleLikePublicTemplate(item)}
                            className={`inline-flex min-h-[30px] items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold ${
                              liked
                                ? 'bg-rose-500 text-white'
                                : 'border border-white/15 bg-white/5 text-[#E2E8F0] hover:bg-white/15'
                            }`}
                          >
                            <Heart className={`h-3 w-3 ${liked ? 'fill-current' : ''}`} />
                            {item.likesCount}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleUseUserTemplate(item, true)}
                            className="min-h-[30px] flex-1 rounded-lg bg-gradient-to-r from-cyan-500 to-violet-600 px-2 py-1 text-[10px] font-bold text-white hover:brightness-110"
                          >
                            Use Template
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* FILM & ALBUM SONG-INSPIRED TEMPLATES (HONEST LICENSE FLOW) */}
          <section className="space-y-3 rounded-2xl border border-fuchsia-400/35 bg-gradient-to-br from-[#23102b] via-[#131224] to-[#0b1020] p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-extrabold text-white sm:text-lg">
                  🎶 Film & Album Song-Inspired Templates
                </h2>
                <p className="mt-0.5 text-[11px] text-fuchsia-100/80">
                  Bhojpuri (10) • Hindi (8) • Punjabi (6) • Tamil (5) — Copyrighted tracks are never bundled without a license. Preview with the matched beat rhythm or attach your authorized MP3/WAV file.
                </p>
              </div>
              <span className="rounded-full border border-amber-400/40 bg-amber-500/15 px-2.5 py-1 text-[10px] font-bold text-amber-200">
                Licensed Audio Required
              </span>
            </div>

            <div className="flex gap-1.5 overflow-x-auto pb-1 vision-subtle-scroll">
              {(
                [
                  { id: 'All' as const, label: 'All (29)' },
                  { id: 'Bhojpuri' as const, label: '🔥 Bhojpuri (10)' },
                  { id: 'Hindi' as const, label: '💕 Hindi Film (8)' },
                  { id: 'Punjabi' as const, label: '😎 Punjabi (6)' },
                  { id: 'Tamil' as const, label: '⚡ Tamil (5)' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilmLangFilter(tab.id)}
                  className={`whitespace-nowrap shrink-0 rounded-full px-3 py-1.5 text-[11px] font-semibold transition ${
                    filmLangFilter === tab.id
                      ? 'bg-fuchsia-500 text-white shadow'
                      : 'border border-white/15 bg-black/35 text-[#E2E8F0] hover:border-fuchsia-400/50'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex gap-3 overflow-x-auto pb-2 vision-subtle-scroll">
              {filmTemplatesLive.map((tpl) => {
                const strictStatus = getStrictSongLinkStatus(tpl);
                const song = strictStatus.track || getDefaultSongForTemplate(tpl);
                const hasCustomLicensedAudio = Boolean(song?.isUserCustom && song?.hasUploadedAudio);
                const isPlaying = playingSongTplId === tpl.id;
                const isLive = hoveredPreviewId === tpl.id || isPlaying;
                return (
                  <div
                    key={tpl.id}
                    onMouseEnter={() => setHoveredPreviewId(tpl.id)}
                    onMouseLeave={() => setHoveredPreviewId((cur) => (cur === tpl.id ? null : cur))}
                    className="flex w-[248px] shrink-0 flex-col overflow-hidden rounded-2xl border border-fuchsia-400/25 bg-[#0e0c18] shadow-lg transition hover:border-fuchsia-400/70"
                  >
                    <div
                      onClick={() => openTemplate(tpl)}
                      className="relative aspect-[16/10] w-full cursor-pointer overflow-hidden"
                      style={{ background: `linear-gradient(135deg, ${tpl.gradientFrom}, ${tpl.gradientTo})` }}
                    >
                      {isLive ? (
                        <CardLiveCanvasPreview
                          template={tpl}
                          mediaUrl={uploadedMedia?.url}
                          mediaType={uploadedMedia?.type}
                          width={320}
                          height={200}
                        />
                      ) : (
                        <CardStaticCanvasThumbnail template={tpl} width={320} height={200} />
                      )}
                      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/90 to-transparent" />
                      <span
                        className={`absolute left-2 top-2 rounded px-1.5 py-0.5 text-[8.5px] font-bold ${
                          hasCustomLicensedAudio
                            ? 'bg-emerald-400 text-[#041310]'
                            : 'bg-amber-400/95 text-black'
                        }`}
                      >
                        {hasCustomLicensedAudio ? 'Licensed Audio Attached' : 'Beat Preview • License Req.'}
                      </span>
                      <span className="absolute bottom-1.5 right-2 rounded bg-emerald-500/90 px-1.5 py-0.5 text-[9px] font-bold text-[#041310]">
                        🌐 {tpl.musicLanguage}
                      </span>
                    </div>

                    <div className="flex flex-1 flex-col justify-between gap-2 p-2.5">
                      <div className="space-y-0.5">
                        <h3 className="line-clamp-1 text-xs font-bold text-white">🎬 {tpl.name}</h3>
                        <p className="line-clamp-1 text-[10.5px] font-semibold text-fuchsia-200">
                          🎵 {tpl.referenceSongTitle || song.title}
                        </p>
                        <p className="line-clamp-1 text-[10px] text-[#94A3B8]">
                          🎤 {tpl.referenceSinger || song.artist}
                        </p>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => toggleCardSong(tpl.id, song.id, tpl)}
                            className={`inline-flex min-h-[30px] items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold transition ${
                              isPlaying
                                ? 'bg-emerald-400 text-[#041310]'
                                : 'border border-emerald-400/35 bg-emerald-500/15 text-emerald-100 hover:bg-emerald-400 hover:text-[#041310]'
                            }`}
                          >
                            {isPlaying ? <Pause className="h-3 w-3 fill-current" /> : <Play className="h-3 w-3 fill-current" />}
                            {isPlaying ? 'Stop' : hasCustomLicensedAudio ? 'Play Song' : 'Beat Preview'}
                          </button>
                          <button
                            type="button"
                            onClick={() => openTemplate(tpl)}
                            className="min-h-[30px] flex-1 rounded-lg bg-gradient-to-r from-fuchsia-500 to-violet-600 px-2 py-1 text-[10px] font-bold text-white hover:brightness-110"
                          >
                            ✨ Use Template
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            pendingAttachTplRef.current = tpl;
                            attachAudioInputRef.current?.click();
                          }}
                          className="inline-flex min-h-[28px] w-full items-center justify-center gap-1 rounded-lg border border-sky-400/35 bg-sky-500/15 px-2 py-1 text-[9.5px] font-semibold text-sky-100 hover:bg-sky-500/25"
                        >
                          <Upload className="h-3 w-3" />
                          {hasCustomLicensedAudio ? 'Replace Licensed Audio' : 'Attach Licensed MP3/WAV'}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* DEDICATED BHOJPURI SPECIAL SECTION (ALL 8 REQUESTED SUB-THEMES) */}
          <section className="space-y-3 rounded-2xl border border-orange-500/35 bg-gradient-to-br from-[#2b0b0b] via-[#160f1a] to-[#0b0d16] p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-extrabold text-white sm:text-lg">
                  🔥 भोजपुरी स्पेशल & रंगदारी
                </h2>
                <p className="text-[11px] text-amber-200/80">
                  भोजपुरी रंगदारी • भौकाल • दबंगई • एटीट्यूड • रोमांटिक • सैड • DJ • वायरल रील्स
                </p>
              </div>
              <span className="rounded-full border border-amber-400/40 bg-amber-500/15 px-2.5 py-1 font-mono text-[10px] font-bold text-amber-200">
                {bhojpuriSpecialFiltered.length} Templates · Auto-Linked Bhojpuri Music
              </span>
            </div>

            {/* 8 Required Bhojpuri Special Theme Pills */}
            <div className="flex gap-1.5 overflow-x-auto pb-1 vision-subtle-scroll">
              {[
                { id: 'all', label: '🔥 सभी स्पेशल' },
                { id: 'रंगदारी', label: '💪 भोजपुरी रंगदारी' },
                { id: 'भौकाल', label: '👑 भोजपुरी भौकाल' },
                { id: 'दबंग', label: '😎 भोजपुरी दबंगई' },
                { id: 'एटीट्यूड', label: '⚡ भोजपुरी एटीट्यूड' },
                { id: 'रोमांटिक', label: '❤️ भोजपुरी रोमांटिक' },
                { id: 'सैड', label: '💔 भोजपुरी सैड' },
                { id: 'dj', label: '🎧 भोजपुरी DJ' },
                { id: 'वायरल', label: '🚀 भोजपुरी वायरल रील्स' },
              ].map((th) => {
                const active = specialThemeId === th.id;
                return (
                  <button
                    key={th.id}
                    type="button"
                    onClick={() => setSpecialThemeId(th.id)}
                    className={`whitespace-nowrap shrink-0 rounded-full px-3 py-1.5 text-[11px] font-semibold transition ${
                      active
                        ? 'bg-amber-400 text-black shadow'
                        : 'border border-white/15 bg-black/35 text-[#F1F5F9] hover:border-amber-400/50'
                    }`}
                  >
                    {th.label}
                  </button>
                );
              })}
            </div>

            {/* Horizontal / Responsive Card Shelf */}
            <div className="flex gap-3 overflow-x-auto pb-2 vision-subtle-scroll">
              {bhojpuriSpecialFiltered.map((tpl) => {
                const strictStatus = getStrictSongLinkStatus(tpl);
                const song = strictStatus.track || getDefaultSongForTemplate(tpl);
                const songMissing = strictStatus.status === 'missing' || strictStatus.status === 'mismatch';
                const isPlaying = playingSongTplId === tpl.id;
                const isLive = hoveredPreviewId === tpl.id || isPlaying;
                return (
                  <div
                    key={tpl.id}
                    onMouseEnter={() => setHoveredPreviewId(tpl.id)}
                    onMouseLeave={() => setHoveredPreviewId((cur) => (cur === tpl.id ? null : cur))}
                    className="flex w-[225px] shrink-0 flex-col overflow-hidden rounded-2xl border border-amber-400/25 bg-[#0e0c14] shadow-lg transition hover:border-amber-400/70 sm:w-[242px]"
                  >
                    <div
                      onClick={() => openTemplate(tpl)}
                      className="relative aspect-[16/10] w-full cursor-pointer overflow-hidden"
                      style={{ background: `linear-gradient(135deg, ${tpl.gradientFrom}, ${tpl.gradientTo})` }}
                    >
                      {isLive ? (
                        <CardLiveCanvasPreview
                          template={tpl}
                          mediaUrl={uploadedMedia?.url}
                          mediaType={uploadedMedia?.type}
                          width={320}
                          height={200}
                        />
                      ) : (
                        <CardStaticCanvasThumbnail template={tpl} width={320} height={200} />
                      )}
                      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/90 to-transparent" />
                      <div className="absolute left-2 top-2 flex items-center gap-1 font-mono text-[9px] font-bold">
                        <span className="rounded bg-amber-400 px-1.5 py-0.5 text-black">
                          {tpl.resolutionTag || '4K'}
                        </span>
                        <span className="rounded bg-black/65 px-1.5 py-0.5 text-white">
                          {tpl.aspectRatio}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleFavorite(tpl.id);
                        }}
                        aria-label="Favorite template"
                        className={`absolute right-2 top-2 rounded-full bg-black/55 p-1 ${
                          favoriteIds.includes(tpl.id) ? 'text-rose-400' : 'text-white/80 hover:text-white'
                        }`}
                      >
                        <Heart className="h-3 w-3" fill={favoriteIds.includes(tpl.id) ? 'currentColor' : 'none'} />
                      </button>
                      <span className="absolute bottom-1.5 right-2 rounded bg-emerald-500/90 px-1.5 py-0.5 text-[9px] font-bold text-[#041310]">
                        🌐 {tpl.musicLanguage || song.language}
                      </span>
                    </div>

                    <div className="flex flex-1 flex-col justify-between gap-2 p-2.5">
                      <div className="space-y-1">
                        <h3 className="line-clamp-1 text-xs font-bold text-white">🎬 {tpl.name}</h3>
                        <p className={`line-clamp-1 text-[10.5px] font-medium ${songMissing ? 'text-rose-300' : 'text-emerald-200'}`}>
                          {songMissing ? '⚠️ No licensed song linked' : `🎵 ${song.title}`}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => toggleCardSong(tpl.id, song.id, tpl)}
                          className={`inline-flex min-h-[32px] items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold transition ${
                            isPlaying
                              ? 'bg-emerald-400 text-[#041310]'
                              : 'border border-emerald-400/35 bg-emerald-500/15 text-emerald-100 hover:bg-emerald-400 hover:text-[#041310]'
                          }`}
                        >
                          {isPlaying ? <Pause className="h-3 w-3 fill-current" /> : <Play className="h-3 w-3 fill-current" />}
                          {isPlaying ? 'Stop' : 'Play'}
                        </button>
                        <button
                          type="button"
                          onClick={() => openTemplate(tpl)}
                          className="min-h-[32px] flex-1 rounded-lg bg-gradient-to-r from-amber-400 to-orange-500 px-2 py-1 text-[10px] font-extrabold text-black transition hover:brightness-110"
                        >
                          ✨ Use Template
                        </button>
                        <button
                          type="button"
                          onClick={() => quickExportTemplate(tpl, defaultExportQuality)}
                          aria-label={`Export ${defaultExportQuality}`}
                          title={`Export ${defaultExportQuality.toUpperCase()}`}
                          className="flex min-h-[32px] w-[30px] shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/[0.06] text-white hover:bg-violet-600"
                        >
                          <Download className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* TRENDING TEMPLATES SHELF (MOST USED FIRST) */}
          <section className="space-y-2.5 rounded-2xl border border-white/[0.08] bg-[#11131E] p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-sm font-bold text-white sm:text-base">
                🔥 Trending Templates <span className="ml-1 text-[11px] font-normal text-[#94A3B8]">(Most used first)</span>
              </h2>
              <button
                type="button"
                onClick={() => { setChip('Trending'); setSortBy('used'); resultsTopRef.current?.scrollIntoView({ behavior: 'smooth' }); }}
                className="text-[11px] font-semibold text-fuchsia-300 hover:underline"
              >
                View All →
              </button>
            </div>
            <div className="flex gap-2.5 overflow-x-auto pb-1 vision-subtle-scroll">
              {trendingShelfTemplates.map((tpl) => {
                const song = getDefaultSongForTemplate(tpl);
                const isPlaying = playingSongTplId === tpl.id;
                return (
                  <div key={`tr-${tpl.id}`} className="flex w-[196px] shrink-0 flex-col gap-1.5 rounded-xl border border-white/10 bg-[#0b0e18] p-2 transition hover:border-fuchsia-400/50">
                    <div onClick={() => openTemplate(tpl)} className="relative aspect-[16/9] cursor-pointer overflow-hidden rounded-lg">
                      <CardStaticCanvasThumbnail template={tpl} width={240} height={135} />
                      <span className="absolute left-1.5 top-1.5 rounded bg-black/70 px-1.5 py-0.5 font-mono text-[8.5px] font-bold text-amber-300">
                        {((tpl.usageCount ?? 0) / 1000).toFixed(1)}k uses
                      </span>
                      <span className="absolute bottom-1 right-1 rounded bg-emerald-500/85 px-1 py-0.5 text-[8px] font-bold text-[#041310]">
                        {tpl.musicLanguage || song.language}
                      </span>
                    </div>
                    <p className="line-clamp-1 text-[11px] font-bold text-white">🎬 {tpl.name}</p>
                    <p className="line-clamp-1 text-[9.5px] text-emerald-200">🎵 {song.title}</p>
                    <div className="flex gap-1">
                      <button type="button" onClick={() => toggleCardSong(tpl.id, song.id, tpl)} className="rounded-md bg-emerald-500/20 px-2 py-1 text-[9.5px] font-bold text-emerald-100">
                        {isPlaying ? 'Stop' : '▶ Play'}
                      </button>
                      <button type="button" onClick={() => openTemplate(tpl)} className="flex-1 rounded-md bg-violet-600 px-2 py-1 text-[9.5px] font-bold text-white">
                        ✨ Use
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* NEW TEMPLATES SHELF (FRESH & DAILY UPDATES) */}
          <section className="space-y-2.5 rounded-2xl border border-sky-400/20 bg-[#0f1422] p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-sm font-bold text-white sm:text-base">
                ✨ New Templates <span className="ml-1 text-[11px] font-normal text-sky-200/80">(Latest viral & admin drops)</span>
              </h2>
              <button
                type="button"
                onClick={handleRunAutoUpdate}
                className="inline-flex items-center gap-1 rounded-lg bg-sky-500/20 px-2.5 py-1 text-[10.5px] font-semibold text-sky-200 hover:bg-sky-500/30"
              >
                <RefreshCw className="h-3 w-3" /> Check New Drops
              </button>
            </div>
            <div className="flex gap-2.5 overflow-x-auto pb-1 vision-subtle-scroll">
              {newShelfTemplates.map((tpl) => {
                const song = getDefaultSongForTemplate(tpl);
                const isPlaying = playingSongTplId === tpl.id;
                return (
                  <div key={`nw-${tpl.id}`} className="flex w-[196px] shrink-0 flex-col gap-1.5 rounded-xl border border-white/10 bg-[#090d16] p-2 transition hover:border-sky-400/50">
                    <div onClick={() => openTemplate(tpl)} className="relative aspect-[16/9] cursor-pointer overflow-hidden rounded-lg">
                      <CardStaticCanvasThumbnail template={tpl} width={240} height={135} />
                      <span className="absolute left-1.5 top-1.5 rounded bg-sky-400 px-1.5 py-0.5 text-[8.5px] font-extrabold text-black">
                        NEW
                      </span>
                      <span className="absolute bottom-1 right-1 rounded bg-emerald-500/85 px-1 py-0.5 text-[8px] font-bold text-[#041310]">
                        {tpl.musicLanguage || song.language}
                      </span>
                    </div>
                    <p className="line-clamp-1 text-[11px] font-bold text-white">🎬 {tpl.name}</p>
                    <p className="line-clamp-1 text-[9.5px] text-emerald-200">🎵 {song.title}</p>
                    <div className="flex gap-1">
                      <button type="button" onClick={() => toggleCardSong(tpl.id, song.id, tpl)} className="rounded-md bg-emerald-500/20 px-2 py-1 text-[9.5px] font-bold text-emerald-100">
                        {isPlaying ? 'Stop' : '▶ Play'}
                      </button>
                      <button type="button" onClick={() => openTemplate(tpl)} className="flex-1 rounded-md bg-sky-500 px-2 py-1 text-[9.5px] font-bold text-black">
                        ✨ Use
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* MY FAVORITES SHELF */}
          {favoriteShelfTemplates.length > 0 && (
            <section className="space-y-2.5 rounded-2xl border border-rose-400/25 bg-[#1b0f17] p-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-sm font-bold text-white sm:text-base">
                  ❤️ My Favorites ({favoriteShelfTemplates.length})
                </h2>
                <button
                  type="button"
                  onClick={() => setChip('Favorites')}
                  className="text-[11px] font-semibold text-rose-300 hover:underline"
                >
                  Filter Grid →
                </button>
              </div>
              <div className="flex gap-2.5 overflow-x-auto pb-1 vision-subtle-scroll">
                {favoriteShelfTemplates.slice(0, 12).map((tpl) => {
                  const song = getDefaultSongForTemplate(tpl);
                  return (
                    <div key={`fav-${tpl.id}`} className="flex w-[196px] shrink-0 flex-col gap-1.5 rounded-xl border border-rose-400/25 bg-[#0e0a10] p-2">
                      <div onClick={() => openTemplate(tpl)} className="relative aspect-[16/9] cursor-pointer overflow-hidden rounded-lg">
                        <CardStaticCanvasThumbnail template={tpl} width={240} height={135} />
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); toggleFavorite(tpl.id); }}
                          aria-label="Remove favorite"
                          className="absolute right-1.5 top-1.5 rounded-full bg-black/65 p-1 text-rose-400"
                        >
                          <Heart className="h-3 w-3" fill="currentColor" />
                        </button>
                      </div>
                      <p className="line-clamp-1 text-[11px] font-bold text-white">🎬 {tpl.name}</p>
                      <p className="line-clamp-1 text-[9.5px] text-emerald-200">🎵 {song.title}</p>
                      <button type="button" onClick={() => openTemplate(tpl)} className="rounded-md bg-rose-500 px-2 py-1 text-[9.5px] font-bold text-white">
                        ✨ Use Template
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* PROMINENT SEARCH TEMPLATES HUB */}
          <div className="space-y-3 rounded-2xl border border-fuchsia-400/25 bg-gradient-to-br from-[#17132b] via-[#11131E] to-[#0d1729] p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Search className="h-4 w-4 text-fuchsia-300" />
                <span className="font-display text-sm font-bold text-white">Search Templates</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="inline-flex rounded-xl border border-white/10 bg-[#090B14] p-0.5">
                  <button
                    type="button"
                    onClick={() => setViewMode('feed')}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[10.5px] font-semibold transition ${
                      viewMode === 'feed'
                        ? 'bg-emerald-500 text-[#041310]'
                        : 'text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    <Smartphone className="h-3 w-3" /> Feed
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('grid')}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[10.5px] font-semibold transition ${
                      viewMode === 'grid'
                        ? 'bg-violet-600 text-white'
                        : 'text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    <LayoutGrid className="h-3 w-3" /> Grid
                  </button>
                </div>
                <span className="font-mono text-[11px] text-sky-200">
                  {filtered.length} matching {filtered.length === 1 ? 'template' : 'templates'}
                </span>
              </div>
            </div>

            {/* Portrait / Landscape / Square Orientation Filter */}
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'All' as const, label: 'All Formats', count: ratioCounts.All, Icon: Layers },
                  { id: '9:16' as const, label: 'Portrait 9:16', count: ratioCounts['9:16'], Icon: Smartphone },
                  { id: '16:9' as const, label: 'Landscape 16:9', count: ratioCounts['16:9'], Icon: Monitor },
                  { id: '1:1' as const, label: 'Square 1:1', count: ratioCounts['1:1'], Icon: Square },
                ] as const
              ).map(({ id, label, count, Icon }) => {
                const active = ratioFilter === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setRatioFilter(id)}
                    className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] font-bold transition ${
                      active
                        ? id === '16:9'
                          ? 'bg-sky-500 text-[#03131d] shadow'
                          : id === '9:16'
                          ? 'bg-emerald-400 text-[#041310] shadow'
                          : 'bg-fuchsia-500 text-white shadow'
                        : 'border border-white/10 bg-[#090B14] text-[#CBD5E1] hover:border-white/30 hover:text-white'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{label}</span>
                    <span className={`font-mono text-[10px] ${active ? 'opacity-80' : 'text-[#94A3B8]'}`}>
                      ({count})
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[210px]">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-fuchsia-300" />
                <input
                  ref={searchInputRef}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search Royal Entry, Rangdari, Gangster, Bajrang Bali, Mahadev, Birthday, Wedding, 3D, 4K, Reels..."
                  aria-label="Search Templates"
                  className="w-full rounded-xl border border-white/15 bg-[#090B14] py-3 pl-10 pr-9 text-sm text-white placeholder-[#687394] outline-none transition focus:border-fuchsia-400"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label="Clear template search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-[#94A3B8] hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'popular' | 'newest' | 'used' | 'trending')}
                className="min-h-[44px] rounded-xl border border-white/15 bg-[#090B14] px-3 py-2 text-xs text-white outline-none"
                aria-label="Sort templates"
              >
                <option value="trending">Sort: Best Match / Trending</option>
                <option value="popular">Sort: Most Popular</option>
                <option value="used">Sort: Most Used</option>
                <option value="newest">Sort: Latest</option>
              </select>
            </div>

            {/* Music Language Filter Bar (All 11 requested languages + counts) */}
            <div className="flex gap-1.5 overflow-x-auto pb-1 vision-subtle-scroll">
              {(['All', ...CORE_TEMPLATE_LANGUAGES] as const).map((lang) => {
                const active = languageFilter === lang;
                const count = languageCounts.get(lang) ?? 0;
                return (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setLanguageFilter(lang)}
                    className={`inline-flex whitespace-nowrap shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-medium transition ${
                      active
                        ? 'bg-emerald-500 text-[#041310] shadow-sm font-bold'
                        : 'border border-white/10 bg-[#090B14] text-[#CBD5E1] hover:border-emerald-400/45 hover:text-white'
                    }`}
                  >
                    <Music className="h-2.5 w-2.5" />
                    <span>{lang === 'All' ? 'All Languages' : lang}</span>
                    <span className={`font-mono text-[9.5px] ${active ? 'opacity-80' : 'text-[#7c87a6]'}`}>
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* One-Tap Mood / Festival / Devotional / Attitude Chips */}
            <div className="flex gap-1.5 overflow-x-auto pb-1 vision-subtle-scroll">
              {THEME_QUICK_FILTERS.map((tf) => {
                const active = query.trim().toLowerCase() === tf.query;
                return (
                  <button
                    key={tf.label}
                    type="button"
                    onClick={() => {
                      setQuery(tf.query);
                      setCategory('All');
                      setChip('All');
                    }}
                    className={`whitespace-nowrap shrink-0 rounded-full px-3 py-1.5 text-[11px] font-medium transition ${
                      active
                        ? 'bg-fuchsia-600 text-white shadow-sm'
                        : 'border border-white/10 bg-[#0B0D16] text-[#CBD5E1] hover:border-fuchsia-400/45 hover:text-white'
                    }`}
                  >
                    {tf.label}
                  </button>
                );
              })}
            </div>

            {/* Category Tabs */}
            <div className="flex gap-1.5 overflow-x-auto pb-1 vision-subtle-scroll">
              {(['All', ...TEMPLATE_CATEGORIES] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`whitespace-nowrap shrink-0 rounded-xl px-3 py-1.5 text-xs font-medium transition ${
                    category === cat
                      ? 'bg-violet-600 text-white'
                      : 'border border-white/10 bg-[#0B0D16] text-[#A1A8C0] hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {/* Status / Personal Filter Chips */}
            <div className="flex flex-wrap gap-1.5">
              {(
                ['All', 'Trending', 'Latest', 'Most Popular', 'Most Used', 'Free', 'Premium', '4K', 'Favorites', 'Recently Used', 'My Templates'] as FilterChip[]
              ).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setChip(c)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition ${
                    chip === c
                      ? 'bg-sky-500/20 text-sky-200 border border-sky-400/40'
                      : 'border border-white/[0.07] text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          {/* Matching Templates Grid with Live Video Previews */}
          <div ref={resultsTopRef} className="scroll-mt-4" />
          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-white/[0.07] bg-[#11131E] p-12 text-center">
              <p className="text-sm text-[#94A3B8]">
                {allTemplates.length === 0
                  ? 'Abhi koi template maujood nahi hai. Saare templates remove kar diye gaye hain.'
                  : `No templates matched "${query}".`}
              </p>
              {allTemplates.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setCategory('All');
                    setRatioFilter('All');
                    setLanguageFilter('All');
                    setChip('All');
                    searchInputRef.current?.focus();
                  }}
                  className="mt-3 rounded-lg border border-white/15 bg-white/[0.05] px-4 py-2 text-xs font-medium text-white hover:bg-white/10"
                >
                  Reset Search & Filters
                </button>
              )}
            </div>
          ) : (
            <>
            {viewMode === 'feed' ? (
              <div
                className={`grid gap-3 ${
                  ratioFilter === '16:9'
                    ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
                    : ratioFilter === '1:1'
                    ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4'
                    : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5'
                }`}
              >
                {visibleTemplates.map((tpl) => {
                  const isFav = favoriteIds.includes(tpl.id);
                  const isPreviewing = hoveredPreviewId === tpl.id;
                  const defaultSong = getDefaultSongForTemplate(tpl);
                  const bpm = inferTemplateBpm(tpl);
                  const slotCount = buildTemplateSlots(tpl.duration, bpm).length;
                  const resTag = tpl.resolutionTag || '1080p';
                  const isLandscapeCard = ratioFilter === '16:9';
                  const isSquareCard = ratioFilter === '1:1';
                  const cardAspectClass = isLandscapeCard
                    ? 'aspect-video'
                    : isSquareCard
                    ? 'aspect-square'
                    : 'aspect-[9/16]';
                  const cW = isLandscapeCard ? 480 : isSquareCard ? 360 : 270;
                  const cH = isLandscapeCard ? 270 : isSquareCard ? 360 : 480;
                  return (
                    <div
                      key={tpl.id}
                      onMouseEnter={() => setHoveredPreviewId(tpl.id)}
                      onMouseLeave={() => setHoveredPreviewId((cur) => (cur === tpl.id ? null : cur))}
                      className="group relative flex flex-col overflow-hidden rounded-2xl border border-white/[0.1] bg-[#0d101b] shadow-lg transition hover:border-emerald-400/55"
                    >
                      <div
                        onClick={() => {
                          const foundIdx = visibleTemplates.findIndex((t) => t.id === tpl.id);
                          setFullScreenPreviewIdx(foundIdx >= 0 ? foundIdx : 0);
                        }}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            const foundIdx = visibleTemplates.findIndex((t) => t.id === tpl.id);
                            setFullScreenPreviewIdx(foundIdx >= 0 ? foundIdx : 0);
                          }
                        }}
                        className={`relative ${cardAspectClass} w-full cursor-pointer overflow-hidden`}
                        style={{ background: `linear-gradient(155deg, ${tpl.gradientFrom}, ${tpl.gradientTo})` }}
                      >
                        {isPreviewing || playingSongTplId === tpl.id ? (
                          <div className="absolute inset-0">
                            <CardLiveCanvasPreview
                              template={tpl}
                              mediaUrl={uploadedMedia?.url}
                              mediaType={uploadedMedia?.type}
                              width={cW}
                              height={cH}
                            />
                          </div>
                        ) : (
                          <>
                            <div className="absolute inset-0">
                              <CardStaticCanvasThumbnail template={tpl} width={cW} height={cH} />
                            </div>
                            {uploadedMedia &&
                              (uploadedMedia.type === 'video' ? (
                                <video
                                  src={uploadedMedia.url}
                                  muted
                                  loop
                                  playsInline
                                  className="absolute inset-0 h-full w-full object-cover opacity-70"
                                />
                              ) : (
                                <img
                                  src={uploadedMedia.url}
                                  alt=""
                                  className="absolute inset-0 h-full w-full object-cover opacity-70"
                                />
                              ))}
                          </>
                        )}

                        {/* Gradient Scrim for Legible Overlay Info */}
                        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/90 via-black/55 to-transparent" />
                        <div className="pointer-events-none absolute inset-x-0 top-0 h-14 bg-gradient-to-b from-black/65 to-transparent" />

                        {/* Top Bar: Ratio, Duration, Clips & Fav */}
                        <div className="absolute left-2 right-2 top-2 z-20 flex items-center justify-between gap-1">
                          <div className="flex flex-wrap items-center gap-1 font-mono text-[9px] font-bold">
                            <span
                              className={`rounded-md px-1.5 py-0.5 backdrop-blur-sm ${
                                tpl.aspectRatio === '16:9'
                                  ? 'bg-sky-500/85 text-[#03131d]'
                                  : tpl.aspectRatio === '9:16'
                                  ? 'bg-emerald-500/85 text-[#041310]'
                                  : 'bg-violet-500/85 text-white'
                              }`}
                            >
                              {tpl.aspectRatio}
                            </span>
                            <span className="rounded-md bg-black/65 px-1.5 py-0.5 text-white backdrop-blur-sm">
                              {formatVideoDuration(tpl.duration)}
                            </span>
                            <span className="rounded-md bg-black/65 px-1.5 py-0.5 text-emerald-200 backdrop-blur-sm">
                              {slotCount} clips
                            </span>
                            {resTag === '4K' && (
                              <span className="rounded-md bg-amber-400 px-1.5 py-0.5 text-black">4K</span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleFavorite(tpl.id);
                            }}
                            aria-label={isFav ? 'Remove favorite' : 'Favorite template'}
                            className={`rounded-full bg-black/55 p-1.5 backdrop-blur-sm transition ${
                              isFav ? 'text-rose-400' : 'text-white/80 hover:text-white'
                            }`}
                          >
                            <Heart className="h-3.5 w-3.5" fill={isFav ? 'currentColor' : 'none'} />
                          </button>
                        </div>

                        {/* Tap-to-preview animation pill */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setHoveredPreviewId((cur) => (cur === tpl.id ? null : tpl.id));
                          }}
                          className="absolute right-2 top-11 z-20 inline-flex items-center gap-1 rounded-full bg-black/55 px-2 py-0.5 text-[9.5px] font-medium text-white backdrop-blur-sm hover:bg-violet-600"
                        >
                          <Play className="h-2.5 w-2.5 fill-white" />
                          {isPreviewing ? 'Live' : 'Play'}
                        </button>

                        {/* Bottom Template Metadata + Song, Language & Play Song Pill */}
                        <div className="absolute bottom-2 left-2 right-2 z-20 space-y-1">
                          <div className="flex items-center justify-between gap-1">
                            <h3 className="line-clamp-1 text-xs font-bold text-white drop-shadow">🎬 {tpl.name}</h3>
                          </div>
                          <div className="flex items-center gap-1 text-[9px] font-bold">
                            <span className="rounded bg-emerald-500/85 px-1.5 py-0.5 text-[#041310]">
                              🌐 {tpl.musicLanguage || defaultSong.language}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-1 text-[9.5px] text-white/85">
                            <span className="truncate font-medium text-emerald-200">
                              <Music className="mr-0.5 inline h-2.5 w-2.5" />
                              {defaultSong.title}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleCardSong(tpl.id, defaultSong.id, tpl);
                              }}
                              aria-label={playingSongTplId === tpl.id ? 'Stop song' : `Play ${defaultSong.title}`}
                              className={`inline-flex shrink-0 items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[8.5px] font-bold transition ${
                                playingSongTplId === tpl.id
                                  ? 'bg-emerald-400 text-[#041310]'
                                  : 'bg-white/20 text-white hover:bg-emerald-500 hover:text-[#041310]'
                              }`}
                            >
                              {playingSongTplId === tpl.id ? (
                                <Pause className="h-2.5 w-2.5 fill-current" />
                              ) : (
                                <Play className="h-2.5 w-2.5 fill-current" />
                              )}
                              {playingSongTplId === tpl.id ? 'Stop' : 'Play'}
                            </button>
                          </div>
                          <div className="mt-1 flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openTemplate(tpl);
                              }}
                              className="flex min-h-[34px] flex-1 items-center justify-center rounded-xl bg-emerald-400 px-2.5 py-1.5 text-[11px] font-extrabold text-[#041310] shadow transition hover:bg-emerald-300"
                            >
                              Use Template
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                quickExportTemplate(tpl);
                              }}
                              title="Download / Export Video"
                              aria-label="Download or export template video"
                              className="flex min-h-[34px] w-[34px] shrink-0 items-center justify-center rounded-xl border border-white/25 bg-black/55 text-white backdrop-blur-sm transition hover:bg-violet-600"
                            >
                              <Download className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {visibleTemplates.map((tpl) => {
                const isFav = favoriteIds.includes(tpl.id);
                const isPreviewing = hoveredPreviewId === tpl.id;
                const defaultSong = getDefaultSongForTemplate(tpl);
                const themePack = getThemeAudioPack(tpl);
                const defaultDialogue = themePack.dialogues[0]?.text || '';
                const resTag = tpl.resolutionTag || '1080p';
                return (
                  <div
                    key={tpl.id}
                    onMouseEnter={() => setHoveredPreviewId(tpl.id)}
                    onMouseLeave={() => setHoveredPreviewId((cur) => (cur === tpl.id ? null : cur))}
                    className="group flex flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#11131E] transition hover:border-fuchsia-400/50"
                  >
                    {/* Real Video Preview Thumbnail (Tap for Full-Screen Preview with Music) */}
                    <div
                      onClick={() => {
                        const foundIdx = visibleTemplates.findIndex((t) => t.id === tpl.id);
                        setFullScreenPreviewIdx(foundIdx >= 0 ? foundIdx : 0);
                      }}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          const foundIdx = visibleTemplates.findIndex((t) => t.id === tpl.id);
                          setFullScreenPreviewIdx(foundIdx >= 0 ? foundIdx : 0);
                        }
                      }}
                      className="relative flex h-44 cursor-pointer flex-col items-center justify-center overflow-hidden p-4 text-center"
                      style={{ background: `linear-gradient(135deg, ${tpl.gradientFrom}, ${tpl.gradientTo})` }}
                    >
                      {isPreviewing || playingSongTplId === tpl.id ? (
                        <div className="absolute inset-0">
                          <CardLiveCanvasPreview
                            template={tpl}
                            mediaUrl={uploadedMedia?.url}
                            mediaType={uploadedMedia?.type}
                          />
                        </div>
                      ) : (
                        <>
                          <div className="absolute inset-0">
                            <CardStaticCanvasThumbnail template={tpl} width={320} height={180} />
                          </div>
                          {uploadedMedia &&
                            (uploadedMedia.type === 'video' ? (
                              <video
                                src={uploadedMedia.url}
                                muted
                                loop
                                playsInline
                                className="absolute inset-0 h-full w-full object-cover opacity-65"
                              />
                            ) : (
                              <img
                                src={uploadedMedia.url}
                                alt=""
                                className="absolute inset-0 h-full w-full object-cover opacity-65"
                              />
                            ))}
                        </>
                      )}

                      {/* Top Badges: Resolution, Ratio & Duration */}
                      <div className="absolute top-2.5 left-2.5 z-20 flex items-center gap-1 font-mono text-[10px] text-white/95">
                        <span
                          className={`rounded px-1.5 py-0.5 font-bold backdrop-blur-sm ${
                            resTag === '4K' ? 'bg-amber-500/85 text-black' : 'bg-black/55 text-white'
                          }`}
                        >
                          {resTag}
                        </span>
                        <span className="rounded bg-black/55 px-1.5 py-0.5 backdrop-blur-sm">
                          {tpl.aspectRatio}
                        </span>
                        <span className="rounded bg-black/55 px-1.5 py-0.5 backdrop-blur-sm">
                          {tpl.duration}s
                        </span>
                      </div>

                      {/* Mobile Tap Preview Toggle */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setHoveredPreviewId((cur) => (cur === tpl.id ? null : tpl.id));
                        }}
                        aria-label={isPreviewing ? 'Stop card preview' : 'Preview template animation'}
                        className="absolute top-2.5 right-2.5 z-20 inline-flex items-center gap-1 rounded-full bg-black/55 px-2 py-1 text-[10px] font-medium text-white backdrop-blur-sm hover:bg-violet-600"
                      >
                        <Play className="h-2.5 w-2.5 fill-white" />
                        {isPreviewing ? 'Live' : 'Preview'}
                      </button>

                      {/* Bottom Theme + Default Song & Language Badges */}
                      <div className="absolute bottom-2.5 left-2.5 right-2.5 z-20 flex items-center justify-between gap-1 text-[10px]">
                        <span className="truncate rounded bg-black/65 px-1.5 py-0.5 text-emerald-200 backdrop-blur-sm">
                          <Music className="mr-0.5 inline h-2.5 w-2.5" />
                          {defaultSong.title}
                        </span>
                        <span className="shrink-0 rounded bg-emerald-500/25 px-1.5 py-0.5 font-semibold text-emerald-100 backdrop-blur-sm">
                          {tpl.musicLanguage || defaultSong.language}
                        </span>
                      </div>
                    </div>

                      {/* Card Details & Actions */}
                    <div className="flex flex-1 flex-col justify-between p-3.5">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-sm font-semibold text-white line-clamp-1">{tpl.name}</h3>
                          <button
                            type="button"
                            onClick={() => toggleFavorite(tpl.id)}
                            aria-label={isFav ? 'Remove favorite' : 'Favorite template'}
                            className={`shrink-0 rounded p-1 transition ${
                              isFav ? 'text-rose-400' : 'text-[#5B637E] hover:text-white'
                            }`}
                          >
                            <Heart className="h-3.5 w-3.5" fill={isFav ? 'currentColor' : 'none'} />
                          </button>
                        </div>
                        <div className="mt-1.5 flex items-center justify-between gap-2 rounded-lg border border-emerald-400/20 bg-emerald-500/[0.08] px-2 py-1">
                          <span className="truncate text-[10.5px] font-medium text-emerald-200">
                            <Music className="mr-1 inline h-3 w-3 shrink-0 text-emerald-300" />
                            {defaultSong.title}
                          </span>
                          <button
                            type="button"
                            onClick={() => toggleCardSong(tpl.id, defaultSong.id, tpl)}
                            aria-label={playingSongTplId === tpl.id ? 'Stop song' : `Play ${defaultSong.title}`}
                            className={`inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold transition ${
                              playingSongTplId === tpl.id
                                ? 'bg-emerald-400 text-[#041310]'
                                : 'bg-emerald-500/25 text-emerald-100 hover:bg-emerald-400 hover:text-[#041310]'
                            }`}
                          >
                            {playingSongTplId === tpl.id ? (
                              <>
                                <Pause className="h-2.5 w-2.5 fill-current" /> Stop
                              </>
                            ) : (
                              <>
                                <Play className="h-2.5 w-2.5 fill-current" /> Play Song
                              </>
                            )}
                          </button>
                        </div>
                        <p className="mt-1.5 line-clamp-1 text-[11px] text-[#94A3B8]">{tpl.description}</p>
                        {defaultDialogue && (
                          <p className="mt-1 line-clamp-1 rounded-md bg-violet-500/10 px-1.5 py-0.5 text-[10px] italic text-violet-200/90">
                            &ldquo;{defaultDialogue}&rdquo;
                          </p>
                        )}
                        <div className="mt-2 flex flex-wrap gap-1 text-[9.5px] text-[#CBD5E1]">
                          <span className="rounded bg-white/[0.06] px-1.5 py-0.5">FX: {tpl.effectPreset}</span>
                          {tpl.defaultFx?.lightning && <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-amber-200">⚡ Lightning</span>}
                          {tpl.defaultFx?.effect3D && <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-sky-200">3D</span>}
                          {tpl.speedMode === 'speed_ramp' && <span className="rounded bg-fuchsia-500/20 px-1.5 py-0.5 text-fuchsia-200">Speed Ramp</span>}
                          {tpl.speedMode === 'slowmo' && <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-emerald-200">Slow-Mo</span>}
                          {tpl.bpm && <span className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono">{tpl.bpm} BPM</span>}
                          {typeof tpl.usageCount === 'number' && (
                            <span className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[#94A3B8]">
                              {(tpl.usageCount / 1000).toFixed(1)}k uses
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-white/[0.06] pt-2.5">
                        <button
                          type="button"
                          onClick={() => openTemplate(tpl)}
                          className="vision-gradient-btn flex-1 min-h-[36px] rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-white"
                        >
                          Use Template
                        </button>
                        <button
                          type="button"
                          onClick={() => quickExportTemplate(tpl)}
                          title="Download / Export Video (No Watermark)"
                          aria-label="Download or export template video"
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-1.5 text-[11px] font-medium text-emerald-100 hover:bg-emerald-500/25"
                        >
                          <Download className="h-3 w-3" /> Export
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            pendingTemplateForUploadRef.current = tpl;
                            cardUploadRef.current?.click();
                          }}
                          title="Upload video from phone & apply this template"
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-sky-400/35 bg-sky-500/15 px-2 py-1.5 text-[11px] font-medium text-sky-100 hover:bg-sky-500/25"
                        >
                          <Upload className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDuplicateTemplate(tpl)}
                          className="rounded-lg p-1.5 text-[#717994] hover:bg-white/5 hover:text-white"
                          title="Duplicate to My Templates"
                          aria-label="Duplicate template"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                        {tpl.isCustom && (
                          <button
                            type="button"
                            onClick={() => handleDeleteCustom(tpl.id)}
                            className="rounded-lg p-1.5 text-[#717994] hover:bg-rose-500/15 hover:text-rose-300"
                            title="Delete custom template"
                            aria-label="Delete template"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            )}

            {/* Infinite Scroll Load More + Clean Page Pagination */}
            <div ref={loadMoreRef} className="mt-4 flex flex-col items-center justify-center gap-3 py-3">
              <p className="text-[11px] text-[#94A3B8]">
                {pageMode === 'paged'
                  ? `Page ${currentPage} of ${totalPages} · Showing ${(currentPage - 1) * PAGE_SIZE + 1}–${Math.min(currentPage * PAGE_SIZE, filtered.length)} of ${filtered.length} templates`
                  : `Showing ${visibleTemplates.length} of ${filtered.length} unique templates`}
              </p>
              {hasMore && (
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => Math.min(filtered.length, prev + PAGE_SIZE))}
                  className="vision-gradient-btn min-h-[42px] rounded-xl px-6 py-2 text-xs font-semibold text-white"
                >
                  Load More Templates ({filtered.length - visibleTemplates.length} remaining)
                </button>
              )}
              {totalPages > 1 && (
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  <button
                    type="button"
                    disabled={pageMode === 'paged' && currentPage <= 1}
                    onClick={() => goToPage(pageMode === 'paged' ? currentPage - 1 : 1)}
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-white/10 bg-[#090B14] px-2.5 py-1 text-[11px] font-medium text-[#CBD5E1] transition hover:border-white/30 hover:text-white disabled:opacity-40"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" /> Prev
                  </button>
                  {(() => {
                    const activeP = pageMode === 'paged' ? currentPage : 1;
                    const pages = new Set<number>([1, totalPages, activeP - 1, activeP, activeP + 1]);
                    const sorted = Array.from(pages)
                      .filter((p) => p >= 1 && p <= totalPages)
                      .sort((a, b) => a - b);
                    const nodes: Array<number | 'ellipsis'> = [];
                    sorted.forEach((p, idx) => {
                      if (idx > 0 && p - sorted[idx - 1] > 1) nodes.push('ellipsis');
                      nodes.push(p);
                    });
                    return nodes.map((item, idx) =>
                      item === 'ellipsis' ? (
                        <span key={`e-${idx}`} className="px-1 text-xs text-[#64748B]">…</span>
                      ) : (
                        <button
                          key={item}
                          type="button"
                          onClick={() => goToPage(item)}
                          className={`min-h-[34px] min-w-[34px] rounded-lg px-2 py-1 font-mono text-[11px] font-semibold transition ${
                            pageMode === 'paged' && currentPage === item
                              ? 'bg-violet-600 text-white'
                              : 'border border-white/10 bg-[#090B14] text-[#CBD5E1] hover:border-white/30 hover:text-white'
                          }`}
                        >
                          {item}
                        </button>
                      )
                    );
                  })()}
                  <button
                    type="button"
                    disabled={pageMode === 'paged' && currentPage >= totalPages}
                    onClick={() => goToPage(pageMode === 'paged' ? currentPage + 1 : 2)}
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-white/10 bg-[#090B14] px-2.5 py-1 text-[11px] font-medium text-[#CBD5E1] transition hover:border-white/30 hover:text-white disabled:opacity-40"
                  >
                    Next <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                  {pageMode === 'paged' && (
                    <button
                      type="button"
                      onClick={() => {
                        setPageMode('scroll');
                        setVisibleCount(PAGE_SIZE);
                      }}
                      className="min-h-[34px] rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-200 hover:bg-emerald-500/20"
                    >
                      Infinite Scroll
                    </button>
                  )}
                </div>
              )}
            </div>
            </>
          )}
        </>
      )}

      {/* Full-Screen CapCut/Reels Template Preview Modal (Swipe + Auto-Play Music) */}
      {fullScreenPreviewIdx !== null && visibleTemplates.length > 0 && (
        <TemplateFullScreenPreviewModal
          templates={visibleTemplates}
          initialIndex={fullScreenPreviewIdx}
          favoriteIds={favoriteIds}
          onToggleFavorite={toggleFavorite}
          onClose={() => setFullScreenPreviewIdx(null)}
          onUseTemplate={(tpl, chosenRatio) => {
            setFullScreenPreviewIdx(null);
            unlockAudioNow();
            recordRecent(tpl.id);
            setSlotPickerRatio(chosenRatio);
            setSlotPickerTemplate(tpl);
          }}
        />
      )}

      {/* Authentic Mobile-First Numbered Slot-Picker Modal */}
      {slotPickerTemplate && (
        <TemplateSlotPickerModal
          template={slotPickerTemplate}
          initialAspectRatio={slotPickerRatio}
          defaultMedia={
            uploadedMedia
              ? {
                  id: `def_${Date.now()}`,
                  url: uploadedMedia.url,
                  type: uploadedMedia.type,
                  name: uploadedMedia.name,
                  duration: uploadedMedia.duration,
                }
              : null
          }
          onClose={() => {
            setSlotPickerTemplate(null);
            setSlotPickerRatio(undefined);
          }}
          onProceed={(chosenClips, chosenRatio, autoGenerate) => {
            const tpl = slotPickerTemplate;
            setSlotPickerTemplate(null);
            setSlotPickerRatio(undefined);
            setEditorInitialClips(chosenClips.length > 0 ? chosenClips : undefined);
            setEditorInitialRatio(chosenRatio);
            setEditorAutoExport(Boolean(autoGenerate));
            if (chosenClips[0]) {
              setUploadedMedia({
                url: chosenClips[0].url,
                type: chosenClips[0].type,
                name: chosenClips[0].name,
                duration: chosenClips[0].duration,
              });
            }
            setSelected(tpl);
          }}
          onNotify={notify}
        />
      )}

      {/* Real-Time Video Template Auto-Editor & Watermark-Free MP4 Export Modal */}
      {selected && (
        <TemplateAutoEditorModal
          template={selected}
          initialAspectRatio={editorInitialRatio}
          initialExportResolution={editorExportRes}
          autoExportOnOpen={editorAutoExport}
          initialClips={editorInitialClips}
          initialMedia={
            !editorInitialClips && uploadedMedia
              ? {
                  id: `init_${Date.now()}`,
                  url: uploadedMedia.url,
                  type: uploadedMedia.type,
                  name: uploadedMedia.name,
                  duration: uploadedMedia.duration,
                }
              : null
          }
          onClose={() => {
            setSelected(null);
            setEditorInitialClips(undefined);
            setEditorInitialRatio(undefined);
            setEditorExportRes(undefined);
            setEditorAutoExport(false);
          }}
          onOpenInProEditor={(project) => {
            recordRecent(selected.id);
            onOpenInProEditor(project);
          }}
          onSaveAsMyTemplate={handleSaveAsMyTemplate}
          onNotify={notify}
        />
      )}

      {/* Working Admin Panel Modal */}
      <TemplateAdminPanelModal
        open={adminOpen}
        onClose={() => setAdminOpen(false)}
        allActiveTemplates={allTemplates}
        rawBuiltInCount={STUDIO_TEMPLATES.length}
        registry={registry}
        onCreateTemplate={(tpl) => setCustomTemplates((prev) => [tpl, ...prev])}
        onDeleteCustomTemplate={handleDeleteCustom}
        onHideBuiltInTemplate={handleHideBuiltInTemplate}
        onRestoreHiddenTemplate={handleRestoreHiddenTemplate}
        onRestoreAllHidden={handleRestoreAllHidden}
        onAddAdminSong={handleAddAdminSong}
        onRemoveAdminSong={handleRemoveAdminSong}
        onLinkTemplateSong={handleLinkTemplateSong}
        onUpdateTemplateCategory={handleUpdateTemplateCategory}
        onRunAutoUpdate={handleRunAutoUpdate}
        onNotify={notify}
      />

      {/* Full Create Your Own Template Studio Modal */}
      <CreateOwnTemplateModal
        open={createStudioOpen}
        onClose={() => {
          setCreateStudioOpen(false);
          setEditingUserTpl(null);
        }}
        editingTemplate={editingUserTpl}
        userId={user?.uid || null}
        userDisplayName={user?.displayName || ''}
        onRequireSignIn={signInWithGoogle}
        onSaved={handleUserTemplateSaved}
        onNotify={notify}
      />

      {/* PRO TEMPLATE STUDIO – Create Anything (with AI Prompt-to-Template) */}
      <ProTemplateStudioModal
        open={proStudioOpen}
        onClose={() => setProStudioOpen(false)}
        userId={user?.uid || null}
        userDisplayName={user?.displayName || ''}
        onRequireSignIn={signInWithGoogle}
        onOpenMusicApps={() => setMusicAppsOpen(true)}
        externalMusicTrack={selectedMusicAppTrack}
        onConsumeExternalTrack={() => setSelectedMusicAppTrack(null)}
        onSaved={handleUserTemplateSaved}
        onOpenInProEditor={onOpenInProEditor}
        onNotify={notify}
      />

      {/* Instant Music App Connection System (Spotify, YouTube Music, Apple Music, SoundCloud) */}
      <MusicAppConnectModal
        open={musicAppsOpen}
        onClose={() => setMusicAppsOpen(false)}
        onUseTrackInTemplate={(track) => {
          setSelectedMusicAppTrack(track);
          setProStudioOpen(true);
        }}
        onNotify={notify}
      />
    </div>
  );
}

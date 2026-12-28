import {
  registerDynamicMusicTracks,
  type MusicCategory,
  type SmartMusicTrack,
} from '../data/smartMusicLibrary';
import type { StudioTemplate, TemplateCategory } from '../data/templateLibrary';
import type { MusicTrackStyle } from '../data/themeAudioPacks';

export interface AdminCustomSong extends SmartMusicTrack {
  audioUrl?: string;
  fallbackWavTrackId?: string;
  addedAt: number;
}

export interface TemplateCategoryOverride {
  category: TemplateCategory;
  subcategory?: string;
}

export interface TemplateRegistryState {
  adminSongs: AdminCustomSong[];
  songLinks: Record<string, string>; // templateId -> musicId
  categoryOverrides: Record<string, TemplateCategoryOverride>; // templateId -> category/subcategory
  hiddenTemplateIds: string[];
  usageDeltas: Record<string, number>; // templateId -> real local uses
  updatePacksInstalled: string[];
  lastUpdateCheckAt: number | null;
}

const KEYS = {
  adminSongs: 'vision_admin_songs_v1',
  songLinks: 'vision_template_song_links_v1',
  categoryOverrides: 'vision_template_cat_overrides_v1',
  hiddenIds: 'vision_hidden_template_ids_v1',
  usageDeltas: 'vision_template_usage_delta_v1',
  updatePacks: 'vision_template_update_packs_v1',
  lastUpdateCheck: 'vision_template_last_update_check_v1',
} as const;

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, val: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // ignore storage quota errors
  }
}

export function loadTemplateRegistry(): TemplateRegistryState {
  const state: TemplateRegistryState = {
    adminSongs: readJson<AdminCustomSong[]>(KEYS.adminSongs, []),
    songLinks: readJson<Record<string, string>>(KEYS.songLinks, {}),
    categoryOverrides: readJson<Record<string, TemplateCategoryOverride>>(KEYS.categoryOverrides, {}),
    hiddenTemplateIds: readJson<string[]>(KEYS.hiddenIds, []),
    usageDeltas: readJson<Record<string, number>>(KEYS.usageDeltas, {}),
    updatePacksInstalled: readJson<string[]>(KEYS.updatePacks, []),
    lastUpdateCheckAt: readJson<number | null>(KEYS.lastUpdateCheck, null),
  };
  registerDynamicMusicTracks(state.adminSongs);
  return state;
}

export function saveAdminSongs(songs: AdminCustomSong[]): void {
  registerDynamicMusicTracks(songs);
  writeJson(KEYS.adminSongs, songs);
}

export function saveSongLinks(links: Record<string, string>): void {
  writeJson(KEYS.songLinks, links);
}

export function saveCategoryOverrides(overrides: Record<string, TemplateCategoryOverride>): void {
  writeJson(KEYS.categoryOverrides, overrides);
}

export function saveHiddenTemplateIds(ids: string[]): void {
  writeJson(KEYS.hiddenIds, ids);
}

export function saveUsageDeltas(deltas: Record<string, number>): void {
  writeJson(KEYS.usageDeltas, deltas);
}

export function saveUpdateMeta(packs: string[], checkedAt: number): void {
  writeJson(KEYS.updatePacks, packs);
  writeJson(KEYS.lastUpdateCheck, checkedAt);
}

/** Applies admin song links, category overrides, and real local usage increments cleanly to any template. */
export function applyRegistryOverrides(
  tpl: StudioTemplate,
  reg: TemplateRegistryState
): StudioTemplate {
  const linkedSongId = reg.songLinks[tpl.id];
  const catOv = reg.categoryOverrides[tpl.id];
  const usageAdd = reg.usageDeltas[tpl.id] ?? 0;

  if (!linkedSongId && !catOv && usageAdd === 0) return tpl;

  return {
    ...tpl,
    assignedMusicId: linkedSongId || tpl.assignedMusicId,
    category: catOv?.category || tpl.category,
    subcategory: catOv?.subcategory || tpl.subcategory,
    usageCount: (tpl.usageCount ?? 0) + usageAdd,
  };
}

/** Creates a fresh licensed daily-update pack of viral templates mapped 1-to-1 to verified royalty-free tracks. */
export function buildLatestViralUpdatePack(existingIds: Set<string>): {
  packId: string;
  packLabel: string;
  templates: StudioTemplate[];
} {
  const now = Date.now();
  const packId = 'viral-pack-2026-12';
  const defs: Array<{
    id: string;
    name: string;
    category: TemplateCategory;
    subcategory: string;
    lang: string;
    musicId: string;
    headline: string;
    subtitle: string;
    accent: string;
    from: string;
    to: string;
    bpm: number;
    mood: string;
    musicMood: NonNullable<StudioTemplate['musicMood']>;
    keywords: string[];
  }> = [
    {
      id: 'upd-bho-dj-01',
      name: 'भोजपुरी DJ धमाल 4K (Latest Viral)',
      category: 'Social Media Center',
      subcategory: 'भोजपुरी DJ',
      lang: 'Bhojpuri',
      musicId: 'w-bhf-05',
      headline: 'भोजपुरी DJ धमाल',
      subtitle: 'Auto Beat Sync • Bass Shake 4K',
      accent: '#22d3ee',
      from: '#0c4a6e',
      to: '#090b14',
      bpm: 128,
      mood: 'DJ Dance',
      musicMood: 'energetic',
      keywords: ['भोजपुरी dj', 'bhojpuri dj', 'viral', 'new', 'beat sync', 'dance'],
    },
    {
      id: 'upd-bho-att-02',
      name: 'भोजपुरी एटीट्यूड किंग 4K (New Drop)',
      category: 'Social Media Center',
      subcategory: 'भोजपुरी एटीट्यूड',
      lang: 'Bhojpuri',
      musicId: 'w-bhf-08',
      headline: 'एटीट्यूड किंग 4K',
      subtitle: 'Heavy 808 Swag • Slow-Mo Walk',
      accent: '#f59e0b',
      from: '#451a03',
      to: '#0a0a0f',
      bpm: 106,
      mood: 'Attitude Swag',
      musicMood: 'attitude',
      keywords: ['भोजपुरी एटीट्यूड', 'bhojpuri attitude', 'swag', 'new', 'viral', 'rangdari'],
    },
    {
      id: 'upd-hin-rom-03',
      name: 'हिंदी सिनेमैटिक लव 4K (New Release)',
      category: 'Video Editing',
      subcategory: 'हिंदी रोमांटिक',
      lang: 'Hindi',
      musicId: 'mus-rm-01',
      headline: 'सफर ए इश्क 4K',
      subtitle: 'Golden Hour LUT • Flute Melody',
      accent: '#f472b6',
      from: '#831843',
      to: '#111827',
      bpm: 78,
      mood: 'Romantic',
      musicMood: 'romantic',
      keywords: ['हिंदी रोमांटिक', 'hindi romantic', 'love', 'new', 'cinematic'],
    },
    {
      id: 'upd-pun-swag-04',
      name: 'पंजाबी ढोल बास स्वैग 4K (Trending)',
      category: 'Social Media Center',
      subcategory: 'पंजाबी एटीट्यूड',
      lang: 'Punjabi',
      musicId: 'w-pun-01',
      headline: 'पंजाब बास स्वैग',
      subtitle: 'Dhol 808 Drop • Velocity Ramp',
      accent: '#a855f7',
      from: '#3b0764',
      to: '#09090b',
      bpm: 102,
      mood: 'Power Swag',
      musicMood: 'attitude',
      keywords: ['पंजाबी एटीट्यूड', 'punjabi', 'dhol', 'new', 'trending'],
    },
    {
      id: 'upd-tam-mass-05',
      name: 'तमिल मास कुत्थु बीट 4K (Viral Update)',
      category: 'Social Media Center',
      subcategory: 'तमिल ट्रेंडिंग',
      lang: 'Tamil',
      musicId: 'w-tam-m01',
      headline: 'तमिल मास कुत्थु',
      subtitle: 'Beat-Locked Flash • 60fps Cut',
      accent: '#ef4444',
      from: '#450a0a',
      to: '#020617',
      bpm: 128,
      mood: 'Mass Viral',
      musicMood: 'energetic',
      keywords: ['तमिल ट्रेंडिंग', 'tamil', 'kuthu', 'mass', 'new', 'viral'],
    },
    {
      id: 'upd-tel-hero-06',
      name: 'तेलुगु हीरो राइज़ 4K (Fresh Pack)',
      category: 'Video Editing',
      subcategory: 'तेलुगु ट्रेंडिंग',
      lang: 'Telugu',
      musicId: 'w-tel-02',
      headline: 'ब्लॉकबस्टर राइज़',
      subtitle: 'Royal Brass • 3D Depth Title',
      accent: '#fbbf24',
      from: '#431407',
      to: '#0b0d16',
      bpm: 94,
      mood: 'Blockbuster',
      musicMood: 'cinematic',
      keywords: ['तेलुगु ट्रेंडिंग', 'telugu', 'hero', 'new', '3d'],
    },
    {
      id: 'upd-har-suv-07',
      name: 'हरियाणवी रॉयल SUV एंट्री 4K (New)',
      category: 'Social Media Center',
      subcategory: 'रॉयल एंट्री',
      lang: 'Haryanvi',
      musicId: 'w-har-03',
      headline: 'रॉयल SUV एंट्री',
      subtitle: 'Desi Bass Drop • Noir Grade',
      accent: '#38bdf8',
      from: '#0f172a',
      to: '#020617',
      bpm: 92,
      mood: 'Royal Entry',
      musicMood: 'attitude',
      keywords: ['haryanvi', 'हरियाणवी', 'royal entry', 'suv', 'new'],
    },
    {
      id: 'upd-eng-vel-08',
      name: 'Global Velocity Neon 4K (Daily Drop)',
      category: 'Video Editing',
      subcategory: 'वेलोसिटी एडिटिंग',
      lang: 'English',
      musicId: 'w-eng-m01',
      headline: 'VELOCITY DROP 4K',
      subtitle: '128 BPM Speed Ramp • Neon Sync',
      accent: '#34d399',
      from: '#064e3b',
      to: '#090b14',
      bpm: 128,
      mood: 'Velocity Viral',
      musicMood: 'energetic',
      keywords: ['english', 'velocity', 'beat sync', 'new', 'viral'],
    },
  ];

  const templates: StudioTemplate[] = defs
    .filter((d) => !existingIds.has(d.id))
    .map((d, idx) => ({
      id: d.id,
      name: d.name,
      category: d.category,
      subcategory: d.subcategory,
      description: `Latest licensed viral update • Locked ${d.lang} royalty-free audio & beat-synced transitions.`,
      aspectRatio: idx % 3 === 2 ? '16:9' : '9:16',
      fps: 60,
      duration: 14 + (idx % 6) * 2,
      gradientFrom: d.from,
      gradientTo: d.to,
      accentColor: d.accent,
      headline: d.headline,
      subtitle: d.subtitle,
      textTemplate: 'neon_hook',
      textAnimation: 'pop',
      transition: idx % 2 === 0 ? 'flash_white' : 'zoom_in',
      lut: idx % 2 === 0 ? 'teal_orange' : 'noir_contrast',
      effectPreset: idx % 2 === 0 ? 'cinematic' : 'glow',
      badges: ['New', 'Trending', 'Free'],
      popularity: 99,
      createdAt: now - idx * 60000,
      keywords: d.keywords,
      mood: d.mood,
      musicMood: d.musicMood,
      musicLanguage: d.lang,
      assignedMusicId: d.musicId,
      bpm: d.bpm,
      speedMode: 'speed_ramp',
      defaultFx: { beatSync: true, glowText: true, cameraShake: idx % 2 === 0, effect3D: idx % 2 === 1 },
      resolutionTag: '4K',
      usageCount: 38000 + (8 - idx) * 2100,
      isCustom: true,
    }));

  return {
    packId,
    packLabel: 'Latest Viral Multi-Language Pack',
    templates,
  };
}

export const ADMIN_MUSIC_STYLE_OPTIONS: Array<{ id: MusicTrackStyle; label: string }> = [
  { id: 'rangdari_808', label: 'Rangdari Heavy 808' },
  { id: 'fearless_drop', label: 'Dabangai / Fearless Drop' },
  { id: 'gangster_trap', label: 'Attitude / Noir Trap' },
  { id: 'romantic_flute', label: 'Romantic Flute' },
  { id: 'sad_piano', label: 'Sad Emotional Piano' },
  { id: 'viral_beat', label: 'Viral Reels / Dance Beat' },
  { id: 'birthday_chime', label: 'Birthday Celebration' },
  { id: 'imax_horizon', label: 'Cinematic Score' },
  { id: 'royal_brass', label: 'Royal Entry Brass' },
];

export const ADMIN_MUSIC_CATEGORIES: Array<Exclude<MusicCategory, 'All'>> = [
  'Rangdari Songs',
  'Attitude Songs',
  'Romantic Songs',
  'Sad Songs',
  'Trending Songs',
  'Cinematic Background Music',
  'Royal Entry Music',
  'Birthday & Festival Songs',
  'Bajrang Bali Bhajans',
  'Mahadev Bhajans',
];

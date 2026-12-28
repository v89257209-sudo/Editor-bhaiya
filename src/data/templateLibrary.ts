import {
  AspectRatio,
  DEFAULT_AUDIO,
  DEFAULT_CHROMA,
  DEFAULT_COLOR_GRADE,
  DEFAULT_EFFECTS,
  ExportFps,
  LutPreset,
  makeId,
  MaskShape,
  ProEditorProject,
  TextAnimation,
  TextTemplate,
  TimelineClip,
  TimelineTrack,
  TransitionType,
} from '../components/pro-editor/types';
import { getDefaultSongForTemplate } from './smartMusicLibrary';
import { getThemeAudioPack } from './themeAudioPacks';
import { BHOJPURI_RANGDARI_SPECIAL, STUDIO_TEMPLATE_CATALOG } from './studioTemplateCatalog';
import { FILM_ALBUM_TEMPLATES } from './filmAlbumTemplates';

export type TemplateCategory =
  | 'Video Editing'
  | 'Photo Editing'
  | 'Graphic Design'
  | 'Text & Typography'
  | 'Social Media Center';

export type TemplateBadge = 'Trending' | 'New' | 'Popular' | 'Free' | 'Premium';

export type SpeedMode = 'normal' | 'slowmo' | 'speed_ramp';
export type VoiceEffectType = 'none' | 'deep_boss' | 'echo_hall' | 'robot' | 'radio' | 'chipmunk';
export type ExportResOption = '720p' | '1080p' | '2k' | '4k';

export interface SubtitleCue {
  start: number;
  end: number;
  text: string;
}

export interface StudioTemplate {
  id: string;
  name: string;
  category: TemplateCategory;
  subcategory: string;
  description: string;
  aspectRatio: AspectRatio;
  fps: ExportFps;
  duration: number;
  gradientFrom: string;
  gradientTo: string;
  accentColor: string;
  headline: string;
  subtitle: string;
  textTemplate: TextTemplate;
  textAnimation: TextAnimation;
  transition: TransitionType;
  lut: LutPreset;
  effectPreset: 'clean' | 'cinematic' | 'glitch' | 'vhs' | 'glow' | 'grain';
  maskShape?: MaskShape;
  badges: TemplateBadge[];
  popularity: number;
  createdAt: number;
  keywords: string[];
  mood?: string;
  musicMood?: 'cinematic' | 'devotional' | 'festive' | 'attitude' | 'energetic' | 'romantic' | 'chill';
  musicLabel?: string;
  musicLanguage?: string;
  assignedMusicId?: string;
  bpm?: number;
  speedMode?: SpeedMode;
  defaultFx?: {
    lightning?: boolean;
    cameraShake?: boolean;
    motionBlur?: boolean;
    glowText?: boolean;
    effect3D?: boolean;
    beatSync?: boolean;
  };
  defaultSticker?: string;
  resolutionTag?: '4K' | '1080p';
  usageCount?: number;
  isCustom?: boolean;
  referenceSongTitle?: string;
  referenceSinger?: string;
  licenseStatus?: 'royalty_free' | 'license_required';
}

export interface TemplateCustomization {
  headline?: string;
  subtitle?: string;
  gradientFrom?: string;
  gradientTo?: string;
  accentColor?: string;
  transition?: TransitionType;
  effectPreset?: StudioTemplate['effectPreset'];
  duration?: number;
  aspectRatio?: AspectRatio;
  mediaUrl?: string;
  mediaType?: 'image' | 'video';
  fitMode?: 'cover' | 'contain';
  headlineSize?: number;
  musicEnabled?: boolean;
  musicVolume?: number;
  originalAudioVolume?: number;
  // Pro FX & AI Studio options
  bpm?: number;
  beatSync?: boolean;
  speedMode?: SpeedMode;
  lightning?: boolean;
  cameraShake?: boolean;
  motionBlur?: boolean;
  glowText?: boolean;
  effect3D?: boolean;
  voiceEffect?: VoiceEffectType;
  chromaKeyEnabled?: boolean;
  chromaKeyColor?: string;
  chromaKeyTolerance?: number;
  bgImageUrl?: string;
  sticker?: string;
  subtitles?: SubtitleCue[];
  exportResolution?: ExportResOption;
  exportFps?: 30 | 60;
  // Intelligent Theme Music, SFX & Dialogue options
  musicTrackStyle?: string;
  customMusicUrl?: string;
  sfxPreset?: string;
  sfxVolume?: number;
  dialogueText?: string;
  dialogueAudioUrl?: string;
  dialogueStartSec?: number;
  dialogueVolume?: number;
  autoDuckMusic?: boolean;
  showDialogueCaption?: boolean;
  // Smart Music System options
  musicId?: string;
  musicTrimStart?: number;
  musicTrimEnd?: number;
  musicStartOffset?: number;
  syncMusicWithVideo?: boolean;
  // Inline Shayari, Multi-SFX & Multi-Dialogue options
  selectedShayari?: string;
  showShayariOverlay?: boolean;
  extraShayariLines?: string[];
  extraSfxPresets?: Array<{ id: string; label: string; timeSec: number }>;
  extraDialogues?: Array<{
    id: string;
    label: string;
    text: string;
    audioUrl?: string;
    startSec: number;
    voice?: string;
    language?: string;
    style?: string;
  }>;
  // 540+ Real Video Effects Library options
  appliedEffectIds?: string[];
  effectIntensity?: number;
  animationTiming?: number;
}

export const TEMPLATE_CATEGORIES: TemplateCategory[] = [
  'Video Editing',
  'Photo Editing',
  'Graphic Design',
  'Text & Typography',
  'Social Media Center',
];

const RAW_STUDIO_TEMPLATES: StudioTemplate[] = [
  ...FILM_ALBUM_TEMPLATES,
  ...BHOJPURI_RANGDARI_SPECIAL,
  ...STUDIO_TEMPLATE_CATALOG,
];

const _seenTplIds = new Set<string>();
/** Complete rebuilt 632-template library with strict 1-to-1 same-language, same-mood royalty-free audio */
export const STUDIO_TEMPLATES: StudioTemplate[] = RAW_STUDIO_TEMPLATES.filter((t) => {
  if (_seenTplIds.has(t.id)) return false;
  _seenTplIds.add(t.id);
  return true;
});

const SEARCH_SYNONYMS: Record<string, string[]> = {
  rangdari: ['rangdari', 'dabang', 'bhaukal', 'don', 'boss', 'attitude', 'gangster', 'mafia', 'swag', 'रंगदारी', 'दबंग', 'भौकाल'],
  रंगदारी: ['rangdari', 'dabang', 'bhaukal', 'attitude', 'gangster', 'boss'],
  dabang: ['dabang', 'rangdari', 'bhaukal', 'attitude', 'power', 'boss'],
  bhaukal: ['bhaukal', 'rangdari', 'dabang', 'attitude', 'boss'],
  attitude: ['attitude', 'rangdari', 'gangster', 'sigma', 'mafia', 'swag', 'boss', 'badass', 'noir', 'royal', 'एटीट्यूड'],
  एटीट्यूड: ['attitude', 'rangdari', 'gangster', 'swag', 'boss'],
  gangster: ['gangster', 'mafia', 'noir', 'underworld', 'attitude', 'rangdari', 'dark', 'boss', 'गैंगस्टर'],
  mafia: ['mafia', 'gangster', 'noir', 'underworld', 'rangdari', 'attitude'],
  bajrang: ['bajrang', 'hanuman', 'ram', 'chalisa', 'sankat', 'mochan', 'bhakti', 'devotional', 'bhajan', 'aarti', 'temple', 'बजरंग', 'हनुमान'],
  बजरंग: ['bajrang', 'hanuman', 'ram', 'devotional', 'bhakti', 'chalisa'],
  hanuman: ['hanuman', 'bajrang', 'ram', 'chalisa', 'sankat', 'bhakti', 'devotional', 'bhajan', 'हनुमान'],
  हनुमान: ['hanuman', 'bajrang', 'ram', 'bhakti', 'devotional'],
  mahadev: ['mahadev', 'shiva', 'shiv', 'mahakal', 'bholenath', 'tandav', 'damru', 'trishul', 'kedarnath', 'om', 'devotional', 'bhakti', 'महादेव', 'महाकाल'],
  महादेव: ['mahadev', 'shiva', 'shiv', 'mahakal', 'bholenath', 'tandav'],
  mahakal: ['mahakal', 'mahadev', 'shiva', 'shiv', 'bholenath', 'ujjain', 'tandav'],
  shiva: ['shiva', 'mahadev', 'shiv', 'mahakal', 'bholenath', 'tandav', 'kailash'],
  royal: ['royal', 'entry', 'king', 'maharaja', 'vip', 'crown', 'imperial', 'luxury', 'gold', 'palace', 'wedding', 'रॉयल', 'शाही'],
  रॉयल: ['royal', 'entry', 'king', 'maharaja', 'vip', 'crown'],
  entry: ['entry', 'royal', 'vip', 'king', 'rangdari', 'walk', 'slowmo', 'arrival'],
  cinematic: ['cinematic', '4k', 'imax', 'film', 'trailer', 'slow', 'speed', 'drone', 'travel', 'movie', 'सिनेमैटिक'],
  '4k': ['4k', 'ultra', 'imax', 'hdr', 'cinematic', 'royal', 'mahadev', 'bajrang'],
  slow: ['slow', 'slowmo', 'speed', 'ramp', 'cinematic', 'royal', 'entry'],
  sad: ['sad', 'emotional', 'heartbreak', 'alone', 'rain', 'shayari', 'poetry', 'memory', 'broken', 'miss', 'दर्द', 'शायरी'],
  emotional: ['emotional', 'sad', 'heartbreak', 'shayari', 'memory', 'rain', 'poetry'],
  romantic: ['romantic', 'love', 'wedding', 'couple', 'shaadi', 'bride', 'groom', 'anniversary', 'valentine', 'flute', 'प्यार'],
  love: ['love', 'romantic', 'couple', 'wedding', 'heart', 'valentine', 'anniversary'],
  wedding: ['wedding', 'shaadi', 'romantic', 'couple', 'bride', 'groom', 'haldi', 'sangeet', 'royal', 'शादी'],
  birthday: ['birthday', 'hbd', 'party', 'celebration', 'wish', 'cake', 'festival', 'confetti', 'जन्मदिन'],
  festival: ['festival', 'diwali', 'holi', 'navratri', 'eid', 'garba', 'celebration', 'birthday', 'party', 'दिवाली', 'होली'],
  diwali: ['diwali', 'festival', 'lights', 'celebration', 'wish', 'sparkler', 'दिवाली'],
  holi: ['holi', 'festival', 'color', 'celebration', 'party', 'होली'],
  reels: ['reels', 'instagram', 'viral', 'trending', 'shorts', 'tiktok', 'beat', '3d'],
  shorts: ['shorts', 'youtube', 'viral', 'trending', 'reels', 'hook', '3d'],
  '3d': ['3d', 'cyber', 'neon', 'glitch', 'hologram', 'future', 'animation', 'trending'],
  trending: ['trending', 'viral', 'reels', 'shorts', 'popular', 'beat', '3d'],
  devotional: ['devotional', 'bhakti', 'bhajan', 'mahadev', 'bajrang', 'hanuman', 'ram', 'temple', 'aarti', 'shiva'],
  bhajan: ['bhajan', 'devotional', 'bhakti', 'bajrang', 'hanuman', 'mahadev', 'chalisa', 'aarti'],
  friendship: ['friendship', 'friends', 'dosti', 'yaari', 'bestie', 'squad', 'memories', 'दोस्ती', 'यारी'],
  beat: ['beat', 'beat sync', 'drop', 'bpm', 'flash', 'shake', 'velocity', 'बीट'],
  status: ['status', 'whatsapp', 'story', 'lyrics', 'स्टेटस'],
  viral: ['viral', 'trending', 'reels', 'shorts', 'explore', 'वायरल'],
  ai: ['ai', 'ai effects', 'auto edit', 'smart', 'glitch', 'neon', 'एआई'],
  hindi: ['hindi', 'हिंदी', 'bollywood', 'desi'],
  bhojpuri: ['bhojpuri', 'भोजपुरी', 'purvanchal', 'bihar'],
  tamil: ['tamil', 'தமிழ்', 'तमिल', 'kollywood'],
  telugu: ['telugu', 'తెలుగు', 'तेलुगु', 'tollywood'],
  punjabi: ['punjabi', 'पंजाबी', 'ਪੰਜਾਬੀ', 'bhangra'],
  english: ['english', 'अंग्रेजी', 'hollywood', 'edm'],
  haryanvi: ['haryanvi', 'हरियाणवी', 'haryana'],
  marathi: ['marathi', 'मराठी', 'dhol tasha'],
  bengali: ['bengali', 'bangla', 'বাংলা', 'बंगाली'],
  malayalam: ['malayalam', 'മലയാളം', 'मलयालम', 'kerala'],
  kannada: ['kannada', 'ಕನ್ನಡ', 'कन्नड़', 'sandalwood'],
  दबंगई: ['दबंगई', 'dabangai', 'dabang', 'rangdari', 'attitude', 'bhaukal'],
  भौकाल: ['भौकाल', 'bhaukal', 'rangdari', 'dabang', 'attitude'],
  वेलोसिटी: ['वेलोसिटी', 'velocity', 'speed ramp', 'beat sync', '60fps'],
  'स्लो मोशन': ['स्लो मोशन', 'slow motion', 'slowmo', 'cinematic', '4k'],
  गेमिंग: ['गेमिंग', 'gaming', 'montage', 'bgmi', 'free fire', 'esports'],
  फ्रेंडशिप: ['फ्रेंडशिप', 'friendship', 'dosti', 'yaari', 'friends'],
  वेडिंग: ['वेडिंग', 'wedding', 'shaadi', 'bride', 'groom', 'couple'],
  बर्थडे: ['बर्थडे', 'birthday', 'hbd', 'जन्मदिन', 'celebration'],
  'रॉयल एंट्री': ['रॉयल एंट्री', 'royal entry', 'vip', 'king', 'maharaja'],
  'बीट सिंक': ['बीट सिंक', 'beat sync', 'bpm', 'flash', 'shake', 'beat drop'],
  रोमांटिक: ['रोमांटिक', 'romantic', 'love', 'couple', 'pyar'],
  सैड: ['सैड', 'sad', 'emotional', 'dard', 'heartbreak', 'alone'],
};

const searchHaystackCache = new WeakMap<StudioTemplate, string>();

function getSearchHaystack(tpl: StudioTemplate): string {
  const cached = searchHaystackCache.get(tpl);
  if (cached) return cached;
  const song = getDefaultSongForTemplate(tpl);
  const pack = getThemeAudioPack(tpl);
  const hay = [
    tpl.name,
    tpl.category,
    tpl.subcategory,
    tpl.mood || '',
    tpl.effectPreset,
    tpl.transition,
    tpl.musicLabel || '',
    tpl.musicLanguage || song.language || '',
    tpl.musicMood || '',
    tpl.resolutionTag || '',
    tpl.headline,
    tpl.subtitle,
    tpl.description,
    song.title,
    song.artist,
    song.language,
    song.category,
    song.mood,
    pack.label,
    ...pack.dialogues.map((d) => d.text),
    ...tpl.badges,
    ...tpl.keywords,
  ]
    .join(' ')
    .toLowerCase();
  searchHaystackCache.set(tpl, hay);
  return hay;
}

/**
 * Smart multi-signal template search across name, category, mood, music, dialogue & style
 * with Hindi/Hinglish/English synonym expansion so searches return 30–50+ relevant templates.
 */
export function smartSearchTemplates(list: StudioTemplate[], rawQuery: string): StudioTemplate[] {
  const trimmed = rawQuery.trim().toLowerCase();
  if (!trimmed) return list;
  const tokens = trimmed.split(/\s+/).filter(Boolean);

  // Build expanded synonym list per token
  const expandedGroups = tokens.map((tok) => {
    const set = new Set<string>([tok]);
    const direct = SEARCH_SYNONYMS[tok];
    if (direct) direct.forEach((s) => set.add(s));
    for (const [k, vals] of Object.entries(SEARCH_SYNONYMS)) {
      if (tok.length >= 3 && (k.includes(tok) || tok.includes(k))) {
        vals.forEach((s) => set.add(s));
      }
    }
    return Array.from(set);
  });

  const scored: Array<{ tpl: StudioTemplate; score: number }> = [];
  for (const tpl of list) {
    const hay = getSearchHaystack(tpl);
    const nameL = tpl.name.toLowerCase();
    const subL = tpl.subcategory.toLowerCase();
    const moodL = (tpl.mood || '').toLowerCase();

    let score = 0;
    let exactAll = true;
    let relatedHit = false;

    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      const syns = expandedGroups[i];
      if (nameL.includes(tok)) score += 120;
      else if (subL.includes(tok)) score += 80;
      else if (moodL.includes(tok)) score += 60;
      else if (hay.includes(tok)) score += 45;
      else {
        exactAll = false;
        let synScore = 0;
        for (const s of syns) {
          if (nameL.includes(s)) synScore = Math.max(synScore, 34);
          else if (subL.includes(s) || moodL.includes(s)) synScore = Math.max(synScore, 24);
          else if (hay.includes(s)) synScore = Math.max(synScore, 14);
        }
        if (synScore > 0) {
          score += synScore;
          relatedHit = true;
        }
      }
    }

    if (exactAll || (relatedHit && score >= 14)) {
      // Slight boost for popularity & 4K quality when breaking ties
      score += (tpl.popularity / 100) * 8 + (tpl.resolutionTag === '4K' ? 2 : 0);
      scored.push({ tpl, score });
    }
  }

  return scored.sort((a, b) => b.score - a.score).map((x) => x.tpl);
}

export function buildTemplateProject(
  tpl: StudioTemplate,
  overrides: TemplateCustomization = {}
): ProEditorProject {
  const videoTrackId = makeId('trk');
  const textTrackId = makeId('trk');
  const audioTrackId = makeId('trk');

  const duration = Math.max(2, Math.min(60, overrides.duration ?? tpl.duration));
  const aspectRatio = overrides.aspectRatio ?? tpl.aspectRatio;
  const gradientFrom = overrides.gradientFrom ?? tpl.gradientFrom;
  const gradientTo = overrides.gradientTo ?? tpl.gradientTo;
  const accentColor = overrides.accentColor ?? tpl.accentColor;
  const headline = overrides.headline ?? tpl.headline;
  const subtitle = overrides.subtitle ?? tpl.subtitle;
  const transition = overrides.transition ?? tpl.transition;
  const effectPreset = overrides.effectPreset ?? tpl.effectPreset;

  const fx = {
    ...DEFAULT_EFFECTS,
    cinematic: effectPreset === 'cinematic' ? 75 : 0,
    glitch: effectPreset === 'glitch' ? 60 : 0,
    rgbSplit: effectPreset === 'glitch' ? 40 : 0,
    vhs: effectPreset === 'vhs' ? 70 : 0,
    filmGrain: effectPreset === 'grain' || effectPreset === 'vhs' ? 45 : 0,
    glow: effectPreset === 'glow' ? 50 : 0,
    vignette: effectPreset === 'cinematic' ? 40 : 15,
  };

  const tracks: TimelineTrack[] = [
    { id: videoTrackId, name: 'Main Visual', type: 'video', muted: false, hidden: false, locked: false },
    { id: textTrackId, name: 'Titles & Text', type: 'text', muted: false, hidden: false, locked: false },
    { id: audioTrackId, name: 'Audio Bed', type: 'audio', muted: false, hidden: false, locked: false },
  ];

  const half = Number((duration / 2).toFixed(2));
  const hasUploadedMedia = Boolean(overrides.mediaUrl && (overrides.mediaType === 'video' || overrides.mediaType === 'image'));
  const clips: TimelineClip[] = hasUploadedMedia
    ? [
        {
          id: makeId('clip'),
          trackId: videoTrackId,
          type: overrides.mediaType!,
          name: `${tpl.name} Media`,
          sourceUrl: overrides.mediaUrl,
          startTime: 0,
          duration,
          inPoint: 0,
          outPoint: duration,
          speed: 1,
          sourceDuration: duration,
          colorFill: gradientFrom,
          colorAccent: accentColor,
          colorGrade: { ...DEFAULT_COLOR_GRADE, lut: tpl.lut },
          effects: { ...fx },
          transition,
          transitionDuration: 0.5,
          chromaKey: { ...DEFAULT_CHROMA },
          audio: { ...DEFAULT_AUDIO },
          keyframes: [],
          fitMode: overrides.fitMode || 'cover',
          maskShape: tpl.maskShape || 'none',
        },
      ]
    : [
    {
      id: makeId('clip'),
      trackId: videoTrackId,
      type: 'color',
      name: `${tpl.name} Scene 1`,
      startTime: 0,
      duration: half,
      inPoint: 0,
      outPoint: half,
      speed: 1,
      sourceDuration: half,
      colorFill: gradientFrom,
      colorAccent: accentColor,
      colorGrade: { ...DEFAULT_COLOR_GRADE, lut: tpl.lut },
      effects: { ...fx },
      transition,
      transitionDuration: 0.5,
      chromaKey: { ...DEFAULT_CHROMA },
      audio: { ...DEFAULT_AUDIO },
      keyframes: [],
      fitMode: 'cover',
      maskShape: tpl.maskShape || 'none',
    },
    {
      id: makeId('clip'),
      trackId: videoTrackId,
      type: 'color',
      name: `${tpl.name} Scene 2`,
      startTime: half,
      duration: Number((duration - half).toFixed(2)),
      inPoint: 0,
      outPoint: Number((duration - half).toFixed(2)),
      speed: 1,
      sourceDuration: Number((duration - half).toFixed(2)),
      colorFill: gradientTo,
      colorAccent: accentColor,
      colorGrade: { ...DEFAULT_COLOR_GRADE, lut: tpl.lut },
      effects: { ...fx },
      transition,
      transitionDuration: 0.45,
      chromaKey: { ...DEFAULT_CHROMA },
      audio: { ...DEFAULT_AUDIO },
      keyframes: [],
      fitMode: 'cover',
      maskShape: tpl.maskShape || 'none',
    },
  ];
  clips.push({
      id: makeId('txt'),
      trackId: textTrackId,
      type: 'text',
      name: headline.slice(0, 22),
      startTime: 0.25,
      duration: Math.max(1.5, Number((duration * 0.58).toFixed(2))),
      inPoint: 0,
      outPoint: Math.max(1.5, Number((duration * 0.58).toFixed(2))),
      speed: 1,
      sourceDuration: duration,
      colorGrade: { ...DEFAULT_COLOR_GRADE },
      effects: { ...DEFAULT_EFFECTS },
      transition: 'fade',
      transitionDuration: 0.35,
      chromaKey: { ...DEFAULT_CHROMA },
      audio: { ...DEFAULT_AUDIO },
      keyframes: [],
      fitMode: 'contain',
      textStyle: {
        text: headline,
        fontFamily: 'Outfit',
        fontSize: aspectRatio === '9:16' ? 62 : 70,
        color: '#FFFFFF',
        accentColor,
        strokeColor: '#09090F',
        strokeWidth: 4,
        shadow3D: true,
        animation: tpl.textAnimation,
        template: tpl.textTemplate,
        align: 'center',
      },
    }
  );

  if (subtitle.trim()) {
    const subStart = Number(Math.min(duration - 1.5, duration * 0.55).toFixed(2));
    clips.push({
      id: makeId('sub'),
      trackId: textTrackId,
      type: 'text',
      name: subtitle.slice(0, 22),
      startTime: subStart,
      duration: Math.max(1.4, Number((duration - subStart - 0.15).toFixed(2))),
      inPoint: 0,
      outPoint: Math.max(1.4, Number((duration - subStart - 0.15).toFixed(2))),
      speed: 1,
      sourceDuration: duration,
      colorGrade: { ...DEFAULT_COLOR_GRADE },
      effects: { ...DEFAULT_EFFECTS },
      transition: 'fade',
      transitionDuration: 0.25,
      chromaKey: { ...DEFAULT_CHROMA },
      audio: { ...DEFAULT_AUDIO },
      keyframes: [],
      fitMode: 'contain',
      textStyle: {
        text: subtitle,
        fontFamily: 'Plus Jakarta Sans',
        fontSize: aspectRatio === '9:16' ? 38 : 42,
        color: '#F4F5FA',
        accentColor,
        strokeColor: '#000000',
        strokeWidth: 2,
        shadow3D: false,
        animation: 'slide_up',
        template: 'cinema_sub',
        align: 'center',
      },
    });
  }

  return {
    id: makeId('proj'),
    name: tpl.name,
    updatedAt: new Date().toISOString(),
    aspectRatio,
    fps: tpl.fps,
    tracks,
    clips,
    beatMarkers: [0.5, 1.5, 2.5, 3.5, 4.5, 5.5, 6.5].filter((b) => b < duration),
    sceneMarkers: [half],
  };
}

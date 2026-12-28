import {
  AspectRatio,
  DEFAULT_AUDIO,
  DEFAULT_CHROMA,
  DEFAULT_COLOR_GRADE,
  DEFAULT_EFFECTS,
  ExportFps,
  makeId,
  ProEditorProject,
  TimelineClip,
  TimelineTrack,
} from './types';

export interface ProTemplateMeta {
  id: string;
  name: string;
  category: string;
  aspectRatio: AspectRatio;
  fps: ExportFps;
  duration: number;
  gradientFrom: string;
  gradientTo: string;
  description: string;
  build: () => ProEditorProject;
}

function baseTracks(): TimelineTrack[] {
  return [
    { id: 'track_text_1', name: 'Text & Captions', type: 'text', muted: false, hidden: false, locked: false },
    { id: 'track_overlay_1', name: 'Overlay Video', type: 'overlay', muted: false, hidden: false, locked: false },
    { id: 'track_video_1', name: 'Main Video', type: 'video', muted: false, hidden: false, locked: false },
    { id: 'track_audio_1', name: 'Music & VO', type: 'audio', muted: false, hidden: false, locked: false },
  ];
}

function colorClip(
  name: string,
  startTime: number,
  duration: number,
  from: string,
  to: string,
  overrides: Partial<TimelineClip> = {}
): TimelineClip {
  return {
    id: makeId('clip'),
    trackId: 'track_video_1',
    type: 'color',
    name,
    startTime,
    duration,
    inPoint: 0,
    outPoint: duration,
    speed: 1,
    sourceDuration: duration,
    colorFill: from,
    colorAccent: to,
    colorGrade: { ...DEFAULT_COLOR_GRADE },
    effects: { ...DEFAULT_EFFECTS },
    transition: 'fade',
    transitionDuration: 0.45,
    chromaKey: { ...DEFAULT_CHROMA },
    audio: { ...DEFAULT_AUDIO },
    keyframes: [],
    fitMode: 'cover',
    ...overrides,
  };
}

function textClip(
  text: string,
  startTime: number,
  duration: number,
  style: Partial<NonNullable<TimelineClip['textStyle']>> = {},
  overrides: Partial<TimelineClip> = {}
): TimelineClip {
  return {
    id: makeId('txt'),
    trackId: 'track_text_1',
    type: 'text',
    name: text.slice(0, 22),
    startTime,
    duration,
    inPoint: 0,
    outPoint: duration,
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
      text,
      fontFamily: 'Outfit',
      fontSize: 78,
      color: '#FFFFFF',
      accentColor: '#38BDF8',
      strokeColor: '#09090F',
      strokeWidth: 0,
      shadow3D: true,
      animation: 'pop',
      template: 'title_card',
      align: 'center',
      ...style,
    },
    ...overrides,
  };
}

function buildTemplate(
  id: string,
  name: string,
  aspectRatio: AspectRatio,
  fps: ExportFps,
  clips: TimelineClip[],
  beatMarkers: number[] = []
): ProEditorProject {
  return {
    id: `${id}_${Date.now().toString(36)}`,
    name,
    updatedAt: new Date().toISOString(),
    aspectRatio,
    fps,
    tracks: baseTracks(),
    clips,
    beatMarkers,
    sceneMarkers: clips.filter((c) => c.trackId === 'track_video_1').map((c) => c.startTime),
  };
}

export const PRO_TEMPLATES: ProTemplateMeta[] = [
  {
    id: 'youtube-intro',
    name: 'YouTube Intro',
    category: 'Creator',
    aspectRatio: '16:9',
    fps: 30,
    duration: 10,
    gradientFrom: '#312E81',
    gradientTo: '#0EA5E9',
    description: 'High-impact channel opener with 3D typography, glow pulse, and sleek wipe transitions.',
    build: () =>
      buildTemplate(
        'youtube-intro',
        'YouTube Intro',
        '16:9',
        30,
        [
          colorClip('Opening Pulse', 0, 3.5, '#0F172A', '#6D28D9', {
            effects: { ...DEFAULT_EFFECTS, glow: 45, lightLeak: 35, vignette: 40 },
            transition: 'zoom_in',
          }),
          colorClip('Brand Reveal', 3.5, 3.5, '#1E1B4B', '#2563EB', {
            effects: { ...DEFAULT_EFFECTS, filmGrain: 18, rgbSplit: 22, vignette: 35 },
            transition: 'wipe',
          }),
          colorClip('Subscribe End', 7, 3, '#09090F', '#4F46E5', {
            effects: { ...DEFAULT_EFFECTS, cinematic: 30, vignette: 45 },
          }),
          textClip('WELCOME BACK', 0.2, 3.1, { animation: 'pop', template: 'neon_hook', fontSize: 94 }),
          textClip('YOUR CHANNEL NAME', 3.7, 3.1, { animation: 'slide_up', template: 'title_card', fontSize: 82 }),
          textClip('Subscribe · New Videos Weekly', 7.2, 2.6, { animation: 'fade', template: 'lower_third', fontSize: 44 }),
        ],
        [0, 1.5, 3.5, 5.2, 7.0]
      ),
  },
  {
    id: 'cinematic-trailer',
    name: 'Cinematic Trailer',
    category: 'Film',
    aspectRatio: '16:9',
    fps: 24,
    duration: 15,
    gradientFrom: '#09090F',
    gradientTo: '#7C3AED',
    description: '24fps letterbox cinema grade with film grain, flash transitions, and dramatic title cards.',
    build: () =>
      buildTemplate(
        'cinematic-trailer',
        'Cinematic Trailer',
        '16:9',
        24,
        [
          colorClip('Act I Tease', 0, 5, '#0A0A12', '#1E293B', {
            colorGrade: { ...DEFAULT_COLOR_GRADE, lut: 'teal_orange', contrast: 118 },
            effects: { ...DEFAULT_EFFECTS, cinematic: 70, filmGrain: 28, vignette: 55 },
            transition: 'flash_white',
          }),
          colorClip('Rising Tension', 5, 5, '#1E1B4B', '#3B0764', {
            colorGrade: { ...DEFAULT_COLOR_GRADE, lut: 'moody_violet', contrast: 122 },
            effects: { ...DEFAULT_EFFECTS, cinematic: 75, lightLeak: 40, motionBlur: 20, vignette: 60 },
            transition: 'cross_dissolve',
          }),
          colorClip('Title Climax', 10, 5, '#09090F', '#0F172A', {
            colorGrade: { ...DEFAULT_COLOR_GRADE, lut: 'film_2383' },
            effects: { ...DEFAULT_EFFECTS, cinematic: 80, glow: 35, filmGrain: 22 },
          }),
          textClip('IN A WORLD OF NOISE', 0.4, 4.2, { animation: 'fade', template: 'cinema_sub', fontSize: 54, shadow3D: false }),
          textClip('ONE VISION REMAINS', 5.4, 4.2, { animation: 'typewriter', template: 'cinema_sub', fontSize: 58 }),
          textClip('BEYOND LIMITS', 10.3, 4.4, { animation: 'pop', template: 'title_card', fontSize: 108 }),
        ],
        [0, 5, 7.5, 10, 12.5]
      ),
  },
  {
    id: 'gaming-montage',
    name: 'Gaming Montage',
    category: 'Action',
    aspectRatio: '16:9',
    fps: 60,
    duration: 12,
    gradientFrom: '#4C1D95',
    gradientTo: '#06B6D4',
    description: 'High-energy 60fps cuts packed with RGB split, glitch bursts, and beat-synced drops.',
    build: () =>
      buildTemplate(
        'gaming-montage',
        'Gaming Montage',
        '16:9',
        60,
        [
          colorClip('Drop Build', 0, 3, '#1E1B4B', '#0891B2', {
            effects: { ...DEFAULT_EFFECTS, rgbSplit: 45, glitch: 35, glow: 40 },
            transition: 'flash_white',
          }),
          colorClip('Clutch Clip', 3, 3, '#3B0764', '#2563EB', {
            colorGrade: { ...DEFAULT_COLOR_GRADE, lut: 'cyber_cobalt', saturation: 132 },
            effects: { ...DEFAULT_EFFECTS, glitch: 55, rgbSplit: 50, motionBlur: 30 },
            transition: 'zoom_in',
          }),
          colorClip('Replay Beat', 6, 3, '#0F172A', '#7C3AED', {
            effects: { ...DEFAULT_EFFECTS, rgbSplit: 35, lightLeak: 30 },
            transition: 'slide_left',
          }),
          colorClip('Victory Outro', 9, 3, '#09090F', '#0284C7', {
            effects: { ...DEFAULT_EFFECTS, glow: 50, vignette: 35 },
          }),
          textClip('LOCK IN', 0.1, 2.7, { animation: 'pop', template: 'neon_hook', fontSize: 106, accentColor: '#22D3EE' }),
          textClip('INSANE CLUTCH', 3.1, 2.7, { animation: 'pop', template: 'neon_hook', fontSize: 90, accentColor: '#A855F7' }),
          textClip('GG · NEXT ROUND', 9.2, 2.6, { animation: 'slide_up', template: 'title_card', fontSize: 72 }),
        ],
        [0, 1.5, 3, 4.5, 6, 7.5, 9, 10.5]
      ),
  },
  {
    id: 'instagram-reels',
    name: 'Instagram Reels',
    category: 'Social 9:16',
    aspectRatio: '9:16',
    fps: 30,
    duration: 12,
    gradientFrom: '#7C3AED',
    gradientTo: '#EC4899',
    description: 'Vertical 9:16 story layout with scroll-stopping hook bar and karaoke captions.',
    build: () =>
      buildTemplate(
        'instagram-reels',
        'Instagram Reels',
        '9:16',
        30,
        [
          colorClip('Hook Frame', 0, 3, '#312E81', '#8B5CF6', {
            effects: { ...DEFAULT_EFFECTS, glow: 30, lightLeak: 25 },
            transition: 'zoom_in',
          }),
          colorClip('Value Beat', 3, 5, '#0F172A', '#2563EB', {
            colorGrade: { ...DEFAULT_COLOR_GRADE, lut: 'golden_hour', saturation: 112 },
            transition: 'slide_left',
          }),
          colorClip('CTA Frame', 8, 4, '#1E1B4B', '#4F46E5', {
            effects: { ...DEFAULT_EFFECTS, vignette: 35 },
          }),
          textClip('STOP SCROLLING', 0.1, 2.8, { animation: 'pop', template: 'neon_hook', fontSize: 76 }),
          textClip('Edit faster with layers, keyframes and pro color grading', 3.1, 4.7, {
            animation: 'karaoke',
            template: 'karaoke_bar',
            fontSize: 56,
          }),
          textClip('SAVE THIS REEL', 8.2, 3.6, { animation: 'slide_up', template: 'title_card', fontSize: 72 }),
        ],
        [0, 3, 6, 8, 10]
      ),
  },
  {
    id: 'youtube-shorts',
    name: 'YouTube Shorts',
    category: 'Social 9:16',
    aspectRatio: '9:16',
    fps: 60,
    duration: 10,
    gradientFrom: '#1D4ED8',
    gradientTo: '#7C3AED',
    description: 'Fast-paced 9:16 Shorts template engineered for high viewer retention.',
    build: () =>
      buildTemplate(
        'youtube-shorts',
        'YouTube Shorts',
        '9:16',
        60,
        [
          colorClip('Opening Hook', 0, 2.8, '#09090F', '#2563EB', { transition: 'flash_white' }),
          colorClip('Key Reveal', 2.8, 4.2, '#1E1B4B', '#6D28D9', {
            effects: { ...DEFAULT_EFFECTS, rgbSplit: 18, glow: 28 },
            transition: 'wipe',
          }),
          colorClip('Loop Ending', 7, 3, '#0F172A', '#312E81'),
          textClip('3 SECRETS TO PRO EDITS', 0.1, 2.6, { animation: 'pop', template: 'neon_hook', fontSize: 68 }),
          textClip('Master speed ramps, LUTs, and clean audio fades right here', 2.9, 4.0, {
            animation: 'karaoke',
            template: 'karaoke_bar',
            fontSize: 54,
          }),
          textClip('FOLLOW FOR PART 2', 7.2, 2.6, { animation: 'pop', template: 'title_card', fontSize: 62 }),
        ],
        [0, 1.4, 2.8, 5, 7]
      ),
  },
  {
    id: 'documentary',
    name: 'Documentary',
    category: 'Editorial',
    aspectRatio: '16:9',
    fps: 24,
    duration: 14,
    gradientFrom: '#18181B',
    gradientTo: '#334155',
    description: 'Measured documentary pacing with Kodak-style LUT, subtle grain, and clean lower thirds.',
    build: () =>
      buildTemplate('documentary', 'Documentary', '16:9', 24, [
        colorClip('Cold Open', 0, 7, '#0C0A09', '#1E293B', {
          colorGrade: { ...DEFAULT_COLOR_GRADE, lut: 'film_2383', contrast: 108 },
          effects: { ...DEFAULT_EFFECTS, cinematic: 55, filmGrain: 24, vignette: 45 },
          transition: 'cross_dissolve',
        }),
        colorClip('Chapter Card', 7, 7, '#111827', '#312E81', {
          colorGrade: { ...DEFAULT_COLOR_GRADE, lut: 'noir_contrast' },
          effects: { ...DEFAULT_EFFECTS, cinematic: 60, filmGrain: 28, vignette: 50 },
        }),
        textClip('CHAPTER 01 — THE BEGINNING', 0.6, 5.5, { animation: 'fade', template: 'lower_third', fontSize: 42, shadow3D: false }),
        textClip('Every story starts with a single frame worth keeping.', 7.6, 5.8, {
          animation: 'typewriter',
          template: 'cinema_sub',
          fontSize: 46,
          shadow3D: false,
        }),
      ]),
  },
  {
    id: 'travel-videos',
    name: 'Travel Videos',
    category: 'Lifestyle',
    aspectRatio: '16:9',
    fps: 30,
    duration: 12,
    gradientFrom: '#0369A1',
    gradientTo: '#D97706',
    description: 'Warm golden-hour LUT, smooth light leaks, and sweeping editorial location titles.',
    build: () =>
      buildTemplate('travel-videos', 'Travel Videos', '16:9', 30, [
        colorClip('Sunrise Horizon', 0, 4, '#0C4A6E', '#B45309', {
          colorGrade: { ...DEFAULT_COLOR_GRADE, lut: 'golden_hour', temperature: 22 },
          effects: { ...DEFAULT_EFFECTS, lightLeak: 45, glow: 20 },
          transition: 'cross_dissolve',
        }),
        colorClip('City Dusk', 4, 4, '#1E1B4B', '#0284C7', {
          colorGrade: { ...DEFAULT_COLOR_GRADE, lut: 'teal_orange' },
          effects: { ...DEFAULT_EFFECTS, lightLeak: 35, vignette: 30 },
          transition: 'fade',
        }),
        colorClip('Night Skyline', 8, 4, '#09090F', '#3730A3', {
          effects: { ...DEFAULT_EFFECTS, glow: 35, filmGrain: 16 },
        }),
        textClip('KYOTO · 2026', 0.4, 3.4, { animation: 'fade', template: 'title_card', fontSize: 88 }),
        textClip('Chasing light across three time zones', 4.3, 3.4, { animation: 'slide_up', template: 'lower_third', fontSize: 44 }),
        textClip('UNTIL NEXT JOURNEY', 8.3, 3.4, { animation: 'fade', template: 'cinema_sub', fontSize: 52 }),
      ]),
  },
  {
    id: 'birthday-videos',
    name: 'Birthday Videos',
    category: 'Personal',
    aspectRatio: '1:1',
    fps: 30,
    duration: 10,
    gradientFrom: '#6D28D9',
    gradientTo: '#F59E0B',
    description: 'Square celebratory highlight reel with warm glow, pop captions, and smooth transitions.',
    build: () =>
      buildTemplate('birthday-videos', 'Birthday Videos', '1:1', 30, [
        colorClip('Celebration Open', 0, 5, '#4C1D95', '#D97706', {
          effects: { ...DEFAULT_EFFECTS, glow: 45, lightLeak: 40 },
          transition: 'cross_dissolve',
        }),
        colorClip('Best Memories', 5, 5, '#1E1B4B', '#7C3AED', {
          effects: { ...DEFAULT_EFFECTS, glow: 30, vignette: 25 },
        }),
        textClip('HAPPY BIRTHDAY!', 0.3, 4.4, { animation: 'pop', template: 'title_card', fontSize: 86, accentColor: '#FCD34D' }),
        textClip('Cheers to another unforgettable year', 5.3, 4.4, { animation: 'slide_up', template: 'lower_third', fontSize: 44 }),
      ]),
  },
  {
    id: 'promotional-videos',
    name: 'Promotional Videos',
    category: 'Business',
    aspectRatio: '16:9',
    fps: 30,
    duration: 12,
    gradientFrom: '#1E1B4B',
    gradientTo: '#2563EB',
    description: 'Clean product launch ad flow: Hook → Feature Reveal → Offer Call-to-Action.',
    build: () =>
      buildTemplate(
        'promotional-videos',
        'Promotional Videos',
        '16:9',
        30,
        [
          colorClip('Problem Hook', 0, 3.5, '#09090F', '#1D4ED8', { transition: 'wipe' }),
          colorClip('Product Reveal', 3.5, 4.5, '#1E1B4B', '#6D28D9', {
            effects: { ...DEFAULT_EFFECTS, glow: 35, lightLeak: 20 },
            transition: 'slide_left',
          }),
          colorClip('Offer CTA', 8, 4, '#0F172A', '#0284C7'),
          textClip('LAUNCH SMARTER', 0.2, 3.1, { animation: 'pop', template: 'neon_hook', fontSize: 84 }),
          textClip('Everything your studio needs in one place', 3.7, 4.1, { animation: 'slide_up', template: 'lower_third', fontSize: 46 }),
          textClip('START FREE TODAY', 8.2, 3.5, { animation: 'pop', template: 'title_card', fontSize: 86 }),
        ],
        [0, 3.5, 8]
      ),
  },
  {
    id: 'anime-edits',
    name: 'Anime Edits',
    category: 'Creative',
    aspectRatio: '9:16',
    fps: 60,
    duration: 10,
    gradientFrom: '#581C87',
    gradientTo: '#38BDF8',
    description: 'Stylized AMV pacing with VHS scanlines, RGB chromatic shift, glow, and beat flashes.',
    build: () =>
      buildTemplate(
        'anime-edits',
        'Anime Edits',
        '9:16',
        60,
        [
          colorClip('Twilight Cut', 0, 3.2, '#2E1065', '#0284C7', {
            effects: { ...DEFAULT_EFFECTS, vhs: 32, rgbSplit: 40, glow: 48, vignette: 45 },
            transition: 'flash_white',
          }),
          colorClip('Impact Frame', 3.2, 3.6, '#09090F', '#7E22CE', {
            colorGrade: { ...DEFAULT_COLOR_GRADE, lut: 'moody_violet', contrast: 126, saturation: 130 },
            effects: { ...DEFAULT_EFFECTS, glitch: 42, rgbSplit: 55, motionBlur: 28, lightLeak: 35 },
            transition: 'zoom_in',
          }),
          colorClip('Afterglow', 6.8, 3.2, '#1E1B4B', '#0EA5E9', {
            effects: { ...DEFAULT_EFFECTS, glow: 55, filmGrain: 20 },
          }),
          textClip('LIMIT BREAK', 0.15, 2.9, { animation: 'pop', template: 'neon_hook', fontSize: 92, accentColor: '#C084FC' }),
          textClip('OVERDRIVE', 3.3, 3.2, { animation: 'typewriter', template: 'title_card', fontSize: 82 }),
          textClip('VISION AMV', 7.0, 2.8, { animation: 'fade', template: 'cinema_sub', fontSize: 56 }),
        ],
        [0, 1.6, 3.2, 4.8, 6.8, 8.4]
      ),
  },
];

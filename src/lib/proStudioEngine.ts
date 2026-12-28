import type {
  AspectRatio,
  EasingType,
  LutPreset,
  MaskShape,
  ProEditorProject,
  TextAnimation,
  TextTemplate,
  TimelineClip,
  TimelineTrack,
  TransitionType,
} from '../components/pro-editor/types';
import {
  DEFAULT_AUDIO,
  DEFAULT_CHROMA,
  DEFAULT_COLOR_GRADE,
  DEFAULT_EFFECTS,
  makeId,
} from '../components/pro-editor/types';
import type {
  ExportResOption,
  SpeedMode,
  TemplateCategory,
} from '../data/templateLibrary';
import { detectBestVideoRecorderMime, getExportDimensions } from './templateVideoEngine';
import { resolveTrackAudioUrl } from '../data/smartMusicLibrary';

export type StudioLayerType = 'video' | 'image' | 'text' | 'sticker' | 'shape' | 'overlay' | 'audio';

export type StudioMotionPreset =
  | 'none'
  | 'zoom_in'
  | 'zoom_out'
  | 'pan_left'
  | 'pan_right'
  | 'pan_up'
  | 'pan_down'
  | 'rotate'
  | 'shake'
  | 'bounce'
  | 'parallax'
  | 'tilt_3d'
  | 'orbit_3d';

export interface StudioKeyframe {
  id: string;
  timeOffset: number; // seconds relative to layer start
  x: number; // -100..100 (% of width)
  y: number; // -100..100 (% of height)
  scale: number; // 0.2..3
  rotation: number; // degrees
  opacity: number; // 0..1
  speed: number; // 0.25..3
  volume: number; // 0..1.5
  easing: EasingType;
}

export interface StudioEffectStack {
  glitch: number;
  glow: number;
  blur: number;
  rgbSplit: number;
  vhs: number;
  filmGrain: number;
  lightLeak: number;
  cinematic: number;
  vignette: number;
  shake: number;
  particles: number;
  depth3D: number;
}

export interface StudioLayer {
  id: string;
  type: StudioLayerType;
  name: string;
  startTime: number;
  duration: number;
  zIndex: number;
  hidden?: boolean;
  locked?: boolean;
  muted?: boolean;
  // Media
  mediaUrl?: string;
  mediaName?: string;
  cropZoom?: number;
  flipX?: boolean;
  flipY?: boolean;
  maskShape?: MaskShape;
  // Color grade
  brightness?: number;
  contrast?: number;
  saturation?: number;
  temperature?: number;
  chromaEnabled?: boolean;
  chromaColor?: string;
  chromaTolerance?: number;
  // Text & Sticker & Shape
  text?: string;
  fontFamily?: string;
  fontSize?: number;
  color?: string;
  accentColor?: string;
  strokeColor?: string;
  strokeWidth?: number;
  letterTracking?: number;
  shadow3D?: boolean;
  neonGlow?: boolean;
  gradientText?: boolean;
  textTemplate?: TextTemplate;
  textAnimation?: TextAnimation;
  shapeKind?: 'rect' | 'circle' | 'frame' | 'lower_bar' | 'star' | 'vignette_glow';
  // Audio
  volume?: number;
  fadeIn?: number;
  fadeOut?: number;
  // Motion & Keyframes
  motionPreset?: StudioMotionPreset;
  keyframes: StudioKeyframe[];
}

export interface StudioProjectDraft {
  id: string;
  name: string;
  category: TemplateCategory;
  subcategory: string;
  description: string;
  creatorName: string;
  visibility: 'private' | 'public';
  aspectRatio: AspectRatio;
  duration: number;
  bpm: number;
  beatSync: boolean;
  gradientFrom: string;
  gradientTo: string;
  accentColor: string;
  lut: LutPreset;
  transition: TransitionType;
  transitionDuration: number;
  speedMode: SpeedMode;
  speedFactor: number;
  musicLanguage: string;
  assignedMusicId: string;
  musicLabel: string;
  musicOffsetSec: number;
  musicVolume: number;
  musicFadeIn: number;
  musicFadeOut: number;
  customMusicUrl?: string;
  customMusicName?: string;
  customMusicExportAllowed?: boolean;
  musicLicensedConfirmed: boolean;
  effects: StudioEffectStack;
  layers: StudioLayer[];
  updatedAt: number;
}

export const DEFAULT_STUDIO_EFFECTS: StudioEffectStack = {
  glitch: 0,
  glow: 18,
  blur: 0,
  rgbSplit: 0,
  vhs: 0,
  filmGrain: 0,
  lightLeak: 10,
  cinematic: 25,
  vignette: 30,
  shake: 0,
  particles: 22,
  depth3D: 15,
};

export const FONT_CHOICES = [
  'Inter, system-ui, sans-serif',
  '"Montserrat", system-ui, sans-serif',
  'Georgia, serif',
  '"Impact", system-ui, sans-serif',
  '"Courier New", monospace',
  '"Trebuchet MS", sans-serif',
];

export const ASSET_STICKERS = [
  '🔥', '👑', '😎', '❤️', '💔', '⚡', '🎬', '💎', '🚀', '🎂',
  '💍', '🔱', '🚩', '✨', '💯', '🎵', '🎉', '🌟', '🎮', '✈️',
];

export const AI_EXAMPLE_PROMPTS = [
  'एक Bhojpuri Rangdari Style Cinematic Template बनाओ',
  'Hindi Romantic Love Story Slow Motion with Golden Hour',
  'Punjabi Attitude Bass Drop Beat Sync Reel',
  '3D Neon Gaming Montage with Glitch & Fast Zoom',
  'Grand Wedding Invitation Golden Luxury Slideshow',
  'Happy Birthday Celebration Party Confetti Template',
];

export const TEMPLATE_STYLE_PRESETS_20: Array<{
  id: string;
  label: string;
  category: TemplateCategory;
  ratio: AspectRatio;
  bpm: number;
  lang: string;
  from: string;
  to: string;
  accent: string;
  lut: LutPreset;
  transition: TransitionType;
  motion: StudioMotionPreset;
  speedMode: SpeedMode;
  headline: string;
  subtitle: string;
  sticker: string;
}> = [
  { id: 'trending_reels', label: 'Trending Reels', category: 'Social Media Center', ratio: '9:16', bpm: 128, lang: 'Hindi', from: '#1e1b4b', to: '#09090b', accent: '#38bdf8', lut: 'teal_orange', transition: 'zoom_in', motion: 'zoom_in', speedMode: 'speed_ramp', headline: 'TRENDING NOW', subtitle: 'Beat-Sync Viral Reel', sticker: '🔥' },
  { id: 'instagram', label: 'Instagram Reels', category: 'Social Media Center', ratio: '9:16', bpm: 122, lang: 'English', from: '#4a044e', to: '#0f172a', accent: '#f472b6', lut: 'moody_violet', transition: 'flash_white', motion: 'bounce', speedMode: 'normal', headline: 'IG VIBE EDIT', subtitle: 'Smooth Flash Cuts', sticker: '✨' },
  { id: 'yt_shorts', label: 'YouTube Shorts', category: 'Social Media Center', ratio: '9:16', bpm: 126, lang: 'English', from: '#450a0a', to: '#090d16', accent: '#ef4444', lut: 'film_2383', transition: 'slide_left', motion: 'pan_right', speedMode: 'normal', headline: 'WATCH TILL END', subtitle: '60s Hook Style', sticker: '🚀' },
  { id: 'cinematic', label: 'Cinematic Film', category: 'Video Editing', ratio: '16:9', bpm: 90, lang: 'Hindi', from: '#0c1220', to: '#03050a', accent: '#f59e0b', lut: 'film_2383', transition: 'cross_dissolve', motion: 'parallax', speedMode: 'slowmo', headline: 'CINEMA SCOPE', subtitle: 'IMAX 4K Visuals', sticker: '🎬' },
  { id: 'bhojpuri', label: 'Bhojpuri Rangdari', category: 'Video Editing', ratio: '9:16', bpm: 100, lang: 'Bhojpuri', from: '#450a0a', to: '#09090b', accent: '#f97316', lut: 'teal_orange', transition: 'flash_white', motion: 'shake', speedMode: 'speed_ramp', headline: 'भौकाल टाइट बा', subtitle: 'रॉयल रंगदारी एंट्री', sticker: '👑' },
  { id: 'hindi_song', label: 'Hindi Song Edit', category: 'Video Editing', ratio: '9:16', bpm: 84, lang: 'Hindi', from: '#4c0519', to: '#111827', accent: '#fb7185', lut: 'golden_hour', transition: 'cross_dissolve', motion: 'zoom_in', speedMode: 'slowmo', headline: 'दिल की बात', subtitle: 'Romantic Melody', sticker: '❤️' },
  { id: 'punjabi', label: 'Punjabi Swag', category: 'Video Editing', ratio: '9:16', bpm: 118, lang: 'Punjabi', from: '#1c1917', to: '#09090b', accent: '#eab308', lut: 'teal_orange', transition: 'zoom_in', motion: 'tilt_3d', speedMode: 'speed_ramp', headline: 'JATT ATTITUDE', subtitle: 'Heavy Bass Drop', sticker: '😎' },
  { id: 'tamil', label: 'Tamil Mass', category: 'Video Editing', ratio: '9:16', bpm: 132, lang: 'Tamil', from: '#172554', to: '#020617', accent: '#22d3ee', lut: 'cyber_cobalt', transition: 'flash_white', motion: 'shake', speedMode: 'speed_ramp', headline: 'MASS ENTRY', subtitle: 'Kollywood Beat Cut', sticker: '⚡' },
  { id: 'english_song', label: 'English Pop/EDM', category: 'Video Editing', ratio: '16:9', bpm: 128, lang: 'English', from: '#0f172a', to: '#1e1b4b', accent: '#00e5ff', lut: 'cyber_cobalt', transition: 'wipe', motion: 'orbit_3d', speedMode: 'normal', headline: 'MIDNIGHT PULSE', subtitle: 'EDM Sync Cut', sticker: '🎵' },
  { id: 'birthday', label: 'Birthday Special', category: 'Photo Editing', ratio: '9:16', bpm: 116, lang: 'Hindi', from: '#3b0764', to: '#1e1b4b', accent: '#facc15', lut: 'golden_hour', transition: 'fade', motion: 'bounce', speedMode: 'normal', headline: 'HAPPY BIRTHDAY', subtitle: 'Best Wishes Forever', sticker: '🎂' },
  { id: 'wedding', label: 'Wedding Luxury', category: 'Video Editing', ratio: '16:9', bpm: 82, lang: 'Hindi', from: '#3f2205', to: '#120b03', accent: '#fbbf24', lut: 'golden_hour', transition: 'cross_dissolve', motion: 'pan_left', speedMode: 'slowmo', headline: 'FOREVER TOGETHER', subtitle: 'Save The Date', sticker: '💍' },
  { id: 'attitude', label: 'Attitude Status', category: 'Video Editing', ratio: '9:16', bpm: 96, lang: 'Haryanvi', from: '#18181b', to: '#000000', accent: '#ef4444', lut: 'noir_contrast', transition: 'zoom_in', motion: 'tilt_3d', speedMode: 'slowmo', headline: 'MY RULES', subtitle: 'No Fear Status', sticker: '😎' },
  { id: 'gaming', label: 'Gaming Montage', category: 'Video Editing', ratio: '16:9', bpm: 140, lang: 'English', from: '#022c22', to: '#04070d', accent: '#10b981', lut: 'cyber_cobalt', transition: 'flash_white', motion: 'shake', speedMode: 'speed_ramp', headline: 'CLUTCH GOD', subtitle: 'Headshot Sync', sticker: '🎮' },
  { id: 'cartoon', label: 'Cartoon Pop', category: 'Graphic Design', ratio: '1:1', bpm: 120, lang: 'English', from: '#1d4ed8', to: '#581c87', accent: '#fde047', lut: 'none', transition: 'slide_left', motion: 'bounce', speedMode: 'normal', headline: 'TOON BLAST', subtitle: 'Fun Animated Look', sticker: '🌟' },
  { id: 'travel', label: 'Travel Vlog', category: 'Video Editing', ratio: '16:9', bpm: 112, lang: 'English', from: '#083344', to: '#020617', accent: '#2dd4bf', lut: 'teal_orange', transition: 'wipe', motion: 'parallax', speedMode: 'normal', headline: 'EXPLORE MORE', subtitle: 'Cinematic Journey', sticker: '✈️' },
  { id: 'love_story', label: 'Love Story', category: 'Photo Editing', ratio: '9:16', bpm: 78, lang: 'Hindi', from: '#500724', to: '#110614', accent: '#f43f5e', lut: 'golden_hour', transition: 'cross_dissolve', motion: 'zoom_out', speedMode: 'slowmo', headline: 'OUR LOVE STORY', subtitle: 'Always & Forever', sticker: '❤️' },
  { id: 'status', label: 'WhatsApp Status', category: 'Social Media Center', ratio: '9:16', bpm: 92, lang: 'Hindi', from: '#0f172a', to: '#020617', accent: '#a78bfa', lut: 'moody_violet', transition: 'fade', motion: 'pan_up', speedMode: 'normal', headline: 'SPECIAL STATUS', subtitle: 'Daily Mood Edit', sticker: '💯' },
  { id: 'slideshow', label: 'Photo Slideshow', category: 'Photo Editing', ratio: '1:1', bpm: 100, lang: 'Hindi', from: '#1e293b', to: '#0f172a', accent: '#38bdf8', lut: 'film_2383', transition: 'cross_dissolve', motion: 'pan_right', speedMode: 'normal', headline: 'SWEET MEMORIES', subtitle: 'Multi-Photo Album', sticker: '💎' },
  { id: 'studio_3d', label: '3D Motion Edit', category: 'Video Editing', ratio: '9:16', bpm: 124, lang: 'English', from: '#172554', to: '#09090b', accent: '#818cf8', lut: 'cyber_cobalt', transition: 'zoom_in', motion: 'orbit_3d', speedMode: 'speed_ramp', headline: '3D DEPTH FX', subtitle: 'Perspective Camera', sticker: '💎' },
  { id: 'intro_outro', label: 'Cinema Intro/Outro', category: 'Text & Typography', ratio: '16:9', bpm: 98, lang: 'English', from: '#09090b', to: '#1f2937', accent: '#f59e0b', lut: 'bleach_bypass', transition: 'fade', motion: 'zoom_in', speedMode: 'normal', headline: 'VISION STUDIO', subtitle: 'Subscribe & Follow', sticker: '🎬' },
];

export function createDefaultStudioDraft(creatorName = 'Creator'): StudioProjectDraft {
  const baseDur = 12;
  return {
    id: `pro_tpl_${Date.now()}`,
    name: 'Untitled Pro Template',
    category: 'Video Editing',
    subcategory: 'Cinematic Reel',
    description: 'Created in PRO TEMPLATE STUDIO',
    creatorName,
    visibility: 'private',
    aspectRatio: '9:16',
    duration: baseDur,
    bpm: 118,
    beatSync: true,
    gradientFrom: '#1e1b4b',
    gradientTo: '#09090b',
    accentColor: '#38bdf8',
    lut: 'teal_orange',
    transition: 'zoom_in',
    transitionDuration: 0.45,
    speedMode: 'normal',
    speedFactor: 1,
    musicLanguage: 'Bhojpuri',
    assignedMusicId: 'w-bhf-13',
    musicLabel: 'Authorized Studio Beat',
    musicOffsetSec: 0,
    musicVolume: 0.85,
    musicFadeIn: 0.4,
    musicFadeOut: 1.0,
    customMusicExportAllowed: true,
    musicLicensedConfirmed: true,
    effects: { ...DEFAULT_STUDIO_EFFECTS },
    layers: [
      {
        id: 'lyr_bg_1',
        type: 'shape',
        name: 'Cinematic Frame',
        startTime: 0,
        duration: baseDur,
        zIndex: 1,
        shapeKind: 'frame',
        color: '#38bdf8',
        motionPreset: 'parallax',
        keyframes: [],
      },
      {
        id: 'lyr_txt_1',
        type: 'text',
        name: 'Main Headline',
        startTime: 0.3,
        duration: baseDur - 0.6,
        zIndex: 4,
        text: 'YOUR EPIC TITLE',
        fontFamily: FONT_CHOICES[1],
        fontSize: 54,
        color: '#ffffff',
        accentColor: '#38bdf8',
        strokeColor: '#000000',
        strokeWidth: 3,
        letterTracking: 2,
        shadow3D: true,
        neonGlow: true,
        gradientText: false,
        textTemplate: 'title_card',
        textAnimation: 'pop',
        motionPreset: 'none',
        keyframes: [
          { id: 'kf_1', timeOffset: 0, x: 0, y: 8, scale: 0.75, rotation: 0, opacity: 0, speed: 1, volume: 1, easing: 'easeOut' },
          { id: 'kf_2', timeOffset: 0.8, x: 0, y: 0, scale: 1.0, rotation: 0, opacity: 1, speed: 1, volume: 1, easing: 'easeInOut' },
        ],
      },
      {
        id: 'lyr_txt_2',
        type: 'text',
        name: 'Subtitle Line',
        startTime: 0.8,
        duration: baseDur - 1.2,
        zIndex: 5,
        text: 'Created in PRO TEMPLATE STUDIO',
        fontFamily: FONT_CHOICES[0],
        fontSize: 22,
        color: '#e2e8f0',
        accentColor: '#38bdf8',
        textTemplate: 'lower_third',
        textAnimation: 'slide_up',
        motionPreset: 'none',
        keyframes: [],
      },
      {
        id: 'lyr_stk_1',
        type: 'sticker',
        name: 'Accent Sticker',
        startTime: 0.2,
        duration: baseDur - 0.4,
        zIndex: 6,
        text: '🔥',
        fontSize: 48,
        motionPreset: 'bounce',
        keyframes: [
          { id: 'kf_s1', timeOffset: 0, x: 0, y: -22, scale: 0.9, rotation: -6, opacity: 1, speed: 1, volume: 1, easing: 'easeInOut' },
          { id: 'kf_s2', timeOffset: 3, x: 0, y: -25, scale: 1.1, rotation: 6, opacity: 1, speed: 1, volume: 1, easing: 'easeInOut' },
        ],
      },
    ],
    updatedAt: Date.now(),
  };
}

function applyEasing(t: number, easing: EasingType): number {
  const x = Math.max(0, Math.min(1, t));
  switch (easing) {
    case 'easeIn':
      return x * x;
    case 'easeOut':
      return 1 - (1 - x) * (1 - x);
    case 'easeInOut':
      return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
    case 'bounce': {
      const n1 = 7.5625;
      const d1 = 2.75;
      if (x < 1 / d1) return n1 * x * x;
      if (x < 2 / d1) return n1 * (x - 1.5 / d1) * (x - 1.5 / d1) + 0.75;
      if (x < 2.5 / d1) return n1 * (x - 2.25 / d1) * (x - 2.25 / d1) + 0.9375;
      return n1 * (x - 2.625 / d1) * (x - 2.625 / d1) + 0.984375;
    }
    default:
      return x;
  }
}

export function evaluateKeyframes(
  layer: StudioLayer,
  localTime: number
): { x: number; y: number; scale: number; rotation: number; opacity: number; speed: number; volume: number } {
  const def = { x: 0, y: 0, scale: 1, rotation: 0, opacity: 1, speed: 1, volume: layer.volume ?? 1 };
  const kfs = [...(layer.keyframes || [])].sort((a, b) => a.timeOffset - b.timeOffset);
  if (kfs.length === 0) return def;
  if (localTime <= kfs[0].timeOffset) return kfs[0];
  if (localTime >= kfs[kfs.length - 1].timeOffset) return kfs[kfs.length - 1];

  for (let i = 0; i < kfs.length - 1; i += 1) {
    const a = kfs[i];
    const b = kfs[i + 1];
    if (localTime >= a.timeOffset && localTime <= b.timeOffset) {
      const span = Math.max(0.001, b.timeOffset - a.timeOffset);
      const p = applyEasing((localTime - a.timeOffset) / span, b.easing || 'linear');
      return {
        x: a.x + (b.x - a.x) * p,
        y: a.y + (b.y - a.y) * p,
        scale: a.scale + (b.scale - a.scale) * p,
        rotation: a.rotation + (b.rotation - a.rotation) * p,
        opacity: a.opacity + (b.opacity - a.opacity) * p,
        speed: a.speed + (b.speed - a.speed) * p,
        volume: a.volume + (b.volume - a.volume) * p,
      };
    }
  }
  return def;
}

function getLutCss(lut: LutPreset): string {
  switch (lut) {
    case 'teal_orange':
      return 'contrast(1.12) saturate(1.22) sepia(0.08)';
    case 'film_2383':
      return 'contrast(1.16) saturate(0.95) brightness(0.98)';
    case 'moody_violet':
      return 'contrast(1.15) saturate(1.1) hue-rotate(-14deg)';
    case 'golden_hour':
      return 'brightness(1.06) contrast(1.06) saturate(1.25) sepia(0.22)';
    case 'noir_contrast':
      return 'grayscale(1) contrast(1.38) brightness(0.96)';
    case 'cyber_cobalt':
      return 'contrast(1.22) saturate(1.38) hue-rotate(10deg)';
    case 'bleach_bypass':
      return 'contrast(1.32) saturate(0.55) brightness(1.02)';
    default:
      return '';
  }
}

function computeMotionOffset(
  preset: StudioMotionPreset | undefined,
  localTime: number,
  dur: number,
  beatPulse: number
): { tx: number; ty: number; scale: number; rot: number; skewX: number } {
  const p = Math.max(0, Math.min(1, localTime / Math.max(0.5, dur)));
  switch (preset) {
    case 'zoom_in':
      return { tx: 0, ty: 0, scale: 1 + p * 0.22 + beatPulse * 0.04, rot: 0, skewX: 0 };
    case 'zoom_out':
      return { tx: 0, ty: 0, scale: 1.24 - p * 0.24 + beatPulse * 0.03, rot: 0, skewX: 0 };
    case 'pan_left':
      return { tx: (0.5 - p) * 14, ty: 0, scale: 1.16, rot: 0, skewX: 0 };
    case 'pan_right':
      return { tx: (p - 0.5) * 14, ty: 0, scale: 1.16, rot: 0, skewX: 0 };
    case 'pan_up':
      return { tx: 0, ty: (0.5 - p) * 12, scale: 1.16, rot: 0, skewX: 0 };
    case 'pan_down':
      return { tx: 0, ty: (p - 0.5) * 12, scale: 1.16, rot: 0, skewX: 0 };
    case 'rotate':
      return { tx: 0, ty: 0, scale: 1.04, rot: Math.sin(localTime * 1.1) * 10, skewX: 0 };
    case 'shake':
      return {
        tx: Math.sin(localTime * 36) * (1.2 + beatPulse * 2.4),
        ty: Math.cos(localTime * 31) * (0.9 + beatPulse * 1.8),
        scale: 1.08 + beatPulse * 0.05,
        rot: Math.sin(localTime * 22) * beatPulse * 1.5,
        skewX: 0,
      };
    case 'bounce':
      return { tx: 0, ty: -Math.abs(Math.sin(localTime * 3.8)) * 3.5, scale: 1 + beatPulse * 0.08, rot: 0, skewX: 0 };
    case 'parallax':
      return { tx: Math.sin(localTime * 0.9) * 6, ty: Math.cos(localTime * 0.7) * 4, scale: 1.12, rot: Math.sin(localTime * 0.5) * 1.5, skewX: 0 };
    case 'tilt_3d':
      return { tx: 0, ty: 0, scale: 1.06 + beatPulse * 0.04, rot: Math.sin(localTime * 1.2) * 3, skewX: Math.sin(localTime * 1.4) * 0.14 };
    case 'orbit_3d':
      return { tx: Math.sin(localTime * 1.1) * 5, ty: Math.cos(localTime * 1.1) * 3, scale: 1.1 + beatPulse * 0.06, rot: Math.sin(localTime * 1.1) * 4, skewX: Math.cos(localTime * 1.1) * 0.18 };
    default:
      return { tx: 0, ty: 0, scale: 1 + beatPulse * 0.02, rot: 0, skewX: 0 };
  }
}

export function generateBeatMarkers(duration: number, bpm: number): number[] {
  const step = 60 / Math.max(60, Math.min(200, bpm));
  const out: number[] = [];
  for (let t = 0; t <= duration; t += step) {
    out.push(Number(t.toFixed(2)));
  }
  return out;
}

export async function extractAudioWaveform(url: string, bars = 80): Promise<number[]> {
  try {
    const resp = await fetch(url);
    if (!resp.ok) return [];
    const arr = await resp.arrayBuffer();
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return [];
    const ctx = new AudioCtx();
    const decoded = await ctx.decodeAudioData(arr);
    const data = decoded.getChannelData(0);
    const blockSize = Math.max(1, Math.floor(data.length / bars));
    const peaks: number[] = [];
    for (let i = 0; i < bars; i += 1) {
      let sum = 0;
      const start = i * blockSize;
      for (let j = 0; j < blockSize; j += 1) {
        sum += Math.abs(data[start + j] || 0);
      }
      peaks.push(Math.min(1, (sum / blockSize) * 3.2));
    }
    ctx.close().catch(() => {});
    return peaks;
  } catch {
    return [];
  }
}

export function renderProStudioFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  project: StudioProjectDraft,
  time: number,
  mediaMap: Map<string, HTMLImageElement | HTMLVideoElement>
): void {
  const beatDur = 60 / Math.max(60, project.bpm || 118);
  const beatPhase = (time / beatDur) % 1;
  const beatPulse = project.beatSync ? Math.pow(Math.max(0, 1 - beatPhase * 3.2), 2) : 0;
  const fx = project.effects;

  // Global shake offset
  const gShakeX = fx.shake > 0 ? Math.sin(time * 41) * (fx.shake / 100) * 14 * (0.4 + beatPulse) : 0;
  const gShakeY = fx.shake > 0 ? Math.cos(time * 37) * (fx.shake / 100) * 10 * (0.4 + beatPulse) : 0;

  ctx.save();
  ctx.clearRect(0, 0, w, h);

  // Background gradient
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, project.gradientFrom || '#1e1b4b');
  grad.addColorStop(1, project.gradientTo || '#09090b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Ambient 3D depth rings
  if (fx.depth3D > 5) {
    ctx.save();
    ctx.translate(w / 2 + gShakeX, h / 2 + gShakeY);
    ctx.strokeStyle = `${project.accentColor}33`;
    ctx.lineWidth = Math.max(1.5, w * 0.003);
    for (let i = 0; i < 3; i += 1) {
      const r = ((Math.min(w, h) * (0.18 + i * 0.14)) * (1 + Math.sin(time * 1.4 + i) * 0.08 + beatPulse * 0.05));
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.15, r * 0.85, Math.sin(time * 0.5 + i) * 0.25, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Active layers sorted by zIndex
  const activeLayers = [...project.layers]
    .filter((l) => !l.hidden && l.type !== 'audio' && time >= l.startTime && time <= l.startTime + l.duration)
    .sort((a, b) => a.zIndex - b.zIndex);

  const lutCss = getLutCss(project.lut);

  for (const layer of activeLayers) {
    const localTime = time - layer.startTime;
    const kf = evaluateKeyframes(layer, localTime);
    const mot = computeMotionOffset(layer.motionPreset, localTime, layer.duration, beatPulse);

    // Transition envelope (entry/exit)
    const trDur = Math.max(0.15, Math.min(2.0, project.transitionDuration || 0.45));
    const entryP = Math.min(1, localTime / trDur);
    const exitP = Math.min(1, (layer.duration - localTime) / trDur);
    let trAlpha = 1;
    let trSlideX = 0;
    let trScale = 1;
    if (project.transition === 'fade' || project.transition === 'cross_dissolve') {
      trAlpha = Math.min(entryP, exitP);
    } else if (project.transition === 'slide_left' && entryP < 1) {
      trSlideX = (1 - entryP) * w * 0.5;
    } else if (project.transition === 'zoom_in' && entryP < 1) {
      trScale = 0.72 + entryP * 0.28;
    }

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, kf.opacity * trAlpha));
    const cx = w / 2 + ((kf.x + mot.tx) / 100) * w + trSlideX + gShakeX;
    const cy = h / 2 + ((kf.y + mot.ty) / 100) * h + gShakeY;
    ctx.translate(cx, cy);
    ctx.rotate(((kf.rotation + mot.rot) * Math.PI) / 180);
    if (Math.abs(mot.skewX) > 0.001) {
      ctx.transform(1, 0, mot.skewX, 1, 0, 0);
    }
    const sx = kf.scale * mot.scale * trScale * (layer.flipX ? -1 : 1);
    const sy = kf.scale * mot.scale * trScale * (layer.flipY ? -1 : 1);
    ctx.scale(sx, sy);

    const filterParts: string[] = [];
    if (lutCss) filterParts.push(lutCss);
    if (layer.brightness !== undefined && layer.brightness !== 100) filterParts.push(`brightness(${layer.brightness}%)`);
    if (layer.contrast !== undefined && layer.contrast !== 100) filterParts.push(`contrast(${layer.contrast}%)`);
    if (layer.saturation !== undefined && layer.saturation !== 100) filterParts.push(`saturate(${layer.saturation}%)`);
    if (fx.blur > 0) filterParts.push(`blur(${(fx.blur / 100) * 6}px)`);
    if (filterParts.length > 0) ctx.filter = filterParts.join(' ');

    if (layer.type === 'video' || layer.type === 'image' || layer.type === 'overlay') {
      const el = mediaMap.get(layer.id);
      if (el) {
        const mw = el instanceof HTMLVideoElement ? el.videoWidth : el.naturalWidth;
        const mh = el instanceof HTMLVideoElement ? el.videoHeight : el.naturalHeight;
        if (mw > 0 && mh > 0) {
          // Optional mask
          if (layer.maskShape && layer.maskShape !== 'none') {
            ctx.beginPath();
            if (layer.maskShape === 'circle') {
              ctx.arc(0, 0, Math.min(w, h) * 0.42, 0, Math.PI * 2);
            } else if (layer.maskShape === 'rounded') {
              const rx = w * 0.44;
              const ry = h * 0.44;
              ctx.roundRect(-rx, -ry, rx * 2, ry * 2, 28);
            } else if (layer.maskShape === 'split_left') {
              ctx.rect(-w / 2, -h / 2, w / 2, h);
            } else if (layer.maskShape === 'split_right') {
              ctx.rect(0, -h / 2, w / 2, h);
            } else if (layer.maskShape === 'cinema_bar') {
              ctx.rect(-w / 2, -h * 0.36, w, h * 0.72);
            }
            ctx.clip();
          }
          const zoom = layer.cropZoom ?? 1;
          const coverScale = Math.max(w / mw, h / mh) * zoom;
          const dw = mw * coverScale;
          const dh = mh * coverScale;
          try {
            ctx.drawImage(el, -dw / 2, -dh / 2, dw, dh);
          } catch {
            // frame not decoded yet
          }
          // Subtle color temperature wash
          if (layer.temperature && Math.abs(layer.temperature) > 3) {
            ctx.fillStyle = layer.temperature > 0
              ? `rgba(255,160,60,${Math.min(0.28, layer.temperature / 250)})`
              : `rgba(80,170,255,${Math.min(0.28, Math.abs(layer.temperature) / 250)})`;
            ctx.fillRect(-w / 2, -h / 2, w, h);
          }
        }
      }
    } else if (layer.type === 'shape') {
      const col = layer.color || project.accentColor;
      if (layer.shapeKind === 'frame') {
        ctx.strokeStyle = col;
        ctx.lineWidth = Math.max(3, w * 0.008);
        ctx.strokeRect(-w * 0.44, -h * 0.44, w * 0.88, h * 0.88);
      } else if (layer.shapeKind === 'circle') {
        ctx.strokeStyle = col;
        ctx.lineWidth = Math.max(4, w * 0.01);
        ctx.beginPath();
        ctx.arc(0, 0, Math.min(w, h) * 0.25, 0, Math.PI * 2);
        ctx.stroke();
      } else if (layer.shapeKind === 'lower_bar') {
        ctx.fillStyle = `${col}cc`;
        ctx.fillRect(-w * 0.42, h * 0.28, w * 0.84, Math.max(10, h * 0.025));
      } else {
        ctx.fillStyle = `${col}33`;
        ctx.fillRect(-w * 0.35, -h * 0.14, w * 0.7, h * 0.28);
      }
    } else if (layer.type === 'sticker') {
      const sizePx = Math.round(((layer.fontSize ?? 48) / 360) * Math.min(w, h));
      ctx.font = `${sizePx}px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(layer.text || '🔥', 0, 0);
    } else if (layer.type === 'text') {
      ctx.filter = 'none';
      const rawText = layer.text || '';
      const anim = layer.textAnimation || 'none';
      let shown = rawText;
      if (anim === 'typewriter') {
        const count = Math.max(1, Math.floor(Math.min(1, localTime / Math.max(0.8, layer.duration * 0.45)) * rawText.length));
        shown = rawText.slice(0, count);
      }
      const sizePx = Math.round(((layer.fontSize ?? 44) / 380) * Math.min(w, h));
      ctx.font = `800 ${sizePx}px ${layer.fontFamily || FONT_CHOICES[0]}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const yBase = layer.textTemplate === 'lower_third' ? h * 0.22 : layer.textTemplate === 'cinema_sub' ? h * 0.3 : 0;
      const metrics = ctx.measureText(shown || ' ');
      const padX = sizePx * 0.45;
      const boxW = Math.min(w * 0.9, metrics.width + padX * 2);
      const boxH = sizePx * 1.45;

      if (layer.textTemplate === 'title_card' || layer.textTemplate === 'lower_third' || layer.textTemplate === 'karaoke_bar') {
        ctx.fillStyle = 'rgba(7,9,18,0.68)';
        ctx.beginPath();
        ctx.roundRect(-boxW / 2, yBase - boxH / 2, boxW, boxH, Math.max(8, sizePx * 0.22));
        ctx.fill();
        ctx.strokeStyle = layer.accentColor || project.accentColor;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      if (layer.neonGlow || fx.glow > 20 || layer.textTemplate === 'neon_hook') {
        ctx.shadowColor = layer.accentColor || project.accentColor;
        ctx.shadowBlur = Math.max(14, (fx.glow / 100) * 36);
      }
      if (layer.shadow3D) {
        ctx.fillStyle = 'rgba(0,0,0,0.85)';
        ctx.fillText(shown, 3, yBase + 4);
      }
      if ((layer.strokeWidth ?? 0) > 0) {
        ctx.strokeStyle = layer.strokeColor || '#000000';
        ctx.lineWidth = layer.strokeWidth || 2;
        ctx.strokeText(shown, 0, yBase);
      }
      if (layer.gradientText) {
        const tg = ctx.createLinearGradient(-boxW / 2, yBase, boxW / 2, yBase);
        tg.addColorStop(0, layer.color || '#ffffff');
        tg.addColorStop(1, layer.accentColor || project.accentColor);
        ctx.fillStyle = tg;
      } else {
        ctx.fillStyle = layer.color || '#ffffff';
      }
      ctx.fillText(shown, 0, yBase);
    }

    ctx.restore();
  }

  // ===== STACKED MULTI-EFFECTS OVERLAYS =====
  if (fx.particles > 8) {
    const count = Math.round((fx.particles / 100) * 28);
    ctx.save();
    ctx.fillStyle = `${project.accentColor}cc`;
    for (let i = 0; i < count; i += 1) {
      const px = ((i * 97 + time * (22 + (i % 5) * 9)) % (w + 40)) - 20;
      const py = ((i * 151 - time * (18 + (i % 4) * 7)) % (h + 40) + h + 40) % (h + 40) - 20;
      const pr = 1.5 + (i % 3) * 1.4 + beatPulse * 1.2;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  if (fx.lightLeak > 8) {
    const lg = ctx.createRadialGradient(
      w * (0.2 + 0.6 * Math.sin(time * 0.6) * 0.5 + 0.3),
      h * 0.15,
      10,
      w * 0.3,
      h * 0.2,
      Math.max(w, h) * 0.7
    );
    lg.addColorStop(0, `rgba(255,140,60,${(fx.lightLeak / 100) * 0.28})`);
    lg.addColorStop(1, 'rgba(255,140,60,0)');
    ctx.fillStyle = lg;
    ctx.fillRect(0, 0, w, h);
  }

  if (fx.vhs > 10) {
    ctx.fillStyle = `rgba(255,255,255,${(fx.vhs / 100) * 0.08})`;
    for (let y = 0; y < h; y += 6) {
      ctx.fillRect(0, y, w, 1);
    }
  }

  if ((fx.glitch > 15 || fx.rgbSplit > 15) && beatPulse > 0.35) {
    const sliceY = Math.floor(((Math.sin(time * 53) * 0.5 + 0.5) * h * 0.8));
    ctx.fillStyle = `rgba(0,255,255,${(Math.max(fx.glitch, fx.rgbSplit) / 100) * 0.22})`;
    ctx.fillRect(0, sliceY, w, 8);
    ctx.fillStyle = `rgba(255,0,100,${(Math.max(fx.glitch, fx.rgbSplit) / 100) * 0.2})`;
    ctx.fillRect(0, sliceY + 14, w, 6);
  }

  if (fx.filmGrain > 15) {
    ctx.fillStyle = `rgba(255,255,255,${(fx.filmGrain / 100) * 0.07})`;
    for (let i = 0; i < 45; i += 1) {
      const gx = (Math.sin(time * 91 + i * 17.3) * 0.5 + 0.5) * w;
      const gy = (Math.cos(time * 67 + i * 29.1) * 0.5 + 0.5) * h;
      ctx.fillRect(gx, gy, 2, 2);
    }
  }

  if (fx.vignette > 10) {
    const vg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.28, w / 2, h / 2, Math.max(w, h) * 0.72);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, `rgba(0,0,0,${(fx.vignette / 100) * 0.72})`);
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, w, h);
  }

  if (fx.cinematic > 20) {
    const barH = Math.round(h * 0.065 * (fx.cinematic / 100));
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, w, barH);
    ctx.fillRect(0, h - barH, w, barH);
  }

  if (project.transition === 'flash_white' && beatPulse > 0.78) {
    ctx.fillStyle = `rgba(255,255,255,${(beatPulse - 0.78) * 1.4})`;
    ctx.fillRect(0, 0, w, h);
  }

  ctx.restore();
}

export async function exportProStudioVideo(opts: {
  project: StudioProjectDraft;
  resolution: ExportResOption;
  onProgress?: (pct: number) => void;
  signal?: AbortSignal;
}): Promise<{ blob: Blob; url: string; fileName: string; width: number; height: number }> {
  const { project, resolution, onProgress, signal } = opts;
  const { width, height } = getExportDimensions(project.aspectRatio, resolution);
  const fps = 30;
  const safeDur = Math.max(2, Math.min(60, project.duration));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable.');

  const mediaMap = new Map<string, HTMLImageElement | HTMLVideoElement>();
  for (const lyr of project.layers) {
    if (!lyr.mediaUrl) continue;
    if (lyr.type === 'video') {
      const vid = document.createElement('video');
      vid.src = lyr.mediaUrl;
      vid.muted = true;
      vid.loop = true;
      vid.playsInline = true;
      await new Promise<void>((resolve) => {
        const t = window.setTimeout(resolve, 6000);
        vid.onloadedmetadata = () => {
          window.clearTimeout(t);
          resolve();
        };
        vid.onerror = () => {
          window.clearTimeout(t);
          resolve();
        };
      });
      vid.play().catch(() => {});
      mediaMap.set(lyr.id, vid);
    } else if (lyr.type === 'image' || lyr.type === 'overlay') {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      await new Promise<void>((resolve) => {
        img.onload = () => resolve();
        img.onerror = () => resolve();
        img.src = lyr.mediaUrl!;
      });
      mediaMap.set(lyr.id, img);
    }
  }

  const stream = canvas.captureStream(fps);
  let audioCtx: AudioContext | null = null;
  let audioSrc: AudioBufferSourceNode | null = null;
  let combinedStream = new MediaStream(stream.getVideoTracks());

  const audioUrl = project.customMusicUrl && project.customMusicExportAllowed
    ? project.customMusicUrl
    : resolveTrackAudioUrl(project.assignedMusicId);

  if (audioUrl) {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        audioCtx = new AudioCtx();
        const resp = await fetch(audioUrl);
        if (resp.ok) {
          const buf = await audioCtx.decodeAudioData(await resp.arrayBuffer());
          const dest = audioCtx.createMediaStreamDestination();
          const gain = audioCtx.createGain();
          const vol = Math.max(0, Math.min(1.5, project.musicVolume));
          gain.gain.setValueAtTime(0.001, audioCtx.currentTime);
          gain.gain.linearRampToValueAtTime(vol, audioCtx.currentTime + Math.max(0.05, project.musicFadeIn));
          if (project.musicFadeOut > 0.1 && safeDur > project.musicFadeOut + 0.3) {
            gain.gain.setValueAtTime(vol, audioCtx.currentTime + safeDur - project.musicFadeOut);
            gain.gain.linearRampToValueAtTime(0.001, audioCtx.currentTime + safeDur);
          }
          audioSrc = audioCtx.createBufferSource();
          audioSrc.buffer = buf;
          audioSrc.loop = true;
          audioSrc.connect(gain);
          gain.connect(dest);
          audioSrc.start(0, Math.max(0, Math.min(Math.max(0, buf.duration - 1), project.musicOffsetSec)));
          combinedStream = new MediaStream([
            ...stream.getVideoTracks(),
            ...dest.stream.getAudioTracks(),
          ]);
        }
      }
    } catch {
      // Fallback to video-only if audio decode fails
    }
  }

  const { mimeType, extension } = detectBestVideoRecorderMime();
  const bitrate = resolution === '4k' ? 18_000_000 : resolution === '2k' ? 12_000_000 : resolution === '1080p' ? 8_000_000 : 4_500_000;
  const recorder = mimeType
    ? new MediaRecorder(combinedStream, { mimeType, videoBitsPerSecond: bitrate })
    : new MediaRecorder(combinedStream, { videoBitsPerSecond: bitrate });

  const chunks: Blob[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  let aborted = false;
  let rafId = 0;

  const cleanup = () => {
    window.cancelAnimationFrame(rafId);
    try {
      audioSrc?.stop();
    } catch {
      // ignore
    }
    audioCtx?.close().catch(() => {});
    for (const el of mediaMap.values()) {
      if (el instanceof HTMLVideoElement) {
        el.pause();
        el.src = '';
      }
    }
  };

  if (signal) {
    signal.addEventListener('abort', () => {
      aborted = true;
      if (recorder.state !== 'inactive') {
        try {
          recorder.stop();
        } catch {
          cleanup();
        }
      }
    });
  }

  const done = new Promise<{ blob: Blob; url: string; fileName: string; width: number; height: number }>(
    (resolve, reject) => {
      recorder.onstop = () => {
        cleanup();
        if (aborted) {
          reject(new Error('Export cancelled.'));
          return;
        }
        const blob = new Blob(chunks, { type: mimeType || 'video/webm' });
        if (blob.size < 1000) {
          reject(new Error('Export produced an empty file. Try 720p or 1080p.'));
          return;
        }
        const safeName = project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'pro-template';
        resolve({
          blob,
          url: URL.createObjectURL(blob),
          fileName: `${safeName}-${resolution}.${extension}`,
          width,
          height,
        });
      };
      recorder.onerror = () => {
        cleanup();
        reject(new Error('Encoder failed. Try 1080p or 720p.'));
      };
    }
  );

  recorder.start(250);
  const t0 = performance.now();
  const loop = (now: number) => {
    if (aborted) return;
    const elapsed = (now - t0) / 1000;
    const clamped = Math.min(safeDur, elapsed);
    renderProStudioFrame(ctx, width, height, project, clamped, mediaMap);
    onProgress?.(Math.min(99, (clamped / safeDur) * 100));
    if (elapsed >= safeDur) {
      if (recorder.state !== 'inactive') recorder.stop();
      return;
    }
    rafId = window.requestAnimationFrame(loop);
  };
  rafId = window.requestAnimationFrame(loop);

  return done;
}

export function studioDraftToProEditorProject(draft: StudioProjectDraft): ProEditorProject {
  const tracks: TimelineTrack[] = [
    { id: 'trk_video', name: 'Video / Photo', type: 'video', muted: false, hidden: false, locked: false },
    { id: 'trk_overlay', name: 'Overlay / Sticker', type: 'overlay', muted: false, hidden: false, locked: false },
    { id: 'trk_text', name: 'Text Layers', type: 'text', muted: false, hidden: false, locked: false },
    { id: 'trk_audio', name: 'Audio / Music', type: 'audio', muted: false, hidden: false, locked: false },
  ];

  const clips: TimelineClip[] = draft.layers.map((lyr) => {
    const trackId = lyr.type === 'text'
      ? 'trk_text'
      : lyr.type === 'sticker' || lyr.type === 'shape' || lyr.type === 'overlay'
      ? 'trk_overlay'
      : lyr.type === 'audio'
      ? 'trk_audio'
      : 'trk_video';

    return {
      id: makeId('clip'),
      trackId,
      type: lyr.type === 'sticker' ? 'text' : lyr.type === 'shape' || lyr.type === 'overlay' ? 'color' : lyr.type,
      name: lyr.name,
      startTime: lyr.startTime,
      duration: lyr.duration,
      inPoint: 0,
      outPoint: lyr.duration,
      speed: draft.speedFactor || 1,
      sourceDuration: lyr.duration,
      sourceUrl: lyr.mediaUrl,
      colorFill: draft.gradientFrom,
      colorAccent: draft.accentColor,
      colorGrade: {
        ...DEFAULT_COLOR_GRADE,
        brightness: lyr.brightness ?? 100,
        contrast: lyr.contrast ?? 100,
        saturation: lyr.saturation ?? 100,
        temperature: lyr.temperature ?? 0,
        lut: draft.lut,
      },
      effects: {
        ...DEFAULT_EFFECTS,
        cinematic: draft.effects.cinematic,
        glitch: draft.effects.glitch,
        rgbSplit: draft.effects.rgbSplit,
        vhs: draft.effects.vhs,
        filmGrain: draft.effects.filmGrain,
        glow: draft.effects.glow,
        blur: Math.round((draft.effects.blur / 100) * 12),
        lightLeak: draft.effects.lightLeak,
        vignette: draft.effects.vignette,
      },
      transition: draft.transition,
      transitionDuration: draft.transitionDuration,
      chromaKey: {
        ...DEFAULT_CHROMA,
        enabled: Boolean(lyr.chromaEnabled),
        color: lyr.chromaColor || '#00ff00',
        tolerance: lyr.chromaTolerance ?? 70,
      },
      textStyle: lyr.type === 'text' || lyr.type === 'sticker'
        ? {
            text: lyr.text || '',
            fontFamily: lyr.fontFamily || FONT_CHOICES[0],
            fontSize: lyr.fontSize || 44,
            color: lyr.color || '#ffffff',
            accentColor: lyr.accentColor || draft.accentColor,
            strokeColor: lyr.strokeColor || '#000000',
            strokeWidth: lyr.strokeWidth || 0,
            shadow3D: Boolean(lyr.shadow3D),
            animation: lyr.textAnimation || 'pop',
            template: lyr.textTemplate || 'title_card',
            align: 'center',
          }
        : undefined,
      audio: {
        ...DEFAULT_AUDIO,
        volume: lyr.volume ?? draft.musicVolume,
        fadeIn: lyr.fadeIn ?? draft.musicFadeIn,
        fadeOut: lyr.fadeOut ?? draft.musicFadeOut,
      },
      keyframes: (lyr.keyframes || []).map((k) => ({
        id: k.id,
        timeOffset: k.timeOffset,
        x: k.x,
        y: k.y,
        scale: k.scale,
        rotation: k.rotation,
        opacity: k.opacity,
        easing: k.easing,
      })),
      fitMode: 'cover',
      flipX: lyr.flipX,
      flipY: lyr.flipY,
      cropZoom: lyr.cropZoom,
      maskShape: lyr.maskShape,
    };
  });

  return {
    id: draft.id,
    name: draft.name,
    updatedAt: new Date(draft.updatedAt).toISOString(),
    aspectRatio: draft.aspectRatio,
    fps: 30,
    tracks,
    clips,
    beatMarkers: generateBeatMarkers(draft.duration, draft.bpm),
    sceneMarkers: [],
  };
}

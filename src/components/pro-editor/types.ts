export type TrackType = 'video' | 'overlay' | 'text' | 'audio';

export type EasingType = 'linear' | 'easeIn' | 'easeOut' | 'easeInOut' | 'bounce';

export type TransitionType =
  | 'none'
  | 'fade'
  | 'cross_dissolve'
  | 'slide_left'
  | 'zoom_in'
  | 'wipe'
  | 'flash_white';

export type LutPreset =
  | 'none'
  | 'teal_orange'
  | 'film_2383'
  | 'moody_violet'
  | 'golden_hour'
  | 'noir_contrast'
  | 'cyber_cobalt'
  | 'bleach_bypass';

export type TextAnimation = 'none' | 'fade' | 'pop' | 'slide_up' | 'typewriter' | 'karaoke';

export type TextTemplate =
  | 'none'
  | 'title_card'
  | 'lower_third'
  | 'cinema_sub'
  | 'neon_hook'
  | 'karaoke_bar';

export interface Keyframe {
  id: string;
  timeOffset: number; // seconds relative to clip start
  x: number; // offset px relative to center (-1000..1000 normalized %)
  y: number; // offset %
  scale: number; // 0.1..4
  rotation: number; // degrees
  opacity: number; // 0..1
  easing: EasingType;
}

export interface ColorGrade {
  brightness: number; // 0..200 (default 100)
  contrast: number; // 0..200 (default 100)
  saturation: number; // 0..220 (default 100)
  exposure: number; // -100..100
  temperature: number; // -100..100
  tint: number; // -100..100
  highlights: number; // -100..100
  shadows: number; // -100..100
  curveLift: number; // -50..50
  curveGamma: number; // -50..50
  curveGain: number; // -50..50
  lut: LutPreset;
}

export interface VideoEffects {
  cinematic: number; // 0..100
  glitch: number; // 0..100
  motionBlur: number; // 0..100
  rgbSplit: number; // 0..100
  vhs: number; // 0..100
  filmGrain: number; // 0..100
  glow: number; // 0..100
  blur: number; // 0..20 px
  lightLeak: number; // 0..100
  vignette: number; // 0..100
}

export interface TextStyle {
  text: string;
  fontFamily: string;
  fontSize: number; // base px on 1080p reference
  color: string;
  accentColor: string;
  strokeColor: string;
  strokeWidth: number;
  shadow3D: boolean;
  animation: TextAnimation;
  template: TextTemplate;
  align: 'left' | 'center' | 'right';
}

export interface AudioSettings {
  volume: number; // 0..2
  fadeIn: number; // seconds
  fadeOut: number; // seconds
  eqLow: number; // -12..12 dB
  eqMid: number; // -12..12 dB
  eqHigh: number; // -12..12 dB
  voiceEnhance: boolean;
  noiseReduction: boolean;
}

export interface ChromaKeySettings {
  enabled: boolean;
  color: string;
  tolerance: number; // 10..150
}

export interface TimelineClip {
  id: string;
  trackId: string;
  type: 'video' | 'image' | 'text' | 'audio' | 'color';
  name: string;
  startTime: number;
  duration: number;
  inPoint: number;
  outPoint: number;
  speed: number;
  sourceDuration: number;
  sourceUrl?: string; // transient blob URL (not saved to Firestore)
  mediaKey?: string;
  colorFill?: string;
  colorAccent?: string;
  colorGrade: ColorGrade;
  effects: VideoEffects;
  transition: TransitionType;
  transitionDuration: number;
  chromaKey: ChromaKeySettings;
  textStyle?: TextStyle;
  audio: AudioSettings;
  keyframes: Keyframe[];
  fitMode: 'contain' | 'cover' | 'blur_fill';
  // Extended CapCut-style pro tools (optional for full backwards compatibility)
  flipX?: boolean;
  flipY?: boolean;
  rotate?: number; // degrees
  cropZoom?: number; // 1..2.5
  maskShape?: MaskShape;
  borderWidth?: number; // 0..24
  borderColor?: string;
  reversed?: boolean;
  freezeFrame?: boolean;
}

export type MaskShape = 'none' | 'circle' | 'rounded' | 'split_left' | 'split_right' | 'cinema_bar';

export interface TimelineTrack {
  id: string;
  name: string;
  type: TrackType;
  muted: boolean;
  hidden: boolean;
  locked: boolean;
}

export type ExportResolution = '720p' | '1080p' | '2k' | '4k';
export type ExportFps = 24 | 30 | 60 | 120;
export type AspectRatio = '16:9' | '9:16' | '1:1';

export interface ExportSettings {
  resolution: ExportResolution;
  fps: ExportFps;
  aspectRatio: AspectRatio;
  format: 'mp4' | 'webm';
  quality: 'standard' | 'high' | 'ultra';
  watermarkFree: boolean;
}

export interface ProEditorProject {
  id: string;
  name: string;
  updatedAt: string;
  aspectRatio: AspectRatio;
  fps: ExportFps;
  tracks: TimelineTrack[];
  clips: TimelineClip[];
  beatMarkers: number[];
  sceneMarkers: number[];
}

export interface ExportHistoryEntry {
  id: string;
  projectName: string;
  resolution: ExportResolution;
  fps: ExportFps;
  aspectRatio: AspectRatio;
  format: string;
  duration: number;
  watermarkFree: boolean;
  exportedAt: string;
}

export const DEFAULT_COLOR_GRADE: ColorGrade = {
  brightness: 100,
  contrast: 100,
  saturation: 100,
  exposure: 0,
  temperature: 0,
  tint: 0,
  highlights: 0,
  shadows: 0,
  curveLift: 0,
  curveGamma: 0,
  curveGain: 0,
  lut: 'none',
};

export const DEFAULT_EFFECTS: VideoEffects = {
  cinematic: 0,
  glitch: 0,
  motionBlur: 0,
  rgbSplit: 0,
  vhs: 0,
  filmGrain: 0,
  glow: 0,
  blur: 0,
  lightLeak: 0,
  vignette: 0,
};

export const DEFAULT_AUDIO: AudioSettings = {
  volume: 1,
  fadeIn: 0,
  fadeOut: 0,
  eqLow: 0,
  eqMid: 0,
  eqHigh: 0,
  voiceEnhance: false,
  noiseReduction: false,
};

export const DEFAULT_CHROMA: ChromaKeySettings = {
  enabled: false,
  color: '#00c853',
  tolerance: 62,
};

export const DEFAULT_KEYFRAME = (scale = 1): Keyframe => ({
  id: `kf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
  timeOffset: 0,
  x: 0,
  y: 0,
  scale,
  rotation: 0,
  opacity: 1,
  easing: 'easeInOut',
});

export function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function getExportDimensions(resolution: ExportResolution, aspect: AspectRatio): { width: number; height: number } {
  const shortSideMap: Record<ExportResolution, number> = {
    '720p': 720,
    '1080p': 1080,
    '2k': 1440,
    '4k': 2160,
  };
  const s = shortSideMap[resolution];
  if (aspect === '16:9') return { width: Math.round((s * 16) / 9), height: s };
  if (aspect === '9:16') return { width: s, height: Math.round((s * 16) / 9) };
  return { width: s, height: s };
}

import type { StudioTemplate } from './templateLibrary';

export type VideoFxCategory =
  | 'Cinematic Effects'
  | 'Attitude & Rangdari Effects'
  | '3D Effects'
  | 'Transition Effects'
  | 'Light Effects'
  | 'AI Effects'
  | 'Text Effects'
  | 'Particle Effects'
  | 'Devotional Effects'
  | 'Professional Color Effects';

export const VIDEO_FX_CATEGORIES: VideoFxCategory[] = [
  'Cinematic Effects',
  'Attitude & Rangdari Effects',
  '3D Effects',
  'Transition Effects',
  'Light Effects',
  'AI Effects',
  'Text Effects',
  'Particle Effects',
  'Devotional Effects',
  'Professional Color Effects',
];

export type FxOverlayType =
  | 'none'
  | 'lightning'
  | 'fire'
  | 'smoke'
  | 'rain'
  | 'snow'
  | 'dust'
  | 'sparks'
  | 'gold_particles'
  | 'flower_petals'
  | 'embers'
  | 'bokeh'
  | 'stars'
  | 'light_rays'
  | 'laser'
  | 'spotlight'
  | 'light_leak'
  | 'film_burn'
  | 'film_grain'
  | 'lens_flare'
  | 'rgb_split'
  | 'glitch'
  | 'red_flash'
  | 'white_flash'
  | 'vignette'
  | 'aurora'
  | 'divine_aura'
  | 'mandala'
  | 'cinema_bars'
  | 'scanlines'
  | 'neon_border'
  | 'prism'
  | 'confetti'
  | 'water_ripple'
  | 'bubbles';

export type FxMotionType =
  | 'none'
  | 'zoom_in'
  | 'zoom_out'
  | 'pan_lr'
  | 'shake'
  | 'bass_shake'
  | 'tilt_3d'
  | 'orbit_3d'
  | 'spin'
  | 'whip'
  | 'breathe'
  | 'velocity'
  | 'depth_pulse'
  | 'heartbeat'
  | 'drift';

export type FxTextStyle = 'none' | 'neon' | 'fire' | 'gold' | 'metallic' | '3d' | 'glow' | 'cinema' | 'ice' | 'crimson';

export interface VideoFxFilter {
  brightness?: number; // multiplier, 1 = neutral
  contrast?: number;
  saturate?: number;
  hueRotate?: number; // degrees
  sepia?: number; // 0..1
  grayscale?: number; // 0..1
  blur?: number; // px at 1080p scale
}

export interface VideoEffectItem {
  id: string;
  name: string;
  category: VideoFxCategory;
  desc: string;
  previewFrom: string;
  previewTo: string;
  accent: string;
  filter: VideoFxFilter;
  overlay: FxOverlayType;
  overlayColor: string;
  overlaySecondaryColor?: string;
  blendMode?: GlobalCompositeOperation;
  motion: FxMotionType;
  motionAmount: number; // 0..1 normalized
  textStyle?: FxTextStyle;
  speedHint?: 'slowmo' | 'speed_ramp';
  tags: string[];
}

interface FxSeedSpec {
  baseName: string;
  desc: string;
  filter: VideoFxFilter;
  overlay: FxOverlayType;
  color: string;
  secondary?: string;
  motion: FxMotionType;
  motionAmt: number;
  textStyle?: FxTextStyle;
  blendMode?: GlobalCompositeOperation;
  speedHint?: 'slowmo' | 'speed_ramp';
  hindi: string[];
}

interface StyleVariant {
  suffix: string;
  labelTag: string;
  brightDelta: number;
  contrastDelta: number;
  satDelta: number;
  hueDelta: number;
  motionMult: number;
  colorOverride?: string;
  secondaryOverride?: string;
  motionOverride?: FxMotionType;
}

const STYLE_VARIANTS: StyleVariant[] = [
  { suffix: '', labelTag: 'Pro', brightDelta: 0, contrastDelta: 0, satDelta: 0, hueDelta: 0, motionMult: 1.0 },
  { suffix: 'Ultra', labelTag: 'Ultra', brightDelta: 0.05, contrastDelta: 0.14, satDelta: 0.18, hueDelta: 0, motionMult: 1.25 },
  { suffix: 'Soft', labelTag: 'Soft', brightDelta: 0.04, contrastDelta: -0.06, satDelta: -0.1, hueDelta: 0, motionMult: 0.65 },
  { suffix: 'Dark', labelTag: 'Dark', brightDelta: -0.14, contrastDelta: 0.18, satDelta: -0.08, hueDelta: 0, motionMult: 1.05 },
  { suffix: 'Golden', labelTag: 'Gold', brightDelta: 0.05, contrastDelta: 0.08, satDelta: 0.16, hueDelta: -8, motionMult: 0.95, colorOverride: '#FBBF24', secondaryOverride: '#F59E0B' },
  { suffix: 'Pulse', labelTag: 'Beat', brightDelta: 0.02, contrastDelta: 0.1, satDelta: 0.12, hueDelta: 8, motionMult: 1.35, motionOverride: 'bass_shake' },
];

const CATEGORY_PALETTES: Record<VideoFxCategory, { from: string; to: string; accent: string; baseTags: string[] }> = {
  'Cinematic Effects': { from: '#0f172a', to: '#1e293b', accent: '#38bdf8', baseTags: ['cinematic', 'movie', 'film', 'सिनेमैटिक', '4k'] },
  'Attitude & Rangdari Effects': { from: '#1f0b0b', to: '#3b0a0a', accent: '#ef4444', baseTags: ['attitude', 'rangdari', 'gangster', 'रंगदारी', 'एटीट्यूड', 'bhaukal'] },
  '3D Effects': { from: '#0d102b', to: '#2e1065', accent: '#a855f7', baseTags: ['3d', 'depth', 'parallax', 'animation', 'थ्री डी'] },
  'Transition Effects': { from: '#111827', to: '#1d4ed8', accent: '#60a5fa', baseTags: ['transition', 'cut', 'beat', 'ट्रांजिशन', 'reel'] },
  'Light Effects': { from: '#090f24', to: '#1e1b4b', accent: '#22d3ee', baseTags: ['light', 'glow', 'neon', 'लाइट', 'ग्लो'] },
  'AI Effects': { from: '#0b1c24', to: '#134e4a', accent: '#2dd4bf', baseTags: ['ai', 'smart', 'enhance', 'portrait', 'एआई'] },
  'Text Effects': { from: '#1a1026', to: '#4c1d95', accent: '#f472b6', baseTags: ['text', 'title', 'font', 'टेक्स्ट', 'टाइटल'] },
  'Particle Effects': { from: '#181020', to: '#312e81', accent: '#fbbf24', baseTags: ['particles', 'sparks', 'rain', 'snow', 'पार्टिकल'] },
  'Devotional Effects': { from: '#271203', to: '#7c2d12', accent: '#f59e0b', baseTags: ['devotional', 'bhakti', 'mahadev', 'hanuman', 'भक्ति', 'महादेव', 'बजरंग बली'] },
  'Professional Color Effects': { from: '#0c1a1f', to: '#3b2416', accent: '#fb923c', baseTags: ['color', 'grade', 'lut', 'hdr', 'कलर'] },
};

// 9 genuinely distinct seed effects × 6 tuned variants = 54 distinct effects per category × 10 categories = 540 real effects!
const CATEGORY_SEEDS: Record<VideoFxCategory, FxSeedSpec[]> = {
  'Cinematic Effects': [
    { baseName: 'Cinematic Zoom', desc: 'Smooth dramatic dolly zoom into the subject', filter: { contrast: 1.12, saturate: 1.08 }, overlay: 'cinema_bars', color: '#38bdf8', motion: 'zoom_in', motionAmt: 0.45, hindi: ['ज़ूम', 'zoom'] },
    { baseName: 'Camera Shake', desc: 'Organic handheld cinema impact shake', filter: { contrast: 1.08 }, overlay: 'vignette', color: '#0ea5e9', motion: 'shake', motionAmt: 0.55, hindi: ['शेक', 'shake'] },
    { baseName: 'Motion Blur', desc: 'Fast whip-style shutter blur with momentum', filter: { blur: 2.2, contrast: 1.06 }, overlay: 'light_leak', color: '#93c5fd', motion: 'whip', motionAmt: 0.5, hindi: ['ब्लर', 'blur'] },
    { baseName: 'Slow Motion', desc: 'Silky dramatic slow-mo grade & breathing zoom', filter: { contrast: 1.14, saturate: 0.94, brightness: 0.97 }, overlay: 'dust', color: '#e2e8f0', motion: 'breathe', motionAmt: 0.35, speedHint: 'slowmo', hindi: ['स्लो मोशन', 'slowmo'] },
    { baseName: 'Speed Ramp', desc: 'Velocity curve ramp with kinetic pulse', filter: { contrast: 1.18, saturate: 1.14 }, overlay: 'white_flash', color: '#38bdf8', motion: 'velocity', motionAmt: 0.65, speedHint: 'speed_ramp', hindi: ['स्पीड रैंप', 'ramp'] },
    { baseName: 'Film Grain', desc: '35mm analog grain texture with rich shadows', filter: { contrast: 1.12, sepia: 0.14, saturate: 0.9 }, overlay: 'film_grain', color: '#cbd5e1', motion: 'none', motionAmt: 0, hindi: ['ग्रेन', 'film'] },
    { baseName: 'Cinematic Lighting', desc: 'Moody studio key light & edge vignette', filter: { contrast: 1.2, brightness: 0.96, saturate: 1.06 }, overlay: 'spotlight', color: '#fde68a', motion: 'zoom_in', motionAmt: 0.25, hindi: ['लाइटिंग', 'lighting'] },
    { baseName: 'Lens Flare', desc: 'Anamorphic horizontal cinema flare streak', filter: { brightness: 1.06, contrast: 1.08, saturate: 1.1 }, overlay: 'lens_flare', color: '#38bdf8', secondary: '#fbbf24', motion: 'pan_lr', motionAmt: 0.3, hindi: ['फ्लेयर', 'flare'] },
    { baseName: 'Film Burn', desc: 'Warm analog celluloid burn sweep', filter: { contrast: 1.12, sepia: 0.22, saturate: 1.18 }, overlay: 'film_burn', color: '#f97316', secondary: '#facc15', motion: 'drift', motionAmt: 0.35, hindi: ['बर्न', 'burn'] },
  ],

  'Attitude & Rangdari Effects': [
    { baseName: 'Thunder Effect', desc: 'Electric storm bolt flash & dark contrast', filter: { contrast: 1.28, brightness: 0.9, saturate: 0.85 }, overlay: 'lightning', color: '#60a5fa', secondary: '#ffffff', motion: 'bass_shake', motionAmt: 0.6, hindi: ['बिजली', 'thunder', 'गरज'] },
    { baseName: 'Lightning Effect', desc: 'High-voltage jagged lightning strike overlay', filter: { contrast: 1.24, saturate: 1.1 }, overlay: 'lightning', color: '#facc15', secondary: '#e0f2fe', motion: 'shake', motionAmt: 0.55, hindi: ['बिजली', 'lightning'] },
    { baseName: 'Fire Effect', desc: 'Rising blazing ember & flame glow overlay', filter: { contrast: 1.2, saturate: 1.28, brightness: 1.04 }, overlay: 'fire', color: '#f97316', secondary: '#ef4444', motion: 'bass_shake', motionAmt: 0.35, hindi: ['आग', 'fire', 'ज्वाला'] },
    { baseName: 'Smoke Effect', desc: 'Rolling dark gangster smoke haze plume', filter: { contrast: 1.16, brightness: 0.92, saturate: 0.82 }, overlay: 'smoke', color: '#94a3b8', motion: 'zoom_in', motionAmt: 0.32, hindi: ['धुआं', 'smoke'] },
    { baseName: 'Red Flash', desc: 'Aggressive crimson beat-drop flash strobe', filter: { contrast: 1.24, saturate: 1.32 }, overlay: 'red_flash', color: '#ef4444', motion: 'bass_shake', motionAmt: 0.62, hindi: ['लाल फ्लैश', 'red'] },
    { baseName: 'Dark Cinematic Effect', desc: 'Deep noir shadows with lethal contrast', filter: { brightness: 0.78, contrast: 1.4, saturate: 0.76 }, overlay: 'vignette', color: '#ef4444', motion: 'zoom_in', motionAmt: 0.3, hindi: ['डार्क', 'dark'] },
    { baseName: 'Powerful Entry Effect', desc: 'Boss slow-zoom with thunder impact punch', filter: { contrast: 1.28, saturate: 1.18 }, overlay: 'sparks', color: '#f59e0b', secondary: '#ef4444', motion: 'depth_pulse', motionAmt: 0.65, hindi: ['एंट्री', 'entry', 'boss'] },
    { baseName: 'Glitch Effect', desc: 'Digital horizontal tear distortion glitch', filter: { contrast: 1.18, saturate: 1.22 }, overlay: 'glitch', color: '#f43f5e', secondary: '#22d3ee', motion: 'shake', motionAmt: 0.45, hindi: ['ग्लिच', 'glitch'] },
    { baseName: 'RGB Split', desc: 'Chromatic aberration split on high-energy hits', filter: { contrast: 1.16, saturate: 1.26 }, overlay: 'rgb_split', color: '#ef4444', secondary: '#06b6d4', motion: 'bass_shake', motionAmt: 0.5, hindi: ['आरजीबी', 'rgb'] },
  ],

  '3D Effects': [
    { baseName: '3D Zoom', desc: 'Perspective depth-push zoom with edge tilt', filter: { contrast: 1.12, saturate: 1.1 }, overlay: 'stars', color: '#a855f7', motion: 'depth_pulse', motionAmt: 0.6, hindi: ['थ्री डी ज़ूम', '3d zoom'] },
    { baseName: '3D Rotation', desc: 'Smooth swinging 3D camera yaw rotation', filter: { contrast: 1.1 }, overlay: 'vignette', color: '#c084fc', motion: 'orbit_3d', motionAmt: 0.55, hindi: ['रोटेशन', 'rotate'] },
    { baseName: '3D Camera Movement', desc: 'Floating gimbal 3D dolly-arc motion', filter: { contrast: 1.14, saturate: 1.12 }, overlay: 'bokeh', color: '#818cf8', motion: 'tilt_3d', motionAmt: 0.6, hindi: ['कैमरा', 'camera'] },
    { baseName: 'Depth Effect', desc: 'Layered foreground bokeh & subtle depth push', filter: { contrast: 1.1, brightness: 1.02 }, overlay: 'bokeh', color: '#a78bfa', motion: 'zoom_in', motionAmt: 0.42, hindi: ['डेप्थ', 'depth'] },
    { baseName: 'Particle Explosion', desc: 'Radiating energy burst particles from center', filter: { contrast: 1.18, saturate: 1.2 }, overlay: 'sparks', color: '#e879f9', secondary: '#38bdf8', motion: 'bass_shake', motionAmt: 0.48, hindi: ['ब्लास्ट', 'explosion'] },
    { baseName: 'Floating Objects', desc: 'Ambient floating luminous orbs & dust field', filter: { saturate: 1.12 }, overlay: 'bubbles', color: '#c4b5fd', secondary: '#38bdf8', motion: 'drift', motionAmt: 0.4, hindi: ['फ्लोटिंग', 'float'] },
    { baseName: 'Prism Dimension', desc: 'Refracted rainbow 3D prism light streaks', filter: { contrast: 1.15, saturate: 1.28 }, overlay: 'prism', color: '#a855f7', secondary: '#22d3ee', motion: 'orbit_3d', motionAmt: 0.48, hindi: ['प्रिज़्म', 'prism'] },
    { baseName: 'Cyber Grid Tilt', desc: 'Neon holographic perspective frame edge', filter: { contrast: 1.16, saturate: 1.24 }, overlay: 'neon_border', color: '#a855f7', secondary: '#22d3ee', motion: 'tilt_3d', motionAmt: 0.5, hindi: ['साइबर', 'cyber'] },
    { baseName: '3D Velocity Warp', desc: 'Dynamic speed-ramp warp push into frame', filter: { contrast: 1.22, saturate: 1.16 }, overlay: 'light_rays', color: '#818cf8', motion: 'velocity', motionAmt: 0.72, speedHint: 'speed_ramp', hindi: ['वेलोसिटी', 'warp'] },
  ],

  'Transition Effects': [
    { baseName: 'Flash Transition', desc: 'High-impact white strobe flash cut burst', filter: { brightness: 1.1, contrast: 1.1 }, overlay: 'white_flash', color: '#ffffff', motion: 'zoom_in', motionAmt: 0.35, hindi: ['फ्लैश', 'flash'] },
    { baseName: 'Zoom Transition', desc: 'Punchy beat-synced hyper zoom transition', filter: { contrast: 1.14 }, overlay: 'vignette', color: '#60a5fa', motion: 'zoom_out', motionAmt: 0.65, hindi: ['ज़ूम', 'zoom'] },
    { baseName: 'Spin Transition', desc: 'Dynamic twisting whip-spin frame sweep', filter: { contrast: 1.1, saturate: 1.08 }, overlay: 'light_leak', color: '#38bdf8', motion: 'spin', motionAmt: 0.58, hindi: ['स्पिन', 'spin'] },
    { baseName: 'Glitch Transition', desc: 'Cybernetic jitter & scanline cut reveal', filter: { contrast: 1.16, saturate: 1.18 }, overlay: 'glitch', color: '#22d3ee', secondary: '#f43f5e', motion: 'shake', motionAmt: 0.48, hindi: ['ग्लिच', 'glitch'] },
    { baseName: 'Blur Transition', desc: 'Dreamy soft-focus pull transition sweep', filter: { blur: 3.0, brightness: 1.04 }, overlay: 'light_leak', color: '#e0f2fe', motion: 'zoom_in', motionAmt: 0.3, hindi: ['ब्लर', 'blur'] },
    { baseName: 'Shake Transition', desc: 'Heavy whip-shake bass cut impact', filter: { contrast: 1.18 }, overlay: 'scanlines', color: '#60a5fa', motion: 'bass_shake', motionAmt: 0.72, hindi: ['शेक', 'shake'] },
    { baseName: 'Mask Transition', desc: 'Cinema letterbox wipe & dramatic light frame', filter: { contrast: 1.15 }, overlay: 'cinema_bars', color: '#93c5fd', motion: 'pan_lr', motionAmt: 0.45, hindi: ['मास्क', 'mask'] },
    { baseName: 'Smooth Velocity', desc: 'CapCut-style silky fast-slow velocity flow', filter: { contrast: 1.12, saturate: 1.12 }, overlay: 'sparkle_chime' as unknown as FxOverlayType, color: '#38bdf8', motion: 'velocity', motionAmt: 0.65, speedHint: 'speed_ramp', hindi: ['वेलोसिटी', 'smooth'] },
    { baseName: 'Fire Wipe Transition', desc: 'Glowing flare burn transition sweep', filter: { contrast: 1.14, saturate: 1.2 }, overlay: 'film_burn', color: '#fb923c', secondary: '#fde047', motion: 'whip', motionAmt: 0.52, hindi: ['फायर', 'burn'] },
  ],

  'Light Effects': [
    { baseName: 'Neon Glow', desc: 'Vibrant electric neon frame & aura bloom', filter: { contrast: 1.16, saturate: 1.32 }, overlay: 'neon_border', color: '#22d3ee', secondary: '#e879f9', motion: 'breathe', motionAmt: 0.32, hindi: ['नियॉन', 'neon'] },
    { baseName: 'Laser Light', desc: 'Sweeping club concert laser beams across frame', filter: { contrast: 1.18, brightness: 0.96 }, overlay: 'laser', color: '#22d3ee', secondary: '#f43f5e', motion: 'bass_shake', motionAmt: 0.4, hindi: ['लेजर', 'laser'] },
    { baseName: 'Rainbow Glow', desc: 'Shifting prism spectrum rainbow wash', filter: { saturate: 1.38, hueRotate: 15 }, overlay: 'aurora', color: '#ec4899', secondary: '#38bdf8', motion: 'drift', motionAmt: 0.3, hindi: ['रेनबो', 'rainbow'] },
    { baseName: 'Golden Light', desc: 'Warm luxury golden sunbeam glow', filter: { brightness: 1.08, saturate: 1.18, sepia: 0.16 }, overlay: 'light_rays', color: '#fbbf24', secondary: '#fde68a', motion: 'zoom_in', motionAmt: 0.28, hindi: ['गोल्डन', 'gold'] },
    { baseName: 'Blue Lightning', desc: 'Electric cyan bolt discharges with cool tint', filter: { contrast: 1.24, hueRotate: -12, saturate: 1.16 }, overlay: 'lightning', color: '#38bdf8', secondary: '#ffffff', motion: 'shake', motionAmt: 0.45, hindi: ['नीली बिजली', 'blue'] },
    { baseName: 'RGB Lighting', desc: 'Alternating studio RGB rim light glow', filter: { contrast: 1.16, saturate: 1.3 }, overlay: 'rgb_split', color: '#f43f5e', secondary: '#3b82f6', motion: 'breathe', motionAmt: 0.28, hindi: ['आरजीबी', 'rgb'] },
    { baseName: 'Spotlight', desc: 'Focused dramatic center stage spotlight cone', filter: { brightness: 0.95, contrast: 1.26 }, overlay: 'spotlight', color: '#ffffff', motion: 'zoom_in', motionAmt: 0.32, hindi: ['स्पॉटलाइट', 'spot'] },
    { baseName: 'Light Leaks', desc: 'Dreamy analog corner light leak sweeps', filter: { brightness: 1.05, contrast: 1.04, saturate: 1.14 }, overlay: 'light_leak', color: '#fb923c', secondary: '#f472b6', motion: 'pan_lr', motionAmt: 0.28, hindi: ['लीक', 'leak'] },
    { baseName: 'Aurora Shimmer', desc: 'Flowing northern-lights ambient ribbon glow', filter: { brightness: 1.02, saturate: 1.22 }, overlay: 'aurora', color: '#34d399', secondary: '#818cf8', motion: 'drift', motionAmt: 0.26, hindi: ['अरोरा', 'aurora'] },
  ],

  'AI Effects': [
    { baseName: 'AI Background Removal', desc: 'Edge focus & crisp subject pop separation', filter: { contrast: 1.2, saturate: 1.16, brightness: 1.04 }, overlay: 'spotlight', color: '#2dd4bf', motion: 'zoom_in', motionAmt: 0.22, hindi: ['बैकग्राउंड', 'bg remove'] },
    { baseName: 'AI Background Glow', desc: 'Ambient studio backdrop light replacement halo', filter: { contrast: 1.14, saturate: 1.2 }, overlay: 'aurora', color: '#14b8a6', secondary: '#6366f1', motion: 'breathe', motionAmt: 0.25, hindi: ['बैकग्राउंड', 'glow'] },
    { baseName: 'AI Portrait Effects', desc: 'Flattering warm skin contrast & bokeh halo', filter: { brightness: 1.07, contrast: 1.08, saturate: 1.1 }, overlay: 'bokeh', color: '#fde68a', motion: 'breathe', motionAmt: 0.2, hindi: ['पोर्ट्रेट', 'portrait'] },
    { baseName: 'AI Face Animation', desc: 'Living breathing portrait zoom & soft sparkle', filter: { brightness: 1.05, contrast: 1.1, saturate: 1.12 }, overlay: 'dust', color: '#5eead4', motion: 'heartbeat', motionAmt: 0.34, hindi: ['फेस', 'face'] },
    { baseName: 'AI Image to Video', desc: 'Dynamic Ken Burns motion bringing photos alive', filter: { contrast: 1.12, saturate: 1.14 }, overlay: 'light_leak', color: '#38bdf8', motion: 'pan_lr', motionAmt: 0.55, hindi: ['फोटो वीडियो', 'photo'] },
    { baseName: 'AI Video Enhancement', desc: 'Auto HDR clarity, punchy contrast & color lift', filter: { brightness: 1.06, contrast: 1.24, saturate: 1.2 }, overlay: 'none', color: '#2dd4bf', motion: 'none', motionAmt: 0, hindi: ['क्वालिटी', 'enhance', 'hd'] },
    { baseName: 'AI Smart Denoise', desc: 'Clean silky low-light clarity smoothing', filter: { brightness: 1.08, contrast: 1.06, blur: 0.5 }, overlay: 'vignette', color: '#99f6e4', motion: 'none', motionAmt: 0, hindi: ['क्लीन', 'denoise'] },
    { baseName: 'AI Auto Color Match', desc: 'Balanced daylight skin & sky harmonic LUT', filter: { brightness: 1.04, contrast: 1.14, saturate: 1.18, hueRotate: -4 }, overlay: 'lens_flare', color: '#fbbf24', motion: 'none', motionAmt: 0, hindi: ['कलर मैच', 'auto'] },
    { baseName: 'AI Focus Spotlight', desc: 'Smart background distraction blur framing', filter: { contrast: 1.18, saturate: 1.08 }, overlay: 'vignette', color: '#2dd4bf', motion: 'depth_pulse', motionAmt: 0.3, hindi: ['फोकस', 'focus'] },
  ],

  'Text Effects': [
    { baseName: '3D Animated Text', desc: 'Extruded 3D title depth shadow & punch', filter: { contrast: 1.08 }, overlay: 'stars', color: '#f472b6', motion: 'tilt_3d', motionAmt: 0.25, textStyle: '3d', hindi: ['थ्री डी टेक्स्ट', '3d text'] },
    { baseName: 'Neon Text', desc: 'Glowing electric cyan-pink neon title tubes', filter: { contrast: 1.14, saturate: 1.22 }, overlay: 'neon_border', color: '#22d3ee', secondary: '#ec4899', motion: 'none', motionAmt: 0, textStyle: 'neon', hindi: ['नियॉन टेक्स्ट', 'neon text'] },
    { baseName: 'Fire Text', desc: 'Burning molten orange flame title glow', filter: { contrast: 1.16, saturate: 1.24 }, overlay: 'embers', color: '#f97316', secondary: '#ef4444', motion: 'bass_shake', motionAmt: 0.22, textStyle: 'fire', hindi: ['फायर टेक्स्ट', 'fire text'] },
    { baseName: 'Glowing Text', desc: 'Luminous soft bloom halo behind headlines', filter: { brightness: 1.04, contrast: 1.08 }, overlay: 'dust', color: '#f9a8d4', motion: 'breathe', motionAmt: 0.18, textStyle: 'glow', hindi: ['ग्लोइंग', 'glow text'] },
    { baseName: 'Metallic Text', desc: 'Polished chrome silver-blue embossed title', filter: { contrast: 1.18, saturate: 0.92 }, overlay: 'lens_flare', color: '#cbd5e1', secondary: '#64748b', motion: 'none', motionAmt: 0, textStyle: 'metallic', hindi: ['मेटैलिक', 'chrome'] },
    { baseName: 'Royal Gold Text', desc: 'Luxury brushed gold title with shimmer dust', filter: { contrast: 1.14, saturate: 1.16, sepia: 0.08 }, overlay: 'gold_particles', color: '#fbbf24', secondary: '#b45309', motion: 'zoom_in', motionAmt: 0.18, textStyle: 'gold', hindi: ['गोल्ड टेक्स्ट', 'royal gold'] },
    { baseName: 'Cinematic Title', desc: 'Widescreen letterbox movie title styling', filter: { contrast: 1.16 }, overlay: 'cinema_bars', color: '#f8fafc', motion: 'zoom_in', motionAmt: 0.16, textStyle: 'cinema', hindi: ['मूवी टाइटल', 'title'] },
    { baseName: 'Ice Crystal Text', desc: 'Frosty shimmering blue crystal headline', filter: { contrast: 1.12, hueRotate: -10 }, overlay: 'snow', color: '#7dd3fc', secondary: '#e0f2fe', motion: 'none', motionAmt: 0, textStyle: 'ice', hindi: ['आइस', 'ice'] },
    { baseName: 'Crimson Boss Text', desc: 'Sharp dark-red impact lettering & vignette', filter: { contrast: 1.24, saturate: 1.12 }, overlay: 'red_flash', color: '#ef4444', secondary: '#7f1d1d', motion: 'bass_shake', motionAmt: 0.25, textStyle: 'crimson', hindi: ['रेड टेक्स्ट', 'boss'] },
  ],

  'Particle Effects': [
    { baseName: 'Fire Particles', desc: 'Drifting glowing red-orange flame embers', filter: { contrast: 1.12, saturate: 1.18 }, overlay: 'fire', color: '#f97316', secondary: '#facc15', motion: 'none', motionAmt: 0, hindi: ['आग', 'fire particles'] },
    { baseName: 'Snow Particles', desc: 'Gentle falling winter snowflakes overlay', filter: { brightness: 1.04, saturate: 0.88, hueRotate: -6 }, overlay: 'snow', color: '#f8fafc', motion: 'drift', motionAmt: 0.16, hindi: ['बर्फ़', 'snow'] },
    { baseName: 'Rain Effects', desc: 'Cinematic angled falling rain streaks', filter: { brightness: 0.9, contrast: 1.16, saturate: 0.82 }, overlay: 'rain', color: '#cbd5e1', motion: 'none', motionAmt: 0, hindi: ['बारिश', 'rain'] },
    { baseName: 'Dust Particles', desc: 'Floating warm atmospheric film dust motes', filter: { sepia: 0.1, contrast: 1.06 }, overlay: 'dust', color: '#fef3c7', motion: 'drift', motionAmt: 0.14, hindi: ['धूल', 'dust'] },
    { baseName: 'Spark Effects', desc: 'High-energy bright flying welding sparks', filter: { contrast: 1.18, saturate: 1.2 }, overlay: 'sparks', color: '#fbbf24', secondary: '#f97316', motion: 'bass_shake', motionAmt: 0.24, hindi: ['चिंगारी', 'sparks'] },
    { baseName: 'Smoke Particles', desc: 'Soft swirling misty ambient smoke clouds', filter: { brightness: 0.94, contrast: 1.1 }, overlay: 'smoke', color: '#e2e8f0', motion: 'drift', motionAmt: 0.18, hindi: ['धुआं', 'smoke'] },
    { baseName: 'Golden Particles', desc: 'Luxury glittering golden shimmer flakes', filter: { brightness: 1.04, saturate: 1.16 }, overlay: 'gold_particles', color: '#fbbf24', secondary: '#fef08a', motion: 'breathe', motionAmt: 0.16, hindi: ['गोल्डन', 'gold'] },
    { baseName: 'Confetti Celebration', desc: 'Vibrant tumbling birthday party confetti', filter: { brightness: 1.05, saturate: 1.2 }, overlay: 'confetti', color: '#f43f5e', secondary: '#22d3ee', motion: 'heartbeat', motionAmt: 0.2, hindi: ['पार्टी', 'confetti'] },
    { baseName: 'Bokeh Dream Lights', desc: 'Glowing out-of-focus fairy bokeh circles', filter: { brightness: 1.04, saturate: 1.14 }, overlay: 'bokeh', color: '#f9a8d4', secondary: '#fde68a', motion: 'drift', motionAmt: 0.18, hindi: ['बोकेह', 'bokeh'] },
  ],

  'Devotional Effects': [
    { baseName: 'Divine Golden Aura', desc: 'Radiant sacred halo surrounding the center', filter: { brightness: 1.08, saturate: 1.22, sepia: 0.12 }, overlay: 'divine_aura', color: '#fbbf24', secondary: '#f97316', motion: 'breathe', motionAmt: 0.22, textStyle: 'gold', hindi: ['दिव्य', 'aura', 'भक्ति'] },
    { baseName: 'Glowing Temple Light', desc: 'Warm diya-lit saffron temple ambience', filter: { brightness: 1.06, contrast: 1.14, saturate: 1.26 }, overlay: 'light_rays', color: '#f59e0b', secondary: '#fef08a', motion: 'zoom_in', motionAmt: 0.2, hindi: ['मंदिर', 'temple', 'दिया'] },
    { baseName: 'Divine Light Rays', desc: 'Heavenly sunbeams descending diagonally', filter: { brightness: 1.1, contrast: 1.08, saturate: 1.16 }, overlay: 'light_rays', color: '#fde047', secondary: '#fb923c', motion: 'drift', motionAmt: 0.18, hindi: ['किरण', 'rays'] },
    { baseName: 'Flower Petals', desc: 'Falling sacred marigold & rose petals shower', filter: { brightness: 1.04, saturate: 1.22 }, overlay: 'flower_petals', color: '#f97316', secondary: '#f43f5e', motion: 'drift', motionAmt: 0.16, hindi: ['फूल', 'flower', 'पुष्प'] },
    { baseName: 'Spiritual Particles', desc: 'Ascending golden incense & sacred sparkles', filter: { contrast: 1.12, saturate: 1.18 }, overlay: 'gold_particles', color: '#fbbf24', secondary: '#f59e0b', motion: 'breathe', motionAmt: 0.18, hindi: ['आध्यात्मिक', 'spiritual'] },
    { baseName: 'Sacred Mandala Halo', desc: 'Slowly rotating geometric golden mandala ring', filter: { brightness: 1.04, contrast: 1.14, saturate: 1.2 }, overlay: 'mandala', color: '#fbbf24', secondary: '#ea580c', motion: 'zoom_in', motionAmt: 0.15, hindi: ['चक्र', 'mandala', 'ॐ'] },
    { baseName: 'Mahadev Storm Aura', desc: 'Mystic blue-gold thunder lightning energy', filter: { contrast: 1.26, saturate: 1.18, hueRotate: -8 }, overlay: 'lightning', color: '#38bdf8', secondary: '#fbbf24', motion: 'bass_shake', motionAmt: 0.42, hindi: ['महादेव', 'शिव', 'तांडव'] },
    { baseName: 'Hanuman Kesariya Glow', desc: 'Powerful blazing saffron ember energy glow', filter: { contrast: 1.2, saturate: 1.34, brightness: 1.05 }, overlay: 'embers', color: '#ea580c', secondary: '#facc15', motion: 'heartbeat', motionAmt: 0.3, hindi: ['हनुमान', 'बजरंग', 'केसरिया'] },
    { baseName: 'Aarti Bell Shimmer', desc: 'Warm rhythmic golden flash & temple sparkle', filter: { brightness: 1.08, saturate: 1.2, sepia: 0.1 }, overlay: 'stars', color: '#fef08a', secondary: '#f59e0b', motion: 'heartbeat', motionAmt: 0.22, hindi: ['आरती', 'घंटी', 'aarti'] },
  ],

  'Professional Color Effects': [
    { baseName: 'HDR Look', desc: 'Ultra crisp high-dynamic-range clarity grade', filter: { contrast: 1.34, saturate: 1.28, brightness: 1.04 }, overlay: 'none', color: '#fb923c', motion: 'none', motionAmt: 0, hindi: ['एचडीआर', 'hdr'] },
    { baseName: 'Teal and Orange', desc: 'Iconic Hollywood blockbuster color grade', filter: { contrast: 1.22, saturate: 1.24, hueRotate: -10, sepia: 0.12 }, overlay: 'light_leak', color: '#06b6d4', secondary: '#f97316', motion: 'none', motionAmt: 0, hindi: ['टील ऑरेंज', 'teal'] },
    { baseName: 'Vintage Film', desc: 'Nostalgic warm 1970s Kodak film emulation', filter: { sepia: 0.45, contrast: 1.08, brightness: 0.96, saturate: 0.88 }, overlay: 'film_grain', color: '#d97706', motion: 'none', motionAmt: 0, hindi: ['विंटेज', 'vintage'] },
    { baseName: 'Dark Cinematic', desc: 'Deep crushed shadows with moody cool highlights', filter: { brightness: 0.8, contrast: 1.36, saturate: 0.78 }, overlay: 'vignette', color: '#64748b', motion: 'none', motionAmt: 0, hindi: ['डार्क', 'dark'] },
    { baseName: 'Golden Cinematic', desc: 'Rich sunset amber highlights & creamy tones', filter: { brightness: 1.05, contrast: 1.16, saturate: 1.2, sepia: 0.24 }, overlay: 'light_leak', color: '#f59e0b', secondary: '#fde68a', motion: 'none', motionAmt: 0, hindi: ['गोल्डन', 'golden'] },
    { baseName: 'Black and White', desc: 'Classic high-contrast monochrome cinema look', filter: { grayscale: 1, contrast: 1.32, brightness: 0.98 }, overlay: 'film_grain', color: '#e2e8f0', motion: 'none', motionAmt: 0, hindi: ['ब्लैक एंड व्हाइट', 'bw'] },
    { baseName: 'Emerald Matte', desc: 'Modern faded forest-green editorial LUT', filter: { contrast: 1.06, saturate: 0.9, hueRotate: 14, brightness: 0.98 }, overlay: 'vignette', color: '#10b981', motion: 'none', motionAmt: 0, hindi: ['ग्रीन', 'matte'] },
    { baseName: 'Cyberpunk Grade', desc: 'Neon magenta & electric blue night look', filter: { contrast: 1.28, saturate: 1.44, hueRotate: 22 }, overlay: 'prism', color: '#ec4899', secondary: '#38bdf8', motion: 'none', motionAmt: 0, hindi: ['साइबर', 'cyberpunk'] },
    { baseName: 'Velvet Rose LUT', desc: 'Soft romantic blush & warm highlight grade', filter: { brightness: 1.06, contrast: 1.04, saturate: 1.14, sepia: 0.14, hueRotate: -14 }, overlay: 'dust', color: '#fb7185', motion: 'none', motionAmt: 0, hindi: ['रोज़', 'romantic'] },
  ],
};

function clampNum(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function buildEffectsDatabase(): VideoEffectItem[] {
  const out: VideoEffectItem[] = [];
  VIDEO_FX_CATEGORIES.forEach((category, catIdx) => {
    const palette = CATEGORY_PALETTES[category];
    const seeds = CATEGORY_SEEDS[category];
    seeds.forEach((seed, seedIdx) => {
      STYLE_VARIANTS.forEach((variant, varIdx) => {
        const name = variant.suffix ? `${seed.baseName} ${variant.suffix}` : seed.baseName;
        const safeOverlay: FxOverlayType =
          (seed.overlay as string) === 'sparkle_chime' ? 'stars' : seed.overlay;
        const id = `fx-${catIdx + 1}-${seedIdx + 1}-${varIdx + 1}`;
        const f = seed.filter;
        out.push({
          id,
          name,
          category,
          desc: variant.suffix ? `${seed.desc} (${variant.labelTag} tuning)` : seed.desc,
          previewFrom: palette.from,
          previewTo: palette.to,
          accent: variant.colorOverride || seed.color || palette.accent,
          filter: {
            brightness: clampNum((f.brightness ?? 1) + variant.brightDelta, 0.55, 1.55),
            contrast: clampNum((f.contrast ?? 1) + variant.contrastDelta, 0.65, 1.75),
            saturate: clampNum((f.saturate ?? 1) + variant.satDelta, 0, 2.0),
            hueRotate: (f.hueRotate ?? 0) + variant.hueDelta,
            sepia: f.sepia ?? 0,
            grayscale: f.grayscale ?? 0,
            blur: f.blur ?? 0,
          },
          overlay: safeOverlay,
          overlayColor: variant.colorOverride || seed.color,
          overlaySecondaryColor: variant.secondaryOverride || seed.secondary,
          blendMode: seed.blendMode ?? 'screen',
          motion: variant.motionOverride || seed.motion,
          motionAmount: clampNum(seed.motionAmt * variant.motionMult, 0, 1),
          textStyle: seed.textStyle,
          speedHint: seed.speedHint,
          tags: [
            ...palette.baseTags,
            ...seed.hindi,
            seed.baseName.toLowerCase(),
            variant.labelTag.toLowerCase(),
            safeOverlay.replace(/_/g, ' '),
          ],
        });
      });
    });
  });
  return out;
}

/** 540 genuinely distinct, parameterized, real-time executable video effects */
export const VIDEO_EFFECTS_500: VideoEffectItem[] = buildEffectsDatabase();

const FX_BY_ID = new Map<string, VideoEffectItem>(VIDEO_EFFECTS_500.map((fx) => [fx.id, fx]));

export function findVideoEffectById(id: string): VideoEffectItem | undefined {
  return FX_BY_ID.get(id);
}

export function resolveVideoEffects(ids?: string[]): VideoEffectItem[] {
  if (!ids || ids.length === 0) return [];
  const res: VideoEffectItem[] = [];
  ids.forEach((id) => {
    const found = FX_BY_ID.get(id);
    if (found) res.push(found);
  });
  return res;
}

export function searchVideoEffects(
  query: string,
  category: VideoFxCategory | 'All' | 'Favorites' | 'Recent' = 'All',
  favoriteIds: string[] = [],
  recentIds: string[] = []
): VideoEffectItem[] {
  const favSet = new Set(favoriteIds);
  const recentOrder = new Map(recentIds.map((id, i) => [id, i]));
  const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);

  let pool = VIDEO_EFFECTS_500;
  if (category === 'Favorites') {
    pool = pool.filter((fx) => favSet.has(fx.id));
  } else if (category === 'Recent') {
    pool = pool.filter((fx) => recentOrder.has(fx.id)).sort((a, b) => (recentOrder.get(a.id) ?? 999) - (recentOrder.get(b.id) ?? 999));
  } else if (category !== 'All') {
    pool = pool.filter((fx) => fx.category === category);
  }

  if (tokens.length === 0) return pool;

  return pool.filter((fx) => {
    const hay = [fx.name, fx.category, fx.desc, ...fx.tags].join(' ').toLowerCase();
    return tokens.every((tok) => hay.includes(tok));
  });
}

/** Smart default effects automatically assigned to match each template theme */
export function getRecommendedEffectsForTemplate(tpl: StudioTemplate): string[] {
  const hay = `${tpl.name} ${tpl.subcategory} ${tpl.mood || ''} ${tpl.keywords.join(' ')}`.toLowerCase();
  if (/mahadev|shiva|mahakal|tandav|bholenath|महादेव/.test(hay)) {
    return ['fx-9-7-1', 'fx-9-6-1']; // Mahadev Storm Aura + Sacred Mandala Halo
  }
  if (/bajrang|hanuman|ram|devotional|bhakti|बजरंग|हनुमान/.test(hay)) {
    return ['fx-9-1-1', 'fx-9-4-1']; // Divine Golden Aura + Flower Petals
  }
  if (/rangdari|gangster|mafia|beast|don|रंगदारी/.test(hay)) {
    return ['fx-2-1-1', 'fx-2-5-1']; // Thunder Effect + Red Flash
  }
  if (/attitude|swag|sigma|boss|एटीट्यूड/.test(hay)) {
    return ['fx-2-7-1', 'fx-10-1-1']; // Powerful Entry Effect + HDR Look
  }
  if (/royal|king|vip|luxury|रॉयल/.test(hay)) {
    return ['fx-5-4-1', 'fx-7-6-1']; // Golden Light + Royal Gold Text
  }
  if (/wedding|shaadi|romantic|love|प्यार/.test(hay)) {
    return ['fx-9-4-1', 'fx-10-5-1']; // Flower Petals + Golden Cinematic
  }
  if (/sad|emotional|rain|heartbreak|दर्द/.test(hay)) {
    return ['fx-8-3-1', 'fx-10-4-1']; // Rain Effects + Dark Cinematic
  }
  if (/birthday|celebration|festival|diwali|holi|जन्मदिन/.test(hay)) {
    return ['fx-8-8-1', 'fx-5-4-1']; // Confetti Celebration + Golden Light
  }
  if (/3d|cyber|neon/.test(hay)) {
    return ['fx-3-1-1', 'fx-5-1-1']; // 3D Zoom + Neon Glow
  }
  return ['fx-1-1-1', 'fx-10-2-1']; // Cinematic Zoom + Teal and Orange
}

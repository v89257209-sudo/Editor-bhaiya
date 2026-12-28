import type {
  AspectRatio,
  ExportFps,
  LutPreset,
  TextAnimation,
  TextTemplate,
  TransitionType,
} from '../components/pro-editor/types';
import type { SpeedMode, StudioTemplate, TemplateBadge, TemplateCategory } from './templateLibrary';

export type CoreMusicLanguage =
  | 'Bhojpuri'
  | 'Hindi'
  | 'Punjabi'
  | 'Tamil'
  | 'Telugu'
  | 'English'
  | 'Haryanvi'
  | 'Marathi'
  | 'Bengali'
  | 'Malayalam'
  | 'Kannada';

export const CORE_MUSIC_LANGUAGES: CoreMusicLanguage[] = [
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

type TrackMoodBucket =
  | 'rangdari'
  | 'attitude'
  | 'royal'
  | 'romantic'
  | 'sad'
  | 'wedding'
  | 'birthday'
  | 'viral'
  | 'beat_sync'
  | 'ai_3d'
  | 'cinematic'
  | 'slowmo'
  | 'friendship'
  | 'gaming';

/**
 * Exact 1-to-1 same-language, same-mood track mapping against SMART_MUSIC_LIBRARY (247 royalty-free WAV tracks).
 * Every single track ID here is verified to exist in SMART_MUSIC_LIBRARY with matching language.
 */
const VERIFIED_TRACK_POOL: Record<CoreMusicLanguage, Record<TrackMoodBucket, string[]>> = {
  Bhojpuri: {
    rangdari: ['w-bhf-13', 'w-bhf-11', 'w-bhf-12', 'w-bhf-16', 'w-bho-01', 'w-bho-02', 'mus-rg-02', 'mus-rg-04', 'mus-rg-06'],
    attitude: ['w-bhf-08', 'w-bhf-02', 'w-bhf-15', 'w-bho-03', 'w-bhf-13', 'w-bhf-12'],
    royal: ['w-bhf-14', 'w-bhf-17', 'w-bhf-18', 'w-bho-09', 'w-bhf-12', 'w-bhf-06'],
    romantic: ['w-bhf-01', 'w-bhf-03', 'w-bho-06', 'w-bhf-09', 'w-bho-m04'],
    sad: ['w-bhf-07', 'w-bho-07'],
    wedding: ['w-bhf-09', 'w-bho-m04', 'w-bhf-01', 'w-bhf-03'],
    birthday: ['w-bho-08', 'w-bhf-04', 'w-bhf-05'],
    viral: ['w-bhf-04', 'w-bho-10', 'w-bhf-05', 'w-bhf-10', 'w-bhf-08'],
    beat_sync: ['w-bhf-05', 'w-bhf-10', 'w-bhf-04', 'w-bho-10', 'w-bho-m03'],
    ai_3d: ['w-bho-m03', 'w-bhf-04', 'w-bhf-14', 'w-bhf-10'],
    cinematic: ['w-bhf-06', 'w-bho-m02', 'w-bhf-17', 'w-bhf-14'],
    slowmo: ['w-bhf-17', 'w-bhf-06', 'w-bho-m02', 'w-bhf-16'],
    friendship: ['w-bho-m01', 'w-bhf-04', 'w-bho-10'],
    gaming: ['w-bho-m03', 'w-bhf-02', 'w-bhf-15', 'w-bhf-13'],
  },
  Hindi: {
    rangdari: ['mus-rg-01', 'mus-rg-03', 'mus-rg-05', 'mus-at-03'],
    attitude: ['mus-at-01', 'mus-at-02', 'mus-at-03', 'mus-at-04', 'mus-at-05', 'mus-at-06'],
    royal: ['mus-re-01', 'mus-re-02', 'mus-re-03', 'mus-re-04', 'mus-re-05', 'mus-re-06'],
    romantic: ['mus-rm-01', 'mus-rm-03', 'mus-rm-04', 'mus-rm-06', 'mus-rm-02', 'mus-rm-05'],
    sad: ['mus-sd-01', 'mus-sd-02', 'mus-sd-03', 'mus-sd-04', 'mus-sd-05', 'mus-sd-06'],
    wedding: ['mus-rm-02', 'mus-rm-05', 'mus-rm-01', 'mus-re-04'],
    birthday: ['mus-bf-01', 'mus-bf-02', 'mus-bf-03', 'mus-bf-06', 'mus-bf-04', 'mus-bf-05'],
    viral: ['mus-tr-01', 'mus-tr-05', 'w-hin-m02', 'mus-tr-03', 'mus-at-05'],
    beat_sync: ['w-hin-m02', 'mus-tr-01', 'mus-tr-05', 'mus-bf-03'],
    ai_3d: ['w-hin-m03', 'mus-tr-03', 'mus-cn-01'],
    cinematic: ['mus-cn-01', 'mus-cn-03', 'mus-cn-05', 'w-hin-m04'],
    slowmo: ['w-hin-m04', 'mus-re-03', 'mus-cn-01', 'mus-cn-05'],
    friendship: ['w-hin-m01', 'mus-bf-03', 'mus-tr-01'],
    gaming: ['w-hin-m03', 'mus-tr-03', 'mus-at-05', 'mus-rg-01'],
  },
  Punjabi: {
    rangdari: ['w-pun-01', 'w-pun-03', 'w-pun-02'],
    attitude: ['w-pun-03', 'w-pun-01', 'w-pun-02'],
    royal: ['w-pun-02', 'w-pun-01', 'w-pun-m04'],
    romantic: ['w-pun-04', 'w-pun-m05'],
    sad: ['w-pun-05'],
    wedding: ['w-pun-m05', 'w-pun-04', 'w-pun-06'],
    birthday: ['w-pun-06', 'w-pun-m01'],
    viral: ['w-pun-m01', 'w-pun-06', 'w-pun-03'],
    beat_sync: ['w-pun-m01', 'w-pun-06', 'w-pun-m02'],
    ai_3d: ['w-pun-m02', 'w-pun-m01'],
    cinematic: ['w-pun-m04', 'w-pun-02'],
    slowmo: ['w-pun-m04', 'w-pun-02'],
    friendship: ['w-pun-m03', 'w-pun-06'],
    gaming: ['w-pun-m02', 'w-pun-01', 'w-pun-03'],
  },
  Tamil: {
    rangdari: ['w-tam-01', 'w-tam-m06', 'w-tam-02'],
    attitude: ['w-tam-m06', 'w-tam-01', 'w-tam-02'],
    royal: ['w-tam-02', 'w-tam-01'],
    romantic: ['w-tam-04', 'w-tam-m05'],
    sad: ['w-tam-05'],
    wedding: ['w-tam-m05', 'w-tam-04'],
    birthday: ['w-tam-06', 'w-tam-m01'],
    viral: ['w-tam-m01', 'w-tam-06', 'w-tam-01'],
    beat_sync: ['w-tam-m01', 'w-tam-01', 'w-tam-m02'],
    ai_3d: ['w-tam-m02', 'w-tam-m01'],
    cinematic: ['w-tam-m04', 'w-tam-02'],
    slowmo: ['w-tam-m04', 'w-tam-02'],
    friendship: ['w-tam-m03', 'w-tam-06'],
    gaming: ['w-tam-m02', 'w-tam-01', 'w-tam-m06'],
  },
  Telugu: {
    rangdari: ['w-tel-01', 'w-tel-m05', 'w-tel-02'],
    attitude: ['w-tel-m05', 'w-tel-01', 'w-tel-02'],
    royal: ['w-tel-02', 'w-tel-01'],
    romantic: ['w-tel-04'],
    sad: ['w-tel-05'],
    wedding: ['w-tel-04', 'w-tel-06'],
    birthday: ['w-tel-06', 'w-tel-m01'],
    viral: ['w-tel-m01', 'w-tel-06', 'w-tel-01'],
    beat_sync: ['w-tel-m01', 'w-tel-06', 'w-tel-m02'],
    ai_3d: ['w-tel-m02', 'w-tel-m01'],
    cinematic: ['w-tel-m04', 'w-tel-02'],
    slowmo: ['w-tel-m04', 'w-tel-02'],
    friendship: ['w-tel-m03', 'w-tel-06'],
    gaming: ['w-tel-m02', 'w-tel-01', 'w-tel-m05'],
  },
  English: {
    rangdari: ['w-eng-01', 'w-eng-02'],
    attitude: ['w-eng-01', 'mus-tr-06', 'w-eng-02'],
    royal: ['w-eng-02', 'w-eng-01', 'w-eng-m04'],
    romantic: ['w-eng-03', 'w-eng-m05'],
    sad: ['w-eng-04'],
    wedding: ['w-eng-m05', 'w-eng-03'],
    birthday: ['w-eng-05', 'w-eng-06'],
    viral: ['mus-tr-02', 'mus-tr-04', 'w-eng-06', 'w-eng-m01', 'mus-tr-06'],
    beat_sync: ['w-eng-m01', 'w-eng-06', 'mus-tr-02', 'mus-tr-04'],
    ai_3d: ['w-eng-m02', 'mus-cn-06', 'mus-tr-06'],
    cinematic: ['mus-cn-04', 'mus-cn-06', 'w-eng-m04', 'mus-cn-02'],
    slowmo: ['mus-cn-02', 'w-eng-m04', 'mus-cn-04'],
    friendship: ['w-eng-m03', 'w-eng-05'],
    gaming: ['w-eng-m02', 'mus-tr-06', 'w-eng-06', 'w-eng-01'],
  },
  Haryanvi: {
    rangdari: ['w-har-01', 'w-har-02', 'w-har-03'],
    attitude: ['w-har-02', 'w-har-01', 'w-har-03'],
    royal: ['w-har-03', 'w-har-01'],
    romantic: ['w-har-m01'],
    sad: ['w-har-m02'],
    wedding: ['w-har-m01', 'w-har-04'],
    birthday: ['w-har-04', 'w-har-05'],
    viral: ['w-har-05', 'w-har-04', 'w-har-01'],
    beat_sync: ['w-har-05', 'w-har-04', 'w-har-m04'],
    ai_3d: ['w-har-m04', 'w-har-05'],
    cinematic: ['w-har-m03', 'w-har-03'],
    slowmo: ['w-har-m03', 'w-har-03'],
    friendship: ['w-har-m05', 'w-har-04'],
    gaming: ['w-har-m04', 'w-har-01', 'w-har-02'],
  },
  Marathi: {
    rangdari: ['w-mar-02', 'w-mar-01'],
    attitude: ['w-mar-02', 'w-mar-01'],
    royal: ['w-mar-01', 'w-mar-02'],
    romantic: ['w-mar-04'],
    sad: ['w-mar-m01'],
    wedding: ['w-mar-04', 'w-mar-05'],
    birthday: ['w-mar-05', 'w-mar-m02'],
    viral: ['w-mar-m02', 'w-mar-05', 'w-mar-02'],
    beat_sync: ['w-mar-m02', 'w-mar-01', 'w-mar-m03'],
    ai_3d: ['w-mar-m03', 'w-mar-m02'],
    cinematic: ['w-mar-m04', 'w-mar-01'],
    slowmo: ['w-mar-m04', 'w-mar-01'],
    friendship: ['w-mar-m05', 'w-mar-05'],
    gaming: ['w-mar-m03', 'w-mar-02', 'w-mar-01'],
  },
  Bengali: {
    rangdari: ['w-ben-m01', 'w-ben-05'],
    attitude: ['w-ben-m01', 'w-ben-05'],
    royal: ['w-ben-05', 'w-ben-m01'],
    romantic: ['w-ben-02', 'w-ben-m05'],
    sad: ['w-ben-01'],
    wedding: ['w-ben-m05', 'w-ben-02'],
    birthday: ['w-ben-03', 'w-ben-m02'],
    viral: ['w-ben-m02', 'w-ben-03'],
    beat_sync: ['w-ben-m02', 'w-ben-03', 'w-ben-m03'],
    ai_3d: ['w-ben-m03', 'w-ben-m02'],
    cinematic: ['w-ben-05', 'w-ben-02'],
    slowmo: ['w-ben-05', 'w-ben-01'],
    friendship: ['w-ben-m04', 'w-ben-03'],
    gaming: ['w-ben-m03', 'w-ben-m01'],
  },
  Malayalam: {
    rangdari: ['w-mal-m01', 'w-mal-05'],
    attitude: ['w-mal-m01', 'w-mal-05'],
    royal: ['w-mal-05', 'w-mal-m01'],
    romantic: ['w-mal-01', 'w-mal-m05'],
    sad: ['w-mal-02'],
    wedding: ['w-mal-m05', 'w-mal-01'],
    birthday: ['w-mal-04', 'w-mal-m02'],
    viral: ['w-mal-m02', 'w-mal-04'],
    beat_sync: ['w-mal-m02', 'w-mal-04', 'w-mal-m03'],
    ai_3d: ['w-mal-m03', 'w-mal-m02'],
    cinematic: ['w-mal-05', 'w-mal-01'],
    slowmo: ['w-mal-05', 'w-mal-02'],
    friendship: ['w-mal-m04', 'w-mal-04'],
    gaming: ['w-mal-m03', 'w-mal-m01'],
  },
  Kannada: {
    rangdari: ['w-kan-01', 'w-kan-02'],
    attitude: ['w-kan-01', 'w-kan-02'],
    royal: ['w-kan-02', 'w-kan-01'],
    romantic: ['w-kan-04', 'w-kan-m06'],
    sad: ['w-kan-m01'],
    wedding: ['w-kan-m06', 'w-kan-04'],
    birthday: ['w-kan-m02', 'w-kan-05'],
    viral: ['w-kan-05', 'w-kan-m02', 'w-kan-01'],
    beat_sync: ['w-kan-05', 'w-kan-m02', 'w-kan-m04'],
    ai_3d: ['w-kan-m04', 'w-kan-05'],
    cinematic: ['w-kan-m03', 'w-kan-02'],
    slowmo: ['w-kan-m03', 'w-kan-02'],
    friendship: ['w-kan-m05', 'w-kan-m02'],
    gaming: ['w-kan-m04', 'w-kan-01'],
  },
};

const PALETTES: Array<{ from: string; to: string; accent: string }> = [
  { from: '#2b0909', to: '#0a0a0f', accent: '#ef4444' },
  { from: '#1e1b4b', to: '#090b14', accent: '#a855f7' },
  { from: '#451a03', to: '#0c0a09', accent: '#f59e0b' },
  { from: '#0f172a', to: '#020617', accent: '#38bdf8' },
  { from: '#4c0519', to: '#120518', accent: '#f43f5e' },
  { from: '#064e3b', to: '#07111a', accent: '#10b981' },
  { from: '#3b0764', to: '#0a0a16', accent: '#e879f9' },
  { from: '#172554', to: '#030712', accent: '#60a5fa' },
  { from: '#713f12', to: '#0f0c09', accent: '#fbbf24' },
  { from: '#111827', to: '#020617', accent: '#22d3ee' },
  { from: '#500724', to: '#09090b', accent: '#fb7185' },
  { from: '#134e4a', to: '#040d14', accent: '#2dd4bf' },
];

const TRANSITIONS: TransitionType[] = [
  'zoom_in',
  'flash_white',
  'slide_left',
  'cross_dissolve',
  'wipe',
  'fade',
];

const LUTS: LutPreset[] = [
  'noir_contrast',
  'teal_orange',
  'film_2383',
  'moody_violet',
  'golden_hour',
  'cyber_cobalt',
  'bleach_bypass',
];

const TEXT_TEMPLATES: TextTemplate[] = [
  'title_card',
  'neon_hook',
  'cinema_sub',
  'lower_third',
  'karaoke_bar',
];

const TEXT_ANIMS: TextAnimation[] = ['pop', 'slide_up', 'fade', 'typewriter', 'karaoke'];

const EFFECT_PRESETS: StudioTemplate['effectPreset'][] = [
  'cinematic',
  'glow',
  'glitch',
  'grain',
  'vhs',
  'clean',
];

const ASPECT_ROTATION: AspectRatio[] = ['9:16', '9:16', '16:9', '9:16', '1:1', '9:16'];

const EDITION_LABELS = [
  'Prime Edition',
  '4K Ultra Cut',
  'Pro Beat Mix',
  'Viral Reel FX',
  'Bass Drop Cut',
  'Cinema Grade',
  'Royal Glow',
  'Neon Velocity',
  'Golden Hour',
  'Slow-Mo Master',
  'Shake Sync',
  'Flash Pulse',
  'HD Status Cut',
  'Street Edition',
  'Night Rider',
  'Smooth Ramp',
  'Studio Master',
  'Fire Transition',
  '3D Depth FX',
  'Aura Cut',
  'Hype Drop',
  'Bold Typography',
  'Epic Opener',
  'Lens Flare Pro',
  'Mirror Bounce',
  'Shadow Noir',
  'Prism Split',
  'Turbo Cut',
  'Diamond Spark',
  'Legend Cut',
];

export interface BhojpuriRangdariTheme {
  id: string;
  title: string;
  english: string;
  badge: string;
  accent: string;
  gradientFrom: string;
  gradientTo: string;
  trackIds: string[];
  headlines: string[];
  subtitles: string[];
  fx: NonNullable<StudioTemplate['defaultFx']>;
  speedMode: SpeedMode;
  effectPreset: StudioTemplate['effectPreset'];
  lut: LutPreset;
  transition: TransitionType;
  bpm: number;
}

export const BHOJPURI_RANGDARI_THEMES: BhojpuriRangdariTheme[] = [
  {
    id: 'desi-bhaukal',
    title: 'देसी भौकाल',
    english: 'Desi Bhaukal',
    badge: '🔥',
    accent: '#ef4444',
    gradientFrom: '#450a0a',
    gradientTo: '#09090b',
    trackIds: ['w-bhf-13', 'w-bho-01', 'mus-rg-04', 'w-bho-02'],
    headlines: ['देसी भौकाल 4K', 'असली भौकाल स्टाइल', 'पूरबिया भौकाल किंग', 'भौकाल नाइट वाइब'],
    subtitles: ['Heavy 808 Bass • Shake FX', 'Thunder Entry • Beat Sync', 'High Contrast Noir Look', 'Slow-Mo + Lightning Drop'],
    fx: { lightning: true, cameraShake: true, glowText: true, beatSync: true, effect3D: true },
    speedMode: 'speed_ramp',
    effectPreset: 'cinematic',
    lut: 'noir_contrast',
    transition: 'zoom_in',
    bpm: 94,
  },
  {
    id: 'rangdari-status',
    title: 'रंगदारी स्टेटस',
    english: 'Rangdari Status',
    badge: '💪',
    accent: '#f97316',
    gradientFrom: '#431407',
    gradientTo: '#0c0a09',
    trackIds: ['w-bhf-11', 'w-bhf-16', 'mus-rg-02', 'w-bho-01'],
    headlines: ['रंगदारी स्टेटस 4K', 'सिस्टम हैंग रंगदारी', 'खौफनाक रंगदारी लुक', 'रंगदार अंदाज रील्स'],
    subtitles: ['Sub Bass Drop • Dark Grade', 'Trap Noir • Camera Shake', 'Power Flash Cut Sync', 'Full Screen HD Status'],
    fx: { lightning: true, cameraShake: true, glowText: true, beatSync: true, motionBlur: true },
    speedMode: 'slowmo',
    effectPreset: 'grain',
    lut: 'bleach_bypass',
    transition: 'flash_white',
    bpm: 96,
  },
  {
    id: 'royal-entry',
    title: 'रॉयल एंट्री',
    english: 'Royal Entry',
    badge: '👑',
    accent: '#fbbf24',
    gradientFrom: '#451a03',
    gradientTo: '#090b14',
    trackIds: ['w-bhf-14', 'w-bhf-18', 'w-bho-09', 'w-bhf-12'],
    headlines: ['रॉयल एंट्री किंग', 'शाही बारात स्वैग', 'महाराजा वॉक 4K', 'रॉयल VIP आगमन'],
    subtitles: ['Golden Brass • Slow-Mo Walk', 'Crown Fanfare • 3D Glow', 'Grand Wedding & Car Entry', 'Imperial Bass Sync'],
    fx: { glowText: true, effect3D: true, motionBlur: true, beatSync: true },
    speedMode: 'slowmo',
    effectPreset: 'glow',
    lut: 'golden_hour',
    transition: 'cross_dissolve',
    bpm: 92,
  },
  {
    id: 'dabang-andaz',
    title: 'दबंग अंदाज',
    english: 'Dabang Andaz',
    badge: '😎',
    accent: '#dc2626',
    gradientFrom: '#3b0764',
    gradientTo: '#09090b',
    trackIds: ['w-bhf-12', 'w-bhf-15', 'mus-rg-02', 'w-bho-02'],
    headlines: ['दबंग अंदाज प्रो', 'दबंग बॉयज एंथम', 'बेखौफ दबंग कट', 'दबंगई फुल एचडी'],
    subtitles: ['Brass Drop • Hard Shake', 'Street Anthem • Velocity', 'Heavy Dholak 808 Sync', 'Sigma Slow-Mo Impact'],
    fx: { cameraShake: true, lightning: true, beatSync: true, glowText: true },
    speedMode: 'speed_ramp',
    effectPreset: 'cinematic',
    lut: 'noir_contrast',
    transition: 'slide_left',
    bpm: 100,
  },
  {
    id: 'bhojpuri-swag',
    title: 'भोजपुरी स्वैग',
    english: 'Bhojpuri Swag',
    badge: '⚡',
    accent: '#a855f7',
    gradientFrom: '#2e1065',
    gradientTo: '#020617',
    trackIds: ['w-bhf-08', 'w-bhf-02', 'w-bho-03', 'w-bhf-15'],
    headlines: ['भोजपुरी स्वैग 808', 'देसी राजा स्वैग', 'शेर वाला स्वैग', 'स्वैग मास्टर रील'],
    subtitles: ['Hello Swag • Fast Cuts', 'Heavy Bass • Neon Glow', 'Fearless Drop • 60fps', 'Boys Attitude Reel FX'],
    fx: { glowText: true, cameraShake: true, beatSync: true, motionBlur: true },
    speedMode: 'speed_ramp',
    effectPreset: 'glitch',
    lut: 'moody_violet',
    transition: 'zoom_in',
    bpm: 106,
  },
  {
    id: 'black-car-cinematic',
    title: 'ब्लैक कार सिनेमैटिक',
    english: 'Black Car Cinematic',
    badge: '🚘',
    accent: '#38bdf8',
    gradientFrom: '#0f172a',
    gradientTo: '#020617',
    trackIds: ['w-bhf-17', 'w-bhf-06', 'w-bho-m02', 'mus-rg-04'],
    headlines: ['ब्लैक कार सिनेमैटिक', 'नाइट ड्राइव 4K रील', 'काली गाड़ी भौकाल', 'स्पीड कार एंट्री'],
    subtitles: ['Headlight Flare • Slow-Mo', 'Dark Night Color Grade', 'Ganga Ghat Aerial Vibe', 'Cinematic Bass Pulse'],
    fx: { motionBlur: true, glowText: true, effect3D: true, beatSync: true },
    speedMode: 'slowmo',
    effectPreset: 'cinematic',
    lut: 'teal_orange',
    transition: 'wipe',
    bpm: 84,
  },
  {
    id: '3d-name-editing',
    title: '3D नेम एडिटिंग',
    english: '3D Name Editing',
    badge: '🧊',
    accent: '#22d3ee',
    gradientFrom: '#083344',
    gradientTo: '#090b14',
    trackIds: ['w-bho-m03', 'w-bhf-14', 'w-bhf-13', 'w-bhf-02'],
    headlines: ['3D नेम स्टाइल 4K', 'नियॉन 3D टाइटल', 'फायर 3D नेम इंट्रो', 'गोल्डन 3D नाम'],
    subtitles: ['Depth Parallax • Neon Rim', '3D Royal Text Animation', 'Thunder Glow Typography', 'Beat Pulse Logo Reveal'],
    fx: { effect3D: true, glowText: true, lightning: true, beatSync: true },
    speedMode: 'normal',
    effectPreset: 'glow',
    lut: 'cyber_cobalt',
    transition: 'zoom_in',
    bpm: 124,
  },
  {
    id: 'bhojpuri-beat-sync',
    title: 'भोजपुरी बीट सिंक',
    english: 'Bhojpuri Beat Sync',
    badge: '🥁',
    accent: '#10b981',
    gradientFrom: '#064e3b',
    gradientTo: '#090b14',
    trackIds: ['w-bhf-05', 'w-bhf-10', 'w-bhf-04', 'w-bho-10'],
    headlines: ['भोजपुरी बीट सिंक', 'कमरिया बीट ड्रॉप', 'डीजे धमाल सिंक', 'वायरल धमाका कट'],
    subtitles: ['DJ Dholak • Flash Sync', 'Auto Photo Beat Cuts', 'Viral Party Transitions', 'High BPM Dance Edit'],
    fx: { beatSync: true, cameraShake: true, motionBlur: true, glowText: true },
    speedMode: 'speed_ramp',
    effectPreset: 'glitch',
    lut: 'teal_orange',
    transition: 'flash_white',
    bpm: 126,
  },
];

const BHOJPURI_EDITION_SUFFIX = ['Pro 4K', 'VIP Cut', 'Ultra FX', 'Bass Mix'];

export const BHOJPURI_RANGDARI_SPECIAL: StudioTemplate[] = BHOJPURI_RANGDARI_THEMES.flatMap(
  (theme, tIdx) =>
    theme.trackIds.map((trackId, eIdx) => {
      const ratio: AspectRatio = eIdx === 2 ? '16:9' : eIdx === 3 ? '1:1' : '9:16';
      const fps: ExportFps = eIdx % 2 === 0 ? 60 : 30;
      const duration = 12 + ((tIdx * 2 + eIdx * 3) % 14);
      const badges: TemplateBadge[] =
        eIdx === 0 ? ['Trending', 'Popular'] : eIdx === 1 ? ['New', 'Free'] : ['Popular', 'Free'];
      return {
        id: `bho-rg-sp-${theme.id}-${eIdx + 1}`,
        name: `${theme.title} ${BHOJPURI_EDITION_SUFFIX[eIdx]}`,
        category: 'Social Media Center',
        subcategory: 'भोजपुरी रंगदारी स्पेशल',
        description: `${theme.english} (${theme.title}) • Auto beat-sync transitions, ${theme.effectPreset} FX & matched Bhojpuri royalty-free bass track.`,
        aspectRatio: ratio,
        fps,
        duration,
        gradientFrom: theme.gradientFrom,
        gradientTo: theme.gradientTo,
        accentColor: theme.accent,
        headline: theme.headlines[eIdx],
        subtitle: theme.subtitles[eIdx],
        textTemplate: TEXT_TEMPLATES[(tIdx + eIdx) % TEXT_TEMPLATES.length],
        textAnimation: TEXT_ANIMS[(tIdx + eIdx) % TEXT_ANIMS.length],
        transition: theme.transition,
        lut: theme.lut,
        effectPreset: theme.effectPreset,
        badges,
        popularity: 99 - tIdx - eIdx * 0.5,
        createdAt: 1735000000000 + (80 - tIdx * 8 - eIdx) * 86400000,
        keywords: [
          'bhojpuri',
          'भोजपुरी',
          'rangdari',
          'रंगदारी',
          'bhaukal',
          'भौकाल',
          'dabang',
          'दबंग',
          'special',
          theme.id,
          theme.title,
          theme.english.toLowerCase(),
          'beat sync',
          '3d',
          'royal entry',
        ],
        mood: theme.english,
        musicMood: theme.id === 'bhojpuri-beat-sync' ? 'energetic' : 'attitude',
        musicLanguage: 'Bhojpuri',
        assignedMusicId: trackId,
        bpm: theme.bpm + eIdx * 2,
        speedMode: theme.speedMode,
        defaultFx: theme.fx,
        resolutionTag: eIdx === 3 ? '1080p' : '4K',
        usageCount: 42000 + (8 - tIdx) * 3400 + (4 - eIdx) * 1900,
      };
    })
);

export interface RequestedCategorySpec {
  id: string;
  label: string;
  english: string;
  studioCategory: TemplateCategory;
  moodBucket: TrackMoodBucket;
  musicMood: NonNullable<StudioTemplate['musicMood']>;
  fixedLanguage?: CoreMusicLanguage;
  speedMode: SpeedMode;
  bpmBase: number;
  fx: NonNullable<StudioTemplate['defaultFx']>;
  keywords: string[];
  headlines: string[];
  subtitles: string[];
}

export const REQUESTED_20_CATEGORIES: RequestedCategorySpec[] = [
  {
    id: 'bho-rangdari',
    label: 'भोजपुरी रंगदारी और भौकाल',
    english: 'Bhojpuri Rangdari & Bhaukal',
    studioCategory: 'Social Media Center',
    moodBucket: 'rangdari',
    musicMood: 'attitude',
    fixedLanguage: 'Bhojpuri',
    speedMode: 'speed_ramp',
    bpmBase: 96,
    fx: { lightning: true, cameraShake: true, glowText: true, beatSync: true },
    keywords: ['भोजपुरी रंगदारी', 'भौकाल', 'bhojpuri rangdari', 'bhaukal', 'dabang', 'gangster', 'status', 'reels'],
    headlines: ['भौकाल 4K', 'रंगदारी किंग', 'असली सिस्टम', 'देसी पावर', 'खौफनाक लुक', 'शेर की एंट्री'],
    subtitles: ['Heavy 808 Bass Drop', 'Thunder Lightning Cut', 'Dark Noir Contrast', 'Beat Sync Shake FX', 'Ultra HD Status Cut', 'Slow-Mo Power Walk'],
  },
  {
    id: 'bho-dabangai',
    label: 'भोजपुरी दबंगई स्टेटस',
    english: 'Bhojpuri Dabangai Status',
    studioCategory: 'Social Media Center',
    moodBucket: 'attitude',
    musicMood: 'attitude',
    fixedLanguage: 'Bhojpuri',
    speedMode: 'slowmo',
    bpmBase: 98,
    fx: { cameraShake: true, lightning: true, glowText: true, beatSync: true },
    keywords: ['भोजपुरी दबंगई', 'दबंगई स्टेटस', 'bhojpuri dabangai', 'dabang', 'attitude', 'swag', 'boys status'],
    headlines: ['दबंगई स्टेटस', 'बेखौफ अंदाज', 'माफिया स्वैग', 'फुल पावर मोड', 'रॉयल दबंग', 'सिग्मा बॉस'],
    subtitles: ['Street Anthem Beat', 'Slow-Mo Sunglasses Drop', 'High Contrast Bass FX', 'Bold Title Card Reveal', 'Fire Flash Transition', '60fps Attitude Cut'],
  },
  {
    id: 'bho-romantic',
    label: 'भोजपुरी रोमांटिक',
    english: 'Bhojpuri Romantic',
    studioCategory: 'Video Editing',
    moodBucket: 'romantic',
    musicMood: 'romantic',
    fixedLanguage: 'Bhojpuri',
    speedMode: 'slowmo',
    bpmBase: 82,
    fx: { glowText: true, beatSync: true },
    keywords: ['भोजपुरी रोमांटिक', 'bhojpuri romantic', 'love', 'couple', 'प्यार', 'रोमांटिक', 'shaadi', 'status'],
    headlines: ['प्यार वाला पल', 'लाल चुनरिया लव', 'दिल की धड़कन', 'सपनों की जोड़ी', 'तेरा साथ सदा', 'रोमांटिक रील'],
    subtitles: ['Soft Bansuri Melody', 'Warm Golden Glow LUT', 'Dreamy Dissolve Sync', 'Couple Photo Beat Cuts', 'Heartlight Bokeh FX', 'HD Love Status'],
  },
  {
    id: 'bho-sad',
    label: 'भोजपुरी सैड स्टेटस',
    english: 'Bhojpuri Sad Status',
    studioCategory: 'Text & Typography',
    moodBucket: 'sad',
    musicMood: 'chill',
    fixedLanguage: 'Bhojpuri',
    speedMode: 'slowmo',
    bpmBase: 68,
    fx: { glowText: true, motionBlur: true },
    keywords: ['भोजपुरी सैड', 'सैड स्टेटस', 'bhojpuri sad', 'emotional', 'dard', 'alone', 'heartbreak', 'shayari'],
    headlines: ['दर्द भरी रात', 'अधूरी कहानी', 'खामोश यादें', 'टूटे दिल का हाल', 'नदी किनारे गम', 'बेवफा स्टेटस'],
    subtitles: ['Emotional Piano Keys', 'Raindrop Mood Grade', 'Slow Fade Typography', 'Lyrical Shayari Cut', 'Deep Feeling Strings', 'Minimal Dark Status'],
  },
  {
    id: 'bho-viral',
    label: 'भोजपुरी वायरल रील्स',
    english: 'Bhojpuri Viral Reels',
    studioCategory: 'Social Media Center',
    moodBucket: 'viral',
    musicMood: 'energetic',
    fixedLanguage: 'Bhojpuri',
    speedMode: 'speed_ramp',
    bpmBase: 124,
    fx: { beatSync: true, cameraShake: true, motionBlur: true, glowText: true },
    keywords: ['भोजपुरी वायरल', 'वायरल रील्स', 'bhojpuri viral', 'trending reels', 'dance', 'dj', 'beat sync', 'shorts'],
    headlines: ['वायरल धमाका', 'ट्रेंडिंग रील', 'कमरिया बीट', 'डीजे रीमिक्स कट', 'धमाल डांस सिंक', 'इंस्टा वायरल 4K'],
    subtitles: ['126 BPM Party Drop', 'Auto Beat Flash Cuts', 'Zoom Bounce Transition', 'Viral Reels Safe Zone', 'Dholak Energy Sync', '60fps Smooth Export'],
  },
  {
    id: 'hin-romantic',
    label: 'हिंदी रोमांटिक',
    english: 'Hindi Romantic',
    studioCategory: 'Video Editing',
    moodBucket: 'romantic',
    musicMood: 'romantic',
    fixedLanguage: 'Hindi',
    speedMode: 'slowmo',
    bpmBase: 80,
    fx: { glowText: true, beatSync: true },
    keywords: ['हिंदी रोमांटिक', 'hindi romantic', 'love', 'couple', 'bollywood', 'shayari', 'प्यार', 'status'],
    headlines: ['तेरी मेरी कहानी', 'चाँदनी रातें', 'पहली मोहब्बत', 'दिल से दिल तक', 'खूबसूरत सफर', 'रोमांटिक 4K'],
    subtitles: ['Dreamy Flute Swell', 'Velvet Acoustic Vibes', 'Golden Hour Film LUT', 'Soft Fade Photo Cuts', 'Lyrical Subtitle Style', 'HD Couple Reel'],
  },
  {
    id: 'pun-attitude',
    label: 'पंजाबी एटीट्यूड',
    english: 'Punjabi Attitude',
    studioCategory: 'Social Media Center',
    moodBucket: 'attitude',
    musicMood: 'attitude',
    fixedLanguage: 'Punjabi',
    speedMode: 'speed_ramp',
    bpmBase: 102,
    fx: { cameraShake: true, lightning: true, glowText: true, beatSync: true },
    keywords: ['पंजाबी एटीट्यूड', 'punjabi attitude', 'swag', 'dhol', 'bhangra', 'gangster', 'patiala', 'reels'],
    headlines: ['चंडीगढ़ स्वैग', 'पटियाला शाही', 'पंजाब ढोल बेस', 'नो फियर एटीट्यूड', 'मस्टैंग राइडर', 'बॉस वाइब प्रो'],
    subtitles: ['Heavy Dhol Bass Drop', 'Noir High Contrast', 'Power Shake Transitions', '60fps Swag Walk FX', 'Street Pulse 808', '4K Attitude Reel'],
  },
  {
    id: 'tam-trending',
    label: 'तमिल ट्रेंडिंग',
    english: 'Tamil Trending',
    studioCategory: 'Social Media Center',
    moodBucket: 'viral',
    musicMood: 'energetic',
    fixedLanguage: 'Tamil',
    speedMode: 'speed_ramp',
    bpmBase: 124,
    fx: { beatSync: true, cameraShake: true, glowText: true, motionBlur: true },
    keywords: ['तमिल ट्रेंडिंग', 'tamil trending', 'kollywood', 'mass', 'kuthu', 'reels', 'beat sync', 'chennai'],
    headlines: ['चेन्नई मास 4K', 'तमिल कुत्थु बीट', 'हीरो एंट्री कट', 'वायरल मॉलिवुड', 'मास फ्लैश सिंक', 'टॉप ट्रेंडिंग रील'],
    subtitles: ['Mass Thappu Drop', 'Fast Kuthu Beat Cuts', 'Neon Glitch Velocity', 'Heroic Brass Zoom', 'Vibrant Cinema LUT', '60fps Reels Export'],
  },
  {
    id: 'tel-trending',
    label: 'तेलुगु ट्रेंडिंग',
    english: 'Telugu Trending',
    studioCategory: 'Social Media Center',
    moodBucket: 'viral',
    musicMood: 'energetic',
    fixedLanguage: 'Telugu',
    speedMode: 'speed_ramp',
    bpmBase: 122,
    fx: { beatSync: true, lightning: true, glowText: true, effect3D: true },
    keywords: ['तेलुगु ट्रेंडिंग', 'telugu trending', 'tollywood', 'mass', 'thunder', 'reels', 'hyderabad', 'shorts'],
    headlines: ['डेक्कन मास थंडर', 'टॉलीवुड राइज़ 4K', 'वायरल बास सिंक', 'ब्लॉकबस्टर कट', 'हैदराबाद नियॉन', 'सुपरहीरो एंट्री'],
    subtitles: ['Blockbuster Bass Rise', 'Thunder Beat Transitions', '3D Neon Title Reveal', 'Tollywood Action LUT', 'Power Zoom Sync', 'HD Trending Status'],
  },
  {
    id: 'eng-viral',
    label: 'इंग्लिश वायरल रील्स',
    english: 'English Viral Reels',
    studioCategory: 'Social Media Center',
    moodBucket: 'viral',
    musicMood: 'energetic',
    fixedLanguage: 'English',
    speedMode: 'speed_ramp',
    bpmBase: 126,
    fx: { beatSync: true, motionBlur: true, glowText: true, effect3D: true },
    keywords: ['इंग्लिश वायरल', 'english viral reels', 'shorts', 'edm', 'neon', 'trending', 'beat sync', 'aesthetic'],
    headlines: ['VIRAL DROP 4K', 'NEON PULSE PRO', 'TURBO HOOK EDIT', 'ELECTRIC GLITCH', 'MIDNIGHT VIBE', 'GLOBAL TREND'],
    subtitles: ['128 BPM Future EDM', 'Fast Velocity Ramps', 'Cyber Cobalt Grade', 'Clean Kinetic Type', 'RGB Flash Beat Sync', 'Seamless Reel Loop'],
  },
  {
    id: 'cinematic-3d',
    label: '3D सिनेमैटिक',
    english: '3D Cinematic',
    studioCategory: 'Video Editing',
    moodBucket: 'ai_3d',
    musicMood: 'cinematic',
    speedMode: 'slowmo',
    bpmBase: 112,
    fx: { effect3D: true, glowText: true, motionBlur: true, beatSync: true },
    keywords: ['3d सिनेमैटिक', '3d cinematic', '3d', 'parallax', 'depth', 'imax', '4k', 'neon', 'film'],
    headlines: ['3D होलोग्राम 4K', 'सिनेमैटिक डेप्थ', 'IMAX 3D प्रो', 'फ्यूचर ग्रिड 3D', 'पैरालैक्स रीवील', 'अल्ट्रा 3D लुक'],
    subtitles: ['3D Camera Parallax FX', 'Hologram Neon Glow', 'IMAX Film Color LUT', 'Volumetric Light Sweep', 'Smooth Depth Zoom', '4K Ultra HD Master'],
  },
  {
    id: 'velocity-edit',
    label: 'वेलोसिटी एडिटिंग',
    english: 'Velocity Editing',
    studioCategory: 'Video Editing',
    moodBucket: 'beat_sync',
    musicMood: 'energetic',
    speedMode: 'speed_ramp',
    bpmBase: 126,
    fx: { motionBlur: true, beatSync: true, cameraShake: true },
    keywords: ['वेलोसिटी एडिटिंग', 'velocity editing', 'speed ramp', 'smooth ramp', 'beat', 'twixtor', 'flash'],
    headlines: ['वेलोसिटी प्रो 60fps', 'स्मूथ स्पीड रैंप', 'अल्ट्रा वेलोसिटी', 'टर्बो बीट रैंप', 'ग्लो वेलोसिटी', 'एडवांस कट सिंक'],
    subtitles: ['Auto Speed Ramp Curve', 'Optical Motion Blur', 'Beat-Locked Keyframes', 'Sharp Zoom Punch FX', '60fps Fluid Playback', 'Trend Ready Format'],
  },
  {
    id: 'slow-motion',
    label: 'स्लो मोशन',
    english: 'Slow Motion',
    studioCategory: 'Video Editing',
    moodBucket: 'slowmo',
    musicMood: 'cinematic',
    speedMode: 'slowmo',
    bpmBase: 78,
    fx: { motionBlur: true, glowText: true },
    keywords: ['स्लो मोशन', 'slow motion', 'slowmo', 'smooth slow', 'cinematic', '4k', 'walk', 'entry'],
    headlines: ['सिल्की स्लो मोशन', 'सिनेमैटिक स्लो-मो', 'ड्रीम स्लो वॉक', 'अल्ट्रा स्मूथ 4K', 'गोल्डन स्लो कट', 'फ्लो मोशन प्रो'],
    subtitles: ['0.4x Smooth Time Stretch', 'Warm Film 2383 LUT', 'Atmospheric Glow Overlay', 'Subtle Lens Flare', 'Crisp Frame Blend', 'Widescreen & Reel Ready'],
  },
  {
    id: 'beat-sync',
    label: 'बीट सिंक',
    english: 'Beat Sync',
    studioCategory: 'Social Media Center',
    moodBucket: 'beat_sync',
    musicMood: 'energetic',
    speedMode: 'speed_ramp',
    bpmBase: 124,
    fx: { beatSync: true, cameraShake: true, glowText: true },
    keywords: ['बीट सिंक', 'beat sync', 'beat drop', 'flash', 'shake', 'auto cut', 'bpm', 'photo dump'],
    headlines: ['ऑटो बीट सिंक', 'बीट ड्रॉप फ्लैश', 'रिदम कट प्रो', 'डबल बीट पंच', 'पल्स सिंक 4K', 'म्यूजिक लॉक एडिट'],
    subtitles: ['BPM Locked Photo Slots', 'White Flash Beat Cuts', 'Micro Camera Shake', 'Zero-Drift Audio Lock', 'Auto Transition Timing', 'Export With Same Song'],
  },
  {
    id: 'birthday-special',
    label: 'बर्थडे स्पेशल',
    english: 'Birthday Special',
    studioCategory: 'Photo Editing',
    moodBucket: 'birthday',
    musicMood: 'festive',
    speedMode: 'normal',
    bpmBase: 120,
    fx: { glowText: true, beatSync: true, effect3D: true },
    keywords: ['बर्थडे स्पेशल', 'birthday special', 'happy birthday', 'hbd', 'जन्मदिन', 'cake', 'party', 'wish'],
    headlines: ['हैप्पी बर्थडे 4K', 'जन्मदिन मुबारक', 'स्पेशल डे रील', 'सेलिब्रेशन ग्लो', 'बेस्ट विशेज प्रो', 'रॉयल बर्थडे'],
    subtitles: ['Joyful Celebration Beat', 'Sparkle Confetti Title', 'Warm Golden Memory LUT', 'Multi-Photo Slideshow', '3D Glowing Cake Wish', 'Ready To Share Status'],
  },
  {
    id: 'wedding-special',
    label: 'वेडिंग स्पेशल',
    english: 'Wedding Special',
    studioCategory: 'Video Editing',
    moodBucket: 'wedding',
    musicMood: 'romantic',
    speedMode: 'slowmo',
    bpmBase: 84,
    fx: { glowText: true, effect3D: true },
    keywords: ['वेडिंग स्पेशल', 'wedding special', 'shaadi', 'शादी', 'bride', 'groom', 'couple', 'haldi', 'sangeet'],
    headlines: ['शुभ विवाह 4K', 'शाही शादी फिल्म', 'वेडिंग हाईलाइट्स', 'हल्दी & संगीत', 'ब्राइड ग्रूम लव', 'फॉरेवर टुगेदर'],
    subtitles: ['Royal Wedding Strings', 'Golden Palace Color LUT', 'Elegant Serif Title Card', 'Soft Cross Dissolves', 'Slow-Mo Cinema Moments', '4K Keepsake Export'],
  },
  {
    id: 'friendship',
    label: 'फ्रेंडशिप',
    english: 'Friendship',
    studioCategory: 'Photo Editing',
    moodBucket: 'friendship',
    musicMood: 'energetic',
    speedMode: 'normal',
    bpmBase: 114,
    fx: { glowText: true, beatSync: true },
    keywords: ['फ्रेंडशिप', 'friendship', 'dosti', 'दोस्ती', 'yaari', 'यारी', 'friends', 'bestie', 'memories'],
    headlines: ['सच्ची दोस्ती 4K', 'याराना स्पेशल', 'भाईचारा वाइब्स', 'बेस्ट फ्रेंड्स', 'मेमोरी डंप रील', 'फॉरेवर यारी'],
    subtitles: ['Feel-Good Friendship Beat', 'Polaroid Memory Cuts', 'Warm Sunset Grade', 'Multi-Photo Squad Slots', 'Cheerful Pop Typography', 'Shareable Status Cut'],
  },
  {
    id: 'ai-photo-anim',
    label: 'AI फोटो एनिमेशन',
    english: 'AI Photo Animation',
    studioCategory: 'Graphic Design',
    moodBucket: 'ai_3d',
    musicMood: 'cinematic',
    speedMode: 'slowmo',
    bpmBase: 118,
    fx: { effect3D: true, glowText: true, motionBlur: true, beatSync: true },
    keywords: ['ai फोटो एनिमेशन', 'ai photo animation', 'ai effects', '3d photo', 'zoom', 'smart edit', 'auto'],
    headlines: ['AI फोटो मोशन 4K', 'स्मार्ट AI डेप्थ', 'नियॉन AI पोर्ट्रेट', 'AI ज़ूम ट्रांजिशन', 'मैजिक फ्रेम AI', 'डायनेमिक फोटो FX'],
    subtitles: ['Ken Burns 3D Motion', 'Cyber Neon Edge Glow', 'Smart Beat Animation', 'Auto Photo Slot Fill', 'Ultra Crisp Upscale Feel', 'WaterMark-Free Export'],
  },
  {
    id: 'gaming-montage',
    label: 'गेमिंग मोंटाज',
    english: 'Gaming Montage',
    studioCategory: 'Video Editing',
    moodBucket: 'gaming',
    musicMood: 'energetic',
    speedMode: 'speed_ramp',
    bpmBase: 122,
    fx: { cameraShake: true, lightning: true, motionBlur: true, beatSync: true, effect3D: true },
    keywords: ['गेमिंग मोंटाज', 'gaming montage', 'bgmi', 'free fire', 'esports', 'clutch', 'kill sync', 'glitch'],
    headlines: ['गेमिंग क्लच 4K', 'ईस्पोर्ट्स मोंटाज', 'किल बीट सिंक', 'प्रो हेडशॉट FX', 'नियॉन गेमर कट', 'रैंपेज हाइप'],
    subtitles: ['RGB Glitch + Shake FX', 'Kill-Sync Flash Drop', 'Electric Cyber Synth', 'Speed Ramp Frag Cuts', '60fps High Refresh Look', 'YouTube & Reels Ready'],
  },
  {
    id: 'royal-entry',
    label: 'रॉयल एंट्री',
    english: 'Royal Entry',
    studioCategory: 'Video Editing',
    moodBucket: 'royal',
    musicMood: 'attitude',
    speedMode: 'slowmo',
    bpmBase: 92,
    fx: { glowText: true, effect3D: true, lightning: true, motionBlur: true, beatSync: true },
    keywords: ['रॉयल एंट्री', 'royal entry', 'vip', 'king', 'maharaja', 'luxury', 'gold', 'car entry', 'slowmo'],
    headlines: ['रॉयल एंट्री 4K', 'VIP किंग आगमन', 'शाही सवारी प्रो', 'लक्ज़री गोल्ड कट', 'महाराजा स्टाइल', 'इंपीरियल एंट्री'],
    subtitles: ['Royal Brass Fanfare', 'Slow-Mo Hero Walk', 'Golden Rim Glow LUT', 'Thunder Drop Impact', 'Luxury 3D Title Card', 'Cinema 4K Export'],
  },
];

function build600Templates(): StudioTemplate[] {
  const out: StudioTemplate[] = [];
  const baseCreated = 1734000000000;

  REQUESTED_20_CATEGORIES.forEach((spec, catIdx) => {
    for (let i = 0; i < 30; i++) {
      const lang: CoreMusicLanguage = spec.fixedLanguage
        ? spec.fixedLanguage
        : CORE_MUSIC_LANGUAGES[(i + catIdx * 3) % CORE_MUSIC_LANGUAGES.length];

      const pool = VERIFIED_TRACK_POOL[lang][spec.moodBucket];
      const assignedMusicId = pool[(i + catIdx) % pool.length];

      const pal = PALETTES[(catIdx * 5 + i * 3) % PALETTES.length];
      const ratio = ASPECT_ROTATION[(catIdx + i) % ASPECT_ROTATION.length];
      const fps: ExportFps = i % 3 === 0 ? 60 : 30;
      const duration = 8 + ((catIdx * 3 + i * 2) % 21); // 8s..28s
      const edition = EDITION_LABELS[i % EDITION_LABELS.length];
      const headlineBase = spec.headlines[i % spec.headlines.length];
      const subtitleBase = spec.subtitles[(i + catIdx) % spec.subtitles.length];

      const badges: TemplateBadge[] =
        i < 6
          ? ['Trending', 'Popular']
          : i < 12
          ? ['New', 'Free']
          : i < 20
          ? ['Popular', 'Free']
          : ['Free'];

      const displayLangTag = spec.fixedLanguage ? '' : ` · ${lang}`;
      const name = `${spec.label}${displayLangTag} — ${edition} #${i + 1}`;

      out.push({
        id: `tpl-${spec.id}-${String(i + 1).padStart(2, '0')}`,
        name,
        category: spec.studioCategory,
        subcategory: spec.label,
        description: `${spec.english} • ${subtitleBase} • Locked ${lang} royalty-free audio & beat-synced transitions.`,
        aspectRatio: ratio,
        fps,
        duration,
        gradientFrom: pal.from,
        gradientTo: pal.to,
        accentColor: pal.accent,
        headline: headlineBase,
        subtitle: `${subtitleBase} • ${lang}`,
        textTemplate: TEXT_TEMPLATES[(catIdx + i) % TEXT_TEMPLATES.length],
        textAnimation: TEXT_ANIMS[(catIdx * 2 + i) % TEXT_ANIMS.length],
        transition: TRANSITIONS[(catIdx + i) % TRANSITIONS.length],
        lut: LUTS[(catIdx * 2 + i) % LUTS.length],
        effectPreset: EFFECT_PRESETS[(catIdx + i) % EFFECT_PRESETS.length],
        badges,
        popularity: 95 - Math.floor((catIdx + i * 0.7) % 35),
        createdAt: baseCreated - (catIdx * 30 + i) * 3600000 * 6,
        keywords: [
          ...spec.keywords,
          spec.label.toLowerCase(),
          spec.english.toLowerCase(),
          lang.toLowerCase(),
          edition.toLowerCase(),
          ratio,
        ],
        mood: spec.english,
        musicMood: spec.musicMood,
        musicLanguage: lang,
        assignedMusicId,
        bpm: spec.bpmBase + ((i * 3) % 10),
        speedMode: spec.speedMode,
        defaultFx: spec.fx,
        resolutionTag: i % 4 === 3 ? '1080p' : '4K',
        usageCount: 12000 + (30 - i) * 1450 + (20 - catIdx) * 900,
      });
    }
  });

  return out;
}

export const STUDIO_TEMPLATE_CATALOG: StudioTemplate[] = build600Templates();

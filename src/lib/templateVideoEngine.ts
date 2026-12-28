import type {
  ExportResOption,
  SpeedMode,
  StudioTemplate,
  SubtitleCue,
  TemplateCustomization,
  VoiceEffectType,
} from '../data/templateLibrary';
import type { AspectRatio, LutPreset, TextAnimation, TextTemplate, TransitionType } from '../components/pro-editor/types';
import { getThemeAudioPack, type MusicTrackStyle, type SfxPresetId } from '../data/themeAudioPacks';
import {
  getDefaultSongForTemplate,
  resolveStrictAssignedSong,
  resolveTrackAudioUrl,
} from '../data/smartMusicLibrary';
import { getMusicTrackUrl } from './musicTrackUrl';
import { playThemeSfx, startThemeMusic, type ThemeMusicController } from './templateAudioEngine';
import { resolveVideoEffects } from '../data/videoEffects500';
import {
  buildCombinedFilterCss,
  computeCombinedMotion,
  renderActiveEffectsOverlays,
  resolveActiveTextStyle,
} from './realEffectsRenderer';

export type MusicMood = 'cinematic' | 'devotional' | 'festive' | 'attitude' | 'energetic' | 'romantic' | 'chill';

export interface MediaClipInput {
  id: string;
  url: string;
  type: 'video' | 'image';
  name: string;
  duration?: number;
}

export interface RenderFrameState {
  tpl: StudioTemplate;
  custom: TemplateCustomization;
  time: number; // current playback second (0..duration)
  duration: number;
  mediaEl: HTMLVideoElement | HTMLImageElement | null;
  mediaWidth: number;
  mediaHeight: number;
  isVideo: boolean;
  bgImageEl?: HTMLImageElement | null;
}

export interface ExportResult {
  blob: Blob;
  url: string;
  mimeType: string;
  extension: 'mp4' | 'webm';
  isMp4: boolean;
  fileName: string;
  width: number;
  height: number;
  fps: number;
  resolution: ExportResOption;
}

export const STICKER_PRESETS: string[] = [
  '',
  '4K ULTRA',
  '👑 ROYAL',
  '🔥 TRENDING',
  '⚡ POWER',
  '😎 ATTITUDE',
  '🔱 MAHADEV',
  '🚩 BAJRANG BALI',
  '🎂 HBD',
  '💍 WEDDING',
  '🎬 CINEMA',
];

export const VOICE_EFFECT_OPTIONS: Array<{ id: VoiceEffectType; label: string; desc: string }> = [
  { id: 'none', label: 'Original', desc: 'Clean natural sound' },
  { id: 'deep_boss', label: 'Deep Boss', desc: 'Heavy bass attitude voice' },
  { id: 'echo_hall', label: 'Echo Hall', desc: 'Temple / cinematic reverb' },
  { id: 'robot', label: 'Cyber Robot', desc: 'Metallic synth modulation' },
  { id: 'radio', label: 'Vintage Radio', desc: 'Warm lo-fi bandpass' },
  { id: 'chipmunk', label: 'Bright High', desc: 'Crisp high-energy lift' },
];

export function getExportDimensions(
  aspectRatio: AspectRatio,
  resolution: ExportResOption = '720p'
): { width: number; height: number } {
  const shortSide = resolution === '4k' ? 2160 : resolution === '2k' ? 1440 : resolution === '1080p' ? 1080 : 720;
  if (aspectRatio === '9:16') {
    const w = shortSide;
    const h = Math.round((shortSide * 16) / 9);
    return { width: w, height: h };
  }
  if (aspectRatio === '1:1') {
    return { width: shortSide, height: shortSide };
  }
  const h = shortSide;
  const w = Math.round((shortSide * 16) / 9);
  return { width: w, height: h };
}

export function detectBestVideoRecorderMime(): { mimeType: string; extension: 'mp4' | 'webm'; isMp4: boolean } {
  if (typeof MediaRecorder === 'undefined') {
    return { mimeType: '', extension: 'webm', isMp4: false };
  }
  const mp4Candidates = [
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4;codecs=h264,aac',
    'video/mp4;codecs=avc1',
    'video/mp4',
  ];
  for (const m of mp4Candidates) {
    try {
      if (MediaRecorder.isTypeSupported(m)) {
        return { mimeType: m, extension: 'mp4', isMp4: true };
      }
    } catch {
      // ignore unsupported query
    }
  }
  const webmCandidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
  ];
  for (const m of webmCandidates) {
    try {
      if (MediaRecorder.isTypeSupported(m)) {
        return { mimeType: m, extension: 'webm', isMp4: false };
      }
    } catch {
      // ignore
    }
  }
  return { mimeType: '', extension: 'webm', isMp4: false };
}

export function inferMusicMood(tpl: StudioTemplate): MusicMood {
  if (tpl.musicMood) return tpl.musicMood;
  const hay = `${tpl.name} ${tpl.subcategory} ${tpl.mood || ''} ${tpl.keywords.join(' ')}`.toLowerCase();
  if (/mahadev|shiva|krishna|hanuman|bajrang|bhakti|aarti|ganesh|prayer|temple|devotional|mata|ram/.test(hay)) return 'devotional';
  if (/diwali|holi|navratri|garba|eid|festiv|birthday|wedding|shaadi|tricolor|celebrat/.test(hay)) return 'festive';
  if (/attitude|rangdari|sigma|royal|swag|king|entry|power|gangster|mafia/.test(hay)) return 'attitude';
  if (/romantic|love|sad|emotional|poetry|wedding|friendship|memory/.test(hay)) return 'romantic';
  if (/beat|viral|gaming|esports|reel|tiktok|shorts|dance|drop|workout|gym|fitness|3d/.test(hay)) return 'energetic';
  if (/vlog|lofi|chill|rain|calm|morning|study|minimal/.test(hay)) return 'chill';
  return 'cinematic';
}

export function inferTemplateBpm(tpl: StudioTemplate, custom?: TemplateCustomization): number {
  if (custom?.bpm && Number.isFinite(custom.bpm)) return Math.max(65, Math.min(170, custom.bpm));
  if (tpl.bpm && Number.isFinite(tpl.bpm)) return Math.max(65, Math.min(170, tpl.bpm));
  const mood = inferMusicMood(tpl);
  switch (mood) {
    case 'energetic':
      return 126;
    case 'festive':
      return 116;
    case 'attitude':
      return 94;
    case 'devotional':
      return 88;
    case 'romantic':
      return 82;
    case 'chill':
      return 76;
    default:
      return 90;
  }
}

/** Shared beat envelope (1.0 on exact beat hit, decays smoothly to 0.0) */
export function getBeatPulse(time: number, bpm: number): { pulse: number; beatIndex: number; beatPhase: number } {
  const beatDur = 60 / Math.max(60, bpm);
  const raw = time / beatDur;
  const beatIndex = Math.floor(raw);
  const beatPhase = raw - beatIndex;
  const pulse = Math.pow(Math.max(0, 1 - beatPhase * 3.4), 2.1);
  return { pulse, beatIndex, beatPhase };
}

export interface TemplateSlotSpec {
  index: number;
  startSec: number;
  durationSec: number;
  label: string;
}

/**
 * Shared beat-aligned slot schedule used identically by Discover cards,
 * Slot-Picker modal, Beat Timeline Strip, Live Preview, and final MP4/WebM Export.
 */
export function buildTemplateSlots(duration: number, bpm = 120): TemplateSlotSpec[] {
  const safeDur = Math.max(3, Number.isFinite(duration) ? duration : 10);
  const safeBpm = Math.max(60, Math.min(200, Number.isFinite(bpm) ? bpm : 120));
  const beatSec = 60 / safeBpm;

  const targetCount =
    safeDur <= 7 ? 3 : safeDur <= 12 ? 4 : safeDur <= 20 ? 5 : safeDur <= 45 ? 6 : 8;

  const weightPresets: Record<number, number[]> = {
    3: [0.28, 0.42, 0.3],
    4: [0.22, 0.28, 0.3, 0.2],
    5: [0.18, 0.2, 0.24, 0.22, 0.16],
    6: [0.15, 0.17, 0.2, 0.18, 0.17, 0.13],
    8: [0.12, 0.12, 0.14, 0.14, 0.13, 0.13, 0.12, 0.1],
  };
  const weights = weightPresets[targetCount] ?? weightPresets[4];

  const rawDurations = weights.map((w) => w * safeDur);
  const slots: TemplateSlotSpec[] = [];
  let cursor = 0;

  for (let i = 0; i < rawDurations.length; i += 1) {
    const isLast = i === rawDurations.length - 1;
    let d = isLast ? safeDur - cursor : rawDurations[i];
    if (!isLast && safeDur <= 30) {
      const snappedBeats = Math.max(2, Math.round(d / beatSec));
      const candidate = snappedBeats * beatSec;
      const remainingMin = (rawDurations.length - 1 - i) * 1.1;
      if (candidate >= 1.1 && cursor + candidate <= safeDur - remainingMin) {
        d = candidate;
      }
    }
    const cleanDur = Math.max(0.8, Number(d.toFixed(1)));
    slots.push({
      index: i,
      startSec: Number(cursor.toFixed(2)),
      durationSec: cleanDur,
      label:
        i === 0
          ? 'Intro'
          : isLast
          ? 'Outro'
          : i === Math.floor(rawDurations.length / 2)
          ? 'Drop'
          : `Cut ${i + 1}`,
    });
    cursor += cleanDur;
  }

  return slots;
}

/**
 * Resolves which user clip index should display at time `t` on the exact beat-aligned slot grid.
 * If the user uploaded fewer clips than slots, clips cycle cleanly so every beat cut hits!
 */
export function getBeatAlignedClipIndex(
  time: number,
  duration: number,
  bpm: number,
  clipCount: number
): { clipIndex: number; slotIndex: number; cutFlash: number } {
  if (clipCount <= 0) return { clipIndex: -1, slotIndex: 0, cutFlash: 0 };
  if (clipCount === 1) return { clipIndex: 0, slotIndex: 0, cutFlash: 0 };
  const slots = buildTemplateSlots(duration, bpm);
  let slotIdx = slots.length - 1;
  for (let i = 0; i < slots.length; i += 1) {
    const s = slots[i];
    if (time >= s.startSec && time < s.startSec + s.durationSec) {
      slotIdx = i;
      break;
    }
  }
  const slot = slots[slotIdx];
  const sinceCut = Math.max(0, time - slot.startSec);
  const cutFlash = slotIdx > 0 && sinceCut < 0.16 ? Math.pow(1 - sinceCut / 0.16, 2) * 0.42 : 0;
  return {
    clipIndex: slotIdx % clipCount,
    slotIndex: slotIdx,
    cutFlash,
  };
}

/** Dynamic playback speed curve for Slow Motion & Speed Ramping */
export function computeSpeedAtTime(time: number, duration: number, mode: SpeedMode): number {
  if (mode === 'slowmo') return 0.48;
  if (mode === 'speed_ramp') {
    const p = clamp01(time / Math.max(1, duration));
    // Fast intro -> smooth cinematic slow-mo middle -> energetic punch outro
    if (p < 0.22) return 1.55;
    if (p < 0.35) {
      const k = (p - 0.22) / 0.13;
      return 1.55 - k * 1.15;
    }
    if (p < 0.72) return 0.4;
    if (p < 0.85) {
      const k = (p - 0.72) / 0.13;
      return 0.4 + k * 1.2;
    }
    return 1.6;
  }
  return 1;
}

function getLutTint(lut: LutPreset): { overlay: string; alpha: number; filter: string } {
  switch (lut) {
    case 'moody_violet':
      return { overlay: '#4C1D95', alpha: 0.22, filter: 'contrast(1.12) saturate(1.12) brightness(0.95)' };
    case 'cyber_cobalt':
      return { overlay: '#0284C7', alpha: 0.22, filter: 'contrast(1.18) saturate(1.3)' };
    case 'teal_orange':
      return { overlay: '#0F766E', alpha: 0.16, filter: 'contrast(1.14) saturate(1.22) sepia(0.08)' };
    case 'golden_hour':
      return { overlay: '#F59E0B', alpha: 0.2, filter: 'contrast(1.08) saturate(1.24) sepia(0.16)' };
    case 'noir_contrast':
      return { overlay: '#111827', alpha: 0.2, filter: 'grayscale(1) contrast(1.32)' };
    case 'bleach_bypass':
      return { overlay: '#94A3B8', alpha: 0.14, filter: 'contrast(1.28) saturate(0.65)' };
    case 'film_2383':
      return { overlay: '#78350F', alpha: 0.12, filter: 'contrast(1.12) saturate(1.08) sepia(0.12)' };
    default:
      return { overlay: '#000000', alpha: 0, filter: 'none' };
  }
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return { r: 0, g: 200, b: 83 };
  return {
    r: parseInt(clean.slice(0, 2), 16) || 0,
    g: parseInt(clean.slice(2, 4), 16) || 0,
    b: parseInt(clean.slice(4, 6), 16) || 0,
  };
}

let sharedKeyCanvas: HTMLCanvasElement | null = null;
function getKeyCanvas(w: number, h: number): HTMLCanvasElement {
  if (!sharedKeyCanvas) sharedKeyCanvas = document.createElement('canvas');
  if (sharedKeyCanvas.width !== w || sharedKeyCanvas.height !== h) {
    sharedKeyCanvas.width = w;
    sharedKeyCanvas.height = h;
  }
  return sharedKeyCanvas;
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  media: CanvasImageSource,
  mw: number,
  mh: number,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  extraScale = 1
) {
  if (!mw || !mh) return;
  const imgRatio = mw / mh;
  const boxRatio = dw / dh;
  let sw = mw;
  let sh = mh;
  let sx = 0;
  let sy = 0;
  if (imgRatio > boxRatio) {
    sw = mh * boxRatio;
    sx = (mw - sw) / 2;
  } else {
    sh = mw / boxRatio;
    sy = (mh - sh) / 2;
  }
  const scaledW = dw * extraScale;
  const scaledH = dh * extraScale;
  ctx.drawImage(media, sx, sy, sw, sh, dx - (scaledW - dw) / 2, dy - (scaledH - dh) / 2, scaledW, scaledH);
}

function drawContainImage(
  ctx: CanvasRenderingContext2D,
  media: CanvasImageSource,
  mw: number,
  mh: number,
  w: number,
  h: number,
  extraScale = 1
) {
  if (!mw || !mh) return;
  const imgRatio = mw / mh;
  const boxRatio = w / h;
  let dw = w;
  let dh = h;
  if (imgRatio > boxRatio) {
    dh = w / imgRatio;
  } else {
    dw = h * imgRatio;
  }
  dw *= extraScale;
  dh *= extraScale;
  ctx.drawImage(media, (w - dw) / 2, (h - dh) / 2, dw, dh);
}

/** Real-time chroma key (green/blue screen) pixel remover on isolated canvas */
function applyChromaKeyPixels(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  targetHex: string,
  tolerance: number
) {
  try {
    const img = ctx.getImageData(0, 0, w, h);
    const data = img.data;
    const { r: tr, g: tg, b: tb } = hexToRgb(targetHex);
    const soft = Math.max(12, tolerance * 0.45);
    for (let i = 0; i < data.length; i += 4) {
      const dr = data[i] - tr;
      const dg = data[i + 1] - tg;
      const db = data[i + 2] - tb;
      const dist = Math.sqrt(dr * dr + dg * dg + db * db);
      if (dist < tolerance) {
        data[i + 3] = 0;
      } else if (dist < tolerance + soft) {
        const edge = (dist - tolerance) / soft;
        data[i + 3] = Math.round(data[i + 3] * edge);
      }
    }
    ctx.putImageData(img, 0, 0);
  } catch {
    // tainted canvas fallback — skip keying silently
  }
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];
  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines.slice(0, 3);
}

function drawParticles(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  mood: MusicMood,
  accentColor: string,
  fromColor: string,
  beatPulse: number
) {
  const count = mood === 'festive' || mood === 'devotional' ? 30 : 18;
  ctx.save();
  for (let i = 0; i < count; i++) {
    const seed = i * 97.13;
    const xBase = (Math.sin(seed) * 0.5 + 0.5) * w;
    const speed = 26 + (i % 5) * 14 + beatPulse * 10;
    const y = h - ((t * speed + seed * 12) % (h + 60)) + 20;
    const sway = Math.sin(t * 1.4 + i) * 20;
    const x = xBase + sway;
    const r = (mood === 'festive' ? 4 + (i % 6) : 2.4 + (i % 4)) * (1 + beatPulse * 0.35);
    const alpha = Math.min(0.95, 0.24 + 0.45 * (0.5 + 0.5 * Math.sin(t * 2.5 + i * 1.3)) + beatPulse * 0.2);
    ctx.globalAlpha = alpha;
    ctx.fillStyle =
      mood === 'festive'
        ? i % 3 === 0
          ? accentColor
          : i % 3 === 1
          ? '#FDE047'
          : fromColor
        : mood === 'devotional'
        ? i % 2 === 0
          ? '#FCD34D'
          : '#FDBA74'
        : accentColor;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Real procedural lightning bolt with branching glow synced to beats */
function drawLightningEffect(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  accent: string,
  intensity: number
) {
  if (intensity <= 0.12) return;
  const seed = Math.floor(t * 12);
  let x = w * (0.2 + ((Math.sin(seed * 19.7) * 0.5 + 0.5) * 0.6));
  let y = 0;
  const segments = 11;
  const stepY = h / segments;
  const pts: Array<{ x: number; y: number }> = [{ x, y }];
  for (let i = 1; i <= segments; i++) {
    x += Math.sin(seed * 31 + i * 17.3) * (w * 0.08);
    x = Math.max(w * 0.05, Math.min(w * 0.95, x));
    y = i * stepY;
    pts.push({ x, y });
  }

  ctx.save();
  // Atmospheric sky flash
  ctx.fillStyle = `${accent}${Math.round(intensity * 38).toString(16).padStart(2, '0')}`;
  ctx.fillRect(0, 0, w, h);

  // Outer glow pass
  ctx.beginPath();
  pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.strokeStyle = accent;
  ctx.lineWidth = Math.max(4, w * 0.016);
  ctx.globalAlpha = intensity * 0.65;
  ctx.shadowColor = accent;
  ctx.shadowBlur = 32;
  ctx.stroke();

  // Inner white core
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = Math.max(1.8, w * 0.005);
  ctx.globalAlpha = intensity * 0.95;
  ctx.shadowBlur = 12;
  ctx.stroke();

  // Small branch bolt
  if (pts.length > 5) {
    const bp = pts[4];
    ctx.beginPath();
    ctx.moveTo(bp.x, bp.y);
    ctx.lineTo(bp.x + w * 0.09, bp.y + h * 0.1);
    ctx.lineTo(bp.x + w * 0.04, bp.y + h * 0.21);
    ctx.lineWidth = Math.max(1.2, w * 0.003);
    ctx.globalAlpha = intensity * 0.7;
    ctx.stroke();
  }
  ctx.restore();
}

function drawStickerBadge(ctx: CanvasRenderingContext2D, w: number, h: number, sticker: string, accent: string, t: number) {
  if (!sticker.trim()) return;
  const fontSize = Math.round(Math.min(w, h) * 0.036);
  ctx.save();
  ctx.font = `800 ${fontSize}px "Outfit", system-ui, sans-serif`;
  const text = sticker.trim().slice(0, 18);
  const metrics = ctx.measureText(text);
  const padX = fontSize * 0.75;
  const padY = fontSize * 0.42;
  const bw = metrics.width + padX * 2;
  const bh = fontSize + padY * 1.8;
  const x = w - bw - w * 0.045;
  const y = h * 0.06 + Math.sin(t * 2.2) * 3;

  ctx.fillStyle = 'rgba(10, 12, 24, 0.78)';
  ctx.strokeStyle = accent;
  ctx.lineWidth = Math.max(2, Math.round(fontSize * 0.1));
  ctx.shadowColor = accent;
  ctx.shadowBlur = 16;
  ctx.beginPath();
  ctx.roundRect(x, y, bw, bh, bh * 0.4);
  ctx.fill();
  ctx.stroke();

  ctx.shadowBlur = 0;
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + bw / 2, y + bh / 2 + 1);
  ctx.restore();
}

function drawSubtitleCue(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  subtitles: SubtitleCue[],
  time: number,
  accent: string
) {
  const active = subtitles.find((c) => time >= c.start && time <= c.end && c.text.trim());
  if (!active) return;
  const fontSize = Math.round(Math.min(w, h) * 0.044);
  ctx.save();
  ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const lines = wrapText(ctx, active.text.trim(), w * 0.84).slice(0, 2);
  const lh = fontSize * 1.24;
  const totalH = lines.length * lh;
  const maxW = Math.min(
    w * 0.9,
    Math.max(...lines.map((l) => ctx.measureText(l).width)) + fontSize * 1.1
  );
  const cx = w / 2;
  const cy = h * 0.88 - totalH / 2 + lh / 2;

  ctx.fillStyle = 'rgba(7, 9, 18, 0.78)';
  ctx.strokeStyle = `${accent}AA`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(cx - maxW / 2, cy - totalH / 2 - fontSize * 0.3, maxW, totalH + fontSize * 0.6, 12);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  lines.forEach((line, idx) => {
    const ly = cy - totalH / 2 + lh / 2 + idx * lh;
    ctx.fillText(line, cx, ly);
  });
  ctx.restore();
}

function drawShayariOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  shayariLines: string[],
  time: number,
  duration: number,
  accent: string
) {
  const valid = shayariLines.map((s) => s.trim()).filter(Boolean);
  if (valid.length === 0) return;
  const segDur = duration / valid.length;
  const idx = Math.min(valid.length - 1, Math.floor(time / segDur));
  const localT = time - idx * segDur;
  const fadeIn = Math.min(1, localT / 0.45);
  const fadeOut = valid.length > 1 ? Math.min(1, Math.max(0, (segDur - localT) / 0.35)) : 1;
  const alpha = Math.max(0, Math.min(1, Math.min(fadeIn, fadeOut)));
  const activeText = valid[idx];

  const fontSize = Math.round(Math.min(w, h) * 0.042);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `italic 600 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const lines = wrapText(ctx, `“${activeText}”`, w * 0.82).slice(0, 3);
  const lh = fontSize * 1.28;
  const totalH = lines.length * lh;
  const maxW = Math.min(
    w * 0.9,
    Math.max(...lines.map((l) => ctx.measureText(l).width)) + fontSize * 1.2
  );
  const cx = w / 2;
  const cy = h * 0.67;

  ctx.fillStyle = 'rgba(11, 9, 22, 0.72)';
  ctx.strokeStyle = `${accent}CC`;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(cx - maxW / 2, cy - totalH / 2 - fontSize * 0.35, maxW, totalH + fontSize * 0.7, 14);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#F8FAFC';
  lines.forEach((line, i) => {
    ctx.fillText(line, cx, cy - totalH / 2 + lh / 2 + i * lh);
  });
  ctx.restore();
}

function drawStyledText(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  duration: number,
  text: string,
  sub: string,
  accent: string,
  textTemplate: TextTemplate,
  textAnim: TextAnimation,
  headlineSizeScale = 1,
  glowText = false,
  beatPulse = 0
) {
  if (!text.trim() && !sub.trim()) return;

  const isPortrait = h > w;
  const baseFont = Math.round((isPortrait ? w * 0.088 : h * 0.095) * headlineSizeScale);
  const subFont = Math.round(baseFont * 0.42);
  const maxTextW = w * 0.84;

  const intro = clamp01(t / 0.85);
  const outro = clamp01((duration - t) / 0.55);
  const env = Math.min(intro, outro);

  let alpha = env;
  let offsetY = 0;
  let scale = 1 + beatPulse * 0.045;
  let visibleText = text;

  if (textAnim === 'pop') {
    const bounce = intro < 0.7 ? (intro / 0.7) * 1.12 : 1.12 - ((intro - 0.7) / 0.3) * 0.12;
    scale *= 0.72 + 0.28 * bounce;
  } else if (textAnim === 'slide_up') {
    offsetY = (1 - intro) * (h * 0.08);
  } else if (textAnim === 'typewriter') {
    const chars = Math.max(1, Math.floor(clamp01(t / Math.min(2.2, duration * 0.45)) * text.length));
    visibleText = text.slice(0, chars);
  } else if (textAnim === 'karaoke') {
    scale *= 0.96 + 0.06 * Math.sin(t * 6);
  }

  let centerY = h * 0.72;
  if (textTemplate === 'title_card') centerY = h * 0.48;
  else if (textTemplate === 'neon_hook') centerY = isPortrait ? h * 0.24 : h * 0.26;
  else if (textTemplate === 'lower_third') centerY = h * 0.76;
  else if (textTemplate === 'karaoke_bar') centerY = h * 0.69;
  else if (textTemplate === 'cinema_sub') centerY = h * 0.76;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(w / 2, centerY + offsetY);
  ctx.scale(scale, scale);

  ctx.font = `800 ${baseFont}px "Outfit", "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const lines = wrapText(ctx, visibleText, maxTextW);
  const lineHeight = baseFont * 1.14;
  const totalBlockH = lines.length * lineHeight + (sub.trim() ? subFont * 1.7 : 0);

  if (textTemplate === 'karaoke_bar' || textTemplate === 'lower_third') {
    const padX = baseFont * 0.55;
    const padY = baseFont * 0.35;
    const pillW = Math.min(maxTextW + padX, w * 0.92);
    ctx.fillStyle = 'rgba(9, 11, 22, 0.72)';
    const rx = -pillW / 2;
    const ry = -totalBlockH / 2 - padY * 0.4;
    const rh = totalBlockH + padY;
    ctx.beginPath();
    ctx.roundRect(rx, ry, pillW, rh, 18);
    ctx.fill();
    ctx.strokeStyle = `${accent}AA`;
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  const startY = -totalBlockH / 2 + lineHeight / 2;
  lines.forEach((line, idx) => {
    const ly = startY + idx * lineHeight;
    if (glowText || textTemplate === 'neon_hook' || (textAnim === 'karaoke' && idx === 0)) {
      ctx.shadowColor = accent;
      ctx.shadowBlur = glowText ? 34 + beatPulse * 18 : 26;
      ctx.shadowOffsetY = 0;
    } else {
      ctx.shadowColor = 'rgba(0,0,0,0.85)';
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 5;
    }
    ctx.lineWidth = Math.max(4, Math.round(baseFont * 0.1));
    ctx.strokeStyle = 'rgba(8, 10, 18, 0.9)';
    ctx.strokeText(line, 0, ly);

    if (glowText) {
      // Animated specular shimmer across glowing headline
      const shimmerX = Math.sin(t * 2.2) * w * 0.35;
      const g = ctx.createLinearGradient(shimmerX - w * 0.28, ly, shimmerX + w * 0.28, ly);
      g.addColorStop(0, '#FFFFFF');
      g.addColorStop(0.5, accent);
      g.addColorStop(1, '#FFFFFF');
      ctx.fillStyle = g;
    } else {
      ctx.fillStyle = textTemplate === 'neon_hook' ? '#FFFFFF' : textAnim === 'karaoke' ? accent : '#FFFFFF';
    }
    ctx.fillText(line, 0, ly);
  });

  if (sub.trim()) {
    ctx.shadowBlur = glowText ? 14 : 10;
    ctx.shadowColor = glowText ? accent : 'rgba(0,0,0,0.85)';
    ctx.shadowOffsetY = 2;
    ctx.font = `600 ${subFont}px "Plus Jakarta Sans", system-ui, sans-serif`;
    const sy = startY + lines.length * lineHeight + subFont * 0.35;
    ctx.lineWidth = Math.max(2, Math.round(subFont * 0.14));
    ctx.strokeStyle = 'rgba(8,10,18,0.85)';
    ctx.strokeText(sub.trim().slice(0, 60), 0, sy);
    ctx.fillStyle = textTemplate === 'neon_hook' ? accent : '#F1F5F9';
    ctx.fillText(sub.trim().slice(0, 60), 0, sy);
  }

  ctx.restore();
}

export function renderTemplateFrame(ctx: CanvasRenderingContext2D, w: number, h: number, state: RenderFrameState) {
  const { tpl, custom, time, duration, mediaEl, mediaWidth, mediaHeight, bgImageEl } = state;
  const from = custom.gradientFrom ?? tpl.gradientFrom;
  const to = custom.gradientTo ?? tpl.gradientTo;
  const accent = custom.accentColor ?? tpl.accentColor;
  const transition: TransitionType = custom.transition ?? tpl.transition;
  const effectPreset = custom.effectPreset ?? tpl.effectPreset;
  const fitMode = custom.fitMode ?? 'cover';
  const headline = custom.headline ?? tpl.headline;
  const subtitle = custom.subtitle ?? tpl.subtitle;
  const mood = inferMusicMood(tpl);
  const lutInfo = getLutTint(tpl.lut);

  const bpm = inferTemplateBpm(tpl, custom);
  const beatSync = custom.syncMusicWithVideo === false ? false : (custom.beatSync ?? tpl.defaultFx?.beatSync ?? true);
  const useLightning = custom.lightning ?? tpl.defaultFx?.lightning ?? false;
  const useShake = custom.cameraShake ?? tpl.defaultFx?.cameraShake ?? false;
  const useMotionBlur = custom.motionBlur ?? tpl.defaultFx?.motionBlur ?? false;
  const useGlowText = custom.glowText ?? tpl.defaultFx?.glowText ?? false;
  const use3D = custom.effect3D ?? tpl.defaultFx?.effect3D ?? false;
  const sticker = custom.sticker ?? tpl.defaultSticker ?? '';
  const subtitles = custom.subtitles ?? [];

  const safeDur = Math.max(1, duration);
  const t = Math.max(0, Math.min(safeDur, time));
  const mid = safeDur / 2;

  const beat = getBeatPulse(t, bpm);
  const beatPulse = beatSync ? beat.pulse : 0;

  // Resolve active 540+ real video effects stack
  const activeFx = resolveVideoEffects(custom.appliedEffectIds);
  const fxIntensity = Math.max(0.1, Math.min(1.5, custom.effectIntensity ?? 0.85));
  const fxAnimSpeed = Math.max(0.4, Math.min(2.0, custom.animationTiming ?? 1.0));
  const fxMotion = computeCombinedMotion(activeFx, t, safeDur, fxIntensity, fxAnimSpeed, beatPulse);
  const fxFilterCss = buildCombinedFilterCss(activeFx, fxIntensity);
  const fxTextStyle = resolveActiveTextStyle(activeFx);

  ctx.save();
  ctx.clearRect(0, 0, w, h);

  // 1. Background layer (custom replacement background image OR animated template gradient)
  if (bgImageEl && bgImageEl.naturalWidth > 0) {
    drawCoverImage(ctx, bgImageEl, bgImageEl.naturalWidth, bgImageEl.naturalHeight, 0, 0, w, h, 1.04 + beatPulse * 0.03);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(0, 0, w, h);
  } else {
    const gradAngle = Math.sin(t * 0.35) * 0.25;
    const bgGrad = ctx.createLinearGradient(0, h * gradAngle, w, h * (1 - gradAngle));
    bgGrad.addColorStop(0, from);
    bgGrad.addColorStop(1, to);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);
  }

  // Camera shake & beat-synced zoom punch
  const introT = clamp01(t / 0.7);
  const outroT = clamp01((safeDur - t) / 0.55);
  let zoomScale = 1 + 0.05 * (t / safeDur) + beatPulse * 0.065;
  let slideX = 0;
  let flashAlpha = beatSync && beat.beatIndex % 4 === 0 && beat.pulse > 0.78 ? (beat.pulse - 0.78) * 1.1 : 0;

  if (transition === 'zoom_in') {
    zoomScale += (1 - introT) * 0.28;
  } else if (transition === 'slide_left') {
    slideX = (1 - introT) * w * 0.3;
  } else if (transition === 'flash_white') {
    if (t < 0.35) flashAlpha = Math.max(flashAlpha, (1 - t / 0.35) * 0.75);
    if (Math.abs(t - mid) < 0.22) flashAlpha = Math.max(flashAlpha, (1 - Math.abs(t - mid) / 0.22) * 0.6);
  }

  const shakeAmp = useShake ? Math.max(0.2, beatPulse) * Math.min(w, h) * 0.016 : 0;
  const shakeX = (shakeAmp ? Math.sin(t * 48) * shakeAmp : 0) + fxMotion.offsetX * w;
  const shakeY = (shakeAmp ? Math.cos(t * 53) * shakeAmp : 0) + fxMotion.offsetY * h;
  const shakeRot = (useShake ? Math.sin(t * 36) * beatPulse * 0.022 : 0) + fxMotion.rotationRad;
  zoomScale *= fxMotion.scale;

  // Combine LUT filter with active 540+ Effects real CSS color grading filter
  const combinedFilter =
    lutInfo.filter !== 'none' && fxFilterCss !== 'none'
      ? `${lutInfo.filter} ${fxFilterCss}`
      : fxFilterCss !== 'none'
      ? fxFilterCss
      : lutInfo.filter;

  // 2. Render uploaded photo/video with automatic fit, chroma key, motion blur & 3D tilt
  if (mediaEl && mediaWidth > 0 && mediaHeight > 0) {
    ctx.save();
    ctx.translate(w / 2 + shakeX + slideX, h / 2 + shakeY);
    if (shakeRot) ctx.rotate(shakeRot);

    if (use3D || Math.abs(fxMotion.skewX) > 0.002 || Math.abs(fxMotion.skewY) > 0.002) {
      // Dynamic perspective skew/tilt giving real 3D card parallax feel
      const skewX = (use3D ? Math.sin(t * 1.1) * 0.045 : 0) + fxMotion.skewX;
      const skewY = (use3D ? Math.cos(t * 0.85) * 0.025 : 0) + fxMotion.skewY;
      ctx.transform(1 - Math.abs(skewX) * 0.25, skewY, skewX, 1 - Math.abs(skewY) * 0.25, 0, 0);
    }

    ctx.translate(-w / 2, -h / 2);

    const drawSubject = (targetCtx: CanvasRenderingContext2D, alpha = 1, scaleBoost = 1) => {
      targetCtx.save();
      targetCtx.globalAlpha = alpha;
      targetCtx.filter = combinedFilter;
      if (fitMode === 'contain') {
        if (!custom.chromaKeyEnabled) {
          targetCtx.save();
          targetCtx.filter = `${combinedFilter !== 'none' ? combinedFilter + ' ' : ''}blur(26px) brightness(0.62)`;
          drawCoverImage(targetCtx, mediaEl, mediaWidth, mediaHeight, 0, 0, w, h, 1.12);
          targetCtx.restore();
        }
        drawContainImage(targetCtx, mediaEl, mediaWidth, mediaHeight, w, h, zoomScale * scaleBoost);
      } else {
        drawCoverImage(targetCtx, mediaEl, mediaWidth, mediaHeight, 0, 0, w, h, zoomScale * scaleBoost);
      }
      targetCtx.restore();
    };

    if (custom.chromaKeyEnabled) {
      const kc = getKeyCanvas(w, h);
      const kctx = kc.getContext('2d');
      if (kctx) {
        kctx.clearRect(0, 0, w, h);
        drawSubject(kctx, 1, 1);
        applyChromaKeyPixels(
          kctx,
          w,
          h,
          custom.chromaKeyColor || '#00C853',
          custom.chromaKeyTolerance ?? 95
        );
        ctx.drawImage(kc, 0, 0, w, h);
      }
    } else {
      if (useMotionBlur && (beatPulse > 0.25 || t < 0.7)) {
        drawSubject(ctx, 0.28, 1.07);
        drawSubject(ctx, 0.22, 1.13);
      }
      drawSubject(ctx, 1, 1);
    }

    // 3D floating glowing rim frame
    if (use3D) {
      const pad = Math.round(Math.min(w, h) * 0.045);
      ctx.save();
      ctx.strokeStyle = `${accent}AA`;
      ctx.lineWidth = Math.max(2, Math.round(w * 0.006));
      ctx.shadowColor = accent;
      ctx.shadowBlur = 22;
      ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);
      ctx.restore();
    }

    ctx.restore();
  } else if (use3D) {
    // 3D floating geometric frame even when no media uploaded yet
    ctx.save();
    ctx.translate(w / 2, h / 2);
    const skewX = Math.sin(t * 1.1) * 0.06;
    const skewY = Math.cos(t * 0.85) * 0.03;
    ctx.transform(1, skewY, skewX, 1, 0, 0);
    const fw = w * 0.76;
    const fh = h * 0.62;
    ctx.strokeStyle = `${accent}99`;
    ctx.lineWidth = Math.max(3, Math.round(w * 0.007));
    ctx.shadowColor = accent;
    ctx.shadowBlur = 28;
    ctx.strokeRect(-fw / 2, -fh / 2, fw, fh);
    ctx.restore();
  }

  // 3. LUT tint & contrast scrim
  if (lutInfo.alpha > 0) {
    ctx.save();
    ctx.globalAlpha = lutInfo.alpha;
    ctx.fillStyle = lutInfo.overlay;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  const scrim = ctx.createLinearGradient(0, 0, 0, h);
  scrim.addColorStop(0, 'rgba(0,0,0,0.22)');
  scrim.addColorStop(0.5, 'rgba(0,0,0,0.06)');
  scrim.addColorStop(1, 'rgba(0,0,0,0.56)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, w, h);

  // 4. Visual FX preset
  if (effectPreset === 'glow') {
    const gx = w * (0.25 + 0.5 * (0.5 + 0.5 * Math.sin(t * 0.9)));
    const gy = h * 0.28;
    const rad = ctx.createRadialGradient(gx, gy, 10, gx, gy, Math.max(w, h) * 0.6);
    rad.addColorStop(0, `${accent}${Math.round(68 + beatPulse * 48).toString(16).padStart(2, '0')}`);
    rad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, w, h);
  } else if (effectPreset === 'glitch') {
    const pulse = Math.sin(t * 14) > 0.7 || beatPulse > 0.72;
    if (pulse) {
      const stripY = (Math.sin(t * 37) * 0.5 + 0.5) * h * 0.75;
      const stripH = 18 + Math.round((Math.sin(t * 53) * 0.5 + 0.5) * 32);
      ctx.save();
      ctx.fillStyle = 'rgba(34, 211, 238, 0.25)';
      ctx.fillRect(0, stripY, w, stripH);
      ctx.fillStyle = 'rgba(244, 63, 94, 0.22)';
      ctx.fillRect(0, stripY + 6, w, stripH * 0.55);
      ctx.restore();
    }
  } else if (effectPreset === 'vhs') {
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    for (let y = 0; y < h; y += 6) {
      ctx.fillRect(0, y, w, 2);
    }
    const barY = (t * 120) % h;
    ctx.fillStyle = 'rgba(255,255,255,0.09)';
    ctx.fillRect(0, barY, w, 24);
    ctx.restore();
  } else if (effectPreset === 'grain') {
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.09)';
    for (let i = 0; i < 70; i++) {
      const px = (Math.sin(t * 41 + i * 19.3) * 0.5 + 0.5) * w;
      const py = (Math.cos(t * 29 + i * 11.7) * 0.5 + 0.5) * h;
      ctx.fillRect(px, py, 2.5, 2.5);
    }
    ctx.restore();
  }

  // Soft vignette
  const vig = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.34, w / 2, h / 2, Math.max(w, h) * 0.72);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, effectPreset === 'cinematic' ? 'rgba(0,0,0,0.62)' : 'rgba(0,0,0,0.32)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);

  // 5. Particles
  drawParticles(ctx, w, h, t, mood, accent, from, beatPulse);

  // 6. Lightning strikes (synced on beat peaks or intro)
  if (useLightning) {
    const strikeEnv = Math.max(
      beat.beatIndex % 2 === 0 && beat.pulse > 0.55 ? (beat.pulse - 0.55) * 2.2 : 0,
      t < 0.4 ? (1 - t / 0.4) * 0.9 : 0
    );
    drawLightningEffect(ctx, w, h, t, accent, Math.min(1, strikeEnv));
  }

  // 7. Cinematic letterbox bars
  if (effectPreset === 'cinematic') {
    const barH = h * (h > w ? 0.06 : 0.09);
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, w, barH);
    ctx.fillRect(0, h - barH, w, barH);
  }

  // 8. Wipe reveal transition
  if (transition === 'wipe' && t < 0.7) {
    const coverX = clamp01(t / 0.7) * w;
    ctx.fillStyle = '#09090F';
    ctx.fillRect(coverX, 0, w - coverX, h);
  }

  // 8b. Real 540+ Video Effects animated overlay layers (particles, lightning, fire, rain, petals, mandala, laser, aura...)
  if (activeFx.length > 0) {
    renderActiveEffectsOverlays(ctx, w, h, activeFx, t, fxIntensity, fxAnimSpeed, beatPulse, false);
  }

  // 9. Animated Glowing Headline & Subtitle (enhanced with active text effect style)
  const fxAccent =
    fxTextStyle === 'gold'
      ? '#FBBF24'
      : fxTextStyle === 'fire'
      ? '#F97316'
      : fxTextStyle === 'neon'
      ? '#22D3EE'
      : fxTextStyle === 'crimson'
      ? '#EF4444'
      : fxTextStyle === 'ice'
      ? '#7DD3FC'
      : fxTextStyle === 'metallic'
      ? '#E2E8F0'
      : accent;
  drawStyledText(
    ctx,
    w,
    h,
    t,
    safeDur,
    headline,
    subtitle,
    fxAccent,
    tpl.textTemplate,
    tpl.textAnimation,
    custom.headlineSize ?? 1,
    useGlowText || fxTextStyle !== 'none',
    beatPulse
  );

  // 10. Sticker Badge
  if (sticker) {
    drawStickerBadge(ctx, w, h, sticker, accent, t);
  }

  // 10b. Shayari Overlay (supports primary + multiple added shayari lines)
  const shayariPool: string[] = [];
  if ((custom.showShayariOverlay ?? true) && custom.selectedShayari?.trim()) {
    shayariPool.push(custom.selectedShayari.trim());
  }
  if (Array.isArray(custom.extraShayariLines) && custom.extraShayariLines.length > 0) {
    shayariPool.push(...custom.extraShayariLines.filter((s) => typeof s === 'string' && s.trim()));
  }
  if (shayariPool.length > 0) {
    drawShayariOverlay(ctx, w, h, shayariPool, t, safeDur, accent);
  }

  // 11. Auto-Subtitles / Synchronized Dialogue Caption Track
  if (subtitles.length > 0) {
    drawSubtitleCue(ctx, w, h, subtitles, t, accent);
  } else if ((custom.showDialogueCaption ?? true) && custom.dialogueText?.trim()) {
    const dStart = Math.max(0, custom.dialogueStartSec ?? 0.4);
    const dEnd = Math.min(safeDur - 0.15, dStart + 5.2);
    const cues: SubtitleCue[] = [{ start: dStart, end: dEnd, text: custom.dialogueText.trim() }];
    if (Array.isArray(custom.extraDialogues)) {
      custom.extraDialogues.forEach((ed) => {
        if (ed.text?.trim()) {
          const s = Math.max(0, Math.min(safeDur - 0.4, ed.startSec ?? 4));
          cues.push({ start: s, end: Math.min(safeDur - 0.1, s + 4.0), text: ed.text.trim() });
        }
      });
    }
    drawSubtitleCue(ctx, w, h, cues, t, accent);
  }

  // 12. Fade / Cross-dissolve intro & outro
  if (transition === 'fade' || transition === 'cross_dissolve') {
    const fadeOverlay = Math.max(1 - introT, 1 - outroT);
    if (fadeOverlay > 0.01) {
      ctx.fillStyle = `rgba(9, 9, 15, ${fadeOverlay.toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }
  }

  // 13. White flash burst
  if (flashAlpha > 0.01) {
    ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.85, flashAlpha).toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);
  }

  ctx.restore();
}

/** Real Web Audio API voice effects processor graph */
export function connectWithVoiceEffect(
  ctx: AudioContext,
  source: AudioNode,
  destination: AudioNode,
  effect: VoiceEffectType,
  volume = 0.85
): () => void {
  const outGain = ctx.createGain();
  outGain.gain.value = Math.max(0, Math.min(1.5, volume));
  outGain.connect(destination);

  const extraNodes: AudioNode[] = [outGain];
  let modOsc: OscillatorNode | null = null;

  if (effect === 'deep_boss') {
    const shelf = ctx.createBiquadFilter();
    shelf.type = 'lowshelf';
    shelf.frequency.value = 180;
    shelf.gain.value = 11;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2600;
    source.connect(shelf);
    shelf.connect(lp);
    lp.connect(outGain);
    extraNodes.push(shelf, lp);
  } else if (effect === 'echo_hall') {
    const delay = ctx.createDelay(1.0);
    delay.delayTime.value = 0.24;
    const fb = ctx.createGain();
    fb.gain.value = 0.42;
    const wet = ctx.createGain();
    wet.gain.value = 0.5;
    source.connect(outGain);
    source.connect(delay);
    delay.connect(fb);
    fb.connect(delay);
    delay.connect(wet);
    wet.connect(outGain);
    extraNodes.push(delay, fb, wet);
  } else if (effect === 'robot') {
    const ring = ctx.createGain();
    ring.gain.value = 0.5;
    modOsc = ctx.createOscillator();
    modOsc.type = 'sine';
    modOsc.frequency.value = 55;
    const modDepth = ctx.createGain();
    modDepth.gain.value = 0.5;
    modOsc.connect(modDepth);
    modDepth.connect(ring.gain);
    source.connect(ring);
    ring.connect(outGain);
    modOsc.start();
    extraNodes.push(ring, modDepth);
  } else if (effect === 'radio') {
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1550;
    bp.Q.value = 2.4;
    source.connect(bp);
    bp.connect(outGain);
    extraNodes.push(bp);
  } else if (effect === 'chipmunk') {
    const hp = ctx.createBiquadFilter();
    hp.type = 'highshelf';
    hp.frequency.value = 1200;
    hp.gain.value = 10;
    source.connect(hp);
    hp.connect(outGain);
    extraNodes.push(hp);
  } else {
    source.connect(outGain);
  }

  return () => {
    try {
      modOsc?.stop();
      modOsc?.disconnect();
    } catch {
      // ignore
    }
    extraNodes.forEach((n) => {
      try {
        n.disconnect();
      } catch {
        // ignore
      }
    });
  };
}

/** Beat-clock-locked procedural Web Audio music synthesizer */
export function startTemplateMusic(
  ctx: AudioContext,
  destination: AudioNode,
  mood: MusicMood,
  volume = 0.4,
  bpm = 96
): () => void {
  const master = ctx.createGain();
  master.gain.value = Math.max(0, Math.min(1, volume)) * 0.46;
  master.connect(destination);

  let stopped = false;
  const activeTimers: number[] = [];
  const beatDur = 60 / Math.max(60, bpm);

  const playNote = (freq: number, startDelay: number, dur: number, type: OscillatorType, gainAmt: number) => {
    if (stopped) return;
    const now = ctx.currentTime + startDelay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainAmt, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + dur + 0.05);
  };

  const playKick = (startDelay: number, gainAmt: number) => {
    if (stopped) return;
    const now = ctx.currentTime + startDelay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(40, now + 0.16);
    gain.gain.setValueAtTime(gainAmt, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + 0.26);
  };

  let barBeat = 0;
  const tickBeat = () => {
    if (stopped) return;
    const step = barBeat % 4;
    if (mood === 'devotional') {
      if (step === 0) {
        playNote(130.81, 0, beatDur * 3.8, 'sine', 0.24);
        playNote(196.0, 0.03, beatDur * 3.6, 'triangle', 0.12);
        playKick(0, 0.45);
      }
      if (step === 2) playNote(523.25, 0, beatDur * 1.4, 'sine', 0.12);
      if (step === 3) playNote(659.25, 0, beatDur * 0.9, 'sine', 0.09);
    } else if (mood === 'festive') {
      const notes = [261.63, 329.63, 392.0, 523.25];
      playKick(0, step % 2 === 0 ? 0.58 : 0.34);
      playNote(notes[step], 0, beatDur * 0.85, 'triangle', 0.18);
    } else if (mood === 'attitude') {
      playKick(0, step === 0 || step === 2 ? 0.78 : 0.44);
      if (step === 0) playNote(65.41, 0, beatDur * 1.8, 'sawtooth', 0.15);
      if (step === 2) playNote(77.78, 0, beatDur * 1.8, 'sawtooth', 0.13);
    } else if (mood === 'energetic') {
      const arp = [220, 261.63, 329.63, 392.0];
      playKick(0, 0.65);
      playNote(arp[step], beatDur * 0.25, beatDur * 0.65, 'triangle', 0.17);
    } else if (mood === 'romantic') {
      const chord = [261.63, 329.63, 392.0, 493.88];
      playNote(chord[step], 0, beatDur * 2.2, 'sine', 0.16);
    } else if (mood === 'chill') {
      const notes = [174.61, 220.0, 261.63, 220.0];
      playNote(notes[step], 0, beatDur * 1.9, 'sine', 0.17);
    } else {
      playKick(0, step === 0 ? 0.65 : 0.26);
      if (step === 0) {
        playNote(82.41, 0, beatDur * 3.8, 'sawtooth', 0.1);
        playNote(123.47, 0.05, beatDur * 3.5, 'sine', 0.22);
      }
      if (step === 2) playNote(164.81, 0, beatDur * 1.9, 'triangle', 0.11);
    }
    barBeat += 1;
    activeTimers.push(window.setTimeout(tickBeat, Math.round(beatDur * 1000)));
  };

  tickBeat();

  return () => {
    stopped = true;
    activeTimers.forEach((id) => window.clearTimeout(id));
    try {
      master.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.08);
    } catch {
      // ignore
    }
  };
}

export function triggerVideoDownload(url: string, fileName: string) {
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

/** Real multi-clip, beat-synced, voice-FX-enabled 720p/1080p/4K video export */
export async function exportTemplateVideo({
  tpl,
  custom,
  clips,
  mediaUrl,
  mediaType,
  duration,
  onProgress,
  signal,
}: {
  tpl: StudioTemplate;
  custom: TemplateCustomization;
  clips?: MediaClipInput[];
  mediaUrl?: string;
  mediaType?: 'image' | 'video';
  duration: number;
  onProgress?: (pct: number) => void;
  signal?: AbortSignal;
}): Promise<ExportResult> {
  const aspectRatio: AspectRatio = custom.aspectRatio ?? tpl.aspectRatio;
  const resolution: ExportResOption = custom.exportResolution ?? '720p';
  const fps: 30 | 60 = custom.exportFps ?? 30;
  const { width, height } = getExportDimensions(aspectRatio, resolution);
  const safeDuration = Math.max(2, Math.min(3600, duration));
  const bpm = inferTemplateBpm(tpl, custom);
  const speedMode: SpeedMode = custom.speedMode ?? tpl.speedMode ?? 'normal';
  const voiceEffect: VoiceEffectType = custom.voiceEffect ?? 'none';

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context is not available in this browser.');

  // Normalize clip list (supports single legacy mediaUrl or multiple uploaded clips)
  const resolvedClips: MediaClipInput[] =
    clips && clips.length > 0
      ? clips
      : mediaUrl
      ? [{ id: 'single', url: mediaUrl, type: mediaType || 'video', name: 'clip' }]
      : [];

  // Load optional custom background replacement image
  let bgImageEl: HTMLImageElement | null = null;
  if (custom.bgImageUrl) {
    bgImageEl = await new Promise<HTMLImageElement | null>((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = custom.bgImageUrl!;
    });
  }

  // Preload clip elements
  interface LoadedClip {
    input: MediaClipInput;
    el: HTMLVideoElement | HTMLImageElement;
    w: number;
    h: number;
  }
  const loadedClips: LoadedClip[] = [];
  for (const input of resolvedClips) {
    if (input.type === 'video') {
      const vid = document.createElement('video');
      vid.src = input.url;
      vid.crossOrigin = 'anonymous';
      vid.playsInline = true;
      vid.loop = true;
      vid.muted = (custom.originalAudioVolume ?? 0.85) <= 0.01;
      await new Promise<void>((resolve, reject) => {
        const timer = window.setTimeout(() => reject(new Error(`Video "${input.name}" took too long to load.`)), 14000);
        vid.onloadedmetadata = () => {
          window.clearTimeout(timer);
          resolve();
        };
        vid.onerror = () => {
          window.clearTimeout(timer);
          reject(new Error(`Could not decode "${input.name}". Try MP4 or WebM.`));
        };
      });
      vid.currentTime = 0;
      loadedClips.push({ input, el: vid, w: vid.videoWidth, h: vid.videoHeight });
    } else {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error(`Could not load photo "${input.name}".`));
        img.src = input.url;
      });
      loadedClips.push({ input, el: img, w: img.naturalWidth, h: img.naturalHeight });
    }
  }

  const canvasStream = canvas.captureStream(fps);
  const AudioCtx =
    window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  let audioCtx: AudioContext | null = null;
  let musicCtrl: ThemeMusicController | null = null;
  let musicBufferSrc: AudioBufferSourceNode | null = null;
  let customMusicGain: GainNode | null = null;
  let dialogueEl: HTMLAudioElement | null = null;
  const voiceCleanups: Array<() => void> = [];
  let combinedStream = new MediaStream(canvasStream.getVideoTracks());

  const themePack = getThemeAudioPack(tpl);
  const musicStyle = (custom.musicTrackStyle || themePack.tracks[0].style) as MusicTrackStyle;
  const sfxPreset = (custom.sfxPreset || themePack.sfx[0].id) as SfxPresetId;
  const sfxVol = custom.sfxVolume ?? 0.75;
  const musicVol = custom.musicVolume ?? 0.72;
  const dialogueVol = custom.dialogueVolume ?? 0.95;
  const dialogueStartSec = Math.max(0, Math.min(safeDuration - 0.5, custom.dialogueStartSec ?? 0.4));
  const autoDuck = custom.autoDuckMusic ?? true;
  const strictAssigned = resolveStrictAssignedSong(tpl);
  const chosenTrackId = custom.musicId || strictAssigned?.id || (tpl.assignedMusicId ? '' : getDefaultSongForTemplate(tpl).id);
  const resolvedMusicUrl = custom.customMusicUrl || (chosenTrackId ? resolveTrackAudioUrl(chosenTrackId) || getMusicTrackUrl(chosenTrackId) : '');

  try {
    if (
      AudioCtx &&
      ((custom.musicEnabled ?? true) ||
        Boolean(resolvedMusicUrl) ||
        Boolean(custom.dialogueAudioUrl) ||
        sfxPreset !== 'none' ||
        loadedClips.some((c) => c.input.type === 'video'))
    ) {
      audioCtx = new AudioCtx();
      if (audioCtx.state === 'suspended') {
        await audioCtx.resume().catch(() => {});
      }
      const dest = audioCtx.createMediaStreamDestination();
      let hasAnyAudio = false;

      // 1. Background Music — fetch & decode REAL audio file URL into sample-accurate AudioBufferSourceNode
      if (custom.musicEnabled ?? true) {
        let decodedOk = false;
        if (resolvedMusicUrl) {
          try {
            const resp = await fetch(resolvedMusicUrl);
            if (resp.ok) {
              const arr = await resp.arrayBuffer();
              const audioBuf = await audioCtx.decodeAudioData(arr);
              musicBufferSrc = audioCtx.createBufferSource();
              musicBufferSrc.buffer = audioBuf;
              const bufDur = audioBuf.duration;
              const tStart = Math.max(0, Math.min(bufDur - 0.5, custom.musicTrimStart ?? 0));
              const rawEnd = custom.musicTrimEnd && custom.musicTrimEnd > tStart + 0.5 ? custom.musicTrimEnd : bufDur;
              const tEnd = Math.min(bufDur, rawEnd);
              musicBufferSrc.loop = true;
              musicBufferSrc.loopStart = tStart;
              musicBufferSrc.loopEnd = tEnd;
              customMusicGain = audioCtx.createGain();
              customMusicGain.gain.value = Math.max(0, Math.min(1.25, musicVol));
              musicBufferSrc.connect(customMusicGain);
              customMusicGain.connect(dest);
              decodedOk = true;
              hasAnyAudio = true;
            }
          } catch {
            decodedOk = false;
          }
        }
        if (!decodedOk) {
          // Last-resort real-time synth fallback if custom audio failed decoding
          musicCtrl = startThemeMusic(audioCtx, dest, musicStyle, bpm, musicVol);
          hasAnyAudio = true;
        }
      }

      // 2. Theme-Matched Intro, Mid-Transition & Stacked Inline Sound Effects
      if (sfxPreset !== 'none' && sfxVol > 0.01) {
        playThemeSfx(audioCtx, dest, sfxPreset, sfxVol, 0.02);
        if (safeDuration >= 6) {
          playThemeSfx(audioCtx, dest, sfxPreset, sfxVol * 0.72, safeDuration / 2);
        }
        hasAnyAudio = true;
      }
      if (Array.isArray(custom.extraSfxPresets) && custom.extraSfxPresets.length > 0 && sfxVol > 0.01) {
        custom.extraSfxPresets.forEach((sfxItem) => {
          const preset = sfxItem.id as SfxPresetId;
          if (preset && preset !== 'none') {
            const offset = Math.max(0.05, Math.min(safeDuration - 0.25, sfxItem.timeSec ?? 1.5));
            playThemeSfx(audioCtx!, dest, preset, sfxVol * 0.9, offset);
            hasAnyAudio = true;
          }
        });
      }

      // 3. Spoken Dialogue Audio (Real Gemini TTS or User-Uploaded Dialogue)
      if (custom.dialogueAudioUrl && dialogueVol > 0.01) {
        try {
          dialogueEl = new Audio(custom.dialogueAudioUrl);
          dialogueEl.crossOrigin = 'anonymous';
          await new Promise<void>((resolve) => {
            const tmr = window.setTimeout(resolve, 4000);
            dialogueEl!.oncanplaythrough = () => {
              window.clearTimeout(tmr);
              resolve();
            };
            dialogueEl!.onerror = () => {
              window.clearTimeout(tmr);
              resolve();
            };
          });
          const dSrc = audioCtx.createMediaElementSource(dialogueEl);
          const dGain = audioCtx.createGain();
          dGain.gain.value = Math.max(0, Math.min(1.5, dialogueVol));
          dSrc.connect(dGain);
          dGain.connect(dest);
          hasAnyAudio = true;
        } catch {
          dialogueEl = null;
        }
      }

      // 4. Uploaded Video Original Audio + AI Voice Effect
      if ((custom.originalAudioVolume ?? 0.85) > 0.01) {
        for (const lc of loadedClips) {
          if (lc.el instanceof HTMLVideoElement) {
            try {
              const vidSrc = audioCtx.createMediaElementSource(lc.el);
              const detach = connectWithVoiceEffect(
                audioCtx,
                vidSrc,
                dest,
                voiceEffect,
                custom.originalAudioVolume ?? 0.85
              );
              voiceCleanups.push(detach);
              hasAnyAudio = true;
            } catch {
              // clip has no audio track or blocked
            }
          }
        }
      }

      if (hasAnyAudio && dest.stream.getAudioTracks().length > 0) {
        combinedStream = new MediaStream([
          ...canvasStream.getVideoTracks(),
          ...dest.stream.getAudioTracks(),
        ]);
      }
    }
  } catch {
    // continue video-only if audio graph fails
  }

  const { mimeType, extension, isMp4 } = detectBestVideoRecorderMime();
  if (typeof MediaRecorder === 'undefined') {
    musicCtrl?.stop();
    voiceCleanups.forEach((fn) => fn());
    audioCtx?.close().catch(() => {});
    throw new Error('Video recording/export is not supported in this browser.');
  }

  const bitrate = resolution === '4k' ? 18_000_000 : resolution === '1080p' ? 8_000_000 : 4_500_000;
  const recorder = mimeType
    ? new MediaRecorder(combinedStream, { mimeType, videoBitsPerSecond: bitrate })
    : new MediaRecorder(combinedStream, { videoBitsPerSecond: bitrate });

  const chunks: Blob[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  let rafId = 0;
  let aborted = false;
  let dialogueTriggered = false;

  const cleanup = () => {
    window.cancelAnimationFrame(rafId);
    musicCtrl?.stop();
    musicCtrl = null;
    if (musicBufferSrc) {
      try {
        musicBufferSrc.stop();
        musicBufferSrc.disconnect();
      } catch {
        // already stopped
      }
      musicBufferSrc = null;
    }
    if (dialogueEl) {
      dialogueEl.pause();
      dialogueEl.src = '';
      dialogueEl = null;
    }
    voiceCleanups.forEach((fn) => fn());
    loadedClips.forEach((lc) => {
      if (lc.el instanceof HTMLVideoElement) {
        lc.el.pause();
        lc.el.src = '';
      }
    });
    if (audioCtx) {
      audioCtx.close().catch(() => {});
      audioCtx = null;
    }
  };

  const resultPromise = new Promise<ExportResult>((resolve, reject) => {
    recorder.onstop = () => {
      cleanup();
      if (aborted) {
        reject(new Error('Export cancelled.'));
        return;
      }
      const actualMime = mimeType || chunks[0]?.type || (isMp4 ? 'video/mp4' : 'video/webm');
      const blob = new Blob(chunks, { type: actualMime });
      if (blob.size < 1000) {
        reject(new Error('Export produced an empty file. Please try 720p or 1080p.'));
        return;
      }
      const url = URL.createObjectURL(blob);
      const safeName = tpl.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'vision-video';
      resolve({
        blob,
        url,
        mimeType: actualMime,
        extension,
        isMp4,
        fileName: `${safeName}-${resolution}.${extension}`,
        width,
        height,
        fps,
        resolution,
      });
    };
    recorder.onerror = () => {
      cleanup();
      reject(new Error('Video encoder failed during export. Try lowering resolution to 1080p or 720p.'));
    };
  });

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

  const exportBpm = inferTemplateBpm(tpl, custom);
  const getClipAtTime = (t: number): { clip: LoadedClip | null; cutFlash: number } => {
    if (loadedClips.length === 0) return { clip: null, cutFlash: 0 };
    const resolved = getBeatAlignedClipIndex(t, safeDuration, exportBpm, loadedClips.length);
    return {
      clip: loadedClips[Math.max(0, Math.min(loadedClips.length - 1, resolved.clipIndex))],
      cutFlash: resolved.cutFlash,
    };
  };

  const first = loadedClips[0] || null;
  renderTemplateFrame(ctx, width, height, {
    tpl,
    custom,
    time: 0,
    duration: safeDuration,
    mediaEl: first?.el || null,
    mediaWidth: first?.w || 0,
    mediaHeight: first?.h || 0,
    isVideo: first?.input.type === 'video',
    bgImageEl,
  });

  for (const lc of loadedClips) {
    if (lc.el instanceof HTMLVideoElement) {
      lc.el.play().catch(() => {});
    }
  }
  const trimStart = Math.max(0, custom.musicTrimStart ?? 0);
  const startOffset = Math.max(trimStart, custom.musicStartOffset ?? trimStart);
  if (musicBufferSrc && musicBufferSrc.buffer) {
    try {
      const loopLo = Math.max(0, musicBufferSrc.loopStart || 0);
      const loopHi = musicBufferSrc.loopEnd > loopLo + 0.25 ? musicBufferSrc.loopEnd : musicBufferSrc.buffer.duration;
      const safeStart = Math.max(loopLo, Math.min(loopHi - 0.15, startOffset));
      musicBufferSrc.start(0, safeStart);
    } catch {
      try {
        musicBufferSrc.start(0);
      } catch {
        // ignore
      }
    }
  }

  recorder.start(200);
  const startMs = performance.now();

  const step = () => {
    if (aborted) return;
    const elapsed = (performance.now() - startMs) / 1000;
    const clamped = Math.min(safeDuration, elapsed);
    const { clip: active, cutFlash } = getClipAtTime(clamped);

    // Trigger synchronized dialogue audio & real-time music ducking
    if (dialogueEl && !dialogueTriggered && clamped >= dialogueStartSec) {
      dialogueTriggered = true;
      dialogueEl.currentTime = 0;
      dialogueEl.play().catch(() => {});
    }
    const dialogueSpeaking = Boolean(
      dialogueEl && dialogueTriggered && !dialogueEl.paused && !dialogueEl.ended
    );
    if (autoDuck) {
      musicCtrl?.setDucking(dialogueSpeaking);
      if (customMusicGain && audioCtx) {
        try {
          customMusicGain.gain.setTargetAtTime(
            dialogueSpeaking ? musicVol * 0.28 : musicVol,
            audioCtx.currentTime,
            0.12
          );
        } catch {
          // ignore
        }
      }
    }

    if (active && active.el instanceof HTMLVideoElement) {
      active.el.playbackRate = computeSpeedAtTime(clamped, safeDuration, speedMode);
    }

    renderTemplateFrame(ctx, width, height, {
      tpl,
      custom,
      time: clamped,
      duration: safeDuration,
      mediaEl: active?.el || null,
      mediaWidth: active?.w || 0,
      mediaHeight: active?.h || 0,
      isVideo: active?.input.type === 'video',
      bgImageEl,
    });
    if (cutFlash > 0.01 && (custom.beatSync ?? true)) {
      ctx.save();
      ctx.fillStyle = `rgba(255, 255, 255, ${cutFlash.toFixed(3)})`;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }
    onProgress?.(Math.min(99, Math.round((clamped / safeDuration) * 100)));

    if (elapsed >= safeDuration) {
      onProgress?.(100);
      if (recorder.state !== 'inactive') {
        try {
          recorder.stop();
        } catch {
          cleanup();
        }
      }
      return;
    }
    rafId = window.requestAnimationFrame(step);
  };

  rafId = window.requestAnimationFrame(step);
  return resultPromise;
}

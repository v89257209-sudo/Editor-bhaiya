import type { FxTextStyle, VideoEffectItem } from '../data/videoEffects500';

export interface CombinedFxMotion {
  scale: number;
  offsetX: number;
  offsetY: number;
  rotationRad: number;
  skewX: number;
  skewY: number;
}

/** Deterministic pseudo-random helper so particles render smoothly without GC churn on Android phones */
function hash01(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/** Combines all active effects' color filters into a single real CSS filter string scaled by intensity */
export function buildCombinedFilterCss(effects: VideoEffectItem[], intensity = 0.85): string {
  if (effects.length === 0 || intensity <= 0.01) return 'none';
  let bright = 1;
  let contrast = 1;
  let sat = 1;
  let hue = 0;
  let sepia = 0;
  let gray = 0;
  let blur = 0;

  const w = Math.max(0.1, Math.min(1.5, intensity));
  effects.forEach((fx) => {
    const f = fx.filter;
    bright *= 1 + ((f.brightness ?? 1) - 1) * w;
    contrast *= 1 + ((f.contrast ?? 1) - 1) * w;
    sat *= 1 + ((f.saturate ?? 1) - 1) * w;
    hue += (f.hueRotate ?? 0) * w;
    sepia = Math.min(1, sepia + (f.sepia ?? 0) * w);
    gray = Math.min(1, gray + (f.grayscale ?? 0) * w);
    blur = Math.min(6, blur + (f.blur ?? 0) * w);
  });

  bright = Math.max(0.45, Math.min(1.65, bright));
  contrast = Math.max(0.65, Math.min(1.85, contrast));
  sat = Math.max(0, Math.min(2.2, sat));

  const parts = [
    `brightness(${bright.toFixed(3)})`,
    `contrast(${contrast.toFixed(3)})`,
    `saturate(${sat.toFixed(3)})`,
  ];
  if (Math.abs(hue) > 0.5) parts.push(`hue-rotate(${hue.toFixed(1)}deg)`);
  if (sepia > 0.01) parts.push(`sepia(${sepia.toFixed(3)})`);
  if (gray > 0.01) parts.push(`grayscale(${gray.toFixed(3)})`);
  if (blur > 0.08) parts.push(`blur(${blur.toFixed(2)}px)`);
  return parts.join(' ');
}

/** Computes real combined camera/3D/velocity motion transforms for the active effect stack */
export function computeCombinedMotion(
  effects: VideoEffectItem[],
  time: number,
  duration: number,
  intensity = 0.85,
  animSpeed = 1,
  beatPulse = 0
): CombinedFxMotion {
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;
  let rotationRad = 0;
  let skewX = 0;
  let skewY = 0;

  if (effects.length === 0 || intensity <= 0.01) {
    return { scale, offsetX, offsetY, rotationRad, skewX, skewY };
  }

  const safeDur = Math.max(1, duration);
  const t = time * Math.max(0.3, Math.min(2.5, animSpeed));
  const prog = (t % safeDur) / safeDur;

  effects.forEach((fx) => {
    const amt = fx.motionAmount * intensity;
    if (amt <= 0.005 || fx.motion === 'none') return;
    switch (fx.motion) {
      case 'zoom_in':
        scale += prog * 0.14 * amt;
        break;
      case 'zoom_out':
        scale += (1 - prog) * 0.16 * amt;
        break;
      case 'pan_lr':
        scale += 0.09 * amt;
        offsetX += Math.sin(t * 1.1) * 0.032 * amt;
        break;
      case 'shake':
        offsetX += (Math.sin(t * 47.3) + Math.cos(t * 31.1)) * 0.007 * amt;
        offsetY += (Math.cos(t * 53.7) + Math.sin(t * 27.9)) * 0.007 * amt;
        rotationRad += Math.sin(t * 29.3) * 0.012 * amt;
        break;
      case 'bass_shake': {
        const hit = Math.pow(beatPulse, 1.5);
        scale += hit * 0.055 * amt;
        offsetX += Math.sin(t * 62) * 0.011 * hit * amt;
        offsetY += Math.cos(t * 54) * 0.01 * hit * amt;
        break;
      }
      case 'tilt_3d':
        scale += 0.08 * amt;
        skewX += Math.sin(t * 1.4) * 0.065 * amt;
        skewY += Math.cos(t * 1.1) * 0.028 * amt;
        rotationRad += Math.sin(t * 0.9) * 0.032 * amt;
        break;
      case 'orbit_3d':
        scale += 0.1 * amt;
        skewX += Math.sin(t * 1.8) * 0.08 * amt;
        offsetX += Math.sin(t * 1.8) * 0.02 * amt;
        offsetY += Math.cos(t * 1.8) * 0.015 * amt;
        rotationRad += Math.cos(t * 1.3) * 0.042 * amt;
        break;
      case 'spin': {
        const wave = Math.sin(t * 2.2);
        scale += Math.abs(wave) * 0.12 * amt;
        rotationRad += wave * 0.12 * amt;
        break;
      }
      case 'whip': {
        const p = Math.sin(t * 3.1);
        scale += 0.07 * amt;
        offsetX += Math.pow(Math.abs(p), 3) * Math.sign(p) * 0.055 * amt;
        skewX += p * 0.05 * amt;
        break;
      }
      case 'breathe':
        scale += (0.5 + 0.5 * Math.sin(t * 1.6)) * 0.065 * amt;
        break;
      case 'velocity': {
        const pulse = Math.pow(Math.max(0, Math.sin(t * 2.8)), 4);
        scale += pulse * 0.15 * amt;
        offsetY -= pulse * 0.015 * amt;
        break;
      }
      case 'depth_pulse': {
        const d = Math.pow(0.5 + 0.5 * Math.sin(t * 2.1), 2);
        scale += d * 0.13 * amt;
        skewX += Math.sin(t * 1.2) * 0.035 * amt;
        break;
      }
      case 'heartbeat': {
        const cycle = (t * 1.25) % 1;
        const thump = cycle < 0.14 ? Math.sin((cycle / 0.14) * Math.PI) : cycle > 0.22 && cycle < 0.34 ? 0.65 * Math.sin(((cycle - 0.22) / 0.12) * Math.PI) : 0;
        scale += thump * 0.07 * amt;
        break;
      }
      case 'drift':
        scale += 0.05 * amt;
        offsetX += Math.sin(t * 0.85) * 0.018 * amt;
        offsetY += Math.cos(t * 0.72) * 0.014 * amt;
        break;
      default:
        break;
    }
  });

  return {
    scale: Math.max(0.88, Math.min(1.42, scale)),
    offsetX: Math.max(-0.1, Math.min(0.1, offsetX)),
    offsetY: Math.max(-0.1, Math.min(0.1, offsetY)),
    rotationRad: Math.max(-0.22, Math.min(0.22, rotationRad)),
    skewX: Math.max(-0.14, Math.min(0.14, skewX)),
    skewY: Math.max(-0.08, Math.min(0.08, skewY)),
  };
}

/** Returns the dominant text style from the active effect stack (if any) */
export function resolveActiveTextStyle(effects: VideoEffectItem[]): FxTextStyle {
  for (let i = effects.length - 1; i >= 0; i--) {
    if (effects[i].textStyle && effects[i].textStyle !== 'none') {
      return effects[i].textStyle!;
    }
  }
  return 'none';
}

function drawLightningBolt(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  color: string,
  secondary: string,
  alpha: number
) {
  const pulse = Math.pow(Math.max(0, Math.sin(t * 5.2) * Math.sin(t * 17.3)), 2);
  if (pulse < 0.08) return;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.fillStyle = `rgba(255,255,255,${(pulse * 0.22 * alpha).toFixed(3)})`;
  ctx.fillRect(0, 0, w, h);

  const seed = Math.floor(t * 4.5);
  let x = w * (0.2 + hash01(seed) * 0.6);
  let y = 0;
  ctx.strokeStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = Math.max(8, Math.min(w, h) * 0.03);
  ctx.lineWidth = Math.max(2, w * 0.006);
  ctx.globalAlpha = Math.min(1, pulse * 1.15 * alpha);
  ctx.beginPath();
  ctx.moveTo(x, y);
  const steps = 9;
  for (let i = 1; i <= steps; i++) {
    x += (hash01(seed * 13 + i * 7) - 0.5) * w * 0.14;
    y = (h / steps) * i * 0.92;
    ctx.lineTo(x, y);
  }
  ctx.stroke();

  ctx.strokeStyle = secondary;
  ctx.lineWidth = Math.max(1, w * 0.0025);
  ctx.stroke();
  ctx.restore();
}

function drawSingleOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fx: VideoEffectItem,
  t: number,
  intensity: number,
  beatPulse: number,
  isMiniPreview: boolean
) {
  const ov = fx.overlay;
  if (ov === 'none' || intensity <= 0.02) return;
  const c1 = fx.overlayColor || fx.accent;
  const c2 = fx.overlaySecondaryColor || '#FFFFFF';
  const a = Math.max(0.05, Math.min(1, intensity));
  const countScale = isMiniPreview ? 0.35 : 1;

  ctx.save();
  switch (ov) {
    case 'lightning':
      ctx.restore();
      drawLightningBolt(ctx, w, h, t, c1, c2, a);
      return;

    case 'fire':
    case 'embers': {
      ctx.globalCompositeOperation = 'screen';
      const grad = ctx.createLinearGradient(0, h, 0, h * 0.42);
      grad.addColorStop(0, `${c1}${Math.round(0.55 * a * 255).toString(16).padStart(2, '0')}`);
      grad.addColorStop(0.5, `${c2}${Math.round(0.2 * a * 255).toString(16).padStart(2, '0')}`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, h * 0.4, w, h * 0.6);

      const n = Math.max(12, Math.round((ov === 'fire' ? 42 : 28) * countScale));
      for (let i = 0; i < n; i++) {
        const px = (hash01(i * 11.3) + Math.sin(t * 1.4 + i) * 0.03) * w;
        const speed = 0.25 + hash01(i * 7.1) * 0.45;
        const py = h - (((t * speed + hash01(i * 3.7)) % 1) * h * 0.95);
        const r = Math.max(1.5, (hash01(i * 5.9) * 0.011 + 0.004) * Math.min(w, h));
        ctx.fillStyle = i % 2 === 0 ? c1 : c2;
        ctx.globalAlpha = Math.max(0, (py / h) * 0.85 * a);
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'smoke': {
      const puffs = Math.max(5, Math.round(9 * countScale));
      for (let i = 0; i < puffs; i++) {
        const cx = ((hash01(i * 4.3) + t * (0.04 + (i % 3) * 0.015)) % 1.3 - 0.15) * w;
        const cy = h * (0.55 + hash01(i * 9.2) * 0.4);
        const rad = Math.min(w, h) * (0.25 + hash01(i * 6.4) * 0.22);
        const g = ctx.createRadialGradient(cx, cy, rad * 0.05, cx, cy, rad);
        g.addColorStop(0, `rgba(203, 213, 225, ${(0.22 * a).toFixed(3)})`);
        g.addColorStop(1, 'rgba(15, 23, 42, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'rain': {
      const n = Math.max(20, Math.round(72 * countScale));
      ctx.strokeStyle = c1;
      ctx.lineWidth = Math.max(1, w * 0.0022);
      ctx.globalAlpha = 0.48 * a;
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const x = ((hash01(i * 19.1) * 1.2 - 0.1) * w + ((t * 140) % (w * 0.25))) % w;
        const y = ((t * (1.6 + hash01(i * 3.3) * 0.9) + hash01(i * 8.7)) % 1) * h;
        const len = Math.max(8, h * (0.04 + hash01(i * 5.5) * 0.04));
        ctx.moveTo(x, y);
        ctx.lineTo(x - len * 0.22, y + len);
      }
      ctx.stroke();
      break;
    }

    case 'snow': {
      const n = Math.max(16, Math.round(52 * countScale));
      ctx.fillStyle = c1;
      for (let i = 0; i < n; i++) {
        const sx = (hash01(i * 13.7) * w + Math.sin(t * 0.9 + i) * w * 0.04 + w) % w;
        const sy = ((t * (0.14 + hash01(i * 4.9) * 0.18) + hash01(i * 7.3)) % 1) * h;
        const r = Math.max(1.2, (0.003 + hash01(i * 9.1) * 0.006) * Math.min(w, h));
        ctx.globalAlpha = (0.4 + hash01(i * 2.1) * 0.5) * a;
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'dust':
    case 'gold_particles':
    case 'stars': {
      ctx.globalCompositeOperation = 'screen';
      const n = Math.max(14, Math.round((ov === 'stars' ? 40 : 34) * countScale));
      for (let i = 0; i < n; i++) {
        const px = (hash01(i * 17.3) + Math.sin(t * 0.45 + i * 2) * 0.03) * w;
        const py = (hash01(i * 23.1) - t * 0.05 * (0.5 + hash01(i * 3.1)) + 10) % 1 * h;
        const twinkle = 0.45 + 0.55 * Math.sin(t * (2.5 + hash01(i * 6.7) * 4) + i);
        const r = Math.max(1.2, (0.003 + hash01(i * 11.7) * 0.0065) * Math.min(w, h));
        ctx.fillStyle = ov === 'gold_particles' ? (i % 3 === 0 ? c2 : c1) : c1;
        ctx.globalAlpha = twinkle * (ov === 'dust' ? 0.5 : 0.85) * a;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'sparks': {
      ctx.globalCompositeOperation = 'screen';
      const n = Math.max(14, Math.round(36 * countScale));
      for (let i = 0; i < n; i++) {
        const angle = hash01(i * 9.7) * Math.PI * 2;
        const cycle = (t * (0.7 + hash01(i * 4.1) * 0.6) + hash01(i * 13.3)) % 1;
        const dist = cycle * Math.min(w, h) * 0.58;
        const px = w * 0.5 + Math.cos(angle) * dist;
        const py = h * 0.52 + Math.sin(angle) * dist;
        ctx.strokeStyle = i % 2 === 0 ? c1 : c2;
        ctx.lineWidth = Math.max(1.2, w * 0.003);
        ctx.globalAlpha = (1 - cycle) * 0.9 * a;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px - Math.cos(angle) * dist * 0.14, py - Math.sin(angle) * dist * 0.14);
        ctx.stroke();
      }
      break;
    }

    case 'flower_petals': {
      const n = Math.max(10, Math.round(28 * countScale));
      for (let i = 0; i < n; i++) {
        const px = (hash01(i * 14.3) * w + Math.sin(t * 1.3 + i) * w * 0.06 + w) % w;
        const py = ((t * (0.16 + hash01(i * 6.3) * 0.14) + hash01(i * 2.9)) % 1.15 - 0.08) * h;
        const rx = Math.max(3, Math.min(w, h) * (0.011 + hash01(i * 8.1) * 0.01));
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(t * 1.8 + i);
        ctx.fillStyle = i % 2 === 0 ? c1 : c2;
        ctx.globalAlpha = 0.8 * a;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, rx * 0.56, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      break;
    }

    case 'confetti': {
      const palette = ['#f43f5e', '#fbbf24', '#38bdf8', '#a855f7', '#34d399', '#fb923c'];
      const n = Math.max(14, Math.round(38 * countScale));
      for (let i = 0; i < n; i++) {
        const px = (hash01(i * 12.1) * w + Math.sin(t * 2 + i) * w * 0.05 + w) % w;
        const py = ((t * (0.28 + hash01(i * 5.2) * 0.24) + hash01(i * 9.8)) % 1.1 - 0.05) * h;
        const sz = Math.max(3, Math.min(w, h) * 0.014);
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(t * 3.5 + i);
        ctx.fillStyle = palette[i % palette.length];
        ctx.globalAlpha = 0.88 * a;
        ctx.fillRect(-sz / 2, -sz * 0.3, sz, sz * 0.6);
        ctx.restore();
      }
      break;
    }

    case 'bokeh':
    case 'bubbles': {
      ctx.globalCompositeOperation = 'screen';
      const n = Math.max(6, Math.round(14 * countScale));
      for (let i = 0; i < n; i++) {
        const px = (hash01(i * 21.1) + Math.sin(t * 0.6 + i) * 0.06) * w;
        const py = (hash01(i * 15.7) + Math.cos(t * 0.5 + i) * 0.05) * h;
        const r = Math.min(w, h) * (0.04 + hash01(i * 4.7) * 0.075);
        ctx.fillStyle = i % 2 === 0 ? c1 : c2;
        ctx.globalAlpha = (ov === 'bubbles' ? 0.2 : 0.16) * a;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
        if (ov === 'bubbles') {
          ctx.strokeStyle = c1;
          ctx.lineWidth = Math.max(1, w * 0.002);
          ctx.globalAlpha = 0.42 * a;
          ctx.stroke();
        }
      }
      break;
    }

    case 'light_rays': {
      ctx.globalCompositeOperation = 'screen';
      const beams = 5;
      for (let i = 0; i < beams; i++) {
        const offset = (i / beams - 0.5) * w * 1.1 + Math.sin(t * 0.7 + i) * w * 0.07;
        const g = ctx.createLinearGradient(w * 0.5 + offset, 0, w * 0.5 + offset - w * 0.25, h);
        g.addColorStop(0, `${c1}${Math.round(0.32 * a * 255).toString(16).padStart(2, '0')}`);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(w * 0.5 + offset - w * 0.07, 0);
        ctx.lineTo(w * 0.5 + offset + w * 0.07, 0);
        ctx.lineTo(w * 0.5 + offset - w * 0.15, h);
        ctx.lineTo(w * 0.5 + offset - w * 0.42, h);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }

    case 'laser': {
      ctx.globalCompositeOperation = 'screen';
      const beams = 4;
      for (let i = 0; i < beams; i++) {
        const x1 = w * 0.5 + Math.sin(t * (2.2 + i * 0.5) + i) * w * 0.5;
        const y1 = i % 2 === 0 ? 0 : h;
        const x2 = w * 0.5 - Math.cos(t * (1.8 + i * 0.4)) * w * 0.65;
        const y2 = i % 2 === 0 ? h : 0;
        ctx.strokeStyle = i % 2 === 0 ? c1 : c2;
        ctx.lineWidth = Math.max(2, w * 0.006);
        ctx.shadowColor = ctx.strokeStyle;
        ctx.shadowBlur = 12;
        ctx.globalAlpha = 0.62 * a;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
      break;
    }

    case 'spotlight': {
      const g = ctx.createRadialGradient(w * 0.5, h * 0.42, Math.min(w, h) * 0.12, w * 0.5, h * 0.45, Math.max(w, h) * 0.72);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, `rgba(0,0,0,${(0.72 * a).toFixed(3)})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      break;
    }

    case 'light_leak':
    case 'film_burn': {
      ctx.globalCompositeOperation = 'screen';
      const cx = w * (0.2 + 0.6 * (0.5 + 0.5 * Math.sin(t * 0.9)));
      const cy = h * (ov === 'film_burn' ? 0.5 : 0.25);
      const rad = Math.max(w, h) * (ov === 'film_burn' ? 0.65 : 0.55);
      const g = ctx.createRadialGradient(cx, cy, rad * 0.05, cx, cy, rad);
      g.addColorStop(0, `${c1}${Math.round((ov === 'film_burn' ? 0.5 : 0.34) * a * 255).toString(16).padStart(2, '0')}`);
      g.addColorStop(0.55, `${c2}${Math.round(0.18 * a * 255).toString(16).padStart(2, '0')}`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      break;
    }

    case 'lens_flare': {
      ctx.globalCompositeOperation = 'screen';
      const fxX = w * (0.15 + 0.7 * (0.5 + 0.5 * Math.sin(t * 0.85)));
      const fxY = h * 0.28;
      const g = ctx.createRadialGradient(fxX, fxY, 2, fxX, fxY, w * 0.35);
      g.addColorStop(0, `rgba(255,255,255,${(0.75 * a).toFixed(3)})`);
      g.addColorStop(0.3, `${c1}${Math.round(0.35 * a * 255).toString(16).padStart(2, '0')}`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = c1;
      ctx.globalAlpha = 0.28 * a;
      ctx.fillRect(0, fxY - Math.max(1, h * 0.005), w, Math.max(2, h * 0.01));
      break;
    }

    case 'aurora':
    case 'prism': {
      ctx.globalCompositeOperation = 'screen';
      const shift = Math.sin(t * 0.9) * w * 0.15;
      const g = ctx.createLinearGradient(shift, 0, w + shift, h);
      g.addColorStop(0, `${c1}${Math.round(0.32 * a * 255).toString(16).padStart(2, '0')}`);
      g.addColorStop(0.5, `${c2}${Math.round(0.28 * a * 255).toString(16).padStart(2, '0')}`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      break;
    }

    case 'divine_aura': {
      ctx.globalCompositeOperation = 'screen';
      const pulse = 0.88 + 0.12 * Math.sin(t * 2.4);
      const r = Math.min(w, h) * 0.44 * pulse;
      const g = ctx.createRadialGradient(w * 0.5, h * 0.45, r * 0.12, w * 0.5, h * 0.45, r * 1.45);
      g.addColorStop(0, `${c2}${Math.round(0.35 * a * 255).toString(16).padStart(2, '0')}`);
      g.addColorStop(0.5, `${c1}${Math.round(0.26 * a * 255).toString(16).padStart(2, '0')}`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      break;
    }

    case 'mandala': {
      ctx.globalCompositeOperation = 'screen';
      ctx.translate(w * 0.5, h * 0.45);
      ctx.rotate(t * 0.25);
      const r = Math.min(w, h) * 0.34;
      ctx.strokeStyle = c1;
      ctx.lineWidth = Math.max(1.2, Math.min(w, h) * 0.004);
      ctx.globalAlpha = 0.42 * a;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
      ctx.stroke();
      const petals = 12;
      for (let i = 0; i < petals; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI * 2) / petals);
        ctx.beginPath();
        ctx.ellipse(0, -r * 0.55, r * 0.14, r * 0.32, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      break;
    }

    case 'rgb_split':
    case 'glitch': {
      const hit = Math.pow(Math.max(0, Math.sin(t * 7.5)), 3) + beatPulse * 0.4;
      if (hit < 0.2 && ov === 'glitch') break;
      ctx.globalCompositeOperation = 'screen';
      const bars = ov === 'glitch' ? 6 : 3;
      for (let i = 0; i < bars; i++) {
        const y = hash01(Math.floor(t * 10) * 7 + i) * h;
        const bh = Math.max(2, h * (0.015 + hash01(i * 3.3) * 0.04));
        ctx.fillStyle = i % 2 === 0 ? c1 : c2;
        ctx.globalAlpha = Math.min(0.45, hit * 0.36 * a);
        ctx.fillRect((hash01(i * 5 + Math.floor(t * 12)) - 0.5) * w * 0.08, y, w, bh);
      }
      break;
    }

    case 'red_flash':
    case 'white_flash': {
      const flash = Math.pow(beatPulse, 2) * 0.42 * a;
      if (flash > 0.02) {
        ctx.fillStyle = ov === 'red_flash' ? `rgba(239, 68, 68, ${flash.toFixed(3)})` : `rgba(255, 255, 255, ${flash.toFixed(3)})`;
        ctx.fillRect(0, 0, w, h);
      }
      break;
    }

    case 'film_grain': {
      const dots = Math.max(40, Math.round(130 * countScale));
      const frame = Math.floor(t * 24);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.globalAlpha = 0.28 * a;
      for (let i = 0; i < dots; i++) {
        const gx = hash01(frame * 37 + i * 3.1) * w;
        const gy = hash01(frame * 19 + i * 7.7) * h;
        ctx.fillRect(gx, gy, 1.5, 1.5);
      }
      break;
    }

    case 'scanlines': {
      ctx.fillStyle = `rgba(0,0,0,${(0.22 * a).toFixed(3)})`;
      const step = Math.max(4, Math.round(h / 90));
      for (let y = 0; y < h; y += step * 2) {
        ctx.fillRect(0, y, w, step * 0.8);
      }
      break;
    }

    case 'neon_border': {
      const pad = Math.max(4, Math.min(w, h) * 0.028);
      ctx.strokeStyle = c1;
      ctx.shadowColor = c1;
      ctx.shadowBlur = Math.max(8, pad * 1.6);
      ctx.lineWidth = Math.max(2, pad * 0.35);
      ctx.globalAlpha = (0.7 + 0.25 * Math.sin(t * 4)) * a;
      ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);
      break;
    }

    case 'cinema_bars': {
      const barH = Math.round(h * 0.095 * Math.min(1, a));
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, w, barH);
      ctx.fillRect(0, h - barH, w, barH);
      break;
    }

    case 'vignette': {
      const g = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.28, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, `rgba(0,0,0,${(0.62 * a).toFixed(3)})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      break;
    }

    case 'water_ripple': {
      ctx.strokeStyle = c1;
      ctx.lineWidth = Math.max(1, w * 0.003);
      for (let i = 0; i < 3; i++) {
        const p = (t * 0.6 + i / 3) % 1;
        ctx.globalAlpha = (1 - p) * 0.4 * a;
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 0.5, p * Math.min(w, h) * 0.55, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }
    default:
      break;
  }
  ctx.restore();
}

/** Renders all active effects' animated procedural overlays in order */
export function renderActiveEffectsOverlays(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  effects: VideoEffectItem[],
  time: number,
  intensity = 0.85,
  animSpeed = 1,
  beatPulse = 0,
  isMiniPreview = false
) {
  if (effects.length === 0 || intensity <= 0.01) return;
  const t = time * Math.max(0.3, Math.min(2.5, animSpeed));
  // Cap simultaneous heavy overlays at 6 on screen so Android phones stay silky smooth
  const stack = effects.slice(0, 6);
  for (const fx of stack) {
    drawSingleOverlay(ctx, w, h, fx, t, intensity, beatPulse, isMiniPreview);
  }
}

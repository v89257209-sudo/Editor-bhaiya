import {
  ColorGrade,
  EasingType,
  Keyframe,
  LutPreset,
  TimelineClip,
  TimelineTrack,
} from './types';

export interface EvaluatedTransform {
  x: number;
  y: number;
  scale: number;
  rotation: number;
  opacity: number;
}

export function applyEasing(t: number, easing: EasingType): number {
  const c = Math.max(0, Math.min(1, t));
  switch (easing) {
    case 'easeIn':
      return c * c * c;
    case 'easeOut':
      return 1 - Math.pow(1 - c, 3);
    case 'easeInOut':
      return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
    case 'bounce': {
      const n1 = 7.5625;
      const d1 = 2.75;
      if (c < 1 / d1) return n1 * c * c;
      if (c < 2 / d1) return n1 * (c - 1.5 / d1) * (c - 1.5 / d1) + 0.75;
      if (c < 2.5 / d1) return n1 * (c - 2.25 / d1) * (c - 2.25 / d1) + 0.9375;
      return n1 * (c - 2.625 / d1) * (c - 2.625 / d1) + 0.984375;
    }
    default:
      return c;
  }
}

export function evaluateKeyframes(keyframes: Keyframe[], localTime: number): EvaluatedTransform {
  if (!keyframes || keyframes.length === 0) {
    return { x: 0, y: 0, scale: 1, rotation: 0, opacity: 1 };
  }
  const sorted = [...keyframes].sort((a, b) => a.timeOffset - b.timeOffset);
  if (localTime <= sorted[0].timeOffset) {
    const k = sorted[0];
    return { x: k.x, y: k.y, scale: k.scale, rotation: k.rotation, opacity: k.opacity };
  }
  if (localTime >= sorted[sorted.length - 1].timeOffset) {
    const k = sorted[sorted.length - 1];
    return { x: k.x, y: k.y, scale: k.scale, rotation: k.rotation, opacity: k.opacity };
  }
  for (let i = 0; i < sorted.length - 1; i += 1) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (localTime >= a.timeOffset && localTime <= b.timeOffset) {
      const span = Math.max(0.0001, b.timeOffset - a.timeOffset);
      const t = applyEasing((localTime - a.timeOffset) / span, b.easing || 'easeInOut');
      return {
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
        scale: a.scale + (b.scale - a.scale) * t,
        rotation: a.rotation + (b.rotation - a.rotation) * t,
        opacity: a.opacity + (b.opacity - a.opacity) * t,
      };
    }
  }
  return { x: 0, y: 0, scale: 1, rotation: 0, opacity: 1 };
}

const LUT_OVERLAYS: Record<LutPreset, { color: string; alpha: number; filter: string }> = {
  none: { color: '', alpha: 0, filter: '' },
  teal_orange: { color: 'rgba(14, 116, 144, 0.16)', alpha: 0.18, filter: 'contrast(112%) saturate(118%)' },
  film_2383: { color: 'rgba(120, 90, 50, 0.12)', alpha: 0.14, filter: 'contrast(110%) sepia(10%) saturate(96%)' },
  moody_violet: { color: 'rgba(109, 40, 217, 0.2)', alpha: 0.22, filter: 'contrast(116%) saturate(110%)' },
  golden_hour: { color: 'rgba(245, 158, 11, 0.18)', alpha: 0.2, filter: 'brightness(104%) saturate(120%)' },
  noir_contrast: { color: '', alpha: 0, filter: 'grayscale(100%) contrast(138%)' },
  cyber_cobalt: { color: 'rgba(37, 99, 235, 0.22)', alpha: 0.22, filter: 'contrast(118%) saturate(134%)' },
  bleach_bypass: { color: 'rgba(148, 163, 184, 0.12)', alpha: 0.12, filter: 'contrast(130%) saturate(65%)' },
};

export function buildFilterString(grade: ColorGrade, blurPx: number): string {
  const exposureFactor = 1 + grade.exposure / 160;
  const gammaLift = 1 + (grade.curveGamma + grade.curveGain * 0.5) / 140;
  const brightness = Math.max(10, Math.round(grade.brightness * exposureFactor * gammaLift));
  const contrast = Math.max(10, Math.round(grade.contrast + grade.highlights * 0.18 - grade.shadows * 0.15 + grade.curveLift * 0.2));
  const sepia = grade.temperature > 0 ? Math.min(45, grade.temperature * 0.35) : 0;
  const hue = grade.tint * 0.5 + (grade.temperature < 0 ? grade.temperature * 0.35 : 0);
  const lutFilter = LUT_OVERLAYS[grade.lut]?.filter || '';
  return `brightness(${brightness}%) contrast(${contrast}%) saturate(${grade.saturation}%) sepia(${sepia}%) hue-rotate(${hue}deg) blur(${blurPx}px) ${lutFilter}`.trim();
}

export function renderCompositionFrame(params: {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  currentTime: number;
  tracks: TimelineTrack[];
  clips: TimelineClip[];
  mediaMap: Map<string, HTMLVideoElement | HTMLImageElement>;
  showSafeZones?: boolean;
}) {
  const { ctx, width, height, currentTime, tracks, clips, mediaMap, showSafeZones } = params;

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#07080D';
  ctx.fillRect(0, 0, width, height);

  // Render from bottom track to top track (reverse order of UI list so text sits above video)
  const orderedTracks = [...tracks].reverse();
  let maxCinema = 0;

  for (const track of orderedTracks) {
    if (track.hidden || track.type === 'audio') continue;
    const activeClips = clips.filter(
      (c) => c.trackId === track.id && currentTime >= c.startTime && currentTime < c.startTime + c.duration
    );

    for (const clip of activeClips) {
      const localTime = currentTime - clip.startTime;
      const progress = Math.max(0, Math.min(1, localTime / Math.max(0.01, clip.duration)));
      const transform = evaluateKeyframes(clip.keyframes, localTime);

      // Transitions
      const td = Math.min(clip.transitionDuration || 0.4, clip.duration * 0.45);
      let transAlpha = 1;
      let transShiftX = 0;
      let transScale = 1;
      let flashAlpha = 0;

      if (clip.transition !== 'none' && td > 0) {
        if (localTime < td) {
          const p = applyEasing(localTime / td, 'easeOut');
          if (clip.transition === 'fade' || clip.transition === 'cross_dissolve') transAlpha = p;
          if (clip.transition === 'slide_left') transShiftX = (1 - p) * width * 0.35;
          if (clip.transition === 'zoom_in') transScale = 1.18 - p * 0.18;
          if (clip.transition === 'flash_white') flashAlpha = (1 - p) * 0.72;
        } else if (clip.duration - localTime < td) {
          const p = applyEasing((clip.duration - localTime) / td, 'easeIn');
          if (clip.transition === 'fade' || clip.transition === 'cross_dissolve') transAlpha = p;
          if (clip.transition === 'flash_white') flashAlpha = (1 - p) * 0.5;
        }
      }

      if (clip.effects.cinematic > maxCinema) maxCinema = clip.effects.cinematic;

      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, transform.opacity * transAlpha));

      if (clip.transition === 'wipe' && localTime < td) {
        const p = applyEasing(localTime / td, 'easeOut');
        ctx.beginPath();
        ctx.rect(0, 0, width * p, height);
        ctx.clip();
      }

      // Real custom clip masking
      if (clip.maskShape && clip.maskShape !== 'none') {
        ctx.beginPath();
        if (clip.maskShape === 'circle') {
          ctx.arc(width / 2, height / 2, Math.min(width, height) * 0.42, 0, Math.PI * 2);
        } else if (clip.maskShape === 'rounded') {
          const pad = Math.min(width, height) * 0.06;
          const r = Math.min(width, height) * 0.08;
          ctx.roundRect(pad, pad, width - pad * 2, height - pad * 2, r);
        } else if (clip.maskShape === 'split_left') {
          ctx.rect(0, 0, width * 0.5, height);
        } else if (clip.maskShape === 'split_right') {
          ctx.rect(width * 0.5, 0, width * 0.5, height);
        } else if (clip.maskShape === 'cinema_bar') {
          const bar = height * 0.14;
          ctx.rect(0, bar, width, height - bar * 2);
        }
        ctx.clip();
      }

      ctx.translate(
        width / 2 + (transform.x / 100) * width + transShiftX,
        height / 2 + (transform.y / 100) * height
      );
      if (clip.rotate) {
        ctx.rotate((clip.rotate * Math.PI) / 180);
      }
      if (clip.flipX || clip.flipY) {
        ctx.scale(clip.flipX ? -1 : 1, clip.flipY ? -1 : 1);
      }
      if (clip.cropZoom && clip.cropZoom !== 1) {
        ctx.scale(clip.cropZoom, clip.cropZoom);
      }
      ctx.rotate((transform.rotation * Math.PI) / 180);
      ctx.scale(transform.scale * transScale, transform.scale * transScale);

      if (clip.type === 'text' && clip.textStyle) {
        drawStyledText(ctx, clip.textStyle, width, height, localTime, clip.duration);
      } else if (clip.type === 'color') {
        const grad = ctx.createLinearGradient(-width / 2, -height / 2, width / 2, height / 2);
        const shift = Math.sin(currentTime * 0.9) * 0.15;
        grad.addColorStop(0, clip.colorFill || '#11131E');
        grad.addColorStop(Math.max(0.2, Math.min(0.8, 0.5 + shift)), clip.colorAccent || '#4F46E5');
        grad.addColorStop(1, '#09090F');
        ctx.filter = buildFilterString(clip.colorGrade, clip.effects.blur);
        ctx.fillStyle = grad;
        ctx.fillRect(-width / 2, -height / 2, width, height);

        // Subtle animated atmospheric orbs on template beds
        const orbGrad = ctx.createRadialGradient(
          Math.sin(currentTime * 0.7) * width * 0.22,
          Math.cos(currentTime * 0.5) * height * 0.18,
          10,
          0,
          0,
          Math.max(width, height) * 0.65
        );
        orbGrad.addColorStop(0, 'rgba(139, 92, 246, 0.34)');
        orbGrad.addColorStop(0.5, 'rgba(56, 189, 248, 0.12)');
        orbGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = orbGrad;
        ctx.fillRect(-width / 2, -height / 2, width, height);
        ctx.filter = 'none';
      } else if (clip.type === 'video' || clip.type === 'image') {
        const media = mediaMap.get(clip.id);
        if (media) {
          const natW =
            media instanceof HTMLVideoElement ? media.videoWidth : media.naturalWidth;
          const natH =
            media instanceof HTMLVideoElement ? media.videoHeight : media.naturalHeight;
          if (natW > 0 && natH > 0) {
            ctx.filter = buildFilterString(clip.colorGrade, clip.effects.blur);

            // Chroma key green-screen removal on isolated offscreen canvas so lower layers remain intact
            if (clip.chromaKey.enabled) {
              const keyCanvas = getChromaCanvas(width, height);
              const kctx = keyCanvas.getContext('2d');
              if (kctx) {
                kctx.clearRect(0, 0, width, height);
                kctx.save();
                kctx.translate(width / 2, height / 2);
                kctx.filter = buildFilterString(clip.colorGrade, clip.effects.blur);
                drawMediaFitted(kctx, media, natW, natH, width, height, clip.fitMode, 0, 0);
                kctx.filter = 'none';
                kctx.restore();
                applyChromaKey(kctx, width, height, clip.chromaKey.color, clip.chromaKey.tolerance);
                ctx.filter = 'none';
                ctx.drawImage(keyCanvas, -width / 2, -height / 2, width, height);
              }
            } else {
              // Motion blur ghost trail pass
              if (clip.effects.motionBlur > 0) {
                const offset = (clip.effects.motionBlur / 100) * 18;
                ctx.save();
                ctx.globalAlpha = 0.22;
                drawMediaFitted(ctx, media, natW, natH, width, height, clip.fitMode, -offset, 0);
                drawMediaFitted(ctx, media, natW, natH, width, height, clip.fitMode, offset, 0);
                ctx.restore();
              }

              drawMediaFitted(ctx, media, natW, natH, width, height, clip.fitMode, 0, 0);
              ctx.filter = 'none';
            }
          }
        }
      }

      ctx.restore();

      // Optional clip border stroke
      if (clip.borderWidth && clip.borderWidth > 0 && clip.type !== 'text') {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, transform.opacity * transAlpha));
        ctx.strokeStyle = clip.borderColor || '#FFFFFF';
        ctx.lineWidth = clip.borderWidth * (width / 640);
        if (clip.maskShape === 'circle') {
          ctx.beginPath();
          ctx.arc(width / 2, height / 2, Math.min(width, height) * 0.42, 0, Math.PI * 2);
          ctx.stroke();
        } else if (clip.maskShape === 'rounded') {
          const pad = Math.min(width, height) * 0.06;
          const r = Math.min(width, height) * 0.08;
          ctx.beginPath();
          ctx.roundRect(pad, pad, width - pad * 2, height - pad * 2, r);
          ctx.stroke();
        } else if (clip.maskShape === 'split_left') {
          ctx.strokeRect(0, 0, width * 0.5, height);
        } else if (clip.maskShape === 'split_right') {
          ctx.strokeRect(width * 0.5, 0, width * 0.5, height);
        } else if (clip.maskShape === 'cinema_bar') {
          const bar = height * 0.14;
          ctx.strokeRect(0, bar, width, height - bar * 2);
        } else {
          const inset = ctx.lineWidth / 2;
          ctx.strokeRect(inset, inset, width - ctx.lineWidth, height - ctx.lineWidth);
        }
        ctx.restore();
      }

      // LUT tint overlay respecting clip opacity
      const lut = LUT_OVERLAYS[clip.colorGrade.lut];
      if (lut && lut.alpha > 0 && clip.type !== 'text') {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, transform.opacity * transAlpha));
        ctx.fillStyle = lut.color;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      }

      // Advanced Video Effects overlays
      if (clip.type !== 'text') {
        applyPostEffects(ctx, width, height, clip, currentTime, progress);
      }

      if (flashAlpha > 0) {
        ctx.fillStyle = `rgba(255,255,255,${flashAlpha})`;
        ctx.fillRect(0, 0, width, height);
      }
    }
  }

  // Cinematic letterbox bars
  if (maxCinema > 0) {
    const barH = Math.round(height * 0.1 * (maxCinema / 100));
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, width, barH);
    ctx.fillRect(0, height - barH, width, barH);
  }

  if (showSafeZones) {
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.setLineDash([8, 8]);
    ctx.lineWidth = 2;
    ctx.strokeRect(width * 0.06, height * 0.08, width * 0.88, height * 0.84);
    ctx.restore();
  }
}

function drawMediaFitted(
  ctx: CanvasRenderingContext2D,
  media: HTMLVideoElement | HTMLImageElement,
  natW: number,
  natH: number,
  width: number,
  height: number,
  fitMode: TimelineClip['fitMode'],
  ox: number,
  oy: number
) {
  const sRatio = natW / natH;
  const dRatio = width / height;

  if (fitMode === 'blur_fill') {
    ctx.save();
    ctx.filter = `${ctx.filter === 'none' ? '' : ctx.filter} blur(26px) brightness(0.6)`.trim();
    const bw = sRatio > dRatio ? height * sRatio : width;
    const bh = sRatio > dRatio ? height : width / sRatio;
    ctx.drawImage(media, -bw / 2 + ox, -bh / 2 + oy, bw, bh);
    ctx.restore();

    const fw = sRatio > dRatio ? width : height * sRatio;
    const fh = sRatio > dRatio ? width / sRatio : height;
    ctx.drawImage(media, -fw / 2 + ox, -fh / 2 + oy, fw, fh);
    return;
  }

  if (fitMode === 'cover') {
    const cw = sRatio > dRatio ? height * sRatio : width;
    const ch = sRatio > dRatio ? height : width / sRatio;
    ctx.drawImage(media, -cw / 2 + ox, -ch / 2 + oy, cw, ch);
  } else {
    const fw = sRatio > dRatio ? width : height * sRatio;
    const fh = sRatio > dRatio ? width / sRatio : height;
    ctx.drawImage(media, -fw / 2 + ox, -fh / 2 + oy, fw, fh);
  }
}

let _chromaCanvas: HTMLCanvasElement | null = null;
function getChromaCanvas(width: number, height: number): HTMLCanvasElement {
  if (!_chromaCanvas) _chromaCanvas = document.createElement('canvas');
  if (_chromaCanvas.width !== width || _chromaCanvas.height !== height) {
    _chromaCanvas.width = width;
    _chromaCanvas.height = height;
  }
  return _chromaCanvas;
}

function applyChromaKey(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  hex: string,
  tolerance: number
) {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const rT = parseInt(hex.slice(1, 3), 16);
  const gT = parseInt(hex.slice(3, 5), 16);
  const bT = parseInt(hex.slice(5, 7), 16);
  const maxD = tolerance * 2.1;
  for (let i = 0; i < d.length; i += 4) {
    const dist = Math.hypot(d[i] - rT, d[i + 1] - gT, d[i + 2] - bT);
    if (dist < maxD) {
      d[i + 3] = 0;
    } else if (dist < maxD + 22) {
      d[i + 3] = Math.round(((dist - maxD) / 22) * d[i + 3]);
    }
  }
  ctx.putImageData(img, 0, 0);
}

function applyPostEffects(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  clip: TimelineClip,
  time: number,
  _progress: number
) {
  const fx = clip.effects;

  // RGB Split
  if (fx.rgbSplit > 0) {
    const shift = Math.round((fx.rgbSplit / 100) * 14);
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = 'rgba(255, 0, 90, 0.25)';
    ctx.fillRect(-shift, 0, width, height);
    ctx.drawImage(ctx.canvas, shift, 0);
    ctx.restore();
  }

  // Glitch slice shift
  if (fx.glitch > 0 && Math.sin(time * 24) > 0.3) {
    const slices = Math.max(2, Math.round((fx.glitch / 100) * 6));
    for (let i = 0; i < slices; i += 1) {
      const sy = Math.abs(Math.sin(time * 17 + i * 3.1)) * height * 0.85;
      const sh = 12 + (i % 3) * 14;
      const dx = Math.sin(time * 43 + i * 7) * (fx.glitch / 100) * 42;
      ctx.drawImage(ctx.canvas, 0, sy, width, sh, dx, sy, width, sh);
    }
  }

  // VHS scanlines
  if (fx.vhs > 0) {
    ctx.save();
    ctx.fillStyle = `rgba(0,0,0,${(fx.vhs / 100) * 0.22})`;
    for (let y = 0; y < height; y += 6) {
      ctx.fillRect(0, y, width, 2);
    }
    const barY = ((time * 90) % height);
    ctx.fillStyle = `rgba(255,255,255,${(fx.vhs / 100) * 0.08})`;
    ctx.fillRect(0, barY, width, 18);
    ctx.restore();
  }

  // Film grain
  if (fx.filmGrain > 0) {
    ctx.save();
    ctx.globalAlpha = (fx.filmGrain / 100) * 0.14;
    const count = Math.round((fx.filmGrain / 100) * 900);
    for (let i = 0; i < count; i += 1) {
      const x = Math.abs(Math.sin(i * 12.9898 + time * 45)) * width;
      const y = Math.abs(Math.sin(i * 78.233 + time * 19)) * height;
      ctx.fillStyle = i % 2 === 0 ? '#FFFFFF' : '#000000';
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.restore();
  }

  // Light leak
  if (fx.lightLeak > 0) {
    const lx = (Math.sin(time * 0.7) * 0.35 + 0.25) * width;
    const leak = ctx.createRadialGradient(lx, height * 0.2, 20, lx, height * 0.2, width * 0.65);
    leak.addColorStop(0, `rgba(251, 146, 60, ${(fx.lightLeak / 100) * 0.36})`);
    leak.addColorStop(0.5, `rgba(192, 132, 252, ${(fx.lightLeak / 100) * 0.2})`);
    leak.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = leak;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  // Glow
  if (fx.glow > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = (fx.glow / 100) * 0.24;
    ctx.filter = 'blur(18px)';
    ctx.drawImage(ctx.canvas, 0, 0);
    ctx.restore();
  }

  // Vignette
  if (fx.vignette > 0) {
    const vig = ctx.createRadialGradient(
      width / 2,
      height / 2,
      Math.min(width, height) * 0.28,
      width / 2,
      height / 2,
      Math.max(width, height) * 0.68
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, `rgba(0,0,0,${(fx.vignette / 100) * 0.72})`);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);
  }
}

function drawStyledText(
  ctx: CanvasRenderingContext2D,
  style: NonNullable<TimelineClip['textStyle']>,
  width: number,
  height: number,
  localTime: number,
  duration: number
) {
  const scaleFactor = width / 1280;
  const px = Math.max(18, Math.round(style.fontSize * scaleFactor));
  ctx.font = `700 ${px}px "${style.fontFamily}", Outfit, system-ui, sans-serif`;
  ctx.textAlign = style.align;
  ctx.textBaseline = 'middle';

  let text = style.text;
  let extraY = 0;
  let animScale = 1;

  if (style.animation === 'pop' && localTime < 0.35) {
    animScale = 0.7 + applyEasing(localTime / 0.35, 'bounce') * 0.3;
  } else if (style.animation === 'slide_up' && localTime < 0.45) {
    extraY = (1 - applyEasing(localTime / 0.45, 'easeOut')) * 48 * scaleFactor;
  } else if (style.animation === 'typewriter') {
    const ratio = Math.min(1, localTime / Math.max(0.6, duration * 0.65));
    text = style.text.slice(0, Math.max(1, Math.floor(style.text.length * ratio)));
  }

  ctx.save();
  ctx.translate(0, extraY);
  ctx.scale(animScale, animScale);

  const anchorX = style.align === 'left' ? -width * 0.42 : style.align === 'right' ? width * 0.42 : 0;
  let y = 0;
  if (style.template === 'lower_third') y = height * 0.28;
  if (style.template === 'cinema_sub' || style.template === 'karaoke_bar') y = height * 0.3;

  const maxLineW = width * 0.84;

  // Template card backing
  if (style.template === 'neon_hook') {
    const m = ctx.measureText(text);
    const boxW = Math.min(width * 0.9, m.width + 64 * scaleFactor);
    const boxH = px * 1.6;
    ctx.fillStyle = 'rgba(9, 9, 15, 0.82)';
    ctx.strokeStyle = style.accentColor;
    ctx.lineWidth = Math.max(2, 3 * scaleFactor);
    ctx.beginPath();
    ctx.roundRect(-boxW / 2, y - boxH / 2, boxW, boxH, 18 * scaleFactor);
    ctx.fill();
    ctx.stroke();
  } else if (style.template === 'lower_third') {
    const boxW = Math.min(width * 0.82, ctx.measureText(text).width + 60 * scaleFactor);
    ctx.fillStyle = 'rgba(9, 9, 15, 0.78)';
    ctx.beginPath();
    ctx.roundRect(-boxW / 2, y - px * 0.85, boxW, px * 1.7, 12 * scaleFactor);
    ctx.fill();
  }

  // Karaoke word-by-word highlighting
  if (style.animation === 'karaoke' || style.template === 'karaoke_bar') {
    const words = style.text.split(' ').filter(Boolean);
    const progress = Math.max(0, Math.min(0.999, localTime / Math.max(0.2, duration)));
    const activeWordIdx = Math.floor(progress * words.length);
    const fullStr = words.join(' ');
    const totalW = Math.min(maxLineW, ctx.measureText(fullStr).width);
    const boxW = totalW + 52 * scaleFactor;
    ctx.fillStyle = 'rgba(9, 9, 15, 0.78)';
    ctx.beginPath();
    ctx.roundRect(-boxW / 2, y - px * 0.88, boxW, px * 1.75, 14 * scaleFactor);
    ctx.fill();

    ctx.textAlign = 'left';
    let cursorX = -totalW / 2;
    const approxScale = totalW / Math.max(1, ctx.measureText(fullStr).width);
    words.forEach((word, i) => {
      const piece = `${word} `;
      const wWidth = ctx.measureText(piece).width * approxScale;
      ctx.fillStyle = i === activeWordIdx ? style.accentColor : '#FFFFFF';
      ctx.fillText(word, cursorX, y, wWidth + 4);
      cursorX += wWidth;
    });
    ctx.restore();
    return;
  }

  // 3D Extruded shadow
  if (style.shadow3D) {
    const depth = Math.max(2, Math.round(5 * scaleFactor));
    for (let d = depth; d >= 1; d -= 1) {
      ctx.fillStyle = d === depth ? 'rgba(0,0,0,0.6)' : style.accentColor;
      ctx.fillText(text, anchorX + d * 1.2, y + d * 1.2, maxLineW);
    }
  }

  if (style.strokeWidth > 0) {
    ctx.strokeStyle = style.strokeColor;
    ctx.lineWidth = style.strokeWidth * scaleFactor;
    ctx.strokeText(text, anchorX, y, maxLineW);
  }

  ctx.fillStyle = style.color;
  ctx.fillText(text, anchorX, y, maxLineW);
  ctx.restore();
}

/**
 * Real AI Auto Color Correction: samples the current frame pixels to compute balanced
 * exposure, contrast, temperature, and saturation automatically.
 */
export function computeAutoColorGrade(canvas: HTMLCanvasElement): Partial<ColorGrade> {
  const ctx = canvas.getContext('2d');
  if (!ctx) return {};
  const sampleW = 64;
  const sampleH = 36;
  const temp = document.createElement('canvas');
  temp.width = sampleW;
  temp.height = sampleH;
  const tctx = temp.getContext('2d');
  if (!tctx) return {};
  tctx.drawImage(canvas, 0, 0, sampleW, sampleH);
  const data = tctx.getImageData(0, 0, sampleW, sampleH).data;

  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  let lumMin = 255;
  let lumMax = 0;
  const pxCount = data.length / 4;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    rSum += r;
    gSum += g;
    bSum += b;
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    if (lum < lumMin) lumMin = lum;
    if (lum > lumMax) lumMax = lum;
  }

  const rAvg = rSum / pxCount;
  const bAvg = bSum / pxCount;
  const lAvg = 0.2126 * rAvg + 0.7152 * (gSum / pxCount) + 0.0722 * bAvg;
  const targetLum = 118;
  const exposure = Math.max(-35, Math.min(35, Math.round((targetLum - lAvg) * 0.42)));
  const range = Math.max(40, lumMax - lumMin);
  const contrast = Math.max(92, Math.min(138, Math.round((210 / range) * 100)));
  const temperature = Math.max(-35, Math.min(35, Math.round((bAvg - rAvg) * 0.35)));

  return {
    exposure,
    brightness: 102,
    contrast,
    saturation: 112,
    temperature,
    highlights: -6,
    shadows: 10,
  };
}

/**
 * Real Scene Change Detection using frame luminance delta sampling across an uploaded video.
 */
export async function detectVideoScenes(videoUrl: string, duration: number): Promise<number[]> {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.src = videoUrl;
    video.muted = true;
    video.crossOrigin = 'anonymous';
    const canvas = document.createElement('canvas');
    canvas.width = 48;
    canvas.height = 27;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      resolve([]);
      return;
    }

    const step = Math.max(0.5, duration / 24);
    const times: number[] = [];
    for (let t = 0.2; t < duration - 0.2; t += step) times.push(t);
    const markers: number[] = [];
    let prev: Uint8ClampedArray | null = null;
    let idx = 0;

    const processNext = () => {
      if (idx >= times.length) {
        resolve(markers);
        return;
      }
      video.currentTime = times[idx];
    };

    video.onseeked = () => {
      ctx.drawImage(video, 0, 0, 48, 27);
      const data = ctx.getImageData(0, 0, 48, 27).data;
      if (prev) {
        let diff = 0;
        for (let i = 0; i < data.length; i += 16) {
          diff +=
            Math.abs(data[i] - prev[i]) +
            Math.abs(data[i + 1] - prev[i + 1]) +
            Math.abs(data[i + 2] - prev[i + 2]);
        }
        const avgDiff = diff / (data.length / 16) / 3;
        if (avgDiff > 28) {
          markers.push(Number(times[idx].toFixed(2)));
        }
      }
      prev = new Uint8ClampedArray(data);
      idx += 1;
      processNext();
    };

    video.onloadedmetadata = () => processNext();
    video.onerror = () => resolve([]);
  });
}

/**
 * Real Web Audio Beat Detection analyzing peak energy bursts in an uploaded audio/video file.
 */
export async function detectAudioBeats(fileUrl: string): Promise<{ beats: number[]; peaks: number[] }> {
  let audioCtx: AudioContext | null = null;
  try {
    const res = await fetch(fileUrl);
    const buf = await res.arrayBuffer();
    audioCtx = new AudioContext();
    const decoded = await audioCtx.decodeAudioData(buf);
    const channel = decoded.getChannelData(0);
    const sampleRate = decoded.sampleRate;
    const windowSize = Math.floor(sampleRate * 0.25);
    const energies: number[] = [];
    for (let i = 0; i < channel.length; i += windowSize) {
      let sum = 0;
      const end = Math.min(channel.length, i + windowSize);
      for (let j = i; j < end; j += 8) {
        sum += channel[j] * channel[j];
      }
      energies.push(Math.sqrt(sum / Math.max(1, (end - i) / 8)));
    }
    const maxE = Math.max(...energies, 0.001);
    const avgE = energies.reduce((a, b) => a + b, 0) / Math.max(1, energies.length);
    const threshold = avgE * 1.38;
    const beats: number[] = [];
    for (let i = 1; i < energies.length - 1; i += 1) {
      if (energies[i] > threshold && energies[i] > energies[i - 1] && energies[i] >= energies[i + 1]) {
        const t = Number((i * 0.25).toFixed(2));
        if (beats.length === 0 || t - beats[beats.length - 1] >= 0.4) {
          beats.push(t);
        }
      }
    }
    const peaks = energies.map((e) => Number((e / maxE).toFixed(2)));
    return { beats, peaks };
  } catch {
    return { beats: [], peaks: [] };
  } finally {
    if (audioCtx) {
      await audioCtx.close().catch(() => {});
    }
  }
}

export function formatTimecode(sec: number, fps = 30): string {
  const safe = Math.max(0, sec);
  const mins = Math.floor(safe / 60);
  const rem = Math.floor(safe % 60);
  const frames = Math.floor((safe % 1) * fps);
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}:${String(frames).padStart(2, '0')}`;
}

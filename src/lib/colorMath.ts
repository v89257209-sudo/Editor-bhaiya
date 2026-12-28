export interface CurvePoint {
  x: number; // 0..1
  y: number; // 0..1
}

export interface ColorGradeSettings {
  exposure: number; // -100..100
  brightness: number; // -100..100
  contrast: number; // -100..100
  saturation: number; // -100..100
  temperature: number; // -100..100
  tint: number; // -100..100
  highlights: number; // -100..100
  shadows: number; // -100..100
  sharpen: number; // 0..100
  vignette: number; // 0..100
  hueShift: number; // -180..180
  liftR: number; // -50..50
  liftG: number;
  liftB: number;
  gammaR: number; // -50..50
  gammaG: number;
  gammaB: number;
  gainR: number; // -50..50
  gainG: number;
  gainB: number;
  curveMaster: CurvePoint[];
  curveR: CurvePoint[];
  curveG: CurvePoint[];
  curveB: CurvePoint[];
}

export const IDENTITY_CURVE: CurvePoint[] = [
  { x: 0, y: 0 },
  { x: 0.25, y: 0.25 },
  { x: 0.5, y: 0.5 },
  { x: 0.75, y: 0.75 },
  { x: 1, y: 1 },
];

export const DEFAULT_COLOR_GRADE: ColorGradeSettings = {
  exposure: 0,
  brightness: 0,
  contrast: 0,
  saturation: 0,
  temperature: 0,
  tint: 0,
  highlights: 0,
  shadows: 0,
  sharpen: 0,
  vignette: 0,
  hueShift: 0,
  liftR: 0,
  liftG: 0,
  liftB: 0,
  gammaR: 0,
  gammaG: 0,
  gammaB: 0,
  gainR: 0,
  gainG: 0,
  gainB: 0,
  curveMaster: IDENTITY_CURVE.map((p) => ({ ...p })),
  curveR: IDENTITY_CURVE.map((p) => ({ ...p })),
  curveG: IDENTITY_CURVE.map((p) => ({ ...p })),
  curveB: IDENTITY_CURVE.map((p) => ({ ...p })),
};

export const CINEMATIC_GRADE_PRESETS: Array<{ name: string; grade: Partial<ColorGradeSettings> }> = [
  { name: 'Neutral', grade: {} },
  {
    name: 'Teal & Amber',
    grade: {
      contrast: 18,
      saturation: 12,
      temperature: 14,
      highlights: -10,
      shadows: 6,
      liftB: 16,
      liftG: 6,
      gainR: 18,
      gainG: 6,
      gainB: -10,
      vignette: 22,
    },
  },
  {
    name: 'Nordic Slate',
    grade: {
      exposure: -6,
      contrast: 14,
      saturation: -28,
      temperature: -22,
      tint: 4,
      shadows: 12,
      highlights: -16,
      vignette: 18,
    },
  },
  {
    name: 'Golden Film',
    grade: {
      brightness: 4,
      contrast: 10,
      saturation: 14,
      temperature: 28,
      gammaR: 10,
      gammaG: 4,
      gammaB: -8,
      vignette: 16,
    },
  },
  {
    name: 'Noir Monochrome',
    grade: {
      contrast: 36,
      saturation: -100,
      exposure: -4,
      highlights: 12,
      shadows: -14,
      sharpen: 24,
      vignette: 32,
    },
  },
  {
    name: 'Crisp Portrait',
    grade: {
      exposure: 6,
      contrast: 6,
      saturation: 8,
      highlights: -12,
      shadows: 18,
      temperature: 8,
      sharpen: 12,
    },
  },
  {
    name: 'Midnight Violet',
    grade: {
      exposure: -8,
      contrast: 22,
      saturation: 18,
      temperature: -18,
      tint: 26,
      liftB: 18,
      liftR: 8,
      vignette: 28,
    },
  },
];

function clamp255(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v;
}

/**
 * Monotone cubic Hermite / piecewise linear safe curve lookup table (0..255).
 */
export function buildCurveLUT(points: CurvePoint[]): Uint8Array {
  const lut = new Uint8Array(256);
  const sorted = [...points]
    .map((p) => ({
      x: Math.max(0, Math.min(1, p.x)),
      y: Math.max(0, Math.min(1, p.y)),
    }))
    .sort((a, b) => a.x - b.x);

  if (sorted.length < 2) {
    for (let i = 0; i < 256; i++) lut[i] = i;
    return lut;
  }

  for (let i = 0; i < 256; i++) {
    const x = i / 255;
    if (x <= sorted[0].x) {
      lut[i] = Math.round(sorted[0].y * 255);
      continue;
    }
    const last = sorted[sorted.length - 1];
    if (x >= last.x) {
      lut[i] = Math.round(last.y * 255);
      continue;
    }
    // Find segment
    let seg = 0;
    for (let s = 0; s < sorted.length - 1; s++) {
      if (x >= sorted[s].x && x <= sorted[s + 1].x) {
        seg = s;
        break;
      }
    }
    const p0 = sorted[Math.max(0, seg - 1)];
    const p1 = sorted[seg];
    const p2 = sorted[seg + 1];
    const p3 = sorted[Math.min(sorted.length - 1, seg + 2)];
    const span = Math.max(1e-5, p2.x - p1.x);
    const t = (x - p1.x) / span;
    // Catmull-Rom smooth interpolation clamped to [0, 1]
    const t2 = t * t;
    const t3 = t2 * t;
    const y =
      0.5 *
      (2 * p1.y +
        (-p0.y + p2.y) * t +
        (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
        (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3);
    lut[i] = Math.round(Math.max(0, Math.min(1, y)) * 255);
  }
  return lut;
}

export function applyColorGradeToImageData(imageData: ImageData, grade: ColorGradeSettings): void {
  const data = imageData.data;
  const masterLut = buildCurveLUT(grade.curveMaster);
  const rLut = buildCurveLUT(grade.curveR);
  const gLut = buildCurveLUT(grade.curveG);
  const bLut = buildCurveLUT(grade.curveB);

  const expMul = Math.pow(2, grade.exposure / 60);
  const brightAdd = (grade.brightness / 100) * 65;
  const contrastF = Math.pow((grade.contrast + 100) / 100, 1.5);
  const satF = (grade.saturation + 100) / 100;
  const temp = (grade.temperature / 100) * 32;
  const tint = (grade.tint / 100) * 28;
  const hiAmt = grade.highlights / 100;
  const shAmt = grade.shadows / 100;

  const liftR = (grade.liftR / 100) * 45;
  const liftG = (grade.liftG / 100) * 45;
  const liftB = (grade.liftB / 100) * 45;
  const gammaR = 1 / Math.max(0.4, 1 + grade.gammaR / 100);
  const gammaG = 1 / Math.max(0.4, 1 + grade.gammaG / 100);
  const gammaB = 1 / Math.max(0.4, 1 + grade.gammaB / 100);
  const gainR = Math.max(0.2, 1 + grade.gainR / 100);
  const gainG = Math.max(0.2, 1 + grade.gainG / 100);
  const gainB = Math.max(0.2, 1 + grade.gainB / 100);

  const hueRad = (grade.hueShift * Math.PI) / 180;
  const cosH = Math.cos(hueRad);
  const sinH = Math.sin(hueRad);
  const doHue = Math.abs(grade.hueShift) > 0.5;

  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue;

    let r = data[i] * expMul + brightAdd;
    let g = data[i + 1] * expMul + brightAdd;
    let b = data[i + 2] * expMul + brightAdd;

    // Temperature & Tint
    r += temp + tint * 0.4;
    g -= tint * 0.7;
    b -= temp - tint * 0.4;

    // Shadows & Highlights recovery
    const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    const shWeight = Math.max(0, 1 - lum * 2);
    const hiWeight = Math.max(0, (lum - 0.5) * 2);
    const toneDelta = shWeight * shAmt * 55 + hiWeight * hiAmt * 55;
    r += toneDelta;
    g += toneDelta;
    b += toneDelta;

    // Contrast
    r = (r - 128) * contrastF + 128;
    g = (g - 128) * contrastF + 128;
    b = (b - 128) * contrastF + 128;

    // Lift / Gamma / Gain color wheels
    r = clamp255((Math.pow(clamp255(r + liftR) / 255, gammaR) * 255) * gainR);
    g = clamp255((Math.pow(clamp255(g + liftG) / 255, gammaG) * 255) * gainG);
    b = clamp255((Math.pow(clamp255(b + liftB) / 255, gammaB) * 255) * gainB);

    // Saturation
    const l2 = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    r = l2 + (r - l2) * satF;
    g = l2 + (g - l2) * satF;
    b = l2 + (b - l2) * satF;

    // Hue rotation matrix
    if (doHue) {
      const rr = (0.213 + cosH * 0.787 - sinH * 0.213) * r + (0.715 - cosH * 0.715 - sinH * 0.715) * g + (0.072 - cosH * 0.072 + sinH * 0.928) * b;
      const gg = (0.213 - cosH * 0.213 + sinH * 0.143) * r + (0.715 + cosH * 0.285 + sinH * 0.14) * g + (0.072 - cosH * 0.072 - sinH * 0.283) * b;
      const bb = (0.213 - cosH * 0.213 - sinH * 0.787) * r + (0.715 - cosH * 0.715 + sinH * 0.715) * g + (0.072 + cosH * 0.928 + sinH * 0.072) * b;
      r = rr;
      g = gg;
      b = bb;
    }

    // Curves LUTs
    data[i] = rLut[masterLut[Math.round(clamp255(r))]];
    data[i + 1] = gLut[masterLut[Math.round(clamp255(g))]];
    data[i + 2] = bLut[masterLut[Math.round(clamp255(b))]];
  }

  // Optional 3x3 unsharp mask pass
  if (grade.sharpen > 1) {
    const w = imageData.width;
    const h = imageData.height;
    const amount = (grade.sharpen / 100) * 0.85;
    const copy = new Uint8ClampedArray(data);
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = (y * w + x) * 4;
        if (copy[idx + 3] === 0) continue;
        for (let c = 0; c < 3; c++) {
          const center = copy[idx + c];
          const avg =
            (copy[((y - 1) * w + x) * 4 + c] +
              copy[((y + 1) * w + x) * 4 + c] +
              copy[(y * w + x - 1) * 4 + c] +
              copy[(y * w + x + 1) * 4 + c]) *
            0.25;
          data[idx + c] = clamp255(center + (center - avg) * amount * 2.2);
        }
      }
    }
  }
}

export function applyDocumentScanFilter(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  mode: 'color' | 'bw' | 'grayscale',
  strength: number
): void {
  const img = ctx.getImageData(0, 0, width, height);
  const d = img.data;
  const k = Math.max(0.2, Math.min(2, strength / 50));
  const threshold = 135 - (strength - 50) * 0.7;
  for (let i = 0; i < d.length; i += 4) {
    const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    if (mode === 'bw') {
      const v = lum >= threshold ? 255 : 18;
      d[i] = v;
      d[i + 1] = v;
      d[i + 2] = v;
    } else if (mode === 'grayscale') {
      const v = clamp255((lum - 128) * (1 + k * 0.65) + 140);
      d[i] = v;
      d[i + 1] = v;
      d[i + 2] = v;
    } else {
      d[i] = clamp255((d[i] - 128) * (1 + k * 0.4) + 136);
      d[i + 1] = clamp255((d[i + 1] - 128) * (1 + k * 0.4) + 136);
      d[i + 2] = clamp255((d[i + 2] - 128) * (1 + k * 0.4) + 136);
    }
  }
  ctx.putImageData(img, 0, 0);
}

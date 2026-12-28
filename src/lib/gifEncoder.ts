/**
 * Pure TypeScript GIF89a animated encoder with 256-color fixed web/grayscale palette and LZW compression.
 * Runs 100% client-side with zero external dependencies or workers.
 */

function buildPalette256(): Uint8Array {
  const pal = new Uint8Array(256 * 3);
  let idx = 0;
  // 6x6x6 RGB cube = 216 colors
  const steps = [0, 51, 102, 153, 204, 255];
  for (const r of steps) {
    for (const g of steps) {
      for (const b of steps) {
        pal[idx++] = r;
        pal[idx++] = g;
        pal[idx++] = b;
      }
    }
  }
  // 40 grayscale levels for smooth gradients
  for (let i = 0; i < 40; i++) {
    const v = Math.round((i / 39) * 255);
    pal[idx++] = v;
    pal[idx++] = v;
    pal[idx++] = v;
  }
  return pal;
}

const PALETTE = buildPalette256();

function nearestPaletteIndex(r: number, g: number, b: number): number {
  const ri = Math.round(r / 51);
  const gi = Math.round(g / 51);
  const bi = Math.round(b / 51);
  const cubeIdx = ri * 36 + gi * 6 + bi;

  // Also check nearest grayscale if close to neutral
  const maxC = Math.max(r, g, b);
  const minC = Math.min(r, g, b);
  if (maxC - minC < 18) {
    const gray = (r + g + b) / 3;
    const gIdx = 216 + Math.min(39, Math.max(0, Math.round((gray / 255) * 39)));
    const cr = PALETTE[cubeIdx * 3];
    const cg = PALETTE[cubeIdx * 3 + 1];
    const cb = PALETTE[cubeIdx * 3 + 2];
    const dCube = (r - cr) ** 2 + (g - cg) ** 2 + (b - cb) ** 2;
    const gv = PALETTE[gIdx * 3];
    const dGray = (r - gv) ** 2 + (g - gv) ** 2 + (b - gv) ** 2;
    return dGray < dCube ? gIdx : cubeIdx;
  }
  return cubeIdx;
}

function lzwEncode(pixels: Uint8Array, minCodeSize: number): number[] {
  const clearCode = 1 << minCodeSize;
  const endCode = clearCode + 1;
  let codeSize = minCodeSize + 1;
  let nextCode = endCode + 1;

  const out: number[] = [];
  let bitBuf = 0;
  let bitCount = 0;

  const emit = (code: number) => {
    bitBuf |= code << bitCount;
    bitCount += codeSize;
    while (bitCount >= 8) {
      out.push(bitBuf & 0xff);
      bitBuf >>= 8;
      bitCount -= 8;
    }
  };

  let dict = new Map<number, number>();
  const reset = () => {
    dict = new Map<number, number>();
    codeSize = minCodeSize + 1;
    nextCode = endCode + 1;
  };

  emit(clearCode);
  if (pixels.length === 0) {
    emit(endCode);
    if (bitCount > 0) out.push(bitBuf & 0xff);
    return out;
  }

  let prefix = pixels[0];
  for (let i = 1; i < pixels.length; i++) {
    const k = pixels[i];
    const key = (prefix << 8) | k;
    const hit = dict.get(key);
    if (hit !== undefined) {
      prefix = hit;
    } else {
      emit(prefix);
      if (nextCode < 4096) {
        dict.set(key, nextCode++);
        if (nextCode > (1 << codeSize) && codeSize < 12) {
          codeSize++;
        }
      } else {
        emit(clearCode);
        reset();
      }
      prefix = k;
    }
  }
  emit(prefix);
  emit(endCode);
  if (bitCount > 0) out.push(bitBuf & 0xff);
  return out;
}

export function encodeAnimatedGif(
  frames: ImageData[],
  width: number,
  height: number,
  delayMs = 100
): Blob {
  const bytes: number[] = [];
  const pushStr = (s: string) => {
    for (let i = 0; i < s.length; i++) bytes.push(s.charCodeAt(i));
  };
  const pushU16 = (v: number) => {
    bytes.push(v & 0xff, (v >> 8) & 0xff);
  };

  // Header
  pushStr('GIF89a');
  // Logical Screen Descriptor
  pushU16(width);
  pushU16(height);
  bytes.push(0xf7, 0x00, 0x00); // Global color table, 256 colors (2^(7+1))
  // Global Color Table
  for (let i = 0; i < PALETTE.length; i++) bytes.push(PALETTE[i]);

  // NETSCAPE2.0 looping application extension (infinite loop)
  bytes.push(0x21, 0xff, 0x0b);
  pushStr('NETSCAPE2.0');
  bytes.push(0x03, 0x01, 0x00, 0x00, 0x00);

  const delayCs = Math.max(2, Math.round(delayMs / 10));
  const pixelBuf = new Uint8Array(width * height);

  for (const frame of frames) {
    // Graphic Control Extension
    bytes.push(0x21, 0xf9, 0x04, 0x04);
    pushU16(delayCs);
    bytes.push(0x00, 0x00);

    // Image Descriptor
    bytes.push(0x2c);
    pushU16(0);
    pushU16(0);
    pushU16(width);
    pushU16(height);
    bytes.push(0x00); // use global palette

    const d = frame.data;
    for (let p = 0, i = 0; p < pixelBuf.length; p++, i += 4) {
      const a = d[i + 3] / 255;
      // Composite semi-transparent pixels over dark studio canvas
      const r = d[i] * a + 9 * (1 - a);
      const g = d[i + 1] * a + 9 * (1 - a);
      const b = d[i + 2] * a + 15 * (1 - a);
      pixelBuf[p] = nearestPaletteIndex(r, g, b);
    }

    const minCodeSize = 8;
    bytes.push(minCodeSize);
    const compressed = lzwEncode(pixelBuf, minCodeSize);
    for (let i = 0; i < compressed.length; i += 255) {
      const chunkLen = Math.min(255, compressed.length - i);
      bytes.push(chunkLen);
      for (let j = 0; j < chunkLen; j++) bytes.push(compressed[i + j]);
    }
    bytes.push(0x00); // block terminator
  }

  bytes.push(0x3b); // Trailer
  return new Blob([new Uint8Array(bytes)], { type: 'image/gif' });
}

import { findMusicById, type SmartMusicTrack } from '../data/smartMusicLibrary.ts';
import type { MusicTrackStyle } from '../data/themeAudioPacks';

const SAMPLE_RATE = 24000;
const wavCache = new Map<string, Buffer>();

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/** Smooth analog-style soft clipper so bass & leads hit loud and warm without harsh digital clipping */
function softClip(x: number): number {
  return Math.tanh(x * 1.15);
}

/** Seeded pseudo-random for deterministic crisp snare/hat/rain noise */
function makeRng(seed: number) {
  let s = seed >>> 0 || 123456789;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return (s / 0xffffffff) * 2 - 1;
  };
}

/** Write 16-bit PCM mono WAV Buffer */
function encodeWav16(samples: Float32Array, sampleRate: number): Buffer {
  const numSamples = samples.length;
  const dataSize = numSamples * 2;
  const buf = Buffer.alloc(44 + dataSize);

  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); // PCM chunk size
  buf.writeUInt16LE(1, 20);  // PCM format
  buf.writeUInt16LE(1, 22);  // mono
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28); // byte rate
  buf.writeUInt16LE(2, 32);  // block align
  buf.writeUInt16LE(16, 34); // bits per sample
  buf.write('data', 36);
  buf.writeUInt32LE(dataSize, 40);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    buf.writeInt16LE(Math.round(s * 32767), offset);
    offset += 2;
  }
  return buf;
}

const REGION_SEMITONE_SHIFTS: Record<string, number> = {
  bhojpuri: 2,
  punjabi: 3,
  haryanvi: -1,
  rajasthani: 1,
  south_carnatic: 4,
  marathi: 2,
  bengali: -2,
  gujarati: 5,
  urdu: -3,
  assamese: 3,
  odia: 1,
  sanskrit: 0,
  nepali: 2,
  arabic: -2,
  korean: 5,
  japanese: 4,
  spanish: 1,
  french: -1,
  turkish: -2,
  afro: 3,
  portuguese: 2,
  russian: -4,
  persian: -3,
  indonesian: 1,
  italian: 0,
  english: 0,
  hindi: 0,
  global: 0,
};

/** Renders a full, rich, multi-instrument studio WAV track into a Float32Array mix buffer */
function synthesizeTrackPcm(track: SmartMusicTrack): Float32Array {
  // Use a clean musically complete 16-second loop aligned to beats
  const beatSec = 60 / Math.max(62, Math.min(165, track.bpm));
  const rawBars = Math.max(4, Math.round(16 / (beatSec * 4)));
  const totalBeats = track.style === 'birthday_chime' ? 24 : rawBars * 4;
  const durSec = Math.min(24, Math.max(10, totalBeats * beatSec));
  const totalSamples = Math.floor(durSec * SAMPLE_RATE);

  const dry = new Float32Array(totalSamples);
  const wet = new Float32Array(totalSamples);
  const rng = makeRng(track.id.split('').reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 7));

  // Unique compositional DNA per track ID so EVERY SINGLE SONG has a genuinely different melody, bassline, chords & rhythm!
  const hashStr = `${track.id}:${track.title}:${track.language}:${track.regionProfile || 'hindi'}`;
  let seedVal = 2166136261;
  for (let i = 0; i < hashStr.length; i++) {
    seedVal ^= hashStr.charCodeAt(i);
    seedVal = Math.imul(seedVal, 16777619);
  }
  const dnaRng = makeRng((seedVal >>> 0) || 42);
  const pickIdx = (len: number) => Math.floor(((dnaRng() + 1) * 0.5) * len) % len;

  const regShift = REGION_SEMITONE_SHIFTS[track.regionProfile || 'hindi'] ?? 0;
  const semiPool = [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6];
  const semis = semiPool[(pickIdx(semiPool.length) + Math.abs(regShift)) % semiPool.length];
  const pitchMul = Math.pow(2, semis / 12);

  // Per-track unique rhythmic & melodic variant indices
  const progVar = pickIdx(4);
  const melVar = pickIdx(5);
  const drumVar = pickIdx(4);
  const leadWaveChoices: Array<'sine' | 'tri' | 'saw' | 'brass' | 'flute' | 'bell' | 'piano'> =
    track.style === 'sad_piano' || track.style === 'lonely_rain'
      ? ['piano', 'flute', 'tri']
      : track.style === 'rangdari_808' || track.style === 'gangster_trap' || track.style === 'fearless_drop'
      ? ['brass', 'saw', 'tri']
      : ['flute', 'piano', 'brass', 'tri', 'bell'];
  const leadWave = leadWaveChoices[pickIdx(leadWaveChoices.length)];
  const melOrder = Array.from({ length: 8 }, (_, idx) => (idx + melVar + pickIdx(3)) % 8);
  const shuffleAmt = drumVar === 2 ? 0.58 : drumVar === 3 ? 0.66 : 0.5;

  const addTone = (
    startSec: number,
    dur: number,
    freq: number,
    amp: number,
    wave: 'sine' | 'tri' | 'saw' | 'brass' | 'flute' | 'bell' | 'piano',
    opts?: { send?: number; attack?: number; decay?: number; endFreq?: number }
  ) => {
    const f0 = freq * pitchMul;
    const i0 = Math.floor(startSec * SAMPLE_RATE);
    const len = Math.floor(dur * SAMPLE_RATE);
    if (i0 >= totalSamples || len <= 0) return;
    const i1 = Math.min(totalSamples, i0 + len);
    const att = Math.max(0.004, opts?.attack ?? 0.015);
    const send = opts?.send ?? 0.25;
    let phase = 0;

    for (let i = i0; i < i1; i++) {
      const t = (i - i0) / SAMPLE_RATE;
      const p = t / dur;
      const curF = opts?.endFreq !== undefined ? f0 * Math.pow(opts.endFreq / freq, p) : f0;
      const vib = wave === 'flute' ? 1 + 0.011 * Math.sin(2 * Math.PI * 5.2 * t) : 1;
      phase += (2 * Math.PI * curF * vib) / SAMPLE_RATE;

      let env = 1;
      if (t < att) env = t / att;
      else env = Math.pow(Math.max(0, 1 - (t - att) / Math.max(0.02, dur - att)), opts?.decay ?? 1.6);

      let s = 0;
      if (wave === 'sine') {
        s = Math.sin(phase);
      } else if (wave === 'tri') {
        s = (2 / Math.PI) * Math.asin(Math.sin(phase));
      } else if (wave === 'saw') {
        s = 0.55 * Math.sin(phase) + 0.32 * Math.sin(phase * 2) + 0.18 * Math.sin(phase * 3) + 0.1 * Math.sin(phase * 4);
      } else if (wave === 'brass') {
        const bright = Math.min(1, t / 0.12) * Math.max(0.35, 1 - p * 0.5);
        s =
          0.52 * Math.sin(phase) +
          0.38 * bright * Math.sin(phase * 2) +
          0.26 * bright * Math.sin(phase * 3) +
          0.16 * bright * Math.sin(phase * 4) +
          0.09 * bright * Math.sin(phase * 5);
      } else if (wave === 'flute') {
        s = 0.78 * Math.sin(phase) + 0.18 * Math.sin(phase * 2) + 0.04 * rng() * Math.max(0, 1 - t * 6);
      } else if (wave === 'bell') {
        // Real metallic brass temple bell (ghanti) inharmonic partials
        s =
          0.56 * Math.sin(phase) +
          0.3 * Math.sin(phase * 2.01) * Math.exp(-t * 2.5) +
          0.18 * Math.sin(phase * 2.71) * Math.exp(-t * 3.8) +
          0.12 * Math.sin(phase * 4.02) * Math.exp(-t * 5.2);
      } else if (wave === 'piano') {
        const hDecay = Math.exp(-t * 3.2);
        s = 0.65 * Math.sin(phase) + 0.28 * hDecay * Math.sin(phase * 2) + 0.14 * hDecay * Math.sin(phase * 3);
      }

      const v = s * env * amp;
      dry[i] += v;
      if (send > 0) wet[i] += v * send;
    }
  };

  const addChord = (
    startSec: number,
    dur: number,
    freqs: number[],
    amp: number,
    wave: 'saw' | 'brass' | 'tri' | 'piano',
    send = 0.35
  ) => {
    const per = amp / Math.max(1, freqs.length * 0.78);
    freqs.forEach((f, idx) => addTone(startSec + idx * 0.006, dur, f, per, wave, { send, attack: 0.035, decay: 1.25 }));
  };

  const addKick = (startSec: number, amp = 0.78, heavy = false) => {
    const dur = heavy ? 0.34 : 0.22;
    const i0 = Math.floor(startSec * SAMPLE_RATE);
    const i1 = Math.min(totalSamples, i0 + Math.floor(dur * SAMPLE_RATE));
    let phase = 0;
    for (let i = i0; i < i1; i++) {
      const t = (i - i0) / SAMPLE_RATE;
      const freq = (heavy ? 165 : 145) * Math.exp(-t * (heavy ? 11 : 14)) + (heavy ? 46 : 52);
      phase += (2 * Math.PI * freq) / SAMPLE_RATE;
      const env = Math.exp(-t * (heavy ? 6.5 : 9.5));
      // Add punchy upper click so kick hits HARD on small Android phone speakers!
      const click = Math.exp(-t * 65) * 0.32 * rng();
      const body = Math.sin(phase) * env + 0.28 * Math.sin(phase * 2) * env;
      dry[i] += (body + click) * amp;
    }
  };

  const addSnare = (startSec: number, amp = 0.34, tight = false) => {
    const dur = tight ? 0.11 : 0.19;
    const i0 = Math.floor(startSec * SAMPLE_RATE);
    const i1 = Math.min(totalSamples, i0 + Math.floor(dur * SAMPLE_RATE));
    let lp = 0;
    let hpPrev = 0;
    for (let i = i0; i < i1; i++) {
      const t = (i - i0) / SAMPLE_RATE;
      const n = rng();
      // Bandpass snare body + crisp snap
      lp += 0.35 * (n - lp);
      const bp = lp - hpPrev * 0.65;
      hpPrev = lp;
      const env = Math.exp(-t * (tight ? 28 : 16));
      const v = bp * env * amp;
      dry[i] += v;
      wet[i] += v * (tight ? 0.12 : 0.35);
    }
    addTone(startSec, 0.08, tight ? 225 : 185, amp * 0.42, 'tri', { endFreq: 95, send: 0.08 });
  };

  const addHat = (startSec: number, amp = 0.11) => {
    const dur = 0.055;
    const i0 = Math.floor(startSec * SAMPLE_RATE);
    const i1 = Math.min(totalSamples, i0 + Math.floor(dur * SAMPLE_RATE));
    let prev = 0;
    for (let i = i0; i < i1; i++) {
      const t = (i - i0) / SAMPLE_RATE;
      const n = rng();
      const hp = n - prev;
      prev = n;
      dry[i] += hp * Math.exp(-t * 55) * amp;
    }
  };

  const addDhol = (startSec: number, side: 'bayan' | 'dayan', amp = 0.56) => {
    if (side === 'bayan') {
      addTone(startSec, 0.24, 165, amp, 'sine', { endFreq: 92, send: 0.18, decay: 1.9 });
      addTone(startSec, 0.12, 240, amp * 0.38, 'tri', { endFreq: 130, send: 0.1 });
    } else {
      addTone(startSec, 0.14, 460, amp * 0.72, 'tri', { endFreq: 310, send: 0.18, decay: 2.4 });
      addSnare(startSec, amp * 0.2, true);
    }
  };

  const addDamru = (startSec: number, amp = 0.52) => {
    addTone(startSec, 0.09, 340, amp * 0.85, 'tri', { endFreq: 145, send: 0.25, decay: 2.8 });
    addTone(startSec, 0.05, 680, amp * 0.28, 'sine', { endFreq: 360, send: 0.2 });
  };

  const addFatBass = (startSec: number, dur: number, freq: number, amp = 0.42) => {
    // Layered sub sine + rich harmonic saw so bass shakes headphones AND stays loud on phone speakers
    addTone(startSec, dur, freq, amp * 0.75, 'sine', { send: 0.04, attack: 0.015, decay: 1.15 });
    addTone(startSec, dur * 0.94, freq * 2, amp * 0.34, 'saw', { send: 0.08, attack: 0.018, decay: 1.4 });
  };

  const style: MusicTrackStyle = track.style;

  if (style === 'birthday_chime') {
    const hbd: Array<[number, number]> = [
      [261.63, 0.5], [261.63, 0.5], [293.66, 1], [261.63, 1], [349.23, 1], [329.63, 2],
      [261.63, 0.5], [261.63, 0.5], [293.66, 1], [261.63, 1], [392.0, 1], [349.23, 2],
      [261.63, 0.5], [261.63, 0.5], [523.25, 1], [440.0, 1], [349.23, 1], [329.63, 1], [293.66, 2],
      [466.16, 0.5], [466.16, 0.5], [440.0, 1], [349.23, 1], [392.0, 1], [349.23, 2],
    ];
    let t = 0;
    hbd.forEach(([f, beats], i) => {
      const d = beats * beatSec;
      if (t >= durSec) return;
      addTone(t, d * 0.92, f, 0.36, 'piano', { send: 0.38 });
      addTone(t, d * 0.72, f * 2, 0.12, 'bell', { send: 0.3 });
      if (i % 3 === 0) {
        addKick(t, 0.45, false);
        addChord(t, d * 2.1, [f / 2, (f * 1.25) / 2, (f * 1.5) / 2], 0.24, 'tri', 0.3);
      } else {
        addSnare(t, 0.16, true);
      }
      t += d;
    });
  } else {
    for (let stepIdx = 0; stepIdx < totalBeats; stepIdx++) {
      const t = stepIdx * beatSec;
      const step = stepIdx % 4;
      const bar = Math.floor(stepIdx / 4) % 4;

      if (style === 'rangdari_808' || style === 'gangster_trap' || style === 'fearless_drop') {
        const rootBank = [
          [82.41, 82.41, 87.31, 73.42],
          [73.42, 73.42, 77.78, 65.41],
          [65.41, 73.42, 77.78, 65.41],
          [87.31, 82.41, 73.42, 65.41],
        ];
        const roots = rootBank[progVar];
        const r = roots[bar];
        const rawRiff = [r * 4, r * 4, r * 4.24, r * 4, r * 5, r * 4.75, r * 4.24, r * 3.77];

        addKick(t, step === 0 || (drumVar % 2 === 0 ? step === 2 : step === 3) ? 0.85 : 0.42, true);
        if (step === 1 || step === 3) addSnare(t, 0.38, drumVar >= 2);
        addHat(t, 0.11);
        addHat(t + beatSec * shuffleAmt, 0.13);
        if (style === 'gangster_trap' || drumVar === 1 || step === 3) addHat(t + beatSec * 0.75, 0.1);
        if (step === 2 && (style === 'rangdari_808' || drumVar === 0)) addKick(t + beatSec * 0.5, 0.65, true);

        if (step === 0) {
          addFatBass(t, beatSec * (drumVar === 3 ? 1.5 : 1.9), r, 0.46);
          addChord(t, beatSec * 3.2, [r * 2, r * 3, r * 4], 0.28, leadWave === 'saw' ? 'saw' : 'brass', 0.32);
        }
        if (step === 2) {
          addFatBass(t, beatSec * 1.5, r * (drumVar % 2 === 0 ? 1.06 : 1.19), 0.42);
        }
        if (step === 0 || step === 2) {
          addTone(t, beatSec * 0.9, rawRiff[melOrder[(bar * 2 + step / 2) % 8]], 0.34, leadWave, { send: 0.34 });
        } else if (step === 1 || (drumVar === 2 && step === 3)) {
          addTone(t + beatSec * shuffleAmt, beatSec * 0.42, rawRiff[melOrder[(bar * 2 + 1) % 8]] * (melVar % 2 === 0 ? 1.06 : 1.25), 0.24, leadWave, { send: 0.28 });
        }
      } else if (style === 'hanuman_chalisa_drone' || style === 'veer_dhol_bell' || style === 'sankat_peace') {
        const raagBank = [
          [261.63, 293.66, 329.63, 392.0, 440.0, 392.0, 329.63, 293.66],
          [261.63, 329.63, 392.0, 440.0, 523.25, 440.0, 392.0, 329.63],
          [293.66, 329.63, 392.0, 440.0, 493.88, 440.0, 392.0, 329.63],
          [261.63, 293.66, 349.23, 392.0, 440.0, 392.0, 349.23, 293.66],
        ];
        const raag = raagBank[progVar];
        const m1 = raag[melOrder[(bar * 2 + (step % 2)) % 8]];
        const m2 = raag[melOrder[(bar * 2 + (step % 2) + 1) % 8]];
        if (step === 0) {
          addChord(t, beatSec * 3.9, [130.81, 196.0, 261.63], 0.32, 'tri', 0.35);
          addTone(t, 1.8, 1046.5, 0.16, 'bell', { send: 0.45 });
        }
        if (style === 'veer_dhol_bell') {
          if (step === 0) { addDhol(t, 'bayan', 0.62); addDhol(t + beatSec * shuffleAmt, 'dayan', 0.42); }
          if (step === 1) { addDhol(t, 'dayan', 0.48); addTone(t + beatSec * 0.5, 1.1, 1567.98, 0.1, 'bell', { send: 0.4 }); }
          if (step === 2) { addDhol(t, 'bayan', 0.58); addDhol(t + beatSec * 0.5, drumVar % 2 === 0 ? 'bayan' : 'dayan', 0.46); }
          if (step === 3) { addDhol(t, 'dayan', 0.5); addDhol(t + beatSec * shuffleAmt, 'dayan', 0.38); }
        } else if (style === 'hanuman_chalisa_drone') {
          if (step === 0) addDhol(t, 'bayan', 0.5);
          if (step === 2) { addDhol(t, 'dayan', 0.4); addTone(t, 1.4, 1318.5, 0.11, 'bell', { send: 0.45 }); }
          if (step === 3) addDhol(t + beatSec * 0.5, 'dayan', 0.3);
        }
        if (step === 0 || step === 2) addTone(t, beatSec * 1.45, m1, 0.34, 'flute', { send: 0.42 });
        else if (style !== 'sankat_peace' || step === 1) addTone(t + beatSec * 0.25, beatSec * 0.9, m2, 0.24, leadWave === 'bell' ? 'bell' : 'flute', { send: 0.38 });
      } else if (style === 'shiv_tandav' || style === 'kailash_om' || style === 'mahakal_trance') {
        const tandavBank = [
          [220.0, 233.08, 277.18, 293.66, 329.63, 293.66, 277.18, 233.08],
          [220.0, 261.63, 293.66, 329.63, 392.0, 329.63, 293.66, 261.63],
          [196.0, 220.0, 246.94, 293.66, 329.63, 293.66, 246.94, 220.0],
          [220.0, 246.94, 261.63, 329.63, 349.23, 329.63, 261.63, 246.94],
        ];
        const tandav = tandavBank[progVar];
        const n = tandav[melOrder[(bar * 2 + step) % 8]];
        if (step === 0) {
          addChord(t, beatSec * 3.9, [110.0, 164.81, 220.0], 0.3, 'saw', 0.42);
          addTone(t, 1.8, 880.0, 0.14, 'bell', { send: 0.45 });
        }
        if (style === 'shiv_tandav') {
          addKick(t, 0.82, true);
          addDamru(t, 0.48);
          addDamru(t + beatSec * (drumVar % 2 === 0 ? 0.33 : 0.25), 0.42);
          addDamru(t + beatSec * 0.66, 0.44);
          addTone(t, beatSec * 0.72, n, 0.34, leadWave === 'flute' ? 'brass' : leadWave, { send: 0.36 });
          addTone(t + beatSec * 0.5, beatSec * 0.42, n * 1.25, 0.24, 'tri', { send: 0.3 });
        } else if (style === 'mahakal_trance') {
          addKick(t, 0.85, true);
          addHat(t + beatSec * shuffleAmt, 0.14);
          addFatBass(t + beatSec * 0.25, beatSec * 0.45, step % 2 === 0 ? 110 : 146.83, 0.36);
          addTone(t, beatSec * 0.6, n * (step % 2 === 0 ? 1 : 1.5), 0.32, leadWave, { send: 0.34 });
        } else {
          if (step === 0 || step === 2) addTone(t, beatSec * 1.9, n, 0.28, 'flute', { send: 0.48 });
          if (step === 2) addTone(t, 1.6, 1174.66, 0.13, 'bell', { send: 0.48 });
        }
      } else if (style === 'royal_brass' || style === 'imperial_fanfare' || style === 'vip_slowmo') {
        const fanfareBank = [
          [[196.0, 246.94, 293.66], [174.61, 220.0, 261.63], [146.83, 196.0, 220.0], [196.0, 293.66, 392.0]],
          [[174.61, 220.0, 261.63], [196.0, 246.94, 293.66], [220.0, 261.63, 329.63], [174.61, 261.63, 349.23]],
          [[146.83, 174.61, 220.0], [196.0, 246.94, 293.66], [164.81, 196.0, 246.94], [146.83, 220.0, 293.66]],
          [[220.0, 277.18, 329.63], [196.0, 246.94, 293.66], [164.81, 220.0, 261.63], [220.0, 329.63, 440.0]],
        ];
        const ch = fanfareBank[progVar][bar];
        if (step === 0) {
          addKick(t, 0.84, true);
          addChord(t, beatSec * 3.5, ch, 0.38, 'brass', 0.42);
          addFatBass(t, beatSec * 3.2, ch[0] / 2, 0.38);
        } else if (step === 2 && style !== 'vip_slowmo') {
          addKick(t, 0.65, true);
          addSnare(t, 0.28, drumVar >= 2);
          addTone(t, beatSec * 1.4, ch[2] * 2, 0.32, 'brass', { send: 0.4 });
        } else {
          addTone(t, beatSec * 0.9, ch[(step + melVar) % 3] * 2, 0.22, 'bell', { send: 0.36 });
        }
      } else if (style === 'sad_piano' || style === 'lonely_rain' || style === 'heartbreak_strings') {
        const progBank = [
          [[220.0, 261.63, 329.63], [174.61, 220.0, 261.63], [196.0, 261.63, 329.63], [196.0, 246.94, 293.66]],
          [[196.0, 246.94, 293.66], [164.81, 196.0, 246.94], [174.61, 220.0, 261.63], [146.83, 174.61, 220.0]],
          [[220.0, 261.63, 329.63], [146.83, 174.61, 220.0], [174.61, 220.0, 261.63], [164.81, 196.0, 246.94]],
          [[174.61, 220.0, 261.63], [220.0, 261.63, 329.63], [146.83, 174.61, 220.0], [196.0, 246.94, 293.66]],
        ];
        const melBank = [
          [523.25, 493.88, 440.0, 392.0, 440.0, 349.23, 392.0, 329.63],
          [440.0, 392.0, 349.23, 329.63, 392.0, 329.63, 293.66, 329.63],
          [587.33, 523.25, 493.88, 440.0, 392.0, 440.0, 392.0, 329.63],
        ];
        const ch = progBank[progVar][bar];
        const mel = melBank[melVar % melBank.length];
        if (step === 0) {
          addChord(t, beatSec * 3.8, ch, 0.36, 'piano', 0.46);
          addTone(t, beatSec * 3.6, ch[0] / 2, 0.26, 'sine', { send: 0.25 });
        }
        addTone(t, beatSec * 1.2, ch[(step + drumVar) % 3] * (step === 3 ? 2 : 1), 0.22, 'piano', { send: 0.42 });
        if (step === 0 || step === 2) addTone(t, beatSec * 1.85, mel[melOrder[(bar * 2 + step / 2) % 8]], 0.3, leadWave, { send: 0.48 });
      } else if (style === 'romantic_flute' || style === 'golden_wedding' || style === 'acoustic_love') {
        const progBank = [
          [[261.63, 329.63, 392.0], [196.0, 246.94, 293.66], [220.0, 261.63, 329.63], [174.61, 220.0, 261.63]],
          [[293.66, 369.99, 440.0], [220.0, 277.18, 329.63], [246.94, 293.66, 369.99], [196.0, 246.94, 293.66]],
          [[261.63, 329.63, 392.0], [174.61, 220.0, 261.63], [196.0, 246.94, 293.66], [220.0, 261.63, 329.63]],
          [[220.0, 261.63, 329.63], [174.61, 220.0, 261.63], [261.63, 329.63, 392.0], [196.0, 246.94, 293.66]],
        ];
        const fluteBank = [
          [523.25, 587.33, 659.25, 587.33, 523.25, 440.0, 392.0, 440.0],
          [659.25, 587.33, 523.25, 587.33, 659.25, 783.99, 659.25, 587.33],
          [440.0, 523.25, 587.33, 659.25, 587.33, 523.25, 493.88, 523.25],
        ];
        const ch = progBank[progVar][bar];
        const flute = fluteBank[melVar % fluteBank.length];
        if (step === 0) {
          addChord(t, beatSec * 3.8, ch, 0.34, 'piano', 0.42);
          addTone(t, beatSec * 3.4, ch[0] / 2, 0.24, 'sine', { send: 0.2 });
          if (style === 'golden_wedding') addTone(t, 1.5, 1046.5, 0.12, 'bell', { send: 0.42 });
          addKick(t, 0.34, false);
        }
        addTone(t + beatSec * shuffleAmt, beatSec * 0.72, ch[(step + melVar) % 3] * 2, 0.19, 'piano', { send: 0.36 });
        if (step === 0 || step === 2) addTone(t, beatSec * 1.65, flute[melOrder[(bar * 2 + step / 2) % 8]], 0.32, 'flute', { send: 0.46 });
        if (step === 2 && style === 'golden_wedding') addDhol(t, 'dayan', 0.25);
      } else if (style === 'festival_party' || style === 'confetti_dance') {
        const ch = (bar + progVar) % 2 === 0 ? [261.63, 329.63, 392.0] : [293.66, 369.99, 440.0];
        const leadBank = [
          [523.25, 659.25, 783.99, 659.25, 587.33, 739.99, 880.0, 739.99],
          [587.33, 659.25, 783.99, 880.0, 783.99, 659.25, 587.33, 523.25],
          [659.25, 783.99, 880.0, 783.99, 659.25, 523.25, 587.33, 659.25],
        ];
        const lead = leadBank[melVar % leadBank.length];
        addKick(t, 0.78, true);
        if (step % 2 === 1) addSnare(t, 0.3, true);
        addDhol(t + beatSec * shuffleAmt, (step + drumVar) % 2 === 0 ? 'dayan' : 'bayan', 0.4);
        addHat(t + beatSec * 0.5, 0.11);
        if (step === 0) addChord(t, beatSec * 2.2, ch, 0.28, 'tri', 0.3);
        addTone(t, beatSec * 0.7, lead[melOrder[(bar * 2 + step) % 8]], 0.32, leadWave, { send: 0.3 });
      } else if (style === 'viral_beat' || style === 'cyber_neon') {
        const scaleBank = [
          [440, 523.25, 659.25, 587.33],
          [392, 493.88, 587.33, 523.25],
          [523.25, 587.33, 659.25, 783.99],
          [349.23, 440, 523.25, 493.88],
        ];
        const scale = scaleBank[progVar];
        const bassNotes = [scale[0] / 4, scale[1] / 4, scale[2] / 4, scale[3] / 4];
        addKick(t, 0.84, true);
        if (step === 1 || step === 3) addSnare(t, 0.32, true);
        addHat(t + beatSec * shuffleAmt, 0.14);
        addFatBass(t + beatSec * 0.5, beatSec * 0.45, bassNotes[bar], 0.36);
        addTone(t, beatSec * 0.45, scale[(step + melVar) % 4], 0.3, leadWave, { send: 0.26 });
        addTone(t + beatSec * 0.5, beatSec * 0.4, scale[(step + drumVar + 1) % 4], 0.22, 'tri', { send: 0.26 });
      } else {
        // imax_horizon epic cinema
        const epicBank = [
          [[130.81, 196.0, 261.63], [110.0, 164.81, 220.0], [146.83, 220.0, 293.66], [98.0, 146.83, 196.0]],
          [[146.83, 220.0, 293.66], [110.0, 164.81, 220.0], [130.81, 196.0, 261.63], [110.0, 164.81, 220.0]],
          [[164.81, 246.94, 329.63], [130.81, 196.0, 261.63], [146.83, 220.0, 293.66], [110.0, 164.81, 220.0]],
          [[110.0, 164.81, 220.0], [130.81, 196.0, 261.63], [146.83, 220.0, 293.66], [164.81, 246.94, 329.63]],
        ];
        const ch = epicBank[progVar][bar];
        addKick(t, step === 0 ? 0.85 : 0.45, true);
        if (step === 0) {
          addChord(t, beatSec * 3.8, ch, 0.38, 'brass', 0.44);
          addFatBass(t, beatSec * 3.5, ch[0] / 2, 0.38);
        }
        addTone(t, beatSec * 0.55, ch[(step + melVar) % 3] * 2, 0.24, leadWave, { send: 0.38 });
        addTone(t + beatSec * 0.5, beatSec * 0.45, ch[(step + drumVar + 1) % 3] * 2, 0.18, 'tri', { send: 0.35 });
      }
    }
  }

  // Authentic regional accent layer so Bhojpuri, Punjabi, Arabic, Japanese, Sanskrit, Spanish, etc. feel genuinely distinct
  const reg = track.regionProfile || 'hindi';
  if (reg === 'bhojpuri' || reg === 'haryanvi' || reg === 'punjabi' || reg === 'marathi') {
    for (let b = 0; b < totalBeats; b++) {
      const t = b * beatSec;
      if (b % 4 === 0) addDhol(t, 'bayan', 0.24);
      if (b % 4 === 2) addDhol(t + beatSec * 0.5, 'dayan', 0.2);
      if (reg === 'punjabi' && b % 2 === 1) addDhol(t + beatSec * 0.66, 'dayan', 0.16);
    }
  } else if (reg === 'arabic' || reg === 'turkish' || reg === 'persian') {
    const hijaz = [220, 233.08, 277.18, 293.66, 329.63, 349.23, 415.3];
    for (let b = 0; b < totalBeats; b += 2) {
      const t = b * beatSec;
      addTone(t, beatSec * 1.1, hijaz[b % hijaz.length], 0.15, 'tri', { send: 0.35, attack: 0.01, decay: 2.2 });
      addDhol(t + beatSec * 0.75, 'dayan', 0.14);
    }
  } else if (reg === 'japanese') {
    const yo = [293.66, 329.63, 392.0, 440.0, 523.25, 587.33];
    for (let b = 0; b < totalBeats; b += 2) {
      addTone(b * beatSec, beatSec * 1.25, yo[(b * 3) % yo.length], 0.15, 'bell', { send: 0.42, decay: 2.8 });
    }
  } else if (reg === 'sanskrit') {
    for (let b = 0; b < totalBeats; b += 4) {
      addTone(b * beatSec, 2.1, 1046.5, 0.09, 'bell', { send: 0.5 });
      addTone(b * beatSec + beatSec * 0.5, beatSec * 3.0, 130.81, 0.12, 'sine', { send: 0.4 });
    }
  } else if (reg === 'spanish' || reg === 'portuguese') {
    const flam = [220, 261.63, 246.94, 196.0];
    for (let b = 0; b < totalBeats; b++) {
      addTone(b * beatSec + beatSec * 0.25, beatSec * 0.45, flam[b % flam.length] * 1.5, 0.11, 'piano', { send: 0.28, decay: 2.6 });
    }
  }

  // Subtle ambient rain layer for lonely_rain track
  if (style === 'lonely_rain') {
    let lp = 0;
    for (let i = 0; i < totalSamples; i++) {
      lp += 0.14 * (rng() - lp);
      dry[i] += lp * 0.045;
    }
  }

  // Studio multi-tap feedback reverb / echo + soft limiting mastering stage
  const d1 = Math.floor(SAMPLE_RATE * 0.28);
  const d2 = Math.floor(SAMPLE_RATE * 0.42);
  const out = new Float32Array(totalSamples);
  const fadeSamples = Math.floor(SAMPLE_RATE * 0.06);

  for (let i = 0; i < totalSamples; i++) {
    const echo1 = i >= d1 ? wet[i - d1] * 0.34 : 0;
    const echo2 = i >= d2 ? wet[i - d2] * 0.2 : 0;
    let s = dry[i] + echo1 + echo2;
    if (i < fadeSamples) s *= i / fadeSamples;
    if (i > totalSamples - fadeSamples) s *= (totalSamples - i) / fadeSamples;
    out[i] = clamp(softClip(s * 0.92), -0.98, 0.98);
  }

  return out;
}

const VALID_SYNTH_STYLES = new Set<string>([
  'rangdari_808', 'gangster_trap', 'fearless_drop',
  'hanuman_chalisa_drone', 'veer_dhol_bell', 'sankat_peace',
  'shiv_tandav', 'kailash_om', 'mahakal_trance',
  'royal_brass', 'imperial_fanfare', 'vip_slowmo',
  'sad_piano', 'lonely_rain', 'heartbreak_strings',
  'romantic_flute', 'golden_wedding', 'acoustic_love',
  'birthday_chime', 'festival_party', 'confetti_dance',
  'imax_horizon', 'viral_beat', 'cyber_neon',
]);

/** Returns a cached, valid, playable 16-bit PCM WAV Buffer for any track ID in SMART_MUSIC_LIBRARY */
export function getOrRenderTrackWav(trackId: string): { buffer: Buffer; track: SmartMusicTrack } | null {
  const cleanId = trackId.replace(/\.wav$/i, '').trim();
  const track = findMusicById(cleanId);
  if (!track) return null;
  const cached = wavCache.get(track.id);
  if (cached) return { buffer: cached, track };
  const pcm = synthesizeTrackPcm(track);
  const buffer = encodeWav16(pcm, SAMPLE_RATE);
  wavCache.set(track.id, buffer);
  return { buffer, track };
}

/** Safe on-demand WAV synth for user-added songs in new/custom languages */
export function getOrRenderCustomSynthWav(params: {
  style: string;
  bpm: number;
  seed: string;
  region?: string;
}): Buffer | null {
  const cleanStyle = VALID_SYNTH_STYLES.has(params.style) ? (params.style as MusicTrackStyle) : 'imax_horizon';
  const cleanBpm = Math.max(62, Math.min(165, Math.round(Number(params.bpm) || 96)));
  const cleanSeed = (params.seed || 'custom1').replace(/[^a-z0-9_-]/gi, '').slice(0, 24) || 'custom1';
  const cleanRegion = (params.region || 'global').replace(/[^a-z_]/gi, '').slice(0, 24) || 'global';
  const cacheKey = `csyn:${cleanStyle}:${cleanBpm}:${cleanRegion}:${cleanSeed}`;
  const cached = wavCache.get(cacheKey);
  if (cached) return cached;
  if (wavCache.size > 260) {
    const oldest = wavCache.keys().next().value;
    if (oldest && oldest.startsWith('csyn:')) wavCache.delete(oldest);
  }
  const fakeTrack: SmartMusicTrack = {
    id: `cs-${cleanSeed}`,
    title: 'Custom Studio Track',
    artist: 'VISION Custom Audio',
    language: 'Global',
    regionProfile: (cleanRegion in REGION_SEMITONE_SHIFTS ? cleanRegion : 'global') as SmartMusicTrack['regionProfile'],
    category: 'Trending Songs',
    mood: 'Custom',
    style: cleanStyle,
    bpm: cleanBpm,
    durationSec: 20,
    defaultTrimStart: 0,
    license: 'User Custom Studio Audio',
    tags: [],
  };
  const pcm = synthesizeTrackPcm(fakeTrack);
  const buffer = encodeWav16(pcm, SAMPLE_RATE);
  wavCache.set(cacheKey, buffer);
  return buffer;
}

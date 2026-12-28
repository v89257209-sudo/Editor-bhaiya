import type { MusicTrackStyle, SfxPresetId, ThemeDialogueLine } from '../data/themeAudioPacks';

// In-memory cache so regenerating the same dialogue voice is instant with zero redundant API calls
const dialogueBlobCache = new Map<string, string>();

// Shared unlocked AudioContext singleton so mobile/desktop autoplay unlock persists across clicks & sliders
let sharedAudioCtx: AudioContext | null = null;

function getAudioCtxCtor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  return (
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext ||
    null
  );
}

/** Returns a shared, actively resumed AudioContext safe for mobile Chrome / Safari / desktop */
export function getUnlockedAudioContext(): AudioContext | null {
  const Ctor = getAudioCtxCtor();
  if (!Ctor) return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    sharedAudioCtx = new Ctor();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

/** Call synchronously inside any user click/tap handler to unlock Web Audio playback immediately */
export function unlockAudioNow(): AudioContext | null {
  const ctx = getUnlockedAudioContext();
  if (!ctx) return null;
  try {
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    // Emit a 1-sample silent tick to firmly unlock iOS/Android audio hardware route
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    g.gain.value = 0.0001;
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.01);
  } catch {
    // ignore hardware lock errors
  }
  return ctx;
}

/** Real Gemini TTS spoken dialogue generator (calls server POST /api/ai/tts — never fakes audio) */
export async function generateDialogueAudio(params: {
  text: string;
  voice?: ThemeDialogueLine['voice'];
  language?: 'hi' | 'en' | 'hinglish';
  style?: string;
}): Promise<{ url: string; mimeType: string }> {
  const cleanText = params.text.trim();
  if (!cleanText) throw new Error('Enter a dialogue line first.');
  const voice = params.voice || 'Charon';
  const lang = params.language || 'hi';
  const style = params.style || 'Clear, expressive cinematic narrator';
  const cacheKey = `${voice}|${lang}|${cleanText}`;

  const cached = dialogueBlobCache.get(cacheKey);
  if (cached) {
    return { url: cached, mimeType: 'audio/wav' };
  }

  const resp = await fetch('/api/ai/tts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      text: cleanText,
      voice,
      language: lang === 'en' ? 'en-US' : 'hi-IN',
      style,
      mode: 'single',
    }),
  });

  const data = await resp.json().catch(() => ({}));
  if (!resp.ok || !data?.audioBase64) {
    throw new Error(data?.error || 'Could not generate dialogue voice. Check API key or try again.');
  }

  const mimeType = String(data.mimeType || 'audio/wav');
  const binary = atob(data.audioBase64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  const blob = new Blob([bytes], { type: mimeType });
  const url = URL.createObjectURL(blob);
  dialogueBlobCache.set(cacheKey, url);
  return { url, mimeType };
}

function createNoiseBuffer(ctx: AudioContext, seconds = 1.5): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const len = Math.max(1, Math.floor(sampleRate * seconds));
  const buf = ctx.createBuffer(1, len, sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buf;
}

/** Creates a warm studio output bus with DynamicsCompressor + subtle reverb echo send */
function createStudioBus(ctx: AudioContext, destination: AudioNode, initialGain: number) {
  const master = ctx.createGain();
  master.gain.value = initialGain;

  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -16;
  comp.knee.value = 18;
  comp.ratio.value = 5;
  comp.attack.value = 0.008;
  comp.release.value = 0.16;

  // Lush spatial delay/echo return bus so flutes, bells, piano & brass sound rich and full
  const fxSend = ctx.createGain();
  fxSend.gain.value = 0.3;

  const delayL = ctx.createDelay(1.0);
  delayL.delayTime.value = 0.28;
  const feedback = ctx.createGain();
  feedback.gain.value = 0.28;
  const fxFilter = ctx.createBiquadFilter();
  fxFilter.type = 'lowpass';
  fxFilter.frequency.value = 2800;

  fxSend.connect(delayL);
  delayL.connect(fxFilter);
  fxFilter.connect(feedback);
  feedback.connect(delayL);
  fxFilter.connect(master);

  master.connect(comp);
  comp.connect(destination);

  return { master, fxSend, comp, delayL, feedback, fxFilter };
}

/** Plays authentic synthesized theme-matched sound effects */
export function playThemeSfx(
  ctx: AudioContext,
  destination: AudioNode,
  sfx: SfxPresetId,
  volume = 0.75,
  delaySec = 0
) {
  if (sfx === 'none') return;
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  const now = ctx.currentTime + delaySec;
  const master = ctx.createGain();
  master.gain.value = Math.max(0, Math.min(1.4, volume)) * 0.85;
  master.connect(destination);

  const playTone = (
    freq: number,
    start: number,
    dur: number,
    type: OscillatorType,
    gainAmt: number,
    endFreq?: number
  ) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), start + dur);
    }
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(gainAmt, start + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(start);
    osc.stop(start + dur + 0.05);
  };

  if (sfx === 'temple_bell' || sfx === 'temple_bell_shankh') {
    [784, 1568, 2112, 3136].forEach((f, idx) => {
      playTone(f, now, 2.2 - idx * 0.3, 'sine', 0.38 / (idx + 1));
    });
    if (sfx === 'temple_bell_shankh') {
      const sStart = now + 0.16;
      [293.66, 587.33, 880].forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const bp = ctx.createBiquadFilter();
        const g = ctx.createGain();
        osc.type = idx === 0 ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(f * 0.96, sStart);
        osc.frequency.linearRampToValueAtTime(f, sStart + 0.4);
        osc.frequency.linearRampToValueAtTime(f * 0.99, sStart + 2.3);
        bp.type = 'bandpass';
        bp.frequency.value = f * 1.4;
        bp.Q.value = 3.0;
        g.gain.setValueAtTime(0.0001, sStart);
        g.gain.linearRampToValueAtTime(idx === 0 ? 0.36 : 0.18, sStart + 0.4);
        g.gain.setValueAtTime(idx === 0 ? 0.3 : 0.15, sStart + 1.8);
        g.gain.exponentialRampToValueAtTime(0.0001, sStart + 2.75);
        osc.connect(bp);
        bp.connect(g);
        g.connect(master);
        osc.start(sStart);
        osc.stop(sStart + 2.8);
      });
    }
  } else if (sfx === 'damru_roll') {
    const hits = [0, 0.11, 0.22, 0.31, 0.4, 0.48, 0.56, 0.65, 0.78, 0.92];
    hits.forEach((h, i) => {
      const f = i % 2 === 0 ? 330 : 255;
      playTone(f, now + h, 0.11, 'triangle', 0.52, 120);
      playTone(f * 2.1, now + h, 0.06, 'sine', 0.2, 195);
    });
  } else if (sfx === 'om_resonance') {
    [130.81, 196.0, 261.63].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx === 0 ? 'sawtooth' : 'sine';
      osc.frequency.setValueAtTime(f, now);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = idx === 0 ? 520 : 1200;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(idx === 0 ? 0.3 : 0.22, now + 0.5);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 3.2);
      osc.connect(lp);
      lp.connect(g);
      g.connect(master);
      osc.start(now);
      osc.stop(now + 3.25);
    });
  } else if (sfx === 'bass_boom' || sfx === 'sub_impact') {
    playTone(sfx === 'bass_boom' ? 185 : 145, now, 0.85, 'sine', 0.95, 38);
    playTone(120, now, 0.45, 'sawtooth', 0.28, 42);
  } else if (sfx === 'royal_braam') {
    [65.41, 130.81, 196.0, 261.63].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(300, now);
      lp.frequency.exponentialRampToValueAtTime(1600, now + 0.45);
      lp.frequency.exponentialRampToValueAtTime(320, now + 2.2);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(i === 0 ? 0.34 : 0.18, now + 0.16);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 2.3);
      osc.connect(lp);
      lp.connect(g);
      g.connect(master);
      osc.start(now);
      osc.stop(now + 2.35);
    });
  } else if (sfx === 'thunder') {
    const src = ctx.createBufferSource();
    src.buffer = createNoiseBuffer(ctx, 2.0);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2200, now);
    lp.frequency.exponentialRampToValueAtTime(130, now + 1.8);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.9, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.9);
    src.connect(lp);
    lp.connect(g);
    g.connect(master);
    src.start(now);
    playTone(130, now, 0.7, 'sine', 0.65, 34);
  } else if (sfx === 'whoosh_rise') {
    const src = ctx.createBufferSource();
    src.buffer = createNoiseBuffer(ctx, 1.0);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(200, now);
    bp.frequency.exponentialRampToValueAtTime(3000, now + 0.7);
    bp.Q.value = 1.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.55, now + 0.55);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.95);
    src.connect(bp);
    bp.connect(g);
    g.connect(master);
    src.start(now);
  } else if (sfx === 'party_pop' || sfx === 'fireworks') {
    const src = ctx.createBufferSource();
    src.buffer = createNoiseBuffer(ctx, 0.45);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 900;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.75, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
    src.connect(hp);
    hp.connect(g);
    g.connect(master);
    src.start(now);
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      playTone(f, now + 0.07 + idx * 0.055, 0.55, 'triangle', 0.3);
    });
    if (sfx === 'fireworks') {
      const s2 = ctx.createBufferSource();
      s2.buffer = createNoiseBuffer(ctx, 0.9);
      const bp2 = ctx.createBiquadFilter();
      bp2.type = 'bandpass';
      bp2.frequency.value = 2600;
      const g2 = ctx.createGain();
      g2.gain.setValueAtTime(0.001, now + 0.25);
      g2.gain.linearRampToValueAtTime(0.4, now + 0.32);
      g2.gain.exponentialRampToValueAtTime(0.0001, now + 1.05);
      s2.connect(bp2);
      bp2.connect(g2);
      g2.connect(master);
      s2.start(now + 0.25);
    }
  } else if (sfx === 'sparkle_chime') {
    [783.99, 987.77, 1174.66, 1567.98].forEach((f, i) => {
      playTone(f, now + i * 0.07, 0.65, 'sine', 0.26);
    });
  } else if (sfx === 'soft_rain') {
    const src = ctx.createBufferSource();
    src.buffer = createNoiseBuffer(ctx, 2.5);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1200;
    bp.Q.value = 0.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.5);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 2.45);
    src.connect(bp);
    bp.connect(g);
    g.connect(master);
    src.start(now);
  } else if (sfx === 'heartbeat') {
    [0, 0.22, 0.95, 1.17].forEach((h, i) => {
      playTone(i % 2 === 0 ? 92 : 76, now + h, 0.22, 'sine', 0.72, 42);
    });
  }
}

export interface ThemeMusicController {
  stop: () => void;
  setDucking: (ducked: boolean) => void;
  setVolume: (vol: number) => void;
}

/**
 * Full, rich, phone-speaker-audible multi-instrument Web Audio music engine
 * tailored to every video theme (Rangdari, Attitude, Bajrang Bali, Mahadev,
 * Royal Entry, Romantic, Sad, Birthday, Festival, Trending Reels & 4K Cinematic).
 */
export function startThemeMusic(
  ctx: AudioContext,
  destination: AudioNode,
  style: MusicTrackStyle,
  bpm = 96,
  baseVolume = 0.65
): ThemeMusicController {
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }

  let currentVol = baseVolume;
  let isDucked = false;
  const targetVol = () => Math.max(0, Math.min(1, currentVol)) * 0.88;

  const bus = createStudioBus(ctx, destination, targetVol());
  const master = bus.master;
  const fxSend = bus.fxSend;

  let stopped = false;
  const timers: number[] = [];
  const beatDur = 60 / Math.max(60, Math.min(170, bpm));
  const noiseBuf = createNoiseBuffer(ctx, 0.45);

  const playNote = (
    freq: number,
    delay: number,
    dur: number,
    type: OscillatorType,
    gainAmt: number,
    opts?: { cutoff?: number; sendFx?: boolean; attack?: number; detune?: number; vibrato?: boolean }
  ) => {
    if (stopped || freq < 20) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (opts?.detune) osc.detune.value = opts.detune;

    // Warm subtle vibrato for Bansuri flute, violin & devotional melodies
    let vibOsc: OscillatorNode | null = null;
    if (opts?.vibrato) {
      vibOsc = ctx.createOscillator();
      const vibGain = ctx.createGain();
      vibOsc.frequency.value = 5.4;
      vibGain.gain.value = freq * 0.012;
      vibOsc.connect(vibGain);
      vibGain.connect(osc.frequency);
      vibOsc.start(now);
      vibOsc.stop(now + dur + 0.08);
    }

    const attack = opts?.attack ?? 0.018;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gainAmt, now + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    if (opts?.cutoff) {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = opts.cutoff;
      osc.connect(lp);
      lp.connect(g);
    } else {
      osc.connect(g);
    }

    g.connect(master);
    if (opts?.sendFx) g.connect(fxSend);
    osc.start(now);
    osc.stop(now + dur + 0.06);
  };

  /** Warm lush chord stab / pad heard cleanly on both headphones and phone speakers */
  const playChord = (freqs: number[], delay: number, dur: number, type: OscillatorType, gainAmt: number, cutoff = 1800) => {
    const per = gainAmt / Math.max(1, freqs.length * 0.72);
    freqs.forEach((f, idx) => {
      playNote(f, delay, dur, type, per, { cutoff, sendFx: true, attack: 0.05, detune: (idx - 1) * 4 });
    });
  };

  /** Punchy kick layered with upper click/harmonic so it THUMPS even on tiny phone speakers */
  const playKick = (delay: number, gainAmt = 0.85, heavy = false) => {
    if (stopped) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(heavy ? 185 : 155, now);
    osc.frequency.exponentialRampToValueAtTime(heavy ? 48 : 54, now + (heavy ? 0.2 : 0.14));
    g.gain.setValueAtTime(gainAmt, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + (heavy ? 0.34 : 0.22));
    osc.connect(g);
    g.connect(master);
    osc.start(now);
    osc.stop(now + 0.36);

    // Mid-punch body harmonic for small Android phone speakers
    playNote(heavy ? 110 : 140, delay, 0.08, 'triangle', gainAmt * 0.32, { cutoff: 650 });
  };

  /** Crisp trap snare / clap */
  const playSnare = (delay: number, gainAmt = 0.38, tight = false) => {
    if (stopped) return;
    const now = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = tight ? 2200 : 1650;
    bp.Q.value = 1.1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gainAmt, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + (tight ? 0.11 : 0.18));
    src.connect(bp);
    bp.connect(g);
    g.connect(master);
    if (!tight) g.connect(fxSend);
    src.start(now);
    src.stop(now + 0.22);
    playNote(tight ? 220 : 185, delay, 0.07, 'triangle', gainAmt * 0.35);
  };

  const playHat = (delay: number, gainAmt = 0.14) => {
    if (stopped) return;
    const now = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 5800;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gainAmt, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
    src.connect(hp);
    hp.connect(g);
    g.connect(master);
    src.start(now);
    src.stop(now + 0.06);
  };

  /** Authentic Indian Dhol / Dholak rhythmic hit (Bayan bass + Dayan crisp treble) */
  const playDholHit = (delay: number, side: 'bayan' | 'dayan', gainAmt = 0.52) => {
    if (side === 'bayan') {
      playNote(155, delay, 0.22, 'sine', gainAmt, { attack: 0.006 });
      playNote(232, delay, 0.12, 'triangle', gainAmt * 0.35, { cutoff: 700 });
    } else {
      playNote(440, delay, 0.12, 'triangle', gainAmt * 0.72, { attack: 0.004 });
      playSnare(delay, gainAmt * 0.22, true);
    }
  };

  /** Brass Temple Bell (Ghanti) / Manjira shimmer */
  const playBell = (delay: number, freq = 1046.5, gainAmt = 0.16) => {
    playNote(freq, delay, 1.35, 'sine', gainAmt, { sendFx: true, attack: 0.005 });
    playNote(freq * 2.01, delay, 0.75, 'sine', gainAmt * 0.38, { sendFx: true, attack: 0.005 });
  };

  /** Full rich melodic lead voice with harmonic warmth */
  const playLead = (freq: number, delay: number, dur: number, gainAmt = 0.24, bright = false, vibrato = false) => {
    playNote(freq, delay, dur, bright ? 'sawtooth' : 'triangle', gainAmt * (bright ? 0.55 : 0.9), {
      cutoff: bright ? 2600 : 2100,
      sendFx: true,
      vibrato,
    });
    playNote(freq * 2, delay, dur * 0.8, 'sine', gainAmt * 0.22, { sendFx: true, vibrato });
  };

  /** Rich Phone-Speaker-Audible Bass (sub + sawtooth 2nd harmonic so bass hits HARD on phones too!) */
  const playFatBass = (freq: number, delay: number, dur: number, gainAmt = 0.36) => {
    playNote(freq, delay, dur, 'sine', gainAmt, { cutoff: 420 });
    playNote(freq * 2, delay, dur * 0.92, 'sawtooth', gainAmt * 0.42, { cutoff: 950 });
  };

  // Full recognizable Public-Domain "Happy Birthday" melody (all 4 lines!)
  const happyBirthday: Array<{ f: number; b: number }> = [
    { f: 261.63, b: 0.5 }, { f: 261.63, b: 0.5 }, { f: 293.66, b: 1 }, { f: 261.63, b: 1 }, { f: 349.23, b: 1 }, { f: 329.63, b: 2 },
    { f: 261.63, b: 0.5 }, { f: 261.63, b: 0.5 }, { f: 293.66, b: 1 }, { f: 261.63, b: 1 }, { f: 392.00, b: 1 }, { f: 349.23, b: 2 },
    { f: 261.63, b: 0.5 }, { f: 261.63, b: 0.5 }, { f: 523.25, b: 1 }, { f: 440.00, b: 1 }, { f: 349.23, b: 1 }, { f: 329.63, b: 1 }, { f: 293.66, b: 2 },
    { f: 466.16, b: 0.5 }, { f: 466.16, b: 0.5 }, { f: 440.00, b: 1 }, { f: 349.23, b: 1 }, { f: 392.00, b: 1 }, { f: 349.23, b: 2 },
  ];

  // For full Happy Birthday phrase scheduling
  if (style === 'birthday_chime') {
    let hbdIdx = 0;
    const playHbdStep = () => {
      if (stopped) return;
      const item = happyBirthday[hbdIdx % happyBirthday.length];
      const dur = item.b * beatDur;
      playLead(item.f, 0, dur * 0.92, 0.34, false, false);
      if (hbdIdx % 3 === 0) {
        playKick(0, 0.55);
        playChord([item.f / 2, (item.f * 1.25) / 2, (item.f * 1.5) / 2], 0, dur * 2.2, 'triangle', 0.2, 1600);
      } else {
        playSnare(0, 0.14, true);
      }
      playHat(dur * 0.5, 0.1);
      hbdIdx += 1;
      timers.push(window.setTimeout(playHbdStep, Math.round(dur * 1000)));
    };
    playHbdStep();
  } else {
    let stepIdx = 0;
    const tick = () => {
      if (stopped) return;
      const step = stepIdx % 4;
      const bar = Math.floor(stepIdx / 4) % 4;

      // 1. RANGDARI / ATTITUDE / GANGSTER — Hard-hitting Phrygian Brass + 808 + Trap Snare & Hi-Hats!
      if (style === 'rangdari_808' || style === 'gangster_trap' || style === 'fearless_drop') {
        const roots = style === 'rangdari_808' ? [82.41, 82.41, 87.31, 73.42] : [73.42, 73.42, 77.78, 65.41];
        const r = roots[bar];
        const riff = [r * 4, r * 4, r * 4.24, r * 4, r * 5, r * 4.75, r * 4.24, r * 3.77];

        playKick(0, step === 0 || step === 2 ? 0.95 : 0.45, true);
        if (step === 1 || step === 3) playSnare(0, 0.46, false);
        playHat(0, 0.14);
        playHat(beatDur * 0.5, 0.16);
        if (style === 'gangster_trap' || step === 3) playHat(beatDur * 0.75, 0.13);
        if (step === 2 && style === 'rangdari_808') playKick(beatDur * 0.5, 0.72, true);

        if (step === 0) playFatBass(r, 0, beatDur * 1.9, 0.45);
        if (step === 2) playFatBass(r * 1.06, 0, beatDur * 1.5, 0.42);

        // Catchy powerful brass/lead hook riff!
        if (step === 0 || step === 2) {
          playLead(riff[(bar * 2 + step / 2) % riff.length], 0, beatDur * 0.92, 0.34, true, false);
        }
        if (step === 1) {
          playLead(riff[(bar * 2 + 1) % riff.length] * 1.06, beatDur * 0.5, beatDur * 0.42, 0.24, true, false);
        }
        if (step === 0 && bar % 2 === 0) {
          playChord([r * 2, r * 3, r * 4], 0, beatDur * 3.4, 'sawtooth', 0.26, 1300);
        }

      // 2. BAJRANG BALI DEVOTIONAL — Dholak + Temple Bells + Tanpura + Bansuri Raag Bhairav/Yaman!
      } else if (style === 'hanuman_chalisa_drone' || style === 'veer_dhol_bell' || style === 'sankat_peace') {
        const raag = [261.63, 293.66, 329.63, 392.0, 440.0, 392.0, 329.63, 293.66];
        const m1 = raag[(bar * 2 + (step % 2)) % raag.length];
        const m2 = raag[(bar * 2 + (step % 2) + 1) % raag.length];

        if (step === 0) {
          // Warm harmonium/tanpura Sa-Pa-Sa sacred drone
          playChord([130.81, 196.0, 261.63], 0, beatDur * 3.9, 'triangle', 0.32, 1100);
          playBell(0, 1046.5, 0.18);
        }
        if (style === 'veer_dhol_bell') {
          if (step === 0) { playDholHit(0, 'bayan', 0.68); playDholHit(beatDur * 0.5, 'dayan', 0.46); }
          if (step === 1) { playDholHit(0, 'dayan', 0.52); playBell(beatDur * 0.5, 1567.98, 0.11); }
          if (step === 2) { playDholHit(0, 'bayan', 0.65); playDholHit(beatDur * 0.5, 'bayan', 0.5); }
          if (step === 3) { playDholHit(0, 'dayan', 0.54); playDholHit(beatDur * 0.5, 'dayan', 0.42); }
        } else if (style === 'hanuman_chalisa_drone') {
          if (step === 0) playDholHit(0, 'bayan', 0.54);
          if (step === 2) { playDholHit(0, 'dayan', 0.42); playBell(0, 1318.5, 0.12); }
          if (step === 3) playDholHit(beatDur * 0.5, 'dayan', 0.32);
        }
        // Uplifting sacred flute/shehnai devotional melody
        if (step === 0 || step === 2) {
          playLead(m1, 0, beatDur * 1.45, 0.3, false, true);
        } else if (style !== 'sankat_peace' || step === 1) {
          playLead(m2, beatDur * 0.25, beatDur * 0.9, 0.22, false, true);
        }

      // 3. MAHADEV / SHIV TANDAV / MAHAKAL — Cosmic Om + Damru Bounce + Fierce Tandav Stotram!
      } else if (style === 'shiv_tandav' || style === 'kailash_om' || style === 'mahakal_trance') {
        const tandavScale = [220.0, 233.08, 277.18, 293.66, 329.63, 293.66, 277.18, 233.08]; // Bhairav / Mystic Shiv scale
        const n = tandavScale[(bar * 2 + step) % tandavScale.length];

        if (step === 0) {
          playChord([110.0, 164.81, 220.0], 0, beatDur * 3.9, 'sawtooth', 0.28, 720);
          playBell(0, 880.0, 0.15);
        }
        if (style === 'shiv_tandav') {
          playKick(0, 0.88, true);
          // Authentic fast Damru triplet bounce
          playNote(330, 0, 0.08, 'triangle', 0.36);
          playNote(260, beatDur * 0.33, 0.08, 'triangle', 0.3);
          playNote(330, beatDur * 0.66, 0.08, 'triangle', 0.32);
          playLead(n, 0, beatDur * 0.72, 0.32, true, false);
          playLead(n * 1.25, beatDur * 0.5, beatDur * 0.42, 0.22, false, false);
        } else if (style === 'mahakal_trance') {
          playKick(0, 0.92, true);
          playHat(beatDur * 0.5, 0.18);
          playFatBass(step % 2 === 0 ? 110 : 146.83, beatDur * 0.25, beatDur * 0.45, 0.36);
          playLead(n * (step % 2 === 0 ? 1 : 1.5), 0, beatDur * 0.6, 0.3, true, false);
        } else {
          // kailash_om serene mystical temple chant
          if (step === 0 || step === 2) playLead(n, 0, beatDur * 1.9, 0.24, false, true);
          if (step === 2) playBell(0, 1174.66, 0.14);
        }

      // 4. ROYAL ENTRY — Grand Orchestral Brass Fanfare + War Drums + Golden Harp!
      } else if (style === 'royal_brass' || style === 'imperial_fanfare' || style === 'vip_slowmo') {
        const fanfareChords = [
          [196.0, 246.94, 293.66], // G
          [174.61, 220.0, 261.63], // F
          [146.83, 196.0, 220.0],  // Dsus/G
          [196.0, 293.66, 392.0],  // G5
        ];
        const ch = fanfareChords[bar];
        const harpNotes = [ch[0] * 2, ch[1] * 2, ch[2] * 2, ch[0] * 4];

        if (step === 0) {
          playKick(0, 0.92, true);
          playChord(ch, 0, beatDur * 3.5, 'sawtooth', 0.38, 1750);
          playFatBass(ch[0] / 2, 0, beatDur * 3.2, 0.38);
        } else if (step === 2 && style !== 'vip_slowmo') {
          playKick(0, 0.7, true);
          playSnare(0, 0.3, false);
          playLead(ch[2] * 2, 0, beatDur * 1.4, 0.3, true, false);
        } else {
          playLead(harpNotes[step], 0, beatDur * 0.9, 0.2, false, false);
        }

      // 5. SAD / EMOTIONAL — Deep Piano Chords (Am–F–C–G) + Emotional Violin Lead!
      } else if (style === 'sad_piano' || style === 'lonely_rain' || style === 'heartbreak_strings') {
        const prog = [
          [220.0, 261.63, 329.63], // Am
          [174.61, 220.0, 261.63], // F
          [196.0, 261.63, 329.63], // C/G
          [196.0, 246.94, 293.66], // G
        ];
        const melody = [523.25, 493.88, 440.0, 392.0, 440.0, 349.23, 392.0, 329.63];
        const ch = prog[bar];
        if (step === 0) {
          playChord(ch, 0, beatDur * 3.8, 'triangle', 0.34, 1500);
          playNote(ch[0] / 2, 0, beatDur * 3.6, 'sine', 0.26);
        }
        // Soft arpeggiated piano keys
        playLead(ch[step % 3] * (step === 3 ? 2 : 1), 0, beatDur * 1.25, 0.2, false, false);
        // Soaring emotional melody on beats 0 and 2
        if (step === 0 || step === 2) {
          playLead(melody[(bar * 2 + step / 2) % melody.length], 0, beatDur * 1.85, 0.28, false, true);
        }

      // 6. ROMANTIC / WEDDING — Warm Bansuri Flute + Lush Major Chords + Acoustic Plucks!
      } else if (style === 'romantic_flute' || style === 'golden_wedding' || style === 'acoustic_love') {
        const prog = [
          [261.63, 329.63, 392.0], // C
          [196.0, 246.94, 293.66], // G
          [220.0, 261.63, 329.63], // Am
          [174.61, 220.0, 261.63], // F
        ];
        const flute = [523.25, 587.33, 659.25, 587.33, 523.25, 440.0, 392.0, 440.0];
        const ch = prog[bar];

        if (step === 0) {
          playChord(ch, 0, beatDur * 3.8, 'triangle', 0.32, 1900);
          playNote(ch[0] / 2, 0, beatDur * 3.4, 'sine', 0.24);
          if (style === 'golden_wedding') playBell(0, 1046.5, 0.12);
        }
        // Gentle acoustic pluck arpeggio
        playNote(ch[step % 3] * 2, beatDur * 0.5, beatDur * 0.75, 'triangle', 0.18, { sendFx: true });
        if (step === 0 || step === 2) {
          playLead(flute[(bar * 2 + step / 2) % flute.length], 0, beatDur * 1.65, 0.3, false, true);
        }
        if (step === 0) playKick(0, 0.34);
        if (step === 2 && style === 'golden_wedding') playDholHit(0, 'dayan', 0.24);

      // 7. FESTIVAL / PARTY — Energetic Bollywood Dhol + Upbeat Festive Lead!
      } else if (style === 'festival_party' || style === 'confetti_dance') {
        const ch = bar % 2 === 0 ? [261.63, 329.63, 392.0] : [293.66, 369.99, 440.0];
        const lead = [523.25, 659.25, 783.99, 659.25, 587.33, 739.99, 880.0, 739.99];
        playKick(0, 0.85, true);
        if (step % 2 === 1) playSnare(0, 0.34, true);
        playDholHit(beatDur * 0.5, step % 2 === 0 ? 'dayan' : 'bayan', 0.42);
        playHat(beatDur * 0.5, 0.15);
        if (step === 0) playChord(ch, 0, beatDur * 2.2, 'triangle', 0.28, 2400);
        playLead(lead[(bar * 2 + step) % lead.length], 0, beatDur * 0.7, 0.32, true, false);

      // 8. TRENDING REELS / SHORTS / 3D — Pumping 128 BPM EDM Drop & Catchy Hook Synth!
      } else if (style === 'viral_beat' || style === 'cyber_neon') {
        const scale = style === 'cyber_neon' ? [440, 523.25, 659.25, 587.33] : [392, 493.88, 587.33, 523.25];
        const bassNotes = style === 'cyber_neon' ? [110, 130.81, 164.81, 146.83] : [98, 123.47, 146.83, 130.81];
        playKick(0, 0.9, true);
        if (step === 1 || step === 3) playSnare(0, 0.38, true);
        playHat(beatDur * 0.5, 0.18);
        playFatBass(bassNotes[bar], beatDur * 0.5, beatDur * 0.45, 0.36);
        playLead(scale[step], 0, beatDur * 0.45, 0.3, true, false);
        playLead(scale[(step + 1) % 4], beatDur * 0.5, beatDur * 0.4, 0.24, true, false);

      // 9. CINEMATIC 4K / IMAX — Epic Hans-Zimmer Brass Swells & Deep Taiko Drums!
      } else {
        const epic = [
          [130.81, 196.0, 261.63], // C5
          [110.0, 164.81, 220.0],  // A5
          [146.83, 220.0, 293.66], // D5
          [98.0, 146.83, 196.0],   // G5
        ];
        const ch = epic[bar];
        playKick(0, step === 0 ? 0.92 : 0.48, true);
        if (step === 0) {
          playChord(ch, 0, beatDur * 3.8, 'sawtooth', 0.36, 1550);
          playFatBass(ch[0] / 2, 0, beatDur * 3.5, 0.36);
        }
        // Cinematic string ostinato
        playLead(ch[step % 3] * 2, 0, beatDur * 0.55, 0.22, false, false);
        playLead(ch[(step + 1) % 3] * 2, beatDur * 0.5, beatDur * 0.45, 0.16, false, false);
      }

      stepIdx += 1;
      timers.push(window.setTimeout(tick, Math.round(beatDur * 1000)));
    };

    tick();
  }

  return {
    stop: () => {
      stopped = true;
      timers.forEach((id) => window.clearTimeout(id));
      try {
        master.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.05);
        window.setTimeout(() => {
          try {
            bus.master.disconnect();
            bus.comp.disconnect();
            bus.fxSend.disconnect();
            bus.delayL.disconnect();
            bus.feedback.disconnect();
            bus.fxFilter.disconnect();
          } catch {
            // already disconnected
          }
        }, 220);
      } catch {
        // ignore
      }
    },
    setDucking: (ducked: boolean) => {
      isDucked = ducked;
      try {
        master.gain.setTargetAtTime(isDucked ? targetVol() * 0.28 : targetVol(), ctx.currentTime, 0.1);
      } catch {
        // ignore
      }
    },
    setVolume: (vol: number) => {
      currentVol = vol;
      try {
        master.gain.setTargetAtTime(isDucked ? targetVol() * 0.28 : targetVol(), ctx.currentTime, 0.06);
      } catch {
        // ignore
      }
    },
  };
}

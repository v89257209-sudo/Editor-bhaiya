import { useEffect, useRef, useState } from 'react';
import { Download, Mic, Pause, Play, Sliders, Square, Volume2, VolumeX } from 'lucide-react';
import { encodeAudioBufferToWav } from '../../lib/wavEncoder';
import { triggerBlobDownload } from '../../lib/mediaCapabilities';

interface TrackDef {
  id: string;
  name: string;
  color: string;
  freq: number;
  volume: number;
  pan: number;
  muted: boolean;
}

const DEFAULT_TRACKS: TrackDef[] = [
  { id: 'kick', name: 'Kick', color: '#8b5cf6', freq: 58, volume: 0.9, pan: 0, muted: false },
  { id: 'snare', name: 'Snare', color: '#38bdf8', freq: 200, volume: 0.75, pan: 0, muted: false },
  { id: 'hat', name: 'Hi-Hat', color: '#6366f1', freq: 6500, volume: 0.45, pan: -0.25, muted: false },
  { id: 'clap', name: 'Clap', color: '#a855f7', freq: 1400, volume: 0.6, pan: 0.2, muted: false },
  { id: 'bass', name: 'Sub Bass', color: '#0ea5e9', freq: 82.4, volume: 0.7, pan: 0, muted: false },
  { id: 'pad', name: 'Chord Pad', color: '#c084fc', freq: 220, volume: 0.5, pan: 0.15, muted: false },
];

const PATTERNS: Record<string, Record<string, number[]>> = {
  'Cinema Pulse': {
    kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0],
    clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1],
    bass: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0],
    pad: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
  },
  'Lo-Fi Chill': {
    kick: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1],
    hat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
    clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    bass: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0],
    pad: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
  },
  'Trap Drive': {
    kick: [1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hat: [1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1],
    clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    bass: [1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0],
    pad: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
  },
};

function triggerSynthVoice(
  ctx: BaseAudioContext,
  dest: AudioNode,
  track: TrackDef,
  time: number,
  stepIdx: number
) {
  if (track.muted || track.volume <= 0.001) return;
  const panner = ctx.createStereoPanner();
  panner.pan.setValueAtTime(track.pan, time);
  const gain = ctx.createGain();
  gain.connect(panner);
  panner.connect(dest);

  if (track.id === 'kick') {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.14);
    gain.gain.setValueAtTime(track.volume, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.24);
    osc.connect(gain);
    osc.start(time);
    osc.stop(time + 0.25);
  } else if (track.id === 'snare' || track.id === 'clap' || track.id === 'hat') {
    const dur = track.id === 'hat' ? 0.055 : track.id === 'clap' ? 0.12 : 0.15;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const filt = ctx.createBiquadFilter();
    filt.type = track.id === 'hat' ? 'highpass' : 'bandpass';
    filt.frequency.setValueAtTime(track.freq, time);
    gain.gain.setValueAtTime(track.volume * 0.7, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);
    noise.connect(filt);
    filt.connect(gain);
    noise.start(time);
    noise.stop(time + dur + 0.01);
  } else if (track.id === 'bass') {
    const notes = [55, 55, 65.4, 73.4, 49, 61.7, 55, 41.2];
    const f = notes[Math.floor(stepIdx / 2) % notes.length];
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(f, time);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(280, time);
    gain.gain.setValueAtTime(track.volume * 0.5, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.34);
    osc.connect(lp);
    lp.connect(gain);
    osc.start(time);
    osc.stop(time + 0.36);
  } else {
    // Minor chord pad
    [1, 1.189, 1.498].forEach((ratio) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(track.freq * ratio, time);
      const subGain = ctx.createGain();
      subGain.gain.setValueAtTime(track.volume * 0.14, time);
      subGain.gain.exponentialRampToValueAtTime(0.001, time + 0.9);
      osc.connect(subGain);
      subGain.connect(gain);
      osc.start(time);
      osc.stop(time + 0.95);
    });
  }
}

export function AudioProductionStudio() {
  const [tracks, setTracks] = useState<TrackDef[]>(DEFAULT_TRACKS);
  const [grid, setGrid] = useState<Record<string, boolean[]>>(() =>
    Object.fromEntries(
      Object.entries(PATTERNS['Cinema Pulse']).map(([k, arr]) => [k, arr.map(Boolean)])
    )
  );
  const [bpm, setBpm] = useState(112);
  const [playing, setPlaying] = useState(false);
  const [step, setStep] = useState(0);
  const [eqLow, setEqLow] = useState(0);
  const [eqMid, setEqMid] = useState(0);
  const [eqHigh, setEqHigh] = useState(2);
  const [masterVol, setMasterVol] = useState(0.8);
  const [barsExport, setBarsExport] = useState(4);
  const [rendering, setRendering] = useState(false);
  const [recordingMic, setRecordingMic] = useState(false);
  const [voiceUrl, setVoiceUrl] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const masterRef = useRef<GainNode | null>(null);
  const eqRefs = useRef<{ low: BiquadFilterNode; mid: BiquadFilterNode; high: BiquadFilterNode } | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const voiceUrlRef = useRef<string | null>(null);
  const gridRef = useRef(grid);
  const tracksRef = useRef(tracks);
  gridRef.current = grid;
  tracksRef.current = tracks;

  const ensureAudioGraph = () => {
    if (!audioCtxRef.current) {
      const ctx = new AudioContext();
      const low = ctx.createBiquadFilter();
      low.type = 'lowshelf';
      low.frequency.value = 200;
      const mid = ctx.createBiquadFilter();
      mid.type = 'peaking';
      mid.frequency.value = 1200;
      const high = ctx.createBiquadFilter();
      high.type = 'highshelf';
      high.frequency.value = 5000;
      const comp = ctx.createDynamicsCompressor();
      const master = ctx.createGain();
      master.gain.value = masterVol;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;

      low.connect(mid);
      mid.connect(high);
      high.connect(comp);
      comp.connect(master);
      master.connect(analyser);
      analyser.connect(ctx.destination);

      audioCtxRef.current = ctx;
      eqRefs.current = { low, mid, high };
      masterRef.current = master;
      analyserRef.current = analyser;
    }
    return audioCtxRef.current;
  };

  useEffect(() => {
    if (eqRefs.current) {
      eqRefs.current.low.gain.value = eqLow;
      eqRefs.current.mid.gain.value = eqMid;
      eqRefs.current.high.gain.value = eqHigh;
    }
    if (masterRef.current) masterRef.current.gain.value = masterVol;
  }, [eqLow, eqMid, eqHigh, masterVol]);

  // Sequencer timer
  useEffect(() => {
    if (!playing) return;
    const ctx = ensureAudioGraph();
    if (ctx.state === 'suspended') void ctx.resume();
    let idx = step;
    const stepMs = (60 / bpm / 4) * 1000;
    const timer = window.setInterval(() => {
      const now = ctx.currentTime + 0.01;
      tracksRef.current.forEach((tr) => {
        if (gridRef.current[tr.id]?.[idx]) {
          triggerSynthVoice(ctx, eqRefs.current!.low, tr, now, idx);
        }
      });
      setStep(idx);
      idx = (idx + 1) % 16;
    }, stepMs);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, bpm]);

  // Live spectrum visualizer
  useEffect(() => {
    let raf = 0;
    const data = new Uint8Array(64);
    const draw = () => {
      const c = canvasRef.current;
      if (c) {
        const ctx = c.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#09090F';
          ctx.fillRect(0, 0, c.width, c.height);
          if (analyserRef.current) {
            analyserRef.current.getByteFrequencyData(data);
            const barW = c.width / data.length;
            for (let i = 0; i < data.length; i++) {
              const h = (data[i] / 255) * (c.height - 6);
              const g = ctx.createLinearGradient(0, c.height, 0, 0);
              g.addColorStop(0, '#7c3aed');
              g.addColorStop(1, '#38bdf8');
              ctx.fillStyle = g;
              ctx.fillRect(i * barW + 1, c.height - h, Math.max(2, barW - 2), h);
            }
          }
        }
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    return () => {
      if (recorderRef.current && recorderRef.current.state !== 'inactive') recorderRef.current.stop();
      if (voiceUrlRef.current) URL.revokeObjectURL(voiceUrlRef.current);
      audioCtxRef.current?.close().catch(() => {});
    };
  }, []);

  const toggleCell = (trackId: string, stepIdx: number) => {
    setGrid((prev) => ({
      ...prev,
      [trackId]: prev[trackId].map((v, i) => (i === stepIdx ? !v : v)),
    }));
  };

  const loadPreset = (name: string) => {
    const p = PATTERNS[name];
    if (!p) return;
    setGrid(Object.fromEntries(Object.entries(p).map(([k, arr]) => [k, arr.map(Boolean)])));
    setStatusMsg(`Loaded "${name}" beat pattern.`);
  };

  const exportWavMaster = async () => {
    setRendering(true);
    setStatusMsg('Rendering 44.1 kHz stereo WAV master...');
    try {
      const sampleRate = 44100;
      const stepSec = 60 / bpm / 4;
      const totalSteps = barsExport * 16;
      const duration = totalSteps * stepSec + 1.0;
      const offline = new OfflineAudioContext(2, Math.ceil(sampleRate * duration), sampleRate);

      const low = offline.createBiquadFilter();
      low.type = 'lowshelf';
      low.frequency.value = 200;
      low.gain.value = eqLow;
      const mid = offline.createBiquadFilter();
      mid.type = 'peaking';
      mid.frequency.value = 1200;
      mid.gain.value = eqMid;
      const high = offline.createBiquadFilter();
      high.type = 'highshelf';
      high.frequency.value = 5000;
      high.gain.value = eqHigh;
      const comp = offline.createDynamicsCompressor();
      const master = offline.createGain();
      master.gain.value = masterVol;

      low.connect(mid);
      mid.connect(high);
      high.connect(comp);
      comp.connect(master);
      master.connect(offline.destination);

      for (let s = 0; s < totalSteps; s++) {
        const local = s % 16;
        const t = s * stepSec;
        tracks.forEach((tr) => {
          if (grid[tr.id]?.[local]) triggerSynthVoice(offline, low, tr, t, local);
        });
      }

      const rendered = await offline.startRendering();
      const wavBlob = encodeAudioBufferToWav(rendered);
      triggerBlobDownload(wavBlob, `vision-beat-${bpm}bpm.wav`);
      setStatusMsg(`Exported ${barsExport}-bar WAV master (${bpm} BPM, 16-bit stereo).`);
    } catch {
      setStatusMsg('WAV master render failed in this browser.');
    } finally {
      setRendering(false);
    }
  };

  const toggleMicRecord = async () => {
    if (recordingMic) {
      recorderRef.current?.stop();
      setRecordingMic(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find((m) =>
        typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m)
      );
      const rec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      rec.onstop = () => {
        const blob = new Blob(chunks, { type: rec.mimeType || mime || 'audio/webm' });
        if (voiceUrlRef.current) URL.revokeObjectURL(voiceUrlRef.current);
        const u = URL.createObjectURL(blob);
        voiceUrlRef.current = u;
        setVoiceUrl(u);
        stream.getTracks().forEach((t) => t.stop());
        setStatusMsg('Voiceover take recorded and ready to download.');
      };
      recorderRef.current = rec;
      rec.start();
      setRecordingMic(true);
    } catch {
      setStatusMsg('Microphone permission denied or unavailable.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-white">Audio Production & Beat Maker Studio</h2>
          <p className="text-xs text-[#A1A8C0]">
            6-track Web Audio sequencer · 3-band EQ & compressor · Live voiceover recorder · Real 44.1 kHz WAV mastering
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={barsExport}
            onChange={(e) => setBarsExport(Number(e.target.value))}
            className="rounded-lg border border-white/10 bg-[#11131E] px-2.5 py-2 text-xs text-white outline-none"
          >
            <option value={2}>2 Bars</option>
            <option value={4}>4 Bars</option>
            <option value={8}>8 Bars</option>
          </select>
          <button
            type="button"
            disabled={rendering}
            onClick={() => void exportWavMaster()}
            className="vision-gradient-btn inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-white whitespace-nowrap disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            {rendering ? 'Mastering...' : 'Export WAV'}
          </button>
        </div>
      </div>

      {/* Transport & Presets */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-white/[0.08] bg-[#11131E] p-3">
        <button
          type="button"
          onClick={() => setPlaying((p) => !p)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white"
        >
          {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          {playing ? 'Stop' : 'Play'}
        </button>
        <div className="flex items-center gap-2 text-xs text-[#A1A8C0]">
          <span className="font-mono tabular-nums text-white">{bpm} BPM</span>
          <input type="range" min={70} max={170} value={bpm} onChange={(e) => setBpm(Number(e.target.value))} className="w-24 accent-violet-500" />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {Object.keys(PATTERNS).map((name) => (
            <button key={name} type="button" onClick={() => loadPreset(name)} className="rounded-lg border border-white/10 bg-[#0B0D16] px-3 py-1.5 text-xs text-[#CBD5E1] hover:text-white">
              {name}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => void toggleMicRecord()}
          className={`ml-auto inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
            recordingMic ? 'bg-rose-600 text-white' : 'border border-white/10 bg-[#0B0D16] text-white'
          }`}
        >
          {recordingMic ? <Square className="h-3 w-3" /> : <Mic className="h-3.5 w-3.5 text-sky-300" />}
          {recordingMic ? 'Stop Take' : 'Record Voiceover'}
        </button>
      </div>

      {statusMsg && <p className="text-xs text-sky-300">{statusMsg}</p>}

      {voiceUrl && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#11131E] p-3">
          <audio controls src={voiceUrl} className="h-9 flex-1 min-w-[200px]" />
          <a href={voiceUrl} download="vision-voiceover.webm" className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-2 text-xs font-medium text-white">
            <Download className="h-3.5 w-3.5" />
            Save Take
          </a>
        </div>
      )}

      {/* Spectrum Visualizer */}
      <canvas ref={canvasRef} width={720} height={84} className="h-20 w-full rounded-xl border border-white/[0.08] bg-[#09090F]" />

      {/* 16-Step Multi-track Sequencer */}
      <div className="overflow-x-auto rounded-2xl border border-white/[0.08] bg-[#11131E] p-4 vision-subtle-scroll">
        <div className="min-w-[680px] space-y-2.5">
          {tracks.map((tr) => (
            <div key={tr.id} className="grid grid-cols-[180px_1fr] items-center gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setTracks((prev) => prev.map((t) => (t.id === tr.id ? { ...t, muted: !t.muted } : t)))
                  }
                  className={`rounded p-1 ${tr.muted ? 'text-rose-400' : 'text-[#A1A8C0] hover:text-white'}`}
                  title={tr.muted ? 'Unmute' : 'Mute'}
                >
                  {tr.muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                </button>
                <span className="w-20 truncate text-xs font-medium text-white">{tr.name}</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={tr.volume}
                  onChange={(e) =>
                    setTracks((prev) => prev.map((t) => (t.id === tr.id ? { ...t, volume: Number(e.target.value) } : t)))
                  }
                  className="w-16 accent-violet-500"
                />
              </div>
              <div className="grid grid-cols-16 gap-1">
                {Array.from({ length: 16 }).map((_, idx) => {
                  const on = Boolean(grid[tr.id]?.[idx]);
                  const activePlay = playing && step === idx;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => toggleCell(tr.id, idx)}
                      aria-label={`${tr.name} step ${idx + 1}`}
                      className={`h-8 rounded-md border transition ${
                        idx % 4 === 0 ? 'border-white/20' : 'border-white/[0.06]'
                      } ${activePlay ? 'ring-1 ring-sky-300' : ''}`}
                      style={{
                        backgroundColor: on ? tr.color : idx % 4 === 0 ? '#181c2e' : '#0d101b',
                        opacity: tr.muted ? 0.4 : 1,
                      }}
                    />
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Master EQ & Limiter Rack */}
      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-white/[0.08] bg-[#11131E] p-4 sm:grid-cols-4">
        <div className="flex items-center gap-2 text-xs font-medium text-white sm:col-span-4">
          <Sliders className="h-3.5 w-3.5 text-violet-300" />
          Master Bus EQ & Dynamics
        </div>
        {([
          { label: 'Low Shelf (200 Hz)', val: eqLow, set: setEqLow, min: -12, max: 12 },
          { label: 'Mid Peak (1.2 kHz)', val: eqMid, set: setEqMid, min: -12, max: 12 },
          { label: 'High Air (5 kHz)', val: eqHigh, set: setEqHigh, min: -12, max: 12 },
        ]).map((b) => (
          <label key={b.label} className="space-y-1 text-xs">
            <div className="flex justify-between text-[#A1A8C0]">
              <span>{b.label}</span>
              <span className="font-mono tabular-nums text-white">{b.val > 0 ? `+${b.val}` : b.val} dB</span>
            </div>
            <input type="range" min={b.min} max={b.max} value={b.val} onChange={(e) => b.set(Number(e.target.value))} className="w-full accent-violet-500" />
          </label>
        ))}
        <label className="space-y-1 text-xs">
          <div className="flex justify-between text-[#A1A8C0]">
            <span>Master Gain</span>
            <span className="font-mono tabular-nums text-white">{Math.round(masterVol * 100)}%</span>
          </div>
          <input type="range" min={0} max={100} value={Math.round(masterVol * 100)} onChange={(e) => setMasterVol(Number(e.target.value) / 100)} className="w-full accent-sky-400" />
        </label>
      </div>
    </div>
  );
}

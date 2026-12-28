import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Loader2,
  Mic,
  Play,
  ShieldCheck,
  Square,
  Upload,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { listVoiceConsents, recordVoiceConsent } from '../lib/firebaseStore';
import { VoiceConsentRecord } from '../types/studio';

const VOICE_EFFECTS = [
  { id: 'clean', label: 'Studio Clean', rate: 1.0, filterFreq: 8000, gain: 1.0 },
  { id: 'deep', label: 'Deep Cinema', rate: 0.78, filterFreq: 2400, gain: 1.2 },
  { id: 'bright', label: 'Chipmunk / Bright', rate: 1.38, filterFreq: 9000, gain: 1.0 },
  { id: 'radio', label: 'Vintage Radio', rate: 1.0, filterFreq: 1800, gain: 1.35 },
  { id: 'echo', label: 'Arena Echo', rate: 0.96, filterFreq: 4800, gain: 1.0 },
];

export function VoiceChangerStudio({ mode }: { mode: 'voice-changer' | 'voice-cloning' }) {
  const { user } = useAuth();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const mediaRecRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [effect, setEffect] = useState('deep');
  const [processing, setProcessing] = useState(false);
  const [processedUrl, setProcessedUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Voice cloning consent registry
  const [voiceLabel, setVoiceLabel] = useState('');
  const [consentChecked, setConsentChecked] = useState(false);
  const [savingConsent, setSavingConsent] = useState(false);
  const [consents, setConsents] = useState<VoiceConsentRecord[]>([]);
  const [consentNotice, setConsentNotice] = useState<string | null>(null);

  useEffect(() => {
    if (mode === 'voice-cloning' && user) {
      listVoiceConsents(user.uid).then(setConsents).catch(() => {});
    }
  }, [mode, user]);

  const startRecording = async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.onstop = () => {
        const mime = rec.mimeType || 'audio/webm';
        const ext = mime.includes('mp4') ? 'm4a' : mime.includes('ogg') ? 'ogg' : 'webm';
        const blob = new Blob(chunksRef.current, { type: mime });
        if (sourceUrl) URL.revokeObjectURL(sourceUrl);
        setSourceUrl(URL.createObjectURL(blob));
        setAudioFile(new File([blob], `mic-recording.${ext}`, { type: mime }));
        stream.getTracks().forEach((t) => t.stop());
      };
      rec.start();
      mediaRecRef.current = rec;
      setRecording(true);
    } catch {
      setError('Microphone permission was denied or is unavailable in this browser.');
    }
  };

  const stopRecording = () => {
    mediaRecRef.current?.stop();
    setRecording(false);
  };

  useEffect(() => {
    return () => {
      if (sourceUrl) URL.revokeObjectURL(sourceUrl);
      if (processedUrl) URL.revokeObjectURL(processedUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleFileUpload = (file: File | null) => {
    if (!file) return;
    if (sourceUrl) URL.revokeObjectURL(sourceUrl);
    setAudioFile(file);
    setSourceUrl(URL.createObjectURL(file));
    setProcessedUrl(null);
    if (fileRef.current) fileRef.current.value = '';
  };

  const handleProcessVoice = async () => {
    if (!audioFile) {
      setError('Upload or record an audio sample first.');
      return;
    }
    setProcessing(true);
    setError(null);
    try {
      const preset = VOICE_EFFECTS.find((e) => e.id === effect) || VOICE_EFFECTS[0];
      const arrayBuf = await audioFile.arrayBuffer();
      const ctx = new AudioContext();
      const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
      const newLength = Math.ceil((decoded.length / preset.rate) + (effect === 'echo' ? decoded.sampleRate * 0.6 : 0));
      const offline = new OfflineAudioContext(1, newLength, decoded.sampleRate);

      const src = offline.createBufferSource();
      src.buffer = decoded;
      src.playbackRate.value = preset.rate;

      const filter = offline.createBiquadFilter();
      filter.type = effect === 'radio' ? 'bandpass' : 'lowpass';
      filter.frequency.value = preset.filterFreq;

      const gain = offline.createGain();
      gain.gain.value = preset.gain;

      src.connect(filter);
      filter.connect(gain);
      gain.connect(offline.destination);

      if (effect === 'echo') {
        const delay = offline.createDelay();
        delay.delayTime.value = 0.24;
        const fb = offline.createGain();
        fb.gain.value = 0.36;
        gain.connect(delay);
        delay.connect(fb);
        fb.connect(delay);
        delay.connect(offline.destination);
      }

      src.start(0);
      const rendered = await offline.startRendering();
      const wavBlob = audioBufferToWav(rendered);
      if (processedUrl) URL.revokeObjectURL(processedUrl);
      setProcessedUrl(URL.createObjectURL(wavBlob));
      await ctx.close();
    } catch {
      setError('Could not process this audio format. Try a standard WAV or MP3 file.');
    } finally {
      setProcessing(false);
    }
  };

  const handleSaveConsent = async () => {
    if (!user) {
      setError('Sign in with Google to save voice consent records.');
      return;
    }
    if (!voiceLabel.trim() || !consentChecked) {
      setError('Provide a voice label and confirm explicit permission.');
      return;
    }
    setSavingConsent(true);
    setError(null);
    try {
      const statement = `I confirm I own the rights or have explicit written permission to create a synthetic voice profile named "${voiceLabel.trim()}".`;
      const rec = await recordVoiceConsent(user.uid, voiceLabel.trim(), statement);
      setConsents((prev) => [rec, ...prev]);
      setVoiceLabel('');
      setConsentChecked(false);
      setConsentNotice('Permission consent logged securely in your account.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save consent record.');
    } finally {
      setSavingConsent(false);
    }
  };

  if (mode === 'voice-cloning') {
    return (
      <div className="space-y-6">
        <div className="rounded-xl border border-indigo-400/25 bg-indigo-500/[0.08] p-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-indigo-300" />
            <div>
              <p className="text-sm font-semibold text-white">Voice Cloning Synthesis — Coming Soon</p>
              <p className="mt-1 text-xs leading-relaxed text-indigo-100/80">
                Neural voice cloning requires explicit identity verification and a dedicated cloning backend that is not yet active. You can record a sample and log verifiable consent records securely in your account today.
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-white/[0.08] bg-[#11131E] p-6">
            <div className="flex items-center gap-2 text-white">
              <ShieldCheck className="h-5 w-5 text-violet-300" />
              <h3 className="font-display text-lg font-semibold">Register Voice Permission</h3>
            </div>
            <p className="mt-1 text-xs text-[#717994]">
              Every voice cloning workflow in VISION AI STUDIO enforces explicit owner authorization.
            </p>
            <div className="mt-5 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs text-[#A1A8C0]">Voice Profile Label</label>
                <input
                  value={voiceLabel}
                  onChange={(e) => setVoiceLabel(e.target.value)}
                  placeholder="e.g. Alex Studio Narration"
                  className="w-full rounded-lg border border-white/10 bg-[#0B0D16] px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500/60"
                />
              </div>
              <label className="flex items-start gap-3 rounded-xl border border-white/10 bg-[#0B0D16] p-3.5 text-xs text-[#CBD5E1]">
                <input
                  type="checkbox"
                  checked={consentChecked}
                  onChange={(e) => setConsentChecked(e.target.checked)}
                  className="mt-0.5 accent-violet-500"
                />
                <span>
                  I confirm that this voice sample is my own voice or that I hold explicit permission from the speaker for future synthesis.
                </span>
              </label>
              {error && <p className="text-xs text-rose-300">{error}</p>}
              {consentNotice && (
                <p className="flex items-center gap-1.5 text-xs text-emerald-300">
                  <CheckCircle2 className="h-4 w-4" />
                  {consentNotice}
                </p>
              )}
              <button
                type="button"
                onClick={handleSaveConsent}
                disabled={savingConsent}
                className="vision-gradient-btn inline-flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold text-white"
              >
                {savingConsent && <Loader2 className="h-4 w-4 animate-spin" />}
                Save Permission Record
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-[#11131E] p-6">
            <h3 className="font-display text-lg font-semibold text-white">Logged Consent Records</h3>
            <p className="mt-1 text-xs text-[#717994]">Audit history stored securely under your profile.</p>
            <div className="mt-4 space-y-3">
              {consents.length === 0 ? (
                <p className="rounded-xl border border-white/[0.06] bg-[#0B0D16] p-6 text-center text-xs text-[#717994]">
                  No consent records registered yet.
                </p>
              ) : (
                consents.map((item) => (
                  <div key={item.id} className="rounded-xl border border-white/[0.08] bg-[#0B0D16] p-3.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-white">{item.voiceLabel}</span>
                      <span className="text-emerald-300">Consent logged</span>
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-[#717994]">{item.consentStatement}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-white/[0.08] bg-[#11131E] p-6">
      <h3 className="font-display text-xl font-semibold text-white">Real-Time Voice Changer</h3>
      <p className="mt-1 text-xs text-[#A1A8C0]">
        Upload or record audio and apply Web Audio DSP presets directly in your browser. Export as crisp WAV.
      </p>

      <input
        ref={fileRef}
        type="file"
        accept="audio/*"
        onChange={(e) => handleFileUpload(e.target.files?.[0] || null)}
        className="hidden"
      />

      <div className="mt-5 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-xs font-medium text-white hover:bg-white/[0.08]"
        >
          <Upload className="h-4 w-4" />
          Upload Audio
        </button>
        {!recording ? (
          <button
            type="button"
            onClick={startRecording}
            className="inline-flex items-center gap-2 rounded-xl border border-violet-400/30 bg-violet-500/15 px-4 py-2.5 text-xs font-medium text-violet-100 hover:bg-violet-500/25"
          >
            <Mic className="h-4 w-4" />
            Record Mic
          </button>
        ) : (
          <button
            type="button"
            onClick={stopRecording}
            className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-medium text-white hover:bg-rose-500"
          >
            <Square className="h-3.5 w-3.5" />
            Stop Recording
          </button>
        )}
      </div>

      {sourceUrl && (
        <div className="mt-5 rounded-xl border border-white/[0.08] bg-[#0B0D16] p-4">
          <p className="mb-2 text-xs text-[#A1A8C0]">Original Sample ({audioFile?.name})</p>
          <audio controls src={sourceUrl} className="w-full" />
        </div>
      )}

      <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
        {VOICE_EFFECTS.map((ef) => (
          <button
            key={ef.id}
            type="button"
            onClick={() => setEffect(ef.id)}
            className={`rounded-xl border px-3 py-2.5 text-xs font-medium transition ${
              effect === ef.id
                ? 'border-violet-400/60 bg-violet-500/20 text-white'
                : 'border-white/10 bg-[#0B0D16] text-[#A1A8C0] hover:text-white'
            }`}
          >
            {ef.label}
          </button>
        ))}
      </div>

      {error && <p className="mt-4 text-xs text-rose-300">{error}</p>}

      <button
        type="button"
        onClick={handleProcessVoice}
        disabled={processing || !audioFile}
        className="vision-gradient-btn mt-5 inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
      >
        {processing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
        Apply Voice Preset
      </button>

      {processedUrl && (
        <div className="mt-6 rounded-xl border border-violet-400/25 bg-[#0B0D16] p-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-white">Processed Output (WAV)</span>
            <a
              href={processedUrl}
              download={`vision-voice-${effect}.wav`}
              className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-violet-500"
            >
              <Download className="h-3.5 w-3.5" />
              Download WAV
            </a>
          </div>
          <audio controls src={processedUrl} className="w-full" />
        </div>
      )}
    </div>
  );
}

function audioBufferToWav(buffer: AudioBuffer): Blob {
  const numOfChan = buffer.numberOfChannels;
  const length = buffer.length * numOfChan * 2 + 44;
  const out = new ArrayBuffer(length);
  const view = new DataView(out);
  const channels: Float32Array[] = [];
  let offset = 0;
  let pos = 0;

  const setUint16 = (data: number) => {
    view.setUint16(pos, data, true);
    pos += 2;
  };
  const setUint32 = (data: number) => {
    view.setUint32(pos, data, true);
    pos += 4;
  };

  setUint32(0x46464952);
  setUint32(length - 8);
  setUint32(0x45564157);
  setUint32(0x20746d66);
  setUint32(16);
  setUint16(1);
  setUint16(numOfChan);
  setUint32(buffer.sampleRate);
  setUint32(buffer.sampleRate * 2 * numOfChan);
  setUint16(numOfChan * 2);
  setUint16(16);
  setUint32(0x61746164);
  setUint32(length - pos - 4);

  for (let i = 0; i < numOfChan; i += 1) channels.push(buffer.getChannelData(i));
  while (pos < length) {
    for (let i = 0; i < numOfChan; i += 1) {
      let sample = Math.max(-1, Math.min(1, channels[i][offset] || 0));
      sample = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
      view.setInt16(pos, sample, true);
      pos += 2;
    }
    offset += 1;
  }
  return new Blob([out], { type: 'audio/wav' });
}

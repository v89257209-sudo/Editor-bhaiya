import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  FileText,
  Mic,
  MicOff,
  PhoneOff,
  RefreshCw,
  RotateCcw,
  Square,
  Volume2,
  WifiOff,
  X,
} from 'lucide-react';
import {
  base64ToAudioBlobUrl,
  GEMINI_VOICE_OPTIONS,
  getSpeechRecognitionCtor,
  pickSupportedRecorderMime,
  SpeechRecognitionLike,
  VOICE_LANGUAGES,
} from '../lib/voiceUtils';

export type LiveVoicePhase = 'idle' | 'listening' | 'thinking' | 'speaking' | 'muted' | 'error';

export interface LiveTranscriptItem {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: number;
  voiceLabel?: string;
}

export interface LiveVoiceRequestResult {
  replyText: string;
  spokenText: string;
  commandsCount?: number;
}

interface LiveVoiceOverlayProps {
  open: boolean;
  onClose: () => void;
  languageCode: string;
  onLanguageChange: (code: string) => void;
  transcript: LiveTranscriptItem[];
  onSendTurn: (spokenText: string) => Promise<LiveVoiceRequestResult>;
}

const WAVE_BAR_COUNT = 18;
const UNCLEAR_HI = 'माफ कीजिए, आपकी बात समझ नहीं आई। एक बार फिर बोलिए।';

export function LiveVoiceOverlay({
  open,
  onClose,
  languageCode,
  onLanguageChange,
  transcript,
  onSendTurn,
}: LiveVoiceOverlayProps) {
  const [phase, setPhase] = useState<LiveVoicePhase>('idle');
  const [muted, setMuted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [engine, setEngine] = useState<'instant' | 'gemini'>('instant');
  const [voiceId, setVoiceId] = useState<'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr'>('Kore');
  const [showTranscript, setShowTranscript] = useState(false);
  const [liveCaption, setLiveCaption] = useState('');
  const [statusError, setStatusError] = useState('');
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [bars, setBars] = useState<number[]>(() => Array(WAVE_BAR_COUNT).fill(0.18));
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [recordingCloud, setRecordingCloud] = useState(false);

  const activeLang = VOICE_LANGUAGES.find((l) => l.code === languageCode) || VOICE_LANGUAGES[0];

  const openRef = useRef(open);
  const mutedRef = useRef(muted);
  const pausedRef = useRef(paused);
  const phaseRef = useRef<LiveVoicePhase>(phase);
  const engineRef = useRef(engine);
  const voiceIdRef = useRef(voiceId);
  const langRef = useRef(activeLang);
  openRef.current = open;
  mutedRef.current = muted;
  pausedRef.current = paused;
  phaseRef.current = phase;
  engineRef.current = engine;
  voiceIdRef.current = voiceId;
  langRef.current = activeLang;

  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const cloudRecRef = useRef<MediaRecorder | null>(null);
  const cloudChunksRef = useRef<Blob[]>([]);
  const resumeTimerRef = useRef<number | null>(null);
  const speakSafetyTimerRef = useRef<number | null>(null);
  const manualStopRecRef = useRef(false);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);
  const lastSpokenRef = useRef<string>('');
  const lastAnswerSpokenRef = useRef<string>('');
  const startListeningRef = useRef<() => void>(() => {});
  const processTurnRef = useRef<(text: string) => void>(() => {});

  // Track online/offline status honestly
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => {
      setIsOnline(false);
      setStatusError('Internet connection lost. Reconnect to continue live voice conversation.');
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    if (showTranscript) {
      transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [transcript, showTranscript]);

  const stopWaveformMonitor = () => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    analyserRef.current = null;
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
  };

  const stopSpeechOutput = () => {
    if (speakSafetyTimerRef.current !== null) {
      window.clearTimeout(speakSafetyTimerRef.current);
      speakSafetyTimerRef.current = null;
    }
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    } catch {
      // ignore
    }
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
  };

  const stopAllInput = () => {
    manualStopRecRef.current = true;
    if (resumeTimerRef.current !== null) {
      window.clearTimeout(resumeTimerRef.current);
      resumeTimerRef.current = null;
    }
    try {
      recRef.current?.abort();
    } catch {
      // ignore
    }
    recRef.current = null;
    if (cloudRecRef.current && cloudRecRef.current.state !== 'inactive') {
      try {
        cloudRecRef.current.stop();
      } catch {
        // ignore
      }
    }
    cloudRecRef.current = null;
    setRecordingCloud(false);
    stopWaveformMonitor();
  };

  const endConversation = () => {
    stopAllInput();
    stopSpeechOutput();
    setPhase('idle');
    setLiveCaption('');
    setStatusError('');
    setBars(Array(WAVE_BAR_COUNT).fill(0.18));
    onClose();
  };

  // Start lightweight real-mic waveform meter on desktop while listening (skip on mobile to prevent Android Chrome mic conflicts with SpeechRecognition)
  const startWaveformMonitor = async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) return;
    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');
    if (isMobile) return;
    try {
      stopWaveformMonitor();
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!openRef.current || mutedRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      mediaStreamRef.current = stream;
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.72;
      src.connect(analyser);
      analyserRef.current = analyser;

      const data = new Uint8Array(analyser.frequencyBinCount);
      let lastTick = 0;
      const loop = (now: number) => {
        if (!openRef.current || !analyserRef.current) return;
        // ~20 fps throttle keeps Android battery & CPU cool
        if (now - lastTick >= 50) {
          lastTick = now;
          analyser.getByteFrequencyData(data);
          const nextBars = Array.from({ length: WAVE_BAR_COUNT }, (_, i) => {
            const idx = Math.floor((i / WAVE_BAR_COUNT) * Math.min(data.length, 20));
            const val = (data[idx] || 0) / 255;
            return Math.max(0.14, Math.min(1, val * 1.35 + 0.1));
          });
          setBars(nextBars);
        }
        rafRef.current = window.requestAnimationFrame(loop);
      };
      rafRef.current = window.requestAnimationFrame(loop);
    } catch {
      // If browser blocks concurrent mic getUserMedia during SpeechRecognition, fall back cleanly to animated pulse
    }
  };

  // Smooth synthetic waveform while speaking, thinking, or listening without a hardware analyser
  useEffect(() => {
    if (phase !== 'speaking' && phase !== 'thinking' && phase !== 'listening') {
      setBars(Array(WAVE_BAR_COUNT).fill(0.16));
      return;
    }
    const interval = window.setInterval(() => {
      if (phase === 'listening' && analyserRef.current) return;
      setBars(
        Array.from({ length: WAVE_BAR_COUNT }, (_, i) => {
          const centerWeight = 1 - Math.abs(i - (WAVE_BAR_COUNT - 1) / 2) / (WAVE_BAR_COUNT / 2);
          const amp =
            phase === 'speaking'
              ? 0.35 + Math.random() * 0.65
              : phase === 'listening'
              ? 0.24 + Math.random() * 0.48
              : 0.18 + Math.random() * 0.25;
          return Math.max(0.16, amp * (0.45 + 0.55 * centerWeight));
        })
      );
    }, 95);
    return () => window.clearInterval(interval);
  }, [phase]);

  const scheduleResumeListening = () => {
    if (!openRef.current || mutedRef.current || pausedRef.current) return;
    if (resumeTimerRef.current !== null) window.clearTimeout(resumeTimerRef.current);
    resumeTimerRef.current = window.setTimeout(() => {
      if (openRef.current && !mutedRef.current && !pausedRef.current) {
        startListeningRef.current();
      }
    }, 320);
  };

  const speakInstant = (text: string) => {
    stopSpeechOutput();
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setPhase('idle');
      setStatusError('Browser voice playback is unavailable. Switch to Gemini HD voice.');
      return;
    }
    const clean = text.replace(/[*_`#>-]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (!clean) {
      scheduleResumeListening();
      return;
    }
    try {
      const utter = new SpeechSynthesisUtterance(clean);
      const locale = langRef.current.speechLocale;
      const hasDevanagari = /[\u0900-\u097F]/.test(clean);
      utter.lang = hasDevanagari ? 'hi-IN' : locale;
      utter.rate = hasDevanagari || langRef.current.assistantLang === 'hi' ? 0.98 : 1.03;
      const voices = window.speechSynthesis.getVoices();
      const targetPrefix = hasDevanagari ? 'hi' : locale.slice(0, 2).toLowerCase();
      const match =
        voices.find((v) => v.lang.toLowerCase() === (hasDevanagari ? 'hi-in' : locale.toLowerCase())) ||
        voices.find((v) => v.lang.toLowerCase().startsWith(targetPrefix)) ||
        voices.find((v) => v.lang.toLowerCase().includes('in'));
      if (match) utter.voice = match;
      utter.onend = () => {
        if (speakSafetyTimerRef.current !== null) {
          window.clearTimeout(speakSafetyTimerRef.current);
          speakSafetyTimerRef.current = null;
        }
        if (!openRef.current) return;
        setPhase(mutedRef.current ? 'muted' : 'idle');
        scheduleResumeListening();
      };
      utter.onerror = () => {
        if (speakSafetyTimerRef.current !== null) {
          window.clearTimeout(speakSafetyTimerRef.current);
          speakSafetyTimerRef.current = null;
        }
        if (!openRef.current) return;
        setPhase(mutedRef.current ? 'muted' : 'idle');
        scheduleResumeListening();
      };
      setPhase('speaking');
      window.speechSynthesis.speak(utter);
      // Safety fallback in case mobile browser drops utter.onend
      const estMs = Math.max(5000, Math.min(35000, clean.length * 115));
      speakSafetyTimerRef.current = window.setTimeout(() => {
        if (openRef.current && phaseRef.current === 'speaking') {
          setPhase(mutedRef.current ? 'muted' : 'idle');
          scheduleResumeListening();
        }
      }, estMs);
    } catch {
      setPhase('error');
      setStatusError('Could not start browser speech playback.');
    }
  };

  const speakGeminiHd = async (text: string) => {
    stopSpeechOutput();
    const clean = text.replace(/[*_`#>-]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 900);
    if (!clean) {
      scheduleResumeListening();
      return;
    }
    const ctrl = new AbortController();
    const timeoutId = window.setTimeout(() => ctrl.abort(), 16000);
    try {
      const hasDevanagari = /[\u0900-\u097F]/.test(clean);
      const res = await fetch('/api/ai/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: ctrl.signal,
        body: JSON.stringify({
          text: clean,
          voice: voiceIdRef.current,
          language: hasDevanagari ? 'hi-IN' : langRef.current.speechLocale,
          style: 'Warm, natural, human-like conversational AI companion',
          mode: 'single',
        }),
      });
      window.clearTimeout(timeoutId);
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.audioBase64) {
        throw new Error(json.error || 'Gemini HD voice is temporarily unavailable.');
      }
      if (!openRef.current) return;
      const url = base64ToAudioBlobUrl(json.audioBase64, json.mimeType || 'audio/wav');
      audioUrlRef.current = url;
      const audio = new Audio(url);
      audioRef.current = audio;
      audio.onended = () => {
        stopSpeechOutput();
        if (!openRef.current) return;
        setPhase(mutedRef.current ? 'muted' : 'idle');
        scheduleResumeListening();
      };
      audio.onerror = () => {
        stopSpeechOutput();
        if (!openRef.current) return;
        setStatusError('Audio playback failed. Switched back to Instant voice.');
        speakInstant(clean);
      };
      setPhase('speaking');
      await audio.play();
    } catch (err) {
      window.clearTimeout(timeoutId);
      if (!openRef.current) return;
      setStatusError(`${err instanceof Error ? err.message : 'HD Voice failed.'} Falling back to Instant voice.`);
      speakInstant(clean);
    }
  };

  const speakCurrentResponse = (text: string) => {
    lastAnswerSpokenRef.current = text;
    if (engineRef.current === 'gemini') {
      void speakGeminiHd(text);
    } else {
      speakInstant(text);
    }
  };

  processTurnRef.current = async (spokenText: string) => {
    const clean = spokenText.trim();
    if (!openRef.current) return;
    if (!clean) {
      setLiveCaption(UNCLEAR_HI);
      speakCurrentResponse(UNCLEAR_HI);
      return;
    }
    lastSpokenRef.current = clean;
    stopAllInput();
    stopSpeechOutput();
    setStatusError('');
    setLiveCaption(clean);
    setPhase('thinking');

    if (!navigator.onLine) {
      setPhase('error');
      const offlineMsg = 'Internet connection lost. Reconnect and tap Retry.';
      setStatusError(offlineMsg);
      speakInstant(offlineMsg);
      return;
    }

    try {
      const result = await onSendTurn(clean);
      if (!openRef.current) return;
      const toSpeak = result.spokenText || result.replyText || UNCLEAR_HI;
      setLiveCaption(result.replyText || toSpeak);
      speakCurrentResponse(toSpeak);
    } catch (err) {
      if (!openRef.current) return;
      setPhase('error');
      const errMsg = err instanceof Error ? err.message : 'Voice response failed. Tap Retry to try again.';
      setStatusError(errMsg);
    }
  };

  const startCloudTurn = async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setPhase('error');
      setStatusError('Microphone recording is not supported in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      const mimeType = pickSupportedRecorderMime();
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      cloudChunksRef.current = [];
      cloudRecRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) cloudChunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        const blob = new Blob(cloudChunksRef.current, { type: mimeType || 'audio/webm' });
        cloudChunksRef.current = [];
        stopWaveformMonitor();
        setRecordingCloud(false);
        if (!openRef.current || blob.size < 400) {
          setPhase(mutedRef.current ? 'muted' : 'idle');
          return;
        }
        setPhase('thinking');
        setLiveCaption('Transcribing your voice...');
        try {
          const base64 = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => {
              const s = String(reader.result || '');
              const i = s.indexOf(',');
              resolve(i >= 0 ? s.slice(i + 1) : s);
            };
            reader.onerror = () => reject(new Error('Could not read audio clip.'));
            reader.readAsDataURL(blob);
          });
          const ctrl = new AbortController();
          const timeoutId = window.setTimeout(() => ctrl.abort(), 20000);
          try {
            const res = await fetch('/api/ai/transcribe', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              signal: ctrl.signal,
              body: JSON.stringify({
                audioBase64: base64,
                mimeType: blob.type || 'audio/webm',
                prompt: `Transcribe in ${langRef.current.label}. Return only spoken text.`,
              }),
            });
            const json = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(json.error || 'Could not transcribe audio.');
            const text = String(json.transcript || '').trim();
            if (!text) throw new Error('No clear speech detected.');
            void processTurnRef.current(text);
          } finally {
            window.clearTimeout(timeoutId);
          }
        } catch (err) {
          setPhase('error');
          const isAbort = (err as { name?: string })?.name === 'AbortError';
          setStatusError(
            isAbort
              ? 'Transcription timed out. Please try speaking again.'
              : err instanceof Error
              ? err.message
              : 'Cloud transcription failed.'
          );
        }
      };

      setRecordingCloud(true);
      setPhase('listening');
      setLiveCaption(`Recording (${langRef.current.short})... tap orb when done speaking`);
      recorder.start();
    } catch (err) {
      stopAllInput();
      setPhase('error');
      const name = (err as { name?: string })?.name || '';
      setStatusError(
        name === 'NotAllowedError'
          ? 'Microphone permission denied. Please enable mic access in browser settings.'
          : 'Could not start microphone.'
      );
    }
  };

  startListeningRef.current = () => {
    if (!openRef.current || mutedRef.current || pausedRef.current) {
      setPhase(mutedRef.current ? 'muted' : 'idle');
      return;
    }
    stopAllInput();
    stopSpeechOutput();
    manualStopRecRef.current = false;
    setStatusError('');

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      void startCloudTurn();
      return;
    }

    try {
      const rec = new Ctor();
      rec.lang = langRef.current.speechLocale;
      rec.interimResults = true;
      rec.continuous = false;
      rec.maxAlternatives = 1;
      let captured = '';
      let sentTurn = false;

      rec.onresult = (ev: any) => {
        let finalChunk = '';
        let interim = '';
        for (let i = ev.resultIndex; i < ev.results.length; i++) {
          const piece = ev.results[i][0]?.transcript || '';
          if (ev.results[i].isFinal) finalChunk += piece;
          else interim += piece;
        }
        captured = `${finalChunk} ${interim}`.trim();
        if (captured) setLiveCaption(captured);
        if (finalChunk.trim() && !sentTurn) {
          sentTurn = true;
          manualStopRecRef.current = true;
          try {
            rec.stop();
          } catch {
            // ignore
          }
          void processTurnRef.current(finalChunk.trim());
        }
      };

      rec.onerror = (ev: any) => {
        const code = ev?.error || '';
        stopWaveformMonitor();
        if (code === 'not-allowed' || code === 'service-not-allowed') {
          manualStopRecRef.current = true;
          setPhase('error');
          setStatusError('Microphone permission blocked. Allow mic access in browser settings and retry.');
        } else if (code === 'network') {
          manualStopRecRef.current = true;
          setPhase('error');
          setStatusError('Network interrupted. Check your connection and tap Retry.');
        } else if (code === 'no-speech') {
          // Keep listening gently in continuous Live Voice Mode
          if (!manualStopRecRef.current && openRef.current && !mutedRef.current && !pausedRef.current) {
            scheduleResumeListening();
          }
        } else if (code !== 'aborted') {
          setPhase('error');
          setStatusError('Voice capture interrupted. Tap Resume or the orb to talk again.');
        }
      };

      rec.onend = () => {
        recRef.current = null;
        stopWaveformMonitor();
        // Auto-continue listening if the browser ended a quiet segment automatically
        if (
          !sentTurn &&
          !manualStopRecRef.current &&
          openRef.current &&
          !mutedRef.current &&
          !pausedRef.current &&
          phaseRef.current === 'listening'
        ) {
          scheduleResumeListening();
        }
      };

      recRef.current = rec;
      setPhase('listening');
      setLiveCaption(`Listening (${langRef.current.short})... speak naturally`);
      rec.start();
      void startWaveformMonitor();
    } catch {
      void startCloudTurn();
    }
  };

  // Handle Android background switching cleanly to prevent mic/audio conflicts
  useEffect(() => {
    const onVis = () => {
      if (document.hidden && openRef.current) {
        stopAllInput();
        stopSpeechOutput();
        setPaused(true);
        setPhase('idle');
        setLiveCaption('Paused in background. Tap Resume to keep talking.');
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-start listening when opened; full cleanup when closed or unmounted
  useEffect(() => {
    if (open) {
      mutedRef.current = false;
      pausedRef.current = false;
      setMuted(false);
      setPaused(false);
      setStatusError('');
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.getVoices();
        } catch {
          // ignore
        }
      }
      startListeningRef.current();
    } else {
      stopAllInput();
      stopSpeechOutput();
      setPhase('idle');
    }
    return () => {
      stopAllInput();
      stopSpeechOutput();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Apply language switch immediately if actively listening
  const prevLangRef = useRef(languageCode);
  useEffect(() => {
    if (prevLangRef.current !== languageCode) {
      prevLangRef.current = languageCode;
      if (openRef.current && !mutedRef.current && !pausedRef.current && phaseRef.current === 'listening') {
        startListeningRef.current();
      }
    }
  }, [languageCode]);

  const handleToggleMute = () => {
    if (mutedRef.current) {
      mutedRef.current = false;
      pausedRef.current = false;
      setMuted(false);
      setPaused(false);
      startListeningRef.current();
    } else {
      mutedRef.current = true;
      setMuted(true);
      stopAllInput();
      setPhase('muted');
      setLiveCaption('Microphone muted. Tap Unmute to keep talking.');
    }
  };

  const handleOrbTap = () => {
    if (phaseRef.current === 'speaking') {
      stopSpeechOutput();
      pausedRef.current = false;
      setPaused(false);
      if (!mutedRef.current) startListeningRef.current();
      else setPhase('muted');
      return;
    }
    if (recordingCloud && cloudRecRef.current && cloudRecRef.current.state !== 'inactive') {
      cloudRecRef.current.stop();
      return;
    }
    if (phaseRef.current === 'listening') {
      pausedRef.current = true;
      setPaused(true);
      stopAllInput();
      setPhase('idle');
      return;
    }
    if (mutedRef.current) {
      mutedRef.current = false;
      setMuted(false);
    }
    pausedRef.current = false;
    setPaused(false);
    startListeningRef.current();
  };

  if (!open) return null;

  const phaseLabel =
    phase === 'listening'
      ? recordingCloud
        ? 'Recording — tap orb to send'
        : 'Listening...'
      : phase === 'thinking'
      ? 'Thinking...'
      : phase === 'speaking'
      ? 'Speaking — tap orb to interrupt'
      : phase === 'muted'
      ? 'Muted'
      : phase === 'error'
      ? 'Voice interrupted'
      : 'Tap orb to talk';

  const latestAssistant = [...transcript].reverse().find((t) => t.role === 'assistant');

  return (
    <div className="fixed inset-0 z-[90] flex flex-col bg-gradient-to-b from-[#070B18] via-[#0B1024] to-[#080A14] text-white">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="flex h-2.5 w-2.5 rounded-full bg-blue-400 shadow-[0_0_10px_#60a5fa] animate-pulse" />
          <div className="min-w-0">
            <p className="truncate font-display text-sm font-bold text-white sm:text-base">
              Live AI Voice Mode
            </p>
            <p className="truncate text-[11px] text-sky-200/80">
              Talk. Create. Experience AI.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {!isOnline && (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-500/15 px-2.5 py-1 text-[10px] font-medium text-amber-200">
              <WifiOff className="h-3 w-3" />
              Offline
            </span>
          )}
          <button
            type="button"
            onClick={() => setShowTranscript((v) => !v)}
            className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition ${
              showTranscript
                ? 'border-sky-400/50 bg-sky-500/20 text-white'
                : 'border-white/15 bg-white/[0.05] text-[#CBD5E1] hover:text-white'
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            Transcript ({transcript.length})
          </button>
          <button
            type="button"
            onClick={endConversation}
            aria-label="Close Live Voice Mode"
            className="rounded-xl p-2 text-[#94A3B8] hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Controls Strip: Language + Voice Engine + AI Voice Choice */}
      <div className="flex flex-wrap items-center justify-center gap-2 border-b border-white/[0.06] bg-black/20 px-3 py-2.5">
        <select
          value={activeLang.code}
          onChange={(e) => onLanguageChange(e.target.value)}
          aria-label="Conversation language"
          className="h-8 rounded-lg border border-white/15 bg-[#11162b] px-2.5 text-xs text-white outline-none focus:border-sky-400"
        >
          {VOICE_LANGUAGES.map((l) => (
            <option key={l.code} value={l.code}>
              {l.label}
            </option>
          ))}
        </select>

        <div className="flex items-center gap-1 rounded-lg border border-white/15 bg-[#11162b] p-0.5">
          <button
            type="button"
            onClick={() => setEngine('instant')}
            className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
              engine === 'instant' ? 'bg-blue-600 text-white' : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            Instant Voice
          </button>
          <button
            type="button"
            onClick={() => setEngine('gemini')}
            className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
              engine === 'gemini' ? 'bg-violet-600 text-white' : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            Gemini HD Voice
          </button>
        </div>

        {engine === 'gemini' && (
          <select
            value={voiceId}
            onChange={(e) => setVoiceId(e.target.value as typeof voiceId)}
            aria-label="Select AI voice"
            className="h-8 rounded-lg border border-violet-400/35 bg-[#15132c] px-2.5 text-xs text-violet-100 outline-none focus:border-violet-400"
          >
            {GEMINI_VOICE_OPTIONS.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name} — {v.tone}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Main Content: Live Orb + Waveform (plus optional side Transcript drawer) */}
      <div className="flex flex-1 min-h-0 flex-col lg:flex-row">
        <div className="flex flex-1 flex-col items-center justify-center px-5 py-6 text-center">
          {/* Glowing Animated Orb */}
          <button
            type="button"
            onClick={handleOrbTap}
            aria-label={phaseLabel}
            className={`relative flex h-44 w-44 items-center justify-center rounded-full transition duration-300 active:scale-95 sm:h-52 sm:w-52 ${
              phase === 'listening'
                ? 'bg-gradient-to-br from-sky-400 via-blue-600 to-indigo-700 shadow-[0_0_70px_rgba(56,189,248,0.55)] ring-4 ring-sky-300/40'
                : phase === 'speaking'
                ? 'bg-gradient-to-br from-blue-500 via-violet-600 to-fuchsia-600 shadow-[0_0_80px_rgba(139,92,246,0.6)] ring-4 ring-violet-300/45 scale-105'
                : phase === 'thinking'
                ? 'bg-gradient-to-br from-indigo-500 via-blue-600 to-sky-500 shadow-[0_0_60px_rgba(99,102,241,0.5)] animate-pulse'
                : phase === 'muted'
                ? 'bg-[#1a1f36] ring-2 ring-white/15'
                : phase === 'error'
                ? 'bg-gradient-to-br from-rose-700/80 to-amber-700/70 ring-2 ring-rose-300/40'
                : 'bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-700 shadow-[0_0_50px_rgba(37,99,235,0.4)] hover:scale-105'
            }`}
          >
            {/* Reactive Waveform Bars inside the blue orb */}
            <div className="flex h-20 items-center justify-center gap-[4px] px-4">
              {bars.slice(0, 12).map((lvl, idx) => (
                <span
                  key={idx}
                  className="w-[5px] rounded-full bg-white/95 transition-[height] duration-75"
                  style={{ height: `${Math.round(lvl * 64)}px` }}
                />
              ))}
            </div>
          </button>

          {/* Status Indicator */}
          <p className="mt-6 font-display text-lg font-bold tracking-tight text-white">
            {phaseLabel}
          </p>

          {/* Live Caption */}
          <p className="mt-2 max-w-lg text-sm leading-relaxed text-[#CBD5E1]">
            {liveCaption || latestAssistant?.text || 'Speak naturally in Hindi, Hinglish, or English — ask any question or give a studio command.'}
          </p>

          {/* Honest Error Banner with Retry */}
          {statusError && (
            <div className="mt-4 flex max-w-md items-center gap-2 rounded-xl border border-amber-400/35 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-100">
              <span className="flex-1 text-left">{statusError}</span>
              {lastSpokenRef.current && (
                <button
                  type="button"
                  onClick={() => void processTurnRef.current(lastSpokenRef.current)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-amber-400/20 px-2.5 py-1 font-semibold text-white hover:bg-amber-400/30"
                >
                  <RefreshCw className="h-3 w-3" />
                  Retry
                </button>
              )}
            </div>
          )}
        </div>

        {/* Text Transcript Panel */}
        {showTranscript && (
          <aside className="flex max-h-[42vh] w-full flex-col border-t border-white/[0.08] bg-[#0a0d1a]/95 lg:max-h-none lg:w-96 lg:border-l lg:border-t-0">
            <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-3">
              <p className="text-xs font-semibold text-white">Live Conversation Transcript</p>
              <button
                type="button"
                onClick={() => setShowTranscript(false)}
                className="text-xs text-[#94A3B8] hover:text-white"
              >
                Hide
              </button>
            </div>
            <div className="flex-1 space-y-2.5 overflow-y-auto p-3.5 vision-subtle-scroll">
              {transcript.length === 0 ? (
                <p className="py-8 text-center text-xs text-[#64748B]">
                  Your live voice transcript will appear here as you speak.
                </p>
              ) : (
                transcript.map((item) => (
                  <div
                    key={item.id}
                    className={`rounded-xl border px-3 py-2.5 text-xs ${
                      item.role === 'user'
                        ? 'ml-6 border-blue-400/30 bg-blue-500/15 text-blue-50'
                        : 'mr-4 border-white/[0.08] bg-[#14182a] text-[#E2E8F0]'
                    }`}
                  >
                    <div className="mb-1 flex items-center justify-between text-[10px] text-[#94A3B8]">
                      <span className="font-semibold text-white/80">
                        {item.role === 'user' ? 'You' : `VISION AI${item.voiceLabel ? ` · ${item.voiceLabel}` : ''}`}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(item.text).catch(() => {});
                          setCopiedId(item.id);
                          window.setTimeout(() => setCopiedId((c) => (c === item.id ? null : c)), 1400);
                        }}
                        className="inline-flex items-center gap-0.5 hover:text-white"
                      >
                        {copiedId === item.id ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                      </button>
                    </div>
                    <p className="leading-relaxed whitespace-pre-wrap">{item.text}</p>
                  </div>
                ))
              )}
              <div ref={transcriptEndRef} />
            </div>
          </aside>
        )}
      </div>

      {/* Bottom Touch-Friendly Call Controls */}
      <div className="flex flex-wrap items-center justify-center gap-3 border-t border-white/[0.08] bg-black/30 px-4 py-4 sm:gap-4 sm:py-5">
        <button
          type="button"
          onClick={handleToggleMute}
          aria-label={muted ? 'Unmute microphone' : 'Mute microphone'}
          className={`flex h-14 w-14 flex-col items-center justify-center gap-0.5 rounded-full border text-[10px] font-medium transition active:scale-95 sm:h-16 sm:w-16 ${
            muted
              ? 'border-amber-300/50 bg-amber-500/20 text-amber-100'
              : 'border-white/20 bg-white/[0.08] text-white hover:bg-white/[0.14]'
          }`}
        >
          {muted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          <span>{muted ? 'Unmute' : 'Mute'}</span>
        </button>

        <button
          type="button"
          disabled={!lastAnswerSpokenRef.current && !latestAssistant?.text}
          onClick={() => {
            const textToRepeat = lastAnswerSpokenRef.current || latestAssistant?.text || '';
            if (textToRepeat) speakCurrentResponse(textToRepeat);
          }}
          aria-label="Repeat last answer"
          className="flex h-14 w-14 flex-col items-center justify-center gap-0.5 rounded-full border border-white/20 bg-white/[0.08] text-[10px] font-medium text-white transition hover:bg-white/[0.14] active:scale-95 disabled:opacity-35 sm:h-16 sm:w-16"
        >
          <RotateCcw className="h-4 w-4" />
          <span>Repeat</span>
        </button>

        {phase === 'speaking' ? (
          <button
            type="button"
            onClick={() => {
              stopSpeechOutput();
              pausedRef.current = false;
              setPaused(false);
              if (!mutedRef.current) startListeningRef.current();
              else setPhase('muted');
            }}
            aria-label="Interrupt AI speaking"
            className="flex h-14 items-center gap-2 rounded-full border border-sky-300/50 bg-blue-600 px-5 text-xs font-semibold text-white shadow-lg shadow-blue-900/50 transition active:scale-95 sm:h-16 sm:px-6"
          >
            <Square className="h-4 w-4 fill-white" />
            <span>Stop</span>
          </button>
        ) : phase === 'listening' ? (
          <button
            type="button"
            onClick={() => {
              pausedRef.current = true;
              setPaused(true);
              stopAllInput();
              setPhase('idle');
              setLiveCaption('Paused. Tap Resume when ready to talk.');
            }}
            aria-label="Pause listening"
            className="flex h-14 items-center gap-2 rounded-full border border-sky-300/50 bg-blue-600 px-5 text-xs font-semibold text-white shadow-lg shadow-blue-900/50 transition active:scale-95 sm:h-16 sm:px-6"
          >
            <Square className="h-3.5 w-3.5 fill-white" />
            <span>Pause</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              pausedRef.current = false;
              setPaused(false);
              if (mutedRef.current) {
                mutedRef.current = false;
                setMuted(false);
              }
              startListeningRef.current();
            }}
            aria-label="Resume live voice"
            className="flex h-14 items-center gap-2 rounded-full border border-sky-300/50 bg-blue-600 px-5 text-xs font-semibold text-white shadow-lg shadow-blue-900/50 transition hover:bg-blue-500 active:scale-95 sm:h-16 sm:px-6"
          >
            <Volume2 className="h-4 w-4" />
            <span>Resume</span>
          </button>
        )}

        <button
          type="button"
          onClick={endConversation}
          aria-label="End live voice conversation"
          className="flex h-14 w-14 flex-col items-center justify-center gap-0.5 rounded-full bg-rose-600 text-[10px] font-semibold text-white shadow-lg shadow-rose-900/60 transition hover:bg-rose-500 active:scale-95 sm:h-16 sm:w-16"
        >
          <PhoneOff className="h-4 w-4" />
          <span>End</span>
        </button>
      </div>
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import { Globe, Loader2, Mic, Send, Square } from 'lucide-react';
import {
  appendDictatedText,
  getSpeechRecognitionCtor,
  pickSupportedRecorderMime,
  SpeechRecognitionLike,
  VOICE_LANGUAGES,
} from '../lib/voiceUtils';

interface VoiceInputBarProps {
  value: string;
  onChange: (next: string) => void;
  onSubmit: (text: string) => void;
  onOpenLiveVoice: () => void;
  languageCode: string;
  onLanguageChange?: (code: string) => void;
  placeholder?: string;
  disabled?: boolean;
  compact?: boolean;
  showLangPicker?: boolean;
  darkGlass?: boolean;
}

/** Animated 5-bar waveform icon matching the iconic blue Live Voice button */
export function LiveVoiceWaveIcon({ active = false }: { active?: boolean }) {
  return (
    <span className="flex items-center justify-center gap-[2.5px] h-5" aria-hidden="true">
      <span className={`w-[2.5px] rounded-full bg-white ${active ? 'h-3 animate-pulse' : 'h-2.5'}`} />
      <span className={`w-[2.5px] rounded-full bg-white ${active ? 'h-5 animate-bounce' : 'h-4'}`} />
      <span className={`w-[2.5px] rounded-full bg-white ${active ? 'h-4 animate-pulse' : 'h-3'}`} />
      <span className={`w-[2.5px] rounded-full bg-white ${active ? 'h-5 animate-bounce [animation-delay:120ms]' : 'h-5'}`} />
      <span className={`w-[2.5px] rounded-full bg-white ${active ? 'h-2.5 animate-pulse' : 'h-2.5'}`} />
    </span>
  );
}

export function VoiceInputBar({
  value,
  onChange,
  onSubmit,
  onOpenLiveVoice,
  languageCode,
  onLanguageChange,
  placeholder = 'Ask anything or tap mic to speak...',
  disabled = false,
  compact = false,
  showLangPicker = true,
  darkGlass = false,
}: VoiceInputBarProps) {
  const [dictating, setDictating] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [dictationMode, setDictationMode] = useState<'speech' | 'cloud' | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const valueRef = useRef(value);
  valueRef.current = value;

  const activeLang = VOICE_LANGUAGES.find((l) => l.code === languageCode) || VOICE_LANGUAGES[0];

  const cleanupMedia = () => {
    try {
      recognitionRef.current?.abort();
    } catch {
      // ignore
    }
    recognitionRef.current = null;
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    recorderRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setDictating(false);
    setDictationMode(null);
    setInterimText('');
  };

  const langMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    return () => {
      cleanupMedia();
    };
  }, []);

  useEffect(() => {
    if (!langMenuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (langMenuRef.current && !langMenuRef.current.contains(e.target as Node)) {
        setLangMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLangMenuOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [langMenuOpen]);

  const stopDictation = () => {
    if (dictationMode === 'cloud' && recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {
        cleanupMedia();
      }
      setDictating(false);
      return;
    }
    cleanupMedia();
  };

  const startCloudFallback = async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setErrorMsg('Voice recording is not supported in this browser. Please type your message.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mimeType = pickSupportedRecorderMime();
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      chunksRef.current = [];
      recorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        const blob = new Blob(chunksRef.current, { type: mimeType || 'audio/webm' });
        chunksRef.current = [];
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        recorderRef.current = null;
        setDictating(false);
        setDictationMode(null);

        if (blob.size < 400) {
          setErrorMsg('Recording was too short. Please try again and speak clearly.');
          return;
        }

        setTranscribing(true);
        try {
          const base64 = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => {
              const res = String(reader.result || '');
              const idx = res.indexOf(',');
              resolve(idx >= 0 ? res.slice(idx + 1) : res);
            };
            reader.onerror = () => reject(new Error('Could not read recorded audio.'));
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
                prompt: `Transcribe clearly in ${activeLang.label} with natural punctuation. Return only the spoken text.`,
              }),
            });
            const json = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(json.error || 'Voice transcription failed.');
            const transcript = String(json.transcript || '').trim();
            if (!transcript) throw new Error('No clear speech was detected.');
            onChange(appendDictatedText(valueRef.current, transcript));
          } finally {
            window.clearTimeout(timeoutId);
          }
        } catch (err) {
          const isAbort = (err as { name?: string })?.name === 'AbortError';
          setErrorMsg(
            isAbort
              ? 'Voice transcription timed out. Please try again.'
              : err instanceof Error
              ? err.message
              : 'Transcription failed. Please try again.'
          );
        } finally {
          setTranscribing(false);
        }
      };

      setDictationMode('cloud');
      setDictating(true);
      recorder.start();
    } catch (err) {
      cleanupMedia();
      const name = (err as { name?: string })?.name || '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setErrorMsg('Microphone permission denied. Allow mic access in browser settings and try again.');
      } else {
        setErrorMsg('Could not access microphone. Check your device settings or type below.');
      }
    }
  };

  const toggleDictation = () => {
    setErrorMsg('');
    if (transcribing) return;
    if (dictating) {
      stopDictation();
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      void startCloudFallback();
      return;
    }

    try {
      const rec = new Ctor();
      rec.lang = activeLang.speechLocale;
      rec.interimResults = true;
      rec.continuous = true;
      rec.maxAlternatives = 1;

      rec.onresult = (event: any) => {
        let finalChunk = '';
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const piece = event.results[i][0]?.transcript || '';
          if (event.results[i].isFinal) {
            finalChunk += piece;
          } else {
            interim += piece;
          }
        }
        if (finalChunk.trim()) {
          onChange(appendDictatedText(valueRef.current, finalChunk));
        }
        setInterimText(interim.trim());
      };

      rec.onerror = (ev: any) => {
        const code = ev?.error || '';
        if (code === 'not-allowed' || code === 'service-not-allowed') {
          setErrorMsg('Microphone permission blocked. Allow mic access in your browser settings.');
        } else if (code === 'network') {
          setErrorMsg('Network interrupted during speech recognition. Check connection or retry.');
        } else if (code === 'no-speech') {
          setErrorMsg('No speech detected. Tap the mic button and speak clearly.');
        } else if (code !== 'aborted') {
          setErrorMsg('Speech recognition encountered an issue. Please try again.');
        }
        cleanupMedia();
      };

      rec.onend = () => {
        recognitionRef.current = null;
        setDictating(false);
        setDictationMode(null);
        setInterimText('');
      };

      recognitionRef.current = rec;
      setDictationMode('speech');
      setDictating(true);
      rec.start();
    } catch {
      void startCloudFallback();
    }
  };

  const handleSend = () => {
    const clean = value.trim();
    if (!clean || disabled) return;
    if (dictating) stopDictation();
    onSubmit(clean);
  };

  const canSend = value.trim().length > 0 && !disabled && !transcribing;

  return (
    <div className="relative w-full space-y-1.5">
      {/* Live recording / transcription status banner */}
      {(dictating || transcribing || errorMsg) && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-3 py-1.5 text-[11px] ${
            errorMsg
              ? 'border-amber-400/30 bg-amber-500/10 text-amber-100'
              : dictating
              ? 'border-rose-400/35 bg-rose-500/10 text-rose-100'
              : 'border-sky-400/30 bg-sky-500/10 text-sky-100'
          }`}
        >
          {dictating && (
            <>
              <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-rose-400" />
              <span className="min-w-0 flex-1 truncate">
                {interimText
                  ? interimText
                  : dictationMode === 'cloud'
                  ? `Recording (${activeLang.short})... tap stop to convert to text`
                  : `Listening (${activeLang.short})... edit text before sending`}
              </span>
              <button
                type="button"
                onClick={stopDictation}
                className="shrink-0 rounded-md bg-rose-500/25 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-rose-500/40"
              >
                Stop
              </button>
            </>
          )}
          {!dictating && transcribing && (
            <>
              <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-sky-300" />
              <span>Converting speech to editable text...</span>
            </>
          )}
          {!dictating && !transcribing && errorMsg && (
            <>
              <span className="flex-1">{errorMsg}</span>
              <button
                type="button"
                onClick={() => setErrorMsg('')}
                className="shrink-0 text-[10px] text-amber-200 hover:text-white"
              >
                Dismiss
              </button>
            </>
          )}
        </div>
      )}

      {/* Main chat input container with BOTH independent voice buttons side-by-side */}
      <div
        className={`flex flex-col rounded-2xl border transition focus-within:border-violet-400/70 ${
          darkGlass
            ? 'border-white/15 bg-[#09090F]/85 backdrop-blur-xl'
            : 'border-white/12 bg-[#131627]'
        } ${compact ? 'px-3 py-2' : 'px-3.5 py-2.5'}`}
      >
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              handleSend();
            }
          }}
          rows={compact ? 1 : 2}
          disabled={disabled}
          placeholder={placeholder}
          aria-label="Message input"
          className={`w-full resize-none bg-transparent text-white placeholder-[#717994] outline-none vision-subtle-scroll ${
            compact ? 'max-h-24 text-xs leading-5' : 'max-h-32 text-sm leading-5'
          }`}
        />

        <div className="mt-2 flex items-center justify-between gap-2">
          {/* Left: Multi-language picker for speech-to-text & AI voice */}
          <div ref={langMenuRef} className="relative flex items-center gap-1.5">
            {showLangPicker && onLanguageChange && (
              <>
                <button
                  type="button"
                  onClick={() => setLangMenuOpen((v) => !v)}
                  className="inline-flex h-8 items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-2.5 text-[11px] font-medium text-[#CBD5E1] transition hover:border-violet-400/40 hover:text-white"
                  aria-label="Select voice language"
                >
                  <Globe className="h-3.5 w-3.5 text-sky-300" />
                  <span>{activeLang.short}</span>
                </button>
                {langMenuOpen && (
                  <div className="absolute bottom-10 left-0 z-50 max-h-60 w-44 overflow-y-auto rounded-xl border border-white/15 bg-[#101322] p-1 shadow-2xl vision-subtle-scroll">
                    {VOICE_LANGUAGES.map((opt) => (
                      <button
                        key={opt.code}
                        type="button"
                        onClick={() => {
                          onLanguageChange(opt.code);
                          setLangMenuOpen(false);
                        }}
                        className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                          opt.code === activeLang.code
                            ? 'bg-violet-600 text-white'
                            : 'text-[#CBD5E1] hover:bg-white/[0.06] hover:text-white'
                        }`}
                      >
                        <span>{opt.label}</span>
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>

          {/* Right: TWO independent buttons matching the ChatGPT-style red-circle design */}
          <div className="flex items-center gap-2 shrink-0">
            {/* BUTTON 1: Smart Voice Input (Speech-to-Text into editable input) */}
            <button
              type="button"
              onClick={toggleDictation}
              disabled={disabled || transcribing}
              aria-label={dictating ? 'Stop voice typing' : 'Start voice typing (Speech-to-Text)'}
              title={dictating ? 'Stop recording' : 'Voice Typing (Editable Text)'}
              className={`relative flex h-10 w-10 items-center justify-center rounded-full border transition active:scale-95 disabled:opacity-40 sm:h-10 sm:w-10 ${
                dictating
                  ? 'border-rose-300 bg-rose-600 text-white shadow-lg shadow-rose-900/60'
                  : 'border-white/15 bg-white/[0.06] text-white hover:border-violet-400/50 hover:bg-white/[0.12]'
              }`}
            >
              {dictating && (
                <span className="absolute inset-0 animate-ping rounded-full bg-rose-500/40" />
              )}
              {transcribing ? (
                <Loader2 className="h-4.5 w-4.5 animate-spin text-sky-300" />
              ) : dictating ? (
                <Square className="relative h-4 w-4 fill-white" />
              ) : (
                <Mic className="h-4.5 w-4.5" />
              )}
            </button>

            {/* BUTTON 2: Live AI Voice Mode (Dedicated Iconic Blue Animated Waveform Button) */}
            <button
              type="button"
              onClick={() => {
                if (dictating) stopDictation();
                onOpenLiveVoice();
              }}
              disabled={disabled}
              aria-label="Open Live AI Voice Mode"
              title="Live AI Voice Mode (Real-Time Conversation)"
              className="group relative flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-[#3B82F6] via-[#2563EB] to-[#1D4ED8] text-white shadow-lg shadow-blue-900/60 ring-1 ring-sky-300/40 transition hover:scale-105 hover:brightness-110 active:scale-95 disabled:opacity-40"
            >
              <LiveVoiceWaveIcon />
            </button>

            {/* Send button appears cleanly when editable text is ready */}
            {canSend && (
              <button
                type="button"
                onClick={handleSend}
                aria-label="Send message"
                title="Send"
                className="vision-gradient-btn flex h-10 w-10 items-center justify-center rounded-full text-white shadow-md transition active:scale-95"
              >
                <Send className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

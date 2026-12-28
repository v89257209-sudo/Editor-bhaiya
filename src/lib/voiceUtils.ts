export interface VoiceLanguageOption {
  code: string;
  label: string;
  short: string;
  speechLocale: string;
  assistantLang: 'hinglish' | 'hi' | 'en';
}

export const VOICE_LANGUAGES: VoiceLanguageOption[] = [
  { code: 'hinglish', label: 'Hinglish (IN)', short: 'Hinglish', speechLocale: 'en-IN', assistantLang: 'hinglish' },
  { code: 'hi-IN', label: 'हिन्दी (Hindi)', short: 'हिन्दी', speechLocale: 'hi-IN', assistantLang: 'hi' },
  { code: 'en-US', label: 'English (US)', short: 'EN-US', speechLocale: 'en-US', assistantLang: 'en' },
  { code: 'en-IN', label: 'English (IN)', short: 'EN-IN', speechLocale: 'en-IN', assistantLang: 'en' },
  { code: 'bn-IN', label: 'বাংলা (Bengali)', short: 'বাংলা', speechLocale: 'bn-IN', assistantLang: 'en' },
  { code: 'mr-IN', label: 'मराठी (Marathi)', short: 'मराठी', speechLocale: 'mr-IN', assistantLang: 'hi' },
  { code: 'ta-IN', label: 'தமிழ் (Tamil)', short: 'தமிழ்', speechLocale: 'ta-IN', assistantLang: 'en' },
  { code: 'te-IN', label: 'తెలుగు (Telugu)', short: 'తెలుగు', speechLocale: 'te-IN', assistantLang: 'en' },
  { code: 'es-ES', label: 'Español', short: 'ES', speechLocale: 'es-ES', assistantLang: 'en' },
  { code: 'fr-FR', label: 'Français', short: 'FR', speechLocale: 'fr-FR', assistantLang: 'en' },
  { code: 'ar-SA', label: 'العربية', short: 'AR', speechLocale: 'ar-SA', assistantLang: 'en' },
];

export interface GeminiVoiceOption {
  id: 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';
  name: string;
  tone: string;
}

export const GEMINI_VOICE_OPTIONS: GeminiVoiceOption[] = [
  { id: 'Kore', name: 'Kore', tone: 'Warm · Clear' },
  { id: 'Zephyr', name: 'Zephyr', tone: 'Bright · Natural' },
  { id: 'Puck', name: 'Puck', tone: 'Friendly · Energetic' },
  { id: 'Charon', name: 'Charon', tone: 'Deep · Calm' },
  { id: 'Fenrir', name: 'Fenrir', tone: 'Bold · Confident' },
];

export interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((ev: any) => void) | null;
  onerror: ((ev: any) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

export function getSpeechRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as Record<string, any>;
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

/** Smart spacing + capitalization for dictated chunks without mutating existing user edits aggressively. */
export function appendDictatedText(existing: string, incoming: string): string {
  const cleanIncoming = incoming.replace(/\s+/g, ' ').trim();
  if (!cleanIncoming) return existing;
  const base = existing.trimEnd();
  const formatted =
    base.length === 0 || /[.!?।]\s*$/.test(base)
      ? cleanIncoming.charAt(0).toUpperCase() + cleanIncoming.slice(1)
      : cleanIncoming;
  return base ? `${base} ${formatted}` : formatted;
}

/** Safely convert base64 WAV audio returned by /api/ai/tts into a playable Blob URL. */
export function base64ToAudioBlobUrl(base64: string, mimeType = 'audio/wav'): string {
  const binary = window.atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return URL.createObjectURL(new Blob([bytes], { type: mimeType }));
}

export function pickSupportedRecorderMime(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  return candidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';
}

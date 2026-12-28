import type { MusicTrackStyle } from '../data/themeAudioPacks';

export interface CustomMusicLanguage {
  id: string;
  label: string;       // e.g. "Maithili"
  nativeLabel: string; // e.g. "मैथिली"
  badge: string;       // e.g. "🎵"
  createdAt: number;
}

export interface CustomMusicTrackRecord {
  id: string;
  title: string;
  artist: string;
  language: string;    // matches built-in or custom language id/label
  category:
    | 'Rangdari Songs'
    | 'Attitude Songs'
    | 'Bajrang Bali Bhajans'
    | 'Mahadev Bhajans'
    | 'Romantic Songs'
    | 'Sad Songs'
    | 'Trending Songs'
    | 'Cinematic Background Music'
    | 'Royal Entry Music'
    | 'Birthday & Festival Songs';
  mood: string;
  style: MusicTrackStyle;
  regionProfile?: string;
  bpm: number;
  durationSec: number;
  tags: string[];
  hasUploadedAudio?: boolean;
  audioFileName?: string;
  createdAt: number;
}

const LANG_KEY = 'vision_custom_music_languages_v1';
const TRACK_KEY = 'vision_custom_music_tracks_v1';
const DB_NAME = 'vision_custom_music_audio_db';
const DB_STORE = 'audio_blobs';

function safeJsonParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function loadCustomMusicLanguages(): CustomMusicLanguage[] {
  if (typeof window === 'undefined') return [];
  return safeJsonParse<CustomMusicLanguage[]>(window.localStorage.getItem(LANG_KEY), []).filter(
    (l) => l && typeof l.id === 'string' && typeof l.label === 'string'
  );
}

export function saveCustomMusicLanguage(input: {
  label: string;
  nativeLabel?: string;
  badge?: string;
}): CustomMusicLanguage {
  const cleanLabel = input.label.trim().slice(0, 32);
  const id = cleanLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || `lang-${Date.now()}`;
  const entry: CustomMusicLanguage = {
    id,
    label: cleanLabel,
    nativeLabel: (input.nativeLabel || cleanLabel).trim().slice(0, 32),
    badge: (input.badge || '🌐').trim().slice(0, 4),
    createdAt: Date.now(),
  };
  const existing = loadCustomMusicLanguages().filter((l) => l.id !== id && l.label.toLowerCase() !== cleanLabel.toLowerCase());
  const next = [...existing, entry];
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(LANG_KEY, JSON.stringify(next));
  }
  return entry;
}

export function removeCustomMusicLanguage(id: string): void {
  if (typeof window === 'undefined') return;
  const next = loadCustomMusicLanguages().filter((l) => l.id !== id);
  window.localStorage.setItem(LANG_KEY, JSON.stringify(next));
}

export function loadCustomMusicTracks(): CustomMusicTrackRecord[] {
  if (typeof window === 'undefined') return [];
  return safeJsonParse<CustomMusicTrackRecord[]>(window.localStorage.getItem(TRACK_KEY), []).filter(
    (t) => t && typeof t.id === 'string' && typeof t.title === 'string'
  );
}

export function saveCustomMusicTrack(record: CustomMusicTrackRecord): CustomMusicTrackRecord[] {
  const existing = loadCustomMusicTracks().filter((t) => t.id !== record.id);
  const next = [record, ...existing];
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(TRACK_KEY, JSON.stringify(next));
  }
  return next;
}

export function removeCustomMusicTrack(id: string): CustomMusicTrackRecord[] {
  const next = loadCustomMusicTracks().filter((t) => t.id !== id);
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(TRACK_KEY, JSON.stringify(next));
  }
  void deleteCustomAudioBlob(id);
  return next;
}

// IndexedDB storage so user-uploaded songs in any new language stay playable across reloads
function openAudioDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(DB_STORE)) {
          db.createObjectStore(DB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveCustomAudioBlob(trackId: string, blob: Blob): Promise<boolean> {
  const db = await openAudioDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(DB_STORE, 'readwrite');
      tx.objectStore(DB_STORE).put(blob, trackId);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function loadCustomAudioBlob(trackId: string): Promise<Blob | null> {
  const db = await openAudioDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(DB_STORE, 'readonly');
      const req = tx.objectStore(DB_STORE).get(trackId);
      req.onsuccess = () => resolve(req.result instanceof Blob ? req.result : null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function deleteCustomAudioBlob(trackId: string): Promise<void> {
  const db = await openAudioDb();
  if (!db) return;
  try {
    const tx = db.transaction(DB_STORE, 'readwrite');
    tx.objectStore(DB_STORE).delete(trackId);
  } catch {
    // ignore
  }
}

export function getCustomSynthWavUrl(params: {
  style: MusicTrackStyle;
  bpm: number;
  seed: string;
  regionProfile?: string;
}): string {
  const q = new URLSearchParams({
    style: params.style,
    bpm: String(Math.max(62, Math.min(165, Math.round(params.bpm || 96)))),
    seed: params.seed.slice(0, 32),
  });
  if (params.regionProfile) {
    q.set('region', params.regionProfile.slice(0, 24));
  }
  return `/api/music/custom-synth.wav?${q.toString()}`;
}

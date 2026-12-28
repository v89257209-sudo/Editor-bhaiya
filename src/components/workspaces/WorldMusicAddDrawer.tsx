import { useRef, useState } from 'react';
import { Globe2, Music, Plus, Upload, X } from 'lucide-react';
import {
  BUILTIN_MUSIC_LANGUAGES,
  MUSIC_CATEGORIES,
  type MusicCategory,
  type SmartMusicTrack,
} from '../../data/smartMusicLibrary';
import type { MusicTrackStyle } from '../../data/themeAudioPacks';
import {
  type CustomMusicLanguage,
  type CustomMusicTrackRecord,
  saveCustomAudioBlob,
  saveCustomMusicLanguage,
  saveCustomMusicTrack,
} from '../../lib/customMusicStore';

interface Props {
  customLanguages: CustomMusicLanguage[];
  onClose: () => void;
  onLanguageAdded: (lang: CustomMusicLanguage) => void;
  onTrackAdded: (track: SmartMusicTrack, record: CustomMusicTrackRecord, audioUrl?: string) => void;
}

const STYLE_BY_CATEGORY: Record<Exclude<MusicCategory, 'All'>, MusicTrackStyle> = {
  'Rangdari Songs': 'rangdari_808',
  'Attitude Songs': 'gangster_trap',
  'Bajrang Bali Bhajans': 'veer_dhol_bell',
  'Mahadev Bhajans': 'shiv_tandav',
  'Romantic Songs': 'romantic_flute',
  'Sad Songs': 'sad_piano',
  'Trending Songs': 'viral_beat',
  'Cinematic Background Music': 'imax_horizon',
  'Royal Entry Music': 'royal_brass',
  'Birthday & Festival Songs': 'festival_party',
};

const BPM_BY_CATEGORY: Record<Exclude<MusicCategory, 'All'>, number> = {
  'Rangdari Songs': 98,
  'Attitude Songs': 96,
  'Bajrang Bali Bhajans': 88,
  'Mahadev Bhajans': 100,
  'Romantic Songs': 82,
  'Sad Songs': 70,
  'Trending Songs': 124,
  'Cinematic Background Music': 88,
  'Royal Entry Music': 94,
  'Birthday & Festival Songs': 122,
};

export function WorldMusicAddDrawer({
  customLanguages,
  onClose,
  onLanguageAdded,
  onTrackAdded,
}: Props) {
  const [mode, setMode] = useState<'song' | 'language'>('song');
  const [langLabel, setLangLabel] = useState('');
  const [langNative, setLangNative] = useState('');
  const [langBadge, setLangBadge] = useState('🎵');

  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [language, setLanguage] = useState('Bhojpuri');
  const [category, setCategory] = useState<Exclude<MusicCategory, 'All'>>('Rangdari Songs');
  const [mood, setMood] = useState('Bold');
  const [bpm, setBpm] = useState(98);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const allLanguageNames = [
    ...BUILTIN_MUSIC_LANGUAGES.filter((l) => l.id !== 'All').map((l) => l.label),
    ...customLanguages.map((l) => l.label),
  ];

  const handleAddLanguage = () => {
    setError('');
    if (!langLabel.trim()) {
      setError('Enter a language name (e.g. Maithili, French, Sindhi).');
      return;
    }
    const created = saveCustomMusicLanguage({
      label: langLabel.trim(),
      nativeLabel: langNative.trim() || langLabel.trim(),
      badge: langBadge.trim() || '🌐',
    });
    onLanguageAdded(created);
    setLanguage(created.label);
    setLangLabel('');
    setLangNative('');
    setMode('song');
  };

  const handleAddSong = async () => {
    setError('');
    if (!title.trim()) {
      setError('Please enter a song name.');
      return;
    }
    setBusy(true);
    try {
      const id = `usr-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      let hasUploadedAudio = false;
      let objectUrl: string | undefined;

      if (audioFile) {
        if (audioFile.size > 25 * 1024 * 1024) {
          setError('Audio file must be under 25 MB.');
          setBusy(false);
          return;
        }
        hasUploadedAudio = await saveCustomAudioBlob(id, audioFile);
        objectUrl = URL.createObjectURL(audioFile);
      }

      const style = STYLE_BY_CATEGORY[category];
      const langMeta = BUILTIN_MUSIC_LANGUAGES.find(
        (l) => l.label.toLowerCase() === language.toLowerCase()
      );
      const record: CustomMusicTrackRecord = {
        id,
        title: title.trim().slice(0, 80),
        artist: (artist.trim() || `${language} Custom Audio`).slice(0, 60),
        language,
        regionProfile: langMeta?.regionProfile || 'global',
        category,
        mood: (mood.trim() || 'Custom').slice(0, 32),
        style,
        bpm: Math.max(62, Math.min(165, Math.round(bpm || BPM_BY_CATEGORY[category]))),
        durationSec: 32,
        tags: [language.toLowerCase(), category.toLowerCase(), title.trim().toLowerCase(), 'custom'],
        hasUploadedAudio,
        audioFileName: audioFile?.name,
        createdAt: Date.now(),
      };
      saveCustomMusicTrack(record);

      const trackObj: SmartMusicTrack = {
        id: record.id,
        title: record.title,
        artist: record.artist,
        language: record.language,
        regionProfile: record.regionProfile as SmartMusicTrack['regionProfile'],
        category: record.category,
        mood: record.mood,
        style: record.style,
        bpm: record.bpm,
        durationSec: record.durationSec,
        defaultTrimStart: 0,
        license: hasUploadedAudio ? 'User Uploaded Audio' : 'Custom Studio Synth WAV',
        tags: record.tags,
        isUserCustom: true,
        hasUploadedAudio,
      };
      onTrackAdded(trackObj, record, objectUrl);
      onClose();
    } catch {
      setError('Could not save custom song. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2.5 rounded-xl border border-sky-400/35 bg-[#0a1326] p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setMode('song')}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[10px] font-bold ${
              mode === 'song' ? 'bg-sky-600 text-white' : 'bg-white/5 text-[#CBD5E1]'
            }`}
          >
            <Music className="h-3 w-3" /> Add Song
          </button>
          <button
            type="button"
            onClick={() => setMode('language')}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[10px] font-bold ${
              mode === 'language' ? 'bg-sky-600 text-white' : 'bg-white/5 text-[#CBD5E1]'
            }`}
          >
            <Globe2 className="h-3 w-3" /> Add Language
          </button>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md p-1 text-[#94A3B8] hover:bg-white/10 hover:text-white"
          aria-label="Close add panel"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {error && (
        <p className="rounded-lg border border-rose-400/40 bg-rose-500/15 px-2 py-1 text-[10px] text-rose-200">
          {error}
        </p>
      )}

      {mode === 'language' ? (
        <div className="space-y-2">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <input
              type="text"
              value={langLabel}
              onChange={(e) => setLangLabel(e.target.value)}
              placeholder="Language (e.g. Maithili, French)"
              className="rounded-lg border border-white/10 bg-[#070b14] px-2.5 py-1.5 text-[11px] text-white outline-none focus:border-sky-400"
            />
            <input
              type="text"
              value={langNative}
              onChange={(e) => setLangNative(e.target.value)}
              placeholder="Native name (e.g. मैथिली)"
              className="rounded-lg border border-white/10 bg-[#070b14] px-2.5 py-1.5 text-[11px] text-white outline-none focus:border-sky-400"
            />
            <input
              type="text"
              value={langBadge}
              onChange={(e) => setLangBadge(e.target.value)}
              placeholder="Emoji"
              className="rounded-lg border border-white/10 bg-[#070b14] px-2.5 py-1.5 text-[11px] text-white outline-none focus:border-sky-400"
            />
          </div>
          <button
            type="button"
            onClick={handleAddLanguage}
            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-[10.5px] font-bold text-white hover:bg-emerald-500"
          >
            <Plus className="h-3 w-3" /> Save Language to Library
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Song title *"
              className="rounded-lg border border-white/10 bg-[#070b14] px-2.5 py-1.5 text-[11px] text-white outline-none focus:border-sky-400"
            />
            <input
              type="text"
              value={artist}
              onChange={(e) => setArtist(e.target.value)}
              placeholder="Singer / Artist name"
              className="rounded-lg border border-white/10 bg-[#070b14] px-2.5 py-1.5 text-[11px] text-white outline-none focus:border-sky-400"
            />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="rounded-lg border border-white/10 bg-[#070b14] px-2 py-1.5 text-[10.5px] text-white outline-none"
            >
              {allLanguageNames.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
            <select
              value={category}
              onChange={(e) => {
                const cat = e.target.value as Exclude<MusicCategory, 'All'>;
                setCategory(cat);
                setBpm(BPM_BY_CATEGORY[cat]);
              }}
              className="rounded-lg border border-white/10 bg-[#070b14] px-2 py-1.5 text-[10.5px] text-white outline-none"
            >
              {MUSIC_CATEGORIES.filter((c) => c !== 'All').map((cat) => (
                <option key={cat} value={cat}>
                  {cat.replace(' Songs', '').replace(' Music', '')}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={mood}
              onChange={(e) => setMood(e.target.value)}
              placeholder="Mood"
              className="rounded-lg border border-white/10 bg-[#070b14] px-2 py-1.5 text-[10.5px] text-white outline-none"
            />
            <input
              type="number"
              min={62}
              max={165}
              value={bpm}
              onChange={(e) => setBpm(Number(e.target.value))}
              className="rounded-lg border border-white/10 bg-[#070b14] px-2 py-1.5 text-[10.5px] text-white outline-none"
              aria-label="BPM"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <input
                ref={fileRef}
                type="file"
                accept="audio/*"
                className="hidden"
                onChange={(e) => setAudioFile(e.target.files?.[0] || null)}
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[10px] font-semibold text-[#E2E8F0] hover:bg-white/15"
              >
                <Upload className="h-3 w-3" />
                {audioFile ? audioFile.name.slice(0, 22) : 'Attach Audio File (optional)'}
              </button>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={handleAddSong}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-[10.5px] font-bold text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              <Plus className="h-3 w-3" /> {busy ? 'Saving...' : 'Save & Add Song'}
            </button>
          </div>
          <p className="text-[9.5px] text-[#94A3B8]">
            Attach your own MP3/WAV/M4A file (saved locally), or leave empty to generate a real playable studio WAV track in your chosen language & category.
          </p>
        </div>
      )}
    </div>
  );
}

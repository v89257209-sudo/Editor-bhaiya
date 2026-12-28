import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Heart,
  Link2,
  Loader2,
  LogOut,
  Music2,
  Pause,
  Play,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';

export type MusicAppProviderId = 'spotify' | 'youtube_music' | 'apple_music' | 'soundcloud';

export interface MusicAppProviderStatus {
  id: MusicAppProviderId;
  name: string;
  configured: boolean;
  connected: boolean;
  accountName: string | null;
  expiresAt: number | null;
  supportsExportEmbed: boolean;
  missingEnvVars: string[];
  authNote: string;
}

export interface ConnectedMusicTrack {
  id: string;
  provider: MusicAppProviderId;
  title: string;
  artist: string;
  album: string;
  durationSec: number;
  previewUrl: string;
  artworkUrl: string;
  externalUrl?: string;
  exportAllowed: boolean;
  licenseNote: string;
  bpm?: number;
  localAudioUrl?: string;
}

interface MusicAppConnectModalProps {
  open: boolean;
  onClose: () => void;
  onUseTrackInTemplate: (track: ConnectedMusicTrack) => void;
  onNotify: (msg: { title: string; message?: string; kind: 'info' | 'success' | 'warning' }) => void;
}

const FAV_TRACKS_KEY = 'vision_connected_music_favs_v1';

const PROVIDER_COLORS: Record<MusicAppProviderId, string> = {
  spotify: 'from-emerald-500/20 to-green-900/30 border-emerald-400/35',
  youtube_music: 'from-rose-500/20 to-red-950/30 border-rose-400/35',
  apple_music: 'from-pink-500/20 to-fuchsia-950/30 border-pink-400/35',
  soundcloud: 'from-orange-500/20 to-amber-950/30 border-orange-400/35',
};

const PROVIDER_BADGE: Record<MusicAppProviderId, string> = {
  spotify: 'bg-emerald-500 text-[#041310]',
  youtube_music: 'bg-rose-500 text-white',
  apple_music: 'bg-pink-500 text-white',
  soundcloud: 'bg-orange-500 text-white',
};

export function MusicAppConnectModal({
  open,
  onClose,
  onUseTrackInTemplate,
  onNotify,
}: MusicAppConnectModalProps) {
  const [providers, setProviders] = useState<MusicAppProviderStatus[]>([]);
  const [callbackUri, setCallbackUri] = useState('');
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [connectingId, setConnectingId] = useState<MusicAppProviderId | null>(null);
  const [activeProvider, setActiveProvider] = useState<MusicAppProviderId | null>(null);

  const [searchQ, setSearchQ] = useState('');
  const [tracks, setTracks] = useState<ConnectedMusicTrack[]>([]);
  const [loadingTracks, setLoadingTracks] = useState(false);
  const [bpmChoice, setBpmChoice] = useState(118);

  const [favoriteTracks, setFavoriteTracks] = useState<ConnectedMusicTrack[]>(() => {
    try {
      const raw = localStorage.getItem(FAV_TRACKS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [showFavsOnly, setShowFavsOnly] = useState(false);

  const [playingTrackId, setPlayingTrackId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const popupRef = useRef<Window | null>(null);
  const licensedFileRef = useRef<HTMLInputElement | null>(null);
  const pendingTrackRef = useRef<ConnectedMusicTrack | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(FAV_TRACKS_KEY, JSON.stringify(favoriteTracks.slice(0, 60)));
    } catch {
      // ignore storage quota
    }
  }, [favoriteTracks]);

  const stopPreview = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setPlayingTrackId(null);
  };

  const fetchStatus = async () => {
    setLoadingStatus(true);
    try {
      const resp = await fetch('/api/music-apps/status', { credentials: 'include' });
      const data = (await resp.json()) as {
        callbackUri?: string;
        providers?: MusicAppProviderStatus[];
      };
      if (data.callbackUri) setCallbackUri(data.callbackUri);
      if (Array.isArray(data.providers)) {
        setProviders(data.providers);
        const firstConnected = data.providers.find((p) => p.connected);
        if (firstConnected && !activeProvider) {
          setActiveProvider(firstConnected.id);
        }
      }
    } catch {
      onNotify({ title: 'Could not reach music service', kind: 'warning' });
    } finally {
      setLoadingStatus(false);
    }
  };

  const fetchTracks = async (pid: MusicAppProviderId, q = '') => {
    setLoadingTracks(true);
    stopPreview();
    try {
      const resp = await fetch(
        `/api/music-apps/${encodeURIComponent(pid)}/tracks?q=${encodeURIComponent(q)}`,
        { credentials: 'include' }
      );
      const data = (await resp.json().catch(() => ({}))) as {
        tracks?: ConnectedMusicTrack[];
        error?: string;
      };
      if (!resp.ok) {
        setTracks([]);
        onNotify({ title: data.error || 'Could not load songs', kind: 'warning' });
        if (resp.status === 401) void fetchStatus();
        return;
      }
      setTracks(Array.isArray(data.tracks) ? data.tracks : []);
    } catch {
      setTracks([]);
      onNotify({ title: 'Network error loading songs', kind: 'warning' });
    } finally {
      setLoadingTracks(false);
    }
  };

  useEffect(() => {
    if (open) {
      void fetchStatus();
    } else {
      stopPreview();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (open && activeProvider) {
      const p = providers.find((x) => x.id === activeProvider);
      if (p?.connected) {
        void fetchTracks(activeProvider, searchQ);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeProvider]);

  // Strict same-origin postMessage listener for official OAuth popup
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (popupRef.current && event.source !== popupRef.current) return;
      const data = event.data as { type?: string; provider?: string; error?: string } | null;
      if (!data || typeof data.type !== 'string') return;
      if (data.type === 'OAUTH_AUTH_SUCCESS') {
        setConnectingId(null);
        popupRef.current = null;
        onNotify({
          title: 'Music Account Connected!',
          message: 'Your songs are ready to browse & use in templates.',
          kind: 'success',
        });
        void fetchStatus();
        if (data.provider) {
          setActiveProvider(data.provider as MusicAppProviderId);
        }
      } else if (data.type === 'OAUTH_AUTH_ERROR') {
        setConnectingId(null);
        popupRef.current = null;
        onNotify({
          title: 'Authorization cancelled or failed',
          message: data.error || 'Please try connecting again.',
          kind: 'warning',
        });
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleConnectNow = async (provider: MusicAppProviderStatus) => {
    if (!provider.configured) {
      onNotify({
        title: `${provider.name} credentials needed`,
        message: `Add ${provider.missingEnvVars.join(', ')} in Settings > Secrets to enable real OAuth login.`,
        kind: 'info',
      });
      return;
    }
    setConnectingId(provider.id);
    try {
      const resp = await fetch(`/api/music-apps/${provider.id}/auth-url`, {
        credentials: 'include',
      });
      const data = (await resp.json().catch(() => ({}))) as {
        url?: string;
        mode?: string;
        developerToken?: string;
        error?: string;
      };
      if (!resp.ok) {
        setConnectingId(null);
        onNotify({ title: data.error || `Could not start ${provider.name} login`, kind: 'warning' });
        return;
      }

      if (data.mode === 'musickit') {
        setConnectingId(null);
        const mk = (window as unknown as {
          MusicKit?: {
            configure: (cfg: { developerToken: string; app: { name: string; build: string } }) => Promise<{
              authorize: () => Promise<string>;
            }>;
          };
        }).MusicKit;
        if (!mk) {
          onNotify({
            title: 'Apple MusicKit SDK unavailable',
            message: 'Developer token is ready. Load Apple MusicKit JS on this domain to complete Apple sign-in.',
            kind: 'warning',
          });
          return;
        }
        const instance = await mk.configure({
          developerToken: data.developerToken || '',
          app: { name: 'VISION AI STUDIO', build: '1.0' },
        });
        const musicUserToken = await instance.authorize();
        await fetch('/api/music-apps/apple_music/connect', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ musicUserToken, accountName: 'Apple Music User' }),
        });
        void fetchStatus();
        setActiveProvider('apple_music');
        onNotify({ title: 'Apple Music connected!', kind: 'success' });
        return;
      }

      if (!data.url) {
        setConnectingId(null);
        onNotify({ title: 'Authorization URL missing', kind: 'warning' });
        return;
      }
      const win = window.open(data.url, 'vision_music_oauth', 'width=540,height=680');
      if (!win) {
        setConnectingId(null);
        onNotify({
          title: 'Popup blocked',
          message: 'Allow popups for this site and click Connect Now again.',
          kind: 'warning',
        });
        return;
      }
      popupRef.current = win;
      const poll = window.setInterval(() => {
        if (win.closed) {
          window.clearInterval(poll);
          popupRef.current = null;
          setConnectingId(null);
          void fetchStatus();
        }
      }, 600);
    } catch {
      setConnectingId(null);
      onNotify({ title: `Could not connect ${provider.name}`, kind: 'warning' });
    }
  };

  const handleRefresh = async (providerId: MusicAppProviderId) => {
    try {
      const resp = await fetch(`/api/music-apps/${providerId}/refresh`, {
        method: 'POST',
        credentials: 'include',
      });
      const data = (await resp.json().catch(() => ({}))) as { error?: string };
      if (!resp.ok) {
        onNotify({ title: data.error || 'Refresh failed', kind: 'warning' });
        return;
      }
      onNotify({ title: 'Token refreshed!', kind: 'success' });
      void fetchStatus();
    } catch {
      onNotify({ title: 'Refresh request failed', kind: 'warning' });
    }
  };

  const handleDisconnect = async (providerId: MusicAppProviderId) => {
    stopPreview();
    try {
      await fetch(`/api/music-apps/${providerId}/disconnect`, {
        method: 'POST',
        credentials: 'include',
      });
      if (activeProvider === providerId) {
        setActiveProvider(null);
        setTracks([]);
      }
      onNotify({ title: 'Music account disconnected', kind: 'info' });
      void fetchStatus();
    } catch {
      onNotify({ title: 'Could not disconnect account', kind: 'warning' });
    }
  };

  const togglePlayTrack = (track: ConnectedMusicTrack) => {
    if (playingTrackId === track.id) {
      stopPreview();
      return;
    }
    const url = track.localAudioUrl || track.previewUrl;
    if (!url) {
      onNotify({
        title: 'Preview not provided by API',
        message: 'Upload a licensed MP3/WAV for this song to preview & export.',
        kind: 'info',
      });
      return;
    }
    if (!audioRef.current) {
      audioRef.current = new Audio();
      audioRef.current.onended = () => setPlayingTrackId(null);
    }
    audioRef.current.pause();
    audioRef.current.src = url;
    audioRef.current.currentTime = 0;
    audioRef.current.play().catch(() => {
      onNotify({ title: 'Playback blocked — tap again', kind: 'warning' });
    });
    setPlayingTrackId(track.id);
  };

  const toggleFavorite = (track: ConnectedMusicTrack) => {
    setFavoriteTracks((prev) => {
      const exists = prev.some((t) => t.id === track.id);
      return exists ? prev.filter((t) => t.id !== track.id) : [track, ...prev];
    });
  };

  const handleUploadLicensedForTrack = (file: File | undefined) => {
    const base = pendingTrackRef.current;
    pendingTrackRef.current = null;
    if (!file) return;
    if (!file.type.startsWith('audio/')) {
      onNotify({ title: 'Select an MP3, WAV, or M4A audio file', kind: 'warning' });
      return;
    }
    const localAudioUrl = URL.createObjectURL(file);
    const chosen: ConnectedMusicTrack = base
      ? {
          ...base,
          localAudioUrl,
          exportAllowed: true,
          licenseNote: 'User-provided licensed audio file',
          bpm: bpmChoice,
        }
      : {
          id: `lic_local_${Date.now()}`,
          provider: 'soundcloud',
          title: file.name.replace(/\.[^/.]+$/, ''),
          artist: 'Licensed Upload',
          album: 'Local Library',
          durationSec: 30,
          previewUrl: localAudioUrl,
          artworkUrl: '',
          localAudioUrl,
          exportAllowed: true,
          licenseNote: 'User-provided licensed audio file',
          bpm: bpmChoice,
        };
    onUseTrackInTemplate(chosen);
    onNotify({
      title: 'Licensed audio ready!',
      message: `"${chosen.title}" linked with ${bpmChoice} BPM Beat Sync.`,
      kind: 'success',
    });
    onClose();
  };

  if (!open) return null;

  const displayedTracks = showFavsOnly ? favoriteTracks : tracks;
  const runtimeCallback = typeof window !== 'undefined'
    ? `${window.location.origin}/auth/callback`
    : callbackUri;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-2 backdrop-blur-sm sm:p-4">
      <input
        ref={licensedFileRef}
        type="file"
        accept="audio/*"
        className="hidden"
        onChange={(e) => {
          handleUploadLicensedForTrack(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      <div className="flex h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0C0F1A] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 bg-[#12162A] px-4 py-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-cyan-500 text-[#041310]">
              <Music2 className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate font-display text-sm font-bold text-white sm:text-base">
                Instant Music App Connection System
              </h2>
              <p className="truncate text-[10.5px] text-[#94A3B8]">
                Official OAuth 2.0 • Real Account Authorization • Zero fake connections
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void fetchStatus()}
              className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-white/10"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingStatus ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-[#CBD5E1] hover:text-white"
              aria-label="Close Music Apps"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-4 text-xs">
          {/* 4 Provider Cards */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {providers.map((p) => (
              <div
                key={p.id}
                className={`flex flex-col justify-between gap-3 rounded-2xl border bg-gradient-to-br p-3.5 ${PROVIDER_COLORS[p.id]}`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`rounded-md px-2 py-0.5 text-[10.5px] font-extrabold ${PROVIDER_BADGE[p.id]}`}>
                      {p.name}
                    </span>
                    {p.connected ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/20 px-2.5 py-0.5 text-[10px] font-bold text-emerald-200 ring-1 ring-emerald-400/40">
                        <CheckCircle2 className="h-3 w-3" /> Connected
                      </span>
                    ) : p.configured ? (
                      <span className="rounded-full bg-sky-500/20 px-2.5 py-0.5 text-[10px] font-semibold text-sky-200">
                        Ready to Connect
                      </span>
                    ) : (
                      <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[10px] font-semibold text-amber-200">
                        API Keys Required
                      </span>
                    )}
                  </div>

                  <p className="text-[11px] text-white/80">{p.authNote}</p>

                  {p.connected && p.accountName && (
                    <p className="text-[11px] font-semibold text-emerald-200">
                      👤 Account: {p.accountName}
                    </p>
                  )}

                  {!p.configured && (
                    <div className="rounded-lg bg-black/35 p-2 text-[10px] text-amber-100/90">
                      Missing in <code className="font-mono">Settings &gt; Secrets</code>:{' '}
                      <span className="font-mono font-bold">{p.missingEnvVars.join(', ')}</span>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {p.connected ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setShowFavsOnly(false);
                          setActiveProvider(p.id);
                          void fetchTracks(p.id, searchQ);
                        }}
                        className="inline-flex min-h-[34px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-400 px-3 py-1.5 text-[11px] font-bold text-[#041310] hover:bg-emerald-300"
                      >
                        <Music2 className="h-3.5 w-3.5" /> Browse Songs
                      </button>
                      {p.id !== 'apple_music' && (
                        <button
                          type="button"
                          onClick={() => void handleRefresh(p.id)}
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-white/15 bg-black/30 px-2.5 py-1.5 text-[10.5px] font-semibold text-white hover:bg-white/10"
                          title="Refresh Token"
                        >
                          <RefreshCw className="h-3 w-3" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleDisconnect(p.id)}
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-rose-400/35 bg-rose-500/15 px-2.5 py-1.5 text-[10.5px] font-semibold text-rose-200 hover:bg-rose-500/25"
                        title="Disconnect"
                      >
                        <LogOut className="h-3 w-3" /> Disconnect
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={connectingId === p.id}
                      onClick={() => void handleConnectNow(p)}
                      className={`inline-flex min-h-[34px] w-full items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] font-bold transition ${
                        p.configured
                          ? 'bg-white text-[#070911] hover:bg-slate-200'
                          : 'border border-amber-400/35 bg-amber-500/15 text-amber-100 hover:bg-amber-500/25'
                      }`}
                    >
                      {connectingId === p.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Link2 className="h-3.5 w-3.5" />
                      )}
                      {p.configured ? 'Connect Now' : 'Setup API Credentials'}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Honest OAuth Callback Info + Direct Licensed MP3/WAV Fallback */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#121629] p-3.5">
            <div className="space-y-1 min-w-0">
              <div className="inline-flex items-center gap-1.5 font-bold text-cyan-200">
                <ShieldAlert className="h-4 w-4 shrink-0" />
                OAuth Redirect URI & Export Rights
              </div>
              <p className="text-[10.5px] text-[#94A3B8] break-all">
                Register this callback URL in Spotify / Google Cloud / SoundCloud:{' '}
                <code className="rounded bg-black/50 px-1.5 py-0.5 text-cyan-200">{runtimeCallback}</code>
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                pendingTrackRef.current = null;
                licensedFileRef.current?.click();
              }}
              className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl bg-gradient-to-r from-sky-500 to-emerald-400 px-3.5 py-2 text-[11px] font-bold text-[#041310] hover:brightness-110"
            >
              <Upload className="h-3.5 w-3.5" /> Upload Licensed MP3/WAV
            </button>
          </div>

          {/* Song Search & List */}
          <div className="space-y-3 rounded-2xl border border-white/10 bg-[#0f1322] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowFavsOnly(false)}
                  className={`rounded-lg px-3 py-1.5 text-[11px] font-bold ${
                    !showFavsOnly ? 'bg-violet-600 text-white' : 'bg-white/5 text-[#CBD5E1]'
                  }`}
                >
                  Connected Library ({tracks.length})
                </button>
                <button
                  type="button"
                  onClick={() => setShowFavsOnly(true)}
                  className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-[11px] font-bold ${
                    showFavsOnly ? 'bg-rose-500 text-white' : 'bg-white/5 text-[#CBD5E1]'
                  }`}
                >
                  <Heart className="h-3 w-3" /> Favorites ({favoriteTracks.length})
                </button>
              </div>

              <label className="flex items-center gap-2 text-[11px] text-[#CBD5E1]">
                <span>Beat Sync BPM:</span>
                <input
                  type="number"
                  min={60}
                  max={180}
                  value={bpmChoice}
                  onChange={(e) => setBpmChoice(Math.max(60, Math.min(180, Number(e.target.value) || 118)))}
                  className="w-16 rounded-lg border border-white/15 bg-black/40 px-2 py-1 text-center font-mono text-white"
                />
              </label>
            </div>

            {activeProvider && !showFavsOnly && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void fetchTracks(activeProvider, searchQ);
                }}
                className="flex gap-2"
              >
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
                  <input
                    value={searchQ}
                    onChange={(e) => setSearchQ(e.target.value)}
                    placeholder="Search song, singer, or album in connected account..."
                    className="w-full rounded-xl border border-white/10 bg-black/40 py-2 pl-9 pr-3 text-xs text-white outline-none focus:border-emerald-400"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loadingTracks}
                  className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-[#041310] hover:bg-emerald-400"
                >
                  {loadingTracks ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Search'}
                </button>
              </form>
            )}

            {displayedTracks.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/15 bg-black/25 p-6 text-center text-[11.5px] text-[#94A3B8]">
                {showFavsOnly
                  ? 'No favorite tracks saved yet.'
                  : activeProvider
                  ? loadingTracks
                    ? 'Loading real tracks from your connected music account...'
                    : 'No songs loaded yet. Search above to fetch tracks.'
                  : 'Connect Spotify, YouTube Music, Apple Music, or SoundCloud above — or upload a licensed MP3/WAV for instant Beat Sync & 4K export.'}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {displayedTracks.map((tr) => {
                  const isFav = favoriteTracks.some((f) => f.id === tr.id);
                  const isPlaying = playingTrackId === tr.id;
                  return (
                    <div
                      key={tr.id}
                      className="flex flex-col gap-2 rounded-xl border border-white/10 bg-[#13182c] p-2.5"
                    >
                      <div className="flex items-start gap-2.5">
                        {tr.artworkUrl ? (
                          <img
                            src={tr.artworkUrl}
                            alt={tr.title}
                            className="h-12 w-12 shrink-0 rounded-lg object-cover"
                          />
                        ) : (
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-violet-500/20 text-violet-300">
                            <Music2 className="h-5 w-5" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <h4 className="truncate font-bold text-white">{tr.title}</h4>
                          <p className="truncate text-[10.5px] text-cyan-200">{tr.artist}</p>
                          <p className="truncate text-[9.5px] text-[#94A3B8]">
                            {tr.album || tr.provider} • {tr.durationSec}s
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleFavorite(tr)}
                          className={`rounded-lg p-1.5 ${
                            isFav ? 'text-rose-400' : 'text-[#94A3B8] hover:text-white'
                          }`}
                          title="Save to Favorites"
                        >
                          <Heart className={`h-4 w-4 ${isFav ? 'fill-current' : ''}`} />
                        </button>
                      </div>

                      <p className="text-[9.5px] text-amber-200/85">{tr.licenseNote}</p>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => togglePlayTrack(tr)}
                          className={`inline-flex min-h-[30px] items-center gap-1 rounded-lg px-2.5 py-1 text-[10px] font-bold ${
                            isPlaying
                              ? 'bg-emerald-400 text-[#041310]'
                              : 'border border-white/15 bg-white/5 text-white hover:bg-white/10'
                          }`}
                        >
                          {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                          {isPlaying ? 'Stop' : 'Preview'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onUseTrackInTemplate({ ...tr, bpm: bpmChoice });
                            onNotify({
                              title: `Added "${tr.title}"`,
                              message: tr.exportAllowed
                                ? 'Ready for Beat Sync preview & export.'
                                : 'Attached for timing & preview — upload a licensed MP3/WAV to embed in export.',
                              kind: 'success',
                            });
                            onClose();
                          }}
                          className="inline-flex min-h-[30px] flex-1 items-center justify-center gap-1 rounded-lg bg-gradient-to-r from-fuchsia-500 to-violet-600 px-2.5 py-1 text-[10px] font-bold text-white hover:brightness-110"
                        >
                          <Sparkles className="h-3 w-3" /> Use in Template
                        </button>
                        {!tr.exportAllowed && (
                          <button
                            type="button"
                            onClick={() => {
                              pendingTrackRef.current = tr;
                              licensedFileRef.current?.click();
                            }}
                            className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-sky-400/35 bg-sky-500/15 px-2 py-1 text-[9.5px] font-semibold text-sky-100 hover:bg-sky-500/25"
                            title="Attach Licensed MP3/WAV for Export"
                          >
                            <Upload className="h-3 w-3" /> MP3/WAV
                          </button>
                        )}
                        {tr.externalUrl && (
                          <a
                            href={tr.externalUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="rounded-lg border border-white/10 p-1.5 text-[#CBD5E1] hover:text-white"
                            title="Open in App"
                          >
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

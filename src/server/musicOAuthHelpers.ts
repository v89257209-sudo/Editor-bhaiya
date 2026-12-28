import crypto from 'node:crypto';

export type MusicAppProviderId = 'spotify' | 'youtube_music' | 'apple_music' | 'soundcloud';

export interface MusicProviderConfigMeta {
  id: MusicAppProviderId;
  name: string;
  supportsExportEmbed: boolean;
  missingEnvVars: string[];
  configured: boolean;
  authNote: string;
}

export interface ProviderTokenEntry {
  provider: MusicAppProviderId;
  accessToken: string;
  refreshToken?: string;
  expiresAt: number; // ms epoch
  accountName: string;
  accountEmail?: string;
  musicUserToken?: string;
}

interface PendingStateEntry {
  provider: MusicAppProviderId;
  nonceHash: string;
  codeVerifier?: string;
  expiresAt: number;
}

interface SessionBucket {
  providers: Partial<Record<MusicAppProviderId, ProviderTokenEntry>>;
  updatedAt: number;
}

const STATE_TTL_MS = 10 * 60 * 1000;
const MAX_PENDING_STATES = 1000;
const SESSION_TTL_MS = 14 * 24 * 60 * 60 * 1000;
const MAX_SESSIONS = 5000;

export const MUSIC_STATE_COOKIE = 'vision_music_oauth_nonce';
export const MUSIC_SESSION_COOKIE = 'vision_music_oauth_session';

const globalStore = globalThis as typeof globalThis & {
  __visionMusicOAuthStates?: Map<string, PendingStateEntry>;
  __visionMusicOAuthSessions?: Map<string, SessionBucket>;
};

const pendingStates = (globalStore.__visionMusicOAuthStates ??= new Map());
const sessions = (globalStore.__visionMusicOAuthSessions ??= new Map());

export function getAppUrl(): string {
  const raw = process.env['APP_URL'] || 'http://localhost:3000';
  return raw.replace(/\/+$/, '');
}

export function getExpectedOrigin(): string {
  try {
    return new URL(getAppUrl()).origin;
  } catch {
    return 'http://localhost:3000';
  }
}

export function isAllowedRequestOrigin(originHeader: string | undefined): boolean {
  if (!originHeader) return false;
  return originHeader === getExpectedOrigin();
}

export function getMusicCallbackUri(): string {
  return `${getAppUrl()}/auth/callback`;
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

function base64Url(buf: Buffer): string {
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function createPkcePair(): { verifier: string; challenge: string } {
  const verifier = base64Url(crypto.randomBytes(32));
  const challenge = base64Url(crypto.createHash('sha256').update(verifier).digest());
  return { verifier, challenge };
}

export function getProviderConfigMeta(provider: MusicAppProviderId): MusicProviderConfigMeta {
  switch (provider) {
    case 'spotify': {
      const missing: string[] = [];
      if (!process.env['SPOTIFY_CLIENT_ID']) missing.push('SPOTIFY_CLIENT_ID');
      if (!process.env['SPOTIFY_CLIENT_SECRET']) missing.push('SPOTIFY_CLIENT_SECRET');
      return {
        id: 'spotify',
        name: 'Spotify',
        supportsExportEmbed: false,
        missingEnvVars: missing,
        configured: missing.length === 0,
        authNote: 'Uses official Spotify OAuth 2.0 + PKCE. Streaming previews only; video export requires licensed audio.',
      };
    }
    case 'youtube_music': {
      const missing: string[] = [];
      if (!process.env['YOUTUBE_MUSIC_CLIENT_ID']) missing.push('YOUTUBE_MUSIC_CLIENT_ID');
      if (!process.env['YOUTUBE_MUSIC_CLIENT_SECRET']) missing.push('YOUTUBE_MUSIC_CLIENT_SECRET');
      return {
        id: 'youtube_music',
        name: 'YouTube Music',
        supportsExportEmbed: false,
        missingEnvVars: missing,
        configured: missing.length === 0,
        authNote: 'Uses official Google OAuth 2.0 (YouTube Data API v3 read-only). Video export requires licensed audio.',
      };
    }
    case 'soundcloud': {
      const missing: string[] = [];
      if (!process.env['SOUNDCLOUD_CLIENT_ID']) missing.push('SOUNDCLOUD_CLIENT_ID');
      if (!process.env['SOUNDCLOUD_CLIENT_SECRET']) missing.push('SOUNDCLOUD_CLIENT_SECRET');
      return {
        id: 'soundcloud',
        name: 'SoundCloud',
        supportsExportEmbed: false,
        missingEnvVars: missing,
        configured: missing.length === 0,
        authNote: 'Uses official SoundCloud OAuth 2.0 + PKCE. Export embed allowed only for downloadable licensed tracks.',
      };
    }
    case 'apple_music': {
      const missing: string[] = [];
      if (!process.env['APPLE_MUSIC_TEAM_ID']) missing.push('APPLE_MUSIC_TEAM_ID');
      if (!process.env['APPLE_MUSIC_KEY_ID']) missing.push('APPLE_MUSIC_KEY_ID');
      if (!process.env['APPLE_MUSIC_PRIVATE_KEY']) missing.push('APPLE_MUSIC_PRIVATE_KEY');
      return {
        id: 'apple_music',
        name: 'Apple Music',
        supportsExportEmbed: false,
        missingEnvVars: missing,
        configured: missing.length === 0,
        authNote: 'Uses official Apple MusicKit Developer JWT (ES256). Streaming previews only; export requires licensed audio.',
      };
    }
  }
}

export function createOAuthState(
  provider: MusicAppProviderId,
  codeVerifier?: string
): { state: string; nonce: string } {
  const now = Date.now();
  for (const [k, v] of pendingStates.entries()) {
    if (v.expiresAt <= now) pendingStates.delete(k);
  }
  while (pendingStates.size >= MAX_PENDING_STATES) {
    const oldest = pendingStates.keys().next().value;
    if (!oldest) break;
    pendingStates.delete(oldest);
  }
  const state = crypto.randomBytes(32).toString('hex');
  const nonce = crypto.randomBytes(32).toString('hex');
  pendingStates.set(state, {
    provider,
    nonceHash: sha256Hex(nonce),
    codeVerifier,
    expiresAt: now + STATE_TTL_MS,
  });
  return { state, nonce };
}

export function consumeOAuthState(
  incomingState: string | undefined,
  cookieNonce: string | undefined
): { provider: MusicAppProviderId; codeVerifier?: string } | null {
  if (!incomingState || !cookieNonce) return null;
  const entry = pendingStates.get(incomingState);
  if (!entry) return null;
  pendingStates.delete(incomingState);
  if (entry.expiresAt <= Date.now()) return null;

  const expected = Buffer.from(entry.nonceHash, 'utf8');
  const actual = Buffer.from(sha256Hex(cookieNonce), 'utf8');
  if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) {
    return null;
  }
  return { provider: entry.provider, codeVerifier: entry.codeVerifier };
}

export function getOrCreateSessionId(existingId: string | undefined): string {
  if (existingId && /^[a-f0-9]{48,64}$/.test(existingId)) {
    return existingId;
  }
  return crypto.randomBytes(32).toString('hex');
}

export function saveProviderTokens(sessionId: string, entry: ProviderTokenEntry): void {
  const now = Date.now();
  for (const [k, b] of sessions.entries()) {
    if (now - b.updatedAt > SESSION_TTL_MS) sessions.delete(k);
  }
  while (sessions.size >= MAX_SESSIONS) {
    const oldest = sessions.keys().next().value;
    if (!oldest) break;
    sessions.delete(oldest);
  }
  const existing = sessions.get(sessionId) ?? { providers: {}, updatedAt: now };
  existing.providers[entry.provider] = entry;
  existing.updatedAt = now;
  sessions.set(sessionId, existing);
}

export function getProviderTokens(
  sessionId: string | undefined,
  provider: MusicAppProviderId
): ProviderTokenEntry | null {
  if (!sessionId) return null;
  const bucket = sessions.get(sessionId);
  if (!bucket) return null;
  if (Date.now() - bucket.updatedAt > SESSION_TTL_MS) {
    sessions.delete(sessionId);
    return null;
  }
  return bucket.providers[provider] ?? null;
}

export function deleteProviderTokens(
  sessionId: string | undefined,
  provider: MusicAppProviderId
): void {
  if (!sessionId) return;
  const bucket = sessions.get(sessionId);
  if (!bucket) return;
  delete bucket.providers[provider];
  bucket.updatedAt = Date.now();
}

export function createAppleMusicDeveloperToken(): string | null {
  const teamId = process.env['APPLE_MUSIC_TEAM_ID'];
  const keyId = process.env['APPLE_MUSIC_KEY_ID'];
  const rawKey = process.env['APPLE_MUSIC_PRIVATE_KEY'];
  if (!teamId || !keyId || !rawKey) return null;

  try {
    const pem = rawKey.replace(/\\n/g, '\n');
    const nowSec = Math.floor(Date.now() / 1000);
    const header = base64Url(Buffer.from(JSON.stringify({ alg: 'ES256', kid: keyId }), 'utf8'));
    const payload = base64Url(
      Buffer.from(
        JSON.stringify({
          iss: teamId,
          iat: nowSec,
          exp: nowSec + 60 * 60 * 12, // 12h
        }),
        'utf8'
      )
    );
    const signingInput = `${header}.${payload}`;
    const signer = crypto.createSign('SHA256');
    signer.update(signingInput);
    signer.end();
    const signature = signer.sign({ key: pem, dsaEncoding: 'ieee-p1363' });
    return `${signingInput}.${base64Url(signature)}`;
  } catch {
    return null;
  }
}

export function buildAuthorizeUrl(
  provider: MusicAppProviderId,
  state: string,
  codeChallenge: string
): string | null {
  const redirectUri = getMusicCallbackUri();
  if (provider === 'spotify') {
    const clientId = process.env['SPOTIFY_CLIENT_ID'];
    if (!clientId) return null;
    const params = new URLSearchParams({
      client_id: clientId,
      response_type: 'code',
      redirect_uri: redirectUri,
      scope: 'user-read-private user-library-read playlist-read-private',
      state,
      code_challenge_method: 'S256',
      code_challenge: codeChallenge,
      show_dialog: 'true',
    });
    return `https://accounts.spotify.com/authorize?${params.toString()}`;
  }
  if (provider === 'youtube_music') {
    const clientId = process.env['YOUTUBE_MUSIC_CLIENT_ID'];
    if (!clientId) return null;
    const params = new URLSearchParams({
      client_id: clientId,
      response_type: 'code',
      redirect_uri: redirectUri,
      scope: 'https://www.googleapis.com/auth/youtube.readonly https://www.googleapis.com/auth/userinfo.profile',
      access_type: 'offline',
      prompt: 'consent',
      state,
      code_challenge_method: 'S256',
      code_challenge: codeChallenge,
    });
    return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
  }
  if (provider === 'soundcloud') {
    const clientId = process.env['SOUNDCLOUD_CLIENT_ID'];
    if (!clientId) return null;
    const params = new URLSearchParams({
      client_id: clientId,
      response_type: 'code',
      redirect_uri: redirectUri,
      state,
      code_challenge_method: 'S256',
      code_challenge: codeChallenge,
    });
    return `https://secure.soundcloud.com/authorize?${params.toString()}`;
  }
  return null;
}

export async function exchangeCodeForTokens(
  provider: MusicAppProviderId,
  code: string,
  codeVerifier?: string
): Promise<ProviderTokenEntry> {
  const redirectUri = getMusicCallbackUri();
  if (provider === 'spotify') {
    const clientId = process.env['SPOTIFY_CLIENT_ID'] || '';
    const clientSecret = process.env['SPOTIFY_CLIENT_SECRET'] || '';
    const body = new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri,
      ...(codeVerifier ? { code_verifier: codeVerifier } : {}),
    });
    const basic = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
    const resp = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Authorization: `Basic ${basic}`,
      },
      body,
    });
    const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
    if (!resp.ok || typeof data.access_token !== 'string') {
      throw new Error(String(data.error_description || data.error || 'Spotify token exchange failed.'));
    }
    let accountName = 'Spotify Account';
    try {
      const meResp = await fetch('https://api.spotify.com/v1/me', {
        headers: { Authorization: `Bearer ${data.access_token}` },
      });
      if (meResp.ok) {
        const me = (await meResp.json()) as Record<string, unknown>;
        accountName = String(me.display_name || me.id || 'Spotify Account');
      }
    } catch {
      // keep default label
    }
    return {
      provider: 'spotify',
      accessToken: data.access_token,
      refreshToken: typeof data.refresh_token === 'string' ? data.refresh_token : undefined,
      expiresAt: Date.now() + Number(data.expires_in || 3600) * 1000,
      accountName,
    };
  }

  if (provider === 'youtube_music') {
    const clientId = process.env['YOUTUBE_MUSIC_CLIENT_ID'] || '';
    const clientSecret = process.env['YOUTUBE_MUSIC_CLIENT_SECRET'] || '';
    const body = new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      ...(codeVerifier ? { code_verifier: codeVerifier } : {}),
    });
    const resp = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });
    const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
    if (!resp.ok || typeof data.access_token !== 'string') {
      throw new Error(String(data.error_description || data.error || 'YouTube Music token exchange failed.'));
    }
    let accountName = 'YouTube Music Account';
    try {
      const meResp = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${data.access_token}` },
      });
      if (meResp.ok) {
        const me = (await meResp.json()) as Record<string, unknown>;
        accountName = String(me.name || me.email || 'YouTube Music Account');
      }
    } catch {
      // keep default
    }
    return {
      provider: 'youtube_music',
      accessToken: data.access_token,
      refreshToken: typeof data.refresh_token === 'string' ? data.refresh_token : undefined,
      expiresAt: Date.now() + Number(data.expires_in || 3600) * 1000,
      accountName,
    };
  }

  if (provider === 'soundcloud') {
    const clientId = process.env['SOUNDCLOUD_CLIENT_ID'] || '';
    const clientSecret = process.env['SOUNDCLOUD_CLIENT_SECRET'] || '';
    const body = new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      ...(codeVerifier ? { code_verifier: codeVerifier } : {}),
    });
    const resp = await fetch('https://secure.soundcloud.com/oauth/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      body,
    });
    const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
    if (!resp.ok || typeof data.access_token !== 'string') {
      throw new Error(String(data.error_description || data.error || 'SoundCloud token exchange failed.'));
    }
    let accountName = 'SoundCloud Account';
    try {
      const meResp = await fetch('https://api.soundcloud.com/me', {
        headers: { Authorization: `OAuth ${data.access_token}` },
      });
      if (meResp.ok) {
        const me = (await meResp.json()) as Record<string, unknown>;
        accountName = String(me.username || me.full_name || 'SoundCloud Account');
      }
    } catch {
      // keep default
    }
    return {
      provider: 'soundcloud',
      accessToken: data.access_token,
      refreshToken: typeof data.refresh_token === 'string' ? data.refresh_token : undefined,
      expiresAt: Date.now() + Number(data.expires_in || 3600) * 1000,
      accountName,
    };
  }

  throw new Error('Unsupported OAuth provider.');
}

export async function refreshProviderToken(
  sessionId: string,
  entry: ProviderTokenEntry
): Promise<ProviderTokenEntry> {
  if (!entry.refreshToken) {
    throw new Error('No refresh token available. Please reconnect this account.');
  }
  if (entry.provider === 'spotify') {
    const clientId = process.env['SPOTIFY_CLIENT_ID'] || '';
    const clientSecret = process.env['SPOTIFY_CLIENT_SECRET'] || '';
    const basic = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
    const resp = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Authorization: `Basic ${basic}`,
      },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: entry.refreshToken,
      }),
    });
    const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
    if (!resp.ok || typeof data.access_token !== 'string') {
      throw new Error('Spotify session expired. Please reconnect.');
    }
    const updated: ProviderTokenEntry = {
      ...entry,
      accessToken: data.access_token,
      refreshToken: typeof data.refresh_token === 'string' ? data.refresh_token : entry.refreshToken,
      expiresAt: Date.now() + Number(data.expires_in || 3600) * 1000,
    };
    saveProviderTokens(sessionId, updated);
    return updated;
  }

  if (entry.provider === 'youtube_music') {
    const resp = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        client_id: process.env['YOUTUBE_MUSIC_CLIENT_ID'] || '',
        client_secret: process.env['YOUTUBE_MUSIC_CLIENT_SECRET'] || '',
        refresh_token: entry.refreshToken,
      }),
    });
    const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
    if (!resp.ok || typeof data.access_token !== 'string') {
      throw new Error('YouTube Music session expired. Please reconnect.');
    }
    const updated: ProviderTokenEntry = {
      ...entry,
      accessToken: data.access_token,
      refreshToken: typeof data.refresh_token === 'string' ? data.refresh_token : entry.refreshToken,
      expiresAt: Date.now() + Number(data.expires_in || 3600) * 1000,
    };
    saveProviderTokens(sessionId, updated);
    return updated;
  }

  if (entry.provider === 'soundcloud') {
    const resp = await fetch('https://secure.soundcloud.com/oauth/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        client_id: process.env['SOUNDCLOUD_CLIENT_ID'] || '',
        client_secret: process.env['SOUNDCLOUD_CLIENT_SECRET'] || '',
        refresh_token: entry.refreshToken,
      }),
    });
    const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
    if (!resp.ok || typeof data.access_token !== 'string') {
      throw new Error('SoundCloud session expired. Please reconnect.');
    }
    const updated: ProviderTokenEntry = {
      ...entry,
      accessToken: data.access_token,
      refreshToken: typeof data.refresh_token === 'string' ? data.refresh_token : entry.refreshToken,
      expiresAt: Date.now() + Number(data.expires_in || 3600) * 1000,
    };
    saveProviderTokens(sessionId, updated);
    return updated;
  }

  throw new Error('Refresh is not supported for this provider.');
}

export function renderOAuthCallbackHtml(
  success: boolean,
  provider?: string,
  errorMessage?: string
): string {
  const payload = success
    ? { type: 'OAUTH_AUTH_SUCCESS', provider: provider || '' }
    : { type: 'OAUTH_AUTH_ERROR', provider: provider || '', error: errorMessage || 'Authorization failed' };
  const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
  const statusText = success
    ? `${provider ? `${provider} ` : ''}connected successfully. This window will close automatically.`
    : `Authorization failed: ${(errorMessage || 'Please try again.').replace(/[<>&]/g, '')}`;

  return `<!doctype html>
<html>
  <head><meta charset="utf-8" /><title>Music App Authorization</title></head>
  <body style="font-family:system-ui,sans-serif;background:#0b0d16;color:#f1f5f9;display:flex;align-items:center;justify-content:center;min-height:90vh;margin:0;padding:24px;text-align:center;">
    <script>
      (function () {
        var msg = ${safeJson};
        if (window.opener) {
          window.opener.postMessage(msg, window.location.origin);
          window.close();
        } else {
          window.location.href = '/';
        }
      })();
    </script>
    <p>${statusText}</p>
  </body>
</html>`;
}

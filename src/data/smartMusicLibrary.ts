import type { StudioTemplate } from './templateLibrary';
import { detectAudioTheme, type AudioThemeId, type MusicTrackStyle } from './themeAudioPacks.ts';
import {
  BUILTIN_MUSIC_LANGUAGES,
  inferCoreTrackLanguage,
  type MusicLanguageMeta,
  type MusicRegionProfile,
  WORLD_REGIONAL_TRACKS,
} from './worldMusicCatalog.ts';

export { BUILTIN_MUSIC_LANGUAGES, type MusicLanguageMeta, type MusicRegionProfile };

export type MusicCategory =
  | 'All'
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

export const MUSIC_CATEGORIES: MusicCategory[] = [
  'All',
  'Rangdari Songs',
  'Attitude Songs',
  'Bajrang Bali Bhajans',
  'Mahadev Bhajans',
  'Romantic Songs',
  'Sad Songs',
  'Trending Songs',
  'Cinematic Background Music',
  'Royal Entry Music',
  'Birthday & Festival Songs',
];

export interface SmartMusicTrack {
  id: string;
  title: string;
  artist: string;
  language: string;
  regionProfile?: MusicRegionProfile;
  category: Exclude<MusicCategory, 'All'>;
  mood: string;
  style: MusicTrackStyle;
  bpm: number;
  durationSec: number;
  defaultTrimStart: number;
  license: string;
  tags: string[];
  isUserCustom?: boolean;
  hasUploadedAudio?: boolean;
}

/** Returns the real, HTTP-accessible WAV audio URL for any built-in Smart Music Library track */
export { getMusicTrackUrl } from '../lib/musicTrackUrl.ts';

type CoreTrackSeed = Omit<SmartMusicTrack, 'language' | 'regionProfile'>;

const CORE_STUDIO_TRACKS: CoreTrackSeed[] = [
  // ===== RANGDARI SONGS (6) =====
  { id: 'mus-rg-01', title: 'Rangdari Bass-Boosted 808', artist: 'VISION Bass Lab', category: 'Rangdari Songs', mood: 'Aggressive', style: 'rangdari_808', bpm: 96, durationSec: 32, defaultTrimStart: 0, license: 'Royalty-Free Studio License', tags: ['rangdari', 'bass', '808', 'dabang', 'bhaukal', 'रंगदारी', 'hindi'] },
  { id: 'mus-rg-02', title: 'Dabang System Drop', artist: 'Desi Bass Unit', category: 'Rangdari Songs', mood: 'Power', style: 'fearless_drop', bpm: 102, durationSec: 30, defaultTrimStart: 2, license: 'Royalty-Free Studio License', tags: ['rangdari', 'dabang', 'heavy', 'drop', 'gangster', 'bhojpuri', 'भोजपुरी'] },
  { id: 'mus-rg-03', title: 'Dark Mafia Underworld', artist: 'Noir Soundworks', category: 'Rangdari Songs', mood: 'Dark', style: 'gangster_trap', bpm: 88, durationSec: 36, defaultTrimStart: 0, license: 'Royalty-Free Studio License', tags: ['rangdari', 'mafia', 'gangster', 'trap', 'dark', 'hindi'] },
  { id: 'mus-rg-04', title: 'Bhaukal Night Rider', artist: 'UP Beat Collective', category: 'Rangdari Songs', mood: 'Bold', style: 'rangdari_808', bpm: 98, durationSec: 28, defaultTrimStart: 0, license: 'Royalty-Free Studio License', tags: ['rangdari', 'bhaukal', 'night', 'car', 'entry', 'भौकाल', 'bhojpuri', 'भोजपुरी'] },
  { id: 'mus-rg-05', title: 'Fearless Don Anthem', artist: 'VISION Bass Lab', category: 'Rangdari Songs', mood: 'Intense', style: 'gangster_trap', bpm: 90, durationSec: 34, defaultTrimStart: 4, license: 'Royalty-Free Studio License', tags: ['rangdari', 'don', 'boss', 'power', 'slowmo', 'hindi'] },
  { id: 'mus-rg-06', title: 'Sher Roar Sub Bass', artist: 'Desi Bass Unit', category: 'Rangdari Songs', mood: 'Dominant', style: 'fearless_drop', bpm: 94, durationSec: 30, defaultTrimStart: 0, license: 'Royalty-Free Studio License', tags: ['rangdari', 'sher', 'lion', 'bass', 'attitude', 'bhojpuri', 'भोजपुरी'] },

  // ===== ATTITUDE SONGS (6) =====
  { id: 'mus-at-01', title: 'Sigma Walk Bass Groove', artist: 'VibeForge Audio', category: 'Attitude Songs', mood: 'Confident', style: 'gangster_trap', bpm: 92, durationSec: 30, defaultTrimStart: 0, license: 'Royalty-Free Studio License', tags: ['attitude', 'sigma', 'walk', 'slowmo', 'एटीट्यूड', 'hindi'] },
  { id: 'mus-at-02', title: 'Game On Swag Beat', artist: 'StreetPulse Studio', category: 'Attitude Songs', mood: 'Swagger', style: 'fearless_drop', bpm: 106, durationSec: 28, defaultTrimStart: 0, license: 'Royalty-Free Studio License', tags: ['attitude', 'swag', 'boys', 'reel', 'drop', 'hindi'] },
  { id: 'mus-at-03', title: 'My Rules 808 Anthem', artist: 'VISION Bass Lab', category: 'Attitude Songs', mood: 'Fearless', style: 'rangdari_808', bpm: 98, durationSec: 32, defaultTrimStart: 2, license: 'Royalty-Free Studio License', tags: ['attitude', 'rules', 'king', 'boss', 'bass', 'hindi'] },
  { id: 'mus-at-04', title: 'No Fear Slow Drop', artist: 'Noir Soundworks', category: 'Attitude Songs', mood: 'Gritty', style: 'gangster_trap', bpm: 86, durationSec: 36, defaultTrimStart: 0, license: 'Royalty-Free Studio License', tags: ['attitude', 'dark', 'slow motion', 'status', 'hindi'] },
  { id: 'mus-at-05', title: 'Street King Energy', artist: 'StreetPulse Studio', category: 'Attitude Songs', mood: 'Hype', style: 'viral_beat', bpm: 118, durationSec: 26, defaultTrimStart: 0, license: 'Royalty-Free Studio License', tags: ['attitude', 'street', 'energy', 'trending', 'hindi'] },
  { id: 'mus-at-06', title: 'Black Shade Boss Vibe', artist: 'VibeForge Audio', category: 'Attitude Songs', mood: 'Cool', style: 'rangdari_808', bpm: 94, durationSec: 30, defaultTrimStart: 0, license: 'Royalty-Free Studio License', tags: ['attitude', 'black', 'sunglass', 'cool', 'boss', 'hindi'] },

  // ===== BAJRANG BALI BHAJANS (6) =====
  { id: 'mus-bb-01', title: 'Hanuman Chalisa Rhythm Drone', artist: 'Bhakti Sound Lab', category: 'Bajrang Bali Bhajans', mood: 'Devotional', style: 'hanuman_chalisa_drone', bpm: 84, durationSec: 40, defaultTrimStart: 0, license: 'Royalty-Free Devotional License', tags: ['bajrang bali', 'hanuman', 'chalisa', 'bhajan', 'राम', 'बजरंग बली', 'hindi'] },
  { id: 'mus-bb-02', title: 'Veer Bajrang Dhol & Bell', artist: 'Mandir Acoustic', category: 'Bajrang Bali Bhajans', mood: 'Powerful Bhakti', style: 'veer_dhol_bell', bpm: 92, durationSec: 34, defaultTrimStart: 0, license: 'Royalty-Free Devotional License', tags: ['bajrang bali', 'dhol', 'temple bell', 'shankh', 'hanuman', 'hindi'] },
  { id: 'mus-bb-03', title: 'Sankat Mochan Peace Tanpura', artist: 'Bhakti Sound Lab', category: 'Bajrang Bali Bhajans', mood: 'Peaceful', style: 'sankat_peace', bpm: 74, durationSec: 42, defaultTrimStart: 0, license: 'Royalty-Free Devotional License', tags: ['bajrang bali', 'sankat mochan', 'tanpura', 'morning', 'aarti', 'hindi'] },
  { id: 'mus-bb-04', title: 'Jai Shri Ram Victory Beat', artist: 'Saffron Audio', category: 'Bajrang Bali Bhajans', mood: 'Triumphant', style: 'veer_dhol_bell', bpm: 96, durationSec: 32, defaultTrimStart: 2, license: 'Royalty-Free Devotional License', tags: ['ram', 'jai shri ram', 'bajrang', 'bhajan', 'power', 'hindi'] },
  { id: 'mus-bb-05', title: 'Pawanputra Temple Echo', artist: 'Mandir Acoustic', category: 'Bajrang Bali Bhajans', mood: 'Sacred', style: 'hanuman_chalisa_drone', bpm: 80, durationSec: 38, defaultTrimStart: 0, license: 'Royalty-Free Devotional License', tags: ['pawanputra', 'hanuman', 'bhakti', 'status', 'temple', 'sanskrit', 'संस्कृत'] },
  { id: 'mus-bb-06', title: 'Mangalwar Bhakti Aarti', artist: 'Bhakti Sound Lab', category: 'Bajrang Bali Bhajans', mood: 'Warm', style: 'sankat_peace', bpm: 76, durationSec: 36, defaultTrimStart: 0, license: 'Royalty-Free Devotional License', tags: ['tuesday', 'mangalwar', 'aarti', 'devotional', 'bell', 'hindi'] },

  // ===== MAHADEV BHAJANS (6) =====
  { id: 'mus-mh-01', title: 'Shiv Tandav Damru Pulse', artist: 'Kailash Audio', category: 'Mahadev Bhajans', mood: 'Epic Tandav', style: 'shiv_tandav', bpm: 100, durationSec: 36, defaultTrimStart: 0, license: 'Royalty-Free Devotional License', tags: ['mahadev', 'shiv tandav', 'damru', 'bholenath', 'महादेव', 'तांडव', 'hindi'] },
  { id: 'mus-mh-02', title: 'Kailash Om Drone', artist: 'Bhakti Sound Lab', category: 'Mahadev Bhajans', mood: 'Mystic', style: 'kailash_om', bpm: 70, durationSec: 44, defaultTrimStart: 0, license: 'Royalty-Free Devotional License', tags: ['mahadev', 'om', 'kailash', 'meditation', 'shiva', 'hindi'] },
  { id: 'mus-mh-03', title: 'Mahakal Trance Bass', artist: 'Kailash Audio', category: 'Mahadev Bhajans', mood: 'Intense Bhakti', style: 'mahakal_trance', bpm: 108, durationSec: 32, defaultTrimStart: 0, license: 'Royalty-Free Devotional License', tags: ['mahakal', 'trance', 'bass', 'shiv', 'ujjain', 'hindi'] },
  { id: 'mus-mh-04', title: 'Bholenath Morning Shankh', artist: 'Mandir Acoustic', category: 'Mahadev Bhajans', mood: 'Serene', style: 'kailash_om', bpm: 72, durationSec: 40, defaultTrimStart: 2, license: 'Royalty-Free Devotional License', tags: ['bholenath', 'shankh', 'morning', 'prayer', 'peace', 'hindi'] },
  { id: 'mus-mh-05', title: 'Trishul Thunder Stotram', artist: 'Kailash Audio', category: 'Mahadev Bhajans', mood: 'Fierce', style: 'shiv_tandav', bpm: 104, durationSec: 34, defaultTrimStart: 0, license: 'Royalty-Free Devotional License', tags: ['trishul', 'stotram', 'thunder', '4k', 'mahadev', 'sanskrit', 'संस्कृत'] },
  { id: 'mus-mh-06', title: 'Har Har Shambhu Groove', artist: 'Saffron Audio', category: 'Mahadev Bhajans', mood: 'Uplifting', style: 'mahakal_trance', bpm: 112, durationSec: 30, defaultTrimStart: 0, license: 'Royalty-Free Devotional License', tags: ['shambhu', 'shiv', 'bhajan', 'reel', 'status', 'hindi'] },

  // ===== ROMANTIC SONGS (6) =====
  { id: 'mus-rm-01', title: 'Dreamy Flute & Chord Swell', artist: 'Velvet Strings', category: 'Romantic Songs', mood: 'Dreamy', style: 'romantic_flute', bpm: 78, durationSec: 36, defaultTrimStart: 0, license: 'Royalty-Free Studio License', tags: ['romantic', 'love', 'flute', 'couple', 'प्यार', 'hindi'] },
  { id: 'mus-rm-02', title: 'Golden Wedding Melody', artist: 'Shaadi Symphony', category: 'Romantic Songs', mood: 'Warm', style: 'golden_wedding', bpm: 84, durationSec: 40, defaultTrimStart: 0, license: 'Royalty-Free Studio License', tags: ['wedding', 'shaadi', 'bride', 'groom', 'romantic', 'hindi'] },
  { id: 'mus-rm-03', title: 'Velvet Acoustic Arpeggio', artist: 'SoftNote Studio', category: 'Romantic Songs', mood: 'Tender', style: 'acoustic_love', bpm: 82, durationSec: 34, defaultTrimStart: 0, license: 'Royalty-Free Studio License', tags: ['love', 'acoustic', 'sweet', 'date', 'reel', 'hindi'] },
  { id: 'mus-rm-04', title: 'Moonlight Promise Theme', artist: 'Velvet Strings', category: 'Romantic Songs', mood: 'Soft', style: 'romantic_flute', bpm: 74, durationSec: 38, defaultTrimStart: 2, license: 'Royalty-Free Studio License', tags: ['romantic', 'moonlight', 'forever', 'couple', 'hindi'] },
  { id: 'mus-rm-05', title: 'Forever Together Strings', artist: 'Shaadi Symphony', category: 'Romantic Songs', mood: 'Elegant', style: 'golden_wedding', bpm: 80, durationSec: 42, defaultTrimStart: 0, license: 'Royalty-Free Studio License', tags: ['wedding', 'anniversary', 'film', '4k', 'hindi'] },
  { id: 'mus-rm-06', title: 'First Smile Lofi Love', artist: 'SoftNote Studio', category: 'Romantic Songs', mood: 'Cozy', style: 'acoustic_love', bpm: 86, durationSec: 30, defaultTrimStart: 0, license: 'Royalty-Free Studio License', tags: ['love', 'smile', 'lofi', 'cute', 'status', 'hindi'] },

  // ===== SAD SONGS (6) =====
  { id: 'mus-sd-01', title: 'Tearful Piano Echo', artist: 'Solitude Keys', category: 'Sad Songs', mood: 'Emotional', style: 'sad_piano', bpm: 68, durationSec: 38, defaultTrimStart: 0, license: 'Royalty-Free Studio License', tags: ['sad', 'piano', 'emotional', 'alone', 'दर्द', 'hindi'] },
  { id: 'mus-sd-02', title: 'Lonely Rain Ambient', artist: 'Midnight Echoes', category: 'Sad Songs', mood: 'Melancholic', style: 'lonely_rain', bpm: 64, durationSec: 42, defaultTrimStart: 0, license: 'Royalty-Free Studio License', tags: ['sad', 'rain', 'lonely', 'night', 'poetry', 'hindi'] },
  { id: 'mus-sd-03', title: 'Heartbreak Strings Pad', artist: 'Solitude Keys', category: 'Sad Songs', mood: 'Deep Hurt', style: 'heartbreak_strings', bpm: 72, durationSec: 36, defaultTrimStart: 0, license: 'Royalty-Free Studio License', tags: ['sad', 'heartbreak', 'breakup', 'shayari', 'hindi'] },
  { id: 'mus-sd-04', title: 'Empty Streets Memory', artist: 'Midnight Echoes', category: 'Sad Songs', mood: 'Nostalgic', style: 'sad_piano', bpm: 70, durationSec: 34, defaultTrimStart: 2, license: 'Royalty-Free Studio License', tags: ['sad', 'memories', 'miss you', 'status', 'hindi'] },
  { id: 'mus-sd-05', title: 'Silent Tears Slow Keys', artist: 'Solitude Keys', category: 'Sad Songs', mood: 'Quiet', style: 'lonely_rain', bpm: 62, durationSec: 40, defaultTrimStart: 0, license: 'Royalty-Free Studio License', tags: ['sad', 'silent', 'tears', 'mood', 'emotional', 'hindi'] },
  { id: 'mus-sd-06', title: 'Broken Echoes Theme', artist: 'Midnight Echoes', category: 'Sad Songs', mood: 'Heavy Mood', style: 'heartbreak_strings', bpm: 74, durationSec: 36, defaultTrimStart: 0, license: 'Royalty-Free Studio License', tags: ['sad', 'broken', 'heart', 'poetry', 'hindi'] },

  // ===== TRENDING SONGS (6) =====
  { id: 'mus-tr-01', title: 'Viral 128 BPM Reel Drop', artist: 'TrendWave Audio', category: 'Trending Songs', mood: 'High Energy', style: 'viral_beat', bpm: 128, durationSec: 28, defaultTrimStart: 0, license: 'Royalty-Free Studio License', tags: ['trending', 'viral', 'instagram', 'reels', 'beat sync', 'hindi'] },
  { id: 'mus-tr-02', title: 'Shorts Turbo Hook Pulse', artist: 'CreatorBeats', category: 'Trending Songs', mood: 'Upbeat', style: 'confetti_dance', bpm: 124, durationSec: 26, defaultTrimStart: 0, license: 'Royalty-Free Studio License', tags: ['trending', 'youtube shorts', 'hook', 'fast', 'english'] },
  { id: 'mus-tr-03', title: 'Cyber Neon 3D Synth', artist: 'FutureGrid Lab', category: 'Trending Songs', mood: 'Futuristic', style: 'cyber_neon', bpm: 112, durationSec: 30, defaultTrimStart: 0, license: 'Royalty-Free Studio License', tags: ['trending', '3d', 'neon', 'cyber', 'gaming', 'hindi'] },
  { id: 'mus-tr-04', title: 'Midnight Transition Beat', artist: 'TrendWave Audio', category: 'Trending Songs', mood: 'Fresh', style: 'viral_beat', bpm: 120, durationSec: 28, defaultTrimStart: 2, license: 'Royalty-Free Studio License', tags: ['trending', 'transition', 'tiktok', 'viral', 'english'] },
  { id: 'mus-tr-05', title: 'Flash Cut Party Rhythm', artist: 'CreatorBeats', category: 'Trending Songs', mood: 'Energetic', style: 'festival_party', bpm: 126, durationSec: 26, defaultTrimStart: 0, license: 'Royalty-Free Studio License', tags: ['trending', 'flash', 'dance', 'party', 'hindi'] },
  { id: 'mus-tr-06', title: 'Electric Glitch Pulse', artist: 'FutureGrid Lab', category: 'Trending Songs', mood: 'Sharp', style: 'cyber_neon', bpm: 116, durationSec: 30, defaultTrimStart: 0, license: 'Royalty-Free Studio License', tags: ['trending', 'glitch', 'edit', 'rgb', 'english'] },

  // ===== CINEMATIC BACKGROUND MUSIC (6) =====
  { id: 'mus-cn-01', title: 'IMAX Epic Horizon', artist: 'CinemaScore Synth', category: 'Cinematic Background Music', mood: 'Epic', style: 'imax_horizon', bpm: 88, durationSec: 40, defaultTrimStart: 0, license: 'Royalty-Free Studio License', tags: ['cinematic', '4k', 'imax', 'trailer', 'epic', 'hindi'] },
  { id: 'mus-cn-02', title: 'Slow Motion Velvet Horizon', artist: 'FilmCraft Audio', category: 'Cinematic Background Music', mood: 'Smooth', style: 'vip_slowmo', bpm: 78, durationSec: 38, defaultTrimStart: 0, license: 'Royalty-Free Studio License', tags: ['cinematic', 'slow motion', 'speed ramp', 'travel', 'english'] },
  { id: 'mus-cn-03', title: 'Dark Suspense Braam Score', artist: 'CinemaScore Synth', category: 'Cinematic Background Music', mood: 'Suspense', style: 'gangster_trap', bpm: 84, durationSec: 36, defaultTrimStart: 0, license: 'Royalty-Free Studio License', tags: ['cinematic', 'suspense', 'teaser', 'noir', 'hindi'] },
  { id: 'mus-cn-04', title: 'Golden Hour Documentary', artist: 'FilmCraft Audio', category: 'Cinematic Background Music', mood: 'Inspiring', style: 'imax_horizon', bpm: 90, durationSec: 42, defaultTrimStart: 0, license: 'Royalty-Free Studio License', tags: ['cinematic', 'story', 'documentary', 'film', 'english'] },
  { id: 'mus-cn-05', title: 'Drone Aerial 4K Theme', artist: 'CinemaScore Synth', category: 'Cinematic Background Music', mood: 'Grand', style: 'royal_brass', bpm: 86, durationSec: 40, defaultTrimStart: 2, license: 'Royalty-Free Studio License', tags: ['cinematic', 'aerial', '4k', 'drone', 'travel', 'hindi'] },
  { id: 'mus-cn-06', title: 'Ambient Future Score', artist: 'FutureGrid Lab', category: 'Cinematic Background Music', mood: 'Atmospheric', style: 'cyber_neon', bpm: 96, durationSec: 36, defaultTrimStart: 0, license: 'Royalty-Free Studio License', tags: ['cinematic', '3d', 'sci-fi', 'space', 'english'] },

  // ===== ROYAL ENTRY MUSIC (6) =====
  { id: 'mus-re-01', title: 'Royal Brass & Sub Drop', artist: 'Crown Audio Lab', category: 'Royal Entry Music', mood: 'Majestic', style: 'royal_brass', bpm: 92, durationSec: 34, defaultTrimStart: 0, license: 'Royalty-Free Studio License', tags: ['royal entry', 'royal', 'king', 'vip', 'रॉयल एंट्री', 'hindi'] },
  { id: 'mus-re-02', title: 'Imperial Throne Fanfare', artist: 'Crown Audio Lab', category: 'Royal Entry Music', mood: 'Grand', style: 'imperial_fanfare', bpm: 86, durationSec: 36, defaultTrimStart: 0, license: 'Royalty-Free Studio License', tags: ['royal entry', 'imperial', 'palace', 'throne', 'hindi'] },
  { id: 'mus-re-03', title: 'VIP Red Carpet Slow-Mo', artist: 'VibeForge Audio', category: 'Royal Entry Music', mood: 'Luxury', style: 'vip_slowmo', bpm: 80, durationSec: 34, defaultTrimStart: 0, license: 'Royalty-Free Studio License', tags: ['royal entry', 'vip', 'luxury', 'fashion', 'slowmo', 'hindi'] },
  { id: 'mus-re-04', title: 'Maharaja Arrival Beat', artist: 'Desi Bass Unit', category: 'Royal Entry Music', mood: 'Regal Power', style: 'royal_brass', bpm: 94, durationSec: 32, defaultTrimStart: 2, license: 'Royalty-Free Studio License', tags: ['royal', 'maharaja', 'entry', 'wedding', 'शाही', 'hindi'] },
  { id: 'mus-re-05', title: 'Crown Heavy Walk Drop', artist: 'Crown Audio Lab', category: 'Royal Entry Music', mood: 'Dominant', style: 'fearless_drop', bpm: 90, durationSec: 30, defaultTrimStart: 0, license: 'Royalty-Free Studio License', tags: ['royal entry', 'walk', 'boss', 'bass', 'hindi'] },
  { id: 'mus-re-06', title: 'Gold Carpet Horizon', artist: 'FilmCraft Audio', category: 'Royal Entry Music', mood: 'Iconic', style: 'imperial_fanfare', bpm: 88, durationSec: 36, defaultTrimStart: 0, license: 'Royalty-Free Studio License', tags: ['royal', '4k', 'intro', 'hero', 'hindi'] },

  // ===== BIRTHDAY & FESTIVAL SONGS (6) =====
  { id: 'mus-bf-01', title: 'Happy Birthday Chime Melody', artist: 'Public Domain / Studio', category: 'Birthday & Festival Songs', mood: 'Joyful', style: 'birthday_chime', bpm: 116, durationSec: 30, defaultTrimStart: 0, license: 'Public Domain Melody (Studio Synth)', tags: ['birthday', 'happy birthday', 'hbd', 'wish', 'जन्मदिन', 'hindi'] },
  { id: 'mus-bf-02', title: 'Festival Party Beat', artist: 'Utsav Audio Lab', category: 'Birthday & Festival Songs', mood: 'Festive', style: 'festival_party', bpm: 124, durationSec: 32, defaultTrimStart: 0, license: 'Royalty-Free Studio License', tags: ['diwali', 'holi', 'navratri', 'festival', 'party', 'hindi'] },
  { id: 'mus-bf-03', title: 'Energetic Confetti Dance', artist: 'Utsav Audio Lab', category: 'Birthday & Festival Songs', mood: 'Celebration', style: 'confetti_dance', bpm: 128, durationSec: 28, defaultTrimStart: 0, license: 'Royalty-Free Studio License', tags: ['celebration', 'birthday', 'confetti', 'dance', 'hindi'] },
  { id: 'mus-bf-04', title: 'Diwali Sparkler Groove', artist: 'Utsav Audio Lab', category: 'Birthday & Festival Songs', mood: 'Warm Festive', style: 'festival_party', bpm: 118, durationSec: 34, defaultTrimStart: 2, license: 'Royalty-Free Studio License', tags: ['diwali', 'lights', 'celebration', 'दिवाली', 'hindi'] },
  { id: 'mus-bf-05', title: 'Holi Color Burst Drop', artist: 'Desi Bass Unit', category: 'Birthday & Festival Songs', mood: 'Vibrant', style: 'confetti_dance', bpm: 126, durationSec: 30, defaultTrimStart: 0, license: 'Royalty-Free Studio License', tags: ['holi', 'colors', 'festival', 'होली', 'hindi'] },
  { id: 'mus-bf-06', title: 'Sweet Cake Wishes Loop', artist: 'Public Domain / Studio', category: 'Birthday & Festival Songs', mood: 'Sweet', style: 'birthday_chime', bpm: 112, durationSec: 32, defaultTrimStart: 0, license: 'Public Domain Melody (Studio Synth)', tags: ['birthday', 'cake', 'kids', 'friends', 'hindi'] },
];

export const SMART_MUSIC_LIBRARY: SmartMusicTrack[] = [
  ...CORE_STUDIO_TRACKS.map((t) => {
    const inferred = inferCoreTrackLanguage(t.id, t.category);
    return {
      ...t,
      language: inferred.language,
      regionProfile: inferred.regionProfile,
    };
  }),
  ...WORLD_REGIONAL_TRACKS.map((w) => ({
    id: w.id,
    title: w.title,
    artist: w.artist,
    language: w.language,
    regionProfile: w.regionProfile,
    category: w.category,
    mood: w.mood,
    style: w.style,
    bpm: w.bpm,
    durationSec: w.durationSec,
    defaultTrimStart: w.defaultTrimStart ?? 0,
    license: w.license ?? 'Royalty-Free World Studio License',
    tags: w.tags,
  })),
];

const SMART_MUSIC_BY_ID = new Map<string, SmartMusicTrack>(
  SMART_MUSIC_LIBRARY.map((t) => [t.id, t])
);

const DYNAMIC_MUSIC_BY_ID = new Map<string, SmartMusicTrack>();
const DYNAMIC_MUSIC_AUDIO_URL = new Map<string, string>();
let dynamicMusicList: SmartMusicTrack[] = [];

/** Registers admin-added or user-added licensed tracks so they work across cards, preview, editor, and export. */
export function registerDynamicMusicTracks(
  tracks: Array<SmartMusicTrack & { audioUrl?: string; fallbackWavTrackId?: string }>
): void {
  DYNAMIC_MUSIC_BY_ID.clear();
  DYNAMIC_MUSIC_AUDIO_URL.clear();
  dynamicMusicList = [];
  for (const t of tracks) {
    const { audioUrl, fallbackWavTrackId, ...clean } = t;
    DYNAMIC_MUSIC_BY_ID.set(clean.id, clean);
    dynamicMusicList.push(clean);
    if (audioUrl) {
      DYNAMIC_MUSIC_AUDIO_URL.set(clean.id, audioUrl);
    } else if (fallbackWavTrackId) {
      DYNAMIC_MUSIC_AUDIO_URL.set(clean.id, `/api/music/${encodeURIComponent(fallbackWavTrackId)}.wav`);
    }
  }
}

export function getAllAvailableMusicTracks(): SmartMusicTrack[] {
  return dynamicMusicList.length > 0
    ? [...dynamicMusicList, ...SMART_MUSIC_LIBRARY]
    : SMART_MUSIC_LIBRARY;
}

export function resolveTrackAudioUrl(trackId?: string): string {
  if (!trackId) return '';
  const customUrl = DYNAMIC_MUSIC_AUDIO_URL.get(trackId);
  if (customUrl) return customUrl;
  if (SMART_MUSIC_BY_ID.has(trackId)) {
    return `/api/music/${encodeURIComponent(trackId)}.wav`;
  }
  return '';
}

export function findMusicById(id?: string): SmartMusicTrack | undefined {
  if (!id) return undefined;
  return DYNAMIC_MUSIC_BY_ID.get(id) || SMART_MUSIC_BY_ID.get(id);
}

/** Visual artwork metadata for crisp themed album-cover thumbnails on every song card */
export function getMusicCategoryVisuals(category: Exclude<MusicCategory, 'All'>): {
  from: string;
  to: string;
  accent: string;
  badge: string;
} {
  switch (category) {
    case 'Rangdari Songs':
      return { from: '#3f0a0a', to: '#111827', accent: '#ef4444', badge: '🔥' };
    case 'Attitude Songs':
      return { from: '#2e1065', to: '#0f172a', accent: '#a855f7', badge: '😎' };
    case 'Bajrang Bali Bhajans':
      return { from: '#7c2d12', to: '#431407', accent: '#f97316', badge: '🙏' };
    case 'Mahadev Bhajans':
      return { from: '#1e1b4b', to: '#0c4a6e', accent: '#38bdf8', badge: '🔱' };
    case 'Romantic Songs':
      return { from: '#831843', to: '#3b0764', accent: '#f472b6', badge: '❤️' };
    case 'Sad Songs':
      return { from: '#0f172a', to: '#1e293b', accent: '#60a5fa', badge: '💔' };
    case 'Trending Songs':
      return { from: '#064e3b', to: '#0f172a', accent: '#34d399', badge: '⚡' };
    case 'Cinematic Background Music':
      return { from: '#1e293b', to: '#090d16', accent: '#f59e0b', badge: '🎬' };
    case 'Royal Entry Music':
      return { from: '#713f12', to: '#1c1917', accent: '#fbbf24', badge: '👑' };
    case 'Birthday & Festival Songs':
      return { from: '#701a75', to: '#312e81', accent: '#e879f9', badge: '🎉' };
  }
}

export function getLanguageBadge(lang: string): string {
  const found = BUILTIN_MUSIC_LANGUAGES.find(
    (l) => l.id.toLowerCase() === lang.toLowerCase() || l.label.toLowerCase() === lang.toLowerCase()
  );
  return found?.badge || '🌐';
}

/** Deterministic string hash for gentle variety across equally well-matched songs of the same theme */
function stableHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export interface DetectedMusicTheme {
  theme: AudioThemeId | 'trending';
  label: string;
  emoji: string;
  confidence: 'high' | 'medium' | 'low';
  allowedCategories: Array<Exclude<MusicCategory, 'All'>>;
  preferredLanguages: string[];
  reason: string;
}

export const SELECTABLE_MUSIC_THEMES: Array<{
  id: AudioThemeId | 'trending';
  label: string;
  emoji: string;
}> = [
  { id: 'rangdari', label: 'Rangdari / Attitude', emoji: '🔥' },
  { id: 'bajrang_bali', label: 'Bajrang Bali Bhakti', emoji: '🙏' },
  { id: 'mahadev', label: 'Mahadev / Shiv', emoji: '🔱' },
  { id: 'royal_entry', label: 'Royal Entry', emoji: '👑' },
  { id: 'love_romantic', label: 'Romantic / Wedding', emoji: '❤️' },
  { id: 'sad_emotional', label: 'Sad / Emotional', emoji: '💔' },
  { id: 'birthday_celebration', label: 'Birthday / Festival', emoji: '🎉' },
  { id: 'trending', label: 'Trending / Reels', emoji: '⚡' },
  { id: 'cinematic', label: 'Cinematic / 4K', emoji: '🎬' },
];

export function detectTemplateMusicTheme(
  tpl: StudioTemplate,
  overrideTheme?: AudioThemeId | 'trending' | null
): DetectedMusicTheme {
  if (overrideTheme) {
    switch (overrideTheme) {
      case 'rangdari':
        return { theme: 'rangdari', label: 'Rangdari & Attitude', emoji: '🔥', confidence: 'high', allowedCategories: ['Rangdari Songs', 'Attitude Songs'], preferredLanguages: ['Bhojpuri', 'Hindi', 'Punjabi', 'Haryanvi'], reason: 'Manual theme selection' };
      case 'bajrang_bali':
        return { theme: 'bajrang_bali', label: 'Bajrang Bali Bhakti', emoji: '🙏', confidence: 'high', allowedCategories: ['Bajrang Bali Bhajans'], preferredLanguages: ['Hindi', 'Sanskrit', 'Bhojpuri'], reason: 'Manual theme selection' };
      case 'mahadev':
        return { theme: 'mahadev', label: 'Mahadev / Shiv Bhakti', emoji: '🔱', confidence: 'high', allowedCategories: ['Mahadev Bhajans'], preferredLanguages: ['Hindi', 'Sanskrit', 'Bhojpuri'], reason: 'Manual theme selection' };
      case 'royal_entry':
        return { theme: 'royal_entry', label: 'Royal Entry', emoji: '👑', confidence: 'high', allowedCategories: ['Royal Entry Music', 'Cinematic Background Music'], preferredLanguages: ['Hindi', 'Rajasthani', 'Punjabi', 'English'], reason: 'Manual theme selection' };
      case 'love_romantic':
        return { theme: 'love_romantic', label: 'Romantic & Wedding', emoji: '❤️', confidence: 'high', allowedCategories: ['Romantic Songs'], preferredLanguages: ['Hindi', 'Bhojpuri', 'Punjabi', 'Urdu', 'English'], reason: 'Manual theme selection' };
      case 'sad_emotional':
        return { theme: 'sad_emotional', label: 'Sad & Emotional', emoji: '💔', confidence: 'high', allowedCategories: ['Sad Songs'], preferredLanguages: ['Hindi', 'Bhojpuri', 'Urdu', 'Punjabi', 'Bengali'], reason: 'Manual theme selection' };
      case 'birthday_celebration':
        return { theme: 'birthday_celebration', label: 'Birthday & Celebration', emoji: '🎉', confidence: 'high', allowedCategories: ['Birthday & Festival Songs'], preferredLanguages: ['Hindi', 'Bhojpuri', 'Punjabi', 'Gujarati', 'English'], reason: 'Manual theme selection' };
      case 'trending':
        return { theme: 'trending', label: 'Trending Reels / Shorts', emoji: '⚡', confidence: 'high', allowedCategories: ['Trending Songs', 'Cinematic Background Music'], preferredLanguages: ['Hindi', 'Bhojpuri', 'Punjabi', 'English', 'Korean'], reason: 'Manual theme selection' };
      default:
        return { theme: 'cinematic', label: 'Cinematic 4K', emoji: '🎬', confidence: 'high', allowedCategories: ['Cinematic Background Music', 'Trending Songs'], preferredLanguages: ['Hindi', 'English', 'Japanese', 'Arabic'], reason: 'Manual theme selection' };
    }
  }

  const hay = `${tpl.name} ${tpl.subcategory} ${tpl.mood || ''} ${tpl.keywords.join(' ')}`.toLowerCase();
  const isBirthday = /birthday|janmdin|जन्मदिन|hbd/.test(hay);

  // Explicit language preference hints in template name/keywords
  const langHints: string[] = [];
  if (/bhojpuri|भोजपुरी|purvanchal|chhath/.test(hay)) langHints.push('Bhojpuri');
  if (/punjabi|पंजाबी|bhangra/.test(hay)) langHints.push('Punjabi');
  if (/haryanvi|हरियाणवी/.test(hay)) langHints.push('Haryanvi');
  if (/rajasthani|राजस्थानी|rajputana|marwadi/.test(hay)) langHints.push('Rajasthani');
  if (/tamil|தமிழ்/.test(hay)) langHints.push('Tamil');
  if (/telugu|తెలుగు/.test(hay)) langHints.push('Telugu');
  if (/marathi|मराठी/.test(hay)) langHints.push('Marathi');
  if (/bengali|bangla|বাংলা/.test(hay)) langHints.push('Bengali');
  if (/gujarati|ગુજરાતી|garba/.test(hay)) langHints.push('Gujarati');
  if (/sanskrit|संस्कृत|stotram/.test(hay)) langHints.push('Sanskrit');
  if (/urdu|اردو|ghazal/.test(hay)) langHints.push('Urdu');
  if (/arabic|अरबी|habibi/.test(hay)) langHints.push('Arabic');
  if (/korean|kpop|kdrama/.test(hay)) langHints.push('Korean');
  if (/japanese|anime|samurai/.test(hay)) langHints.push('Japanese');
  if (/spanish|latin|fiesta/.test(hay)) langHints.push('Spanish');

  // Strict precedence: Devotional ALWAYS beats attitude/rangdari so zero mismatched bhakti/rangdari cross-over!
  if (/bajrang|hanuman|बजरंग|हनुमान|chalisa|anjaney/.test(hay)) {
    return {
      theme: 'bajrang_bali',
      label: 'Bajrang Bali Bhakti',
      emoji: '🙏',
      confidence: 'high',
      allowedCategories: ['Bajrang Bali Bhajans'],
      preferredLanguages: [...langHints, 'Hindi', 'Sanskrit', 'Bhojpuri'],
      reason: 'Detected Hanuman / Bajrang Bali devotional theme',
    };
  }
  if (/mahadev|mahakal|shiv|bhole|महादेव|शिव|तांडव|tandav|shambhu|kailash/.test(hay)) {
    return {
      theme: 'mahadev',
      label: 'Mahadev / Shiv Bhakti',
      emoji: '🔱',
      confidence: 'high',
      allowedCategories: ['Mahadev Bhajans'],
      preferredLanguages: [...langHints, 'Hindi', 'Sanskrit', 'Bhojpuri'],
      reason: 'Detected Mahadev / Shiv devotional theme',
    };
  }
  if (/rangdari|रंगदारी|dabang|bhaukal|gangster|mafia|beast/.test(hay)) {
    return {
      theme: 'rangdari',
      label: 'Rangdari & Attitude',
      emoji: '🔥',
      confidence: 'high',
      allowedCategories: ['Rangdari Songs', 'Attitude Songs'],
      preferredLanguages: [...langHints, 'Bhojpuri', 'Hindi', 'Punjabi', 'Haryanvi'],
      reason: 'Detected Rangdari / Attitude theme — Bhojpuri & Hindi power beats prioritized',
    };
  }

  const theme = detectAudioTheme(tpl);
  switch (theme) {
    case 'rangdari':
      return {
        theme: 'rangdari',
        label: 'Attitude & Swag',
        emoji: '😎',
        confidence: 'high',
        allowedCategories: ['Attitude Songs', 'Rangdari Songs'],
        preferredLanguages: [...langHints, 'Hindi', 'Bhojpuri', 'Punjabi', 'Haryanvi'],
        reason: 'Detected Attitude / Swag style',
      };
    case 'bajrang_bali':
      return {
        theme: 'bajrang_bali',
        label: 'Bajrang Bali Bhakti',
        emoji: '🙏',
        confidence: 'high',
        allowedCategories: ['Bajrang Bali Bhajans'],
        preferredLanguages: [...langHints, 'Hindi', 'Sanskrit', 'Bhojpuri'],
        reason: 'Detected devotional Hanuman theme',
      };
    case 'mahadev':
      return {
        theme: 'mahadev',
        label: 'Mahadev / Shiv Bhakti',
        emoji: '🔱',
        confidence: 'high',
        allowedCategories: ['Mahadev Bhajans'],
        preferredLanguages: [...langHints, 'Hindi', 'Sanskrit', 'Bhojpuri'],
        reason: 'Detected Shiva / Mahadev theme',
      };
    case 'royal_entry':
      return {
        theme: 'royal_entry',
        label: 'Royal Entry',
        emoji: '👑',
        confidence: 'high',
        allowedCategories: isBirthday
          ? ['Royal Entry Music', 'Birthday & Festival Songs', 'Cinematic Background Music']
          : ['Royal Entry Music', 'Cinematic Background Music'],
        preferredLanguages: [...langHints, 'Hindi', 'Rajasthani', 'Punjabi', 'Bhojpuri'],
        reason: isBirthday ? 'Detected Royal Birthday hybrid entry' : 'Detected Royal / VIP entry theme',
      };
    case 'sad_emotional':
      return {
        theme: 'sad_emotional',
        label: 'Sad & Emotional',
        emoji: '💔',
        confidence: 'high',
        allowedCategories: ['Sad Songs'],
        preferredLanguages: [...langHints, 'Hindi', 'Bhojpuri', 'Urdu', 'Punjabi'],
        reason: 'Detected emotional / sad mood',
      };
    case 'love_romantic':
      return {
        theme: 'love_romantic',
        label: 'Romantic & Wedding',
        emoji: '❤️',
        confidence: 'high',
        allowedCategories: ['Romantic Songs'],
        preferredLanguages: [...langHints, 'Hindi', 'Bhojpuri', 'Punjabi', 'Urdu'],
        reason: 'Detected romantic / wedding style',
      };
    case 'birthday_celebration':
      return {
        theme: 'birthday_celebration',
        label: 'Birthday & Festival',
        emoji: '🎉',
        confidence: 'high',
        allowedCategories: ['Birthday & Festival Songs'],
        preferredLanguages: [...langHints, 'Hindi', 'Bhojpuri', 'Punjabi', 'Gujarati', 'English'],
        reason: 'Detected birthday / celebration theme',
      };
    default: {
      if (/reel|shorts|viral|trend|instagram|tiktok/.test(hay)) {
        return {
          theme: 'trending',
          label: 'Trending Reels / Shorts',
          emoji: '⚡',
          confidence: 'medium',
          allowedCategories: ['Trending Songs', 'Cinematic Background Music'],
          preferredLanguages: [...langHints, 'Hindi', 'English', 'Bhojpuri', 'Punjabi'],
          reason: 'Detected short-form trending style',
        };
      }
      const hasCinematicHint = /cinematic|4k|imax|trailer|drone|film|slow\s*mo|3d|neon|edit/.test(hay);
      return {
        theme: 'cinematic',
        label: 'Cinematic 4K',
        emoji: '🎬',
        confidence: hasCinematicHint ? 'medium' : 'low',
        allowedCategories: ['Cinematic Background Music', 'Trending Songs'],
        preferredLanguages: [...langHints, 'Hindi', 'English'],
        reason: hasCinematicHint ? 'Detected cinematic style' : 'Theme is broad — you can pick an exact theme anytime',
      };
    }
  }
}

/** Returns ONLY the strictly matching music categories for a template (AI never suggests unrelated songs) */
export function getAllowedCategoriesForTemplate(tpl: StudioTemplate): Array<Exclude<MusicCategory, 'All'>> {
  return detectTemplateMusicTheme(tpl).allowedCategories;
}

export interface ScoredMusicTrack {
  track: SmartMusicTrack;
  matchScore: number; // 65..99
  isPrimaryCategory: boolean;
  isTrending: boolean;
}

const TRENDING_TRACK_IDS = new Set([
  'mus-rg-01', 'mus-rg-02', 'mus-at-01', 'mus-bb-01', 'mus-bb-02',
  'mus-mh-01', 'mus-mh-03', 'mus-re-01', 'mus-rm-01', 'mus-rm-02',
  'mus-sd-01', 'mus-tr-01', 'mus-tr-02', 'mus-cn-01', 'mus-bf-01', 'mus-bf-02',
  'w-bho-01', 'w-bho-02', 'w-bho-04', 'w-bho-05', 'w-pun-01', 'w-pun-02',
  'w-har-01', 'w-raj-01', 'w-tam-01', 'w-tel-02', 'w-mar-01', 'w-guj-01',
  'w-san-01', 'w-ara-01', 'w-kor-01', 'w-jpn-01', 'w-spa-01',
]);

function scoreTrackForTemplate(
  tpl: StudioTemplate,
  track: SmartMusicTrack,
  detected: DetectedMusicTheme
): number {
  const catRank = detected.allowedCategories.indexOf(track.category);
  if (catRank === -1) return 0;

  let score = catRank === 0 ? 84 : 74;
  const hay = `${tpl.name} ${tpl.subcategory} ${tpl.description} ${tpl.mood || ''} ${tpl.keywords.join(' ')}`.toLowerCase();
  const trackWords = [track.title, track.mood, track.language, ...track.tags].join(' ').toLowerCase();

  // Language preference boost (e.g. Bhojpuri & Hindi boost on Rangdari templates!)
  const langIdx = detected.preferredLanguages.findIndex((l) => l.toLowerCase() === track.language.toLowerCase());
  if (langIdx === 0) score += 6;
  else if (langIdx === 1) score += 4;
  else if (langIdx >= 2) score += 2;

  // Direct semantic keyword hits
  if (/bhaukal|भौकाल/.test(hay) && /bhaukal/.test(trackWords)) score += 10;
  if (/dabang/.test(hay) && /dabang/.test(trackWords)) score += 10;
  if (/gangster|mafia|noir|underworld/.test(hay) && /gangster|mafia|dark/.test(trackWords)) score += 10;
  if (/sher|lion/.test(hay) && /sher|lion/.test(trackWords)) score += 9;
  if (/sigma|walk/.test(hay) && /sigma|walk/.test(trackWords)) score += 9;
  if (/swag|street/.test(hay) && /swag|street/.test(trackWords)) score += 8;
  if (/chalisa/.test(hay) && /chalisa/.test(trackWords)) score += 10;
  if (/dhol|shankh|temple|bell/.test(hay) && /dhol|shankh|bell/.test(trackWords)) score += 9;
  if (/sankat|peace|morning|aarti/.test(hay) && /peace|sankat|aarti|morning/.test(trackWords)) score += 9;
  if (/jai shri ram|victory/.test(hay) && /ram|victory/.test(trackWords)) score += 9;
  if (/tandav|तांडव/.test(hay) && /tandav/.test(trackWords)) score += 10;
  if (/kailash|om|meditat/.test(hay) && /kailash|om/.test(trackWords)) score += 10;
  if (/mahakal|trance/.test(hay) && /mahakal|trance/.test(trackWords)) score += 10;
  if (/shambhu/.test(hay) && /shambhu/.test(trackWords)) score += 10;
  if (/wedding|shaadi|bride|groom/.test(hay) && /wedding|shaadi/.test(trackWords)) score += 10;
  if (/flute|moonlight|dream/.test(hay) && /flute|moonlight|dreamy/.test(trackWords)) score += 8;
  if (/rain|बारिश/.test(hay) && /rain/.test(trackWords)) score += 10;
  if (/breakup|heartbreak|dard|दर्द/.test(hay) && /heartbreak|broken|dard/.test(trackWords)) score += 9;
  if (/piano/.test(hay) && /piano/.test(trackWords)) score += 8;
  if (/diwali|दिवाली/.test(hay) && /diwali/.test(trackWords)) score += 10;
  if (/holi|होली/.test(hay) && /holi/.test(trackWords)) score += 10;
  if (/festival|navratri|celebration/.test(hay) && /festival|celebration|garba/.test(trackWords)) score += 8;
  if (/birthday|janmdin|hbd|जन्मदिन/.test(hay) && /birthday|happy birthday|janmdin/.test(trackWords)) score += 10;
  if (/vip|red carpet|luxury/.test(hay) && /vip|luxury/.test(trackWords)) score += 10;
  if (/throne|imperial|palace/.test(hay) && /imperial|throne|palace/.test(trackWords)) score += 10;
  if (/maharaja/.test(hay) && /maharaja/.test(trackWords)) score += 10;
  if (/reel|viral|instagram/.test(hay) && /viral|reel/.test(trackWords)) score += 9;
  if (/shorts|youtube/.test(hay) && /shorts|hook/.test(trackWords)) score += 9;
  if (/3d|cyber|neon|glitch/.test(hay) && /3d|cyber|neon|glitch/.test(trackWords)) score += 10;
  if (/slow motion|slowmo|slow-mo/.test(hay) && /slow/.test(trackWords)) score += 9;
  if (/aerial|drone|4k/.test(hay) && /aerial|drone|imax|4k/.test(trackWords)) score += 8;

  // Token overlap bonus
  for (const tag of track.tags) {
    if (tag.length >= 3 && hay.includes(tag.toLowerCase())) {
      score += 2;
    }
  }

  // BPM affinity bonus
  if (tpl.bpm) {
    const diff = Math.abs(tpl.bpm - track.bpm);
    if (diff <= 6) score += 4;
    else if (diff <= 14) score += 2;
  }

  // Deterministic variety tiebreaker (0..5) so sibling templates pick varied authentic songs instead of repeating one track
  const tie = stableHash(`${tpl.id}:${track.id}`) % 6;
  return Math.min(99, score + tie);
}

/** Strict AI song recommendations matched ONLY to the selected template's theme, mood & BPM */
export function getRecommendedSongsForTemplate(
  tpl: StudioTemplate,
  limit = 16,
  overrideTheme?: AudioThemeId | 'trending' | null,
  extraTracks: SmartMusicTrack[] = []
): ScoredMusicTrack[] {
  const detected = detectTemplateMusicTheme(tpl, overrideTheme);
  const pool = extraTracks.length > 0 ? [...extraTracks, ...SMART_MUSIC_LIBRARY] : SMART_MUSIC_LIBRARY;
  const matched = pool
    .filter((track) => detected.allowedCategories.includes(track.category))
    .map((track) => ({
      track,
      matchScore: scoreTrackForTemplate(tpl, track, detected),
      isPrimaryCategory: track.category === detected.allowedCategories[0],
      isTrending: TRENDING_TRACK_IDS.has(track.id),
    }))
    .sort((a, b) => b.matchScore - a.matchScore || (b.isTrending ? 1 : 0) - (a.isTrending ? 1 : 0));

  return matched.slice(0, Math.max(1, limit));
}

const defaultSongCache = new WeakMap<StudioTemplate, SmartMusicTrack>();

export interface StrictSongResolution {
  track: SmartMusicTrack | null;
  status: 'linked' | 'missing' | 'mismatch' | 'unassigned';
  reason: string;
}

/**
 * Strict 1-to-1 song lookup for a template.
 * Returns null if an explicit assignedMusicId is missing or mismatches the template's musicLanguage
 * so no wrong song is ever silently substituted.
 */
export function resolveStrictAssignedSong(tpl: StudioTemplate): SmartMusicTrack | null {
  if (!tpl.assignedMusicId) return null;
  const exact = findMusicById(tpl.assignedMusicId);
  if (!exact) return null;
  if (tpl.musicLanguage && exact.language.toLowerCase() !== tpl.musicLanguage.toLowerCase()) {
    return null;
  }
  return exact;
}

/** Detailed song link status used by Template cards, Auto-Editor, and Admin Panel. */
export function getStrictSongLinkStatus(tpl: StudioTemplate): StrictSongResolution {
  if (!tpl.assignedMusicId) {
    return { track: null, status: 'unassigned', reason: 'No song ID linked to this template' };
  }
  const exact = findMusicById(tpl.assignedMusicId);
  if (!exact) {
    return { track: null, status: 'missing', reason: `Assigned track "${tpl.assignedMusicId}" not found` };
  }
  if (tpl.musicLanguage && exact.language.toLowerCase() !== tpl.musicLanguage.toLowerCase()) {
    return {
      track: null,
      status: 'mismatch',
      reason: `Language mismatch: template=${tpl.musicLanguage}, track=${exact.language}`,
    };
  }
  return { track: exact, status: 'linked', reason: `Locked to ${exact.id} (${exact.language})` };
}

/**
 * Default song resolver for a template.
 * Always prioritizes exact unique-ID link (resolveStrictAssignedSong).
 * Never substitutes a wrong-language song when an explicit assignedMusicId is missing or mismatched.
 */
export function getDefaultSongForTemplate(tpl: StudioTemplate): SmartMusicTrack {
  const status = getStrictSongLinkStatus(tpl);
  if (status.track) {
    defaultSongCache.set(tpl, status.track);
    return status.track;
  }
  const cached = defaultSongCache.get(tpl);
  if (cached && (!tpl.musicLanguage || cached.language.toLowerCase() === tpl.musicLanguage.toLowerCase())) {
    return cached;
  }
  if (tpl.musicLanguage) {
    const langLower = tpl.musicLanguage.toLowerCase();
    const detected = detectTemplateMusicTheme(tpl);
    const pool = getAllAvailableMusicTracks();
    const sameLangCat = pool.find(
      (t) => t.language.toLowerCase() === langLower && detected.allowedCategories.includes(t.category)
    );
    const sameLang = sameLangCat || pool.find((t) => t.language.toLowerCase() === langLower);
    if (sameLang) {
      defaultSongCache.set(tpl, sameLang);
      return sameLang;
    }
  }
  const recs = getRecommendedSongsForTemplate(tpl, 1);
  const picked = recs[0]?.track || SMART_MUSIC_LIBRARY[0];
  defaultSongCache.set(tpl, picked);
  return picked;
}

const RECENT_MUSIC_HISTORY_KEY = 'vision_recent_music_ids_v1';

export function readRecentMusicIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(RECENT_MUSIC_HISTORY_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function recordPlayedMusicId(trackId: string): void {
  if (typeof window === 'undefined' || !trackId) return;
  try {
    const prev = readRecentMusicIds().filter((id) => id !== trackId);
    const next = [trackId, ...prev].slice(0, 18);
    window.localStorage.setItem(RECENT_MUSIC_HISTORY_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}

/**
 * Picks a FRESH, genuinely DIFFERENT theme-matched song every time a template is opened or a new video is uploaded!
 * Never repeats the immediately previous song when other matching songs exist.
 */
export function pickFreshSongForTemplate(
  tpl: StudioTemplate,
  opts?: {
    overrideTheme?: AudioThemeId | 'trending' | null;
    excludeIds?: string[];
    preferredLanguage?: string;
    extraTracks?: SmartMusicTrack[];
  }
): SmartMusicTrack {
  const candidates = getRecommendedSongsForTemplate(
    tpl,
    40,
    opts?.overrideTheme,
    opts?.extraTracks ?? []
  ).map((r) => r.track);

  if (candidates.length === 0) return SMART_MUSIC_LIBRARY[0];

  const recent = new Set<string>([...readRecentMusicIds(), ...(opts?.excludeIds ?? [])]);
  let freshPool = candidates.filter((t) => !recent.has(t.id));

  // If user cycled through the entire category pool, allow older songs but STILL exclude the exact last-played song!
  if (freshPool.length === 0) {
    const immediateExcludes = new Set<string>([...(opts?.excludeIds ?? []), readRecentMusicIds()[0] || '']);
    freshPool = candidates.filter((t) => !immediateExcludes.has(t.id));
  }
  if (freshPool.length === 0) freshPool = candidates;

  // Prefer AI-detected language (e.g., Bhojpuri for Rangdari, Hindi/Sanskrit for Bhakti) when available
  if (opts?.preferredLanguage) {
    const langLower = opts.preferredLanguage.toLowerCase();
    const langMatches = freshPool.filter((t) => t.language.toLowerCase() === langLower);
    if (langMatches.length > 0) freshPool = langMatches;
  }

  // Pick a fresh track rotating cleanly across the top matching candidates
  const pickIndex = Math.floor(Math.random() * Math.min(freshPool.length, 6));
  const chosen = freshPool[pickIndex] || freshPool[0];
  recordPlayedMusicId(chosen.id);
  return chosen;
}

// Multilingual Hindi / Bhojpuri / Hinglish / English / World semantic synonym groups
const MUSIC_SYNONYM_GROUPS: string[][] = [
  ['rangdari', 'रंगदारी', 'dabang', 'दबंग', 'bhaukal', 'भौकाल', 'don', 'mafia', 'gangster', 'boss', 'mass'],
  ['attitude', 'एटीट्यूड', 'swag', 'sigma', 'rules', 'fearless', 'bold', 'sher', 'lion'],
  ['bajrang', 'hanuman', 'हनुमान', 'बजरंग', 'बजरंगबली', 'chalisa', 'sankat', 'राम', 'ram', 'aarti', 'tuesday', 'anjaney'],
  ['mahadev', 'महादेव', 'shiv', 'shiva', 'शिव', 'bholenath', 'mahakal', 'tandav', 'तांडव', 'damru', 'om', 'kailash', 'shambhu', 'sawan', 'bol bam'],
  ['royal', 'रॉयल', 'king', 'maharaja', 'vip', 'crown', 'imperial', 'luxury', 'शाही', 'shahi', 'entry', 'baraat', 'darbar'],
  ['romantic', 'love', 'प्यार', 'pyaar', 'couple', 'wedding', 'shaadi', 'flute', 'ishq', 'bride', 'anniversary', 'melody'],
  ['sad', 'दर्द', 'emotional', 'alone', 'dard', 'breakup', 'heartbreak', 'tears', 'lonely', 'shayari', 'rain', 'bewafa', 'ghazal'],
  ['birthday', 'जन्मदिन', 'janmdin', 'hbd', 'cake', 'party', 'festival', 'diwali', 'दिवाली', 'holi', 'होली', 'celebration', 'garba', 'bihu', 'pongal', 'onam', 'fiesta'],
  ['trending', 'viral', 'reel', 'reels', 'instagram', 'shorts', 'youtube', 'beat', 'dance', 'neon', '3d', 'kpop', 'anime'],
  ['cinematic', '4k', 'imax', 'trailer', 'epic', 'slowmo', 'slow', 'drone', 'film', 'suspense'],
  ['bhojpuri', 'भोजपुरी', 'purvanchal', 'bihar', 'up', 'bhojpur'],
  ['punjabi', 'पंजाबी', 'ਪੰਜਾਬੀ', 'bhangra', 'jatt'],
  ['haryanvi', 'हरियाणवी', 'haryana', 'jaat'],
  ['rajasthani', 'राजस्थानी', 'marwadi', 'rajputana', 'ghoomar'],
  ['english', 'अंग्रेजी', 'hollywood', 'edm', 'pop'],
  ['tamil', 'तमिल', 'தமிழ்', 'kollywood'],
  ['telugu', 'तेलुगु', 'తెలుగు', 'tollywood'],
  ['kannada', 'कन्नड़', 'ಕನ್ನಡ', 'sandalwood'],
  ['malayalam', 'मलयालम', 'മലയാളം', 'kerala'],
  ['marathi', 'मराठी', 'dhol tasha'],
  ['bengali', 'bangla', 'बंगाली', 'বাংলা', 'puja'],
  ['gujarati', 'गुजराती', 'ગુજરાતી', 'dandiya', 'navratri'],
  ['urdu', 'उर्दू', 'اردو', 'sufi'],
  ['assamese', 'असमिया', 'অসমীয়া', 'assam'],
  ['odia', 'oriya', 'ओड़िया', 'ଓଡ଼ିଆ', 'puri'],
  ['sanskrit', 'संस्कृत', 'mantra', 'shloka', 'stotram'],
  ['nepali', 'नेपाली', 'nepal', 'madal'],
  ['arabic', 'अरबी', 'العربية', 'oud', 'habibi'],
  ['korean', 'कोरियन', '한국어', 'seoul', 'kdrama'],
  ['japanese', 'जापानी', '日本語', 'tokyo', 'taiko', 'sakura'],
  ['spanish', 'स्पेनिश', 'español', 'latin', 'flamenco'],
];

function expandSearchToken(tok: string): string[] {
  const out = new Set<string>([tok]);
  for (const group of MUSIC_SYNONYM_GROUPS) {
    if (group.some((g) => g.includes(tok) || tok.includes(g))) {
      group.forEach((g) => out.add(g));
    }
  }
  return Array.from(out);
}

/** Real-time smart song search across name, singer/artist, language, category, mood & native-script synonyms */
export function searchMusicLibrary(
  query: string,
  category: MusicCategory = 'All',
  language = 'All',
  extraTracks: SmartMusicTrack[] = [],
  priorityCategories: Array<Exclude<MusicCategory, 'All'>> = []
): SmartMusicTrack[] {
  const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const langLower = language.trim().toLowerCase();
  const pool = extraTracks.length > 0 ? [...extraTracks, ...SMART_MUSIC_LIBRARY] : SMART_MUSIC_LIBRARY;

  const filtered = pool.filter((track) => {
    if (category !== 'All' && track.category !== category) return false;
    if (langLower && langLower !== 'all') {
      const tLang = (track.language || '').toLowerCase();
      if (tLang !== langLower) return false;
    }
    if (tokens.length === 0) return true;
    const hay = [track.title, track.artist, track.language, track.category, track.mood, ...track.tags].join(' ').toLowerCase();
    return tokens.every((tok) => {
      const variants = expandSearchToken(tok);
      return variants.some((v) => hay.includes(v));
    });
  });

  if (priorityCategories.length === 0) return filtered;

  return filtered.sort((a, b) => {
    const aIdx = priorityCategories.indexOf(a.category);
    const bIdx = priorityCategories.indexOf(b.category);
    const aRank = aIdx === -1 ? 99 : aIdx;
    const bRank = bIdx === -1 ? 99 : bIdx;
    if (aRank !== bRank) return aRank - bRank;
    if (Boolean(a.isUserCustom) !== Boolean(b.isUserCustom)) return a.isUserCustom ? -1 : 1;
    return 0;
  });
}

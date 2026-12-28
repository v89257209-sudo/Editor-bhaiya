import type { MusicTrackStyle } from './themeAudioPacks';

export type MusicRegionProfile =
  | 'hindi'
  | 'bhojpuri'
  | 'punjabi'
  | 'haryanvi'
  | 'rajasthani'
  | 'english'
  | 'south_carnatic'
  | 'marathi'
  | 'bengali'
  | 'gujarati'
  | 'urdu'
  | 'assamese'
  | 'odia'
  | 'sanskrit'
  | 'nepali'
  | 'arabic'
  | 'korean'
  | 'japanese'
  | 'spanish'
  | 'french'
  | 'turkish'
  | 'afro'
  | 'portuguese'
  | 'russian'
  | 'persian'
  | 'indonesian'
  | 'italian'
  | 'global';

export interface MusicLanguageMeta {
  id: string;
  label: string;
  nativeLabel: string;
  badge: string;
  regionProfile: MusicRegionProfile;
  aliases: string[];
}

export const BUILTIN_MUSIC_LANGUAGES: MusicLanguageMeta[] = [
  { id: 'All', label: 'All Languages', nativeLabel: 'सभी भाषाएँ', badge: '🌍', regionProfile: 'global', aliases: ['all', 'world', 'sabhi', 'duniya'] },
  { id: 'Bhojpuri', label: 'Bhojpuri', nativeLabel: 'भोजपुरी', badge: '🔥', regionProfile: 'bhojpuri', aliases: ['bhojpuri', 'भोजपुरी', 'purvanchal', 'up', 'bihar', 'bhojpur'] },
  { id: 'Hindi', label: 'Hindi', nativeLabel: 'हिंदी', badge: '🇮🇳', regionProfile: 'hindi', aliases: ['hindi', 'हिंदी', 'हिन्दी', 'bollywood', 'desi', 'hindustani'] },
  { id: 'Punjabi', label: 'Punjabi', nativeLabel: 'पंजाबी', badge: '🥁', regionProfile: 'punjabi', aliases: ['punjabi', 'पंजाबी', 'ਪੰਜਾਬੀ', 'bhangra', 'punjab', 'jatt'] },
  { id: 'Haryanvi', label: 'Haryanvi', nativeLabel: 'हरियाणवी', badge: '💪', regionProfile: 'haryanvi', aliases: ['haryanvi', 'हरियाणवी', 'haryana', 'jaat', 'desi'] },
  { id: 'Rajasthani', label: 'Rajasthani', nativeLabel: 'राजस्थानी', badge: '👑', regionProfile: 'rajasthani', aliases: ['rajasthani', 'राजस्थानी', 'marwadi', 'marwari', 'rajputana', 'ghoomar'] },
  { id: 'English', label: 'English', nativeLabel: 'English', badge: '🎧', regionProfile: 'english', aliases: ['english', 'अंग्रेजी', 'hollywood', 'pop', 'edm', 'trap'] },
  { id: 'Tamil', label: 'Tamil', nativeLabel: 'தமிழ்', badge: '⚡', regionProfile: 'south_carnatic', aliases: ['tamil', 'तमिल', 'தமிழ்', 'kollywood', 'chennai', 'mass'] },
  { id: 'Telugu', label: 'Telugu', nativeLabel: 'తెలుగు', badge: '🎬', regionProfile: 'south_carnatic', aliases: ['telugu', 'तेलुगु', 'తెలుగు', 'tollywood', 'hyderabad'] },
  { id: 'Kannada', label: 'Kannada', nativeLabel: 'ಕನ್ನಡ', badge: '🦁', regionProfile: 'south_carnatic', aliases: ['kannada', 'कन्नड़', 'ಕನ್ನಡ', 'sandalwood', 'karnataka'] },
  { id: 'Malayalam', label: 'Malayalam', nativeLabel: 'മലയാളം', badge: '🌴', regionProfile: 'south_carnatic', aliases: ['malayalam', 'मलयालम', 'മലയാളം', 'mollywood', 'kerala'] },
  { id: 'Marathi', label: 'Marathi', nativeLabel: 'मराठी', badge: '🚩', regionProfile: 'marathi', aliases: ['marathi', 'मराठी', 'dhol tasha', 'maharashtra', 'lavani'] },
  { id: 'Bengali', label: 'Bengali', nativeLabel: 'বাংলা', badge: '🎻', regionProfile: 'bengali', aliases: ['bengali', 'bangla', 'बंगाली', 'বাংলা', 'kolkata', 'baul'] },
  { id: 'Gujarati', label: 'Gujarati', nativeLabel: 'ગુજરાતી', badge: '🪔', regionProfile: 'gujarati', aliases: ['gujarati', 'गुजराती', 'ગુજરાતી', 'garba', 'dandiya', 'gujrat'] },
  { id: 'Urdu', label: 'Urdu', nativeLabel: 'اردو', badge: '🌙', regionProfile: 'urdu', aliases: ['urdu', 'उर्दू', 'اردو', 'ghazal', 'qawwali', 'shayari'] },
  { id: 'Assamese', label: 'Assamese', nativeLabel: 'অসমীয়া', badge: '🍃', regionProfile: 'assamese', aliases: ['assamese', 'असमिया', 'অসমীয়া', 'bihu', 'assam'] },
  { id: 'Odia', label: 'Odia', nativeLabel: 'ଓଡ଼ିଆ', badge: '🛕', regionProfile: 'odia', aliases: ['odia', 'oriya', 'ओड़िया', 'ଓଡ଼ିଆ', 'odisha', 'jagannath'] },
  { id: 'Sanskrit', label: 'Sanskrit', nativeLabel: 'संस्कृतम्', badge: '🕉️', regionProfile: 'sanskrit', aliases: ['sanskrit', 'संस्कृत', 'mantra', 'shloka', 'stotram', 'veda', 'bhajan'] },
  { id: 'Nepali', label: 'Nepali', nativeLabel: 'नेपाली', badge: '🏔️', regionProfile: 'nepali', aliases: ['nepali', 'नेपाली', 'nepal', 'madal', 'himalaya'] },
  { id: 'Arabic', label: 'Arabic', nativeLabel: 'العربية', badge: '🕌', regionProfile: 'arabic', aliases: ['arabic', 'अरबी', 'العربية', 'oud', 'habibi', 'desert', 'middle east'] },
  { id: 'Korean', label: 'Korean', nativeLabel: '한국어', badge: '💜', regionProfile: 'korean', aliases: ['korean', 'कोरियन', '한국어', 'kpop', 'k-pop', 'seoul', 'kdrama'] },
  { id: 'Japanese', label: 'Japanese', nativeLabel: '日本語', badge: '⛩️', regionProfile: 'japanese', aliases: ['japanese', 'जापानी', '日本語', 'anime', 'taiko', 'tokyo', 'koto'] },
  { id: 'Spanish', label: 'Spanish', nativeLabel: 'Español', badge: '💃', regionProfile: 'spanish', aliases: ['spanish', 'स्पेनिश', 'español', 'latin', 'flamenco', 'reggaeton', 'fiesta'] },
  { id: 'Global', label: 'Other World', nativeLabel: 'Global', badge: '🌐', regionProfile: 'global', aliases: ['global', 'world', 'other', 'french', 'russian', 'turkish', 'portuguese', 'indonesian', 'afro', 'swahili', 'persian', 'italian', 'german'] },
];

export type WorldTrackCategory =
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

export interface WorldTrackSeed {
  id: string;
  title: string;
  artist: string;
  language: string;
  regionProfile: MusicRegionProfile;
  category: WorldTrackCategory;
  mood: string;
  style: MusicTrackStyle;
  bpm: number;
  durationSec: number;
  defaultTrimStart?: number;
  license?: string;
  tags: string[];
}

export const WORLD_REGIONAL_TRACKS: WorldTrackSeed[] = [
  // ===== BHOJPURI (भोजपुरी) — Strong Rangdari, Attitude, Bhakti, Romantic, Sad, Celebration =====
  { id: 'w-bho-01', title: 'Purvanchal Rangdari Beat', artist: 'Bhojpur Bass Collective', language: 'Bhojpuri', regionProfile: 'bhojpuri', category: 'Rangdari Songs', mood: 'Power Rangdari', style: 'rangdari_808', bpm: 100, durationSec: 32, tags: ['bhojpuri', 'भोजपुरी', 'rangdari', 'रंगदारी', 'dabang', 'bhaukal', 'purvanchal', 'bass'] },
  { id: 'w-bho-02', title: 'Bhojpuri Dabang Dholak 808', artist: 'Kashi Beat Unit', language: 'Bhojpuri', regionProfile: 'bhojpuri', category: 'Rangdari Songs', mood: 'Bold Desi', style: 'fearless_drop', bpm: 104, durationSec: 30, tags: ['bhojpuri', 'भोजपुरी', 'dabang', 'दबंग', 'rangdari', 'dholak', 'car entry'] },
  { id: 'w-bho-03', title: 'Bhojpur Sher Attitude Drop', artist: 'Arrah Soundworks', language: 'Bhojpuri', regionProfile: 'bhojpuri', category: 'Attitude Songs', mood: 'Fearless', style: 'gangster_trap', bpm: 96, durationSec: 32, tags: ['bhojpuri', 'भोजपुरी', 'attitude', 'एटीट्यूड', 'sher', 'swag', 'boys'] },
  { id: 'w-bho-04', title: 'Bhojpuri Veer Hanuman Dhol', artist: 'Ayodhya Bhakti Lab', language: 'Bhojpuri', regionProfile: 'bhojpuri', category: 'Bajrang Bali Bhajans', mood: 'Devotional', style: 'veer_dhol_bell', bpm: 94, durationSec: 36, tags: ['bhojpuri', 'भोजपुरी', 'hanuman', 'बजरंगबली', 'bhajan', 'भजन', 'ram', 'aarti'] },
  { id: 'w-bho-05', title: 'Sawan Bhojpuri Shiv Damru', artist: 'Kashi Bhakti Audio', language: 'Bhojpuri', regionProfile: 'bhojpuri', category: 'Mahadev Bhajans', mood: 'Sacred Energy', style: 'shiv_tandav', bpm: 102, durationSec: 34, tags: ['bhojpuri', 'भोजपुरी', 'mahadev', 'महादेव', 'shiv', 'sawan', 'bol bam', 'damru'] },
  { id: 'w-bho-06', title: 'Bhojpuri Pyaar Bansuri', artist: 'Banaras Folk Strings', language: 'Bhojpuri', regionProfile: 'bhojpuri', category: 'Romantic Songs', mood: 'Sweet Love', style: 'romantic_flute', bpm: 84, durationSec: 34, tags: ['bhojpuri', 'भोजपुरी', 'romantic', 'pyaar', 'प्यार', 'love', 'couple', 'flute'] },
  { id: 'w-bho-07', title: 'Bhojpuri Bewafa Dard Piano', artist: 'Surila Dard Lab', language: 'Bhojpuri', regionProfile: 'bhojpuri', category: 'Sad Songs', mood: 'Emotional', style: 'sad_piano', bpm: 70, durationSec: 36, tags: ['bhojpuri', 'भोजपुरी', 'sad', 'dard', 'दर्द', 'emotional', 'bewafa', 'shayari'] },
  { id: 'w-bho-08', title: 'Bhojpuri Janmdin DJ Utsav', artist: 'Chhath & Utsav Beats', language: 'Bhojpuri', regionProfile: 'bhojpuri', category: 'Birthday & Festival Songs', mood: 'Joyful DJ', style: 'festival_party', bpm: 124, durationSec: 30, tags: ['bhojpuri', 'भोजपुरी', 'birthday', 'जन्मदिन', 'party', 'dj', 'chhath', 'festival'] },
  { id: 'w-bho-09', title: 'Bhojpuri Shahi Baraat Brass', artist: 'Bhojpur Bass Collective', language: 'Bhojpuri', regionProfile: 'bhojpuri', category: 'Royal Entry Music', mood: 'Royal Power', style: 'royal_brass', bpm: 96, durationSec: 32, tags: ['bhojpuri', 'भोजपुरी', 'royal', 'रॉयल', 'entry', 'baraat', 'wedding'] },
  { id: 'w-bho-10', title: 'Bhojpuri Viral Reel Dhamaka', artist: 'Kashi Beat Unit', language: 'Bhojpuri', regionProfile: 'bhojpuri', category: 'Trending Songs', mood: 'Viral Beat', style: 'viral_beat', bpm: 122, durationSec: 28, tags: ['bhojpuri', 'भोजपुरी', 'trending', 'viral', 'reel', 'shorts', 'dhamaka'] },

  // ===== PUNJABI (पंजाबी) =====
  { id: 'w-pun-01', title: 'Punjab Dhol Bass Anthem', artist: 'Amritsar Beat Lab', language: 'Punjabi', regionProfile: 'punjabi', category: 'Rangdari Songs', mood: 'Heavy Power', style: 'rangdari_808', bpm: 102, durationSec: 30, tags: ['punjabi', 'पंजाबी', 'bhangra', 'dhol', 'attitude', 'rangdari', 'bass', 'jatt'] },
  { id: 'w-pun-02', title: 'Patiala Shahi Royal Entry', artist: 'Punjab Dhol Unit', language: 'Punjabi', regionProfile: 'punjabi', category: 'Royal Entry Music', mood: 'Majestic', style: 'royal_brass', bpm: 98, durationSec: 32, tags: ['punjabi', 'पंजाबी', 'royal', 'entry', 'shahi', 'wedding', 'king'] },
  { id: 'w-pun-03', title: 'Chandigarh Night Swag', artist: 'Amritsar Beat Lab', language: 'Punjabi', regionProfile: 'punjabi', category: 'Attitude Songs', mood: 'Swagger', style: 'fearless_drop', bpm: 106, durationSec: 28, tags: ['punjabi', 'पंजाबी', 'attitude', 'swag', 'car', 'night', 'reel'] },
  { id: 'w-pun-04', title: 'Tera Ishq Punjabi Strings', artist: 'Sargam Studio Punjab', language: 'Punjabi', regionProfile: 'punjabi', category: 'Romantic Songs', mood: 'Warm Love', style: 'acoustic_love', bpm: 86, durationSec: 34, tags: ['punjabi', 'पंजाबी', 'romantic', 'love', 'ishq', 'couple', 'wedding'] },
  { id: 'w-pun-05', title: 'Khamosh Raat Punjabi Sad', artist: 'Sargam Studio Punjab', language: 'Punjabi', regionProfile: 'punjabi', category: 'Sad Songs', mood: 'Heartbreak', style: 'heartbreak_strings', bpm: 72, durationSec: 36, tags: ['punjabi', 'पंजाबी', 'sad', 'emotional', 'breakup', 'dard'] },
  { id: 'w-pun-06', title: 'Bhangra Birthday Celebration', artist: 'Punjab Dhol Unit', language: 'Punjabi', regionProfile: 'punjabi', category: 'Birthday & Festival Songs', mood: 'High Energy', style: 'confetti_dance', bpm: 128, durationSec: 28, tags: ['punjabi', 'पंजाबी', 'birthday', 'party', 'bhangra', 'lohri', 'celebration'] },

  // ===== HARYANVI (हरियाणवी) =====
  { id: 'w-har-01', title: 'Desi Rohtak Bass Drop', artist: 'Haryana Sound Crew', language: 'Haryanvi', regionProfile: 'haryanvi', category: 'Rangdari Songs', mood: 'Dabang', style: 'rangdari_808', bpm: 98, durationSec: 30, tags: ['haryanvi', 'हरियाणवी', 'rangdari', 'dabang', 'jaat', 'bass', 'attitude'] },
  { id: 'w-har-02', title: 'Haryanvi Boss Walk 808', artist: 'Gurgaon Trap Unit', language: 'Haryanvi', regionProfile: 'haryanvi', category: 'Attitude Songs', mood: 'Fearless', style: 'gangster_trap', bpm: 94, durationSec: 30, tags: ['haryanvi', 'हरियाणवी', 'attitude', 'boss', 'walk', 'slowmo'] },
  { id: 'w-har-03', title: 'Haryanvi Royal SUV Entry', artist: 'Haryana Sound Crew', language: 'Haryanvi', regionProfile: 'haryanvi', category: 'Royal Entry Music', mood: 'Dominant', style: 'imperial_fanfare', bpm: 92, durationSec: 32, tags: ['haryanvi', 'हरियाणवी', 'royal', 'entry', 'car', 'vip'] },
  { id: 'w-har-04', title: 'Haryanvi DJ Celebration Beat', artist: 'Gurgaon Trap Unit', language: 'Haryanvi', regionProfile: 'haryanvi', category: 'Birthday & Festival Songs', mood: 'Party Hype', style: 'festival_party', bpm: 126, durationSec: 28, tags: ['haryanvi', 'हरियाणवी', 'dj', 'birthday', 'party', 'dance'] },
  { id: 'w-har-05', title: 'Haryanvi Viral Shorts Hook', artist: 'Haryana Sound Crew', language: 'Haryanvi', regionProfile: 'haryanvi', category: 'Trending Songs', mood: 'Energetic', style: 'viral_beat', bpm: 122, durationSec: 26, tags: ['haryanvi', 'हरियाणवी', 'trending', 'viral', 'reel', 'shorts'] },

  // ===== RAJASTHANI (राजस्थानी) =====
  { id: 'w-raj-01', title: 'Rajputana Royal Brass', artist: 'Marwad Royal Audio', language: 'Rajasthani', regionProfile: 'rajasthani', category: 'Royal Entry Music', mood: 'Grand Heritage', style: 'imperial_fanfare', bpm: 90, durationSec: 36, tags: ['rajasthani', 'राजस्थानी', 'rajputana', 'royal', 'marwadi', 'palace', 'entry'] },
  { id: 'w-raj-02', title: 'Mewar Shaurya Entry Beat', artist: 'Jaipur Folk Lab', language: 'Rajasthani', regionProfile: 'rajasthani', category: 'Rangdari Songs', mood: 'Warrior Pride', style: 'fearless_drop', bpm: 96, durationSec: 32, tags: ['rajasthani', 'राजस्थानी', 'rangdari', 'attitude', 'rajput', 'shaurya'] },
  { id: 'w-raj-03', title: 'Ghoomar Utsav Celebration', artist: 'Jaipur Folk Lab', language: 'Rajasthani', regionProfile: 'rajasthani', category: 'Birthday & Festival Songs', mood: 'Festive Folk', style: 'festival_party', bpm: 118, durationSec: 32, tags: ['rajasthani', 'राजस्थानी', 'ghoomar', 'festival', 'wedding', 'birthday', 'diwali'] },
  { id: 'w-raj-04', title: 'Thar Desert Flute Love', artist: 'Marwad Royal Audio', language: 'Rajasthani', regionProfile: 'rajasthani', category: 'Romantic Songs', mood: 'Mystic Love', style: 'romantic_flute', bpm: 80, durationSec: 36, tags: ['rajasthani', 'राजस्थानी', 'romantic', 'love', 'desert', 'flute'] },
  { id: 'w-raj-05', title: 'Jaisalmer Golden Cinema', artist: 'Marwad Royal Audio', language: 'Rajasthani', regionProfile: 'rajasthani', category: 'Cinematic Background Music', mood: 'Epic Folk', style: 'imax_horizon', bpm: 86, durationSec: 38, tags: ['rajasthani', 'राजस्थानी', 'cinematic', '4k', 'travel', 'fort'] },

  // ===== ENGLISH (अंग्रेजी) =====
  { id: 'w-eng-01', title: 'Midnight Empire Trap', artist: 'WestCoast Audio Lab', language: 'English', regionProfile: 'english', category: 'Attitude Songs', mood: 'Dark Power', style: 'gangster_trap', bpm: 94, durationSec: 32, tags: ['english', 'अंग्रेजी', 'trap', 'attitude', 'boss', 'bass', 'dark'] },
  { id: 'w-eng-02', title: 'Apex Crown Trailer Brass', artist: 'Hollywood Pulse', language: 'English', regionProfile: 'english', category: 'Royal Entry Music', mood: 'Epic Royal', style: 'royal_brass', bpm: 90, durationSec: 34, tags: ['english', 'royal', 'trailer', 'entry', 'hero', 'epic'] },
  { id: 'w-eng-03', title: 'Skyline Forever Pop Love', artist: 'Velvet Horizon', language: 'English', regionProfile: 'english', category: 'Romantic Songs', mood: 'Uplifting', style: 'acoustic_love', bpm: 92, durationSec: 34, tags: ['english', 'romantic', 'love', 'pop', 'couple', 'wedding'] },
  { id: 'w-eng-04', title: 'After Rain Memories Piano', artist: 'BlueHour Keys', language: 'English', regionProfile: 'english', category: 'Sad Songs', mood: 'Melancholic', style: 'lonely_rain', bpm: 68, durationSec: 38, tags: ['english', 'sad', 'emotional', 'rain', 'piano', 'memories'] },
  { id: 'w-eng-05', title: 'Happy Birthday Pop Chime', artist: 'Celebration Studio', language: 'English', regionProfile: 'english', category: 'Birthday & Festival Songs', mood: 'Bright Party', style: 'birthday_chime', bpm: 120, durationSec: 30, tags: ['english', 'birthday', 'happy birthday', 'party', 'celebration'] },
  { id: 'w-eng-06', title: 'Neon Future EDM Drop', artist: 'PulseGrid Records', language: 'English', regionProfile: 'english', category: 'Trending Songs', mood: 'Electric', style: 'cyber_neon', bpm: 128, durationSec: 28, tags: ['english', 'trending', 'edm', 'viral', 'shorts', 'reels', '3d'] },

  // ===== TAMIL (தமிழ்) =====
  { id: 'w-tam-01', title: 'Chennai Mass Thappu Drop', artist: 'Madras Beat Collective', language: 'Tamil', regionProfile: 'south_carnatic', category: 'Rangdari Songs', mood: 'Mass Power', style: 'fearless_drop', bpm: 108, durationSec: 30, tags: ['tamil', 'तमिल', 'தமிழ்', 'mass', 'attitude', 'rangdari', 'thappu', 'bass'] },
  { id: 'w-tam-02', title: 'Kollywood Hero Entry Brass', artist: 'Marina Film Score', language: 'Tamil', regionProfile: 'south_carnatic', category: 'Royal Entry Music', mood: 'Heroic Mass', style: 'royal_brass', bpm: 96, durationSec: 32, tags: ['tamil', 'தமிழ்', 'royal', 'hero', 'entry', 'cinematic'] },
  { id: 'w-tam-03', title: 'Madurai Temple Bell Bhakti', artist: 'Carnatic Sound Lab', language: 'Tamil', regionProfile: 'south_carnatic', category: 'Mahadev Bhajans', mood: 'Sacred', style: 'shiv_tandav', bpm: 98, durationSec: 34, tags: ['tamil', 'தமிழ்', 'shiva', 'mahadev', 'devotional', 'bhajan', 'temple'] },
  { id: 'w-tam-04', title: 'Breeze Flute Tamil Romance', artist: 'Marina Film Score', language: 'Tamil', regionProfile: 'south_carnatic', category: 'Romantic Songs', mood: 'Tender', style: 'romantic_flute', bpm: 80, durationSec: 36, tags: ['tamil', 'தமிழ்', 'romantic', 'love', 'flute', 'melody'] },
  { id: 'w-tam-05', title: 'Raindrop Solitude Tamil', artist: 'Carnatic Sound Lab', language: 'Tamil', regionProfile: 'south_carnatic', category: 'Sad Songs', mood: 'Soulful Sad', style: 'sad_piano', bpm: 70, durationSec: 36, tags: ['tamil', 'தமிழ்', 'sad', 'emotional', 'rain', 'melody'] },
  { id: 'w-tam-06', title: 'Pongal Celebration Rhythm', artist: 'Madras Beat Collective', language: 'Tamil', regionProfile: 'south_carnatic', category: 'Birthday & Festival Songs', mood: 'Festive', style: 'festival_party', bpm: 124, durationSec: 30, tags: ['tamil', 'தமிழ்', 'pongal', 'birthday', 'festival', 'dance'] },

  // ===== TELUGU (తెలుగు) =====
  { id: 'w-tel-01', title: 'Deccan Mass Thunder Beat', artist: 'Hyderabad Score Lab', language: 'Telugu', regionProfile: 'south_carnatic', category: 'Rangdari Songs', mood: 'Mass Thunder', style: 'rangdari_808', bpm: 104, durationSec: 32, tags: ['telugu', 'तेलुगु', 'తెలుగు', 'mass', 'attitude', 'rangdari', 'bass'] },
  { id: 'w-tel-02', title: 'Tollywood Royal Rise', artist: 'Hyderabad Score Lab', language: 'Telugu', regionProfile: 'south_carnatic', category: 'Royal Entry Music', mood: 'Blockbuster', style: 'imperial_fanfare', bpm: 94, durationSec: 34, tags: ['telugu', 'తెలుగు', 'royal', 'entry', 'hero', 'trailer'] },
  { id: 'w-tel-03', title: 'Tirupati Morning Bhakti', artist: 'Deccan Bhakti Studio', language: 'Telugu', regionProfile: 'south_carnatic', category: 'Bajrang Bali Bhajans', mood: 'Divine', style: 'sankat_peace', bpm: 78, durationSec: 36, tags: ['telugu', 'తెలుగు', 'hanuman', 'devotional', 'bhajan', 'temple'] },
  { id: 'w-tel-04', title: 'Telugu Melody Heartstrings', artist: 'Godavari Acoustic', language: 'Telugu', regionProfile: 'south_carnatic', category: 'Romantic Songs', mood: 'Dreamy', style: 'golden_wedding', bpm: 82, durationSec: 36, tags: ['telugu', 'తెలుగు', 'romantic', 'love', 'wedding', 'melody'] },
  { id: 'w-tel-05', title: 'Telugu Emotional Strings', artist: 'Godavari Acoustic', language: 'Telugu', regionProfile: 'south_carnatic', category: 'Sad Songs', mood: 'Deep Feeling', style: 'heartbreak_strings', bpm: 70, durationSec: 36, tags: ['telugu', 'తెలుగు', 'sad', 'emotional', 'heartbreak'] },
  { id: 'w-tel-06', title: 'Telugu Sankranti Dance Beat', artist: 'Hyderabad Score Lab', language: 'Telugu', regionProfile: 'south_carnatic', category: 'Birthday & Festival Songs', mood: 'Celebration', style: 'confetti_dance', bpm: 126, durationSec: 28, tags: ['telugu', 'తెలుగు', 'birthday', 'festival', 'dance', 'party'] },

  // ===== KANNADA (ಕನ್ನಡ) =====
  { id: 'w-kan-01', title: 'Sandalwood Roar Mass', artist: 'Mysuru Sound Unit', language: 'Kannada', regionProfile: 'south_carnatic', category: 'Rangdari Songs', mood: 'Lion Mass', style: 'fearless_drop', bpm: 100, durationSec: 32, tags: ['kannada', 'कन्नड़', 'ಕನ್ನಡ', 'mass', 'attitude', 'rangdari', 'lion'] },
  { id: 'w-kan-02', title: 'Mysuru Palace Royal March', artist: 'Mysuru Sound Unit', language: 'Kannada', regionProfile: 'south_carnatic', category: 'Royal Entry Music', mood: 'Regal', style: 'royal_brass', bpm: 92, durationSec: 34, tags: ['kannada', 'ಕನ್ನಡ', 'royal', 'entry', 'palace', 'epic'] },
  { id: 'w-kan-03', title: 'Anjaneya Bhakti Bell', artist: 'Karnataka Bhakti Lab', language: 'Kannada', regionProfile: 'south_carnatic', category: 'Bajrang Bali Bhajans', mood: 'Sacred', style: 'hanuman_chalisa_drone', bpm: 84, durationSec: 36, tags: ['kannada', 'ಕನ್ನಡ', 'hanuman', 'anjaney', 'bhajan', 'devotional'] },
  { id: 'w-kan-04', title: 'Malnad Rain Romance', artist: 'Bengaluru Strings', language: 'Kannada', regionProfile: 'south_carnatic', category: 'Romantic Songs', mood: 'Soft', style: 'romantic_flute', bpm: 80, durationSec: 36, tags: ['kannada', 'ಕನ್ನಡ', 'romantic', 'love', 'rain', 'flute'] },
  { id: 'w-kan-05', title: 'Kannada Viral Reel Groove', artist: 'Bengaluru Strings', language: 'Kannada', regionProfile: 'south_carnatic', category: 'Trending Songs', mood: 'Fresh', style: 'viral_beat', bpm: 120, durationSec: 28, tags: ['kannada', 'ಕನ್ನಡ', 'trending', 'viral', 'reels'] },

  // ===== MALAYALAM (മലയാളം) =====
  { id: 'w-mal-01', title: 'Backwaters Flute Serenade', artist: 'Kochi Acoustic Lab', language: 'Malayalam', regionProfile: 'south_carnatic', category: 'Romantic Songs', mood: 'Serene Love', style: 'romantic_flute', bpm: 78, durationSec: 36, tags: ['malayalam', 'मलयालम', 'മലയാളം', 'romantic', 'love', 'kerala', 'flute'] },
  { id: 'w-mal-02', title: 'Monsoon Sad Piano Kerala', artist: 'Kochi Acoustic Lab', language: 'Malayalam', regionProfile: 'south_carnatic', category: 'Sad Songs', mood: 'Nostalgic', style: 'lonely_rain', bpm: 68, durationSec: 38, tags: ['malayalam', 'മലയാളം', 'sad', 'rain', 'emotional'] },
  { id: 'w-mal-03', title: 'Sabarimala Temple Resonance', artist: 'Travancore Bhakti', language: 'Malayalam', regionProfile: 'south_carnatic', category: 'Mahadev Bhajans', mood: 'Devotional', style: 'kailash_om', bpm: 76, durationSec: 38, tags: ['malayalam', 'മലയാളം', 'devotional', 'shiva', 'temple', 'bhajan'] },
  { id: 'w-mal-04', title: 'Onam Chenda Festival Beat', artist: 'Malabar Rhythm Unit', language: 'Malayalam', regionProfile: 'south_carnatic', category: 'Birthday & Festival Songs', mood: 'Grand Festive', style: 'festival_party', bpm: 122, durationSec: 30, tags: ['malayalam', 'മലയാളം', 'onam', 'festival', 'birthday', 'chenda'] },
  { id: 'w-mal-05', title: 'Western Ghats 4K Cinema', artist: 'Kochi Acoustic Lab', language: 'Malayalam', regionProfile: 'south_carnatic', category: 'Cinematic Background Music', mood: 'Atmospheric', style: 'imax_horizon', bpm: 84, durationSec: 38, tags: ['malayalam', 'മലയാളം', 'cinematic', 'travel', 'nature', '4k'] },

  // ===== MARATHI (मराठी) =====
  { id: 'w-mar-01', title: 'Pune Dhol-Tasha Royal Beat', artist: 'Sahyadri Dhol Unit', language: 'Marathi', regionProfile: 'marathi', category: 'Royal Entry Music', mood: 'Thunder Royal', style: 'royal_brass', bpm: 102, durationSec: 32, tags: ['marathi', 'मराठी', 'dhol tasha', 'royal', 'entry', 'shivaji', 'pune'] },
  { id: 'w-mar-02', title: 'Marathi Swag Bass Drop', artist: 'Mumbai Beat Lab', language: 'Marathi', regionProfile: 'marathi', category: 'Rangdari Songs', mood: 'Bold Energy', style: 'rangdari_808', bpm: 100, durationSec: 30, tags: ['marathi', 'मराठी', 'attitude', 'rangdari', 'bass', 'swag'] },
  { id: 'w-mar-03', title: 'Ganpati & Mahadev Dhol', artist: 'Sahyadri Dhol Unit', language: 'Marathi', regionProfile: 'marathi', category: 'Mahadev Bhajans', mood: 'Devotional Power', style: 'veer_dhol_bell', bpm: 98, durationSec: 34, tags: ['marathi', 'मराठी', 'devotional', 'bhajan', 'mahadev', 'ganpati', 'aarti'] },
  { id: 'w-mar-04', title: 'Sahyadri Romantic Strings', artist: 'Konkan Melody Lab', language: 'Marathi', regionProfile: 'marathi', category: 'Romantic Songs', mood: 'Sweet', style: 'acoustic_love', bpm: 84, durationSec: 34, tags: ['marathi', 'मराठी', 'romantic', 'love', 'wedding', 'couple'] },
  { id: 'w-mar-05', title: 'Gudi Padwa Utsav Groove', artist: 'Mumbai Beat Lab', language: 'Marathi', regionProfile: 'marathi', category: 'Birthday & Festival Songs', mood: 'Festive', style: 'confetti_dance', bpm: 124, durationSec: 30, tags: ['marathi', 'मराठी', 'festival', 'birthday', 'celebration', 'dance'] },

  // ===== BENGALI (বাংলা) =====
  { id: 'w-ben-01', title: 'Kolkata Monsoon Piano', artist: 'Hooghly Strings', language: 'Bengali', regionProfile: 'bengali', category: 'Sad Songs', mood: 'Poetic Sad', style: 'sad_piano', bpm: 70, durationSec: 36, tags: ['bengali', 'bangla', 'बंगाली', 'বাংলা', 'sad', 'emotional', 'poetry'] },
  { id: 'w-ben-02', title: 'Baul Flute Love Breeze', artist: 'Shantiniketan Folk', language: 'Bengali', regionProfile: 'bengali', category: 'Romantic Songs', mood: 'Tender Folk', style: 'romantic_flute', bpm: 80, durationSec: 36, tags: ['bengali', 'bangla', 'বাংলা', 'romantic', 'love', 'baul', 'flute'] },
  { id: 'w-ben-03', title: 'Dhak Puja Celebration', artist: 'Bengal Rhythm Collective', language: 'Bengali', regionProfile: 'bengali', category: 'Birthday & Festival Songs', mood: 'Joyful Dhak', style: 'festival_party', bpm: 120, durationSec: 32, tags: ['bengali', 'bangla', 'বাংলা', 'durga puja', 'dhak', 'birthday', 'festival'] },
  { id: 'w-ben-04', title: 'Shakti Temple Bell Drone', artist: 'Bengal Rhythm Collective', language: 'Bengali', regionProfile: 'bengali', category: 'Mahadev Bhajans', mood: 'Sacred', style: 'shiv_tandav', bpm: 94, durationSec: 34, tags: ['bengali', 'bangla', 'বাংলা', 'bhajan', 'mahadev', 'devotional', 'shakti'] },
  { id: 'w-ben-05', title: 'Howrah Night Cinema', artist: 'Hooghly Strings', language: 'Bengali', regionProfile: 'bengali', category: 'Cinematic Background Music', mood: 'Film Noir', style: 'imax_horizon', bpm: 86, durationSec: 36, tags: ['bengali', 'bangla', 'বাংলা', 'cinematic', 'film', 'kolkata'] },

  // ===== GUJARATI (ગુજરાતી) =====
  { id: 'w-guj-01', title: 'Navratri Garba Dhol Drop', artist: 'Amdavad Rhythm Lab', language: 'Gujarati', regionProfile: 'gujarati', category: 'Birthday & Festival Songs', mood: 'Vibrant Garba', style: 'festival_party', bpm: 126, durationSec: 30, tags: ['gujarati', 'गुजराती', 'ગુજરાતી', 'garba', 'dandiya', 'navratri', 'birthday', 'festival'] },
  { id: 'w-guj-02', title: 'Somnath Shiv Aarti Drone', artist: 'Saurashtra Bhakti', language: 'Gujarati', regionProfile: 'gujarati', category: 'Mahadev Bhajans', mood: 'Sacred', style: 'kailash_om', bpm: 78, durationSec: 38, tags: ['gujarati', 'ગુજરાતી', 'mahadev', 'somnath', 'bhajan', 'shiv'] },
  { id: 'w-guj-03', title: 'Gujarati Royal Wedding', artist: 'Surat Symphony', language: 'Gujarati', regionProfile: 'gujarati', category: 'Royal Entry Music', mood: 'Festive Royal', style: 'royal_brass', bpm: 92, durationSec: 34, tags: ['gujarati', 'ગુજરાતી', 'royal', 'wedding', 'entry', 'king'] },
  { id: 'w-guj-04', title: 'Sabarmati Love Melody', artist: 'Surat Symphony', language: 'Gujarati', regionProfile: 'gujarati', category: 'Romantic Songs', mood: 'Warm', style: 'golden_wedding', bpm: 84, durationSec: 34, tags: ['gujarati', 'ગુજરાતી', 'romantic', 'love', 'wedding', 'couple'] },
  { id: 'w-guj-05', title: 'Salangpur Hanuman Dhol', artist: 'Saurashtra Bhakti', language: 'Gujarati', regionProfile: 'gujarati', category: 'Bajrang Bali Bhajans', mood: 'Powerful Bhakti', style: 'veer_dhol_bell', bpm: 92, durationSec: 34, tags: ['gujarati', 'ગુજરાતી', 'hanuman', 'salangpur', 'bhajan', 'bajrang'] },

  // ===== URDU (اردو) =====
  { id: 'w-urd-01', title: 'Mehfil Ghazal Piano Echo', artist: 'Lucknow Strings', language: 'Urdu', regionProfile: 'urdu', category: 'Romantic Songs', mood: 'Poetic Romance', style: 'romantic_flute', bpm: 74, durationSec: 38, tags: ['urdu', 'उर्दू', 'اردو', 'ghazal', 'romantic', 'love', 'shayari', 'poetry'] },
  { id: 'w-urd-02', title: 'Khamosh Shayari Dard', artist: 'Lucknow Strings', language: 'Urdu', regionProfile: 'urdu', category: 'Sad Songs', mood: 'Deep Emotional', style: 'heartbreak_strings', bpm: 68, durationSec: 38, tags: ['urdu', 'اردو', 'sad', 'shayari', 'dard', 'emotional', 'poetry', 'ghazal'] },
  { id: 'w-urd-03', title: 'Shahi Darbar Orchestral', artist: 'Deccan Royal Audio', language: 'Urdu', regionProfile: 'urdu', category: 'Royal Entry Music', mood: 'Aristocratic', style: 'imperial_fanfare', bpm: 86, durationSec: 36, tags: ['urdu', 'اردو', 'royal', 'shahi', 'darbar', 'entry'] },
  { id: 'w-urd-04', title: 'Sufi Night Cinematic', artist: 'Deccan Royal Audio', language: 'Urdu', regionProfile: 'urdu', category: 'Cinematic Background Music', mood: 'Soulful', style: 'vip_slowmo', bpm: 80, durationSec: 36, tags: ['urdu', 'اردو', 'sufi', 'cinematic', 'slowmo', 'night'] },

  // ===== ASSAMESE (অসমীয়া) =====
  { id: 'w-asm-01', title: 'Rongali Bihu Dhol Groove', artist: 'Brahmaputra Folk Lab', language: 'Assamese', regionProfile: 'assamese', category: 'Birthday & Festival Songs', mood: 'Joyful Bihu', style: 'festival_party', bpm: 122, durationSec: 30, tags: ['assamese', 'असमिया', 'অসমীয়া', 'bihu', 'festival', 'birthday', 'assam'] },
  { id: 'w-asm-02', title: 'Assam Valley Flute Love', artist: 'Brahmaputra Folk Lab', language: 'Assamese', regionProfile: 'assamese', category: 'Romantic Songs', mood: 'Fresh Love', style: 'romantic_flute', bpm: 82, durationSec: 34, tags: ['assamese', 'অসমীয়া', 'romantic', 'love', 'flute', 'folk'] },
  { id: 'w-asm-03', title: 'Mist River Sad Strings', artist: 'Guwahati Acoustic', language: 'Assamese', regionProfile: 'assamese', category: 'Sad Songs', mood: 'Gentle Sad', style: 'sad_piano', bpm: 70, durationSec: 36, tags: ['assamese', 'অসমীয়া', 'sad', 'emotional', 'rain'] },
  { id: 'w-asm-04', title: 'Kaziranga Horizon 4K', artist: 'Guwahati Acoustic', language: 'Assamese', regionProfile: 'assamese', category: 'Cinematic Background Music', mood: 'Nature Epic', style: 'imax_horizon', bpm: 86, durationSec: 36, tags: ['assamese', 'অসমীয়া', 'cinematic', 'nature', '4k', 'travel'] },

  // ===== ODIA (ଓଡ଼ିଆ) =====
  { id: 'w-odi-01', title: 'Puri Temple Shankh Aarti', artist: 'Kalinga Bhakti Lab', language: 'Odia', regionProfile: 'odia', category: 'Bajrang Bali Bhajans', mood: 'Sacred', style: 'hanuman_chalisa_drone', bpm: 82, durationSec: 36, tags: ['odia', 'oriya', 'ओड़िया', 'ଓଡ଼ିଆ', 'bhajan', 'temple', 'shankh', 'devotional'] },
  { id: 'w-odi-02', title: 'Odia Melody Love Breeze', artist: 'Cuttack Strings', language: 'Odia', regionProfile: 'odia', category: 'Romantic Songs', mood: 'Sweet', style: 'romantic_flute', bpm: 82, durationSec: 34, tags: ['odia', 'ଓଡ଼ିଆ', 'romantic', 'love', 'melody'] },
  { id: 'w-odi-03', title: 'Rath Yatra Celebration', artist: 'Kalinga Bhakti Lab', language: 'Odia', regionProfile: 'odia', category: 'Birthday & Festival Songs', mood: 'Grand Festive', style: 'confetti_dance', bpm: 120, durationSec: 30, tags: ['odia', 'ଓଡ଼ିଆ', 'festival', 'birthday', 'celebration', 'yatra'] },
  { id: 'w-odi-04', title: 'Chilika Sunset Sad Piano', artist: 'Cuttack Strings', language: 'Odia', regionProfile: 'odia', category: 'Sad Songs', mood: 'Emotional', style: 'lonely_rain', bpm: 68, durationSec: 36, tags: ['odia', 'ଓଡ଼ିଆ', 'sad', 'emotional', 'piano'] },

  // ===== SANSKRIT (संस्कृतम्) =====
  { id: 'w-san-01', title: 'Shiv Tandav Stotram Pulse', artist: 'Kailash Sanskrit Studio', language: 'Sanskrit', regionProfile: 'sanskrit', category: 'Mahadev Bhajans', mood: 'Fierce Sacred', style: 'shiv_tandav', bpm: 102, durationSec: 36, tags: ['sanskrit', 'संस्कृत', 'shiv tandav', 'stotram', 'mahadev', 'shiva', 'mantra'] },
  { id: 'w-san-02', title: 'Hanuman Ashtak Mantra Drone', artist: 'Vedic Acoustic Lab', language: 'Sanskrit', regionProfile: 'sanskrit', category: 'Bajrang Bali Bhajans', mood: 'Sacred Power', style: 'hanuman_chalisa_drone', bpm: 84, durationSec: 38, tags: ['sanskrit', 'संस्कृत', 'hanuman', 'bajrang bali', 'mantra', 'chalisa', 'shloka'] },
  { id: 'w-san-03', title: 'Om Namah Shivaya Tanpura', artist: 'Kailash Sanskrit Studio', language: 'Sanskrit', regionProfile: 'sanskrit', category: 'Mahadev Bhajans', mood: 'Deep Peace', style: 'kailash_om', bpm: 70, durationSec: 40, tags: ['sanskrit', 'संस्कृत', 'om', 'mahadev', 'meditation', 'mantra', 'shanti'] },
  { id: 'w-san-04', title: 'Vedic Morning Bell Shanti', artist: 'Vedic Acoustic Lab', language: 'Sanskrit', regionProfile: 'sanskrit', category: 'Bajrang Bali Bhajans', mood: 'Peaceful Bhakti', style: 'sankat_peace', bpm: 74, durationSec: 38, tags: ['sanskrit', 'संस्कृत', 'aarti', 'morning', 'temple', 'bhajan', 'peace'] },

  // ===== NEPALI (नेपाली) =====
  { id: 'w-nep-01', title: 'Himalaya Madal Celebration', artist: 'Kathmandu Folk Crew', language: 'Nepali', regionProfile: 'nepali', category: 'Birthday & Festival Songs', mood: 'Festive Folk', style: 'festival_party', bpm: 120, durationSec: 30, tags: ['nepali', 'नेपाली', 'nepal', 'madal', 'festival', 'birthday', 'dashain'] },
  { id: 'w-nep-02', title: 'Pokhara Lake Flute Love', artist: 'Everest Acoustic', language: 'Nepali', regionProfile: 'nepali', category: 'Romantic Songs', mood: 'Dreamy', style: 'romantic_flute', bpm: 80, durationSec: 36, tags: ['nepali', 'नेपाली', 'romantic', 'love', 'flute', 'mountain'] },
  { id: 'w-nep-03', title: 'Mountain Mist Sad Keys', artist: 'Everest Acoustic', language: 'Nepali', regionProfile: 'nepali', category: 'Sad Songs', mood: 'Emotional', style: 'sad_piano', bpm: 68, durationSec: 36, tags: ['nepali', 'नेपाली', 'sad', 'emotional', 'piano'] },
  { id: 'w-nep-04', title: 'Pashupatinath Bell Bhajan', artist: 'Kathmandu Folk Crew', language: 'Nepali', regionProfile: 'nepali', category: 'Mahadev Bhajans', mood: 'Sacred', style: 'kailash_om', bpm: 76, durationSec: 38, tags: ['nepali', 'नेपाली', 'mahadev', 'shiva', 'temple', 'bhajan'] },
  { id: 'w-nep-05', title: 'Everest Peak 4K Score', artist: 'Everest Acoustic', language: 'Nepali', regionProfile: 'nepali', category: 'Cinematic Background Music', mood: 'Epic', style: 'imax_horizon', bpm: 88, durationSec: 38, tags: ['nepali', 'नेपाली', 'cinematic', '4k', 'himalaya', 'travel'] },

  // ===== ARABIC (العربية) =====
  { id: 'w-ara-01', title: 'Arabian Crown Oud Entry', artist: 'Cairo Royal Lab', language: 'Arabic', regionProfile: 'arabic', category: 'Royal Entry Music', mood: 'Royal Desert', style: 'royal_brass', bpm: 94, durationSec: 34, tags: ['arabic', 'अरबी', 'العربية', 'royal', 'oud', 'entry', 'habibi', 'desert'] },
  { id: 'w-ara-02', title: 'Dubai Night Trap Bass', artist: 'Gulf Bass Collective', language: 'Arabic', regionProfile: 'arabic', category: 'Rangdari Songs', mood: 'Luxury Bass', style: 'gangster_trap', bpm: 98, durationSec: 30, tags: ['arabic', 'العربية', 'attitude', 'rangdari', 'bass', 'luxury', 'car'] },
  { id: 'w-ara-03', title: 'Desert Moon Romantic Oud', artist: 'Cairo Royal Lab', language: 'Arabic', regionProfile: 'arabic', category: 'Romantic Songs', mood: 'Enchanting', style: 'romantic_flute', bpm: 82, durationSec: 36, tags: ['arabic', 'العربية', 'romantic', 'love', 'oud', 'moonlight'] },
  { id: 'w-ara-04', title: 'Sahara Dunes Cinema 4K', artist: 'Gulf Bass Collective', language: 'Arabic', regionProfile: 'arabic', category: 'Cinematic Background Music', mood: 'Epic', style: 'imax_horizon', bpm: 88, durationSec: 38, tags: ['arabic', 'العربية', 'cinematic', 'desert', '4k', 'travel'] },

  // ===== KOREAN (한국어) =====
  { id: 'w-kor-01', title: 'Seoul Neon K-Pop Drop', artist: 'K-Pulse Studio', language: 'Korean', regionProfile: 'korean', category: 'Trending Songs', mood: 'K-Pop Viral', style: 'viral_beat', bpm: 126, durationSec: 28, tags: ['korean', 'कोरियन', '한국어', 'kpop', 'k-pop', 'trending', 'viral', 'dance'] },
  { id: 'w-kor-02', title: 'K-Drama First Snow Love', artist: 'Han River Keys', language: 'Korean', regionProfile: 'korean', category: 'Romantic Songs', mood: 'Sweet OST', style: 'acoustic_love', bpm: 80, durationSec: 36, tags: ['korean', '한국어', 'kdrama', 'romantic', 'love', 'ost', 'sweet'] },
  { id: 'w-kor-03', title: 'Midnight Seoul Sad Ballad', artist: 'Han River Keys', language: 'Korean', regionProfile: 'korean', category: 'Sad Songs', mood: 'Tender Sad', style: 'sad_piano', bpm: 68, durationSec: 36, tags: ['korean', '한국어', 'sad', 'ballad', 'kdrama', 'piano'] },
  { id: 'w-kor-04', title: 'Gangnam Swagger Trap', artist: 'K-Pulse Studio', language: 'Korean', regionProfile: 'korean', category: 'Attitude Songs', mood: 'Cool Swag', style: 'cyber_neon', bpm: 112, durationSec: 30, tags: ['korean', '한국어', 'attitude', 'swag', 'trap', 'neon'] },

  // ===== JAPANESE (日本語) =====
  { id: 'w-jpn-01', title: 'Samurai Taiko Royal Entry', artist: 'Tokyo Taiko Lab', language: 'Japanese', regionProfile: 'japanese', category: 'Royal Entry Music', mood: 'Samurai Epic', style: 'imperial_fanfare', bpm: 96, durationSec: 34, tags: ['japanese', 'जापानी', '日本語', 'taiko', 'samurai', 'royal', 'entry', 'anime'] },
  { id: 'w-jpn-02', title: 'Shibuya Cyber Anime Beat', artist: 'Akiba Synth Unit', language: 'Japanese', regionProfile: 'japanese', category: 'Trending Songs', mood: 'Anime Hype', style: 'cyber_neon', bpm: 128, durationSec: 28, tags: ['japanese', '日本語', 'anime', 'trending', 'cyber', 'neon', 'reel'] },
  { id: 'w-jpn-03', title: 'Kyoto Sakura Rain Piano', artist: 'Koto Breeze Studio', language: 'Japanese', regionProfile: 'japanese', category: 'Sad Songs', mood: 'Peaceful Sad', style: 'lonely_rain', bpm: 70, durationSec: 36, tags: ['japanese', '日本語', 'sad', 'sakura', 'rain', 'piano', 'anime'] },
  { id: 'w-jpn-04', title: 'Zen Temple Horizon Score', artist: 'Koto Breeze Studio', language: 'Japanese', regionProfile: 'japanese', category: 'Cinematic Background Music', mood: 'Serene Epic', style: 'imax_horizon', bpm: 82, durationSec: 38, tags: ['japanese', '日本語', 'cinematic', 'zen', '4k', 'koto'] },

  // ===== SPANISH (Español) =====
  { id: 'w-spa-01', title: 'Latin Fiesta Birthday Beat', artist: 'Sol Latino Studio', language: 'Spanish', regionProfile: 'spanish', category: 'Birthday & Festival Songs', mood: 'Fiesta Party', style: 'confetti_dance', bpm: 124, durationSec: 30, tags: ['spanish', 'स्पेनिश', 'español', 'fiesta', 'birthday', 'latin', 'party', 'dance'] },
  { id: 'w-spa-02', title: 'Andaluz Guitar Romance', artist: 'Sevilla Strings', language: 'Spanish', regionProfile: 'spanish', category: 'Romantic Songs', mood: 'Passionate', style: 'acoustic_love', bpm: 88, durationSec: 34, tags: ['spanish', 'español', 'romantic', 'love', 'flamenco', 'guitar'] },
  { id: 'w-spa-03', title: 'Cartel Bass Attitude Drop', artist: 'Sol Latino Studio', language: 'Spanish', regionProfile: 'spanish', category: 'Rangdari Songs', mood: 'Bold Latin', style: 'gangster_trap', bpm: 96, durationSec: 30, tags: ['spanish', 'español', 'rangdari', 'attitude', 'latin', 'bass', 'reggaeton'] },
  { id: 'w-spa-04', title: 'Madrid Sunset Sad Strings', artist: 'Sevilla Strings', language: 'Spanish', regionProfile: 'spanish', category: 'Sad Songs', mood: 'Emotional', style: 'heartbreak_strings', bpm: 72, durationSec: 36, tags: ['spanish', 'español', 'sad', 'emotional', 'guitar'] },

  // ===== GLOBAL / OTHER WORLD LANGUAGES =====
  { id: 'w-glb-01', title: 'Paris Velvet Romance (French)', artist: 'Lumiere Studio', language: 'Global', regionProfile: 'french', category: 'Romantic Songs', mood: 'Chic Love', style: 'romantic_flute', bpm: 80, durationSec: 34, tags: ['french', 'france', 'global', 'world', 'romantic', 'love', 'paris', 'फ्रेंच'] },
  { id: 'w-glb-02', title: 'Istanbul Royal Oud (Turkish)', artist: 'Bosphorus Audio', language: 'Global', regionProfile: 'turkish', category: 'Royal Entry Music', mood: 'Dramatic Royal', style: 'royal_brass', bpm: 92, durationSec: 34, tags: ['turkish', 'turkey', 'global', 'world', 'royal', 'entry', 'तुर्की'] },
  { id: 'w-glb-03', title: 'Lagos Afro Viral Dance (Swahili/Afro)', artist: 'Savanna Groove Lab', language: 'Global', regionProfile: 'afro', category: 'Trending Songs', mood: 'Afrobeat Vibe', style: 'festival_party', bpm: 116, durationSec: 30, tags: ['afro', 'swahili', 'african', 'global', 'world', 'trending', 'dance', 'party'] },
  { id: 'w-glb-04', title: 'Rio Carnival Celebration (Portuguese)', artist: 'Samba Pulse Lab', language: 'Global', regionProfile: 'portuguese', category: 'Birthday & Festival Songs', mood: 'Carnival Joy', style: 'confetti_dance', bpm: 128, durationSec: 28, tags: ['portuguese', 'brazil', 'global', 'world', 'birthday', 'party', 'carnival'] },
  { id: 'w-glb-05', title: 'Moscow Sub-Zero Bass (Russian)', artist: 'Nordic Bass Unit', language: 'Global', regionProfile: 'russian', category: 'Attitude Songs', mood: 'Cold Power', style: 'rangdari_808', bpm: 100, durationSec: 30, tags: ['russian', 'russia', 'global', 'world', 'attitude', 'bass', 'rangdari', 'रूस'] },
  { id: 'w-glb-06', title: 'Tehran Velvet Sad Strings (Persian)', artist: 'SilkRoad Strings', language: 'Global', regionProfile: 'persian', category: 'Sad Songs', mood: 'Deep Soul', style: 'heartbreak_strings', bpm: 70, durationSec: 36, tags: ['persian', 'iran', 'farsi', 'global', 'world', 'sad', 'emotional'] },
  { id: 'w-glb-07', title: 'Bali Tropical Cinema (Indonesian)', artist: 'Archipelago Sound', language: 'Global', regionProfile: 'indonesian', category: 'Cinematic Background Music', mood: 'Scenic Warm', style: 'imax_horizon', bpm: 88, durationSec: 36, tags: ['indonesian', 'bali', 'global', 'world', 'cinematic', 'travel', '4k'] },
  { id: 'w-glb-08', title: 'Rome Imperial Symphony (Italian)', artist: 'Vivaldi Modern Lab', language: 'Global', regionProfile: 'italian', category: 'Royal Entry Music', mood: 'Grand Classic', style: 'imperial_fanfare', bpm: 88, durationSec: 36, tags: ['italian', 'italy', 'global', 'world', 'royal', 'opera', 'classic'] },

  // ===== MASSIVE TEMPLATE LIBRARY LANGUAGE-MOOD EXPANSION (All 11 Core Languages, Royalty-Free) =====
  // Hindi additions (Friendship, Status, Beat Sync, 3D, AI Effects, Slow Motion)
  { id: 'w-hin-m01', title: 'Yaarana Hindi Sunset Beat', artist: 'Desi Acoustic Crew', language: 'Hindi', regionProfile: 'hindi', category: 'Trending Songs', mood: 'Friendship Joy', style: 'confetti_dance', bpm: 112, durationSec: 30, tags: ['hindi', 'हिंदी', 'friendship', 'dosti', 'yaari', 'friends', 'memories', 'status'] },
  { id: 'w-hin-m02', title: 'Mumbai Midnight Beat Sync', artist: 'TrendWave Audio', language: 'Hindi', regionProfile: 'hindi', category: 'Trending Songs', mood: 'Beat Sync', style: 'viral_beat', bpm: 128, durationSec: 26, tags: ['hindi', 'हिंदी', 'beat sync', 'viral', 'reels', 'velocity', 'flash', 'shake'] },
  { id: 'w-hin-m03', title: 'Desi Cyber AI Pulse', artist: 'FutureGrid Lab', language: 'Hindi', regionProfile: 'hindi', category: 'Trending Songs', mood: 'Futuristic AI', style: 'cyber_neon', bpm: 118, durationSec: 28, tags: ['hindi', 'हिंदी', '3d', 'ai', 'ai effects', 'neon', 'glitch', 'future'] },
  { id: 'w-hin-m04', title: 'Safar Slow Motion Horizon', artist: 'FilmCraft Audio', language: 'Hindi', regionProfile: 'hindi', category: 'Cinematic Background Music', mood: 'Slow Motion', style: 'vip_slowmo', bpm: 78, durationSec: 36, tags: ['hindi', 'हिंदी', 'slow motion', 'cinematic', 'status', 'travel', 'smooth'] },

  // Bhojpuri additions (Cinematic, Slow Motion, 3D, AI Effects, Friendship, Wedding)
  { id: 'w-bho-m01', title: 'Bhojpuri Yaari Dosti Groove', artist: 'Kashi Beat Unit', language: 'Bhojpuri', regionProfile: 'bhojpuri', category: 'Trending Songs', mood: 'Friendship', style: 'confetti_dance', bpm: 116, durationSec: 30, tags: ['bhojpuri', 'भोजपुरी', 'friendship', 'yaari', 'dosti', 'friends', 'status'] },
  { id: 'w-bho-m02', title: 'Ganga Ghat 4K Cinema', artist: 'Banaras Folk Strings', language: 'Bhojpuri', regionProfile: 'bhojpuri', category: 'Cinematic Background Music', mood: 'Cinematic', style: 'imax_horizon', bpm: 84, durationSec: 36, tags: ['bhojpuri', 'भोजपुरी', 'cinematic', 'slow motion', '4k', 'status'] },
  { id: 'w-bho-m03', title: 'Bhojpuri Neon 3D Remix', artist: 'Bhojpur Bass Collective', language: 'Bhojpuri', regionProfile: 'bhojpuri', category: 'Trending Songs', mood: '3D AI Energy', style: 'cyber_neon', bpm: 124, durationSec: 28, tags: ['bhojpuri', 'भोजपुरी', '3d', 'ai', 'ai effects', 'beat sync', 'viral', 'reels'] },
  { id: 'w-bho-m04', title: 'Bhojpuri Mangalik Vivah Strings', artist: 'Banaras Folk Strings', language: 'Bhojpuri', regionProfile: 'bhojpuri', category: 'Romantic Songs', mood: 'Wedding Joy', style: 'golden_wedding', bpm: 86, durationSec: 36, tags: ['bhojpuri', 'भोजपुरी', 'wedding', 'shaadi', 'vivah', 'love', 'romantic'] },

  // Tamil additions (Cinematic, 3D, AI, Beat Sync, Friendship, Wedding)
  { id: 'w-tam-m01', title: 'Tamil Beat Sync Kuthu Drop', artist: 'Madras Beat Collective', language: 'Tamil', regionProfile: 'south_carnatic', category: 'Trending Songs', mood: 'Viral Beat Sync', style: 'viral_beat', bpm: 128, durationSec: 28, tags: ['tamil', 'தமிழ்', 'trending', 'viral', 'beat sync', 'reels', 'flash', 'shake'] },
  { id: 'w-tam-m02', title: 'Chennai Cyber 3D Synth', artist: 'Marina Film Score', language: 'Tamil', regionProfile: 'south_carnatic', category: 'Trending Songs', mood: '3D AI Future', style: 'cyber_neon', bpm: 118, durationSec: 30, tags: ['tamil', 'தமிழ்', '3d', 'ai', 'ai effects', 'neon', 'glitch'] },
  { id: 'w-tam-m03', title: 'Tamil Nanban Friendship Beat', artist: 'Madras Beat Collective', language: 'Tamil', regionProfile: 'south_carnatic', category: 'Trending Songs', mood: 'Friendship', style: 'confetti_dance', bpm: 114, durationSec: 30, tags: ['tamil', 'தமிழ்', 'friendship', 'nanban', 'friends', 'status'] },
  { id: 'w-tam-m04', title: 'Nilgiri Slow Motion Score', artist: 'Marina Film Score', language: 'Tamil', regionProfile: 'south_carnatic', category: 'Cinematic Background Music', mood: 'Slow Motion', style: 'vip_slowmo', bpm: 80, durationSec: 38, tags: ['tamil', 'தமிழ்', 'cinematic', 'slow motion', '4k', 'travel'] },
  { id: 'w-tam-m05', title: 'Tamil Kalyanam Golden Melody', artist: 'Carnatic Sound Lab', language: 'Tamil', regionProfile: 'south_carnatic', category: 'Romantic Songs', mood: 'Wedding Bliss', style: 'golden_wedding', bpm: 84, durationSec: 36, tags: ['tamil', 'தமிழ்', 'wedding', 'kalyanam', 'love', 'romantic'] },
  { id: 'w-tam-m06', title: 'Tamil Attitude Bass Walk', artist: 'Madras Beat Collective', language: 'Tamil', regionProfile: 'south_carnatic', category: 'Attitude Songs', mood: 'Bold Mass', style: 'gangster_trap', bpm: 94, durationSec: 30, tags: ['tamil', 'தமிழ்', 'attitude', 'mass', 'swag', 'status'] },

  // Telugu additions (Cinematic, Trending, 3D, AI, Friendship, Slow Motion)
  { id: 'w-tel-m01', title: 'Telugu Viral Reel Bass Sync', artist: 'Hyderabad Score Lab', language: 'Telugu', regionProfile: 'south_carnatic', category: 'Trending Songs', mood: 'Viral Beat Sync', style: 'viral_beat', bpm: 126, durationSec: 28, tags: ['telugu', 'తెలుగు', 'trending', 'viral', 'beat sync', 'reels', 'flash'] },
  { id: 'w-tel-m02', title: 'Hyderabad Neon 3D Pulse', artist: 'Hyderabad Score Lab', language: 'Telugu', regionProfile: 'south_carnatic', category: 'Trending Songs', mood: '3D AI Tech', style: 'cyber_neon', bpm: 118, durationSec: 30, tags: ['telugu', 'తెలుగు', '3d', 'ai', 'ai effects', 'neon', 'glitch'] },
  { id: 'w-tel-m03', title: 'Telugu Sneham Friendship Beat', artist: 'Godavari Acoustic', language: 'Telugu', regionProfile: 'south_carnatic', category: 'Trending Songs', mood: 'Friendship', style: 'confetti_dance', bpm: 112, durationSec: 30, tags: ['telugu', 'తెలుగు', 'friendship', 'friends', 'sneham', 'status'] },
  { id: 'w-tel-m04', title: 'Araku Valley 4K Slow-Mo', artist: 'Hyderabad Score Lab', language: 'Telugu', regionProfile: 'south_carnatic', category: 'Cinematic Background Music', mood: 'Cinematic', style: 'imax_horizon', bpm: 84, durationSec: 38, tags: ['telugu', 'తెలుగు', 'cinematic', 'slow motion', '4k', 'status'] },
  { id: 'w-tel-m05', title: 'Telugu Mass Swag Drop', artist: 'Hyderabad Score Lab', language: 'Telugu', regionProfile: 'south_carnatic', category: 'Attitude Songs', mood: 'Hero Swag', style: 'gangster_trap', bpm: 96, durationSec: 30, tags: ['telugu', 'తెలుగు', 'attitude', 'mass', 'hero', 'swag'] },

  // Punjabi additions (Trending, Cinematic, Slow Motion, 3D, AI, Friendship, Wedding)
  { id: 'w-pun-m01', title: 'Punjab Viral Beat Sync Dhol', artist: 'Punjab Dhol Unit', language: 'Punjabi', regionProfile: 'punjabi', category: 'Trending Songs', mood: 'Beat Sync', style: 'viral_beat', bpm: 126, durationSec: 28, tags: ['punjabi', 'पंजाबी', 'trending', 'viral', 'beat sync', 'reels', 'flash'] },
  { id: 'w-pun-m02', title: 'Punjabi Cyber Neon 3D Drop', artist: 'Amritsar Beat Lab', language: 'Punjabi', regionProfile: 'punjabi', category: 'Trending Songs', mood: '3D AI Synth', style: 'cyber_neon', bpm: 120, durationSec: 28, tags: ['punjabi', 'पंजाबी', '3d', 'ai', 'ai effects', 'neon', 'glitch'] },
  { id: 'w-pun-m03', title: 'Punjabi Yaarian Friendship Vibe', artist: 'Sargam Studio Punjab', language: 'Punjabi', regionProfile: 'punjabi', category: 'Trending Songs', mood: 'Friendship', style: 'confetti_dance', bpm: 114, durationSec: 30, tags: ['punjabi', 'पंजाबी', 'friendship', 'yaarian', 'friends', 'status'] },
  { id: 'w-pun-m04', title: 'Mustang Highway Slow-Mo', artist: 'Amritsar Beat Lab', language: 'Punjabi', regionProfile: 'punjabi', category: 'Cinematic Background Music', mood: 'Slow Motion', style: 'vip_slowmo', bpm: 80, durationSec: 36, tags: ['punjabi', 'पंजाबी', 'cinematic', 'slow motion', 'car', 'status'] },
  { id: 'w-pun-m05', title: 'Punjabi Anand Wedding Strings', artist: 'Sargam Studio Punjab', language: 'Punjabi', regionProfile: 'punjabi', category: 'Romantic Songs', mood: 'Wedding Joy', style: 'golden_wedding', bpm: 86, durationSec: 36, tags: ['punjabi', 'पंजाबी', 'wedding', 'shaadi', 'love', 'couple'] },

  // English additions (Cinematic, Slow Motion, Friendship, Wedding, Beat Sync, 3D, AI)
  { id: 'w-eng-m01', title: 'Velocity Beat Sync Pulse', artist: 'PulseGrid Records', language: 'English', regionProfile: 'english', category: 'Trending Songs', mood: 'Beat Sync', style: 'viral_beat', bpm: 128, durationSec: 26, tags: ['english', 'beat sync', 'viral', 'trending', 'reels', 'velocity', 'flash'] },
  { id: 'w-eng-m02', title: 'Quantum AI Hologram Synth', artist: 'PulseGrid Records', language: 'English', regionProfile: 'english', category: 'Trending Songs', mood: '3D AI Effects', style: 'cyber_neon', bpm: 118, durationSec: 28, tags: ['english', '3d', 'ai', 'ai effects', 'glitch', 'future', 'neon'] },
  { id: 'w-eng-m03', title: 'Summer Roadtrip Friends', artist: 'Velvet Horizon', language: 'English', regionProfile: 'english', category: 'Trending Songs', mood: 'Friendship', style: 'confetti_dance', bpm: 116, durationSec: 30, tags: ['english', 'friendship', 'friends', 'roadtrip', 'memories', 'status'] },
  { id: 'w-eng-m04', title: 'Aurora Slow Motion Cinema', artist: 'Hollywood Pulse', language: 'English', regionProfile: 'english', category: 'Cinematic Background Music', mood: 'Slow Motion', style: 'vip_slowmo', bpm: 78, durationSec: 38, tags: ['english', 'cinematic', 'slow motion', '4k', 'status', 'epic'] },
  { id: 'w-eng-m05', title: 'Golden Vows Wedding Piano', artist: 'Velvet Horizon', language: 'English', regionProfile: 'english', category: 'Romantic Songs', mood: 'Wedding', style: 'golden_wedding', bpm: 82, durationSec: 38, tags: ['english', 'wedding', 'love', 'romantic', 'couple', 'forever'] },

  // Haryanvi additions (Romantic, Sad, Cinematic, Slow Motion, 3D, AI, Friendship)
  { id: 'w-har-m01', title: 'Haryanvi Flute Love Breeze', artist: 'Haryana Sound Crew', language: 'Haryanvi', regionProfile: 'haryanvi', category: 'Romantic Songs', mood: 'Desi Love', style: 'romantic_flute', bpm: 84, durationSec: 34, tags: ['haryanvi', 'हरियाणवी', 'romantic', 'love', 'wedding', 'couple'] },
  { id: 'w-har-m02', title: 'Haryanvi Yaad Sad Keys', artist: 'Gurgaon Trap Unit', language: 'Haryanvi', regionProfile: 'haryanvi', category: 'Sad Songs', mood: 'Emotional', style: 'sad_piano', bpm: 70, durationSec: 36, tags: ['haryanvi', 'हरियाणवी', 'sad', 'emotional', 'dard', 'status'] },
  { id: 'w-har-m03', title: 'Haryanvi Highway Slow-Mo', artist: 'Haryana Sound Crew', language: 'Haryanvi', regionProfile: 'haryanvi', category: 'Cinematic Background Music', mood: 'Cinematic', style: 'imax_horizon', bpm: 84, durationSec: 36, tags: ['haryanvi', 'हरियाणवी', 'cinematic', 'slow motion', '4k', 'car'] },
  { id: 'w-har-m04', title: 'Haryanvi Cyber 3D Beat', artist: 'Gurgaon Trap Unit', language: 'Haryanvi', regionProfile: 'haryanvi', category: 'Trending Songs', mood: '3D AI Energy', style: 'cyber_neon', bpm: 120, durationSec: 28, tags: ['haryanvi', 'हरियाणवी', '3d', 'ai', 'ai effects', 'beat sync', 'viral'] },
  { id: 'w-har-m05', title: 'Haryanvi Bhaichara Friends Beat', artist: 'Haryana Sound Crew', language: 'Haryanvi', regionProfile: 'haryanvi', category: 'Trending Songs', mood: 'Friendship', style: 'confetti_dance', bpm: 114, durationSec: 30, tags: ['haryanvi', 'हरियाणवी', 'friendship', 'bhaichara', 'friends', 'status'] },

  // Marathi additions (Sad, Trending, Cinematic, Slow Motion, 3D, AI, Friendship)
  { id: 'w-mar-m01', title: 'Marathi Raindrop Sad Piano', artist: 'Konkan Melody Lab', language: 'Marathi', regionProfile: 'marathi', category: 'Sad Songs', mood: 'Emotional', style: 'sad_piano', bpm: 70, durationSec: 36, tags: ['marathi', 'मराठी', 'sad', 'emotional', 'rain', 'status'] },
  { id: 'w-mar-m02', title: 'Pune Viral Beat Sync Groove', artist: 'Mumbai Beat Lab', language: 'Marathi', regionProfile: 'marathi', category: 'Trending Songs', mood: 'Viral Beat', style: 'viral_beat', bpm: 124, durationSec: 28, tags: ['marathi', 'मराठी', 'trending', 'viral', 'beat sync', 'reels'] },
  { id: 'w-mar-m03', title: 'Marathi Cyber Neon 3D Mix', artist: 'Mumbai Beat Lab', language: 'Marathi', regionProfile: 'marathi', category: 'Trending Songs', mood: '3D AI Synth', style: 'cyber_neon', bpm: 118, durationSec: 28, tags: ['marathi', 'मराठी', '3d', 'ai', 'ai effects', 'neon', 'glitch'] },
  { id: 'w-mar-m04', title: 'Sahyadri 4K Slow Motion', artist: 'Konkan Melody Lab', language: 'Marathi', regionProfile: 'marathi', category: 'Cinematic Background Music', mood: 'Slow Motion', style: 'vip_slowmo', bpm: 80, durationSec: 36, tags: ['marathi', 'मराठी', 'cinematic', 'slow motion', '4k', 'travel'] },
  { id: 'w-mar-m05', title: 'Marathi Maitri Friendship Beat', artist: 'Konkan Melody Lab', language: 'Marathi', regionProfile: 'marathi', category: 'Trending Songs', mood: 'Friendship', style: 'confetti_dance', bpm: 114, durationSec: 30, tags: ['marathi', 'मराठी', 'friendship', 'maitri', 'friends', 'status'] },

  // Bengali additions (Attitude, Trending, Slow Motion, 3D, AI, Friendship, Wedding)
  { id: 'w-ben-m01', title: 'Kolkata Bass Attitude Drop', artist: 'Bengal Rhythm Collective', language: 'Bengali', regionProfile: 'bengali', category: 'Attitude Songs', mood: 'Bold Swag', style: 'gangster_trap', bpm: 96, durationSec: 30, tags: ['bengali', 'bangla', 'বাংলা', 'attitude', 'rangdari', 'swag', 'status'] },
  { id: 'w-ben-m02', title: 'Bangla Viral Reel Beat Sync', artist: 'Bengal Rhythm Collective', language: 'Bengali', regionProfile: 'bengali', category: 'Trending Songs', mood: 'Beat Sync', style: 'viral_beat', bpm: 124, durationSec: 28, tags: ['bengali', 'bangla', 'বাংলা', 'trending', 'viral', 'beat sync', 'reels'] },
  { id: 'w-ben-m03', title: 'Bangla Neon 3D AI Pulse', artist: 'Hooghly Strings', language: 'Bengali', regionProfile: 'bengali', category: 'Trending Songs', mood: '3D AI Tech', style: 'cyber_neon', bpm: 118, durationSec: 28, tags: ['bengali', 'bangla', 'বাংলা', '3d', 'ai', 'ai effects', 'neon', 'glitch'] },
  { id: 'w-ben-m04', title: 'Bangla Bondhu Friendship Melody', artist: 'Shantiniketan Folk', language: 'Bengali', regionProfile: 'bengali', category: 'Trending Songs', mood: 'Friendship', style: 'confetti_dance', bpm: 112, durationSec: 30, tags: ['bengali', 'bangla', 'বাংলা', 'friendship', 'bondhu', 'friends', 'status'] },
  { id: 'w-ben-m05', title: 'Bangla Biye Wedding Symphony', artist: 'Shantiniketan Folk', language: 'Bengali', regionProfile: 'bengali', category: 'Romantic Songs', mood: 'Wedding Joy', style: 'golden_wedding', bpm: 84, durationSec: 36, tags: ['bengali', 'bangla', 'বাংলা', 'wedding', 'biye', 'love', 'romantic'] },

  // Malayalam additions (Attitude, Trending, Beat Sync, 3D, AI, Friendship, Wedding)
  { id: 'w-mal-m01', title: 'Kochi Mass Bass Attitude', artist: 'Malabar Rhythm Unit', language: 'Malayalam', regionProfile: 'south_carnatic', category: 'Attitude Songs', mood: 'Bold Mass', style: 'gangster_trap', bpm: 96, durationSec: 30, tags: ['malayalam', 'മലയാളം', 'attitude', 'mass', 'swag', 'status'] },
  { id: 'w-mal-m02', title: 'Mollywood Viral Beat Sync', artist: 'Malabar Rhythm Unit', language: 'Malayalam', regionProfile: 'south_carnatic', category: 'Trending Songs', mood: 'Beat Sync', style: 'viral_beat', bpm: 124, durationSec: 28, tags: ['malayalam', 'മലയാളം', 'trending', 'viral', 'beat sync', 'reels'] },
  { id: 'w-mal-m03', title: 'Kochi Neon 3D AI Pulse', artist: 'Kochi Acoustic Lab', language: 'Malayalam', regionProfile: 'south_carnatic', category: 'Trending Songs', mood: '3D AI Synth', style: 'cyber_neon', bpm: 118, durationSec: 28, tags: ['malayalam', 'മലയാളം', '3d', 'ai', 'ai effects', 'neon', 'glitch'] },
  { id: 'w-mal-m04', title: 'Kerala Changathi Friendship', artist: 'Kochi Acoustic Lab', language: 'Malayalam', regionProfile: 'south_carnatic', category: 'Trending Songs', mood: 'Friendship', style: 'confetti_dance', bpm: 112, durationSec: 30, tags: ['malayalam', 'മലയാളം', 'friendship', 'friends', 'memories', 'status'] },
  { id: 'w-mal-m05', title: 'Kerala Wedding Golden Flute', artist: 'Kochi Acoustic Lab', language: 'Malayalam', regionProfile: 'south_carnatic', category: 'Romantic Songs', mood: 'Wedding', style: 'golden_wedding', bpm: 82, durationSec: 36, tags: ['malayalam', 'മലയാളം', 'wedding', 'love', 'romantic', 'couple'] },

  // Kannada additions (Sad, Birthday/Festival, Cinematic, Slow Motion, 3D, AI, Friendship, Wedding)
  { id: 'w-kan-m01', title: 'Bengaluru Rain Sad Piano', artist: 'Bengaluru Strings', language: 'Kannada', regionProfile: 'south_carnatic', category: 'Sad Songs', mood: 'Emotional', style: 'sad_piano', bpm: 70, durationSec: 36, tags: ['kannada', 'ಕನ್ನಡ', 'sad', 'emotional', 'rain', 'status'] },
  { id: 'w-kan-m02', title: 'Kannada Utsav & Birthday Beat', artist: 'Mysuru Sound Unit', language: 'Kannada', regionProfile: 'south_carnatic', category: 'Birthday & Festival Songs', mood: 'Festive Joy', style: 'festival_party', bpm: 124, durationSec: 30, tags: ['kannada', 'ಕನ್ನಡ', 'birthday', 'festival', 'ugadi', 'celebration', 'party'] },
  { id: 'w-kan-m03', title: 'Coorg Mist 4K Slow-Mo', artist: 'Bengaluru Strings', language: 'Kannada', regionProfile: 'south_carnatic', category: 'Cinematic Background Music', mood: 'Slow Motion', style: 'vip_slowmo', bpm: 80, durationSec: 38, tags: ['kannada', 'ಕನ್ನಡ', 'cinematic', 'slow motion', '4k', 'travel'] },
  { id: 'w-kan-m04', title: 'Kannada Cyber 3D AI Beat', artist: 'Mysuru Sound Unit', language: 'Kannada', regionProfile: 'south_carnatic', category: 'Trending Songs', mood: '3D AI Future', style: 'cyber_neon', bpm: 118, durationSec: 28, tags: ['kannada', 'ಕನ್ನಡ', '3d', 'ai', 'ai effects', 'neon', 'glitch', 'beat sync'] },
  { id: 'w-kan-m05', title: 'Kannada Geleya Friendship Vibe', artist: 'Bengaluru Strings', language: 'Kannada', regionProfile: 'south_carnatic', category: 'Trending Songs', mood: 'Friendship', style: 'confetti_dance', bpm: 114, durationSec: 30, tags: ['kannada', 'ಕನ್ನಡ', 'friendship', 'geleya', 'friends', 'status'] },
  { id: 'w-kan-m06', title: 'Kannada Maduve Wedding Melody', artist: 'Bengaluru Strings', language: 'Kannada', regionProfile: 'south_carnatic', category: 'Romantic Songs', mood: 'Wedding Bliss', style: 'golden_wedding', bpm: 84, durationSec: 36, tags: ['kannada', 'ಕನ್ನಡ', 'wedding', 'maduve', 'love', 'romantic'] },

  // ===== FEATURED BHOJPURI & RANGDARI/BHAUKAL ROYALTY-FREE STUDIO TRACKS (18 Original Tracks) =====
  { id: 'w-bhf-01', title: 'Lal Chunariya Prem Melody', artist: 'Kashi Folk Strings', language: 'Bhojpuri', regionProfile: 'bhojpuri', category: 'Romantic Songs', mood: 'Romantic Couple', style: 'romantic_flute', bpm: 84, durationSec: 34, tags: ['bhojpuri', 'भोजपुरी', 'romantic', 'couple', 'sadiya', 'love', 'flute', 'featured'] },
  { id: 'w-bhf-02', title: 'Desi Raja Heavy Bass', artist: 'Bhojpur Bass Lab', language: 'Bhojpuri', regionProfile: 'bhojpuri', category: 'Attitude Songs', mood: 'Attitude Power', style: 'rangdari_808', bpm: 98, durationSec: 30, tags: ['bhojpuri', 'भोजपुरी', 'attitude', 'raja', 'boss', 'bass', 'swag', 'featured'] },
  { id: 'w-bhf-03', title: 'Aangan Pyar Bansuri Story', artist: 'Banaras Acoustic Lab', language: 'Bhojpuri', regionProfile: 'bhojpuri', category: 'Romantic Songs', mood: 'Love Story', style: 'acoustic_love', bpm: 82, durationSec: 36, tags: ['bhojpuri', 'भोजपुरी', 'love story', 'romantic', 'couple', 'bansuri', 'featured'] },
  { id: 'w-bhf-04', title: 'Bhojpuri Viral Party Drop', artist: 'Purvanchal Beats', language: 'Bhojpuri', regionProfile: 'bhojpuri', category: 'Trending Songs', mood: 'Trending Reel', style: 'viral_beat', bpm: 126, durationSec: 28, tags: ['bhojpuri', 'भोजपुरी', 'trending', 'viral', 'reels', 'party', 'beat sync', 'featured'] },
  { id: 'w-bhf-05', title: 'Bhojpuri DJ Dance Dholak', artist: 'Purvanchal Beats', language: 'Bhojpuri', regionProfile: 'bhojpuri', category: 'Trending Songs', mood: 'Dance Beat', style: 'confetti_dance', bpm: 128, durationSec: 28, tags: ['bhojpuri', 'भोजपुरी', 'dance', 'dj', 'dholak', 'beat sync', 'energy', 'featured'] },
  { id: 'w-bhf-06', title: 'Dil Ke Raja 4K Cinema', artist: 'Kashi Folk Strings', language: 'Bhojpuri', regionProfile: 'bhojpuri', category: 'Cinematic Background Music', mood: 'Cinematic Royal', style: 'imax_horizon', bpm: 86, durationSec: 36, tags: ['bhojpuri', 'भोजपुरी', 'cinematic', '4k', 'slow motion', 'dil', 'featured'] },
  { id: 'w-bhf-07', title: 'Nadi Kinare Dard Piano', artist: 'Surila Dard Studio', language: 'Bhojpuri', regionProfile: 'bhojpuri', category: 'Sad Songs', mood: 'Sad Emotional', style: 'sad_piano', bpm: 68, durationSec: 36, tags: ['bhojpuri', 'भोजपुरी', 'sad', 'status', 'dard', 'emotional', 'river', 'featured'] },
  { id: 'w-bhf-08', title: 'Hello Desi Swag 808', artist: 'Arrah Trap Collective', language: 'Bhojpuri', regionProfile: 'bhojpuri', category: 'Attitude Songs', mood: 'Swag Groove', style: 'fearless_drop', bpm: 106, durationSec: 28, tags: ['bhojpuri', 'भोजपुरी', 'swag', 'hello', 'attitude', 'reels', 'featured'] },
  { id: 'w-bhf-09', title: 'Shubh Sadiya Vivah Dhol', artist: 'Banaras Acoustic Lab', language: 'Bhojpuri', regionProfile: 'bhojpuri', category: 'Romantic Songs', mood: 'Wedding Joy', style: 'golden_wedding', bpm: 90, durationSec: 36, tags: ['bhojpuri', 'भोजपुरी', 'wedding', 'shaadi', 'sadiya', 'vivah', 'featured'] },
  { id: 'w-bhf-10', title: 'Kamariya Beat Sync Groove', artist: 'Purvanchal Beats', language: 'Bhojpuri', regionProfile: 'bhojpuri', category: 'Trending Songs', mood: 'Couple Dance', style: 'viral_beat', bpm: 122, durationSec: 30, tags: ['bhojpuri', 'भोजपुरी', 'couple', 'status', 'dance', 'beat sync', 'featured'] },
  { id: 'w-bhf-11', title: 'Rangdari Status Sub Bass', artist: 'Bhojpur Bass Lab', language: 'Bhojpuri', regionProfile: 'bhojpuri', category: 'Rangdari Songs', mood: 'Rangdari Power', style: 'rangdari_808', bpm: 96, durationSec: 32, tags: ['bhojpuri', 'भोजपुरी', 'rangdari', 'रंगदारी', 'status', 'bhaukal', 'featured'] },
  { id: 'w-bhf-12', title: 'Dabangai Entry Brass Drop', artist: 'Arrah Trap Collective', language: 'Bhojpuri', regionProfile: 'bhojpuri', category: 'Rangdari Songs', mood: 'Dabang Entry', style: 'fearless_drop', bpm: 100, durationSec: 30, tags: ['bhojpuri', 'भोजपुरी', 'dabang', 'दबंगई', 'entry', 'rangdari', 'featured'] },
  { id: 'w-bhf-13', title: 'Desi Bhaukal Thunder 808', artist: 'Bhojpur Bass Lab', language: 'Bhojpuri', regionProfile: 'bhojpuri', category: 'Rangdari Songs', mood: 'Desi Bhaukal', style: 'gangster_trap', bpm: 94, durationSec: 32, tags: ['bhojpuri', 'भोजपुरी', 'bhaukal', 'भौकाल', 'rangdari', 'desi', 'featured'] },
  { id: 'w-bhf-14', title: 'Bhojpuriya Royal Swag Brass', artist: 'Kashi Royal Unit', language: 'Bhojpuri', regionProfile: 'bhojpuri', category: 'Royal Entry Music', mood: 'Royal Swag', style: 'royal_brass', bpm: 92, durationSec: 34, tags: ['bhojpuri', 'भोजपुरी', 'royal', 'swag', 'रॉयल', 'entry', 'featured'] },
  { id: 'w-bhf-15', title: 'Dabang Boys Street Anthem', artist: 'Arrah Trap Collective', language: 'Bhojpuri', regionProfile: 'bhojpuri', category: 'Attitude Songs', mood: 'Boys Swag', style: 'rangdari_808', bpm: 104, durationSec: 30, tags: ['bhojpuri', 'भोजपुरी', 'dabang', 'boys', 'दबंग', 'attitude', 'featured'] },
  { id: 'w-bhf-16', title: 'Rangdar Balam Noir Trap', artist: 'Bhojpur Bass Lab', language: 'Bhojpuri', regionProfile: 'bhojpuri', category: 'Rangdari Songs', mood: 'Gangster Noir', style: 'gangster_trap', bpm: 88, durationSec: 34, tags: ['bhojpuri', 'भोजपुरी', 'gangster', 'गैंगस्टर', 'cinematic', 'rangdar', 'featured'] },
  { id: 'w-bhf-17', title: 'Black Car Royal Night Beat', artist: 'Arrah Trap Collective', language: 'Bhojpuri', regionProfile: 'bhojpuri', category: 'Royal Entry Music', mood: 'Black Car Entry', style: 'vip_slowmo', bpm: 84, durationSec: 32, tags: ['bhojpuri', 'भोजपुरी', 'black car', 'car entry', 'slow motion', 'royal', 'featured'] },
  { id: 'w-bhf-18', title: 'Dabang Raja King Fanfare', artist: 'Kashi Royal Unit', language: 'Bhojpuri', regionProfile: 'bhojpuri', category: 'Royal Entry Music', mood: 'Desi King', style: 'imperial_fanfare', bpm: 90, durationSec: 34, tags: ['bhojpuri', 'भोजपुरी', 'desi king', 'king', 'raja', 'royal', 'rangdari', 'featured'] },
];

export function inferCoreTrackLanguage(trackId: string, category: WorldTrackCategory): {
  language: string;
  regionProfile: MusicRegionProfile;
} {
  if (category === 'Rangdari Songs') {
    const n = parseInt(trackId.replace(/\D+/g, ''), 10) || 1;
    if (n % 2 === 0) return { language: 'Bhojpuri', regionProfile: 'bhojpuri' };
    return { language: 'Hindi', regionProfile: 'hindi' };
  }
  if (category === 'Bajrang Bali Bhajans' || category === 'Mahadev Bhajans') {
    const n = parseInt(trackId.replace(/\D+/g, ''), 10) || 1;
    if (n === 5) return { language: 'Sanskrit', regionProfile: 'sanskrit' };
    return { language: 'Hindi', regionProfile: 'hindi' };
  }
  if (category === 'Trending Songs' || category === 'Cinematic Background Music') {
    const n = parseInt(trackId.replace(/\D+/g, ''), 10) || 1;
    if (n % 2 === 0) return { language: 'English', regionProfile: 'english' };
    return { language: 'Hindi', regionProfile: 'hindi' };
  }
  return { language: 'Hindi', regionProfile: 'hindi' };
}

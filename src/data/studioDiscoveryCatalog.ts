import { smartSearchTemplates, STUDIO_TEMPLATES, type StudioTemplate } from './templateLibrary';

export interface DiscoveryCategoryItem {
  id: string;
  label: string;
  query: string;
  fallbackQuery: string;
  gradientFrom: string;
  gradientTo: string;
  accent: string;
  badge: string;
}

/** All 25 Professional Video Editing Style Categories */
export const VIDEO_EDITING_CATEGORIES: DiscoveryCategoryItem[] = [
  { id: 'ed-cinematic', label: 'Cinematic', query: 'cinematic', fallbackQuery: '4k', gradientFrom: '#1e1b4b', gradientTo: '#0f172a', accent: '#818cf8', badge: '4K' },
  { id: 'ed-reels', label: 'Trending Reels', query: 'reels', fallbackQuery: 'trending', gradientFrom: '#4c1d95', gradientTo: '#831843', accent: '#f472b6', badge: 'HOT' },
  { id: 'ed-slowmo', label: 'Slow Motion', query: 'slow motion', fallbackQuery: 'cinematic', gradientFrom: '#064e3b', gradientTo: '#0f172a', accent: '#34d399', badge: '0.5x' },
  { id: 'ed-beatsync', label: 'Beat Sync', query: 'beat', fallbackQuery: 'trending', gradientFrom: '#7c2d12', gradientTo: '#1c1917', accent: '#fb923c', badge: 'BPM' },
  { id: 'ed-velocity', label: 'Velocity', query: 'speed', fallbackQuery: 'attitude', gradientFrom: '#0c4a6e', gradientTo: '#1e1b4b', accent: '#38bdf8', badge: 'PRO' },
  { id: 'ed-3d', label: '3D', query: '3d', fallbackQuery: 'cinematic', gradientFrom: '#1e3a8a', gradientTo: '#312e81', accent: '#60a5fa', badge: '3D' },
  { id: 'ed-ai', label: 'AI Editing', query: 'ai', fallbackQuery: 'trending', gradientFrom: '#581c87', gradientTo: '#0f172a', accent: '#c084fc', badge: 'AI' },
  { id: 'ed-music', label: 'Music Video', query: 'music', fallbackQuery: 'beat', gradientFrom: '#881337', gradientTo: '#1f2937', accent: '#fb7185', badge: 'WAV' },
  { id: 'ed-slideshow', label: 'Photo Slideshow', query: 'photo', fallbackQuery: 'memories', gradientFrom: '#115e59', gradientTo: '#1e293b', accent: '#2dd4bf', badge: 'MIX' },
  { id: 'ed-wedding', label: 'Wedding', query: 'wedding', fallbackQuery: 'love', gradientFrom: '#78350f', gradientTo: '#450a0a', accent: '#fbbf24', badge: 'ROYAL' },
  { id: 'ed-travel', label: 'Travel', query: 'travel', fallbackQuery: 'cinematic', gradientFrom: '#0369a1', gradientTo: '#064e3b', accent: '#38bdf8', badge: 'HD' },
  { id: 'ed-vlog', label: 'Vlog', query: 'vlog', fallbackQuery: 'youtube', gradientFrom: '#3f6212', gradientTo: '#1e293b', accent: '#a3e635', badge: 'YT' },
  { id: 'ed-gaming', label: 'Gaming', query: 'gaming', fallbackQuery: 'glitch', gradientFrom: '#312e81', gradientTo: '#0f172a', accent: '#22d3ee', badge: 'FPS' },
  { id: 'ed-anime', label: 'Anime', query: 'anime', fallbackQuery: '3d', gradientFrom: '#701a75', gradientTo: '#1e1b4b', accent: '#e879f9', badge: 'FX' },
  { id: 'ed-lyrics', label: 'Lyrics', query: 'lyrics', fallbackQuery: 'status', gradientFrom: '#1f2937', gradientTo: '#0f172a', accent: '#f9a8d4', badge: 'TXT' },
  { id: 'ed-shake', label: 'Shake', query: 'shake', fallbackQuery: 'attitude', gradientFrom: '#7f1d1d', gradientTo: '#111827', accent: '#f87171', badge: 'BASS' },
  { id: 'ed-flash', label: 'Flash', query: 'flash', fallbackQuery: 'beat', gradientFrom: '#713f12', gradientTo: '#18181b', accent: '#fde047', badge: 'POP' },
  { id: 'ed-zoom', label: 'Zoom', query: 'zoom', fallbackQuery: 'cinematic', gradientFrom: '#164e63', gradientTo: '#0f172a', accent: '#22d3ee', badge: '3D' },
  { id: 'ed-color', label: 'Professional Color Grading', query: 'color', fallbackQuery: 'cinematic', gradientFrom: '#7c2d12', gradientTo: '#0c4a6e', accent: '#fbbf24', badge: 'LUT' },
  { id: 'ed-doc', label: 'Documentary', query: 'documentary', fallbackQuery: 'cinematic', gradientFrom: '#27272a', gradientTo: '#09090b', accent: '#cbd5e1', badge: 'FILM' },
  { id: 'ed-promo', label: 'Promotional', query: 'promo', fallbackQuery: 'business', gradientFrom: '#065f46', gradientTo: '#1e3a8a', accent: '#34d399', badge: 'ADS' },
  { id: 'ed-type', label: 'Typography', query: 'typography', fallbackQuery: 'intro', gradientFrom: '#4338ca', gradientTo: '#18181b', accent: '#a5b4fc', badge: 'TYPE' },
  { id: 'ed-greenscreen', label: 'Green Screen', query: 'green', fallbackQuery: 'ai', gradientFrom: '#14532d', gradientTo: '#052e16', accent: '#4ade80', badge: 'KEY' },
  { id: 'ed-split', label: 'Split Screen', query: 'split', fallbackQuery: 'collage', gradientFrom: '#3b0764', gradientTo: '#0c4a6e', accent: '#c084fc', badge: 'GRID' },
  { id: 'ed-motion', label: 'Motion Graphics', query: 'motion', fallbackQuery: '3d', gradientFrom: '#0f766e', gradientTo: '#312e81', accent: '#5eead4', badge: 'VFX' },
];

/** All 50 Template Categories — guaranteed non-empty via resolveTemplatesForCategory() */
export const ALL_TEMPLATE_CATEGORIES_50: DiscoveryCategoryItem[] = [
  { id: 'tc-love', label: 'Love', query: 'love', fallbackQuery: 'romantic', gradientFrom: '#831843', gradientTo: '#4c1d95', accent: '#f472b6', badge: '❤' },
  { id: 'tc-attitude', label: 'Attitude', query: 'attitude', fallbackQuery: 'rangdari', gradientFrom: '#7f1d1d', gradientTo: '#0f172a', accent: '#f87171', badge: '🔥' },
  { id: 'tc-sad', label: 'Sad', query: 'sad', fallbackQuery: 'emotional', gradientFrom: '#1e293b', gradientTo: '#09090b', accent: '#94a3b8', badge: '💔' },
  { id: 'tc-romantic', label: 'Romantic', query: 'romantic', fallbackQuery: 'love', gradientFrom: '#9d174d', gradientTo: '#3b0764', accent: '#f9a8d4', badge: '💕' },
  { id: 'tc-friendship', label: 'Friendship', query: 'friend', fallbackQuery: 'memories', gradientFrom: '#0369a1', gradientTo: '#312e81', accent: '#7dd3fc', badge: '🤝' },
  { id: 'tc-birthday', label: 'Birthday', query: 'birthday', fallbackQuery: 'party', gradientFrom: '#86198f', gradientTo: '#78350f', accent: '#fde047', badge: '🎂' },
  { id: 'tc-wedding', label: 'Wedding', query: 'wedding', fallbackQuery: 'royal', gradientFrom: '#78350f', gradientTo: '#450a0a', accent: '#fcd34d', badge: '💍' },
  { id: 'tc-couple', label: 'Couple', query: 'couple', fallbackQuery: 'romantic', gradientFrom: '#881337', gradientTo: '#312e81', accent: '#fda4af', badge: '💑' },
  { id: 'tc-family', label: 'Family', query: 'family', fallbackQuery: 'memories', gradientFrom: '#065f46', gradientTo: '#1e293b', accent: '#6ee7b7', badge: '🏠' },
  { id: 'tc-trending', label: 'Trending', query: 'trending', fallbackQuery: 'reels', gradientFrom: '#6d28d9', gradientTo: '#be185d', accent: '#f472b6', badge: '🔥' },
  { id: 'tc-viral', label: 'Viral', query: 'viral', fallbackQuery: 'trending', gradientFrom: '#9a3412', gradientTo: '#4c1d95', accent: '#fb923c', badge: '⚡' },
  { id: 'tc-reels', label: 'Instagram Reels', query: 'instagram reels', fallbackQuery: 'reels', gradientFrom: '#701a75', gradientTo: '#be123c', accent: '#fb7185', badge: 'IG' },
  { id: 'tc-shorts', label: 'YouTube Shorts', query: 'youtube shorts', fallbackQuery: 'shorts', gradientFrom: '#991b1b', gradientTo: '#18181b', accent: '#f87171', badge: 'YT' },
  { id: 'tc-cinematic', label: 'Cinematic', query: 'cinematic', fallbackQuery: '4k', gradientFrom: '#1e1b4b', gradientTo: '#09090b', accent: '#818cf8', badge: '4K' },
  { id: 'tc-slowmo', label: 'Slow Motion', query: 'slow motion', fallbackQuery: 'cinematic', gradientFrom: '#064e3b', gradientTo: '#0f172a', accent: '#34d399', badge: '0.5x' },
  { id: 'tc-velocity', label: 'Velocity', query: 'speed', fallbackQuery: 'beat', gradientFrom: '#0c4a6e', gradientTo: '#1e1b4b', accent: '#38bdf8', badge: 'RAMP' },
  { id: 'tc-beatsync', label: 'Beat Sync', query: 'beat', fallbackQuery: 'trending', gradientFrom: '#7c2d12', gradientTo: '#09090b', accent: '#fb923c', badge: 'BPM' },
  { id: 'tc-photodump', label: 'Photo Dump', query: 'photo', fallbackQuery: 'memories', gradientFrom: '#115e59', gradientTo: '#1f2937', accent: '#5eead4', badge: 'CAM' },
  { id: 'tc-memories', label: 'Memories', query: 'memories', fallbackQuery: 'love', gradientFrom: '#451a03', gradientTo: '#1e293b', accent: '#fbbf24', badge: 'OLD' },
  { id: 'tc-festival', label: 'Festival', query: 'festival', fallbackQuery: 'diwali', gradientFrom: '#92400e', gradientTo: '#701a75', accent: '#fde047', badge: '🪔' },
  { id: 'tc-travel', label: 'Travel', query: 'travel', fallbackQuery: 'nature', gradientFrom: '#075985', gradientTo: '#065f46', accent: '#38bdf8', badge: '✈' },
  { id: 'tc-nature', label: 'Nature', query: 'nature', fallbackQuery: 'travel', gradientFrom: '#14532d', gradientTo: '#0c4a6e', accent: '#4ade80', badge: '🌿' },
  { id: 'tc-fashion', label: 'Fashion', query: 'fashion', fallbackQuery: 'aesthetic', gradientFrom: '#581c87', gradientTo: '#18181b', accent: '#e879f9', badge: 'STYLE' },
  { id: 'tc-gym', label: 'Gym', query: 'gym', fallbackQuery: 'attitude', gradientFrom: '#27272a', gradientTo: '#7f1d1d', accent: '#f97316', badge: '💪' },
  { id: 'tc-sports', label: 'Sports', query: 'sports', fallbackQuery: 'energy', gradientFrom: '#1e3a8a', gradientTo: '#0f172a', accent: '#60a5fa', badge: '⚡' },
  { id: 'tc-gaming', label: 'Gaming', query: 'gaming', fallbackQuery: 'glitch', gradientFrom: '#312e81', gradientTo: '#09090b', accent: '#22d3ee', badge: '🎮' },
  { id: 'tc-anime', label: 'Anime', query: 'anime', fallbackQuery: '3d', gradientFrom: '#6b21a8', gradientTo: '#0f172a', accent: '#e879f9', badge: 'AN' },
  { id: 'tc-cartoon', label: 'Cartoon', query: 'cartoon', fallbackQuery: '3d', gradientFrom: '#0369a1', gradientTo: '#7c2d12', accent: '#fde047', badge: 'FUN' },
  { id: 'tc-lyrics', label: 'Lyrics', query: 'lyrics', fallbackQuery: 'status', gradientFrom: '#3730a3', gradientTo: '#111827', accent: '#c4b5fd', badge: '♪' },
  { id: 'tc-status', label: 'Status', query: 'status', fallbackQuery: 'reels', gradientFrom: '#065f46', gradientTo: '#134e4a', accent: '#34d399', badge: 'WA' },
  { id: 'tc-motivation', label: 'Motivation', query: 'motivation', fallbackQuery: 'attitude', gradientFrom: '#92400e', gradientTo: '#0f172a', accent: '#fbbf24', badge: 'WIN' },
  { id: 'tc-devotional', label: 'Devotional', query: 'mahadev', fallbackQuery: 'bhakti', gradientFrom: '#9a3412', gradientTo: '#450a0a', accent: '#fdba74', badge: '🔱' },
  { id: 'tc-stylishname', label: 'Stylish Name', query: 'name', fallbackQuery: 'royal', gradientFrom: '#4c1d95', gradientTo: '#0f172a', accent: '#d8b4fe', badge: 'VIP' },
  { id: 'tc-collage', label: 'Collage', query: 'collage', fallbackQuery: 'photo', gradientFrom: '#0f766e', gradientTo: '#1e3a8a', accent: '#2dd4bf', badge: 'GRID' },
  { id: 'tc-3d', label: '3D', query: '3d', fallbackQuery: 'cinematic', gradientFrom: '#1d4ed8', gradientTo: '#312e81', accent: '#93c5fd', badge: '3D' },
  { id: 'tc-ai', label: 'AI', query: 'ai', fallbackQuery: 'trending', gradientFrom: '#581c87', gradientTo: '#0c4a6e', accent: '#c084fc', badge: 'AI' },
  { id: 'tc-flash', label: 'Flash', query: 'flash', fallbackQuery: 'beat', gradientFrom: '#713f12', gradientTo: '#09090b', accent: '#fef08a', badge: '⚡' },
  { id: 'tc-shake', label: 'Shake', query: 'shake', fallbackQuery: 'attitude', gradientFrom: '#881337', gradientTo: '#09090b', accent: '#fb7185', badge: 'FX' },
  { id: 'tc-zoom', label: 'Zoom', query: 'zoom', fallbackQuery: 'cinematic', gradientFrom: '#164e63', gradientTo: '#1e1b4b', accent: '#67e8f9', badge: 'IN' },
  { id: 'tc-aesthetic', label: 'Aesthetic', query: 'aesthetic', fallbackQuery: 'love', gradientFrom: '#4a044e', gradientTo: '#1e293b', accent: '#f0abfc', badge: '✨' },
  { id: 'tc-minimal', label: 'Minimal', query: 'minimal', fallbackQuery: 'clean', gradientFrom: '#27272a', gradientTo: '#09090b', accent: '#e4e4e7', badge: 'MIN' },
  { id: 'tc-bw', label: 'Black & White', query: 'black', fallbackQuery: 'cinematic', gradientFrom: '#18181b', gradientTo: '#000000', accent: '#f4f4f5', badge: 'B&W' },
  { id: 'tc-retro', label: 'Retro', query: 'retro', fallbackQuery: 'vintage', gradientFrom: '#78350f', gradientTo: '#1c1917', accent: '#fdba74', badge: 'VHS' },
  { id: 'tc-glitch', label: 'Glitch', query: 'glitch', fallbackQuery: 'neon', gradientFrom: '#0c4a6e', gradientTo: '#701a75', accent: '#22d3ee', badge: 'RGB' },
  { id: 'tc-beatdrop', label: 'Beat Drop', query: 'drop', fallbackQuery: 'beat', gradientFrom: '#991b1b', gradientTo: '#1e1b4b', accent: '#fca5a5', badge: 'DROP' },
  { id: 'tc-frame', label: 'Photo Frame', query: 'frame', fallbackQuery: 'photo', gradientFrom: '#3f6212', gradientTo: '#18181b', accent: '#bef264', badge: 'FRM' },
  { id: 'tc-intro', label: 'Intro', query: 'intro', fallbackQuery: 'logo', gradientFrom: '#1e3a8a', gradientTo: '#09090b', accent: '#60a5fa', badge: 'IN' },
  { id: 'tc-outro', label: 'Outro', query: 'outro', fallbackQuery: 'intro', gradientFrom: '#3b0764', gradientTo: '#09090b', accent: '#c084fc', badge: 'OUT' },
  { id: 'tc-business', label: 'Business', query: 'business', fallbackQuery: 'promo', gradientFrom: '#0f172a', gradientTo: '#1e3a8a', accent: '#38bdf8', badge: 'BIZ' },
  { id: 'tc-product', label: 'Product Promotion', query: 'product', fallbackQuery: 'promo', gradientFrom: '#065f46', gradientTo: '#0f172a', accent: '#34d399', badge: 'AD' },
];

/**
 * Guarantees every single category resolves to real matching StudioTemplates — NEVER empty!
 */
export function resolveTemplatesForCategory(
  item: Pick<DiscoveryCategoryItem, 'query' | 'fallbackQuery'>,
  pool: StudioTemplate[] = STUDIO_TEMPLATES
): StudioTemplate[] {
  const direct = item.query ? smartSearchTemplates(pool, item.query) : pool;
  if (direct.length > 0) return direct;
  const fallback = item.fallbackQuery ? smartSearchTemplates(pool, item.fallbackQuery) : pool;
  if (fallback.length > 0) return fallback;
  return pool.slice(0, 12);
}

/** Ensures a search query inside Template Center falls back gracefully if no literal keyword match */
export function countForQuery(item: DiscoveryCategoryItem, pool: StudioTemplate[] = STUDIO_TEMPLATES): number {
  return resolveTemplatesForCategory(item, pool).length;
}

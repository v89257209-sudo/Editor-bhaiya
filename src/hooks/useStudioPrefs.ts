import { useCallback, useEffect, useState } from 'react';
import { AppView, StudioSectionId } from '../types/studio';

export type ExperienceMode = 'simple' | 'advanced';

export interface RecentItem {
  key: string;
  label: string;
  view: AppView;
  section?: StudioSectionId;
  toolId?: string;
  at: number;
}

export interface ProjectFolder {
  id: string;
  name: string;
  createdAt: number;
}

const PREFS_KEY = 'vision_studio_prefs_v1';

interface StoredPrefs {
  mode: ExperienceMode;
  favorites: string[];
  recents: RecentItem[];
  folders: ProjectFolder[];
}

const DEFAULT_PREFS: StoredPrefs = {
  mode: 'simple',
  favorites: ['pro-editor', 'photo-studio', 'design-studio', 'audio-lab'],
  recents: [],
  folders: [
    { id: 'f-videos', name: 'Videos & Reels', createdAt: 1 },
    { id: 'f-designs', name: 'Graphics & Thumbnails', createdAt: 2 },
  ],
};

function loadPrefs(): StoredPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<StoredPrefs>;
    return {
      mode: parsed.mode === 'advanced' ? 'advanced' : 'simple',
      favorites: Array.isArray(parsed.favorites) ? parsed.favorites : DEFAULT_PREFS.favorites,
      recents: Array.isArray(parsed.recents) ? parsed.recents.slice(0, 8) : [],
      folders: Array.isArray(parsed.folders) ? parsed.folders : DEFAULT_PREFS.folders,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function estimateLocalStorageUsage(): { usedKb: number; quotaKb: number; percent: number } {
  try {
    let chars = 0;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k) continue;
      chars += k.length + (localStorage.getItem(k)?.length || 0);
    }
    const usedKb = Math.round((chars * 2) / 1024);
    const quotaKb = 5120; // typical ~5 MB browser localStorage quota
    return { usedKb, quotaKb, percent: Math.min(100, Math.round((usedKb / quotaKb) * 100)) };
  } catch {
    return { usedKb: 0, quotaKb: 5120, percent: 0 };
  }
}

export function useStudioPrefs() {
  const [prefs, setPrefs] = useState<StoredPrefs>(loadPrefs);

  useEffect(() => {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch {
      // Storage full; ignore silently
    }
  }, [prefs]);

  const setMode = useCallback((mode: ExperienceMode) => {
    setPrefs((p) => ({ ...p, mode }));
  }, []);

  const toggleFavorite = useCallback((id: string) => {
    setPrefs((p) => {
      const exists = p.favorites.includes(id);
      return {
        ...p,
        favorites: exists ? p.favorites.filter((x) => x !== id) : [id, ...p.favorites].slice(0, 12),
      };
    });
  }, []);

  const moveFavorite = useCallback((id: string, direction: -1 | 1) => {
    setPrefs((p) => {
      const idx = p.favorites.indexOf(id);
      if (idx === -1) return p;
      const target = idx + direction;
      if (target < 0 || target >= p.favorites.length) return p;
      const next = [...p.favorites];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return { ...p, favorites: next };
    });
  }, []);

  const recordRecent = useCallback((item: Omit<RecentItem, 'at'>) => {
    setPrefs((p) => {
      const filtered = p.recents.filter((r) => r.key !== item.key);
      return {
        ...p,
        recents: [{ ...item, at: Date.now() }, ...filtered].slice(0, 8),
      };
    });
  }, []);

  const addFolder = useCallback((name: string) => {
    const clean = name.trim().slice(0, 40);
    if (!clean) return;
    setPrefs((p) => ({
      ...p,
      folders: [...p.folders, { id: `f-${Date.now()}`, name: clean, createdAt: Date.now() }],
    }));
  }, []);

  const removeFolder = useCallback((id: string) => {
    setPrefs((p) => ({ ...p, folders: p.folders.filter((f) => f.id !== id) }));
  }, []);

  return {
    ...prefs,
    setMode,
    toggleFavorite,
    moveFavorite,
    recordRecent,
    addFolder,
    removeFolder,
  };
}

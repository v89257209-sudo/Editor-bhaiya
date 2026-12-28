import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import type {
  AspectRatio,
  LutPreset,
  TextAnimation,
  TextTemplate,
  TransitionType,
} from '../components/pro-editor/types';
import type {
  SpeedMode,
  StudioTemplate,
  TemplateCategory,
  TemplateCustomization,
} from '../data/templateLibrary';
import { getAllAvailableMusicTracks } from '../data/smartMusicLibrary';

export type TemplateVisibility = 'private' | 'public';

export interface UserTemplateDoc {
  id: string;
  ownerId: string;
  creatorName: string;
  name: string;
  category: TemplateCategory;
  subcategory: string;
  description: string;
  visibility: TemplateVisibility;
  aspectRatio: AspectRatio;
  duration: number;
  gradientFrom: string;
  gradientTo: string;
  accentColor: string;
  headline: string;
  subtitle: string;
  emojiSticker: string;
  textTemplate: TextTemplate;
  textAnimation: TextAnimation;
  transition: TransitionType;
  lut: LutPreset;
  effectPreset: StudioTemplate['effectPreset'];
  speedMode: SpeedMode;
  speedFactor: number;
  slotCount: number;
  trimStart: number;
  trimEnd: number;
  cropZoom: number;
  bpm: number;
  beatSync: boolean;
  musicLanguage: string;
  assignedMusicId: string;
  musicOffsetSec: number;
  musicLicensedConfirmed: boolean;
  likesCount: number;
  usesCount: number;
  createdAt: number;
  updatedAt: number;
  isLocalOnly?: boolean;
}

export type SaveUserTemplateInput = Omit<
  UserTemplateDoc,
  'id' | 'ownerId' | 'likesCount' | 'usesCount' | 'createdAt' | 'updatedAt' | 'isLocalOnly'
> & {
  id?: string;
};

const LOCAL_DRAFTS_KEY = 'vision_user_created_templates_v1';

const VALID_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

function clamp(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, n));
}

function sanitizeId(raw: string, fallback: string): string {
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
  return VALID_ID_RE.test(cleaned) ? cleaned : fallback;
}

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  return Date.now();
}

function normalizeColor(c: string, fallback: string): string {
  const t = c.trim();
  if (t.length >= 4 && t.length <= 16) return t;
  return fallback;
}

export function sanitizeUserTemplatePayload(input: SaveUserTemplateInput) {
  const duration = Math.round(clamp(input.duration, 3, 60));
  const trimStart = Number(clamp(input.trimStart, 0, Math.max(0, duration - 1)).toFixed(2));
  const trimEnd = Number(clamp(input.trimEnd, trimStart + 1, duration).toFixed(2));
  const assignedMusicId = sanitizeId(input.assignedMusicId || 'mus-tr-01', 'mus-tr-01');
  const visibility: TemplateVisibility =
    input.visibility === 'public' && input.musicLicensedConfirmed ? 'public' : 'private';

  return {
    creatorName: (input.creatorName.trim() || 'Creator').slice(0, 80),
    name: (input.name.trim() || 'My Template').slice(0, 120),
    category: input.category,
    subcategory: (input.subcategory.trim() || 'User Created').slice(0, 60),
    description: (input.description.trim() || '').slice(0, 400),
    visibility,
    aspectRatio: input.aspectRatio,
    duration,
    gradientFrom: normalizeColor(input.gradientFrom, '#312E81'),
    gradientTo: normalizeColor(input.gradientTo, '#0F172A'),
    accentColor: normalizeColor(input.accentColor, '#38BDF8'),
    headline: (input.headline.trim() || 'MY TEMPLATE').slice(0, 120),
    subtitle: (input.subtitle.trim() || '').slice(0, 160),
    emojiSticker: (input.emojiSticker.trim() || '').slice(0, 16),
    textTemplate: input.textTemplate,
    textAnimation: input.textAnimation,
    transition: input.transition,
    lut: input.lut,
    effectPreset: input.effectPreset,
    speedMode: input.speedMode,
    speedFactor: Number(clamp(input.speedFactor, 0.5, 2.0).toFixed(2)),
    slotCount: Math.round(clamp(input.slotCount, 1, 12)),
    trimStart,
    trimEnd,
    cropZoom: Number(clamp(input.cropZoom, 1.0, 2.5).toFixed(2)),
    bpm: Math.round(clamp(input.bpm, 60, 180)),
    beatSync: Boolean(input.beatSync),
    musicLanguage: (input.musicLanguage.trim() || 'Hindi').slice(0, 32),
    assignedMusicId,
    musicOffsetSec: Number(clamp(input.musicOffsetSec, 0, 120).toFixed(2)),
    musicLicensedConfirmed: Boolean(input.musicLicensedConfirmed),
  };
}

function mapDocData(id: string, data: Record<string, unknown>): UserTemplateDoc {
  return {
    id,
    ownerId: String(data.ownerId ?? ''),
    creatorName: String(data.creatorName ?? 'Creator'),
    name: String(data.name ?? 'Untitled Template'),
    category: (data.category as TemplateCategory) || 'Video Editing',
    subcategory: String(data.subcategory ?? 'User Created'),
    description: String(data.description ?? ''),
    visibility: data.visibility === 'public' ? 'public' : 'private',
    aspectRatio: (data.aspectRatio as AspectRatio) || '9:16',
    duration: Number(data.duration ?? 10),
    gradientFrom: String(data.gradientFrom ?? '#312E81'),
    gradientTo: String(data.gradientTo ?? '#0F172A'),
    accentColor: String(data.accentColor ?? '#38BDF8'),
    headline: String(data.headline ?? 'TITLE'),
    subtitle: String(data.subtitle ?? ''),
    emojiSticker: String(data.emojiSticker ?? ''),
    textTemplate: (data.textTemplate as TextTemplate) || 'title_card',
    textAnimation: (data.textAnimation as TextAnimation) || 'pop',
    transition: (data.transition as TransitionType) || 'cross_dissolve',
    lut: (data.lut as LutPreset) || 'none',
    effectPreset: (data.effectPreset as StudioTemplate['effectPreset']) || 'clean',
    speedMode: (data.speedMode as SpeedMode) || 'normal',
    speedFactor: Number(data.speedFactor ?? 1),
    slotCount: Number(data.slotCount ?? 3),
    trimStart: Number(data.trimStart ?? 0),
    trimEnd: Number(data.trimEnd ?? data.duration ?? 10),
    cropZoom: Number(data.cropZoom ?? 1),
    bpm: Number(data.bpm ?? 110),
    beatSync: Boolean(data.beatSync ?? true),
    musicLanguage: String(data.musicLanguage ?? 'Hindi'),
    assignedMusicId: String(data.assignedMusicId ?? 'mus-tr-01'),
    musicOffsetSec: Number(data.musicOffsetSec ?? 0),
    musicLicensedConfirmed: Boolean(data.musicLicensedConfirmed ?? false),
    likesCount: Number(data.likesCount ?? 0),
    usesCount: Number(data.usesCount ?? 0),
    createdAt: toMillis(data.createdAt),
    updatedAt: toMillis(data.updatedAt),
  };
}

export function userTemplateDocToStudioTemplate(docItem: UserTemplateDoc): StudioTemplate {
  const track = getAllAvailableMusicTracks().find((t) => t.id === docItem.assignedMusicId);
  return {
    id: docItem.id,
    name: docItem.name,
    category: docItem.category,
    subcategory: docItem.subcategory,
    description:
      docItem.description ||
      `Created by ${docItem.creatorName} • ${docItem.slotCount} clips • ${docItem.speedFactor}x speed`,
    aspectRatio: docItem.aspectRatio,
    fps: 30,
    duration: docItem.duration,
    gradientFrom: docItem.gradientFrom,
    gradientTo: docItem.gradientTo,
    accentColor: docItem.accentColor,
    headline: docItem.headline,
    subtitle: docItem.subtitle,
    textTemplate: docItem.textTemplate,
    textAnimation: docItem.textAnimation,
    transition: docItem.transition,
    lut: docItem.lut,
    effectPreset: docItem.effectPreset,
    badges: docItem.visibility === 'public' ? ['New', 'Free'] : ['New'],
    popularity: 95 + Math.min(20, docItem.likesCount),
    createdAt: docItem.createdAt,
    keywords: [
      docItem.name.toLowerCase(),
      docItem.creatorName.toLowerCase(),
      docItem.musicLanguage.toLowerCase(),
      docItem.subcategory.toLowerCase(),
      'user-created',
    ],
    mood: docItem.subcategory,
    musicLabel: track?.title || 'Authorized Studio Track',
    musicLanguage: docItem.musicLanguage,
    assignedMusicId: docItem.assignedMusicId,
    bpm: docItem.bpm,
    speedMode: docItem.speedMode,
    defaultFx: {
      beatSync: docItem.beatSync,
      glowText: docItem.effectPreset === 'glow',
      effect3D: docItem.transition === 'zoom_in',
    },
    defaultSticker: docItem.emojiSticker || undefined,
    resolutionTag: '1080p',
    usageCount: docItem.usesCount,
    isCustom: true,
    licenseStatus: 'royalty_free',
  };
}

export function userTemplateDocToCustomization(docItem: UserTemplateDoc): TemplateCustomization {
  return {
    headline: docItem.headline,
    subtitle: docItem.subtitle,
    gradientFrom: docItem.gradientFrom,
    gradientTo: docItem.gradientTo,
    accentColor: docItem.accentColor,
    transition: docItem.transition,
    effectPreset: docItem.effectPreset,
    duration: docItem.duration,
    aspectRatio: docItem.aspectRatio,
    speedMode: docItem.speedMode,
    bpm: docItem.bpm,
    beatSync: docItem.beatSync,
    sticker: docItem.emojiSticker || undefined,
    musicId: docItem.assignedMusicId,
    musicStartOffset: docItem.musicOffsetSec,
    musicTrimStart: docItem.musicOffsetSec,
    musicEnabled: true,
    musicVolume: 0.8,
  };
}

// ===== LOCAL STORAGE FALLBACK (for signed-out guests or quick offline drafts) =====

export function loadLocalCreatedTemplates(): UserTemplateDoc[] {
  try {
    const raw = localStorage.getItem(LOCAL_DRAFTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x): x is UserTemplateDoc => Boolean(x && typeof x.id === 'string' && typeof x.name === 'string'))
      .map((x) => ({ ...x, isLocalOnly: true }));
  } catch {
    return [];
  }
}

export function saveLocalCreatedTemplates(list: UserTemplateDoc[]): void {
  try {
    localStorage.setItem(LOCAL_DRAFTS_KEY, JSON.stringify(list.slice(0, 40)));
  } catch {
    // ignore storage quota errors
  }
}

export function upsertLocalCreatedTemplate(
  input: SaveUserTemplateInput,
  creatorFallback = 'Guest Creator'
): UserTemplateDoc {
  const payload = sanitizeUserTemplatePayload({
    ...input,
    creatorName: input.creatorName || creatorFallback,
    visibility: 'private', // public sharing requires signed-in cloud account
  });
  const now = Date.now();
  const list = loadLocalCreatedTemplates();
  const id = input.id && VALID_ID_RE.test(input.id) ? input.id : `utpl_loc_${now}`;
  const existingIdx = list.findIndex((t) => t.id === id);
  const record: UserTemplateDoc = {
    ...payload,
    id,
    ownerId: 'local_guest',
    likesCount: 0,
    usesCount: existingIdx >= 0 ? list[existingIdx].usesCount : 0,
    createdAt: existingIdx >= 0 ? list[existingIdx].createdAt : now,
    updatedAt: now,
    isLocalOnly: true,
  };
  const next = existingIdx >= 0
    ? list.map((item, i) => (i === existingIdx ? record : item))
    : [record, ...list];
  saveLocalCreatedTemplates(next);
  return record;
}

export function deleteLocalCreatedTemplate(id: string): void {
  const next = loadLocalCreatedTemplates().filter((t) => t.id !== id);
  saveLocalCreatedTemplates(next);
}

// ===== FIRESTORE CLOUD OPERATIONS =====

export async function listMyUserTemplates(uid: string): Promise<UserTemplateDoc[]> {
  try {
    const q = query(
      collection(db, 'userTemplates'),
      where('ownerId', '==', uid),
      limit(60)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapDocData(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'userTemplates');
  }
}

export async function listPublicUserTemplates(): Promise<UserTemplateDoc[]> {
  try {
    const q = query(
      collection(db, 'userTemplates'),
      where('visibility', '==', 'public'),
      limit(60)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapDocData(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.likesCount - a.likesCount || b.updatedAt - a.updatedAt);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'userTemplates');
  }
}

export async function saveUserTemplate(
  uid: string,
  input: SaveUserTemplateInput
): Promise<UserTemplateDoc> {
  const payload = sanitizeUserTemplatePayload(input);
  const isEditing = Boolean(input.id && VALID_ID_RE.test(input.id) && !input.id.startsWith('utpl_loc_'));
  const templateId = isEditing
    ? input.id!
    : `utpl_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const ref = doc(db, 'userTemplates', templateId);
  const path = `userTemplates/${templateId}`;

  try {
    if (isEditing) {
      await updateDoc(ref, {
        ...payload,
        updatedAt: serverTimestamp(),
      });
      const updatedSnap = await getDoc(ref);
      if (updatedSnap.exists()) {
        return mapDocData(updatedSnap.id, updatedSnap.data() as Record<string, unknown>);
      }
      return {
        ...payload,
        id: templateId,
        ownerId: uid,
        likesCount: 0,
        usesCount: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
    }

    await setDoc(ref, {
      ...payload,
      ownerId: uid,
      likesCount: 0,
      usesCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const now = Date.now();
    return {
      ...payload,
      id: templateId,
      ownerId: uid,
      likesCount: 0,
      usesCount: 0,
      createdAt: now,
      updatedAt: now,
    };
  } catch (error) {
    handleFirestoreError(error, isEditing ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteUserTemplate(templateId: string): Promise<void> {
  const path = `userTemplates/${templateId}`;
  try {
    await deleteDoc(doc(db, 'userTemplates', templateId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function setUserTemplateVisibility(
  templateId: string,
  visibility: TemplateVisibility,
  musicLicensedConfirmed = true
): Promise<void> {
  const path = `userTemplates/${templateId}`;
  const safeVisibility: TemplateVisibility =
    visibility === 'public' && musicLicensedConfirmed ? 'public' : 'private';
  try {
    await updateDoc(doc(db, 'userTemplates', templateId), {
      visibility: safeVisibility,
      musicLicensedConfirmed: safeVisibility === 'public' ? true : musicLicensedConfirmed,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function hasUserLikedTemplate(templateId: string, uid: string): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'userTemplates', templateId, 'likes', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function listLikedStatusForTemplates(
  templateIds: string[],
  uid: string
): Promise<Record<string, boolean>> {
  const limited = templateIds.slice(0, 30);
  const entries = await Promise.all(
    limited.map(async (tid) => [tid, await hasUserLikedTemplate(tid, uid)] as const)
  );
  const out: Record<string, boolean> = {};
  for (const [tid, liked] of entries) {
    if (liked) out[tid] = true;
  }
  return out;
}

export async function toggleLikePublicTemplate(
  templateId: string,
  uid: string
): Promise<{ liked: boolean; delta: 1 | -1 }> {
  const tplRef = doc(db, 'userTemplates', templateId);
  const likeRef = doc(db, 'userTemplates', templateId, 'likes', uid);
  const path = `userTemplates/${templateId}/likes/${uid}`;
  try {
    const likeSnap = await getDoc(likeRef);
    const batch = writeBatch(db);
    if (likeSnap.exists()) {
      batch.delete(likeRef);
      batch.update(tplRef, { likesCount: increment(-1) });
      await batch.commit();
      return { liked: false, delta: -1 };
    }
    batch.set(likeRef, {
      ownerId: uid,
      createdAt: serverTimestamp(),
    });
    batch.update(tplRef, { likesCount: increment(1) });
    await batch.commit();
    return { liked: true, delta: 1 };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function incrementPublicTemplateUses(templateId: string): Promise<void> {
  const path = `userTemplates/${templateId}`;
  try {
    await updateDoc(doc(db, 'userTemplates', templateId), {
      usesCount: increment(1),
    });
  } catch {
    // Non-blocking counter increment
  }
}

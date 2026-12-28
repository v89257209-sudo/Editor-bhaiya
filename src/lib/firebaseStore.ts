import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  GenerationRecord,
  StudioProject,
  StudioSectionId,
  UserNotification,
  UserProfile,
  VoiceConsentRecord,
} from '../types/studio';

function makeSafeId(prefix: string): string {
  const rand = typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
    : `${Date.now()}${Math.floor(Math.random() * 100000)}`;
  return `${prefix}_${rand}`;
}

function clamp(val: string, max: number): string {
  return val.trim().slice(0, max);
}

function toDate(value: unknown): Date | null {
  if (value instanceof Timestamp) return value.toDate();
  if (value instanceof Date) return value;
  return null;
}

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const userRef = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }

    const newProfile = {
      uid: user.uid,
      email: clamp(user.email || 'user@example.com', 160),
      displayName: clamp(user.displayName || 'Creator', 80),
      photoURL: clamp(user.photoURL || '', 500),
      plan: 'free' as const,
      credits: 250,
      monthlyQuota: 250,
      preferredAspectRatio: '16:9' as const,
      preferredQuality: 'hd' as const,
      emailNotifications: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(userRef, newProfile);

    await createNotification(user.uid, {
      title: 'Welcome to VISION AI STUDIO',
      message: 'Your workspace is ready with 250 starter credits. Explore all 8 creative studios and save your work to the cloud.',
      kind: 'success',
    }).catch(() => {});

    return {
      ...newProfile,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
  }
}

export async function updateUserPreferences(
  uid: string,
  updates: Partial<Pick<UserProfile, 'displayName' | 'preferredAspectRatio' | 'preferredQuality' | 'emailNotifications'>>
): Promise<void> {
  const userRef = doc(db, 'users', uid);
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (typeof updates.displayName === 'string') payload.displayName = clamp(updates.displayName, 80);
    if (updates.preferredAspectRatio) payload.preferredAspectRatio = updates.preferredAspectRatio;
    if (updates.preferredQuality) payload.preferredQuality = updates.preferredQuality;
    if (typeof updates.emailNotifications === 'boolean') payload.emailNotifications = updates.emailNotifications;
    await updateDoc(userRef, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function deductUserCredits(uid: string, currentCredits: number, amount: number): Promise<number> {
  if (amount <= 0) return currentCredits;
  const nextCredits = Math.max(0, Math.floor(currentCredits - amount));
  const userRef = doc(db, 'users', uid);
  try {
    await updateDoc(userRef, {
      credits: nextCredits,
      updatedAt: serverTimestamp(),
    });
    return nextCredits;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function listProjects(uid: string): Promise<StudioProject[]> {
  try {
    const q = query(
      collection(db, 'projects'),
      where('ownerId', '==', uid),
      orderBy('updatedAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: data.ownerId,
        title: data.title,
        section: data.section as StudioSectionId,
        toolId: data.toolId,
        prompt: data.prompt,
        content: data.content,
        style: data.style,
        aspectRatio: data.aspectRatio,
        duration: data.duration,
        quality: data.quality,
        status: data.status,
        favorite: Boolean(data.favorite),
        createdAt: toDate(data.createdAt),
        updatedAt: toDate(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'projects');
  }
}

export async function saveProject(
  uid: string,
  input: {
    id?: string;
    title: string;
    section: StudioSectionId;
    toolId: string;
    prompt: string;
    content: string;
    style?: string;
    aspectRatio?: string;
    duration?: string;
    quality?: string;
    status?: 'draft' | 'saved' | 'completed';
    favorite?: boolean;
  }
): Promise<StudioProject> {
  const projectId = input.id && /^[a-zA-Z0-9_-]+$/.test(input.id) ? input.id : makeSafeId('proj');
  const ref = doc(db, 'projects', projectId);

  try {
    if (input.id) {
      const updates = {
        title: clamp(input.title || 'Untitled Project', 120),
        prompt: clamp(input.prompt || '', 4000),
        content: clamp(input.content || '', 25000),
        style: clamp(input.style || 'Cinematic', 80),
        aspectRatio: clamp(input.aspectRatio || '16:9', 16),
        duration: clamp(input.duration || '30s', 24),
        quality: clamp(input.quality || 'HD', 24),
        status: input.status || 'saved',
        favorite: Boolean(input.favorite),
        updatedAt: serverTimestamp(),
      };
      await updateDoc(ref, updates);
      return {
        id: projectId,
        ownerId: uid,
        section: input.section,
        toolId: input.toolId,
        ...updates,
        updatedAt: new Date(),
      };
    }

    const payload = {
      ownerId: uid,
      title: clamp(input.title || 'Untitled Project', 120),
      section: input.section,
      toolId: clamp(input.toolId || 'script-writer', 64),
      prompt: clamp(input.prompt || '', 4000),
      content: clamp(input.content || '', 25000),
      style: clamp(input.style || 'Cinematic', 80),
      aspectRatio: clamp(input.aspectRatio || '16:9', 16),
      duration: clamp(input.duration || '30s', 24),
      quality: clamp(input.quality || 'HD', 24),
      status: input.status || 'saved',
      favorite: Boolean(input.favorite),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
    return {
      id: projectId,
      ...payload,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `projects/${projectId}`);
  }
}

export async function toggleProjectFavorite(projectId: string, favorite: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, 'projects', projectId), {
      favorite,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `projects/${projectId}`);
  }
}

export async function deleteProject(projectId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'projects', projectId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `projects/${projectId}`);
  }
}

export async function listGenerations(uid: string): Promise<GenerationRecord[]> {
  try {
    const q = query(
      collection(db, 'generations'),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(60)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: data.ownerId,
        toolId: data.toolId,
        toolName: data.toolName,
        section: data.section,
        model: data.model,
        prompt: data.prompt,
        outputPreview: data.outputPreview,
        outputType: data.outputType,
        creditsUsed: data.creditsUsed,
        status: data.status,
        createdAt: toDate(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'generations');
  }
}

export async function recordGeneration(
  uid: string,
  entry: Omit<GenerationRecord, 'id' | 'ownerId' | 'createdAt'>
): Promise<GenerationRecord> {
  const id = makeSafeId('gen');
  const payload = {
    ownerId: uid,
    toolId: clamp(entry.toolId, 64),
    toolName: clamp(entry.toolName, 100),
    section: clamp(entry.section, 32),
    model: clamp(entry.model, 80),
    prompt: clamp(entry.prompt, 2000),
    outputPreview: clamp(entry.outputPreview, 2000),
    outputType: entry.outputType,
    creditsUsed: Math.max(0, Math.min(500, Math.floor(entry.creditsUsed))),
    status: entry.status,
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'generations', id), payload);
    return {
      id,
      ...payload,
      createdAt: new Date(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `generations/${id}`);
  }
}

export async function deleteGeneration(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'generations', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `generations/${id}`);
  }
}

export async function listNotifications(uid: string): Promise<UserNotification[]> {
  try {
    const q = query(
      collection(db, 'notifications'),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: data.ownerId,
        title: data.title,
        message: data.message,
        kind: data.kind,
        read: Boolean(data.read),
        createdAt: toDate(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'notifications');
  }
}

export async function createNotification(
  uid: string,
  input: { title: string; message: string; kind: 'info' | 'success' | 'warning' | 'plan' }
): Promise<void> {
  const id = makeSafeId('notif');
  try {
    await setDoc(doc(db, 'notifications', id), {
      ownerId: uid,
      title: clamp(input.title, 120),
      message: clamp(input.message, 500),
      kind: input.kind,
      read: false,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `notifications/${id}`);
  }
}

export async function markNotificationRead(id: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', id), { read: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${id}`);
  }
}

export async function listVoiceConsents(uid: string): Promise<VoiceConsentRecord[]> {
  try {
    const q = query(
      collection(db, 'voiceConsents'),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(20)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: data.ownerId,
        voiceLabel: data.voiceLabel,
        consentStatement: data.consentStatement,
        agreed: Boolean(data.agreed),
        createdAt: toDate(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'voiceConsents');
  }
}

export async function recordVoiceConsent(
  uid: string,
  voiceLabel: string,
  consentStatement: string
): Promise<VoiceConsentRecord> {
  const id = makeSafeId('vc');
  const payload = {
    ownerId: uid,
    voiceLabel: clamp(voiceLabel, 80),
    consentStatement: clamp(consentStatement, 500),
    agreed: true,
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'voiceConsents', id), payload);
    return {
      id,
      ...payload,
      createdAt: new Date(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `voiceConsents/${id}`);
  }
}

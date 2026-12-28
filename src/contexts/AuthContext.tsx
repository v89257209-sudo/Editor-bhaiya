import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
import {
  deductUserCredits,
  ensureUserProfile,
  listGenerations,
  listNotifications,
  listProjects,
  markNotificationRead,
  recordGeneration,
  saveProject,
  updateUserPreferences,
} from '../lib/firebaseStore';
import {
  GenerationRecord,
  StudioProject,
  StudioSectionId,
  UserNotification,
  UserProfile,
} from '../types/studio';

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  projects: StudioProject[];
  generations: GenerationRecord[];
  notifications: UserNotification[];
  unreadCount: number;
  authError: string | null;
  signingIn: boolean;
  signInWithGoogle: () => Promise<void>;
  logOut: () => Promise<void>;
  refreshWorkspaceData: () => Promise<void>;
  spendCredits: (amount: number) => Promise<boolean>;
  logGeneration: (entry: Omit<GenerationRecord, 'id' | 'ownerId' | 'createdAt'>) => Promise<void>;
  saveStudioProject: (input: {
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
  }) => Promise<StudioProject | null>;
  savePreferences: (
    updates: Partial<Pick<UserProfile, 'displayName' | 'preferredAspectRatio' | 'preferredQuality' | 'emailNotifications'>>
  ) => Promise<void>;
  readNotification: (id: string) => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [projects, setProjects] = useState<StudioProject[]>([]);
  const [generations, setGenerations] = useState<GenerationRecord[]>([]);
  const [notifications, setNotifications] = useState<UserNotification[]>([]);
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  const loadWorkspaceData = useCallback(async (uid: string) => {
    const [projRes, genRes, notifRes] = await Promise.allSettled([
      listProjects(uid),
      listGenerations(uid),
      listNotifications(uid),
    ]);
    if (projRes.status === 'fulfilled') setProjects(projRes.value);
    if (genRes.status === 'fulfilled') setGenerations(genRes.value);
    if (notifRes.status === 'fulfilled') setNotifications(notifRes.value);
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        try {
          const loadedProfile = await ensureUserProfile(nextUser);
          setProfile(loadedProfile);
          await loadWorkspaceData(nextUser.uid);
        } catch (err) {
          console.error('Failed to load profile:', err);
          setAuthError('Unable to load your cloud workspace profile.');
        }
      } else {
        setProfile(null);
        setProjects([]);
        setGenerations([]);
        setNotifications([]);
      }
      setAuthReady(true);
    });
    return unsub;
  }, [loadWorkspaceData]);

  const signInWithGoogle = useCallback(async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in could not be completed.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError(msg);
      }
    } finally {
      setSigningIn(false);
    }
  }, []);

  const logOut = useCallback(async () => {
    await signOut(auth);
  }, []);

  const refreshWorkspaceData = useCallback(async () => {
    if (!user) return;
    await loadWorkspaceData(user.uid);
  }, [user, loadWorkspaceData]);

  const spendCredits = useCallback(
    async (amount: number): Promise<boolean> => {
      if (amount <= 0) return true;
      if (!user || !profile) return true; // allow guest runs without blocking exploration
      if (profile.credits < amount) return false;
      const next = await deductUserCredits(user.uid, profile.credits, amount);
      setProfile((prev) => (prev ? { ...prev, credits: next } : prev));
      return true;
    },
    [user, profile]
  );

  const logGeneration = useCallback(
    async (entry: Omit<GenerationRecord, 'id' | 'ownerId' | 'createdAt'>) => {
      if (!user) return;
      try {
        const rec = await recordGeneration(user.uid, entry);
        setGenerations((prev) => [rec, ...prev].slice(0, 60));
      } catch (err) {
        console.error('Failed to log generation:', err);
      }
    },
    [user]
  );

  const saveStudioProject = useCallback(
    async (input: {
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
    }): Promise<StudioProject | null> => {
      if (!user) {
        setAuthError('Sign in with Google to save projects to your cloud library.');
        return null;
      }
      const saved = await saveProject(user.uid, input);
      setProjects((prev) => {
        const without = prev.filter((p) => p.id !== saved.id);
        return [saved, ...without];
      });
      return saved;
    },
    [user]
  );

  const savePreferences = useCallback(
    async (
      updates: Partial<Pick<UserProfile, 'displayName' | 'preferredAspectRatio' | 'preferredQuality' | 'emailNotifications'>>
    ) => {
      if (!user) return;
      await updateUserPreferences(user.uid, updates);
      setProfile((prev) => (prev ? { ...prev, ...updates } : prev));
    },
    [user]
  );

  const readNotification = useCallback(async (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    await markNotificationRead(id).catch(() => {});
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        authReady,
        projects,
        generations,
        notifications,
        unreadCount,
        authError,
        signingIn,
        signInWithGoogle,
        logOut,
        refreshWorkspaceData,
        spendCredits,
        logGeneration,
        saveStudioProject,
        savePreferences,
        readNotification,
        clearAuthError: () => setAuthError(null),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

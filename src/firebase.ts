import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut as fbSignOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
  increment,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Startup connection verification check
export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

export async function signInWithGoogle(): Promise<FirebaseUser> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutFirebase(): Promise<void> {
  await fbSignOut(auth);
}

export interface PersistedProfile {
  uid: string;
  email: string;
  displayName: string;
  apiKey: string;
  totalRequests: number;
  wallpaperUrl?: string;
}

export interface ToolLogRecord {
  id: string;
  toolId: string;
  toolName: string;
  category: string;
  status: 'ok' | 'error';
  latencyMs: number;
  createdAtMs: number;
}

export async function ensureUserProfile(
  user: FirebaseUser,
  defaultApiKey: string
): Promise<PersistedProfile> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      return {
        uid: String(data.uid || user.uid),
        email: String(data.email || user.email || ''),
        displayName: String(data.displayName || user.displayName || 'Developer'),
        apiKey: String(data.apiKey || defaultApiKey),
        totalRequests: Number(data.totalRequests || 0),
        wallpaperUrl: typeof data.wallpaperUrl === 'string' ? data.wallpaperUrl : undefined,
      };
    }

    const safeDisplayName = (user.displayName || user.email?.split('@')[0] || 'Developer').slice(0, 80);
    const safeEmail = (user.email || '').slice(0, 160);
    await setDoc(ref, {
      uid: user.uid,
      email: safeEmail,
      displayName: safeDisplayName,
      apiKey: defaultApiKey,
      totalRequests: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      uid: user.uid,
      email: safeEmail,
      displayName: safeDisplayName,
      apiKey: defaultApiKey,
      totalRequests: 0,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserWallpaper(uid: string, displayName: string, wallpaperUrl: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: displayName.slice(0, 80),
      wallpaperUrl: wallpaperUrl.slice(0, 500),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveUserApiKey(uid: string, apiKey: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      apiKey,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function recordToolUsage(
  uid: string,
  entry: { toolId: string; toolName: string; category: string; status: 'ok' | 'error'; latencyMs: number }
): Promise<void> {
  const logId = `log_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const logPath = `users/${uid}/logs/${logId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'logs', logId), {
      userId: uid,
      toolId: entry.toolId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64),
      toolName: entry.toolName.slice(0, 100),
      category: entry.category.slice(0, 40),
      status: entry.status,
      latencyMs: Math.max(0, Math.min(120000, Math.round(entry.latencyMs))),
      createdAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'users', uid), {
      totalRequests: increment(1),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    // Non-blocking error handling via structured logger
    console.warn('Could not persist usage log:', logPath, error);
  }
}

export async function loadUserLogs(uid: string): Promise<ToolLogRecord[]> {
  const path = `users/${uid}/logs`;
  try {
    const q = query(
      collection(db, path),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(25)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const ts = data.createdAt?.toMillis?.() ?? Date.now();
      return {
        id: d.id,
        toolId: String(data.toolId || ''),
        toolName: String(data.toolName || ''),
        category: String(data.category || ''),
        status: data.status === 'error' ? 'error' : 'ok',
        latencyMs: Number(data.latencyMs || 0),
        createdAtMs: ts,
      };
    });
  } catch {
    return [];
  }
}

export async function loadFavoriteToolIds(uid: string): Promise<string[]> {
  const path = `users/${uid}/favorites`;
  try {
    const q = query(
      collection(db, path),
      where('userId', '==', uid),
      limit(80)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => String(d.data().toolId || d.id));
  } catch {
    return [];
  }
}

export async function setFavoriteTool(uid: string, toolId: string, favorite: boolean): Promise<void> {
  const safeId = toolId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  const path = `users/${uid}/favorites/${safeId}`;
  try {
    if (favorite) {
      await setDoc(doc(db, 'users', uid, 'favorites', safeId), {
        userId: uid,
        toolId: safeId,
        createdAt: serverTimestamp(),
      });
    } else {
      await deleteDoc(doc(db, 'users', uid, 'favorites', safeId));
    }
  } catch (error) {
    handleFirestoreError(error, favorite ? OperationType.CREATE : OperationType.DELETE, path);
  }
}

import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  setPersistence,
  signInWithPopup,
  signInWithRedirect,
  signOut as fbSignOut,
  deleteUser,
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
import defaultFirebaseConfig from '../firebase-applet-config.json';

const envApiKey = (import.meta.env.VITE_FIREBASE_API_KEY || '').trim();
const envAuthDomain = (import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '').trim();
const envProjectId = (import.meta.env.VITE_FIREBASE_PROJECT_ID || '').trim();
const envStorageBucket = (import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '').trim();
const envMessagingSenderId = (import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '').trim();
const envAppId = (import.meta.env.VITE_FIREBASE_APP_ID || '').trim();
const envDatabaseId = (import.meta.env.VITE_FIREBASE_DATABASE_ID || '').trim();

const resolvedProjectId = envProjectId || defaultFirebaseConfig.projectId;
const firebaseConfig = {
  ...defaultFirebaseConfig,
  apiKey: envApiKey || defaultFirebaseConfig.apiKey,
  authDomain: envAuthDomain || defaultFirebaseConfig.authDomain,
  projectId: resolvedProjectId,
  storageBucket: envStorageBucket || defaultFirebaseConfig.storageBucket,
  messagingSenderId: envMessagingSenderId || defaultFirebaseConfig.messagingSenderId,
  appId: envAppId || defaultFirebaseConfig.appId,
  firestoreDatabaseId:
    envDatabaseId ||
    (resolvedProjectId === defaultFirebaseConfig.projectId
      ? defaultFirebaseConfig.firestoreDatabaseId
      : '(default)'),
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
setPersistence(auth, browserLocalPersistence).catch(() => {});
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

export interface GoogleAuthErrorInfo {
  code: string;
  message: string;
  canRedirect: boolean;
  silent?: boolean;
}

export function formatGoogleAuthError(err: unknown): GoogleAuthErrorInfo {
  const rawCode =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  const rawMessage = err instanceof Error ? err.message : String(err || '');
  const code = rawCode || rawMessage.match(/auth\/[a-z-]+/)?.[0] || '';
  const host = typeof window !== 'undefined' ? window.location.hostname : 'domain ini';

  if (code === 'auth/popup-closed-by-user') {
    return {
      code,
      message: 'Jendela login Google ditutup sebelum selesai.',
      canRedirect: false,
      silent: true,
    };
  }
  if (code === 'auth/cancelled-popup-request') {
    return {
      code,
      message: 'Permintaan login Google sebelumnya dibatalkan. Silakan klik ulang tombol Google.',
      canRedirect: false,
      silent: true,
    };
  }
  if (code === 'auth/popup-blocked') {
    return {
      code,
      message:
        'Browser memblokir popup Google. Izinkan popup di browser atau gunakan tombol Login Google (Mode Redirect) di bawah.',
      canRedirect: true,
    };
  }
  if (code === 'auth/unauthorized-domain') {
    return {
      code,
      message: `Domain "${host}" belum diizinkan di Firebase Authentication. Tambahkan "${host}" di Firebase Console → Authentication → Settings → Authorized domains.`,
      canRedirect: false,
    };
  }
  if (code === 'auth/operation-not-allowed') {
    return {
      code,
      message:
        'Provider Google belum diaktifkan di Firebase Console. Aktifkan Google Sign-In pada menu Authentication → Sign-in method.',
      canRedirect: false,
    };
  }
  if (code === 'auth/network-request-failed') {
    return {
      code,
      message: 'Koneksi ke Google gagal. Periksa koneksi internet atau matikan pemblokir iklan lalu coba lagi.',
      canRedirect: false,
    };
  }
  if (code === 'auth/web-storage-unsupported' || code === 'auth/third-party-cookie-blocked') {
    return {
      code,
      message:
        'Penyimpanan browser/cookie diblokir. Coba buka di Chrome/Safari biasa (bukan in-app browser) atau gunakan Mode Redirect.',
      canRedirect: true,
    };
  }
  if (code === 'auth/account-exists-with-different-credential') {
    return {
      code,
      message: 'Email ini sudah terdaftar dengan metode lain. Silakan masuk menggunakan Email & Password.',
      canRedirect: false,
    };
  }
  return {
    code: code || 'unknown',
    message: rawMessage
      ? `Gagal login dengan Google (${code || 'error'}): ${rawMessage}`
      : 'Gagal menghubungkan akun Google. Silakan coba lagi.',
    canRedirect: false,
  };
}

export async function signInWithGoogle(): Promise<FirebaseUser> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signInWithGoogleRedirect(): Promise<void> {
  await signInWithRedirect(auth, googleProvider);
}

export async function getRedirectUser(): Promise<FirebaseUser | null> {
  const result = await getRedirectResult(auth);
  return result?.user ?? null;
}

export async function signOutFirebase(): Promise<void> {
  await fbSignOut(auth);
}

export interface PersistedProfile {
  uid: string;
  email: string;
  displayName: string;
  apiKey: string;
  nexaApiKey?: string;
  channelJoined?: boolean;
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
        nexaApiKey: typeof data.nexaApiKey === 'string' ? data.nexaApiKey : '',
        channelJoined: Boolean(data.channelJoined),
        totalRequests: Number(data.totalRequests || 0),
        wallpaperUrl: typeof data.wallpaperUrl === 'string' ? data.wallpaperUrl : undefined,
      };
    }

    const safeDisplayName = (user.displayName || user.email?.split('@')[0] || 'Developer').slice(0, 80);
    const safeEmail = (user.email || '').slice(0, 160);
    const safeKey = defaultApiKey.slice(0, 160);
    await setDoc(ref, {
      uid: user.uid,
      email: safeEmail,
      displayName: safeDisplayName,
      apiKey: safeKey,
      nexaApiKey: '',
      channelJoined: false,
      totalRequests: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      uid: user.uid,
      email: safeEmail,
      displayName: safeDisplayName,
      apiKey: safeKey,
      nexaApiKey: '',
      channelJoined: false,
      totalRequests: 0,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveUserApiKey(uid: string, apiKey: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      apiKey: apiKey.slice(0, 160),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveUserNexaApiKey(uid: string, nexaApiKey: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      nexaApiKey: nexaApiKey.trim().slice(0, 160),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveUserChannelJoined(uid: string, joined: boolean): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      channelJoined: Boolean(joined),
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

// Permanently delete all Firestore user data + Firebase Auth account
export async function deleteUserAccountPermanently(user: FirebaseUser): Promise<void> {
  const uid = user.uid;
  try {
    // Delete logs subcollection (bounded batches)
    const logsSnap = await getDocs(
      query(collection(db, `users/${uid}/logs`), where('userId', '==', uid), limit(100))
    );
    await Promise.all(logsSnap.docs.map((d) => deleteDoc(d.ref)));

    // Delete favorites subcollection
    const favsSnap = await getDocs(
      query(collection(db, `users/${uid}/favorites`), where('userId', '==', uid), limit(100))
    );
    await Promise.all(favsSnap.docs.map((d) => deleteDoc(d.ref)));

    // Delete root profile doc
    await deleteDoc(doc(db, 'users', uid));

    // Delete Firebase Auth record
    await deleteUser(user);
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('requires-recent-login')) {
      await fbSignOut(auth).catch(() => {});
      throw new Error('Data profil telah dihapus. Demi keamanan Google, silakan login ulang lalu klik hapus jika akun Google masih muncul.');
    }
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}`);
  }
}

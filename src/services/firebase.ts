import { initializeApp } from 'firebase/app';
import { initializeAppCheck, ReCaptchaV3Provider } from 'firebase/app-check';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  sendEmailVerification,
  deleteUser,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  collection,
  doc,
  getDoc,
  setDoc,
  addDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  orderBy,
  limit,
  increment,
} from 'firebase/firestore';
import { getStorage, ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';
import type {
  AppMakerConfig,
  AuditLogEntry,
  Recitation,
  RecitationTiming,
  ReciterProfile,
  UserProfile,
  UserRole,
} from '../types';
import { isNativePlatform } from '../platform';
import { migrateLegacyTimings } from '../utils/quranSync';

const app = initializeApp(firebaseConfig);

const configuredRecaptchaKey = (
  import.meta.env.VITE_RECAPTCHA_SITE_KEY ||
  (firebaseConfig as { recaptchaSiteKey?: string }).recaptchaSiteKey ||
  ''
).trim();

if (typeof window !== 'undefined' && configuredRecaptchaKey.length > 0) {
  try {
    initializeAppCheck(app, {
      provider: new ReCaptchaV3Provider(configuredRecaptchaKey),
      isTokenAutoRefreshEnabled: true,
    });
  } catch {
    // Non-blocking if environment prevents App Check initialization
  }
}

export const auth = getAuth(app);
export const db = initializeFirestore(
  app,
  {
    experimentalAutoDetectLongPolling: true,
    localCache: persistentLocalCache({
      tabManager: persistentMultipleTabManager(),
    }),
  },
  firebaseConfig.firestoreDatabaseId || '(default)'
);
export const storage = getStorage(app);

const googleProvider = new GoogleAuthProvider();

export const DEFAULT_MAKER_CONFIG: AppMakerConfig = {
  makerTitle: 'بقلم إسلام رمضان',
  makerName: 'إسلام رمضان',
  copyrightText: '© ٢٠٢٦ — جميع الحقوق محفوظة',
  introCreditSubtext: 'تطبيق تلاوات القارئ فريد حسين',
  channels: [],
  updatedAt: 0,
};

export const DEFAULT_RECITER_PROFILE: ReciterProfile = {
  name: 'الشيخ فريد حسين',
  bio: 'قارئ لكتاب الله الكريم برواية حفص عن عاصم من طريق الشاطبية، يتميز بتلاواته الخاشعة الندية وتجويده المتقن.',
  avatarUrl: `${import.meta.env.BASE_URL || '/'}assets/images/reciter-portrait-512.webp`,
  socialLinks: {},
};

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
) {
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    uid: auth.currentUser?.uid,
  };
  console.error('Firestore Error:', errInfo);
  throw new Error(errInfo.error);
}

/**
 * Resolves the user's effective role strictly from Firebase Auth Custom Claims
 * or protected Firestore `roles/{uid}` / `users/{uid}` documents.
 * Never checks hardcoded emails in client code.
 */
export async function resolveUserRole(user: User): Promise<UserRole> {
  try {
    const tokenResult = await user.getIdTokenResult();
    const claimRole = tokenResult.claims?.role;
    if (claimRole === 'owner' || claimRole === 'reader') {
      return claimRole;
    }
  } catch {
    // ignore claim fetch issues
  }

  try {
    const roleSnap = await getDoc(doc(db, 'roles', user.uid));
    if (roleSnap.exists()) {
      const r = roleSnap.data()?.role;
      if (r === 'owner' || r === 'reader') return r;
    }
  } catch {
    // ignore if rules block or offline
  }

  return 'listener';
}

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const userRef = doc(db, 'users', user.uid);
  const resolvedRole = await resolveUserRole(user);

  const providerId = user.providerData?.[0]?.providerId;

  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      const existing = snap.data() as UserProfile;
      const effectiveRole: UserRole =
        resolvedRole !== 'listener'
          ? resolvedRole
          : existing.role === 'reader' || existing.role === 'owner'
            ? existing.role
            : 'listener';
      return {
        ...existing,
        uid: user.uid,
        email: user.email,
        displayName: user.displayName || existing.displayName,
        photoURL: user.photoURL || existing.photoURL,
        role: effectiveRole,
        emailVerified: user.emailVerified,
        providerId,
      };
    }

    const newProfile: UserProfile = {
      uid: user.uid,
      email: user.email,
      displayName: user.displayName || 'مستخدم كريم',
      photoURL: user.photoURL,
      role: 'listener',
      createdAt: Date.now(),
    };
    await setDoc(userRef, newProfile);
    return {
      ...newProfile,
      role: resolvedRole,
      emailVerified: user.emailVerified,
      providerId,
    };
  } catch {
    return {
      uid: user.uid,
      email: user.email,
      displayName: user.displayName || 'مستخدم كريم',
      photoURL: user.photoURL,
      role: resolvedRole,
      emailVerified: user.emailVerified,
      providerId,
    };
  }
}

export const loginWithGoogle = async () => {
  if (isNativePlatform()) {
    const err = new Error(
      'تسجيل الدخول عبر متصفح Google غير متاح داخل نسخة التطبيق المثبتة؛ استخدم البريد الإلكتروني وكلمة المرور للدخول مباشرة داخل التطبيق.'
    ) as Error & { code?: string };
    err.code = 'auth/native-google-unsupported';
    throw err;
  }
  const result = await signInWithPopup(auth, googleProvider);
  return ensureUserProfile(result.user);
};

export const loginWithEmail = async (email: string, password: string) => {
  const result = await signInWithEmailAndPassword(auth, email, password);
  return ensureUserProfile(result.user);
};

export const registerWithEmail = async (
  email: string,
  password: string,
  displayName: string
) => {
  const result = await createUserWithEmailAndPassword(auth, email, password);
  await updateProfile(result.user, { displayName });
  await sendEmailVerification(result.user).catch(() => {});
  return ensureUserProfile(result.user);
};

export const resendCurrentUserVerification = async () => {
  const current = auth.currentUser;
  if (!current) throw new Error('يرجى تسجيل الدخول أولًا.');
  await sendEmailVerification(current);
};

export const refreshCurrentUserProfile = async (): Promise<UserProfile | null> => {
  const current = auth.currentUser;
  if (!current) return null;
  await current.reload();
  await current.getIdToken(true).catch(() => {});
  return ensureUserProfile(current);
};

export const requestPasswordReset = async (email: string) => {
  await sendPasswordResetEmail(auth, email);
};

export const logoutUser = async () => {
  await signOut(auth);
};

export const deleteCurrentUserAccount = async () => {
  const current = auth.currentUser;
  if (!current) throw new Error('لا يوجد مستخدم مسجّل حاليًا.');
  const uid = current.uid;
  await deleteDoc(doc(db, 'users', uid)).catch(() => {});
  await deleteUser(current);
};

export function subscribeToRecitations(
  onData: (recitations: Recitation[]) => void,
  onError?: (err: Error) => void
) {
  const q = query(collection(db, 'recitations'), orderBy('surahNumber', 'asc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: Recitation[] = [];
      snapshot.forEach((docSnap) => {
        const raw = docSnap.data() as Recitation;
        const normalizedTiming: RecitationTiming | undefined =
          raw.timing && (raw.timing.version === 2 || raw.timing.version === 3)
            ? raw.timing
            : migrateLegacyTimings(docSnap.id, raw.surahNumber, raw.verseTimings);
        list.push({
          ...raw,
          id: docSnap.id,
          timing: normalizedTiming,
        });
      });
      onData(list);
    },
    (err) => {
      console.warn('Recitations snapshot unavailable:', err.code || err.message);
      if (onError) onError(err);
    }
  );
}

export function subscribeToReciterProfile(onData: (profile: ReciterProfile) => void) {
  return onSnapshot(
    doc(db, 'settings', 'reciterProfile'),
    (snap) => {
      if (snap.exists()) {
        onData({ ...DEFAULT_RECITER_PROFILE, ...(snap.data() as Partial<ReciterProfile>) });
      } else {
        onData(DEFAULT_RECITER_PROFILE);
      }
    },
    () => onData(DEFAULT_RECITER_PROFILE)
  );
}

export function subscribeToMakerConfig(onData: (config: AppMakerConfig) => void) {
  return onSnapshot(
    doc(db, 'appConfig', 'maker'),
    (snap) => {
      if (snap.exists()) {
        const data = snap.data() as Partial<AppMakerConfig>;
        const rawTitle = data.makerTitle || '';
        const normalizedTitle =
          !rawTitle || /\u0635\u064E?\u0646\u0652?\u0639\u064E?\u0629/.test(rawTitle)
            ? DEFAULT_MAKER_CONFIG.makerTitle
            : rawTitle;
        onData({
          ...DEFAULT_MAKER_CONFIG,
          ...data,
          makerTitle: normalizedTitle,
          channels: Array.isArray(data.channels)
            ? [...data.channels].sort((a, b) => a.order - b.order)
            : [],
        });
      } else {
        onData(DEFAULT_MAKER_CONFIG);
      }
    },
    () => onData(DEFAULT_MAKER_CONFIG)
  );
}

export async function saveMakerConfig(
  config: AppMakerConfig,
  actorUid: string
): Promise<void> {
  const payload: AppMakerConfig = {
    ...config,
    updatedAt: Date.now(),
  };
  await setDoc(doc(db, 'appConfig', 'maker'), payload);
  await appendAuditLog({
    actorUid,
    action: 'UPDATE_MAKER_CONFIG',
    target: 'appConfig/maker',
    summary: `تحديث بطاقة الصانع وقنوات التواصل (${payload.channels.length} قنوات)`,
  });
}

export async function incrementRecitationListenCount(recitationId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'recitations', recitationId), {
      listenCount: increment(1),
    });
  } catch {
    // Silent if offline or rules reject
  }
}

export async function saveRecitationTimingV2(
  recitationId: string,
  timing: RecitationTiming,
  actorUid?: string
): Promise<void> {
  const version: 2 | 3 = timing.version === 3 ? 3 : 2;
  const payload: RecitationTiming = {
    ...timing,
    version,
    recitationId,
    updatedAt: Date.now(),
    updatedBy: actorUid,
  };
  await setDoc(doc(db, 'recitations', recitationId, 'timings', `v${version}`), payload);
  await updateDoc(doc(db, 'recitations', recitationId), {
    timing: payload,
    updatedAt: Date.now(),
  });
  if (actorUid) {
    await appendAuditLog({
      actorUid,
      action: version === 3 ? 'SAVE_TIMINGS_V3' : 'SAVE_TIMINGS_V2',
      target: `recitations/${recitationId}`,
      summary: `حفظ توقيتات (${payload.timingMode}) لعدد ${payload.segments.length} مقطعًا`,
    });
  }
}

export async function appendAuditLog(entry: Omit<AuditLogEntry, 'id' | 'timestamp'>): Promise<void> {
  try {
    await addDoc(collection(db, 'auditLogs'), {
      ...entry,
      timestamp: Date.now(),
    });
  } catch {
    // Non-blocking audit log
  }
}

export async function fetchAuditLogs(maxEntries = 30): Promise<AuditLogEntry[]> {
  try {
    const q = query(
      collection(db, 'auditLogs'),
      orderBy('timestamp', 'desc'),
      limit(maxEntries)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<AuditLogEntry, 'id'>),
    }));
  } catch {
    return [];
  }
}

export async function uploadAudioToStorage(
  file: Blob,
  storagePath: string,
  onProgress?: (percent: number) => void
): Promise<string> {
  const storageRef = ref(storage, storagePath);
  const uploadTask = uploadBytesResumable(storageRef, file, {
    contentType: file.type || 'audio/mpeg',
  });

  return new Promise((resolve, reject) => {
    uploadTask.on(
      'state_changed',
      (snapshot) => {
        const pct = snapshot.totalBytes
          ? Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100)
          : 0;
        onProgress?.(pct);
      },
      (err) => reject(err),
      async () => {
        try {
          const url = await getDownloadURL(uploadTask.snapshot.ref);
          resolve(url);
        } catch (err) {
          reject(err);
        }
      }
    );
  });
}

export {
  collection,
  doc,
  getDoc,
  setDoc,
  addDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  query,
  orderBy,
  limit,
  onSnapshot,
};

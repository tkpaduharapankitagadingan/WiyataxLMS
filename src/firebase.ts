import { initializeApp } from 'firebase/app';
import {
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  doc,
  getDocFromServer,
} from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import firebaseConfig from '../firebase-applet-config.json';

const databaseId =
  (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId ||
  'ai-studio-wiyataxlms-815fceb1-127f-433d-8dc9-6edca734e57a';

const app = initializeApp(firebaseConfig);

function createFirestoreInstance() {
  try {
    return initializeFirestore(
      app,
      {
        experimentalForceLongPolling: true,
      },
      databaseId
    );
  } catch {
    return getFirestore(app, databaseId);
  }
}

export const db = createFirestoreInstance();
export const auth = getAuth(app);
export const storage = getStorage(app);

export const WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/drive.metadata.readonly',
  'https://www.googleapis.com/auth/userinfo.email',
] as const;

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const ADMIN_EMAIL = 'tkpaduharapankitagadingan@gmail.com';

// Strict in-memory Google Drive OAuth token cache (NEVER persisted to localStorage/sessionStorage)
let cachedDriveAccessToken: string | null = null;
let cachedDriveAccountEmail: string | null = null;

onAuthStateChanged(auth, (firebaseUser) => {
  if (!firebaseUser) {
    cachedDriveAccessToken = null;
    cachedDriveAccountEmail = null;
  }
});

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

async function testConnection(retryAttempt = 0): Promise<void> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return;
  }
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      if (retryAttempt < 1) {
        await new Promise((resolve) => window.setTimeout(resolve, 1500));
        return testConnection(retryAttempt + 1);
      }
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

const PENDING_REDIRECT_STORAGE_KEY = 'wiyatax_pending_google_redirect';

export interface AuthErrorInfo {
  code: string;
  message: string;
  canOfferRedirect: boolean;
}

function isSameOriginAuthHost(): boolean {
  if (typeof window === 'undefined') return false;
  const authDomain = String(
    (firebaseConfig as { authDomain?: string }).authDomain || ''
  )
    .trim()
    .toLowerCase();
  const host = window.location.hostname.trim().toLowerCase();
  return Boolean(authDomain && host === authDomain);
}

function setPendingRedirectFlag(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(PENDING_REDIRECT_STORAGE_KEY, String(Date.now()));
  } catch {
    // Ignore storage access errors in restricted contexts
  }
}

function consumePendingRedirectFlag(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const raw = window.sessionStorage.getItem(PENDING_REDIRECT_STORAGE_KEY);
    if (!raw) return false;
    window.sessionStorage.removeItem(PENDING_REDIRECT_STORAGE_KEY);
    const ts = Number(raw);
    return Number.isFinite(ts) && Date.now() - ts < 10 * 60 * 1000;
  } catch {
    return false;
  }
}

export async function signInWithGoogle(): Promise<User> {
  consumePendingRedirectFlag();
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signInWithGoogleRedirect(): Promise<void> {
  setPendingRedirectFlag();
  try {
    await signInWithRedirect(auth, googleProvider);
  } catch (err) {
    consumePendingRedirectFlag();
    throw err;
  }
}

export async function consumeGoogleRedirectResult(): Promise<User | null> {
  const hadPendingRedirect = consumePendingRedirectFlag();
  const result = await getRedirectResult(auth);
  const credential = result ? GoogleAuthProvider.credentialFromResult(result) : null;
  if (credential?.accessToken && result?.user?.email) {
    cachedDriveAccessToken = credential.accessToken;
    cachedDriveAccountEmail = result.user.email;
  }
  if (result?.user) {
    return result.user;
  }
  if (hadPendingRedirect && !auth.currentUser) {
    const droppedErr = new Error(
      'Browser membatasi penyimpanan sesi redirect lintas domain sebelum akun sempat tersimpan.'
    ) as Error & { code: string };
    droppedErr.code = 'auth/redirect-session-dropped';
    throw droppedErr;
  }
  return null;
}

export async function connectGoogleDriveSession(options?: {
  domainHint?: string;
  loginHint?: string;
}): Promise<{ accessToken: string; accountEmail: string }> {
  const driveProvider = new GoogleAuthProvider();
  for (const scope of WORKSPACE_SCOPES) {
    driveProvider.addScope(scope);
  }
  const customParams: Record<string, string> = {
    prompt: 'select_account consent',
  };
  if (options?.domainHint) {
    customParams.hd = options.domainHint;
  }
  if (options?.loginHint) {
    customParams.login_hint = options.loginHint;
  }
  driveProvider.setCustomParameters(customParams);

  const result = await signInWithPopup(auth, driveProvider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  if (!credential?.accessToken) {
    throw new Error('Token akses Google Drive tidak diterima dari proses login.');
  }

  // Verify the connected Google account email via userinfo or auth user
  let accountEmail = result.user.email || '';
  try {
    const infoRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: `Bearer ${credential.accessToken}` },
    });
    if (infoRes.ok) {
      const info = (await infoRes.json()) as { email?: string };
      if (info.email) accountEmail = info.email;
    }
  } catch {
    // Fallback to result.user.email
  }

  cachedDriveAccessToken = credential.accessToken;
  cachedDriveAccountEmail = accountEmail.toLowerCase();
  return {
    accessToken: cachedDriveAccessToken,
    accountEmail: cachedDriveAccountEmail,
  };
}

export function getDriveAccessToken(): string | null {
  return cachedDriveAccessToken;
}

export function getDriveAccountEmail(): string | null {
  return cachedDriveAccountEmail;
}

export function clearDriveSessionToken(): void {
  cachedDriveAccessToken = null;
  cachedDriveAccountEmail = null;
}

export function formatAuthErrorMessage(err: unknown): AuthErrorInfo {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  const host = typeof window !== 'undefined' ? window.location.hostname : '';
  const sameOriginAuth = isSameOriginAuthHost();

  switch (code) {
    case 'auth/unauthorized-domain':
      return {
        code,
        message: `Domain "${host}" belum terdaftar di Firebase Authentication → Settings → Authorized domains. Tambahkan domain ini di Firebase Console terlebih dahulu agar jendela pilih akun Google dapat terbuka.`,
        canOfferRedirect: false,
      };
    case 'auth/redirect-session-dropped':
      return {
        code,
        message: `Login via pengalihan halaman tidak tersimpan di "${host}" karena pembatasan cookie/penyimpanan lintas domain oleh browser. Silakan gunakan tombol "Sign in with Google" (popup) di atas dan izinkan jendela popup jika diminta.`,
        canOfferRedirect: false,
      };
    case 'auth/popup-blocked':
      return {
        code,
        message: sameOriginAuth
          ? 'Browser memblokir jendela popup pilih akun Google. Izinkan popup untuk situs ini atau gunakan tombol "Masuk via Pengalihan Halaman" di bawah.'
          : 'Browser memblokir jendela popup pilih akun Google. Izinkan popup di ikon bilah alamat browser untuk situs ini, lalu klik "Sign in with Google" lagi.',
        canOfferRedirect: sameOriginAuth,
      };
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return {
        code,
        message:
          'Jendela popup login Google tertutup sebelum proses masuk selesai. Klik "Sign in with Google" lagi dan selesaikan pilihan akun di jendela popup.',
        canOfferRedirect: false,
      };
    case 'auth/operation-not-supported-in-this-environment':
    case 'auth/web-storage-unsupported':
      return {
        code,
        message: sameOriginAuth
          ? 'Lingkungan browser saat ini membatasi jendela popup login. Gunakan tombol "Masuk via Pengalihan Halaman" di bawah atau buka halaman ini langsung di tab browser utama.'
          : 'Lingkungan browser saat ini membatasi jendela popup login. Buka halaman ini langsung di tab browser utama (Chrome/Edge/Safari) lalu klik "Sign in with Google".',
        canOfferRedirect: sameOriginAuth,
      };
    case 'auth/network-request-failed':
      return {
        code,
        message: 'Koneksi ke layanan autentikasi Google gagal. Periksa koneksi internet Anda lalu coba lagi.',
        canOfferRedirect: false,
      };
    default:
      return {
        code,
        message:
          err instanceof Error && err.message
            ? `Login Google gagal (${code || 'unknown'}): ${err.message}`
            : 'Login Google gagal dijalankan. Silakan klik "Sign in with Google" lagi.',
        canOfferRedirect: false,
      };
  }
}

export async function signOutAdmin(): Promise<void> {
  consumePendingRedirectFlag();
  cachedDriveAccessToken = null;
  cachedDriveAccountEmail = null;
  await signOut(auth);
}

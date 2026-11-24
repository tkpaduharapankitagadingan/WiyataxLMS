import firebaseConfig from '../firebase-applet-config.json' with { type: 'json' };
import type { WorkerEnv } from './_cfTypes.ts';

export const DEFAULT_SAAS_ROOT_DOMAINS = [
  'orgz.top',
  'wiyataxlms.cloud',
  'wiyatax.edu.id',
  'siakad-cloud.app',
];

export const BOOTSTRAP_OWNER_EMAIL = 'tkpaduharapankitagadingan@gmail.com';

export function getRuntimeEnv(key: string, env?: WorkerEnv): string {
  const fromWorker = env?.[key];
  if (typeof fromWorker === 'string' && fromWorker.length > 0) {
    return fromWorker;
  }
  const globalStore = (globalThis as { __wiyataxRuntimeEnv?: Record<string, unknown> })
    .__wiyataxRuntimeEnv;
  const fromGlobal = globalStore?.[key];
  if (typeof fromGlobal === 'string' && fromGlobal.length > 0) {
    return fromGlobal;
  }
  const proc = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
  return proc?.env?.[key] || '';
}

export function setGlobalRuntimeEnv(env?: WorkerEnv): void {
  if (!env) return;
  (globalThis as { __wiyataxRuntimeEnv?: WorkerEnv }).__wiyataxRuntimeEnv = env;
}

export function getFirebaseTargets(env?: WorkerEnv): {
  projectId: string;
  databaseId: string;
  firestoreBaseUrl: string;
} {
  const projectId = getRuntimeEnv('FIREBASE_PROJECT_ID', env) || firebaseConfig.projectId || '';
  const databaseId =
    getRuntimeEnv('FIREBASE_DATABASE_ID', env) ||
    (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId ||
    'ai-studio-wiyataxlms-815fceb1-127f-433d-8dc9-6edca734e57a';
  const firestoreBaseUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/${encodeURIComponent(databaseId)}/documents`;

  return { projectId, databaseId, firestoreBaseUrl };
}

export function getSaaSRootDomains(env?: WorkerEnv): string[] {
  const raw = getRuntimeEnv('SAAS_ROOT_DOMAINS', env);
  if (!raw.trim()) return [...DEFAULT_SAAS_ROOT_DOMAINS];
  const parsed = raw
    .split(',')
    .map((d) => d.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, ''))
    .filter((d) => /^[a-z0-9.-]+\.[a-z]{2,}$/.test(d));
  return parsed.length > 0 ? Array.from(new Set(parsed)) : [...DEFAULT_SAAS_ROOT_DOMAINS];
}

export function resolveRequestOrigin(request: Request): string {
  const forwardedHost = request.headers.get('x-forwarded-host');
  const host = forwardedHost || request.headers.get('host');
  const proto = request.headers.get('x-forwarded-proto') || 'https';
  if (host) {
    return `${proto}://${host.split(',')[0].trim()}`;
  }
  try {
    return new URL(request.url).origin;
  } catch {
    return 'https://demo.wiyataxlms.dev';
  }
}

export function normalizeHostname(raw: string | null | undefined): string {
  if (!raw) return '';
  const first = raw.split(',')[0].trim().toLowerCase();
  const withoutPort = first.replace(/:\d+$/, '');
  if (!/^[a-z0-9][a-z0-9.-]{1,188}[a-z0-9]$/.test(withoutPort)) return '';
  if (withoutPort.includes('..')) return '';
  return withoutPort;
}

export function isPreviewOrDemoHost(hostname: string): boolean {
  if (!hostname) return true;
  if (hostname === 'localhost' || hostname === '127.0.0.1') return true;
  if (
    hostname.endsWith('.run.app') ||
    hostname.endsWith('.workers.dev') ||
    hostname.endsWith('.pages.dev') ||
    hostname.endsWith('.vercel.app') ||
    hostname.endsWith('.web.app') ||
    hostname.endsWith('.firebaseapp.com')
  ) {
    return true;
  }
  return false;
}

export function isSafeR2Key(key: string): boolean {
  if (!key || key.length > 240) return false;
  if (key.startsWith('/') || key.includes('..') || key.includes('\\')) return false;
  return /^(media|backups)\/[a-zA-Z0-9._/-]+$/.test(key);
}

export function detectRuntimePlatform(env?: WorkerEnv): 'cloudflare-workers' | 'vercel' | 'node-vite' {
  if (env && (env.ASSETS || env.WIYATAX_KV || env.WIYATAX_R2)) {
    return 'cloudflare-workers';
  }
  if (typeof (globalThis as { caches?: unknown }).caches !== 'undefined' && !(globalThis as { process?: { versions?: { node?: string } } }).process?.versions?.node) {
    return 'cloudflare-workers';
  }
  if (getRuntimeEnv('VERCEL', env)) return 'vercel';
  return 'node-vite';
}

// --- Edge Rate Limiter (Cloudflare KV with in-memory isolate fallback) ---

const memoryRateMap = new Map<string, { count: number; expiresAt: number }>();

export async function checkEdgeRateLimit(params: {
  request: Request;
  env?: WorkerEnv;
  bucket: string;
  identifier?: string;
  limit: number;
}): Promise<{ allowed: boolean; remaining: number; limit: number; resetEpochSec: number }> {
  const { request, env, bucket, identifier, limit } = params;
  const safeLimit = Math.max(1, Math.min(10000, Math.round(limit)));
  const nowSec = Math.floor(Date.now() / 1000);
  const windowIdx = Math.floor(nowSec / 60);
  const resetEpochSec = (windowIdx + 1) * 60;

  const clientIp =
    request.headers.get('cf-connecting-ip') ||
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    'local';
  const subject = (identifier || clientIp).replace(/[^a-zA-Z0-9:._-]/g, '_').slice(0, 64);
  const key = `rl:${bucket}:${subject}:${windowIdx}`;

  if (env?.WIYATAX_KV) {
    try {
      const existingRaw = await env.WIYATAX_KV.get(key, 'text');
      const current = existingRaw ? Number.parseInt(existingRaw, 10) || 0 : 0;
      if (current >= safeLimit) {
        return { allowed: false, remaining: 0, limit: safeLimit, resetEpochSec };
      }
      const next = current + 1;
      await env.WIYATAX_KV.put(key, String(next), { expirationTtl: 120 });
      return {
        allowed: true,
        remaining: Math.max(0, safeLimit - next),
        limit: safeLimit,
        resetEpochSec,
      };
    } catch {
      // Fall through cleanly if KV temporarily unavailable
    }
  }

  const nowMs = Date.now();
  const entry = memoryRateMap.get(key);
  if (!entry || entry.expiresAt <= nowMs) {
    memoryRateMap.set(key, { count: 1, expiresAt: nowMs + 65_000 });
    return { allowed: true, remaining: safeLimit - 1, limit: safeLimit, resetEpochSec };
  }
  if (entry.count >= safeLimit) {
    return { allowed: false, remaining: 0, limit: safeLimit, resetEpochSec };
  }
  entry.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, safeLimit - entry.count),
    limit: safeLimit,
    resetEpochSec,
  };
}

// --- Cloudflare R2 Free-Tier Hard Guard (prevents accidental overage billing) ---

export interface R2GuardConfig {
  enabled: boolean;
  maxStorageBytes: number;
  maxMonthlyClassA: number;
  maxUploadBytes: number;
}

export interface R2MonthlyUsageState {
  month: string;
  approxStorageBytes: number;
  classACount: number;
  updatedAt: string;
}

export function getR2GuardConfig(env?: WorkerEnv): R2GuardConfig {
  const rawEnabled = getRuntimeEnv('R2_FREE_TIER_GUARD', env).trim().toLowerCase();
  const enabled = rawEnabled !== 'false' && rawEnabled !== '0';

  const parsedStorage = Number.parseInt(getRuntimeEnv('R2_MAX_STORAGE_BYTES', env), 10);
  const maxStorageBytes =
    Number.isFinite(parsedStorage) && parsedStorage > 0
      ? parsedStorage
      : 8 * 1024 * 1024 * 1024; // 8 GiB safety ceiling (2 GB buffer under 10 GB free tier)

  const parsedClassA = Number.parseInt(getRuntimeEnv('R2_MAX_MONTHLY_CLASS_A', env), 10);
  const maxMonthlyClassA =
    Number.isFinite(parsedClassA) && parsedClassA > 0 ? parsedClassA : 800_000; // 20% buffer under 1M free Class A ops

  const parsedUploadMb = Number.parseInt(getRuntimeEnv('R2_MAX_UPLOAD_MB', env), 10);
  const maxUploadMb =
    Number.isFinite(parsedUploadMb) && parsedUploadMb > 0
      ? Math.min(25, parsedUploadMb)
      : enabled
      ? 10
      : 25;

  return {
    enabled,
    maxStorageBytes,
    maxMonthlyClassA,
    maxUploadBytes: maxUploadMb * 1024 * 1024,
  };
}

function getCurrentUsageMonthKey(): { month: string; kvKey: string } {
  const month = new Date().toISOString().slice(0, 7); // YYYY-MM
  return { month, kvKey: `r2:usage:${month}` };
}

export async function getR2MonthlyUsageState(env?: WorkerEnv): Promise<R2MonthlyUsageState> {
  const { month, kvKey } = getCurrentUsageMonthKey();
  const fallback: R2MonthlyUsageState = {
    month,
    approxStorageBytes: 0,
    classACount: 0,
    updatedAt: new Date().toISOString(),
  };

  if (env?.WIYATAX_KV) {
    try {
      const saved = await env.WIYATAX_KV.get<R2MonthlyUsageState>(kvKey, 'json');
      if (saved && saved.month === month) {
        return {
          month,
          approxStorageBytes: Math.max(0, Number(saved.approxStorageBytes) || 0),
          classACount: Math.max(0, Number(saved.classACount) || 0),
          updatedAt: saved.updatedAt || fallback.updatedAt,
        };
      }
    } catch {
      // Ignore transient KV error
    }
  }

  return fallback;
}

export async function checkAndRecordR2Write(params: {
  env?: WorkerEnv;
  deltaBytes: number;
  classAInc?: number;
}): Promise<{
  allowed: boolean;
  status: number;
  reason?: string;
  config: R2GuardConfig;
  usage: R2MonthlyUsageState;
}> {
  const { env, deltaBytes, classAInc = 1 } = params;
  const config = getR2GuardConfig(env);
  let state = await getR2MonthlyUsageState(env);

  // Bootstrap actual bucket byte total once per month if KV state is fresh and R2 is bound
  if (state.classACount === 0 && state.approxStorageBytes === 0 && env?.WIYATAX_R2) {
    try {
      const listed = await env.WIYATAX_R2.list({ limit: 500 });
      const existingBytes = listed.objects.reduce((acc, obj) => acc + (obj.size || 0), 0);
      state = {
        ...state,
        approxStorageBytes: existingBytes,
        classACount: 1,
      };
    } catch {
      // Ignore list failure
    }
  }

  const nextBytes = Math.max(0, state.approxStorageBytes + deltaBytes);
  const nextClassA = Math.max(0, state.classACount + classAInc);

  if (config.enabled) {
    if (deltaBytes > 0 && nextBytes > config.maxStorageBytes) {
      return {
        allowed: false,
        status: 507,
        reason: `R2 Free-Tier Guard: perkiraan penyimpanan (${Math.round(
          nextBytes / (1024 * 1024)
        )} MB) mencapai batas aman ${Math.round(
          config.maxStorageBytes / (1024 * 1024 * 1024)
        )} GB/bulan.`,
        config,
        usage: state,
      };
    }
    if (classAInc > 0 && nextClassA > config.maxMonthlyClassA) {
      return {
        allowed: false,
        status: 429,
        reason: `R2 Free-Tier Guard: operasi tulis/list bulanan (${nextClassA.toLocaleString()}) mencapai batas aman ${config.maxMonthlyClassA.toLocaleString()} Class A ops/bulan.`,
        config,
        usage: state,
      };
    }
  }

  const updated: R2MonthlyUsageState = {
    month: state.month,
    approxStorageBytes: nextBytes,
    classACount: nextClassA,
    updatedAt: new Date().toISOString(),
  };

  if (env?.WIYATAX_KV) {
    const { kvKey } = getCurrentUsageMonthKey();
    await env.WIYATAX_KV.put(kvKey, JSON.stringify(updated), {
      expirationTtl: 60 * 60 * 24 * 45,
    }).catch(() => {});
  }

  return { allowed: true, status: 200, config, usage: updated };
}

// --- WebCrypto RS256 Firebase ID Token Verifier (Zero firebase-admin bloat) ---

interface GoogleJwk {
  kid: string;
  kty: string;
  alg?: string;
  n: string;
  e: string;
}

let cachedJwks: { expiresAt: number; keys: GoogleJwk[] } | null = null;

function base64UrlToUint8Array(b64u: string): Uint8Array {
  const padded = b64u.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (b64u.length % 4)) % 4);
  const bin = atob(padded);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    arr[i] = bin.charCodeAt(i);
  }
  return arr;
}

function decodeJwtPart<T = Record<string, unknown>>(part: string): T {
  const bytes = base64UrlToUint8Array(part);
  const json = new TextDecoder().decode(bytes);
  return JSON.parse(json) as T;
}

async function getFirebasePublicJwks(): Promise<GoogleJwk[]> {
  const now = Date.now();
  if (cachedJwks && cachedJwks.expiresAt > now) {
    return cachedJwks.keys;
  }
  const res = await fetch(
    'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'
  );
  if (!res.ok) {
    throw new Error(`Failed to fetch Google Firebase JWKS (${res.status})`);
  }
  const payload = (await res.json()) as { keys?: GoogleJwk[] };
  const keys = Array.isArray(payload.keys) ? payload.keys : [];
  cachedJwks = { expiresAt: now + 3_600_000, keys };
  return keys;
}

export async function verifyFirebaseStaffToken(
  request: Request,
  env?: WorkerEnv,
  allowedRoles: Array<'admin' | 'teacher' | 'staff'> = ['admin', 'teacher', 'staff']
): Promise<
  | { ok: true; uid: string; email: string; role: 'admin' | 'teacher' | 'staff' }
  | { ok: false; status: number; error: string }
> {
  const authHeader = request.headers.get('authorization') || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const token = match?.[1]?.trim();
  if (!token) {
    return { ok: false, status: 401, error: 'Missing Authorization Bearer token.' };
  }

  const { projectId, firestoreBaseUrl } = getFirebaseTargets(env);
  if (!projectId) {
    return { ok: false, status: 500, error: 'Firebase project ID not configured.' };
  }

  const parts = token.split('.');
  if (parts.length !== 3) {
    return { ok: false, status: 401, error: 'Malformed Firebase ID token.' };
  }

  try {
    const header = decodeJwtPart<{ alg?: string; kid?: string }>(parts[0]);
    const payload = decodeJwtPart<{
      aud?: string;
      iss?: string;
      sub?: string;
      email?: string;
      email_verified?: boolean;
      exp?: number;
      iat?: number;
    }>(parts[1]);

    if (header.alg !== 'RS256' || !header.kid) {
      return { ok: false, status: 401, error: 'Unsupported token signature algorithm.' };
    }

    const nowSec = Math.floor(Date.now() / 1000);
    if (
      payload.aud !== projectId ||
      payload.iss !== `https://securetoken.google.com/${projectId}` ||
      !payload.sub ||
      !payload.exp ||
      payload.exp <= nowSec ||
      (payload.iat && payload.iat > nowSec + 300)
    ) {
      return { ok: false, status: 401, error: 'Expired or invalid Firebase ID token claims.' };
    }

    if (!payload.email || payload.email_verified !== true) {
      return { ok: false, status: 403, error: 'Verified email claim is required.' };
    }

    const jwks = await getFirebasePublicJwks();
    const matchedJwk = jwks.find((k) => k.kid === header.kid);
    if (!matchedJwk) {
      return { ok: false, status: 401, error: 'Signing key not found in Google JWKS.' };
    }

    const cryptoKey = await crypto.subtle.importKey(
      'jwk',
      {
        kty: matchedJwk.kty,
        n: matchedJwk.n,
        e: matchedJwk.e,
        alg: 'RS256',
        ext: true,
      },
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['verify']
    );

    const signedData = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
    const signature = base64UrlToUint8Array(parts[2]);
    const validSig = await crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5',
      cryptoKey,
      signature.buffer as ArrayBuffer,
      signedData
    );

    if (!validSig) {
      return { ok: false, status: 401, error: 'Invalid Firebase ID token signature.' };
    }

    const email = payload.email.trim().toLowerCase();
    const uid = payload.sub;

    let resolvedRole: 'admin' | 'teacher' | 'staff' | null = null;
    if (email === BOOTSTRAP_OWNER_EMAIL) {
      resolvedRole = 'admin';
    } else {
      const roleRes = await fetch(
        `${firestoreBaseUrl}/user_roles/${encodeURIComponent(email)}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (roleRes.ok) {
        const doc = (await roleRes.json()) as {
          fields?: {
            status?: { stringValue?: string };
            role?: { stringValue?: string };
          };
        };
        const status = doc.fields?.status?.stringValue;
        const role = doc.fields?.role?.stringValue;
        if (status === 'active' && (role === 'admin' || role === 'teacher' || role === 'staff')) {
          resolvedRole = role;
        }
      }

      if (!resolvedRole) {
        const legacyRes = await fetch(
          `${firestoreBaseUrl}/admins/${encodeURIComponent(uid)}`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        if (legacyRes.ok) {
          resolvedRole = 'admin';
        }
      }
    }

    if (!resolvedRole || !allowedRoles.includes(resolvedRole)) {
      return { ok: false, status: 403, error: 'Insufficient CMS role permissions.' };
    }

    return { ok: true, uid, email, role: resolvedRole };
  } catch (err) {
    return {
      ok: false,
      status: 401,
      error: err instanceof Error ? err.message : 'Firebase token verification failed.',
    };
  }
}

export type VerifiedAppRole = 'admin' | 'teacher' | 'staff' | 'student' | 'parent' | 'public';

export async function verifyFirebaseUserToken(
  request: Request,
  env?: WorkerEnv,
  allowedRoles: VerifiedAppRole[] = ['admin', 'teacher', 'staff', 'student', 'parent']
): Promise<
  | { ok: true; uid: string; email: string; role: VerifiedAppRole }
  | { ok: false; status: number; error: string }
> {
  const authHeader = request.headers.get('authorization') || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const token = match?.[1]?.trim();
  if (!token) {
    return { ok: false, status: 401, error: 'Missing Authorization Bearer token.' };
  }

  const { projectId, firestoreBaseUrl } = getFirebaseTargets(env);
  if (!projectId) {
    return { ok: false, status: 500, error: 'Firebase project ID not configured.' };
  }

  const parts = token.split('.');
  if (parts.length !== 3) {
    return { ok: false, status: 401, error: 'Malformed Firebase ID token.' };
  }

  try {
    const header = decodeJwtPart<{ alg?: string; kid?: string }>(parts[0]);
    const payload = decodeJwtPart<{
      aud?: string;
      iss?: string;
      sub?: string;
      email?: string;
      email_verified?: boolean;
      exp?: number;
      iat?: number;
    }>(parts[1]);

    if (header.alg !== 'RS256' || !header.kid) {
      return { ok: false, status: 401, error: 'Unsupported token signature algorithm.' };
    }

    const nowSec = Math.floor(Date.now() / 1000);
    if (
      payload.aud !== projectId ||
      payload.iss !== `https://securetoken.google.com/${projectId}` ||
      !payload.sub ||
      !payload.exp ||
      payload.exp <= nowSec ||
      (payload.iat && payload.iat > nowSec + 300)
    ) {
      return { ok: false, status: 401, error: 'Expired or invalid Firebase ID token claims.' };
    }

    if (!payload.email || payload.email_verified !== true) {
      return { ok: false, status: 403, error: 'Verified email claim is required.' };
    }

    const jwks = await getFirebasePublicJwks();
    const matchedJwk = jwks.find((k) => k.kid === header.kid);
    if (!matchedJwk) {
      return { ok: false, status: 401, error: 'Signing key not found in Google JWKS.' };
    }

    const cryptoKey = await crypto.subtle.importKey(
      'jwk',
      {
        kty: matchedJwk.kty,
        n: matchedJwk.n,
        e: matchedJwk.e,
        alg: 'RS256',
        ext: true,
      },
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['verify']
    );

    const signedData = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
    const signature = base64UrlToUint8Array(parts[2]);
    const validSig = await crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5',
      cryptoKey,
      signature.buffer as ArrayBuffer,
      signedData
    );

    if (!validSig) {
      return { ok: false, status: 401, error: 'Invalid Firebase ID token signature.' };
    }

    const email = payload.email.trim().toLowerCase();
    const uid = payload.sub;

    let resolvedRole: VerifiedAppRole | null = null;
    if (email === BOOTSTRAP_OWNER_EMAIL) {
      resolvedRole = 'admin';
    } else {
      const roleRes = await fetch(
        `${firestoreBaseUrl}/user_roles/${encodeURIComponent(email)}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (roleRes.ok) {
        const doc = (await roleRes.json()) as {
          fields?: {
            status?: { stringValue?: string };
            role?: { stringValue?: string };
          };
        };
        const status = doc.fields?.status?.stringValue;
        const role = doc.fields?.role?.stringValue;
        if (
          status === 'active' &&
          (role === 'admin' ||
            role === 'teacher' ||
            role === 'staff' ||
            role === 'student' ||
            role === 'parent' ||
            role === 'public')
        ) {
          resolvedRole = role;
        }
      }

      if (!resolvedRole) {
        const legacyRes = await fetch(
          `${firestoreBaseUrl}/admins/${encodeURIComponent(uid)}`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        if (legacyRes.ok) {
          resolvedRole = 'admin';
        }
      }
    }

    if (!resolvedRole || !allowedRoles.includes(resolvedRole)) {
      return { ok: false, status: 403, error: 'Insufficient user permissions for this action.' };
    }

    return { ok: true, uid, email, role: resolvedRole };
  } catch (err) {
    return {
      ok: false,
      status: 401,
      error: err instanceof Error ? err.message : 'Firebase token verification failed.',
    };
  }
}

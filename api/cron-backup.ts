import type { WorkerEnv } from './_cfTypes.ts';
import {
  checkAndRecordR2Write,
  getFirebaseTargets,
  getRuntimeEnv,
  isSafeR2Key,
  verifyFirebaseStaffToken,
} from './_runtime.ts';

const MAX_RETAINED_CRON_BACKUPS = 14;

export interface CronBackupSummary {
  schemaVersion: string;
  platform: string;
  school: string;
  mode: string;
  triggerLabel: string;
  generatedAt: string;
  totalItems: number;
  r2Stored: boolean;
  r2ObjectKey?: string;
  r2GuardSkippedReason?: string;
  collections: Record<string, unknown>;
}

export async function runCronBackupSnapshot(params: {
  env?: WorkerEnv;
  mode: string;
  triggerLabel: string;
  persistToR2?: boolean;
}): Promise<CronBackupSummary> {
  const { env, mode, triggerLabel, persistToR2 = true } = params;
  const { projectId, firestoreBaseUrl } = getFirebaseTargets(env);

  const snapshot: CronBackupSummary = {
    schemaVersion: '1.1',
    platform: 'WiyataxLMS',
    school: 'Wiyatax Global Academy',
    mode,
    triggerLabel,
    generatedAt: new Date().toISOString(),
    totalItems: 0,
    r2Stored: false,
    collections: {},
  };

  if (projectId) {
    const publicCollections =
      mode === 'text_code'
        ? ['theme_configs', 'site_settings', 'tenant_domains']
        : mode === 'media'
        ? ['media_assets', 'gallery']
        : [
            'site_settings',
            'theme_configs',
            'tenant_domains',
            'posts',
            'help_articles',
            'school_events',
            'media_assets',
          ];

    const results = await Promise.all(
      publicCollections.map(async (col) => {
        try {
          const r = await fetch(`${firestoreBaseUrl}/${col}?pageSize=50`);
          if (!r.ok) return { col, count: 0, docs: [] };
          const data = (await r.json()) as { documents?: unknown[] };
          const docs = Array.isArray(data.documents) ? data.documents : [];
          return { col, count: docs.length, docs };
        } catch {
          return { col, count: 0, docs: [] };
        }
      })
    );

    const map: Record<string, unknown> = {};
    let totalItems = 0;
    for (const r of results) {
      map[r.col] = { count: r.count, documents: r.docs };
      totalItems += r.count;
    }
    snapshot.collections = map;
    snapshot.totalItems = totalItems;
  }

  if (persistToR2 && env?.WIYATAX_R2) {
    const stamp = snapshot.generatedAt.replace(/[:.]/g, '-').slice(0, 19);
    const safeMode = mode.replace(/[^a-z0-9_-]/g, '') || 'incremental';
    const r2Key = `backups/scheduled/wiyataxlms-cron-${safeMode}-${stamp}.json`;
    if (isSafeR2Key(r2Key)) {
      const jsonBytes = new TextEncoder().encode(JSON.stringify(snapshot, null, 2));
      const quotaCheck = await checkAndRecordR2Write({
        env,
        deltaBytes: jsonBytes.byteLength,
        classAInc: 2, // 1 put + 1 list for retention pruning
      });

      if (!quotaCheck.allowed) {
        snapshot.r2GuardSkippedReason = quotaCheck.reason;
        return snapshot;
      }

      await env.WIYATAX_R2.put(r2Key, jsonBytes.buffer as ArrayBuffer, {
        httpMetadata: { contentType: 'application/json; charset=utf-8' },
        customMetadata: {
          triggerLabel: triggerLabel.slice(0, 100),
          mode: safeMode,
        },
      });
      snapshot.r2Stored = true;
      snapshot.r2ObjectKey = r2Key;

      // Keep only the newest MAX_RETAINED_CRON_BACKUPS scheduled snapshots to stay inside R2 free tier
      try {
        const listed = await env.WIYATAX_R2.list({ prefix: 'backups/scheduled/', limit: 60 });
        if (listed.objects.length > MAX_RETAINED_CRON_BACKUPS) {
          const sorted = [...listed.objects].sort((a, b) => {
            const ta = a.uploaded instanceof Date ? a.uploaded.getTime() : 0;
            const tb = b.uploaded instanceof Date ? b.uploaded.getTime() : 0;
            return tb - ta;
          });
          const stale = sorted.slice(MAX_RETAINED_CRON_BACKUPS);
          const staleKeys = stale.map((o) => o.key);
          const freedBytes = stale.reduce((acc, o) => acc + (o.size || 0), 0);
          if (staleKeys.length > 0) {
            await env.WIYATAX_R2.delete(staleKeys);
            if (freedBytes > 0) {
              await checkAndRecordR2Write({
                env,
                deltaBytes: -freedBytes,
                classAInc: 0,
              }).catch(() => {});
            }
          }
        }
      } catch {
        // Non-blocking cleanup
      }

      if (env.WIYATAX_KV) {
        await env.WIYATAX_KV.put(
          'cron:last_backup',
          JSON.stringify({
            r2ObjectKey: r2Key,
            totalItems: snapshot.totalItems,
            generatedAt: snapshot.generatedAt,
            triggerLabel,
          }),
          { expirationTtl: 60 * 60 * 24 * 30 }
        ).catch(() => {});
      }
    }
  }

  return snapshot;
}

async function authorizeCronRequest(
  request: Request,
  env?: WorkerEnv,
  requireAdminIfNoSecret = false
): Promise<{ authorized: boolean; actor: string; status: number; error?: string }> {
  const configuredSecret = getRuntimeEnv('CRON_SECRET', env).trim();
  const authHeader = request.headers.get('authorization') || '';
  const bearerMatch = authHeader.match(/^Bearer\s+(.+)$/i);
  const bearerToken = bearerMatch?.[1]?.trim() || '';

  if (configuredSecret && bearerToken === configuredSecret) {
    return { authorized: true, actor: 'cron-secret', status: 200 };
  }

  // Allow authenticated Firebase admin users (e.g., manual trigger from CMS)
  if (bearerToken) {
    const staffAuth = await verifyFirebaseStaffToken(request, env, ['admin']);
    if (staffAuth.ok) {
      return { authorized: true, actor: `admin:${staffAuth.email}`, status: 200 };
    }
  }

  if (configuredSecret) {
    return {
      authorized: false,
      actor: 'unauthorized',
      status: 401,
      error: 'Missing or invalid CRON_SECRET / Admin Bearer token.',
    };
  }

  if (requireAdminIfNoSecret) {
    return {
      authorized: false,
      actor: 'unauthorized',
      status: 401,
      error: 'Admin Bearer token required to persist R2 backup snapshots over HTTP.',
    };
  }

  return { authorized: true, actor: 'http-preview', status: 200 };
}

export async function GET(request: Request, env?: WorkerEnv): Promise<Response> {
  const auth = await authorizeCronRequest(request, env, false);
  if (!auth.authorized) {
    return Response.json({ error: auth.error }, { status: auth.status });
  }

  const reqUrl = new URL(request.url);
  const mode = (reqUrl.searchParams.get('mode') || 'full').toLowerCase();
  const persistR2 = reqUrl.searchParams.get('persist') === '1' && auth.actor !== 'http-preview';

  const snapshot = await runCronBackupSnapshot({
    env,
    mode,
    triggerLabel: `http-get:${auth.actor}`,
    persistToR2: persistR2,
  });

  return Response.json(snapshot, {
    status: 200,
    headers: {
      'Cache-Control': 'no-store',
    },
  });
}

export async function POST(request: Request, env?: WorkerEnv): Promise<Response> {
  const auth = await authorizeCronRequest(request, env, true);
  if (!auth.authorized) {
    return Response.json({ error: auth.error }, { status: auth.status });
  }

  const reqUrl = new URL(request.url);
  const body = (await request.json().catch(() => ({}))) as { mode?: string };
  const mode = (body.mode || reqUrl.searchParams.get('mode') || 'incremental').toLowerCase();

  const snapshot = await runCronBackupSnapshot({
    env,
    mode,
    triggerLabel: `http-post:${auth.actor}`,
    persistToR2: true,
  });

  return Response.json(snapshot, {
    status: 200,
    headers: {
      'Cache-Control': 'no-store',
    },
  });
}

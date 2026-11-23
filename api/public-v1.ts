import type { WorkerEnv } from './_cfTypes.ts';
import {
  checkEdgeRateLimit,
  getFirebaseTargets,
  normalizeHostname,
} from './_runtime.ts';
import { resolveTenantByHostname } from './tenant-resolve.ts';

interface FirestoreRestValue {
  stringValue?: string;
  booleanValue?: boolean;
  integerValue?: string;
  doubleValue?: number;
  timestampValue?: string;
}

interface FirestoreRestDoc {
  name: string;
  fields?: Record<string, FirestoreRestValue>;
}

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function str(fields: Record<string, FirestoreRestValue> | undefined, key: string, fb = ''): string {
  return fields?.[key]?.stringValue ?? fb;
}

function bool(fields: Record<string, FirestoreRestValue> | undefined, key: string, fb = false): boolean {
  return fields?.[key]?.booleanValue ?? fb;
}

function num(fields: Record<string, FirestoreRestValue> | undefined, key: string, fb = 0): number {
  const f = fields?.[key];
  if (!f) return fb;
  if (typeof f.doubleValue === 'number') return f.doubleValue;
  if (typeof f.integerValue === 'string') return Number(f.integerValue) || fb;
  return fb;
}

export async function GET(request: Request, env?: WorkerEnv): Promise<Response> {
  const startedAt = Date.now();
  const url = new URL(request.url);
  const resource = (url.searchParams.get('resource') || 'all').toLowerCase();

  const { projectId, firestoreBaseUrl: baseUrl } = getFirebaseTargets(env);

  // Optional API Key verification
  const apiKey = request.headers.get('x-api-key') || url.searchParams.get('api_key') || '';
  let apiKeyVerified = false;
  let apiKeyPrefix = 'public-anonymous';
  let rateLimitPerMin = 30;

  if (apiKey && projectId) {
    try {
      const hash = await sha256Hex(apiKey.trim());
      const keyRes = await fetch(`${baseUrl}/api_key_hashes/${hash}`);
      if (!keyRes.ok) {
        return Response.json(
          { error: 'Invalid or revoked API key.' },
          { status: 401 }
        );
      }
      const keyDoc = (await keyRes.json()) as FirestoreRestDoc;
      if (bool(keyDoc.fields, 'active', false)) {
        apiKeyVerified = true;
        apiKeyPrefix = str(keyDoc.fields, 'keyPrefix', 'verified');
        rateLimitPerMin = num(keyDoc.fields, 'rateLimitPerMin', 120);
      } else {
        return Response.json({ error: 'API key is inactive.' }, { status: 403 });
      }
    } catch {
      return Response.json({ error: 'Failed to verify API key.' }, { status: 500 });
    }
  }

  const rl = await checkEdgeRateLimit({
    request,
    env,
    bucket: 'public-v1',
    identifier: apiKeyVerified ? `key:${apiKeyPrefix}` : undefined,
    limit: rateLimitPerMin,
  });

  if (!rl.allowed) {
    return Response.json(
      {
        error: 'Rate limit exceeded. Retry in next 60s window or authenticate with a higher-quota X-API-Key.',
        rateLimitPerMin: rl.limit,
      },
      {
        status: 429,
        headers: {
          'Access-Control-Allow-Origin': '*',
          'X-RateLimit-Limit': String(rl.limit),
          'X-RateLimit-Remaining': '0',
          'X-RateLimit-Reset': String(rl.resetEpochSec),
        },
      }
    );
  }

  const reqHost = normalizeHostname(
    url.searchParams.get('tenantHost') ||
      request.headers.get('x-forwarded-host') ||
      request.headers.get('host')
  );
  const resolvedTenant = reqHost ? await resolveTenantByHostname(reqHost, env) : null;

  const responsePayload: Record<string, unknown> = {
    apiVersion: 'v1',
    platform: 'WiyataxLMS',
    school: resolvedTenant?.tenantDomain?.institutionName || 'Wiyatax Global Academy',
    npsn: 'WX-8804210',
    tenantHost: resolvedTenant?.tenantDomain?.hostname || reqHost || undefined,
    tenantPreset: resolvedTenant?.tenantDomain?.presetId || undefined,
    authenticatedKey: apiKeyVerified,
    keyPrefix: apiKeyPrefix,
    rateLimitPerMin: rl.limit,
    rateLimitRemaining: rl.remaining,
    generatedAt: new Date().toISOString(),
  };

  if (!projectId) {
    return Response.json(
      { ...responsePayload, error: 'Project ID is not configured.' },
      { status: 500 }
    );
  }

  try {
    const fetchSettings = resource === 'all' || resource === 'settings';
    const fetchPosts = resource === 'all' || resource === 'posts';
    const fetchEvents = resource === 'all' || resource === 'events';
    const fetchDownloads = resource === 'all' || resource === 'downloads';
    const fetchStats = resource === 'all' || resource === 'stats';

    const tasks: Array<Promise<void>> = [];

    if (fetchSettings) {
      tasks.push(
        fetch(`${baseUrl}/site_settings/main`)
          .then(async (r) => {
            if (!r.ok) return;
            const doc = (await r.json()) as FirestoreRestDoc;
            if (!doc.fields) return;
            const loadedName = str(doc.fields, 'schoolName');
            const loadedNpsn = str(doc.fields, 'npsn');
            if (loadedName) responsePayload.school = loadedName;
            if (loadedNpsn) responsePayload.npsn = loadedNpsn;
            responsePayload.settings = {
              schoolName: loadedName,
              npsn: loadedNpsn,
              accreditation: str(doc.fields, 'accreditation'),
              curriculum: str(doc.fields, 'curriculum'),
              academicYear: str(doc.fields, 'academicYear'),
              ppdbOpen: bool(doc.fields, 'ppdbOpen'),
              operatingHours: str(doc.fields, 'operatingHours'),
              email: str(doc.fields, 'email'),
              mapsUrl: str(doc.fields, 'mapsUrl'),
            };
          })
          .catch(() => {})
      );
    }

    if (fetchStats) {
      tasks.push(
        fetch(`${baseUrl}/site_stats/global`)
          .then(async (r) => {
            if (!r.ok) return;
            const doc = (await r.json()) as FirestoreRestDoc;
            if (!doc.fields) return;
            responsePayload.stats = {
              totalVisits: num(doc.fields, 'totalVisits', 0),
              todayVisits: num(doc.fields, 'todayVisits', 0),
              lastDate: str(doc.fields, 'lastDate'),
            };
          })
          .catch(() => {})
      );
    }

    if (fetchPosts) {
      tasks.push(
        fetch(`${baseUrl}:runQuery`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            structuredQuery: {
              from: [{ collectionId: 'posts' }],
              where: {
                fieldFilter: {
                  field: { fieldPath: 'published' },
                  op: 'EQUAL',
                  value: { booleanValue: true },
                },
              },
              limit: 25,
            },
          }),
        })
          .then(async (r) => {
            if (!r.ok) return;
            const rows = (await r.json()) as Array<{ document?: FirestoreRestDoc }>;
            responsePayload.posts = rows
              .map((row) => row.document)
              .filter((d): d is FirestoreRestDoc => Boolean(d?.fields))
              .map((d) => ({
                id: d.name.split('/').pop() || '',
                type: str(d.fields, 'type', 'news'),
                title: str(d.fields, 'title'),
                slug: str(d.fields, 'slug'),
                category: str(d.fields, 'category'),
                excerpt: str(d.fields, 'excerpt'),
                authorName: str(d.fields, 'authorName'),
                readMinutes: num(d.fields, 'readMinutes', 3),
                createdAt: d.fields?.createdAt?.timestampValue || '',
              }));
          })
          .catch(() => {})
      );
    }

    if (fetchEvents) {
      tasks.push(
        fetch(`${baseUrl}:runQuery`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            structuredQuery: {
              from: [{ collectionId: 'school_events' }],
              where: {
                fieldFilter: {
                  field: { fieldPath: 'published' },
                  op: 'EQUAL',
                  value: { booleanValue: true },
                },
              },
              limit: 30,
            },
          }),
        })
          .then(async (r) => {
            if (!r.ok) return;
            const rows = (await r.json()) as Array<{ document?: FirestoreRestDoc }>;
            responsePayload.events = rows
              .map((row) => row.document)
              .filter((d): d is FirestoreRestDoc => Boolean(d?.fields))
              .map((d) => ({
                id: d.name.split('/').pop() || '',
                title: str(d.fields, 'title'),
                eventDate: str(d.fields, 'eventDate'),
                category: str(d.fields, 'category'),
                location: str(d.fields, 'location'),
                audience: str(d.fields, 'audience'),
                description: str(d.fields, 'description'),
              }));
          })
          .catch(() => {})
      );
    }

    if (fetchDownloads) {
      tasks.push(
        fetch(`${baseUrl}:runQuery`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            structuredQuery: {
              from: [{ collectionId: 'media_assets' }],
              where: {
                fieldFilter: {
                  field: { fieldPath: 'isPublicDownload' },
                  op: 'EQUAL',
                  value: { booleanValue: true },
                },
              },
              limit: 40,
            },
          }),
        })
          .then(async (r) => {
            if (!r.ok) return;
            const rows = (await r.json()) as Array<{ document?: FirestoreRestDoc }>;
            responsePayload.downloads = rows
              .map((row) => row.document)
              .filter((d): d is FirestoreRestDoc => Boolean(d?.fields))
              .map((d) => ({
                id: d.name.split('/').pop() || '',
                title: str(d.fields, 'title'),
                fileName: str(d.fields, 'fileName'),
                mimeType: str(d.fields, 'mimeType'),
                sizeBytes: num(d.fields, 'sizeBytes', 0),
                provider: str(d.fields, 'provider'),
                url: str(d.fields, 'cdnUrl') || str(d.fields, 'url'),
                category: str(d.fields, 'category'),
              }));
          })
          .catch(() => {})
      );
    }

    await Promise.all(tasks);
  } catch {
    // Graceful partial response
  }

  responsePayload.latencyMs = Date.now() - startedAt;

  return Response.json(responsePayload, {
    status: 200,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=120',
      'X-RateLimit-Limit': String(rateLimitPerMin),
    },
  });
}

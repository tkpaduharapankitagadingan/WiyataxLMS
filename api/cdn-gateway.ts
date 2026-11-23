import type { WorkerEnv } from './_cfTypes.ts';
import { checkEdgeRateLimit, getSaaSRootDomains, isSafeR2Key } from './_runtime.ts';

function getEdgeCache(): {
  match: (req: Request | string) => Promise<Response | undefined>;
  put: (req: Request | string, res: Response) => Promise<void>;
} | null {
  try {
    const c = (globalThis as { caches?: { default?: unknown } }).caches?.default;
    if (c && typeof (c as { match?: unknown }).match === 'function') {
      return c as {
        match: (req: Request | string) => Promise<Response | undefined>;
        put: (req: Request | string, res: Response) => Promise<void>;
      };
    }
  } catch {
    // Ignore in Node/browser environments without Cloudflare Edge Cache
  }
  return null;
}

const ALLOWED_CDN_HOSTS = [
  'firebasestorage.googleapis.com',
  'storage.googleapis.com',
  'res.cloudinary.com',
  'drive.google.com',
  'lh3.googleusercontent.com',
  'wiyataxlms.dev',
  'orgz.top',
  'wiyataxlms.cloud',
  'wiyatax.edu.id',
  'siakad-cloud.app',
];

function isSafeGatewayTarget(targetUrl: string, env?: WorkerEnv): boolean {
  try {
    const parsed = new URL(targetUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    const dynamicRoots = getSaaSRootDomains(env);
    const allAllowed = [...ALLOWED_CDN_HOSTS, ...dynamicRoots];
    return (
      allAllowed.some((allowed) => host === allowed || host.endsWith(`.${allowed}`)) ||
      host.endsWith('.amazonaws.com') ||
      host.endsWith('.r2.cloudflarestorage.com') ||
      host.endsWith('.r2.dev')
    );
  } catch {
    return false;
  }
}

export async function GET(request: Request, env?: WorkerEnv): Promise<Response> {
  const reqUrl = new URL(request.url);
  const r2Key = reqUrl.searchParams.get('r2Key')?.trim() || '';
  const driveId = reqUrl.searchParams.get('driveId')?.trim() || '';
  const target = reqUrl.searchParams.get('url')?.trim() || '';
  const infoOnly = reqUrl.searchParams.get('info') === '1';

  // Direct Cloudflare R2 serving path with Edge Cache + Free-Tier Class B protection
  if (r2Key) {
    if (!isSafeR2Key(r2Key) || !r2Key.startsWith('media/')) {
      return Response.json(
        { error: 'Only safe media/* R2 keys may be served via the public CDN gateway.' },
        { status: 403 }
      );
    }
    if (!env?.WIYATAX_R2) {
      return Response.json(
        { error: 'Cloudflare R2 binding (WIYATAX_R2) is unavailable in this environment.' },
        { status: 501 }
      );
    }
    if (infoOnly) {
      return Response.json({
        ok: true,
        provider: 'cloudflare-r2',
        r2Key,
        cachePolicy: 'public, max-age=86400, s-maxage=604800',
      });
    }

    const edgeCache = getEdgeCache();
    const cacheKey = new Request(reqUrl.toString(), { method: 'GET' });
    if (edgeCache) {
      const cached = await edgeCache.match(cacheKey);
      if (cached) {
        const hitHeaders = new Headers(cached.headers);
        hitHeaders.set('X-CDN-Gateway', 'wiyataxlms-r2-edge-hit');
        return new Response(cached.body, { status: cached.status, headers: hitHeaders });
      }
    }

    const rl = await checkEdgeRateLimit({
      request,
      env,
      bucket: 'r2-cdn-miss',
      limit: 120,
    });
    if (!rl.allowed) {
      return Response.json(
        { error: 'CDN rate limit exceeded to protect R2 free-tier quota.' },
        { status: 429 }
      );
    }

    const obj = await env.WIYATAX_R2.get(r2Key);
    if (!obj) {
      return Response.json({ error: 'R2 media object not found.' }, { status: 404 });
    }
    const headers = new Headers();
    headers.set('Content-Type', obj.httpMetadata?.contentType || 'application/octet-stream');
    headers.set('ETag', obj.httpEtag);
    headers.set(
      'Cache-Control',
      'public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400'
    );
    headers.set('X-CDN-Gateway', 'wiyataxlms-r2-edge-miss');

    const response = new Response(obj.body, { status: 200, headers });
    if (edgeCache) {
      await edgeCache.put(cacheKey, response.clone()).catch(() => {});
    }
    return response;
  }

  const resolvedUrl = driveId
    ? `https://drive.google.com/uc?export=view&id=${encodeURIComponent(driveId)}`
    : target;

  if (!resolvedUrl) {
    return Response.json({
      gateway: 'WiyataxLMS CDN Gateway',
      status: 'active',
      r2Bound: Boolean(env?.WIYATAX_R2),
      allowedProviders: ['firebase', 'r2', 'cloudinary', 's3', 'google_drive'],
      usage:
        '/api/cdn-gateway?r2Key=media/<tenant>/<file> or ?driveId=<DRIVE_FILE_ID> or ?url=<HTTPS_ASSET_URL>',
    });
  }

  if (!isSafeGatewayTarget(resolvedUrl, env)) {
    return Response.json(
      { error: 'Target host is not listed in the allowed CDN provider origins.' },
      { status: 403 }
    );
  }

  if (infoOnly) {
    return Response.json({
      ok: true,
      proxiedUrl: resolvedUrl,
      cachePolicy: 'public, max-age=86400, s-maxage=604800',
    });
  }

  try {
    const upstream = await fetch(resolvedUrl, { redirect: 'follow' });
    if (!upstream.ok) {
      return Response.json(
        { error: `Upstream CDN returned HTTP ${upstream.status}` },
        { status: upstream.status }
      );
    }

    const contentType = upstream.headers.get('content-type') || 'application/octet-stream';
    const headers = new Headers();
    headers.set('Content-Type', contentType);
    headers.set(
      'Cache-Control',
      'public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400'
    );
    headers.set('X-CDN-Gateway', 'wiyataxlms-edge');

    const disposition = upstream.headers.get('content-disposition');
    if (disposition) {
      headers.set('Content-Disposition', disposition);
    }

    return new Response(upstream.body, {
      status: 200,
      headers,
    });
  } catch {
    return Response.json(
      { error: 'Failed to stream asset from upstream storage.' },
      { status: 502 }
    );
  }
}

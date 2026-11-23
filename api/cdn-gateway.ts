const ALLOWED_CDN_HOSTS = [
  'firebasestorage.googleapis.com',
  'storage.googleapis.com',
  'res.cloudinary.com',
  'drive.google.com',
  'lh3.googleusercontent.com',
  'wiyataxlms.dev',
  'wiyataxlms.cloud',
];

function isSafeGatewayTarget(targetUrl: string): boolean {
  try {
    const parsed = new URL(targetUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return (
      ALLOWED_CDN_HOSTS.some((allowed) => host === allowed || host.endsWith(`.${allowed}`)) ||
      host.endsWith('.amazonaws.com') ||
      host.endsWith('.r2.cloudflarestorage.com')
    );
  } catch {
    return false;
  }
}

export async function GET(request: Request): Promise<Response> {
  const reqUrl = new URL(request.url);
  const driveId = reqUrl.searchParams.get('driveId')?.trim() || '';
  const target = reqUrl.searchParams.get('url')?.trim() || '';
  const infoOnly = reqUrl.searchParams.get('info') === '1';

  const resolvedUrl = driveId
    ? `https://drive.google.com/uc?export=view&id=${encodeURIComponent(driveId)}`
    : target;

  if (!resolvedUrl) {
    return Response.json({
      gateway: 'WiyataxLMS CDN Gateway',
      status: 'active',
      allowedProviders: ['firebase', 'cloudinary', 's3', 'r2', 'google_drive'],
      usage: '/api/cdn-gateway?driveId=<DRIVE_FILE_ID> or /api/cdn-gateway?url=<HTTPS_ASSET_URL>',
    });
  }

  if (!isSafeGatewayTarget(resolvedUrl)) {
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
    headers.set('Cache-Control', 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400');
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

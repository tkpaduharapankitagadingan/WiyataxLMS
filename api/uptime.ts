import type { WorkerEnv } from './_cfTypes.ts';
import { getFirebaseTargets, resolveRequestOrigin } from './_runtime.ts';

async function probeEndpoint(name: string, targetUrl: string) {
  const started = Date.now();
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(targetUrl, {
      method: 'GET',
      cache: 'no-store',
      signal: controller.signal,
    });
    clearTimeout(timer);
    const latencyMs = Date.now() - started;
    const status = res.ok ? (latencyMs > 2500 ? 'degraded' : 'up') : 'down';
    return {
      name,
      endpoint: targetUrl,
      status,
      statusCode: res.status,
      latencyMs,
    };
  } catch {
    return {
      name,
      endpoint: targetUrl,
      status: 'down' as const,
      statusCode: 0,
      latencyMs: Date.now() - started,
    };
  }
}

export async function GET(request: Request, env?: WorkerEnv): Promise<Response> {
  const origin = resolveRequestOrigin(request);
  const { firestoreBaseUrl } = getFirebaseTargets(env);
  const firestoreCheckUrl = `${firestoreBaseUrl}/site_settings/main`;

  const probes = await Promise.all([
    probeEndpoint('Portal Health API', `${origin}/api/health`),
    probeEndpoint('Public REST API v1', `${origin}/api/public-v1?resource=settings`),
    probeEndpoint('Tenant Domain Resolver', `${origin}/api/tenant-resolve`),
    probeEndpoint('Dynamic XML Sitemap', `${origin}/api/sitemap`),
    probeEndpoint('Edge CDN Gateway', `${origin}/api/cdn-gateway`),
    probeEndpoint('Firestore REST Database', firestoreCheckUrl),
  ]);

  const downCount = probes.filter((p) => p.status === 'down').length;
  const degradedCount = probes.filter((p) => p.status === 'degraded').length;
  const overallStatus = downCount > 0 ? 'degraded' : degradedCount > 0 ? 'degraded' : 'up';
  const avgLatencyMs = Math.round(
    probes.reduce((acc, item) => acc + item.latencyMs, 0) / Math.max(1, probes.length)
  );

  return Response.json(
    {
      platform: 'WiyataxLMS',
      overallStatus,
      avgLatencyMs,
      checkedAt: new Date().toISOString(),
      probes,
    },
    {
      status: 200,
      headers: {
        'Cache-Control': 'no-store',
      },
    }
  );
}

import type { WorkerEnv } from './_cfTypes.ts';
import {
  getFirebaseTargets,
  getSaaSRootDomains,
  isPreviewOrDemoHost,
  normalizeHostname,
  verifyFirebaseStaffToken,
} from './_runtime.ts';

interface FirestoreRestDoc {
  name: string;
  fields?: Record<
    string,
    {
      stringValue?: string;
      booleanValue?: boolean;
      timestampValue?: string;
    }
  >;
}

export interface ResolvedTenantDomain {
  hostname: string;
  domainType: 'system_subdomain' | 'custom_domain';
  rootDomain?: string;
  subdomainLabel?: string;
  tenantSlug: string;
  presetId: 'k12' | 'university' | 'preschool';
  institutionName: string;
  deployMode: 'saas' | 'self_hosted';
  verificationStatus: 'pending_dns' | 'active';
}

function mapFirestoreDomainDoc(
  hostname: string,
  fields?: FirestoreRestDoc['fields']
): ResolvedTenantDomain | null {
  if (!fields) return null;
  const presetRaw = fields.presetId?.stringValue;
  const presetId: ResolvedTenantDomain['presetId'] =
    presetRaw === 'university' || presetRaw === 'preschool' ? presetRaw : 'k12';
  const deployModeRaw = fields.deployMode?.stringValue;
  const deployMode: ResolvedTenantDomain['deployMode'] =
    deployModeRaw === 'self_hosted' ? 'self_hosted' : 'saas';
  const domainTypeRaw = fields.domainType?.stringValue;
  const domainType: ResolvedTenantDomain['domainType'] =
    domainTypeRaw === 'custom_domain' ? 'custom_domain' : 'system_subdomain';
  const verificationRaw = fields.verificationStatus?.stringValue;
  const verificationStatus: ResolvedTenantDomain['verificationStatus'] =
    verificationRaw === 'active' ? 'active' : 'pending_dns';

  return {
    hostname,
    domainType,
    rootDomain: fields.rootDomain?.stringValue || undefined,
    subdomainLabel: fields.subdomainLabel?.stringValue || undefined,
    tenantSlug: fields.tenantSlug?.stringValue || hostname.split('.')[0] || 'default',
    presetId,
    institutionName: fields.institutionName?.stringValue || 'WiyataxLMS Institution',
    deployMode,
    verificationStatus,
  };
}

export async function resolveTenantByHostname(
  rawHost: string,
  env?: WorkerEnv
): Promise<{
  hostname: string;
  source: 'kv_cache' | 'firestore' | 'preview_demo' | 'unregistered';
  isDemoHost: boolean;
  tenantDomain: ResolvedTenantDomain | null;
}> {
  const hostname = normalizeHostname(rawHost);
  const demoHost = isPreviewOrDemoHost(hostname);

  if (!hostname) {
    return { hostname: '', source: 'preview_demo', isDemoHost: true, tenantDomain: null };
  }

  const kvKey = `tenant:host:${hostname}`;
  if (env?.WIYATAX_KV) {
    try {
      const cached = await env.WIYATAX_KV.get<ResolvedTenantDomain | { missing: true }>(
        kvKey,
        'json'
      );
      if (cached) {
        if ('missing' in cached) {
          return {
            hostname,
            source: demoHost ? 'preview_demo' : 'unregistered',
            isDemoHost: demoHost,
            tenantDomain: null,
          };
        }
        return {
          hostname,
          source: 'kv_cache',
          isDemoHost: false,
          tenantDomain: cached,
        };
      }
    } catch {
      // Fall through to Firestore REST
    }
  }

  const { projectId, firestoreBaseUrl } = getFirebaseTargets(env);
  if (projectId) {
    try {
      const res = await fetch(
        `${firestoreBaseUrl}/tenant_domains/${encodeURIComponent(hostname)}`
      );
      if (res.ok) {
        const doc = (await res.json()) as FirestoreRestDoc;
        const mapped = mapFirestoreDomainDoc(hostname, doc.fields);
        if (mapped && mapped.verificationStatus === 'active') {
          if (env?.WIYATAX_KV) {
            await env.WIYATAX_KV.put(kvKey, JSON.stringify(mapped), {
              expirationTtl: 300,
            }).catch(() => {});
          }
          return {
            hostname,
            source: 'firestore',
            isDemoHost: false,
            tenantDomain: mapped,
          };
        }
      } else if (res.status === 404 && env?.WIYATAX_KV) {
        await env.WIYATAX_KV.put(kvKey, JSON.stringify({ missing: true }), {
          expirationTtl: 60,
        }).catch(() => {});
      }
    } catch {
      // Ignore transient Firestore lookup error
    }
  }

  return {
    hostname,
    source: demoHost ? 'preview_demo' : 'unregistered',
    isDemoHost: demoHost,
    tenantDomain: null,
  };
}

export async function GET(request: Request, env?: WorkerEnv): Promise<Response> {
  const url = new URL(request.url);
  const requestedHost =
    url.searchParams.get('host') ||
    request.headers.get('x-forwarded-host') ||
    request.headers.get('host') ||
    '';

  const platformRootDomains = getSaaSRootDomains(env);
  const resolved = await resolveTenantByHostname(requestedHost, env);

  return Response.json(
    {
      platform: 'WiyataxLMS',
      platformRootDomains,
      saasTargetCname: `edge.${platformRootDomains[0]}`,
      hostname: resolved.hostname,
      resolutionSource: resolved.source,
      isDemoHost: resolved.isDemoHost,
      kvCacheEnabled: Boolean(env?.WIYATAX_KV),
      tenantDomain: resolved.tenantDomain,
    },
    {
      status: 200,
      headers: {
        'Cache-Control': 'no-store',
      },
    }
  );
}

interface DohAnswer {
  name?: string;
  type?: number;
  data?: string;
}

async function queryDohRecords(name: string, type: 'CNAME' | 'TXT'): Promise<string[]> {
  try {
    const res = await fetch(
      `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(name)}&type=${type}`,
      {
        headers: { Accept: 'application/dns-json' },
      }
    );
    if (!res.ok) return [];
    const payload = (await res.json()) as { Answer?: DohAnswer[] };
    const answers = Array.isArray(payload.Answer) ? payload.Answer : [];
    return answers.map((a) => String(a.data || '').replace(/^"|"$/g, '').trim()).filter(Boolean);
  } catch {
    return [];
  }
}

export async function POST(request: Request, env?: WorkerEnv): Promise<Response> {
  const auth = await verifyFirebaseStaffToken(request, env, ['admin']);
  if (!auth.ok) {
    return Response.json({ error: auth.error }, { status: auth.status });
  }

  const body = (await request.json().catch(() => ({}))) as {
    action?: 'purge_cache' | 'check_dns';
    hostname?: string;
    expectedToken?: string;
  };

  const cleanHost = normalizeHostname(body.hostname);
  if (!cleanHost) {
    return Response.json({ error: 'Valid hostname is required.' }, { status: 400 });
  }

  if (body.action === 'purge_cache') {
    let purged = false;
    if (env?.WIYATAX_KV) {
      await env.WIYATAX_KV.delete(`tenant:host:${cleanHost}`).catch(() => {});
      purged = true;
    }
    return Response.json({
      ok: true,
      hostname: cleanHost,
      kvPurged: purged,
    });
  }

  if (body.action === 'check_dns') {
    const [cnameRecords, txtRecords] = await Promise.all([
      queryDohRecords(cleanHost, 'CNAME'),
      queryDohRecords(`_wiyatax-verify.${cleanHost}`, 'TXT'),
    ]);
    const expectedToken = (body.expectedToken || '').trim();
    const expectedTxtValue = expectedToken ? `wiyatax-verify=${expectedToken}` : '';
    const txtMatched = expectedTxtValue
      ? txtRecords.some((r) => r.includes(expectedTxtValue))
      : txtRecords.some((r) => r.includes('wiyatax-verify='));
    const rootDomains = getSaaSRootDomains(env);
    const cnameMatched = cnameRecords.some((c) =>
      rootDomains.some((rd) => c.toLowerCase().includes(rd))
    );

    return Response.json({
      ok: true,
      hostname: cleanHost,
      cnameRecords,
      txtRecords,
      cnameMatched,
      txtMatched,
      verified: cnameMatched || txtMatched,
    });
  }

  return Response.json({ error: 'Unsupported action.' }, { status: 400 });
}

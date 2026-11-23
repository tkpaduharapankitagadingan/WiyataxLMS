import type { WorkerEnv } from './_cfTypes.ts';
import {
  detectRuntimePlatform,
  getFirebaseTargets,
  getRuntimeEnv,
  getSaaSRootDomains,
} from './_runtime.ts';

export async function GET(_request?: Request, env?: WorkerEnv): Promise<Response> {
  const { projectId, databaseId } = getFirebaseTargets(env);
  const platform = detectRuntimePlatform(env);

  return Response.json(
    {
      status: 'ok',
      platformName: 'WiyataxLMS',
      school: 'Wiyatax Global Academy',
      npsn: 'WX-8804210',
      deploymentModes: ['saas-multi-tenant', 'self-hosted', 'demo'],
      platform,
      cloudflareBindings: {
        assets: Boolean(env?.ASSETS),
        kv: Boolean(env?.WIYATAX_KV),
        r2: Boolean(env?.WIYATAX_R2),
      },
      saasRootDomains: getSaaSRootDomains(env),
      database: 'firebase-firestore',
      firebaseProjectConfigured: Boolean(projectId),
      firestoreDatabaseConfigured: Boolean(databaseId),
      geminiKeyConfigured: Boolean(getRuntimeEnv('GEMINI_API_KEY', env)),
      mapsKeyConfigured: Boolean(getRuntimeEnv('VITE_GOOGLE_MAPS_API_KEY', env)),
      timestamp: new Date().toISOString(),
    },
    {
      status: 200,
      headers: {
        'Cache-Control': 'no-store',
      },
    }
  );
}

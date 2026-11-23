import firebaseConfig from '../firebase-applet-config.json' with { type: 'json' };

function getEnv(key: string): string {
  const proc = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
  return proc?.env?.[key] || '';
}

export async function GET(): Promise<Response> {
  const projectId = getEnv('FIREBASE_PROJECT_ID') || firebaseConfig.projectId || '';
  const firestoreDatabaseId =
    getEnv('FIREBASE_DATABASE_ID') ||
    (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId ||
    'ai-studio-wiyataxlms-815fceb1-127f-433d-8dc9-6edca734e57a';

  return Response.json(
    {
      status: 'ok',
      platformName: 'WiyataxLMS',
      school: 'Wiyatax Global Academy',
      npsn: 'WX-8804210',
      deploymentModes: ['saas-multi-tenant', 'self-hosted'],
      platform: getEnv('VERCEL') ? 'vercel' : 'web-runtime',
      database: 'firebase-firestore',
      firebaseProjectConfigured: Boolean(projectId),
      firestoreDatabaseConfigured: Boolean(firestoreDatabaseId),
      mapsKeyConfigured: Boolean(getEnv('VITE_GOOGLE_MAPS_API_KEY')),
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

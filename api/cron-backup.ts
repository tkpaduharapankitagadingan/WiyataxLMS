import firebaseConfig from '../firebase-applet-config.json' with { type: 'json' };

function getEnv(key: string): string {
  const proc = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
  return proc?.env?.[key] || '';
}

export async function GET(request: Request): Promise<Response> {
  const reqUrl = new URL(request.url);
  const mode = (reqUrl.searchParams.get('mode') || 'full').toLowerCase();
  const projectId = getEnv('FIREBASE_PROJECT_ID') || firebaseConfig.projectId || '';
  const databaseId =
    getEnv('FIREBASE_DATABASE_ID') ||
    (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId ||
    'ai-studio-wiyataxlms-815fceb1-127f-433d-8dc9-6edca734e57a';
  const baseUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/${encodeURIComponent(databaseId)}/documents`;

  const snapshot: Record<string, unknown> = {
    schemaVersion: '1.0',
    platform: 'WiyataxLMS',
    school: 'Wiyatax Global Academy',
    mode,
    generatedAt: new Date().toISOString(),
    collections: {} as Record<string, unknown>,
  };

  if (projectId) {
    const publicCollections =
      mode === 'text_code'
        ? ['theme_configs', 'site_settings']
        : mode === 'media'
        ? ['media_assets', 'gallery']
        : ['site_settings', 'theme_configs', 'posts', 'help_articles', 'school_events', 'media_assets'];

    const results = await Promise.all(
      publicCollections.map(async (col) => {
        try {
          const r = await fetch(`${baseUrl}/${col}?pageSize=50`);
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

  return Response.json(snapshot, {
    status: 200,
    headers: {
      'Cache-Control': 'no-store',
    },
  });
}

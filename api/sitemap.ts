import firebaseConfig from '../firebase-applet-config.json' with { type: 'json' };

interface FirestoreDocRow {
  document?: {
    name: string;
    fields?: {
      slug?: { stringValue?: string };
      updatedAt?: { timestampValue?: string };
      createdAt?: { timestampValue?: string };
    };
  };
}

const FALLBACK_POST_SLUGS = [
  'online-admissions-2026-2027',
  'smart-classroom-digital-rubric-integration',
  'collaborative-stem-project-learning-studio',
  'deploying-wiyataxlms-self-hosted-or-saas-cloud',
];

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function resolveOrigin(request: Request): string {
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

export async function GET(request: Request): Promise<Response> {
  const origin = resolveOrigin(request);
  const projectId = firebaseConfig.projectId || '';
  const databaseId =
    (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId ||
    'ai-studio-wiyataxlms-815fceb1-127f-433d-8dc9-6edca734e57a';

  const staticRoutes = [
    { path: '/', priority: '1.0', changefreq: 'weekly' },
    { path: '/profil', priority: '0.9', changefreq: 'monthly' },
    { path: '/berita', priority: '0.9', changefreq: 'weekly' },
    { path: '/kalender', priority: '0.8', changefreq: 'weekly' },
    { path: '/bantuan', priority: '0.8', changefreq: 'monthly' },
    { path: '/ppdb', priority: '0.9', changefreq: 'weekly' },
    { path: '/docs', priority: '0.8', changefreq: 'weekly' },
  ];

  const postEntries: Array<{ slug: string; lastmod?: string }> = [];

  if (projectId) {
    try {
      const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
        projectId
      )}/databases/${encodeURIComponent(databaseId)}/documents:runQuery`;
      const res = await fetch(url, {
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
            limit: 100,
          },
        }),
      });

      if (res.ok) {
        const rows = (await res.json()) as FirestoreDocRow[];
        for (const row of rows) {
          const doc = row.document;
          if (!doc) continue;
          const fallbackSlug = doc.name.split('/').pop() || '';
          const slug = doc.fields?.slug?.stringValue || fallbackSlug;
          const lastmod =
            doc.fields?.updatedAt?.timestampValue || doc.fields?.createdAt?.timestampValue;
          if (slug) {
            postEntries.push({ slug, lastmod: lastmod?.slice(0, 10) });
          }
        }
      }
    } catch {
      // Fallback to starter slugs below
    }
  }

  const finalPosts =
    postEntries.length > 0
      ? postEntries
      : FALLBACK_POST_SLUGS.map((slug) => ({ slug, lastmod: undefined }));

  const today = new Date().toISOString().slice(0, 10);

  const xmlItems = [
    ...staticRoutes.map(
      (r) => `  <url>
    <loc>${escapeXml(`${origin}${r.path}`)}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${r.changefreq}</changefreq>
    <priority>${r.priority}</priority>
  </url>`
    ),
    ...finalPosts.map(
      (p) => `  <url>
    <loc>${escapeXml(`${origin}/berita/${encodeURIComponent(p.slug)}`)}</loc>
    <lastmod>${p.lastmod || today}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.7</priority>
  </url>`
    ),
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${xmlItems.join('\n')}
</urlset>
`;

  return new Response(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
    },
  });
}

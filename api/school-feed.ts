import firebaseConfig from '../firebase-applet-config.json' with { type: 'json' };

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

function getEnv(key: string): string {
  const proc = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
  return proc?.env?.[key] || '';
}

function getString(
  fields: Record<string, FirestoreRestValue> | undefined,
  key: string,
  fallback = ''
): string {
  return fields?.[key]?.stringValue ?? fallback;
}

function getBool(
  fields: Record<string, FirestoreRestValue> | undefined,
  key: string,
  fallback = false
): boolean {
  return fields?.[key]?.booleanValue ?? fallback;
}

function getNumber(
  fields: Record<string, FirestoreRestValue> | undefined,
  key: string,
  fallback = 0
): number {
  const field = fields?.[key];
  if (!field) return fallback;
  if (typeof field.doubleValue === 'number') return field.doubleValue;
  if (typeof field.integerValue === 'string') return Number(field.integerValue) || fallback;
  return fallback;
}

export async function GET(): Promise<Response> {
  const projectId = getEnv('FIREBASE_PROJECT_ID') || firebaseConfig.projectId || '';
  const databaseId =
    getEnv('FIREBASE_DATABASE_ID') ||
    (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId ||
    'ai-studio-wiyataxlms-815fceb1-127f-433d-8dc9-6edca734e57a';

  if (!projectId) {
    return Response.json(
      { error: 'Firebase project configuration is missing.' },
      { status: 500 }
    );
  }

  const baseUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/${encodeURIComponent(databaseId)}/documents`;

  let schoolProfile: Record<string, unknown> = {
    schoolName: 'Wiyatax Global Academy',
    npsn: 'WX-8804210',
    accreditation: 'Grade A · ISO 21001 Certified',
    curriculum: 'Adaptive Blended LMS Curriculum',
    address: 'Innovation Campus Boulevard No. 88, Jakarta Selatan 12950',
    academicYear: '2026/2027',
    ppdbOpen: true,
    operatingHours: 'Mon – Sat · 07:30 – 16:00 WIB',
    mapsUrl: 'https://maps.google.com/?q=Jakarta+Selatan',
  };
  let posts: Array<Record<string, unknown>> = [];
  let source: 'firestore' | 'fallback' = 'fallback';

  try {
    const [settingsRes, postsRes] = await Promise.all([
      fetch(`${baseUrl}/site_settings/main`, { method: 'GET' }),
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
            limit: 12,
          },
        }),
      }),
    ]);

    if (settingsRes.ok) {
      const doc = (await settingsRes.json()) as FirestoreRestDoc;
      if (doc.fields) {
        source = 'firestore';
        schoolProfile = {
          schoolName: getString(doc.fields, 'schoolName', String(schoolProfile.schoolName)),
          npsn: getString(doc.fields, 'npsn', String(schoolProfile.npsn)),
          accreditation: getString(doc.fields, 'accreditation', String(schoolProfile.accreditation)),
          curriculum: getString(doc.fields, 'curriculum', String(schoolProfile.curriculum)),
          address: getString(doc.fields, 'address', String(schoolProfile.address)),
          academicYear: getString(doc.fields, 'academicYear', String(schoolProfile.academicYear)),
          ppdbOpen: getBool(doc.fields, 'ppdbOpen', true),
          operatingHours: getString(
            doc.fields,
            'operatingHours',
            String(schoolProfile.operatingHours)
          ),
          mapsUrl: getString(doc.fields, 'mapsUrl', String(schoolProfile.mapsUrl)),
        };
      }
    }

    if (postsRes.ok) {
      const rows = (await postsRes.json()) as Array<{ document?: FirestoreRestDoc }>;
      const mapped = rows
        .map((r) => r.document)
        .filter((d): d is FirestoreRestDoc => Boolean(d?.fields))
        .map((d) => {
          const id = d.name.split('/').pop() || '';
          const created = d.fields?.createdAt?.timestampValue || '';
          return {
            id,
            type: getString(d.fields, 'type', 'news'),
            title: getString(d.fields, 'title'),
            slug: getString(d.fields, 'slug', id),
            category: getString(d.fields, 'category', 'Campus Announcements'),
            excerpt: getString(d.fields, 'excerpt'),
            authorName: getString(d.fields, 'authorName', 'WiyataxLMS Academic Team'),
            readMinutes: getNumber(d.fields, 'readMinutes', 3),
            createdAt: created,
          };
        })
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

      if (mapped.length > 0) {
        source = 'firestore';
        posts = mapped;
      }
    }
  } catch {
    // Graceful fallback if Firestore REST is unreachable
  }

  return Response.json(
    {
      platform: 'WiyataxLMS',
      source,
      school: schoolProfile,
      publishedPostsCount: posts.length,
      posts,
    },
    {
      status: 200,
      headers: {
        'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
      },
    }
  );
}

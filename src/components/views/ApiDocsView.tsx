import { useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  Code2,
  Copy,
  Database,
  Play,
  Server,
  Shield,
  Terminal,
  Webhook,
} from 'lucide-react';
import type { RouteView, SiteSettings } from '../../types.ts';
import { useDemo } from '../../contexts/DemoContext.tsx';
import { SchoolAiAssistant } from '../SchoolAiAssistant.tsx';

interface ApiDocsViewProps {
  settings: SiteSettings;
  onNavigate: (view: RouteView) => void;
}

type DocsSection = 'overview' | 'endpoints' | 'playground' | 'webhooks' | 'ai-test';
type SnippetLang = 'curl' | 'js' | 'python';

interface EndpointSpec {
  id: string;
  method: 'GET' | 'POST';
  path: string;
  summary: string;
  auth: string;
  rateLimit: string;
  params: Array<{ name: string; location: string; description: string }>;
  sampleResponse: string;
}

export function ApiDocsView({ settings, onNavigate }: ApiDocsViewProps) {
  const { t, deployMode, tenant } = useDemo();
  const [activeSection, setActiveSection] = useState<DocsSection>('overview');
  const [selectedLang, setSelectedLang] = useState<SnippetLang>('curl');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Live API Tester State
  const [testEndpoint, setTestEndpoint] = useState<string>('/api/public-v1');
  const [testResource, setTestResource] = useState<string>('settings');
  const [testApiKey, setTestApiKey] = useState<string>('');
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    status: number;
    latencyMs: number;
    body: string;
    url: string;
  } | null>(null);
  const [testError, setTestError] = useState<string | null>(null);

  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://demo.wiyataxlms.dev';

  const endpoints = useMemo<EndpointSpec[]>(
    () => [
      {
        id: 'public-v1',
        method: 'GET',
        path: '/api/public-v1',
        summary: t(
          'Mengambil data publik terstruktur (profil institusi, berita terpublikasi, kalender acara, daftar dokumen unduhan, dan statistik kunjungan).',
          'Fetches structured public JSON (institution settings, published articles, calendar events, public downloads, and traffic telemetry).'
        ),
        auth: t(
          'Opsional (Header X-API-Key atau query ?api_key=...)',
          'Optional (X-API-Key header or ?api_key= query)'
        ),
        rateLimit: t(
          '30 req/menit (anonim) · 120 req/menit (dengan X-API-Key aktif)',
          '30 req/min (anonymous) · 120 req/min (with active X-API-Key)'
        ),
        params: [
          {
            name: 'resource',
            location: 'query',
            description: t(
              'Pilih: all | settings | posts | events | downloads | stats',
              'Choose: all | settings | posts | events | downloads | stats'
            ),
          },
          {
            name: 'X-API-Key',
            location: t('header (opsional)', 'header (optional)'),
            description: t(
              'Kunci API terotentikasi yang diterbitkan Admin di panel Developer Ops CMS.',
              'Authenticated API key issued by an Administrator in the Developer Ops CMS tab.'
            ),
          },
        ],
        sampleResponse: `{
  "apiVersion": "v1",
  "school": "${settings.schoolName}",
  "npsn": "${settings.npsn}",
  "authenticatedKey": false,
  "rateLimitPerMin": 30,
  "settings": {
    "academicYear": "${settings.academicYear}",
    "ppdbOpen": ${settings.ppdbOpen},
    "operatingHours": "${settings.operatingHours}",
    "email": "${settings.email}"
  },
  "posts": [ ... ],
  "events": [ ... ],
  "downloads": [ ... ]
}`,
      },
      {
        id: 'school-feed',
        method: 'GET',
        path: '/api/school-feed',
        summary: t(
          'Endpoint feed ringan siap-pakai untuk menampilkan ringkasan profil institusi dan maksimal 12 artikel terbaru dengan cache edge CDN.',
          'Lightweight edge-cached feed endpoint returning institution summary and up to 12 latest published posts.'
        ),
        auth: t('Publik (tanpa kunci)', 'Public (no key required)'),
        rateLimit: 'Edge CDN Cache s-maxage=60s',
        params: [],
        sampleResponse: `{
  "source": "firestore",
  "school": {
    "schoolName": "${settings.schoolName}",
    "npsn": "${settings.npsn}",
    "ppdbOpen": ${settings.ppdbOpen}
  },
  "publishedPostsCount": 4,
  "posts": [
    {
      "id": "post-admissions-2026",
      "title": "Online Admissions Open for Academic Year 2026/2027",
      "slug": "online-admissions-open-2026-2027"
    }
  ]
}`,
      },
      {
        id: 'cdn-gateway',
        method: 'GET',
        path: '/api/cdn-gateway',
        summary: t(
          'Proxy & resolver aset media/dokumen terverifikasi (Cloudflare R2 native, Google Drive, Firebase Storage, Cloudinary, S3) dengan kebijakan HTTP cache jangka panjang.',
          'Verified media & document proxy resolver (native Cloudflare R2, Google Drive, Firebase Storage, Cloudinary, S3) with long-lived HTTP cache headers.'
        ),
        auth: t(
          'Publik (Terbatas pada host penyimpanan whitelist resmi)',
          'Public (Restricted to strict storage host whitelist)'
        ),
        rateLimit: 'Edge cache 24h (max-age=86400)',
        params: [
          {
            name: 'r2Key',
            location: 'query',
            description: t(
              'Kunci objek R2 (prefiks media/...) untuk disajikan langsung dari binding Cloudflare R2.',
              'R2 object key (media/... prefix) streamed directly from the Cloudflare R2 Worker binding.'
            ),
          },
          {
            name: 'driveId',
            location: 'query',
            description: t(
              'ID berkas Google Drive milik penyimpanan resmi institusi.',
              'Google Drive file ID hosted by the institution workspace.'
            ),
          },
          {
            name: 'url',
            location: 'query',
            description: t(
              'URL HTTPS aset dari provider CDN yang diizinkan.',
              'HTTPS asset URL from an allowlisted CDN storage provider.'
            ),
          },
          {
            name: 'info',
            location: 'query',
            description: t(
              'Isi info=1 untuk memeriksa URL proxy dan cache policy dalam JSON.',
              'Pass info=1 to inspect resolved proxy metadata as JSON.'
            ),
          },
        ],
        sampleResponse: `{
  "gateway": "WiyataxLMS CDN Gateway",
  "status": "active",
  "allowedProviders": ["r2", "firebase", "cloudinary", "s3", "google_drive"],
  "usage": "/api/cdn-gateway?r2Key=media/k12/general/file.pdf or /api/cdn-gateway?driveId=<ID>"
}`,
      },
      {
        id: 'tenant-resolve',
        method: 'GET',
        path: '/api/tenant-resolve',
        summary: t(
          'Resolusi hostname multi-tenant SaaS & custom domain lewat cache Cloudflare KV (WIYATAX_KV) + Firestore, termasuk daftar root domain bawaan.',
          'Multi-tenant SaaS & custom domain resolver via Cloudflare KV cache (WIYATAX_KV) + Firestore, returning built-in root domains.'
        ),
        auth: t('Publik (GET) · Admin Bearer Token (POST purge_cache / check_dns)', 'Public (GET) · Admin Bearer Token (POST purge_cache / check_dns)'),
        rateLimit: 'KV Edge Cache (TTL 300s)',
        params: [
          {
            name: 'host',
            location: 'query (optional)',
            description: t(
              'Hostname yang ingin diuji resolusinya (default membaca header Host permintaan).',
              'Optional hostname override to test tenant resolution (defaults to request Host header).'
            ),
          },
        ],
        sampleResponse: `{
  "platform": "WiyataxLMS",
  "platformRootDomains": ["wiyataxlms.cloud", "wiyatax.edu.id", "siakad-cloud.app"],
  "saasTargetCname": "edge.wiyataxlms.cloud",
  "hostname": "demo.wiyataxlms.cloud",
  "resolutionSource": "kv_cache",
  "isDemoHost": true,
  "kvCacheEnabled": true,
  "tenantDomain": null
}`,
      },
      {
        id: 'r2-storage',
        method: 'GET',
        path: '/api/r2-storage',
        summary: t(
          'Endpoint native Cloudflare R2 (WIYATAX_R2) untuk streaming objek media, listing folder, unggah multipart/backup ZIP (POST), dan hapus objek (DELETE).',
          'Native Cloudflare R2 (WIYATAX_R2) endpoint for media streaming, listing, multipart/backup ZIP uploads (POST), and object deletion (DELETE).'
        ),
        auth: t(
          'Media publik dapat diakses via ?key=media/...; listing/upload/delete/backups wajib Firebase Bearer Token staf/admin.',
          'Public media streams via ?key=media/...; listing, uploads, backups, and deletes require a verified Firebase Bearer token.'
        ),
        rateLimit: 'Edge Worker Direct Binding (25 MB limit)',
        params: [
          {
            name: 'key',
            location: 'query',
            description: t(
              'Kunci objek R2 (misal media/k12/general/panduan.pdf atau backups/...).',
              'R2 object key (e.g., media/k12/general/handbook.pdf or backups/...).'
            ),
          },
        ],
        sampleResponse: `{
  "ok": true,
  "key": "media/k12/dokumen-resmi/1795000-handbook.pdf",
  "sizeBytes": 184320,
  "url": "/api/cdn-gateway?r2Key=media%2Fk12%2Fdokumen-resmi%2F1795000-handbook.pdf",
  "cdnUrl": "/api/cdn-gateway?r2Key=media%2Fk12%2Fdokumen-resmi%2F1795000-handbook.pdf"
}`,
      },
      {
        id: 'health',
        method: 'GET',
        path: '/api/health',
        summary: t(
          'Memeriksa status ketersediaan portal, konektivitas konfigurasi Firestore, dan runtime platform.',
          'Checks portal availability, Firestore project configuration, and serverless runtime health.'
        ),
        auth: t('Publik', 'Public'),
        rateLimit: 'no-store (real-time)',
        params: [],
        sampleResponse: `{
  "status": "ok",
  "school": "${settings.schoolName}",
  "npsn": "${settings.npsn}",
  "database": "firebase-firestore",
  "firebaseProjectConfigured": true,
  "firestoreDatabaseConfigured": true
}`,
      },
      {
        id: 'uptime',
        method: 'GET',
        path: '/api/uptime',
        summary: t(
          'Menjalankan pemeriksaan paralel real-time atas latensi (ms) endpoint portal dan konektivitas REST Firestore.',
          'Runs parallel real-time latency probes across portal endpoints and Firestore REST connectivity.'
        ),
        auth: t('Publik', 'Public'),
        rateLimit: 'no-store (real-time probe)',
        params: [],
        sampleResponse: `{
  "overallStatus": "up",
  "avgLatencyMs": 142,
  "probes": [
    { "name": "Portal Health API", "status": "up", "statusCode": 200, "latencyMs": 38 },
    { "name": "Public API v1", "status": "up", "statusCode": 200, "latencyMs": 115 }
  ]
}`,
      },
      {
        id: 'sitemap',
        method: 'GET',
        path: '/sitemap.xml',
        summary: t(
          'XML Sitemap dinamis untuk crawler mesin pencari yang mencakup rute publik (termasuk /docs) dan seluruh slug artikel terpublikasi.',
          'Dynamic XML sitemap for search crawlers covering public routes (/docs included) and all published article slugs.'
        ),
        auth: t('Publik', 'Public'),
        rateLimit: 'Cache s-maxage=300s',
        params: [],
        sampleResponse: `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${origin}/</loc><priority>1.0</priority></url>
  <url><loc>${origin}/docs</loc><priority>0.8</priority></url>
</urlset>`,
      },
    ],
    [settings.academicYear, settings.email, settings.npsn, settings.operatingHours, settings.ppdbOpen, settings.schoolName, origin, t]
  );

  const snippets = useMemo(() => {
    const keyHeader = testApiKey.trim() || 'wx_live_OPTIONAL_PARTNER_KEY';
    return {
      curl: `curl -s "${origin}/api/public-v1?resource=all" \\
  -H "X-API-Key: ${keyHeader}" \\
  -H "Accept: application/json"`,
      js: `// JavaScript / TypeScript integration for campus dashboards & portals
const res = await fetch("${origin}/api/public-v1?resource=posts", {
  headers: {
    "X-API-Key": "${keyHeader}", // optional, increases rate limit
  },
});

if (!res.ok) throw new Error(\`HTTP \${res.status}\`);
const data = await res.json();
console.log(data.school, data.posts);`,
      python: `import requests

url = "${origin}/api/public-v1"
headers = {"X-API-Key": "${keyHeader}"}
params = {"resource": "events"}

resp = requests.get(url, headers=headers, params=params, timeout=10)
resp.raise_for_status()
data = resp.json()
print(data["school"], len(data.get("events", [])))`,
    };
  }, [origin, testApiKey]);

  const copyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      // Clipboard blocked in non-HTTPS contexts
    }
  };

  const runLiveRequest = async () => {
    setTesting(true);
    setTestError(null);
    const startedAt = performance.now();
    try {
      let targetUrl = `${origin}${testEndpoint}`;
      if (testEndpoint === '/api/public-v1') {
        targetUrl += `?resource=${encodeURIComponent(testResource)}`;
      }
      const headers: Record<string, string> = {};
      if (testEndpoint === '/api/public-v1' && testApiKey.trim()) {
        headers['X-API-Key'] = testApiKey.trim();
      }
      const res = await fetch(targetUrl, { headers });
      const rawText = await res.text();
      let formatted = rawText;
      try {
        formatted = JSON.stringify(JSON.parse(rawText), null, 2);
      } catch {
        // Keep XML or plain text output as-is
      }
      setTestResult({
        status: res.status,
        latencyMs: Math.round(performance.now() - startedAt),
        body: formatted,
        url: targetUrl,
      });
    } catch (err) {
      setTestError(
        err instanceof Error
          ? err.message
          : t('Gagal menjalankan permintaan uji coba.', 'Request test failed.')
      );
    } finally {
      setTesting(false);
    }
  };

  const NAV_TABS: Array<{ id: DocsSection; label: string; icon: typeof BookOpen }> = [
    { id: 'overview', label: t('Mulai Cepat', 'Quick Start'), icon: BookOpen },
    { id: 'endpoints', label: t('Referensi Endpoint', 'Endpoints'), icon: Server },
    { id: 'playground', label: t('Playground API', 'API Playground'), icon: Play },
    { id: 'webhooks', label: t('Webhook & CDN', 'Webhooks & CDN'), icon: Webhook },
    { id: 'ai-test', label: t('Uji Tanya AI Dev', 'AI Dev Sandbox'), icon: Terminal },
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 space-y-10">
      {/* Page Header */}
      <header className="pb-8 border-b border-slate-200 dark:border-slate-800 space-y-4">
        <p className="text-xs uppercase tracking-widest text-[var(--school-accent,#0284C7)] font-semibold">
          WiyataxLMS Open Platform · {t('Dokumentasi Developer & API Publik', 'Developer & Public API Docs')}
        </p>
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-3 max-w-3xl">
            <h1 className="font-serif text-3xl sm:text-5xl font-semibold text-slate-900 dark:text-slate-50 leading-tight">
              {t('Dokumentasi Public API & Panduan Integrasi', 'Public API Reference & Integration Guide')}
            </h1>
            <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              {t(
                `Referensi terbuka bagi developer, aplikasi mitra, maupun integrasi ${deployMode === 'saas' ? 'SaaS Cloud Multi-Tenant' : 'Self-Hosted Node'} untuk mengambil berita, agenda kalender, unduhan resmi, dan memantau kesehatan layanan ${settings.schoolName}.`,
                `Open API specification for developers, partner portals, and ${deployMode === 'saas' ? 'Multi-Tenant SaaS Cloud' : 'Self-Hosted'} integrations to consume articles, schedules, public files, and health telemetry for ${settings.schoolName}.`
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setActiveSection('playground')}
              className="px-4 py-2.5 bg-[var(--school-primary,#4F46E5)] text-white text-xs font-semibold rounded-lg hover:opacity-95 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t('Coba API Langsung', 'Open Live Playground')}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('help')}
              className="px-4 py-2.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 text-xs font-semibold rounded-lg hover:border-[var(--school-primary,#4F46E5)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t('Pusat Bantuan', 'Help Center')}
            </button>
          </div>
        </div>

        {/* Clean Metadata Strip */}
        <div className="pt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
          <span>
            Base URL:{' '}
            <code className="font-mono text-[var(--school-primary,#4F46E5)] font-semibold">
              {origin}
            </code>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            ID: <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">{settings.npsn}</span>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Tenant:{' '}
            <span className="font-mono text-slate-900 dark:text-slate-100">
              {deployMode === 'saas' ? tenant.subdomain : 'self-hosted'}
            </span>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {t('Kontak Teknis', 'Tech Contact')}:{' '}
            <span className="text-slate-900 dark:text-slate-100">{settings.email}</span>
          </span>
        </div>
      </header>

      {/* Section Switcher */}
      <nav
        aria-label={t('Navigasi Dokumentasi API', 'API Docs Navigation')}
        className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg"
      >
        {NAV_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeSection === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSection(tab.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-white dark:bg-slate-900 text-[var(--school-primary,#4F46E5)] font-semibold shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              {tab.label}
            </button>
          );
        })}
      </nav>

      {/* SECTION 1: OVERVIEW & QUICK START */}
      {activeSection === 'overview' && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <article className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-2.5">
              <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 text-[var(--school-primary,#4F46E5)] flex items-center justify-center">
                <Code2 className="w-4 h-4" aria-hidden="true" />
              </div>
              <h2 className="font-serif text-lg font-semibold text-slate-900 dark:text-slate-100">
                {t('1. Akses Langsung Tanpa Kunci', '1. Keyless Public Reads')}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {t(
                  'Aplikasi agregator atau micro-frontend dapat memanggil GET /api/public-v1 secara langsung tanpa registrasi untuk batas 30 permintaan/menit.',
                  'Partner portals and mobile apps can call GET /api/public-v1 directly without setup at 30 requests/minute.'
                )}
              </p>
            </article>

            <article className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-2.5">
              <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 text-[var(--school-accent,#0284C7)] flex items-center justify-center">
                <Database className="w-4 h-4" aria-hidden="true" />
              </div>
              <h2 className="font-serif text-lg font-semibold text-slate-900 dark:text-slate-100">
                {t('2. API Key Institusi Mitra', '2. Scoped Partner API Keys')}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {t(
                  'Untuk integrasi berfrekuensi tinggi (120+ req/menit), Admin dapat menerbitkan X-API-Key (prefiks wx_live_) di tab Developer Ops dengan hash SHA-256.',
                  'For high-throughput workloads (120+ req/min), Admins can issue SHA-256 hashed X-API-Key tokens (wx_live_...) in Developer Ops.'
                )}
              </p>
            </article>

            <article className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-2.5">
              <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
                <Shield className="w-4 h-4" aria-hidden="true" />
              </div>
              <h2 className="font-serif text-lg font-semibold text-slate-900 dark:text-slate-100">
                {t('3. Isolasi Privasi Data Siswa', '3. Zero PII Data Exposure')}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {t(
                  'Public API hanya menyajikan konten publik terbitan resmi. Data pendaftar PPDB, nilai/rapor siswa, tiket dukungan, dan akun internal tidak pernah diekspos.',
                  'Public APIs strictly expose published public content. Admissions PII, student grades, support tickets, and role records remain isolated.'
                )}
              </p>
            </article>
          </div>

          {/* Copy-Paste Starter Snippets */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-xl font-semibold text-slate-900 dark:text-slate-100">
                  {t('Contoh Kode Integrasi Cepat', 'Quick Integration Snippets')}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t(
                    'Salin potongan kode berikut ke proyek React/Next.js, Node.js, atau skrip Python Anda.',
                    'Copy-ready snippets for React/Next.js, Node.js, or Python workflows.'
                  )}
                </p>
              </div>
              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                {(
                  [
                    { id: 'curl', label: 'cURL' },
                    { id: 'js', label: 'JS / Fetch' },
                    { id: 'python', label: 'Python' },
                  ] as const
                ).map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => setSelectedLang(l.id)}
                    className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      selectedLang === l.id
                        ? 'bg-white dark:bg-slate-900 text-[var(--school-primary,#4F46E5)] font-semibold'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {l.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-6 bg-slate-950 text-slate-100 relative">
              <button
                type="button"
                onClick={() => void copyText('starter', snippets[selectedLang])}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white text-xs font-medium rounded-md absolute right-5 top-5 cursor-pointer"
              >
                {copiedId === 'starter' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-300" />
                    {t('Tersalin', 'Copied')}
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    {t('Salin Kode', 'Copy Code')}
                  </>
                )}
              </button>
              <pre className="font-mono text-xs leading-relaxed overflow-x-auto pr-24">
                <code>{snippets[selectedLang]}</code>
              </pre>
            </div>
          </section>

          {/* Self-Hosted / SaaS Repo Docs */}
          <section className="bg-slate-100/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <p className="text-xs uppercase tracking-widest text-[var(--school-accent,#0284C7)] font-semibold">
                {t('Paket Kode Self-Hosted & SaaS Cloud', 'Self-Hosted & SaaS Deployment Guides')}
              </p>
              <h2 className="font-serif text-2xl font-semibold text-slate-900 dark:text-slate-100">
                {t('Menjalankan WiyataxLMS di Server Sendiri?', 'Self-Hosting or Customizing WiyataxLMS?')}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {t(
                  'Repositori ini menyertakan panduan lengkap: PANDUAN_DEVELOPER_PEMULA.md, DOCS_API.md, DEPLOY_CLOUDFLARE.md (Workers, R2, KV, Cron & Multi-Domain SaaS), DEPLOY_VERCEL.md, dan KEAMANAN_DAN_TROUBLESHOOTING.md.',
                  'This package includes PANDUAN_DEVELOPER_PEMULA.md, DOCS_API.md, DEPLOY_CLOUDFLARE.md (Workers, R2, KV, Cron Triggers & Multi-Root SaaS), DEPLOY_VERCEL.md, and KEAMANAN_DAN_TROUBLESHOOTING.md.'
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveSection('ai-test')}
              className="px-5 py-2.5 bg-[var(--school-primary,#4F46E5)] text-white text-xs font-semibold rounded-lg hover:opacity-95 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t('Tanya Asisten AI Dev →', 'Ask AI Dev Assistant →')}
            </button>
          </section>
        </div>
      )}

      {/* SECTION 2: FULL ENDPOINT REFERENCE */}
      {activeSection === 'endpoints' && (
        <div className="space-y-6">
          {endpoints.map((ep) => (
            <article
              key={ep.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
            >
              <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono text-xs font-bold text-[var(--school-primary,#4F46E5)] uppercase">
                      {ep.method}
                    </span>
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                      ·
                    </span>
                    <code className="font-mono text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100">
                      {ep.path}
                    </code>
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {ep.summary}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setTestEndpoint(ep.path);
                    setActiveSection('playground');
                  }}
                  className="px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-semibold text-[var(--school-primary,#4F46E5)] rounded-lg hover:border-[var(--school-primary,#4F46E5)] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {t('Uji di Playground', 'Test in Playground')}
                </button>
              </div>

              <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 flex flex-wrap gap-x-6 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
                <span>
                  {t('Autentikasi', 'Auth')}:{' '}
                  <strong className="text-slate-900 dark:text-slate-100">{ep.auth}</strong>
                </span>
                <span>
                  {t('Batas & Cache', 'Rate & Cache')}:{' '}
                  <strong className="text-slate-900 dark:text-slate-100">{ep.rateLimit}</strong>
                </span>
              </div>

              {ep.params.length > 0 && (
                <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                        <th className="py-2 pr-4 font-semibold">{t('Parameter / Header', 'Param / Header')}</th>
                        <th className="py-2 pr-4 font-semibold">{t('Lokasi', 'Location')}</th>
                        <th className="py-2 font-semibold">{t('Keterangan', 'Description')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {ep.params.map((p) => (
                        <tr key={p.name}>
                          <td className="py-2.5 pr-4 font-mono font-semibold text-[var(--school-primary,#4F46E5)] whitespace-nowrap">
                            {p.name}
                          </td>
                          <td className="py-2.5 pr-4 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                            {p.location}
                          </td>
                          <td className="py-2.5 text-slate-800 dark:text-slate-200">
                            {p.description}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="p-5 bg-slate-950 text-slate-100 relative">
                <button
                  type="button"
                  onClick={() => void copyText(ep.id, ep.sampleResponse)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-white/10 hover:bg-white/20 text-white text-[11px] rounded absolute right-4 top-4 cursor-pointer"
                >
                  {copiedId === ep.id ? t('Tersalin', 'Copied') : t('Salin Contoh', 'Copy Sample')}
                </button>
                <pre className="font-mono text-xs leading-relaxed overflow-x-auto pr-20">
                  <code>{ep.sampleResponse}</code>
                </pre>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* SECTION 3: INTERACTIVE API PLAYGROUND */}
      {activeSection === 'playground' && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 space-y-6">
          <div className="space-y-1">
            <h2 className="font-serif text-2xl font-semibold text-slate-900 dark:text-slate-100">
              {t('Playground Pengujian API Langsung', 'Live API Request Playground')}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {t(
                'Kirim permintaan HTTP nyata ke endpoint aktif server dan amati struktur JSON/XML serta latensi responsnya.',
                'Dispatch real HTTP requests against the live server endpoints and inspect JSON/XML payloads and latency.'
              )}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-4 space-y-1.5">
              <label
                htmlFor="pg-endpoint"
                className="block text-xs font-semibold text-slate-900 dark:text-slate-200"
              >
                {t('Endpoint Tujuan', 'Target Endpoint')}
              </label>
              <select
                id="pg-endpoint"
                value={testEndpoint}
                onChange={(e) => setTestEndpoint(e.target.value)}
                className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono text-slate-900 dark:text-slate-100"
              >
                <option value="/api/public-v1">GET /api/public-v1</option>
                <option value="/api/school-feed">GET /api/school-feed</option>
                <option value="/api/tenant-resolve">GET /api/tenant-resolve</option>
                <option value="/api/health">GET /api/health</option>
                <option value="/api/uptime">GET /api/uptime</option>
                <option value="/api/cdn-gateway">GET /api/cdn-gateway</option>
                <option value="/sitemap.xml">GET /sitemap.xml</option>
              </select>
            </div>

            {testEndpoint === '/api/public-v1' && (
              <>
                <div className="md:col-span-3 space-y-1.5">
                  <label
                    htmlFor="pg-resource"
                    className="block text-xs font-semibold text-slate-900 dark:text-slate-200"
                  >
                    Query `resource`
                  </label>
                  <select
                    id="pg-resource"
                    value={testResource}
                    onChange={(e) => setTestResource(e.target.value)}
                    className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono text-slate-900 dark:text-slate-100"
                  >
                    <option value="all">all</option>
                    <option value="settings">settings</option>
                    <option value="posts">posts</option>
                    <option value="events">events</option>
                    <option value="downloads">downloads</option>
                    <option value="stats">stats</option>
                  </select>
                </div>
                <div className="md:col-span-3 space-y-1.5">
                  <label
                    htmlFor="pg-apikey"
                    className="block text-xs font-semibold text-slate-900 dark:text-slate-200"
                  >
                    X-API-Key ({t('Opsional', 'Optional')})
                  </label>
                  <input
                    id="pg-apikey"
                    type="text"
                    value={testApiKey}
                    onChange={(e) => setTestApiKey(e.target.value)}
                    placeholder="wx_live_..."
                    className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono text-slate-900 dark:text-slate-100"
                  />
                </div>
              </>
            )}

            <div className="md:col-span-2 flex items-end">
              <button
                type="button"
                disabled={testing}
                onClick={() => void runLiveRequest()}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-[var(--school-primary,#4F46E5)] text-white text-xs font-semibold rounded-lg hover:opacity-95 transition-opacity disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                {testing ? t('Mengirim...', 'Sending...') : t('Kirim Request', 'Send Request')}
              </button>
            </div>
          </div>

          {testError && (
            <div className="p-3 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 rounded-lg text-xs text-red-800 dark:text-red-200">
              {testError}
            </div>
          )}

          {testResult ? (
            <div className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden">
              <div className="px-4 py-2.5 bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-3 font-mono">
                  <span
                    className={`font-bold ${
                      testResult.status >= 200 && testResult.status < 300
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-red-700 dark:text-red-400'
                    }`}
                  >
                    HTTP {testResult.status}
                  </span>
                  <span aria-hidden="true" className="text-slate-400">
                    ·
                  </span>
                  <span className="tabular-nums text-slate-600 dark:text-slate-300">
                    {testResult.latencyMs} ms
                  </span>
                  <span aria-hidden="true" className="text-slate-400">
                    ·
                  </span>
                  <span className="text-slate-900 dark:text-slate-100 truncate max-w-md">
                    {testResult.url}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void copyText('pg-out', testResult.body)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--school-primary,#4F46E5)] hover:underline cursor-pointer"
                >
                  {copiedId === 'pg-out' ? t('Tersalin', 'Copied') : t('Salin Output', 'Copy Output')}
                </button>
              </div>
              <pre className="p-5 bg-slate-950 text-slate-100 font-mono text-xs leading-relaxed max-h-[420px] overflow-auto">
                <code>{testResult.body}</code>
              </pre>
            </div>
          ) : (
            <div className="p-8 bg-slate-50 dark:bg-slate-800/40 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl text-center text-xs text-slate-500 dark:text-slate-400">
              {t(
                'Klik tombol Kirim Request di atas untuk melihat hasil JSON/XML nyata dari server portal.',
                'Click Send Request above to inspect the live JSON/XML response payload.'
              )}
            </div>
          )}
        </section>
      )}

      {/* SECTION 4: WEBHOOKS & CDN GATEWAY */}
      {activeSection === 'webhooks' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <h2 className="font-serif text-xl font-semibold text-slate-900 dark:text-slate-100">
              {t('Spesifikasi Webhook Institusi', 'Webhook Event Specification')}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {t(
                'Administrator dapat mendaftarkan URL webhook penerima di panel Developer Ops untuk menerima notifikasi real-time menggunakan header X-Wiyatax-Event.',
                'Administrators can register outbound webhook endpoints inside Developer Ops to receive HTTP POST notifications with the X-Wiyatax-Event header.'
              )}
            </p>
            <div className="space-y-2 text-xs text-slate-800 dark:text-slate-200">
              <p className="font-semibold text-slate-500 dark:text-slate-400">
                {t('Jenis Event Didukung:', 'Supported Events:')}
              </p>
              <ul className="space-y-1.5 font-mono text-[var(--school-primary,#4F46E5)]">
                <li>post.published — {t('Artikel berita/blog baru diterbitkan', 'Article published')}</li>
                <li>event.published — {t('Agenda kalender akademik ditambahkan', 'Calendar event added')}</li>
                <li>ppdb.created — {t('Pendaftaran online baru masuk', 'Admissions application submitted')}</li>
                <li>backup.completed — {t('Cadangan Drive terjadwal selesai', 'Scheduled Drive backup finished')}</li>
              </ul>
            </div>
            <pre className="p-4 bg-slate-950 text-slate-100 rounded-lg font-mono text-xs overflow-x-auto">
              <code>{`{
  "event": "post.published",
  "school": "${settings.schoolName}",
  "npsn": "${settings.npsn}",
  "timestamp": "2026-11-19T08:30:00Z",
  "data": {
    "title": "Academic Calendar & Mid-Term Report Window",
    "slug": "academic-calendar-mid-term-report-window"
  }
}`}</code>
            </pre>
          </section>

          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <h2 className="font-serif text-xl font-semibold text-slate-900 dark:text-slate-100">
              {t('CDN Gateway & Whitelist Penyimpanan', 'CDN Gateway & Storage Allowlist')}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {t(
                'Seluruh dokumen dan aset media publik dari Google Drive Workspace maupun object storage dapat diteruskan melalui edge proxy /api/cdn-gateway untuk caching seragam.',
                'Public files hosted across Google Drive, Firebase Storage, Cloudinary, or S3/R2 are proxied cleanly via /api/cdn-gateway with uniform edge caching.'
              )}
            </p>
            <div className="space-y-2 text-xs">
              <p className="font-semibold text-slate-500 dark:text-slate-400">
                {t('Host Diizinkan (Strict Whitelist):', 'Strict Storage Host Whitelist:')}
              </p>
              <ul className="space-y-1 font-mono text-slate-800 dark:text-slate-200">
                <li>firebasestorage.googleapis.com · storage.googleapis.com</li>
                <li>drive.google.com · lh3.googleusercontent.com</li>
                <li>res.cloudinary.com · *.amazonaws.com · *.r2.cloudflarestorage.com</li>
              </ul>
            </div>
            <pre className="p-4 bg-slate-950 text-slate-100 rounded-lg font-mono text-xs overflow-x-auto">
              <code>{`GET ${origin}/api/cdn-gateway?driveId=1AbCdEfGhIjKlMnOpQrStUvWxYz
GET ${origin}/api/cdn-gateway?url=https%3A%2F%2Ffirebasestorage.googleapis.com%2F...&info=1`}</code>
            </pre>
          </section>
        </div>
      )}

      {/* SECTION 5: DEVELOPER AI TEST PANEL */}
      {activeSection === 'ai-test' && (
        <section className="space-y-4">
          <div className="space-y-1">
            <h2 className="font-serif text-2xl font-semibold text-slate-900 dark:text-slate-100">
              {t('Uji Asisten AI untuk Developer & Integrator', 'AI Assistant Sandbox for Developers')}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 max-w-2xl">
              {t(
                'Ajukan pertanyaan seputar endpoint Public API, deployment Self-Hosted vs SaaS Cloud, atau uji kepatuhan batas keamanan AI (guardrails).',
                'Ask about Public API routes, Self-Hosted vs. SaaS Cloud architecture, or test guardrailed AI boundary responses.'
              )}
            </p>
          </div>
          <SchoolAiAssistant variant="docs" />
        </section>
      )}
    </div>
  );
}

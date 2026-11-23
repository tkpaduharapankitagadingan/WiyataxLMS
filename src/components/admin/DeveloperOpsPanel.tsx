import { useState, type FormEvent } from 'react';
import {
  Activity,
  BarChart3,
  Copy,
  Download,
  FileSearch,
  KeyRound,
  Play,
  Plus,
  Trash2,
  Webhook,
} from 'lucide-react';
import type {
  ApiKeyRecord,
  AuditLog,
  HelpArticle,
  MediaAsset,
  Post,
  SchoolEvent,
  SiteSettings,
  SiteStats,
  ThemeConfig,
  UptimeCheck,
  WebhookConfig,
} from '../../types.ts';
import {
  deleteApiKeyRecord,
  deleteWebhookConfig,
  generateApiKeyRecord,
  recordUptimeProbe,
  saveWebhookConfig,
  triggerWebhookDelivery,
  writeAuditLog,
} from '../../services/ecosystemService.ts';
import { useDemo } from '../../contexts/DemoContext.tsx';

interface DeveloperOpsPanelProps {
  actorEmail: string;
  siteStats: SiteStats;
  apiKeys: ApiKeyRecord[];
  webhooks: WebhookConfig[];
  uptimeChecks: UptimeCheck[];
  auditLogs: AuditLog[];
  settings: SiteSettings;
  theme: ThemeConfig;
  posts: Post[];
  helpArticles: HelpArticle[];
  events: SchoolEvent[];
  mediaAssets: MediaAsset[];
  onToast: (type: 'ok' | 'err', text: string) => void;
}

interface LiveProbeItem {
  name: string;
  endpoint: string;
  status: 'up' | 'degraded' | 'down';
  statusCode: number;
  latencyMs: number;
}

export function DeveloperOpsPanel({
  actorEmail,
  siteStats,
  apiKeys,
  webhooks,
  uptimeChecks,
  auditLogs,
  settings,
  theme,
  posts,
  helpArticles,
  events,
  mediaAssets,
  onToast,
}: DeveloperOpsPanelProps) {
  const { t, lang } = useDemo();
  const [keyLabel, setKeyLabel] = useState('WiyataxLMS Partner Integration');
  const [rateLimit, setRateLimit] = useState(120);
  const [creatingKey, setCreatingKey] = useState(false);
  const [revealedRawKey, setRevealedRawKey] = useState<string | null>(null);

  const [apiResource, setApiResource] = useState<
    'posts' | 'events' | 'downloads' | 'settings' | 'stats'
  >('posts');
  const [testApiKey, setTestApiKey] = useState('');
  const [apiResponseText, setApiResponseText] = useState<string | null>(null);
  const [testingApi, setTestingApi] = useState(false);

  const [whName, setWhName] = useState('');
  const [whUrl, setWhUrl] = useState('');
  const [whEvents, setWhEvents] = useState<string[]>(['post.published', 'ppdb.updated']);
  const [savingWh, setSavingWh] = useState(false);

  const [probing, setProbing] = useState(false);
  const [liveProbeResults, setLiveProbeResults] = useState<LiveProbeItem[]>([]);
  const [auditSearch, setAuditSearch] = useState('');

  const handleCreateApiKey = async (e: FormEvent) => {
    e.preventDefault();
    if (keyLabel.trim().length < 3) {
      onToast('err', t('Nama label API key minimal 3 karakter.', 'Key label must be at least 3 chars.'));
      return;
    }
    setCreatingKey(true);
    try {
      const res = await generateApiKeyRecord({
        label: keyLabel,
        permissions: ['read:posts', 'read:events', 'read:downloads', 'read:settings', 'read:stats'],
        rateLimitPerMin: rateLimit,
        createdBy: actorEmail,
      });
      setRevealedRawKey(res.rawKey);
      setTestApiKey(res.rawKey);
      await writeAuditLog({
        actorEmail,
        actorRole: 'admin',
        action: 'create_api_key',
        targetCollection: 'api_keys',
        targetId: res.id,
        summary: `Issued public API key "${keyLabel}"`,
      });
      onToast(
        'ok',
        t(
          'API Key baru dibuat. Salin kunci sekarang karena hanya tampil satu kali.',
          'New API key issued. Copy it now — shown only once.'
        )
      );
    } catch {
      onToast('err', t('Gagal membuat API Key publik.', 'Failed to generate API key.'));
    } finally {
      setCreatingKey(false);
    }
  };

  const handleTestPublicApi = async () => {
    setTestingApi(true);
    try {
      const headers: Record<string, string> = {};
      if (testApiKey.trim()) headers['X-API-Key'] = testApiKey.trim();
      const res = await fetch(`/api/public-v1?resource=${apiResource}`, { headers });
      const text = await res.text();
      setApiResponseText(`HTTP ${res.status}\n${text}`);
    } catch (err) {
      setApiResponseText(err instanceof Error ? err.message : 'Failed to call /api/public-v1');
    } finally {
      setTestingApi(false);
    }
  };

  const handleCreateWebhook = async (e: FormEvent) => {
    e.preventDefault();
    if (!whName.trim() || !/^https?:\/\//i.test(whUrl.trim())) {
      onToast('err', t('Nama webhook dan URL target https:// wajib diisi.', 'Webhook name and https:// URL are required.'));
      return;
    }
    setSavingWh(true);
    try {
      const id = await saveWebhookConfig({
        name: whName,
        targetUrl: whUrl,
        events: whEvents.length > 0 ? whEvents : ['post.published'],
        active: true,
      });
      await writeAuditLog({
        actorEmail,
        actorRole: 'admin',
        action: 'create_webhook',
        targetCollection: 'webhooks',
        targetId: id,
        summary: `Created webhook "${whName}"`,
      });
      onToast('ok', t('Webhook berhasil disimpan.', 'Webhook saved.'));
      setWhName('');
      setWhUrl('');
    } catch {
      onToast('err', t('Gagal menyimpan konfigurasi webhook.', 'Failed to save webhook.'));
    } finally {
      setSavingWh(false);
    }
  };

  const handleProbeUptime = async () => {
    setProbing(true);
    try {
      const res = await fetch('/api/uptime');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as { probes?: LiveProbeItem[]; overallStatus?: string };
      const checks = Array.isArray(data.probes) ? data.probes : [];
      setLiveProbeResults(checks);
      for (const item of checks.slice(0, 5)) {
        await recordUptimeProbe({
          endpoint: item.endpoint,
          status: item.status,
          statusCode: item.statusCode,
          latencyMs: item.latencyMs,
          checkedBy: actorEmail,
        });
      }
      onToast('ok', t(`Pemeriksaan uptime selesai (${data.overallStatus || 'OK'}).`, `Uptime check passed (${data.overallStatus || 'OK'}).`));
    } catch {
      onToast('err', t('Gagal menjalankan pemeriksaan /api/uptime.', 'Failed to probe /api/uptime.'));
    } finally {
      setProbing(false);
    }
  };

  const handleExportFullJson = () => {
    const snapshot = {
      platform: 'WiyataxLMS',
      exportedAt: new Date().toISOString(),
      exportedBy: actorEmail,
      school: settings,
      theme: {
        ...theme,
        updatedAt: theme.updatedAt.toISOString(),
      },
      posts: posts.map((p) => ({
        ...p,
        createdAt: p.createdAt.toISOString(),
        updatedAt: p.updatedAt.toISOString(),
      })),
      helpArticles: helpArticles.map((h) => ({
        ...h,
        createdAt: h.createdAt.toISOString(),
        updatedAt: h.updatedAt.toISOString(),
      })),
      events: events.map((e) => ({
        ...e,
        createdAt: e.createdAt.toISOString(),
        updatedAt: e.updatedAt.toISOString(),
      })),
      mediaAssets: mediaAssets.map((m) => ({
        ...m,
        createdAt: m.createdAt.toISOString(),
      })),
      stats: siteStats,
    };
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `wiyataxlms-snapshot-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onToast('ok', t('Cadangan JSON lengkap berhasil diunduh.', 'Full JSON snapshot downloaded.'));
  };

  const filteredLogs = auditLogs.filter((log) => {
    const q = auditSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      log.actorEmail.toLowerCase().includes(q) ||
      log.action.toLowerCase().includes(q) ||
      log.summary.toLowerCase().includes(q) ||
      log.targetCollection.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-8">
      {/* Row 1: Visitor Stats & Server Uptime Monitor */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
            <BarChart3 className="w-5 h-5 text-[var(--school-primary,#4F46E5)]" />
            <h2 className="font-serif text-lg font-semibold text-slate-900 dark:text-slate-100">
              {t('Statistik Kunjungan Portal', 'Real-Time Portal Telemetry')}
            </h2>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
              <p className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {t('Total Kunjungan', 'Total Visits')}
              </p>
              <p className="font-mono text-2xl font-bold text-[var(--school-primary,#4F46E5)] tabular-nums mt-1">
                {siteStats.totalVisits.toLocaleString(lang === 'en' ? 'en-US' : 'id-ID')}
              </p>
            </div>
            <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
              <p className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {t('Hari Ini', 'Today')}
              </p>
              <p className="font-mono text-2xl font-bold text-[var(--school-accent,#0284C7)] tabular-nums mt-1">
                {siteStats.todayVisits.toLocaleString(lang === 'en' ? 'en-US' : 'id-ID')}
              </p>
            </div>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t('Tanggal aktif tercatat:', 'Active ledger date:')}{' '}
            <span className="font-mono">{siteStats.lastDate}</span>.
          </p>

          <button
            type="button"
            onClick={handleExportFullJson}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 bg-[var(--school-accent,#0284C7)] text-white text-xs font-semibold rounded-lg hover:opacity-95 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            {t('Unduh Snapshot Database JSON', 'Export Full Database JSON')}
          </button>
        </div>

        <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <Activity className="w-5 h-5 text-[var(--school-primary,#4F46E5)]" />
              <div>
                <h2 className="font-serif text-lg font-semibold text-slate-900 dark:text-slate-100">
                  {t('Pemantauan Uptime & Latensi Server', 'Endpoint Uptime & Latency Monitor')}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t(
                    'Uji langsung API Gateway, Sitemap, CDN Proxy, dan Firestore REST.',
                    'Live health checks across API Gateway, Sitemap, CDN Proxy, and Firestore REST.'
                  )}
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={probing}
              onClick={handleProbeUptime}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[var(--school-primary,#4F46E5)] text-white text-xs font-semibold rounded-lg hover:opacity-95 cursor-pointer disabled:opacity-60"
            >
              <Play className="w-3.5 h-3.5" />
              {probing
                ? t('Memeriksa Endpoint...', 'Probing Endpoints...')
                : t('Uji Uptime Sekarang', 'Run Live Probe')}
            </button>
          </div>

          {liveProbeResults.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {liveProbeResults.map((item) => (
                <div
                  key={item.endpoint}
                  className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {item.name}
                    </p>
                    <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {item.endpoint}
                    </p>
                  </div>
                  <div className="text-right shrink-0 font-mono tabular-nums">
                    <p
                      className={
                        item.status === 'up'
                          ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                          : 'text-red-700 dark:text-red-400 font-semibold'
                      }
                    >
                      HTTP {item.statusCode} · {item.status.toUpperCase()}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {item.latencyMs} ms
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="overflow-x-auto max-h-44 overflow-y-auto border border-slate-200 dark:border-slate-700 rounded-lg">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="py-2 px-3">Endpoint</th>
                  <th className="py-2 px-3">Status</th>
                  <th className="py-2 px-3">{t('Latensi', 'Latency')}</th>
                  <th className="py-2 px-3">{t('Pemeriksa', 'Checked By')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {uptimeChecks.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-4 text-center text-slate-500 dark:text-slate-400">
                      {t(
                        'Klik "Uji Uptime Sekarang" untuk mencatat riwayat kesehatan server.',
                        'Click "Run Live Probe" to record server health metrics.'
                      )}
                    </td>
                  </tr>
                ) : (
                  uptimeChecks.map((u) => (
                    <tr key={u.id}>
                      <td className="py-2 px-3 font-mono text-slate-800 dark:text-slate-200">
                        {u.endpoint}
                      </td>
                      <td className="py-2 px-3 font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                        {u.statusCode} ({u.status})
                      </td>
                      <td className="py-2 px-3 font-mono tabular-nums text-slate-800 dark:text-slate-200">
                        {u.latencyMs} ms
                      </td>
                      <td className="py-2 px-3 text-slate-500 dark:text-slate-400">{u.checkedBy}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Row 2: Public API Keys & Webhooks */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
          <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
            <KeyRound className="w-5 h-5 text-[var(--school-primary,#4F46E5)]" />
            <div>
              <h2 className="font-serif text-lg font-semibold text-slate-900 dark:text-slate-100">
                Public REST API (`/api/public-v1`)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t(
                  'Kelola API Key dengan hash SHA-256 (`wx_live_`) dan uji endpoint publik.',
                  'Manage SHA-256 hashed API Keys (`wx_live_`) and test live responses.'
                )}
              </p>
            </div>
          </div>

          <form onSubmit={handleCreateApiKey} className="space-y-3">
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t('Label Aplikasi Mitra', 'Partner App Label')}
                </label>
                <input
                  type="text"
                  required
                  value={keyLabel}
                  onChange={(e) => setKeyLabel(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t('Limit/Menit', 'Req/Min')}
                </label>
                <input
                  type="number"
                  min={10}
                  max={5000}
                  value={rateLimit}
                  onChange={(e) => setRateLimit(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={creatingKey}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[var(--school-primary,#4F46E5)] text-white text-xs font-semibold rounded-lg hover:opacity-95 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              {creatingKey ? t('Membuat Kunci...', 'Issuing Key...') : t('Terbitkan API Key Baru', 'Issue API Key')}
            </button>
          </form>

          {revealedRawKey && (
            <div className="p-3.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 space-y-2">
              <p className="text-xs font-semibold text-emerald-900 dark:text-emerald-200">
                {t(
                  'Salin API Key Sekarang (hanya ditampilkan satu kali):',
                  'Copy API Key Now (displayed once):'
                )}
              </p>
              <div className="flex items-center gap-2">
                <code className="flex-1 text-xs font-mono bg-white dark:bg-slate-900 px-2.5 py-1.5 rounded border border-emerald-200 dark:border-emerald-700 text-slate-900 dark:text-slate-100 break-all">
                  {revealedRawKey}
                </code>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(revealedRawKey).catch(() => {});
                    onToast('ok', t('API Key disalin ke clipboard.', 'Copied to clipboard.'));
                  }}
                  className="p-2 bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 rounded-lg cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                </button>
              </div>
            </div>
          )}

          <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg">
            {apiKeys.length === 0 ? (
              <p className="p-4 text-xs text-slate-500 dark:text-slate-400 text-center">
                {t('Belum ada API Key tersimpan.', 'No issued API keys yet.')}
              </p>
            ) : (
              apiKeys.map((k) => (
                <div key={k.id} className="p-3.5 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-slate-100">{k.label}</p>
                    <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      {k.keyPrefix}*** · {k.rateLimitPerMin}/min
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteApiKeyRecord(k);
                      onToast('ok', t('API Key dicabut.', 'API key revoked.'));
                    }}
                    className="p-1.5 border border-slate-300 dark:border-slate-700 rounded text-red-600 dark:text-red-400 cursor-pointer"
                    aria-label={`Revoke ${k.label}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              {t('Uji Endpoint `/api/public-v1`', 'Test `/api/public-v1` Endpoint')}
            </p>
            <div className="flex flex-wrap gap-2">
              <select
                value={apiResource}
                onChange={(e) =>
                  setApiResource(
                    e.target.value as 'posts' | 'events' | 'downloads' | 'settings' | 'stats'
                  )
                }
                className="px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              >
                <option value="posts">?resource=posts</option>
                <option value="events">?resource=events</option>
                <option value="downloads">?resource=downloads</option>
                <option value="settings">?resource=settings</option>
                <option value="stats">?resource=stats</option>
              </select>
              <input
                type="text"
                value={testApiKey}
                onChange={(e) => setTestApiKey(e.target.value)}
                placeholder="Header X-API-Key (optional)"
                className="flex-1 min-w-[160px] px-3 py-1.5 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              />
              <button
                type="button"
                disabled={testingApi}
                onClick={handleTestPublicApi}
                className="px-3.5 py-1.5 bg-slate-900 dark:bg-slate-700 text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                {testingApi ? t('Memuat...', 'Loading...') : 'GET Request'}
              </button>
            </div>
            {apiResponseText && (
              <pre className="p-3 bg-slate-950 text-slate-100 rounded-lg text-[11px] font-mono max-h-44 overflow-auto">
                {apiResponseText}
              </pre>
            )}
          </div>
        </div>

        {/* Webhooks */}
        <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
          <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
            <Webhook className="w-5 h-5 text-[var(--school-primary,#4F46E5)]" />
            <div>
              <h2 className="font-serif text-lg font-semibold text-slate-900 dark:text-slate-100">
                {t('Webhook Otomatisasi Eksternal', 'Outbound Event Webhooks')}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t(
                  'Kirim notifikasi HTTP POST saat berita diterbitkan atau data pendaftaran diperbarui.',
                  'Deliver real-time HTTP POST payloads when articles publish or admissions update.'
                )}
              </p>
            </div>
          </div>

          <form onSubmit={handleCreateWebhook} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {t('Nama Integrasi Webhook', 'Webhook Name')}
              </label>
              <input
                type="text"
                required
                value={whName}
                onChange={(e) => setWhName(e.target.value)}
                placeholder="Slack / Discord / Zapier / n8n"
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Endpoint URL (https://)
              </label>
              <input
                type="url"
                required
                value={whUrl}
                onChange={(e) => setWhUrl(e.target.value)}
                placeholder="https://webhook.site/..."
                className="w-full px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="flex flex-wrap gap-3 text-xs text-slate-700 dark:text-slate-300">
              {['post.published', 'ppdb.updated', 'event.saved', 'backup.completed'].map((evt) => (
                <label key={evt} className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={whEvents.includes(evt)}
                    onChange={(e) => {
                      setWhEvents((prev) =>
                        e.target.checked ? [...prev, evt] : prev.filter((x) => x !== evt)
                      );
                    }}
                  />
                  <span className="font-mono text-[11px]">{evt}</span>
                </label>
              ))}
            </div>
            <button
              type="submit"
              disabled={savingWh}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[var(--school-primary,#4F46E5)] text-white text-xs font-semibold rounded-lg cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              {savingWh ? t('Menyimpan...', 'Saving...') : t('Simpan Webhook', 'Save Webhook')}
            </button>
          </form>

          <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg">
            {webhooks.length === 0 ? (
              <p className="p-4 text-xs text-slate-500 dark:text-slate-400 text-center">
                {t('Belum ada webhook aktif yang dikonfigurasi.', 'No active webhooks configured yet.')}
              </p>
            ) : (
              webhooks.map((wh) => (
                <div key={wh.id} className="p-4 space-y-2 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 dark:text-slate-100">{wh.name}</p>
                      <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {wh.targetUrl}
                      </p>
                      <p className="text-[11px] text-[var(--school-accent,#0284C7)] mt-0.5">
                        Events: {wh.events.join(', ')} · {wh.deliveryCount}x
                        {wh.lastStatus ? ` · ${wh.lastStatus}` : ''}
                      </p>
                    </div>
                    <div className="flex gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await triggerWebhookDelivery(wh, 'webhook.test', {
                            actor: actorEmail,
                            message: 'Test webhook delivery from WiyataxLMS Admin CMS.',
                          });
                          onToast('ok' in res && res.ok ? 'ok' : 'err', `Webhook: ${res.statusText}`);
                        }}
                        className="px-2.5 py-1.5 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 rounded text-[11px] font-semibold hover:border-[var(--school-primary,#4F46E5)] cursor-pointer"
                      >
                        {t('Uji Kirim', 'Test')}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteWebhookConfig(wh.id);
                          onToast('ok', t('Webhook dihapus.', 'Webhook deleted.'));
                        }}
                        className="p-1.5 border border-slate-300 dark:border-slate-700 rounded text-red-600 dark:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Row 3: Audit Logs */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <FileSearch className="w-5 h-5 text-[var(--school-primary,#4F46E5)]" />
            <div>
              <h2 className="font-serif text-lg font-semibold text-slate-900 dark:text-slate-100">
                {t('Log Audit Perubahan', 'Admin Audit Ledger')} ({filteredLogs.length})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t(
                  'Catatan perubahan tema, peran pengguna, backup Drive, dan data institusi.',
                  'Immutable trail of theme edits, role updates, Drive backups, and CMS mutations.'
                )}
              </p>
            </div>
          </div>
          <input
            type="search"
            value={auditSearch}
            onChange={(e) => setAuditSearch(e.target.value)}
            placeholder={t('Cari email, aksi, atau koleksi...', 'Search email, action, or collection...')}
            className="w-full sm:w-64 px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
          />
        </div>
        <div className="overflow-x-auto max-h-80 overflow-y-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400">
              <tr>
                <th className="py-2.5 px-4">{t('Waktu', 'Timestamp')}</th>
                <th className="py-2.5 px-4">{t('Aktor & Peran', 'Actor & Role')}</th>
                <th className="py-2.5 px-4">{t('Aksi & Koleksi', 'Action & Collection')}</th>
                <th className="py-2.5 px-4">{t('Ringkasan', 'Summary')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-slate-500 dark:text-slate-400">
                    {t('Belum ada catatan audit.', 'No audit entries recorded.')}
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="py-2.5 px-4 font-mono text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap tabular-nums">
                      {log.createdAt.toLocaleString(lang === 'en' ? 'en-US' : 'id-ID')}
                    </td>
                    <td className="py-2.5 px-4">
                      <span className="font-medium text-slate-900 dark:text-slate-100">
                        {log.actorEmail}
                      </span>{' '}
                      <span className="text-[11px] text-[var(--school-accent,#0284C7)] font-semibold">
                        ({log.actorRole})
                      </span>
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[11px] text-slate-700 dark:text-slate-300">
                      {log.action} · {log.targetCollection}
                    </td>
                    <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">{log.summary}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

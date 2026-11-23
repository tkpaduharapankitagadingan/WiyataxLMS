import { useEffect, useState, type FormEvent } from 'react';
import { Check, Copy, Globe, RefreshCw, ShieldCheck, Trash2 } from 'lucide-react';
import { useDemo } from '../../contexts/DemoContext.tsx';
import {
  checkCustomDomainDns,
  deleteTenantDomainRecord,
  purgeTenantEdgeCache,
  sanitizeHostnameId,
  saveTenantDomainRecord,
  writeAuditLog,
} from '../../services/ecosystemService.ts';
import type { DomainRoutingType, TenantDomainRecord } from '../../types.ts';

interface DomainMultiTenantPanelProps {
  actorEmail: string;
  tenantDomains: TenantDomainRecord[];
  onToast: (type: 'ok' | 'err', text: string) => void;
}

function generateVerifyToken(): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return `wx-verify-${hex}`;
}

export function DomainMultiTenantPanel({
  actorEmail,
  tenantDomains,
  onToast,
}: DomainMultiTenantPanelProps) {
  const { t, platformRootDomains, saasTargetCname, refreshTenantResolution } = useDemo();

  const [domainType, setDomainType] = useState<DomainRoutingType>('system_subdomain');
  const [subdomainLabel, setSubdomainLabel] = useState('');
  const [selectedRootDomain, setSelectedRootDomain] = useState(
    platformRootDomains[0] || 'wiyataxlms.cloud'
  );
  const [customHostname, setCustomHostname] = useState('');
  const [institutionName, setInstitutionName] = useState('');
  const [tenantSlug, setTenantSlug] = useState('');
  const [presetId, setPresetId] = useState<'k12' | 'university' | 'preschool'>('k12');
  const [deployMode, setDeployMode] = useState<'saas' | 'self_hosted'>('saas');
  const [verificationToken, setVerificationToken] = useState<string>(() => generateVerifyToken());
  const [saving, setSaving] = useState(false);

  const [checkingHost, setCheckingHost] = useState<string | null>(null);
  const [purgingHost, setPurgingHost] = useState<string | null>(null);
  const [dnsCheckResult, setDnsCheckResult] = useState<{
    hostname: string;
    cnameRecords: string[];
    txtRecords: string[];
    verified: boolean;
  } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [pendingDeleteHost, setPendingDeleteHost] = useState<string | null>(null);

  useEffect(() => {
    if (platformRootDomains.length > 0 && !platformRootDomains.includes(selectedRootDomain)) {
      setSelectedRootDomain(platformRootDomains[0]);
    }
  }, [platformRootDomains, selectedRootDomain]);

  const normalizedSubLabel = subdomainLabel
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '')
    .replace(/^-+|-+$/g, '')
    .slice(0, 63);

  const computedHostname =
    domainType === 'system_subdomain'
      ? normalizedSubLabel
        ? `${normalizedSubLabel}.${selectedRootDomain}`
        : ''
      : sanitizeHostnameId(customHostname);

  const handleCopy = async (id: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1500);
    } catch {
      // Clipboard blocked
    }
  };

  const handleSubmitDomain = async (e: FormEvent) => {
    e.preventDefault();
    if (!computedHostname || !computedHostname.includes('.')) {
      onToast(
        'err',
        t(
          'Masukkan subdomain atau custom domain yang valid terlebih dahulu.',
          'Please enter a valid subdomain or custom domain first.'
        )
      );
      return;
    }
    if (institutionName.trim().length < 2) {
      onToast(
        'err',
        t('Nama institusi minimal 2 karakter.', 'Institution name must be at least 2 characters.')
      );
      return;
    }

    setSaving(true);
    try {
      const autoSlug =
        tenantSlug.trim() ||
        (domainType === 'system_subdomain'
          ? normalizedSubLabel
          : computedHostname.split('.')[0]) ||
        'campus';

      const savedHost = await saveTenantDomainRecord({
        hostname: computedHostname,
        domainType,
        rootDomain: domainType === 'system_subdomain' ? selectedRootDomain : undefined,
        subdomainLabel: domainType === 'system_subdomain' ? normalizedSubLabel : undefined,
        tenantSlug: autoSlug,
        presetId,
        institutionName,
        deployMode,
        verificationStatus: domainType === 'system_subdomain' ? 'active' : 'pending_dns',
        verificationToken,
        ownerEmail: actorEmail,
      });

      await purgeTenantEdgeCache(savedHost).catch(() => {});
      await writeAuditLog({
        actorEmail,
        actorRole: 'admin',
        action: 'register_tenant_domain',
        targetCollection: 'tenant_domains',
        targetId: savedHost,
        summary: `Registered ${domainType} ${savedHost} (${presetId}, ${deployMode})`,
      });
      await refreshTenantResolution();

      onToast(
        'ok',
        domainType === 'system_subdomain'
          ? t(
              `Subdomain "${savedHost}" aktif dan siap diarahkan oleh Cloudflare Worker.`,
              `Subdomain "${savedHost}" is active for Cloudflare Worker routing.`
            )
          : t(
              `Domain kustom "${savedHost}" disimpan. Tambahkan CNAME/TXT lalu klik Verifikasi DNS.`,
              `Custom domain "${savedHost}" saved. Add CNAME/TXT records and run Verify DNS.`
            )
      );

      setSubdomainLabel('');
      setCustomHostname('');
      setInstitutionName('');
      setTenantSlug('');
      setVerificationToken(generateVerifyToken());
    } catch (err) {
      onToast(
        'err',
        err instanceof Error ? err.message : t('Gagal menyimpan domain tenant.', 'Failed to save tenant domain.')
      );
    } finally {
      setSaving(false);
    }
  };

  const handleVerifyDns = async (record: TenantDomainRecord) => {
    setCheckingHost(record.hostname);
    try {
      const check = await checkCustomDomainDns(record.hostname, record.verificationToken);
      setDnsCheckResult({
        hostname: record.hostname,
        cnameRecords: check.cnameRecords,
        txtRecords: check.txtRecords,
        verified: check.verified,
      });

      if (check.verified && record.verificationStatus !== 'active') {
        await saveTenantDomainRecord({
          hostname: record.hostname,
          domainType: record.domainType,
          rootDomain: record.rootDomain,
          subdomainLabel: record.subdomainLabel,
          tenantSlug: record.tenantSlug,
          presetId: record.presetId,
          institutionName: record.institutionName,
          deployMode: record.deployMode,
          verificationStatus: 'active',
          verificationToken: record.verificationToken,
          ownerEmail: record.ownerEmail || actorEmail,
        });
        await purgeTenantEdgeCache(record.hostname).catch(() => {});
        onToast(
          'ok',
          t(
            `DNS ${record.hostname} terverifikasi dan status domain diaktifkan.`,
            `DNS verified for ${record.hostname}; domain marked active.`
          )
        );
      } else if (check.verified) {
        onToast('ok', t(`DNS ${record.hostname} valid.`, `DNS records valid for ${record.hostname}.`));
      } else {
        onToast(
          'err',
          t(
            `Catatan CNAME/TXT belum terdeteksi di Cloudflare DoH untuk ${record.hostname}.`,
            `CNAME/TXT records not yet detected via Cloudflare DoH for ${record.hostname}.`
          )
        );
      }
    } catch (err) {
      onToast(
        'err',
        err instanceof Error ? err.message : t('Pemeriksaan DNS gagal.', 'DNS check failed.')
      );
    } finally {
      setCheckingHost(null);
    }
  };

  const handleToggleActive = async (record: TenantDomainRecord) => {
    const nextStatus = record.verificationStatus === 'active' ? 'pending_dns' : 'active';
    try {
      await saveTenantDomainRecord({
        hostname: record.hostname,
        domainType: record.domainType,
        rootDomain: record.rootDomain,
        subdomainLabel: record.subdomainLabel,
        tenantSlug: record.tenantSlug,
        presetId: record.presetId,
        institutionName: record.institutionName,
        deployMode: record.deployMode,
        verificationStatus: nextStatus,
        verificationToken: record.verificationToken,
        ownerEmail: record.ownerEmail || actorEmail,
      });
      await purgeTenantEdgeCache(record.hostname).catch(() => {});
      onToast(
        'ok',
        t(
          `Status ${record.hostname} diubah ke ${nextStatus}.`,
          `Updated ${record.hostname} status to ${nextStatus}.`
        )
      );
    } catch (err) {
      onToast('err', err instanceof Error ? err.message : t('Gagal memperbarui status.', 'Failed to update status.'));
    }
  };

  const handlePurgeKv = async (hostname: string) => {
    setPurgingHost(hostname);
    try {
      const res = await purgeTenantEdgeCache(hostname);
      onToast(
        'ok',
        res.kvPurged
          ? t(`Cache Cloudflare KV untuk ${hostname} dibersihkan.`, `Cloudflare KV cache purged for ${hostname}.`)
          : t(`Permintaan purge untuk ${hostname} diproses (KV lokal tidak terpasang).`, `Purge processed for ${hostname} (local KV not bound).`)
      );
    } catch (err) {
      onToast('err', err instanceof Error ? err.message : t('Gagal membersihkan cache KV.', 'Failed to purge KV cache.'));
    } finally {
      setPurgingHost(null);
    }
  };

  const inputClass =
    'w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[var(--school-primary,#4F46E5)]';

  return (
    <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-wider text-[var(--school-accent,#0284C7)] font-semibold">
            Cloudflare Workers · Multi-Tenant Hostname Router
          </p>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white mt-0.5 flex items-center gap-2">
            <Globe className="w-5 h-5 text-[var(--school-primary,#4F46E5)]" aria-hidden="true" />
            {t(
              'Manajemen Subdomain SaaS & Domain Kustom Institusi',
              'Multi-Root SaaS Subdomains & Custom Domains'
            )}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {t(
              'Sekolah dapat memilih salah satu domain induk sistem dan menentukan subdomain sendiri, atau menghubungkan domain pribadi via CNAME.',
              'Institutions can pick from multiple built-in root domains with their preferred subdomain, or bind a custom school domain via CNAME.'
            )}
          </p>
        </div>
        <div className="text-right font-mono text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
          <p>{t('CNAME Target SaaS:', 'SaaS CNAME Target:')}</p>
          <p className="font-semibold text-slate-900 dark:text-slate-100">{saasTargetCname}</p>
        </div>
      </div>

      {/* Mode Switcher: System Subdomain vs Custom Domain */}
      <form onSubmit={handleSubmitDomain} className="space-y-4">
        <div
          role="group"
          aria-label={t('Jenis Domain Tenant', 'Tenant Domain Type')}
          className="inline-flex items-center rounded-lg bg-slate-100 dark:bg-slate-800 p-1 border border-slate-200 dark:border-slate-700"
        >
          <button
            type="button"
            onClick={() => setDomainType('system_subdomain')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              domainType === 'system_subdomain'
                ? 'bg-white dark:bg-slate-900 text-[var(--school-primary,#4F46E5)] shadow-xs'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            {t('Subdomain Sistem (Multi-Root)', 'System Subdomain (Multi-Root)')}
          </button>
          <button
            type="button"
            onClick={() => setDomainType('custom_domain')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              domainType === 'custom_domain'
                ? 'bg-white dark:bg-slate-900 text-[var(--school-primary,#4F46E5)] shadow-xs'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            {t('Custom Domain Sekolah (CNAME)', 'Custom Institution Domain (CNAME)')}
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
          {domainType === 'system_subdomain' ? (
            <>
              <div className="lg:col-span-4 space-y-1">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {t('Subdomain Sekolah', 'School Subdomain')}
                </label>
                <input
                  type="text"
                  required
                  value={subdomainLabel}
                  onChange={(e) => setSubdomainLabel(e.target.value)}
                  placeholder="sman1-bandung"
                  className={`${inputClass} font-mono`}
                />
              </div>
              <div className="lg:col-span-4 space-y-1">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {t('Pilih Domain Induk Bawaan', 'Select Built-in Root Domain')}
                </label>
                <select
                  value={selectedRootDomain}
                  onChange={(e) => setSelectedRootDomain(e.target.value)}
                  className={`${inputClass} font-mono`}
                >
                  {platformRootDomains.map((rd) => (
                    <option key={rd} value={rd}>
                      .{rd}
                    </option>
                  ))}
                </select>
              </div>
            </>
          ) : (
            <div className="lg:col-span-8 space-y-1">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t('Nama Domain Kustom Lengkap (FQDN)', 'Custom Domain Hostname (FQDN)')}
              </label>
              <input
                type="text"
                required
                value={customHostname}
                onChange={(e) => setCustomHostname(e.target.value)}
                placeholder="portal.smaharapan.sch.id"
                className={`${inputClass} font-mono`}
              />
            </div>
          )}

          <div className="lg:col-span-4 space-y-1">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              {t('Nama Institusi / Tenant', 'Institution Name')}
            </label>
            <input
              type="text"
              required
              value={institutionName}
              onChange={(e) => setInstitutionName(e.target.value)}
              placeholder={t('SMA Harapan Nusantara', 'Global Horizon Academy')}
              className={inputClass}
            />
          </div>

          <div className="lg:col-span-3 space-y-1">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              {t('Tenant Slug (Opsional)', 'Tenant Slug (Optional)')}
            </label>
            <input
              type="text"
              value={tenantSlug}
              onChange={(e) => setTenantSlug(e.target.value)}
              placeholder={normalizedSubLabel || 'campus-slug'}
              className={`${inputClass} font-mono`}
            />
          </div>

          <div className="lg:col-span-3 space-y-1">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              {t('Blueprint Jenjang', 'Template Preset')}
            </label>
            <select
              value={presetId}
              onChange={(e) =>
                setPresetId(e.target.value as 'k12' | 'university' | 'preschool')
              }
              className={inputClass}
            >
              <option value="k12">K-12 · Global Academy</option>
              <option value="university">University / Higher Ed</option>
              <option value="preschool">Early Ed / Preschool</option>
            </select>
          </div>

          <div className="lg:col-span-3 space-y-1">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              {t('Mode Deployment', 'Deployment Mode')}
            </label>
            <select
              value={deployMode}
              onChange={(e) => setDeployMode(e.target.value as 'saas' | 'self_hosted')}
              className={inputClass}
            >
              <option value="saas">SaaS Cloud (Multi-Tenant)</option>
              <option value="self_hosted">Self-Hosted Single Campus</option>
            </select>
          </div>

          <div className="lg:col-span-3">
            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 px-4 bg-[var(--school-primary,#4F46E5)] text-white text-xs font-semibold rounded-lg hover:opacity-95 disabled:opacity-50 cursor-pointer"
            >
              {saving
                ? t('Menyimpan...', 'Saving...')
                : domainType === 'system_subdomain'
                  ? t('Aktifkan Subdomain', 'Activate Subdomain')
                  : t('Daftarkan Custom Domain', 'Register Custom Domain')}
            </button>
          </div>
        </div>

        {/* Live URL Preview */}
        {computedHostname && (
          <div className="px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-lg text-xs flex flex-wrap items-center justify-between gap-2">
            <span className="text-slate-600 dark:text-slate-300">
              {t('Pratinjau Alamat Aktif:', 'Resolved Origin Preview:')}{' '}
              <code className="font-mono font-semibold text-[var(--school-primary,#4F46E5)]">
                https://{computedHostname}
              </code>
            </span>
            <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
              {domainType === 'system_subdomain' ? 'instant-active' : 'requires CNAME / TXT'}
            </span>
          </div>
        )}

        {/* Deterministic DNS Setup Instructions for Custom Domains */}
        {domainType === 'custom_domain' && (
          <div className="p-4 bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 rounded-lg space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <p className="font-semibold text-slate-900 dark:text-slate-100">
                {t('Pengaturan DNS Cloudflare untuk Custom Domain', 'Cloudflare DNS Setup for Custom Domain')}
              </p>
              <button
                type="button"
                onClick={() => setVerificationToken(generateVerifyToken())}
                className="font-mono text-[11px] text-[var(--school-primary,#4F46E5)] hover:underline cursor-pointer"
              >
                {t('Buat Token Baru', 'Regenerate Token')}
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse font-mono text-[11px]">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400">
                    <th className="py-1.5 pr-3">Type</th>
                    <th className="py-1.5 pr-3">Host / Name</th>
                    <th className="py-1.5 pr-3">Target / Value</th>
                    <th className="py-1.5 text-right">Copy</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  <tr>
                    <td className="py-2 pr-3 font-semibold">CNAME</td>
                    <td className="py-2 pr-3">{computedHostname || 'portal.domain-sekolah.sch.id'}</td>
                    <td className="py-2 pr-3 text-[var(--school-primary,#4F46E5)]">{saasTargetCname}</td>
                    <td className="py-2 text-right">
                      <button
                        type="button"
                        onClick={() => void handleCopy('cname', saasTargetCname)}
                        className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 hover:text-slate-900 cursor-pointer"
                      >
                        {copiedId === 'cname' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      </button>
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 pr-3 font-semibold">TXT</td>
                    <td className="py-2 pr-3">
                      _wiyatax-verify.{computedHostname || 'portal.domain-sekolah.sch.id'}
                    </td>
                    <td className="py-2 pr-3 text-[var(--school-primary,#4F46E5)]">
                      wiyatax-verify={verificationToken}
                    </td>
                    <td className="py-2 text-right">
                      <button
                        type="button"
                        onClick={() => void handleCopy('txt', `wiyatax-verify=${verificationToken}`)}
                        className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 hover:text-slate-900 cursor-pointer"
                      >
                        {copiedId === 'txt' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      </button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}
      </form>

      {/* Live DNS Check Output */}
      {dnsCheckResult && (
        <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-lg text-xs space-y-1 font-mono">
          <p className="font-semibold text-slate-900 dark:text-slate-100">
            Cloudflare DoH Lookup · {dnsCheckResult.hostname} ·{' '}
            {dnsCheckResult.verified ? 'VERIFIED' : 'PENDING'}
          </p>
          <p className="text-[11px] text-slate-600 dark:text-slate-300">
            CNAME: {dnsCheckResult.cnameRecords.length > 0 ? dnsCheckResult.cnameRecords.join(', ') : '(none)'}
          </p>
          <p className="text-[11px] text-slate-600 dark:text-slate-300">
            TXT: {dnsCheckResult.txtRecords.length > 0 ? dnsCheckResult.txtRecords.join(', ') : '(none)'}
          </p>
        </div>
      )}

      {/* Registered Tenant Domains Table */}
      <div className="overflow-x-auto border-t border-slate-200 dark:border-slate-800 pt-4">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 uppercase tracking-wider text-[11px]">
              <th className="py-2 pr-3">{t('Hostname & Institusi', 'Hostname & Institution')}</th>
              <th className="py-2 pr-3">{t('Tipe', 'Type')}</th>
              <th className="py-2 pr-3">{t('Konfigurasi', 'Preset & Mode')}</th>
              <th className="py-2 pr-3">Status</th>
              <th className="py-2 text-right">{t('Aksi', 'Actions')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {tenantDomains.map((row) => (
              <tr key={row.id}>
                <td className="py-2.5 pr-3">
                  <p className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                    {row.hostname}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {row.institutionName} · slug: <code className="font-mono">{row.tenantSlug}</code>
                  </p>
                </td>
                <td className="py-2.5 pr-3 font-mono text-[11px] text-slate-700 dark:text-slate-300">
                  {row.domainType === 'system_subdomain' ? 'subdomain' : 'custom_cname'}
                </td>
                <td className="py-2.5 pr-3 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                  {row.presetId} · {row.deployMode}
                </td>
                <td className="py-2.5 pr-3 font-mono text-[11px]">
                  <span
                    className={
                      row.verificationStatus === 'active'
                        ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                        : 'text-amber-700 dark:text-amber-400 font-semibold'
                    }
                  >
                    {row.verificationStatus}
                  </span>
                </td>
                <td className="py-2.5 text-right whitespace-nowrap space-x-2">
                  {row.domainType === 'custom_domain' && (
                    <button
                      type="button"
                      disabled={checkingHost === row.hostname}
                      onClick={() => void handleVerifyDns(row)}
                      className="inline-flex items-center gap-1 px-2 py-1 border border-slate-300 dark:border-slate-700 rounded text-[11px] font-medium text-slate-800 dark:text-slate-200 hover:border-[var(--school-primary,#4F46E5)] cursor-pointer"
                    >
                      <ShieldCheck className="w-3 h-3" />
                      {checkingHost === row.hostname ? '...' : t('Cek DNS', 'Verify DNS')}
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={purgingHost === row.hostname}
                    onClick={() => void handlePurgeKv(row.hostname)}
                    className="inline-flex items-center gap-1 px-2 py-1 border border-slate-300 dark:border-slate-700 rounded text-[11px] font-medium text-slate-800 dark:text-slate-200 hover:border-[var(--school-accent,#0284C7)] cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    {purgingHost === row.hostname ? '...' : 'Purge KV'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleToggleActive(row)}
                    className="px-2 py-1 border border-slate-300 dark:border-slate-700 rounded text-[11px] font-medium text-slate-800 dark:text-slate-200 cursor-pointer"
                  >
                    {row.verificationStatus === 'active' ? 'Pause' : 'Activate'}
                  </button>
                  {pendingDeleteHost === row.hostname ? (
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteTenantDomainRecord(row.hostname);
                        await purgeTenantEdgeCache(row.hostname).catch(() => {});
                        setPendingDeleteHost(null);
                        onToast('ok', t(`Domain ${row.hostname} dihapus.`, `Removed ${row.hostname}.`));
                      }}
                      className="px-2 py-1 bg-red-700 text-white rounded text-[11px] font-semibold cursor-pointer"
                    >
                      {t('Konfirmasi', 'Confirm')}
                    </button>
                  ) : (
                    <button
                      type="button"
                      aria-label={`Delete ${row.hostname}`}
                      onClick={() => setPendingDeleteHost(row.hostname)}
                      className="p-1 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 rounded cursor-pointer align-middle"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {tenantDomains.length === 0 && (
              <tr>
                <td colSpan={5} className="py-6 text-center text-slate-500 dark:text-slate-400">
                  {t(
                    'Belum ada subdomain atau custom domain terdaftar. Tambahkan domain pertama di atas.',
                    'No tenant domains registered yet. Add your first subdomain or custom domain above.'
                  )}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

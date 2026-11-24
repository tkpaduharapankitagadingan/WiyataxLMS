import { Cloud, Eye, Lock, MapPin, MessageCircle, Server, UserCheck } from 'lucide-react';
import type { FeatureFlagsConfig, RouteView, SiteSettings, SiteStats, UserRole } from '../types.ts';
import { SCHOOL_ASSETS } from '../data/seedData.ts';
import { ResilientImage } from './ResilientImage.tsx';
import { useDemo } from '../contexts/DemoContext.tsx';

interface FooterProps {
  settings: SiteSettings;
  featureFlags: FeatureFlagsConfig;
  isAdminLoggedIn: boolean;
  userRole?: UserRole | null;
  siteStats?: SiteStats;
  onNavigate: (view: RouteView) => void;
}

export function Footer({
  settings,
  featureFlags,
  isAdminLoggedIn,
  userRole,
  siteStats,
  onNavigate,
}: FooterProps) {
  const { lang, t, deployMode, tenant } = useDemo();
  const cleanWa = settings.whatsappNumber.replace(/[^0-9]/g, '');

  return (
    <footer className="no-print bg-slate-100 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 mt-20 transition-colors">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-10 border-b border-slate-200 dark:border-slate-800">
          {/* Institutional / Tenant Identity */}
          <div className="md:col-span-5 space-y-4">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-1.5 shrink-0 flex items-center justify-center">
                <ResilientImage
                  src={SCHOOL_ASSETS.crest}
                  alt={`${settings.schoolName} Logo`}
                  className="w-full h-full object-contain"
                />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white leading-snug">
                  {settings.schoolName}
                </h2>
                <p className="font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums mt-0.5">
                  ID {settings.npsn} · {settings.accreditation}
                </p>
              </div>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-md">
              {settings.address}.{' '}
              {t(
                'Ditenagai platform white-label WiyataxLMS untuk portal akademik, kelas virtual, OPAC perpustakaan, admisi online, dan Open API.',
                'Powered by WiyataxLMS white-label architecture for virtual classrooms, library OPAC, online admissions, and Open REST APIs.'
              )}
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-1 text-xs font-medium">
              <a
                href={settings.mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-[var(--school-primary,#4F46E5)] dark:text-indigo-400 hover:underline"
              >
                <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                {t('Peta Lokasi Kampus', 'Campus Map')}
              </a>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                ·
              </span>
              <a
                href={`https://wa.me/${cleanWa}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-[var(--school-primary,#4F46E5)] dark:text-indigo-400 hover:underline"
              >
                <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                {t('Kontak WhatsApp', 'WhatsApp Desk')}
              </a>
            </div>
          </div>

          {/* Navigation Column */}
          <div className="md:col-span-3 space-y-3">
            <h3 className="text-xs uppercase tracking-widest font-sans font-semibold text-slate-500 dark:text-slate-400">
              {t('Modul Portal', 'Portal Modules')}
            </h3>
            <ul className="space-y-2 text-sm">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('home')}
                  className="text-slate-800 dark:text-slate-200 hover:text-[var(--school-primary,#4F46E5)] dark:hover:text-indigo-400 transition-colors cursor-pointer"
                >
                  {t('Beranda Institusi', 'Campus Home')}
                </button>
              </li>
              {featureFlags.virtualClass && (
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate('class')}
                    className="text-slate-800 dark:text-slate-200 hover:text-[var(--school-primary,#4F46E5)] dark:hover:text-indigo-400 transition-colors cursor-pointer"
                  >
                    {t('Virtual Class (/class)', 'Virtual Class (/class)')}
                  </button>
                </li>
              )}
              {featureFlags.multiRoleChat && (
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate('chat')}
                    className="text-slate-800 dark:text-slate-200 hover:text-[var(--school-primary,#4F46E5)] dark:hover:text-indigo-400 transition-colors cursor-pointer"
                  >
                    {t('Chat Lintas Peran (/chat)', 'Multi-Role Chat (/chat)')}
                  </button>
                </li>
              )}
              {(featureFlags.studentBlog || featureFlags.creatorPages) && (
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate('creator')}
                    className="text-slate-800 dark:text-slate-200 hover:text-[var(--school-primary,#4F46E5)] dark:hover:text-indigo-400 transition-colors cursor-pointer"
                  >
                    {t('Karya & Blog Siswa (/u)', 'Student Blogs (/u)')}
                  </button>
                </li>
              )}
              {featureFlags.openDirectory && (
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate('directory')}
                    className="text-slate-800 dark:text-slate-200 hover:text-[var(--school-primary,#4F46E5)] dark:hover:text-indigo-400 transition-colors cursor-pointer"
                  >
                    {t('Direktori Terbuka (/direktori)', 'Open Directory')}
                  </button>
                </li>
              )}
              {featureFlags.opacLibrary && (
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate('opac')}
                    className="text-slate-800 dark:text-slate-200 hover:text-[var(--school-primary,#4F46E5)] dark:hover:text-indigo-400 transition-colors cursor-pointer"
                  >
                    {t('Katalog OPAC Buku (/opac)', 'OPAC Library (/opac)')}
                  </button>
                </li>
              )}
              {featureFlags.journalRepo && (
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate('journal')}
                    className="text-slate-800 dark:text-slate-200 hover:text-[var(--school-primary,#4F46E5)] dark:hover:text-indigo-400 transition-colors cursor-pointer"
                  >
                    {t('Home Jurnal OJS & Skripsi (/jurnal)', 'Journals & Thesis Repo')}
                  </button>
                </li>
              )}
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('calendar')}
                  className="text-slate-800 dark:text-slate-200 hover:text-[var(--school-primary,#4F46E5)] dark:hover:text-indigo-400 transition-colors cursor-pointer"
                >
                  {t('Kalender & Dokumen Unduhan', 'Calendar & Downloads')}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('help')}
                  className="text-slate-800 dark:text-slate-200 hover:text-[var(--school-primary,#4F46E5)] dark:hover:text-indigo-400 transition-colors cursor-pointer"
                >
                  {t('Pusat Bantuan & AI FAQ', 'Help Center & AI FAQ')}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('docs')}
                  className="text-slate-800 dark:text-slate-200 hover:text-[var(--school-primary,#4F46E5)] dark:hover:text-indigo-400 transition-colors cursor-pointer"
                >
                  {t('Dokumentasi API & Dev (/docs)', 'Open API & Docs (/docs)')}
                </button>
              </li>
            </ul>
          </div>

          {/* Operational Hours, Deployment Architecture & Portals */}
          <div className="md:col-span-4 space-y-3">
            <h3 className="text-xs uppercase tracking-widest font-sans font-semibold text-slate-500 dark:text-slate-400">
              {t('Arsitektur & Akses', 'Architecture & Access')}
            </h3>
            <dl className="space-y-2 text-sm">
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">
                  {t('Mode Deployment Aktif', 'Active Deployment Mode')}
                </dt>
                <dd className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100 inline-flex items-center gap-1.5 mt-0.5">
                  {deployMode === 'saas' ? (
                    <>
                      <Cloud className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                      SaaS Multi-Tenant ({tenant.subdomain})
                    </>
                  ) : (
                    <>
                      <Server className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                      Self-Hosted Node / Vercel Instance
                    </>
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">
                  {t('Jam Layanan Sekretariat', 'Office Hours')}
                </dt>
                <dd className="font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                  {settings.operatingHours}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">
                  {t('Surel Resmi', 'Official Email')}
                </dt>
                <dd className="font-medium text-slate-900 dark:text-slate-100 break-all">
                  <a
                    href={`mailto:${settings.email}`}
                    className="hover:text-[var(--school-primary,#4F46E5)] dark:hover:text-indigo-400 hover:underline transition-colors"
                  >
                    {settings.email}
                  </a>
                </dd>
              </div>
              {siteStats && (
                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <Eye className="w-3.5 h-3.5 text-[var(--school-accent,#0284C7)]" aria-hidden="true" />
                    {t('Statistik Kunjungan Demo', 'Portal Visit Metrics')}
                  </dt>
                  <dd className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
                    {siteStats.totalVisits.toLocaleString(lang === 'en' ? 'en-US' : 'id-ID')}{' '}
                    {t('total', 'total')} ·{' '}
                    {siteStats.todayVisits.toLocaleString(lang === 'en' ? 'en-US' : 'id-ID')}{' '}
                    {t('hari ini', 'today')}
                  </dd>
                </div>
              )}
            </dl>
            <div className="pt-2 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onNavigate('portal')}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg hover:border-[var(--school-primary,#4F46E5)] transition-colors cursor-pointer"
              >
                <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                {t('Portal Siswa & Wali', 'Student Portal')}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('admin')}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg hover:border-[var(--school-primary,#4F46E5)] transition-colors cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                {isAdminLoggedIn && (userRole === 'admin' || userRole === 'teacher' || userRole === 'staff')
                  ? 'CMS Studio'
                  : t('Portal Admin / Guru', 'Admin CMS')}
              </button>
            </div>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <p>
            &copy; {new Date().getFullYear()} {settings.schoolName}.{' '}
            {t('Seluruh hak cipta dilindungi.', 'All rights reserved.')}
          </p>
          <p>
            WiyataxLMS White-Label Template ·{' '}
            {deployMode === 'saas' ? 'Multi-Tenant SaaS Cloud Ready' : 'Self-Hosted Ready'}
          </p>
        </div>
      </div>
    </footer>
  );
}

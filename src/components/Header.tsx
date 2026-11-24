import { useState } from 'react';
import type { User } from 'firebase/auth';
import { Lock, Menu, MessageCircle, UserCheck, X } from 'lucide-react';
import type { FeatureFlagsConfig, RouteView, SiteSettings } from '../types.ts';
import { PWAInstallButton } from './PWAInstallButton.tsx';
import { NotificationBell } from './NotificationBell.tsx';
import { useDemo } from '../contexts/DemoContext.tsx';

interface HeaderProps {
  currentView: RouteView;
  settings: SiteSettings;
  featureFlags: FeatureFlagsConfig;
  user?: User | null;
  onNavigate: (
    view: RouteView,
    opts?: { courseId?: string; creatorUsername?: string; creatorArticleSlug?: string }
  ) => void;
}

export function Header({
  currentView,
  settings,
  featureFlags,
  user,
  onNavigate,
}: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { t } = useDemo();

  const navItems: { id: RouteView; label: string }[] = [
    { id: 'home', label: t('Beranda', 'Home') },
    { id: 'profile', label: t('Profil', 'Profile') },
    ...(featureFlags.virtualClass ? [{ id: 'class' as RouteView, label: t('Kelas', 'Class') }] : []),
    { id: 'news', label: t('Berita & Blog', 'News & Blog') },
    ...(featureFlags.opacLibrary
      ? [{ id: 'opac' as RouteView, label: t('OPAC', 'OPAC') }]
      : featureFlags.openDirectory
        ? [{ id: 'directory' as RouteView, label: t('Direktori', 'Directory') }]
        : [{ id: 'help' as RouteView, label: t('Bantuan', 'Help') }]),
    { id: 'portal', label: t('Portal', 'Portal') },
  ];

  const handleSelect = (view: RouteView) => {
    setMobileOpen(false);
    onNavigate(view);
  };

  return (
    <header className="no-print sticky top-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm border-b border-slate-200 dark:border-slate-800 transition-colors">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        {/* Zone 1: White-Label Wordmark + WiyataxLMS Logo */}
        <button
          type="button"
          onClick={() => handleSelect('home')}
          className="inline-flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--school-primary,#4F46E5)]"
        >
          <img
            src="/wiyatax-logo.svg"
            alt="WiyataxLMS Logo"
            className="w-8 h-8 sm:w-9 sm:h-9 object-contain shrink-0"
          />
          <span className="flex flex-col">
            <span className="font-display text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-none truncate max-w-[180px] sm:max-w-[220px]">
              {settings.schoolName}
            </span>
            <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 tracking-wide mt-0.5">
              Powered by WiyataxLMS
            </span>
          </span>
        </button>

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          aria-label={t('Navigasi Utama', 'Main Navigation')}
          className="hidden lg:flex items-center gap-5 text-sm font-medium"
        >
          {navItems.map((item) => {
            const isActive = currentView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`py-1 whitespace-nowrap shrink-0 transition-colors duration-150 border-b-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--school-primary,#4F46E5)] ${
                  isActive
                    ? 'text-[var(--school-primary,#4F46E5)] border-[var(--school-primary,#4F46E5)] font-semibold'
                    : 'text-slate-600 dark:text-slate-300 border-transparent hover:text-slate-950 dark:hover:text-white hover:border-slate-300 dark:hover:border-slate-600'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Notification Bell + PWA Install + Primary CTA */}
        <div className="flex items-center gap-2 shrink-0">
          <NotificationBell userEmail={user?.email} onNavigate={onNavigate} />
          <PWAInstallButton variant="header" />
          <button
            type="button"
            onClick={() => handleSelect('ppdb')}
            className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-xs font-semibold text-white bg-[var(--school-primary,#4F46E5)] rounded-lg hover:opacity-95 transition-opacity duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--school-primary,#4F46E5)]"
          >
            {t('Pendaftaran', 'Admissions')}
          </button>
          <button
            type="button"
            aria-label={
              mobileOpen
                ? t('Tutup menu navigasi', 'Close navigation menu')
                : t('Buka menu navigasi', 'Open navigation menu')
            }
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-4 space-y-1.5">
          {[
            ...navItems,
            ...(featureFlags.multiRoleChat ? [{ id: 'chat' as RouteView, label: t('Chat Multi-Peran', 'Multi-Role Chat') }] : []),
            ...(featureFlags.creatorPages ? [{ id: 'creator' as RouteView, label: t('Karya Siswa (/u)', 'Student Blogs (/u)') }] : []),
            ...(featureFlags.openDirectory ? [{ id: 'directory' as RouteView, label: t('Direktori Terbuka', 'Open Directory') }] : []),
            ...(featureFlags.journalRepo ? [{ id: 'journal' as RouteView, label: t('Jurnal & Repositori', 'Journals & Repo') }] : []),
            { id: 'calendar' as RouteView, label: t('Kalender Akademik', 'Calendar') },
            { id: 'help' as RouteView, label: t('Pusat Bantuan', 'Help Center') },
          ].map((item) => {
            const isActive = currentView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-semibold'
                    : 'text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {item.label}
              </button>
            );
          })}

          {featureFlags.multiRoleChat && (
            <button
              type="button"
              onClick={() => handleSelect('chat')}
              className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium inline-flex items-center gap-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <MessageCircle className="w-4 h-4" aria-hidden="true" />
              {t('Ruang Chat Lintas Peran', 'Multi-Role Chat')}
            </button>
          )}

          <button
            type="button"
            onClick={() => handleSelect('portal')}
            className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium inline-flex items-center gap-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <UserCheck className="w-4 h-4" aria-hidden="true" />
            {t('Rapor & Portal Siswa / Wali', 'Student & Guardian Portal')}
          </button>

          <button
            type="button"
            onClick={() => handleSelect('admin')}
            className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium inline-flex items-center gap-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Lock className="w-4 h-4" aria-hidden="true" />
            {t('Admin CMS & Theme Studio', 'Admin CMS & Theme Studio')}
          </button>

          <div className="pt-2 space-y-2">
            <button
              type="button"
              onClick={() => handleSelect('ppdb')}
              className="w-full py-3 px-4 bg-[var(--school-primary,#4F46E5)] text-white text-sm font-semibold rounded-lg hover:opacity-95 transition-opacity cursor-pointer"
            >
              {t('Pendaftaran Online', 'Online Admissions')}
            </button>
            <PWAInstallButton variant="mobile" onActionComplete={() => setMobileOpen(false)} />
          </div>
        </div>
      )}
    </header>
  );
}

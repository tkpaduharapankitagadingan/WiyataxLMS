import { useState } from 'react';
import { Lock, Menu, UserCheck, X } from 'lucide-react';
import type { RouteView, SiteSettings } from '../types.ts';
import { PWAInstallButton } from './PWAInstallButton.tsx';
import { useDemo } from '../contexts/DemoContext.tsx';

interface HeaderProps {
  currentView: RouteView;
  settings: SiteSettings;
  onNavigate: (view: RouteView) => void;
}

export function Header({ currentView, settings, onNavigate }: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { t } = useDemo();

  const navItems: { id: RouteView; label: string }[] = [
    { id: 'home', label: t('Beranda', 'Home') },
    { id: 'profile', label: t('Profil', 'Profile') },
    { id: 'news', label: t('Berita & Blog', 'News & Blog') },
    { id: 'calendar', label: t('Kalender', 'Calendar') },
    { id: 'help', label: t('Bantuan', 'Help') },
    { id: 'portal', label: t('Portal Siswa', 'Portal') },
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
            <span className="font-display text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-none truncate max-w-[190px] sm:max-w-[230px]">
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

        {/* Zone 3: PWA Install + Primary CTA (and compact mobile menu button) */}
        <div className="flex items-center gap-2.5 shrink-0">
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
          {navItems.map((item) => {
            const isActive = currentView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`w-full text-left px-3 py-3 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-semibold'
                    : 'text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {item.label}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => handleSelect('portal')}
            className={`w-full text-left px-3 py-3 rounded-lg text-sm font-medium inline-flex items-center gap-2 transition-colors cursor-pointer ${
              currentView === 'portal'
                ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-semibold'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <UserCheck className="w-4 h-4" aria-hidden="true" />
            {t('Rapor & Portal Siswa / Wali', 'Student & Guardian Portal')}
          </button>

          <button
            type="button"
            onClick={() => handleSelect('admin')}
            className={`w-full text-left px-3 py-3 rounded-lg text-sm font-medium inline-flex items-center gap-2 transition-colors cursor-pointer ${
              currentView === 'admin'
                ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-semibold'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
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

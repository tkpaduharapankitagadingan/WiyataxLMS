import { useState } from 'react';
import {
  Building2,
  ChevronRight,
  Cloud,
  Compass,
  Globe,
  Layers,
  Moon,
  Palette,
  RotateCcw,
  Server,
  Sun,
  X,
} from 'lucide-react';
import type { RouteView } from '../types.ts';
import {
  DEMO_TOUR_STEPS,
  TENANT_BLUEPRINTS,
  type TenantId,
  useDemo,
} from '../contexts/DemoContext.tsx';
import { THEME_PRESETS, type ThemePresetId } from '../utils/themeEngine.ts';

interface DemoCommandBarProps {
  currentView: RouteView;
  onNavigate: (view: RouteView) => void;
}

export function DemoCommandBar({ currentView, onNavigate }: DemoCommandBarProps) {
  const {
    lang,
    setLang,
    t,
    deployMode,
    setDeployMode,
    tenantId,
    setTenantId,
    tenant,
    themePresetId,
    setThemePresetId,
    isDark,
    toggleDark,
    tourOpen,
    setTourOpen,
    activeTourIndex,
    setActiveTourIndex,
    hasCustomPresetOverride,
    resetPresetToCms,
    resolvedTenantDomain,
    isDemoHost,
  } = useDemo();

  const [collapsedBar, setCollapsedBar] = useState(false);

  // On bound production custom/SaaS school hostnames, keep public UI clean (hide demo simulator bar)
  if (resolvedTenantDomain && !isDemoHost) {
    return (
      <div className="no-print bg-slate-900 dark:bg-slate-950 text-slate-200 border-b border-slate-800 text-xs">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-1.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 font-mono text-[11px] text-slate-300 truncate">
            <span className="font-semibold text-white">{resolvedTenantDomain.institutionName}</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className="text-slate-400">{resolvedTenantDomain.hostname}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleDark}
              aria-label={isDark ? t('Aktifkan Mode Terang', 'Enable Light Mode') : t('Aktifkan Mode Gelap', 'Enable Dark Mode')}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-200 hover:text-white cursor-pointer"
            >
              {isDark ? <Sun className="w-3 h-3 text-amber-300" /> : <Moon className="w-3 h-3 text-sky-300" />}
              <span className="text-[11px]">{isDark ? 'Light' : 'Dark'}</span>
            </button>
            <div role="group" aria-label="Language switcher" className="inline-flex items-center rounded bg-slate-800 p-0.5 border border-slate-700">
              <button
                type="button"
                onClick={() => setLang('id')}
                className={`px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer ${
                  lang === 'id' ? 'bg-white text-slate-900' : 'text-slate-300 hover:text-white'
                }`}
              >
                ID
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer ${
                  lang === 'en' ? 'bg-white text-slate-900' : 'text-slate-300 hover:text-white'
                }`}
              >
                EN
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="no-print bg-slate-900 dark:bg-slate-950 text-slate-100 border-b border-slate-800 text-xs">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2.5">
          {/* Left: Platform Tag + Deployment Mode + Tenant Switcher */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-sky-300 tracking-tight whitespace-nowrap">
              <Layers className="w-3.5 h-3.5 text-indigo-400" aria-hidden="true" />
              WiyataxLMS Demo
            </span>

            {/* SaaS Cloud vs Self-Hosted Toggle */}
            <div
              role="group"
              aria-label={t('Mode Deployment', 'Deployment Mode')}
              className="inline-flex items-center rounded-md bg-slate-800 p-0.5 border border-slate-700"
            >
              <button
                type="button"
                onClick={() => setDeployMode('saas')}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  deployMode === 'saas'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Cloud className="w-3 h-3" aria-hidden="true" />
                SaaS Cloud
              </button>
              <button
                type="button"
                onClick={() => setDeployMode('self_hosted')}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  deployMode === 'self_hosted'
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Server className="w-3 h-3" aria-hidden="true" />
                Self-Hosted
              </button>
            </div>

            {!collapsedBar && (
              <>
                {/* Tenant Switcher (K12 / University / Early Ed) */}
                <label className="inline-flex items-center gap-1.5 text-slate-300">
                  <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                  <select
                    aria-label={t('Pilih Tenant Demo', 'Select Demo Tenant')}
                    value={tenantId}
                    onChange={(e) => setTenantId(e.target.value as TenantId)}
                    className="bg-slate-800 border border-slate-700 text-slate-100 text-[11px] font-medium rounded-md px-2 py-1 focus:outline-none focus:border-indigo-400 cursor-pointer"
                  >
                    {(Object.keys(TENANT_BLUEPRINTS) as TenantId[]).map((id) => (
                      <option key={id} value={id}>
                        {lang === 'en'
                          ? TENANT_BLUEPRINTS[id].shortLabelEn
                          : TENANT_BLUEPRINTS[id].shortLabelId}
                      </option>
                    ))}
                  </select>
                </label>

                <span className="hidden xl:inline font-mono text-[11px] text-slate-400">
                  {deployMode === 'saas' ? tenant.subdomain : 'selfhosted.campus.org'}
                </span>
              </>
            )}
          </div>

          {/* Right: Theme Preset + Dark Toggle + ID/EN Language + Quick Tour */}
          <div className="flex flex-wrap items-center gap-2">
            {!collapsedBar && (
              <>
                <label className="inline-flex items-center gap-1.5 text-slate-300">
                  <Palette className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                  <select
                    aria-label={t('Pilih Preset Tema', 'Select Theme Preset')}
                    value={themePresetId}
                    onChange={(e) => setThemePresetId(e.target.value as ThemePresetId)}
                    className="bg-slate-800 border border-slate-700 text-slate-100 text-[11px] font-medium rounded-md px-2 py-1 focus:outline-none focus:border-indigo-400 cursor-pointer"
                  >
                    {THEME_PRESETS.map((preset) => (
                      <option key={preset.id} value={preset.id}>
                        {preset.name} ({preset.styleOrigin})
                      </option>
                    ))}
                  </select>
                </label>

                {hasCustomPresetOverride && (
                  <button
                    type="button"
                    onClick={resetPresetToCms}
                    title={t('Kembalikan ke pengaturan tema CMS', 'Reset preset to CMS active theme')}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-800 border border-slate-700 text-slate-300 hover:text-white text-[11px] cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                    CMS
                  </button>
                )}

                <button
                  type="button"
                  onClick={toggleDark}
                  aria-label={isDark ? t('Aktifkan Mode Terang', 'Enable Light Mode') : t('Aktifkan Mode Gelap', 'Enable Dark Mode')}
                  title={isDark ? t('Mode Terang', 'Light Mode') : t('Mode Gelap', 'Dark Mode')}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-800 border border-slate-700 text-slate-200 hover:text-white hover:border-slate-500 transition-colors cursor-pointer"
                >
                  {isDark ? <Sun className="w-3.5 h-3.5 text-amber-300" /> : <Moon className="w-3.5 h-3.5 text-sky-300" />}
                  <span className="hidden sm:inline text-[11px]">{isDark ? 'Light' : 'Dark'}</span>
                </button>
              </>
            )}

            {/* ID / EN Switcher */}
            <div
              role="group"
              aria-label="Language switcher"
              className="inline-flex items-center rounded-md bg-slate-800 p-0.5 border border-slate-700"
            >
              <Globe className="w-3 h-3 text-slate-400 mx-1.5 hidden sm:inline" aria-hidden="true" />
              <button
                type="button"
                onClick={() => setLang('id')}
                className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors cursor-pointer ${
                  lang === 'id' ? 'bg-white text-slate-900' : 'text-slate-300 hover:text-white'
                }`}
              >
                ID
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors cursor-pointer ${
                  lang === 'en' ? 'bg-white text-slate-900' : 'text-slate-300 hover:text-white'
                }`}
              >
                EN
              </button>
            </div>

            {/* Quick Tour Trigger */}
            <button
              type="button"
              onClick={() => setTourOpen(!tourOpen)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-[11px] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Compass className="w-3.5 h-3.5" aria-hidden="true" />
              {t('Tur Demo', 'Quick Tour')}
            </button>

            <button
              type="button"
              onClick={() => setCollapsedBar((prev) => !prev)}
              aria-label={collapsedBar ? t('Perluas bilah demo', 'Expand demo bar') : t('Ringkas bilah demo', 'Compact demo bar')}
              className="hidden md:inline-flex px-1.5 py-1 text-[10px] text-slate-400 hover:text-white cursor-pointer"
            >
              {collapsedBar ? '+' : '−'}
            </button>
          </div>
        </div>
      </div>

      {/* Non-blocking Interactive Quick Tour Drawer */}
      {tourOpen && (
        <aside
          aria-label={t('Panduan Tur Demo WiyataxLMS', 'WiyataxLMS Demo Quick Tour')}
          className="no-print bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 shadow-sm"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 space-y-3">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-wider text-indigo-600 dark:text-indigo-400 font-semibold">
                  {t(
                    'Tur Interaktif Template WiyataxLMS · Mode:',
                    'Interactive WiyataxLMS Walkthrough · Mode:'
                  )}{' '}
                  {deployMode === 'saas' ? 'SaaS Cloud (Multi-Tenant)' : 'Self-Hosted Package'}
                </p>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {t(
                    'Jelajahi 5 kapabilitas inti yang siap dipakai institusi Anda atau pelanggan SaaS:',
                    'Explore 5 core capabilities ready for single campuses or multi-tenant SaaS rollouts:'
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTourOpen(false)}
                aria-label={t('Tutup tur demo', 'Close tour')}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {DEMO_TOUR_STEPS.map((step, idx) => {
                const isSelected = activeTourIndex === idx || currentView === step.targetView;
                return (
                  <div
                    key={step.id}
                    className={`rounded-lg border p-3 flex flex-col justify-between gap-2.5 transition-colors ${
                      isSelected
                        ? 'border-indigo-500 bg-indigo-50/60 dark:bg-indigo-950/40 dark:border-indigo-500'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50'
                    }`}
                  >
                    <div>
                      <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {lang === 'en' ? step.titleEn : step.titleId}
                      </p>
                      <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                        {lang === 'en' ? step.descEn : step.descId}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTourIndex(idx);
                        onNavigate(step.targetView);
                      }}
                      className="inline-flex items-center justify-between w-full px-2.5 py-1.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 hover:border-indigo-500 cursor-pointer"
                    >
                      <span>{lang === 'en' ? step.ctaEn : step.ctaId}</span>
                      <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </aside>
      )}
    </>
  );
}

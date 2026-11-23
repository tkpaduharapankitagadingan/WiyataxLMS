import { useState } from 'react';
import { Download, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall.ts';
import { useDemo } from '../contexts/DemoContext.tsx';

interface PWAInstallButtonProps {
  variant?: 'header' | 'mobile';
  onActionComplete?: () => void;
}

export function PWAInstallButton({
  variant = 'header',
  onActionComplete,
}: PWAInstallButtonProps) {
  const { hasNativePrompt, isInstalled, platform, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);
  const { t } = useDemo();

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (hasNativePrompt) {
      await install();
      onActionComplete?.();
      return;
    }
    setShowGuideModal(true);
  };

  return (
    <>
      {variant === 'header' ? (
        <button
          type="button"
          onClick={() => void handleClick()}
          title={t('Pasang aplikasi WiyataxLMS di perangkat Anda', 'Install WiyataxLMS web app')}
          className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg hover:border-[var(--school-primary,#4F46E5)] transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--school-primary,#4F46E5)]"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          {t('Install App', 'Install App')}
        </button>
      ) : (
        <button
          type="button"
          onClick={() => void handleClick()}
          className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-sm font-semibold rounded-lg hover:border-[var(--school-primary,#4F46E5)] transition-colors cursor-pointer"
        >
          <Download className="w-4 h-4" aria-hidden="true" />
          {t('Pasang Aplikasi Portal', 'Install Portal App')}
        </button>
      )}

      {showGuideModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="w-full max-w-md rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-6 space-y-4 shadow-xl text-left">
            <div className="flex items-start justify-between gap-4 pb-3 border-b border-slate-200 dark:border-slate-800">
              <div>
                <p className="text-xs uppercase tracking-widest text-[var(--school-accent,#0284C7)] font-semibold">
                  {t('Panduan Instalasi PWA', 'PWA Installation Guide')}
                </p>
                <h2
                  id="pwa-guide-title"
                  className="font-display text-xl font-semibold text-slate-900 dark:text-white mt-1"
                >
                  {t('Pasang Aplikasi WiyataxLMS', 'Install WiyataxLMS')}
                </h2>
              </div>
              <button
                type="button"
                aria-label={t('Tutup panduan', 'Close guide')}
                onClick={() => setShowGuideModal(false)}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {platform === 'ios-safari' ? (
              <ol className="space-y-2.5 text-sm text-slate-600 dark:text-slate-300">
                <li>
                  <strong className="text-slate-900 dark:text-white">1.</strong>{' '}
                  {t('Buka situs ini di browser Safari.', 'Open this portal in Safari on iOS.')}
                </li>
                <li>
                  <strong className="text-slate-900 dark:text-white">2.</strong>{' '}
                  {t('Ketuk ikon Share di bilah menu.', 'Tap the Share icon in the browser bar.')}
                </li>
                <li>
                  <strong className="text-slate-900 dark:text-white">3.</strong>{' '}
                  {t('Pilih Add to Home Screen.', 'Choose Add to Home Screen.')}
                </li>
              </ol>
            ) : platform === 'macos-safari' ? (
              <ol className="space-y-2.5 text-sm text-slate-600 dark:text-slate-300">
                <li>
                  <strong className="text-slate-900 dark:text-white">1.</strong>{' '}
                  {t('Klik menu File di Safari macOS.', 'Click File in the macOS Safari menu.')}
                </li>
                <li>
                  <strong className="text-slate-900 dark:text-white">2.</strong>{' '}
                  {t('Pilih Add to Dock.', 'Select Add to Dock.')}
                </li>
              </ol>
            ) : (
              <ol className="space-y-2.5 text-sm text-slate-600 dark:text-slate-300">
                <li>
                  <strong className="text-slate-900 dark:text-white">1.</strong>{' '}
                  {t(
                    'Buka menu browser atau ikon Install di bilah alamat URL.',
                    'Open the browser menu or click the Install icon in the address bar.'
                  )}
                </li>
                <li>
                  <strong className="text-slate-900 dark:text-white">2.</strong>{' '}
                  {t(
                    'Pilih Install WiyataxLMS / Tambahkan ke Layar Utama.',
                    'Select Install WiyataxLMS / Add to Home Screen.'
                  )}
                </li>
              </ol>
            )}

            <div className="pt-2">
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="w-full py-2.5 px-4 bg-[var(--school-primary,#4F46E5)] text-white text-sm font-semibold rounded-lg hover:opacity-95 transition-opacity cursor-pointer"
              >
                {t('Mengerti', 'Got it')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

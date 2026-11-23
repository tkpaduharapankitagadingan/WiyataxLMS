import { useState } from 'react';
import { Calendar, Download, FileText, MapPin } from 'lucide-react';
import type { MediaAsset, SchoolEvent, SchoolEventCategory } from '../../types.ts';
import { useDemo } from '../../contexts/DemoContext.tsx';

interface CalendarDownloadsViewProps {
  events: SchoolEvent[];
  downloads: MediaAsset[];
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function CalendarDownloadsView({ events, downloads }: CalendarDownloadsViewProps) {
  const { t, tenant } = useDemo();
  const [catFilter, setCatFilter] = useState<'Semua' | SchoolEventCategory>('Semua');

  const filteredEvents =
    catFilter === 'Semua' ? events : events.filter((e) => e.category === catFilter);

  const translateCategory = (c: 'Semua' | SchoolEventCategory): string => {
    switch (c) {
      case 'Semua':
        return t('Semua', 'All');
      case 'Akademik':
        return t('Akademik', 'Academic');
      case 'Kegiatan Anak':
        return t('Kegiatan Siswa', 'Student Activity');
      case 'Parenting':
        return t('Parenting / Wali', 'Families & Community');
      case 'Libur Sekolah':
        return t('Libur Akademik', 'Academic Break');
      default:
        return c;
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 space-y-14">
      <header className="pb-8 border-b border-slate-200 dark:border-slate-800 space-y-3">
        <p className="text-xs uppercase tracking-widest text-[var(--school-accent,#0284C7)] font-semibold">
          {t('Agenda Akademik & Arsip Berkas Resmi', 'Academic Calendar & Official Repository')}
        </p>
        <h1 className="font-serif text-3xl sm:text-5xl font-semibold text-slate-900 dark:text-slate-50">
          {t('Kalender Kegiatan & Unduhan Dokumen', 'Academic Calendar & Document Center')}
        </h1>
        <p className="text-base text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
          {t(
            `Jadwal agenda kegiatan pembelajaran ${tenant.settings.schoolName} serta pusat unduhan formulir, surat edaran, dan panduan kurikulum resmi.`,
            `Official term schedule, academic milestones, downloadable intake forms, circulars, and curriculum handbooks for ${tenant.settings.schoolName}.`
          )}
        </p>
      </header>

      {/* Kalender Kegiatan */}
      <section className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="flex items-center gap-2">
            <Calendar className="w-5 h-5 text-[var(--school-primary,#4F46E5)]" />
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-slate-50">
              {t('Kalender Kegiatan Akademik', 'Academic Event Schedule')}
            </h2>
          </div>
          <div className="flex flex-wrap gap-1.5 p-1 bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg">
            {(['Semua', 'Akademik', 'Kegiatan Anak', 'Parenting', 'Libur Sekolah'] as const).map(
              (c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCatFilter(c)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer transition-colors ${
                    catFilter === c
                      ? 'bg-white dark:bg-slate-900 text-[var(--school-primary,#4F46E5)] font-semibold shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {translateCategory(c)}
                </button>
              )
            )}
          </div>
        </div>

        {filteredEvents.length > 0 ? (
          <div className="divide-y divide-slate-200 dark:divide-slate-800 border-y border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl border-x px-5 sm:px-7">
            {filteredEvents.map((ev) => (
              <div
                key={ev.id}
                className="py-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-start"
              >
                <div className="md:col-span-3 space-y-1">
                  <p className="font-mono text-sm font-semibold text-[var(--school-primary,#4F46E5)] tabular-nums">
                    {ev.eventDate}
                    {ev.endDate ? ` — ${ev.endDate}` : ''}
                  </p>
                  <p className="text-xs font-semibold text-[var(--school-accent,#0284C7)]">
                    {translateCategory(ev.category)}
                  </p>
                </div>
                <div className="md:col-span-6 space-y-1">
                  <h3 className="font-serif text-lg font-semibold text-slate-900 dark:text-slate-100">
                    {ev.title}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {ev.description}
                  </p>
                </div>
                <div className="md:col-span-3 text-xs text-slate-500 dark:text-slate-400 space-y-1 md:text-right">
                  <p className="inline-flex items-center gap-1 font-medium text-slate-900 dark:text-slate-100">
                    <MapPin className="w-3.5 h-3.5 text-[var(--school-primary,#4F46E5)]" />
                    {ev.location}
                  </p>
                  <p>
                    {t('Sasaran', 'Audience')}: {ev.audience}
                  </p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            {t('Belum ada jadwal kegiatan pada kategori ini.', 'No scheduled events in this category.')}
          </div>
        )}
      </section>

      {/* Kotak Unduhan Dokumen */}
      <section className="space-y-6 pt-8 border-t border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <FileText className="w-5 h-5 text-[var(--school-primary,#4F46E5)]" />
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-slate-50">
            {t('Kotak Unduhan Dokumen & Media', 'Official Documents & Media Archive')}
          </h2>
        </div>

        {downloads.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {downloads.map((asset) => {
              const href = asset.cdnUrl || asset.url;
              return (
                <article
                  key={asset.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold text-[var(--school-accent,#0284C7)]">
                      {asset.category}
                    </p>
                    <h3 className="font-serif text-lg font-semibold text-slate-900 dark:text-slate-100">
                      {asset.title}
                    </h3>
                    <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400 truncate tabular-nums">
                      {asset.fileName} · {formatBytes(asset.sizeBytes)}
                    </p>
                  </div>
                  <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
                    <span className="font-mono text-slate-500 dark:text-slate-400">
                      {asset.provider}
                    </span>
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[var(--school-primary,#4F46E5)] text-white font-semibold rounded-lg hover:opacity-95"
                    >
                      <Download className="w-3.5 h-3.5" />
                      {t('Unduh Berkas', 'Download File')}
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            {t(
              'Dokumen unduhan publik belum diunggah oleh administrator.',
              'No public downloads have been published by the administrator yet.'
            )}
          </div>
        )}
      </section>
    </div>
  );
}

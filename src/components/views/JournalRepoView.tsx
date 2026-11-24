import { useMemo, useState } from 'react';
import { Archive, BookMarked, ExternalLink, Search } from 'lucide-react';
import type { AcademicRepoType, AcademicRepositoryItem } from '../../types.ts';
import { useDemo } from '../../contexts/DemoContext.tsx';

interface JournalRepoViewProps {
  items: AcademicRepositoryItem[];
}

export function JournalRepoView({ items }: JournalRepoViewProps) {
  const { t } = useDemo();
  const [typeFilter, setTypeFilter] = useState<'all' | AcademicRepoType>('all');
  const [search, setSearch] = useState('');
  const [selectedItem, setSelectedItem] = useState<AcademicRepositoryItem | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (!item.published) return false;
      if (typeFilter !== 'all' && item.repoType !== typeFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.authors.toLowerCase().includes(q) ||
        item.facultyOrUnit.toLowerCase().includes(q) ||
        item.issnOrIdentifier.toLowerCase().includes(q) ||
        item.subtitleOrJournal.toLowerCase().includes(q)
      );
    });
  }, [items, typeFilter, search]);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      <header className="pb-6 border-b border-slate-200 dark:border-slate-800 space-y-3">
        <p className="text-xs uppercase tracking-widest text-[var(--school-accent,#0284C7)] font-semibold">
          {t('Publikasi Ilmiah & Repositori Terbuka', 'OJS Journal & Open Thesis Repository')}
        </p>
        <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-slate-900 dark:text-slate-50">
          {t('Home Jurnal Ilmiah & Open Repository Skripsi', 'Academic Journals & Open Repository')}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 max-w-3xl">
          {t(
            'Portal terpusat untuk menautkan Home Jurnal (OJS 3.x), Open Repository Skripsi/Karya Ilmiah Akhir (DSpace/EPrints), dan ringkasan abstrak riset terbaru institusi.',
            'Central hub linking Open Journal Systems (OJS), Open Thesis & Capstone Repositories, and curated institutional research abstracts.'
          )}
        </p>
      </header>

      {/* Primary Gateway Cards for OJS & Open Repository */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--school-primary,#4F46E5)]">
            <BookMarked className="w-4 h-4" />
            <span>Open Journal Systems (OJS)</span>
          </div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            {t('Portal Home Jurnal Ilmiah Kampus / Sekolah', 'Institutional OJS Journal Portal')}
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {t(
              'Akses edisi terbitan berkala, artikel penelitian pendidik, serta tautan OJS eksternal yang dikelola melalui Admin CMS.',
              'Browse peer-reviewed journal issues, faculty articles, and direct OJS endpoints managed in Admin CMS.'
            )}
          </p>
          <button
            type="button"
            onClick={() => setTypeFilter('journal_ojs')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--school-primary,#4F46E5)] hover:underline cursor-pointer"
          >
            {t('Tampilkan Entri Jurnal OJS', 'Filter OJS Journals')}
          </button>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--school-accent,#0284C7)]">
            <Archive className="w-4 h-4" />
            <span>Open Repository · ETD / Skripsi</span>
          </div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            {t('Repositori Terbuka Skripsi & Karya Akhir', 'Open Thesis & Student Research Repository')}
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {t(
              'Arsip terbuka karya tulis ilmiah akhir, laporan riset, dan proyek vokasi terkurasi lengkap dengan handle permanen.',
              'Open-access archive of theses, capstone reports, and curated student research handles.'
            )}
          </p>
          <button
            type="button"
            onClick={() => setTypeFilter('thesis_repository')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--school-accent,#0284C7)] hover:underline cursor-pointer"
          >
            {t('Tampilkan Entri Repositori Skripsi', 'Filter Thesis Repository')}
          </button>
        </div>
      </div>

      {/* Filter + Search */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg self-start">
          {[
            { id: 'all', label: t('Semua Publikasi', 'All Entries') },
            { id: 'journal_ojs', label: t('Home Jurnal (OJS)', 'OJS Journals') },
            { id: 'thesis_repository', label: t('Repositori Skripsi', 'Thesis Repository') },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setTypeFilter(tab.id as 'all' | AcademicRepoType)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                typeFilter === tab.id
                  ? 'bg-white dark:bg-slate-900 text-[var(--school-primary,#4F46E5)] font-semibold shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('Cari judul, penulis, atau ISSN/DOI...', 'Search title, author, ISSN/DOI...')}
            className="w-full pl-9 pr-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
          />
        </div>
      </div>

      {/* Items List */}
      <div className="space-y-4">
        {filtered.map((item) => (
          <article
            key={item.id}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4"
          >
            <div className="space-y-1.5 max-w-3xl">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                <span className="font-sans font-semibold text-[var(--school-primary,#4F46E5)]">
                  {item.repoType === 'journal_ojs' ? 'OJS Journal' : 'Open Repository'}
                </span>
                <span>·</span>
                <span>{item.year}</span>
                <span>·</span>
                <span>{item.issnOrIdentifier}</span>
                {item.isDummyShowcase && (
                  <>
                    <span>·</span>
                    <span className="text-amber-600 dark:text-amber-400">
                      {t('Tautan Demo / Template', 'Showcase Link')}
                    </span>
                  </>
                )}
              </div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                {item.title}
              </h2>
              <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                {item.authors} — {item.facultyOrUnit}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                {item.abstract}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setSelectedItem(item)}
                className="px-3.5 py-2 text-xs font-semibold border border-slate-300 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200 hover:border-[var(--school-primary,#4F46E5)] cursor-pointer"
              >
                {t('Baca Abstrak', 'Read Abstract')}
              </button>
              <a
                href={item.externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[var(--school-primary,#4F46E5)] text-white rounded-lg hover:opacity-95"
              >
                {t('Buka Tautan Portal', 'Open Endpoint')}
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </article>
        ))}
      </div>

      {selectedItem && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-xl w-full p-6 space-y-4">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <p className="text-xs font-mono text-[var(--school-accent,#0284C7)]">
                  {selectedItem.issnOrIdentifier} · {selectedItem.year}
                </p>
                <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white mt-1">
                  {selectedItem.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                {t('Tutup', 'Close')}
              </button>
            </div>
            <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
              {selectedItem.authors} ({selectedItem.facultyOrUnit})
            </p>
            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
              {selectedItem.abstract}
            </p>
            <div className="pt-2 flex justify-end gap-2">
              <a
                href={selectedItem.externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[var(--school-primary,#4F46E5)] text-white rounded-lg"
              >
                {t('Kunjungi OJS / Repositori', 'Visit Portal')}
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

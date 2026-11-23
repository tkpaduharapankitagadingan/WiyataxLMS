import { useMemo, useState } from 'react';
import { ChevronDown, MessageCircle, Search } from 'lucide-react';
import type { HelpArticle, HelpCategory, RouteView, SiteSettings } from '../../types.ts';
import { useDemo } from '../../contexts/DemoContext.tsx';
import { SchoolAiAssistant } from '../SchoolAiAssistant.tsx';

interface HelpCenterViewProps {
  articles: HelpArticle[];
  settings: SiteSettings;
  onNavigate: (view: RouteView) => void;
}

const HELP_CATEGORIES: ('Semua Topik' | HelpCategory)[] = [
  'Semua Topik',
  'Pendaftaran PPDB',
  'Jadwal & Seragam',
  'Administrasi & Biaya',
  'Kegiatan & Keamanan Anak',
];

export function HelpCenterView({
  articles,
  settings,
  onNavigate,
}: HelpCenterViewProps) {
  const { t } = useDemo();
  const [selectedCategory, setSelectedCategory] = useState<'Semua Topik' | HelpCategory>('Semua Topik');
  const [searchQuery, setSearchQuery] = useState('');
  const [openId, setOpenId] = useState<string | null>(articles[0]?.id || null);

  const translateCategory = (cat: 'Semua Topik' | HelpCategory): string => {
    switch (cat) {
      case 'Semua Topik':
        return t('Semua Topik', 'All Topics');
      case 'Pendaftaran PPDB':
        return t('Pendaftaran & Admisi', 'Admissions & Intake');
      case 'Jadwal & Seragam':
        return t('Jadwal & Operasional', 'Schedule & Operations');
      case 'Administrasi & Biaya':
        return t('Administrasi & Biaya', 'Administration & Tuition');
      case 'Kegiatan & Keamanan Anak':
        return t('Portal, Keamanan & API', 'Portal, Safety & API');
      default:
        return cat;
    }
  };

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return articles.filter((art) => {
      const catOk = selectedCategory === 'Semua Topik' || art.category === selectedCategory;
      const searchOk =
        !q ||
        art.question.toLowerCase().includes(q) ||
        art.summary.toLowerCase().includes(q) ||
        art.answer.toLowerCase().includes(q);
      return catOk && searchOk;
    });
  }, [articles, selectedCategory, searchQuery]);

  const cleanWa = settings.whatsappNumber.replace(/[^0-9]/g, '');
  const waHelpLink = `https://wa.me/${cleanWa}?text=${encodeURIComponent(
    t(
      `Halo Layanan Informasi ${settings.schoolName}, saya ingin bertanya mengenai panduan portal akademik.`,
      `Hello ${settings.schoolName} Help Desk, I would like assistance regarding the academic portal.`
    )
  )}`;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 space-y-12">
      <header className="pb-8 border-b border-slate-200 dark:border-slate-800 space-y-4">
        <p className="text-xs uppercase tracking-widest text-[var(--school-accent,#0284C7)] font-semibold">
          {t('Web Bantuan & Layanan Informasi', 'Support Center & Documentation')}
        </p>
        <h1 className="font-serif text-3xl sm:text-5xl font-semibold text-slate-900 dark:text-slate-50">
          {t('Pusat Bantuan Akademik & Siswa', 'Academic Help Center')}
        </h1>
        <p className="text-base text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
          {t(
            'Panduan lengkap seputar pendaftaran online, jadwal operasional, portal nilai dan kehadiran, tata kelola admin, serta integrasi API.',
            'Comprehensive guides covering online admissions, academic schedules, student report access, administration, and REST API endpoints.'
          )}
        </p>

        {/* Search Input */}
        <div className="pt-3 max-w-xl relative">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 translate-y-[-20%] pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t(
              'Ketik topik pertanyaan (misal: pendaftaran, kode akses portal, API, tema)...',
              'Search topics (e.g., admissions, portal access code, REST API, themes)...'
            )}
            aria-label={t('Cari panduan bantuan', 'Search help guides')}
            className="w-full pl-10 pr-4 py-3 text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[var(--school-primary,#4F46E5)]"
          />
        </div>
      </header>

      {/* Topic Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg">
        {HELP_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              selectedCategory === cat
                ? 'bg-white dark:bg-slate-900 text-[var(--school-primary,#4F46E5)] font-semibold shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {translateCategory(cat)}
          </button>
        ))}
      </div>

      {/* Accordion FAQ & Step Guides */}
      {filtered.length > 0 ? (
        <div className="divide-y divide-slate-200 dark:divide-slate-800 border-y border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl border-x px-5 sm:px-8">
          {filtered.map((item) => {
            const isOpen = openId === item.id;
            return (
              <div key={item.id} className="py-5">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenId(isOpen ? null : item.id)}
                  className="w-full text-left flex items-start justify-between gap-4 cursor-pointer group"
                >
                  <div className="space-y-1">
                    <p className="text-xs text-[var(--school-accent,#0284C7)] font-semibold">
                      {translateCategory(item.category)}
                    </p>
                    <h2 className="font-serif text-lg sm:text-xl font-semibold text-slate-900 dark:text-slate-100 group-hover:text-[var(--school-primary,#4F46E5)] transition-colors">
                      {item.question}
                    </h2>
                    {!isOpen && (
                      <p className="text-sm text-slate-600 dark:text-slate-400">{item.summary}</p>
                    )}
                  </div>
                  <ChevronDown
                    className={`w-5 h-5 text-slate-500 dark:text-slate-400 shrink-0 mt-1 transition-transform duration-150 ${
                      isOpen ? 'rotate-180 text-[var(--school-primary,#4F46E5)]' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>

                {isOpen && (
                  <div className="pt-4 mt-4 border-t border-slate-200 dark:border-slate-800 space-y-4 text-sm sm:text-base text-slate-800 dark:text-slate-200">
                    <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                      {item.answer}
                    </p>
                    {item.steps.length > 0 && (
                      <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-lg p-5 space-y-2.5">
                        <p className="text-xs uppercase tracking-widest text-slate-500 dark:text-slate-400 font-semibold">
                          {t('Langkah & Ketentuan', 'Steps & Guidelines')}
                        </p>
                        <ol className="space-y-2">
                          {item.steps.map((step, idx) => (
                            <li
                              key={idx}
                              className="flex items-start gap-3 text-sm text-slate-800 dark:text-slate-200"
                            >
                              <span className="font-mono text-xs font-semibold text-[var(--school-primary,#4F46E5)] tabular-nums pt-0.5 shrink-0">
                                {idx + 1}.
                              </span>
                              <span className="leading-relaxed">{step}</span>
                            </li>
                          ))}
                        </ol>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-3">
          <p className="font-serif text-xl text-slate-900 dark:text-slate-100">
            {t('Panduan tidak ditemukan', 'Guide not found')}
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {t(
              'Silakan reset kata kunci atau hubungi layanan administrasi secara langsung.',
              'Try clearing your search query or contacting the administration desk directly.'
            )}
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setSelectedCategory('Semua Topik');
            }}
            className="px-4 py-2 text-xs font-semibold bg-[var(--school-primary,#4F46E5)] text-white rounded-lg cursor-pointer"
          >
            {t('Tampilkan Semua Panduan', 'Show All Guides')}
          </button>
        </div>
      )}

      {/* Interactive Gemini AI Assistant Section */}
      <section className="space-y-4">
        <div className="space-y-1">
          <p className="text-xs uppercase tracking-widest text-[var(--school-accent,#0284C7)] font-semibold">
            {t('Tanya Jawab Otomatis', 'Automated FAQ Desk')}
          </p>
          <h2 className="font-serif text-2xl font-semibold text-slate-900 dark:text-slate-100">
            {t('Asisten AI Informasi Akademik & Admisi', 'AI Information & Admissions Assistant')}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 max-w-2xl">
            {t(
              'Ajukan pertanyaan langsung seputar jadwal masuk, pendaftaran online, portal kode akses, arsip unduhan, hingga panduan Public API.',
              'Ask questions directly about campus schedules, online admissions, portal access codes, downloadable documents, and Public API endpoints.'
            )}
          </p>
        </div>
        <SchoolAiAssistant variant="page" onNavigateDocs={() => onNavigate('docs')} />
      </section>

      {/* Escalation Box */}
      <section className="bg-slate-100/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-1.5 max-w-xl">
          <h3 className="font-serif text-2xl font-semibold text-slate-900 dark:text-slate-100">
            {t('Masih membutuhkan bantuan khusus?', 'Still need personalized assistance?')}
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {t(
              `Tim Administrasi ${settings.schoolName} siap membantu menjawab pertanyaan seputar pendaftaran, keringanan biaya, atau demo implementasi.`,
              `The ${settings.schoolName} administration team is ready to assist with transfers, billing inquiries, or campus visits.`
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <a
            href={waHelpLink}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[var(--school-primary,#4F46E5)] text-white text-sm font-semibold rounded-lg hover:opacity-95 transition-opacity"
          >
            <MessageCircle className="w-4 h-4" aria-hidden="true" />
            {t('Hubungi via WhatsApp', 'Contact via WhatsApp')}
          </a>
          <button
            type="button"
            onClick={() => onNavigate('ppdb')}
            className="px-5 py-2.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 text-sm font-medium rounded-lg hover:border-[var(--school-primary,#4F46E5)] cursor-pointer"
          >
            {t('Formulir Pendaftaran', 'Admissions Form')}
          </button>
        </div>
      </section>
    </div>
  );
}

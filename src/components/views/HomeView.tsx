import { useState, type ReactNode } from 'react';
import {
  ArrowRight,
  Calendar,
  Clock,
  Download,
  FileText,
  GraduationCap,
  MapPin,
  X,
} from 'lucide-react';
import type {
  GalleryCategory,
  GalleryItem,
  HomeSectionId,
  MediaAsset,
  Post,
  RouteView,
  SchoolEvent,
  SiteSettings,
  Teacher,
  ThemeConfig,
} from '../../types.ts';
import { SCHOOL_ASSETS } from '../../data/seedData.ts';
import { DEFAULT_LAYOUT_ORDER } from '../../utils/themeEngine.ts';
import { useDemo } from '../../contexts/DemoContext.tsx';
import { ResilientImage } from '../ResilientImage.tsx';
import { SchoolMapSection } from '../SchoolMapSection.tsx';

interface HomeViewProps {
  settings: SiteSettings;
  theme: ThemeConfig;
  posts: Post[];
  teachers: Teacher[];
  gallery: GalleryItem[];
  events: SchoolEvent[];
  downloads: MediaAsset[];
  onNavigate: (view: RouteView) => void;
  onSelectPost: (post: Post) => void;
}

const GALLERY_FILTERS: ('Semua' | GalleryCategory)[] = [
  'Semua',
  'Kegiatan Belajar',
  'Pentas Seni',
  'Lomba & Prestasi',
  'Lingkungan Sekolah',
];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function HomeView({
  settings,
  theme,
  posts,
  teachers,
  gallery,
  events,
  downloads,
  onNavigate,
  onSelectPost,
}: HomeViewProps) {
  const { lang, t, tenant, deployMode } = useDemo();
  const [galleryFilter, setGalleryFilter] = useState<'Semua' | GalleryCategory>('Semua');
  const [lightboxItem, setLightboxItem] = useState<GalleryItem | null>(null);

  const formatDate = (date: Date): string =>
    date.toLocaleDateString(lang === 'en' ? 'en-US' : 'id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });

  const translateGalleryCat = (cat: 'Semua' | GalleryCategory): string => {
    switch (cat) {
      case 'Semua':
        return t('Semua', 'All');
      case 'Kegiatan Belajar':
        return t('Kegiatan Belajar', 'Learning Studio');
      case 'Pentas Seni':
        return t('Pentas Seni', 'Arts & Showcase');
      case 'Lomba & Prestasi':
        return t('Lomba & Prestasi', 'Competitions & Awards');
      case 'Lingkungan Sekolah':
        return t('Lingkungan Sekolah', 'Campus Spaces');
      default:
        return cat;
    }
  };

  const leadPost = posts.find((p) => p.featured) || posts[0];
  const secondaryPosts = posts.filter((p) => p.id !== leadPost?.id).slice(0, 3);

  const filteredGallery =
    galleryFilter === 'Semua'
      ? gallery.slice(0, 4)
      : gallery.filter((g) => g.category === galleryFilter).slice(0, 4);

  const sectionOrder: HomeSectionId[] =
    theme.layoutOrder && theme.layoutOrder.length > 0 ? theme.layoutOrder : DEFAULT_LAYOUT_ORDER;

  const isLegacyHeroBadge =
    !theme.heroBadge ||
    /harapan kita|gadingan|20264240/i.test(theme.heroBadge);
  const heroBadge = !isLegacyHeroBadge
    ? theme.heroBadge
    : `${t(tenant.levelLabelId, tenant.levelLabelEn)} · ID ${settings.npsn}`;

  const isLegacyHeadline =
    !theme.heroHeadline || /harapan kita|gadingan|usia dini/i.test(theme.heroHeadline);
  const heroHeadline = !isLegacyHeadline
    ? theme.heroHeadline
    : t(tenant.heroHeadlineId, tenant.heroHeadlineEn);

  const isLegacySubtitle =
    !theme.heroSubtitle || /harapan kita|gadingan|paud/i.test(theme.heroSubtitle);
  const heroSubtitle = !isLegacySubtitle
    ? theme.heroSubtitle
    : t(tenant.heroSubtitleId, tenant.heroSubtitleEn);

  const isLegacyCta = !theme.heroCtaLabel || /ppdb tk/i.test(theme.heroCtaLabel);
  const heroCtaLabel = !isLegacyCta
    ? theme.heroCtaLabel
    : t(tenant.heroCtaId, tenant.heroCtaEn);

  const sectionsMap: Record<HomeSectionId, ReactNode> = {
    hero: (
      <section key="hero" className="max-w-6xl mx-auto px-4 sm:px-6 pt-10 sm:pt-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between py-2 space-y-6">
            <div className="space-y-4">
              <p className="text-xs uppercase tracking-widest text-[var(--school-accent,#0284C7)] font-semibold">
                {heroBadge}
              </p>
              <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-slate-900 dark:text-slate-50 leading-[1.12] tracking-tight">
                {heroHeadline}
              </h1>
              <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                {heroSubtitle}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('ppdb')}
                className="inline-flex items-center gap-2 px-6 py-3 bg-[var(--school-primary,#4F46E5)] text-white text-sm font-semibold rounded-lg hover:opacity-95 transition-opacity duration-150 cursor-pointer"
              >
                {heroCtaLabel}
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('portal')}
                className="inline-flex items-center gap-2 px-5 py-3 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-sm font-medium rounded-lg hover:border-[var(--school-primary,#4F46E5)] hover:text-[var(--school-primary,#4F46E5)] transition-colors duration-150 cursor-pointer"
              >
                {t('Portal Siswa & Wali', 'Student & Guardian Portal')}
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 flex flex-col school-hero-card">
            <div className="flex-1 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 min-h-[280px]">
              <ResilientImage
                src={theme.heroBannerUrl || SCHOOL_ASSETS.hero}
                alt={`${settings.schoolName} — ${t('Lingkungan kampus dan ruang belajar', 'Campus environment and learning spaces')}`}
                className="w-full h-full object-cover"
              />
            </div>
            <p className="text-xs font-serif italic text-slate-500 dark:text-slate-400 mt-2.5">
              {theme.heroBannerCaption && !/harapan kita|gadingan/i.test(theme.heroBannerCaption)
                ? theme.heroBannerCaption
                : `Fig. 1 — ${settings.schoolName} (${deployMode === 'saas' ? tenant.subdomain : 'self-hosted'}).`}
            </p>
          </div>
        </div>

        {/* Operational Utility Ribbon (Full-Width Strip Below Hero Split) */}
        <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800">
          <div className="p-5">
            <p className="text-xs uppercase tracking-widest text-slate-500 dark:text-slate-400 font-medium flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[var(--school-primary,#4F46E5)]" aria-hidden="true" />
              {t('Jam Operasional', 'Campus Hours')}
            </p>
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-1.5 tabular-nums">
              {settings.operatingHours}
            </p>
          </div>
          <div className="p-5">
            <p className="text-xs uppercase tracking-widest text-slate-500 dark:text-slate-400 font-medium flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[var(--school-primary,#4F46E5)]" aria-hidden="true" />
              {t('Lokasi Kampus', 'Campus Location')}
            </p>
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-1.5 line-clamp-1">
              {settings.address}
            </p>
          </div>
          <div className="p-5">
            <p className="text-xs uppercase tracking-widest text-slate-500 dark:text-slate-400 font-medium flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-[var(--school-primary,#4F46E5)]" aria-hidden="true" />
              {t('Status Admisi', 'Admissions')} {settings.academicYear}
            </p>
            <p className="text-sm font-semibold text-[var(--school-primary,#4F46E5)] mt-1.5">
              {settings.ppdbOpen
                ? t('Pendaftaran Dibuka', 'Applications Open')
                : t('Pendaftaran Ditutup', 'Applications Closed')}
            </p>
          </div>
          <div className="p-5">
            <p className="text-xs uppercase tracking-widest text-slate-500 dark:text-slate-400 font-medium flex items-center gap-1.5">
              <GraduationCap className="w-3.5 h-3.5 text-[var(--school-primary,#4F46E5)]" aria-hidden="true" />
              {t('Kurikulum & LMS', 'Curriculum Engine')}
            </p>
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-1.5">
              {settings.curriculum}
            </p>
          </div>
        </div>
      </section>
    ),

    programs: (
      <section
        key="programs"
        className="max-w-6xl mx-auto px-4 sm:px-6 pt-16 border-t border-slate-200 dark:border-slate-800"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-7 space-y-6">
            <div>
              <p className="text-xs uppercase tracking-widest text-[var(--school-accent,#0284C7)] font-semibold mb-2">
                {t(tenant.levelLabelId, tenant.levelLabelEn)}
              </p>
              <h2 className="font-serif text-3xl font-semibold text-slate-900 dark:text-slate-50">
                {t('Jalur Akademik & Ekosistem WiyataxLMS', 'Academic Tracks & LMS Architecture')}
              </h2>
            </div>

            <div className="divide-y divide-slate-200 dark:divide-slate-800 border-y border-slate-200 dark:border-slate-800">
              <div className="py-5 grid grid-cols-1 sm:grid-cols-12 gap-4">
                <div className="sm:col-span-4">
                  <p className="font-mono text-xs text-[var(--school-accent,#0284C7)] font-medium tabular-nums">
                    {t('01 · JALUR A', '01 · TRACK A')}
                  </p>
                  <h3 className="font-serif text-xl font-semibold text-slate-900 dark:text-slate-100 mt-1">
                    {t(tenant.cohortALabelId, tenant.cohortALabelEn)}
                  </h3>
                </div>
                <p className="sm:col-span-8 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {t(tenant.cohortADescId, tenant.cohortADescEn)}
                </p>
              </div>

              <div className="py-5 grid grid-cols-1 sm:grid-cols-12 gap-4">
                <div className="sm:col-span-4">
                  <p className="font-mono text-xs text-[var(--school-accent,#0284C7)] font-medium tabular-nums">
                    {t('02 · JALUR B', '02 · TRACK B')}
                  </p>
                  <h3 className="font-serif text-xl font-semibold text-slate-900 dark:text-slate-100 mt-1">
                    {t(tenant.cohortBLabelId, tenant.cohortBLabelEn)}
                  </h3>
                </div>
                <p className="sm:col-span-8 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {t(tenant.cohortBDescId, tenant.cohortBDescEn)}
                </p>
              </div>

              <div className="py-5 grid grid-cols-1 sm:grid-cols-12 gap-4">
                <div className="sm:col-span-4">
                  <p className="font-mono text-xs text-[var(--school-accent,#0284C7)] font-medium tabular-nums">
                    03 · WHITE-LABEL ENGINE
                  </p>
                  <h3 className="font-serif text-xl font-semibold text-slate-900 dark:text-slate-100 mt-1">
                    {deployMode === 'saas'
                      ? t('Multi-Tenant SaaS Cloud', 'Multi-Tenant SaaS Cloud')
                      : t('Node Self-Hosted Mandiri', 'Dedicated Self-Hosted Node')}
                  </h3>
                </div>
                <p className="sm:col-span-8 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {t(
                    'Mendukung kustomisasi tema instan, portal rapor kode akses unik, sinkronisasi Google Drive / Cloudinary CDN, Asisten AI FAQ, serta endpoint Open REST API.',
                    'Includes instant theme presets, unique-code student progress reports, Drive & Cloudinary CDN sync, guardrailed AI FAQ assistant, and Open REST API endpoints.'
                  )}
                </p>
              </div>
            </div>

            <div>
              <button
                type="button"
                onClick={() => onNavigate('profile')}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--school-primary,#4F46E5)] hover:underline cursor-pointer"
              >
                {t(
                  'Pelajari Visi, Misi, dan Profil Pendidik Selengkapnya',
                  'Explore Vision, Mission & Faculty Directory'
                )}
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="flex items-center gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
                <div className="w-14 h-14 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-1.5 shrink-0 flex items-center justify-center">
                  <ResilientImage
                    src={SCHOOL_ASSETS.crest}
                    alt={`${settings.schoolName} emblem`}
                    className="w-full h-full object-contain"
                  />
                </div>
                <div>
                  <p className="text-xs uppercase tracking-widest text-[var(--school-accent,#0284C7)] font-semibold">
                    {t('Sambutan Pimpinan', 'Leadership Message')}
                  </p>
                  <h3 className="font-serif text-lg font-semibold text-slate-900 dark:text-slate-100">
                    {settings.principalName}
                  </h3>
                </div>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {settings.principalWelcome}
              </p>
            </div>

            <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
              <p className="text-xs uppercase tracking-widest text-slate-500 dark:text-slate-400 font-semibold mb-3">
                {t('Tenaga Pendidik & Mentor Aktif', 'Active Faculty & Advisors')} ({teachers.length})
              </p>
              <ul className="space-y-2.5 text-sm">
                {teachers.slice(0, 3).map((teacher) => (
                  <li key={teacher.id} className="flex items-baseline justify-between gap-4">
                    <span className="font-medium text-slate-900 dark:text-slate-100">
                      {teacher.name}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0">
                      {teacher.role}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>
    ),

    news: (
      <section
        key="news"
        className="max-w-6xl mx-auto px-4 sm:px-6 pt-16 border-t border-slate-200 dark:border-slate-800"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs uppercase tracking-widest text-[var(--school-accent,#0284C7)] font-semibold mb-2">
              {t('Publikasi Akademik & Blog Komunitas', 'Campus Bulletins & Learning Blog')}
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-slate-900 dark:text-slate-50">
              {t('Berita & Artikel Terbaru', 'Latest News & Editorial')}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('news')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--school-primary,#4F46E5)] hover:underline cursor-pointer shrink-0"
          >
            {t('Semua Berita & Blog', 'All News & Articles')}
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {leadPost ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <article className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col">
              <div className="aspect-[16/9] bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <ResilientImage
                  src={leadPost.coverImage || SCHOOL_ASSETS.hero}
                  alt={leadPost.title}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-6 sm:p-8 flex-1 flex flex-col justify-between space-y-4">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-semibold text-[var(--school-primary,#4F46E5)]">
                      {leadPost.category}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{formatDate(leadPost.createdAt)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {leadPost.readMinutes} {t('menit baca', 'min read')}
                    </span>
                  </div>
                  <h3 className="font-serif text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                    <button
                      type="button"
                      onClick={() => onSelectPost(leadPost)}
                      className="text-left hover:text-[var(--school-primary,#4F46E5)] transition-colors cursor-pointer"
                    >
                      {leadPost.title}
                    </button>
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {leadPost.excerpt}
                  </p>
                </div>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => onSelectPost(leadPost)}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--school-primary,#4F46E5)] hover:underline cursor-pointer"
                  >
                    {t('Baca Artikel Lengkap', 'Read Full Article')}
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </article>

            <div className="lg:col-span-5 divide-y divide-slate-200 dark:divide-slate-800 border-y border-slate-200 dark:border-slate-800 flex flex-col justify-between">
              {secondaryPosts.map((post) => (
                <article key={post.id} className="py-5 first:pt-2 last:pb-2 space-y-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-semibold text-[var(--school-accent,#0284C7)]">
                      {post.type === 'blog' ? t('Blog Edukasi', 'Journal') : t('Berita Kampus', 'News')}
                    </span>
                    <span aria-hidden="true">/</span>
                    <span>{post.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{formatDate(post.createdAt)}</span>
                  </div>
                  <h3 className="font-serif text-xl font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                    <button
                      type="button"
                      onClick={() => onSelectPost(post)}
                      className="text-left hover:text-[var(--school-primary,#4F46E5)] transition-colors cursor-pointer"
                    >
                      {post.title}
                    </button>
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-2">
                    {post.excerpt}
                  </p>
                </article>
              ))}
            </div>
          </div>
        ) : (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            {t('Belum ada berita atau artikel yang diterbitkan.', 'No news or articles published yet.')}
          </div>
        )}
      </section>
    ),

    gallery: (
      <section
        key="gallery"
        className="max-w-6xl mx-auto px-4 sm:px-6 pt-16 border-t border-slate-200 dark:border-slate-800"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs uppercase tracking-widest text-[var(--school-accent,#0284C7)] font-semibold mb-2">
              {t('Dokumentasi Akademik', 'Campus Archive')}
            </p>
            <h2 className="font-serif text-3xl font-semibold text-slate-900 dark:text-slate-50">
              {t('Galeri Kegiatan & Fasilitas', 'Learning Spaces & Activity Gallery')}
            </h2>
          </div>

          <div
            role="tablist"
            aria-label={t('Filter kategori galeri', 'Gallery category filter')}
            className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg"
          >
            {GALLERY_FILTERS.map((cat) => (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={galleryFilter === cat}
                onClick={() => setGalleryFilter(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  galleryFilter === cat
                    ? 'bg-white dark:bg-slate-900 text-[var(--school-primary,#4F46E5)] font-semibold shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {translateGalleryCat(cat)}
              </button>
            ))}
          </div>
        </div>

        {filteredGallery.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {filteredGallery.map((item, idx) => (
              <figure key={item.id} className="group space-y-2.5">
                <button
                  type="button"
                  onClick={() => setLightboxItem(item)}
                  className="w-full aspect-[4/3] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800 block cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--school-primary,#4F46E5)]"
                >
                  <ResilientImage
                    src={item.imageUrl}
                    alt={item.title}
                    className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                  />
                </button>
                <figcaption className="space-y-1">
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    Fig. {idx + 1} · {translateGalleryCat(item.category)} · {item.eventDate}
                  </p>
                  <p className="font-serif text-base font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                    {item.title}
                  </p>
                </figcaption>
              </figure>
            ))}
          </div>
        ) : (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            {t('Belum ada dokumentasi pada kategori ini.', 'No media entries in this category yet.')}
          </div>
        )}
      </section>
    ),

    events: (
      <section
        key="events"
        className="max-w-6xl mx-auto px-4 sm:px-6 pt-16 border-t border-slate-200 dark:border-slate-800"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs uppercase tracking-widest text-[var(--school-accent,#0284C7)] font-semibold mb-2">
              {t('Agenda & Kalender Akademik', 'Academic Schedule & Events')}
            </p>
            <h2 className="font-serif text-3xl font-semibold text-slate-900 dark:text-slate-50">
              {t('Kalender Kegiatan Terdekat', 'Upcoming Campus Calendar')}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('calendar')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--school-primary,#4F46E5)] hover:underline cursor-pointer shrink-0"
          >
            {t('Buka Kalender & Unduhan Lengkap', 'Open Full Calendar & Files')}
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {events.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {events.slice(0, 3).map((ev) => (
              <article
                key={ev.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2.5"
              >
                <p className="font-mono text-xs text-[var(--school-accent,#0284C7)] font-semibold tabular-nums">
                  {ev.eventDate} · {ev.category}
                </p>
                <h3 className="font-serif text-lg font-semibold text-slate-900 dark:text-slate-100">
                  {ev.title}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-2">
                  {ev.description}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 pt-1">
                  {t('Lokasi', 'Location')}:{' '}
                  <span className="font-medium text-slate-900 dark:text-slate-200">
                    {ev.location}
                  </span>
                </p>
              </article>
            ))}
          </div>
        ) : (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 text-sm text-slate-600 dark:text-slate-300 flex items-center justify-between gap-4">
            <span>
              {t(
                'Belum ada agenda terdekat yang diterbitkan. Lihat jadwal lengkap di halaman Kalender.',
                'No upcoming events listed yet. Check the full schedule in Calendar.'
              )}
            </span>
            <button
              type="button"
              onClick={() => onNavigate('calendar')}
              className="text-xs font-semibold text-[var(--school-primary,#4F46E5)] hover:underline shrink-0 cursor-pointer"
            >
              {t('Lihat Kalender', 'View Calendar')}
            </button>
          </div>
        )}
      </section>
    ),

    downloads: (
      <section
        key="downloads"
        className="max-w-6xl mx-auto px-4 sm:px-6 pt-16 border-t border-slate-200 dark:border-slate-800"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-xs uppercase tracking-widest text-[var(--school-accent,#0284C7)] font-semibold mb-2">
              {t('Arsip Resmi & Panduan Akademik', 'Official Forms & Handbooks')}
            </p>
            <h2 className="font-serif text-3xl font-semibold text-slate-900 dark:text-slate-50">
              {t('Kotak Unduhan Dokumen', 'Document Download Center')}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('calendar')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--school-primary,#4F46E5)] hover:underline cursor-pointer shrink-0"
          >
            {t('Semua Dokumen Unduhan', 'Browse All Downloads')}
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {downloads.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {downloads.slice(0, 4).map((docItem) => (
              <div
                key={docItem.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <FileText className="w-5 h-5 text-[var(--school-primary,#4F46E5)] shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <h3 className="font-serif text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {docItem.title}
                    </h3>
                    <p className="font-mono text-xs text-slate-500 dark:text-slate-400 truncate">
                      {docItem.mimeType} · {formatBytes(docItem.sizeBytes)}
                    </p>
                  </div>
                </div>
                <a
                  href={docItem.cdnUrl || docItem.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-slate-300 dark:border-slate-700 rounded-lg hover:border-[var(--school-primary,#4F46E5)] text-slate-900 dark:text-slate-100 shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  {t('Unduh', 'Download')}
                </a>
              </div>
            ))}
          </div>
        ) : (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 text-sm text-slate-600 dark:text-slate-300 flex items-center justify-between gap-4">
            <span>
              {t(
                'Dokumen resmi (formulir admisi, brosur, silabus, kalender akademik) tersedia di halaman Unduhan.',
                'Official institution forms, handbooks, and academic brochures are available in the Downloads directory.'
              )}
            </span>
            <button
              type="button"
              onClick={() => onNavigate('calendar')}
              className="text-xs font-semibold text-[var(--school-primary,#4F46E5)] hover:underline shrink-0 cursor-pointer"
            >
              {t('Buka Arsip Unduhan', 'Open Downloads')}
            </button>
          </div>
        )}
      </section>
    ),

    map: <SchoolMapSection key="map" settings={settings} />,
  };

  return (
    <div className="space-y-20 pb-8">
      {sectionOrder.map((secId) => sectionsMap[secId] || null)}

      {/* Lightbox Modal for Gallery */}
      {lightboxItem && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={lightboxItem.title}
          onClick={() => setLightboxItem(null)}
        >
          <div
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl max-w-3xl w-full overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {translateGalleryCat(lightboxItem.category)} · {lightboxItem.eventDate}
                </p>
                <h3 className="font-serif text-lg font-semibold text-slate-900 dark:text-slate-100">
                  {lightboxItem.title}
                </h3>
              </div>
              <button
                type="button"
                aria-label={t('Tutup tampilan foto', 'Close photo preview')}
                onClick={() => setLightboxItem(null)}
                className="w-10 h-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 flex items-center justify-center text-slate-900 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="aspect-[16/10] bg-slate-100 dark:bg-slate-800">
              <ResilientImage
                src={lightboxItem.imageUrl}
                alt={lightboxItem.title}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="px-6 py-4 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {lightboxItem.caption}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

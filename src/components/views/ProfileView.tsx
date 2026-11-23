import { useState } from 'react';
import { X } from 'lucide-react';
import type {
  GalleryCategory,
  GalleryItem,
  RouteView,
  SiteSettings,
  Teacher,
} from '../../types.ts';
import { SCHOOL_ASSETS } from '../../data/seedData.ts';
import { useDemo } from '../../contexts/DemoContext.tsx';
import { ResilientImage } from '../ResilientImage.tsx';

interface ProfileViewProps {
  settings: SiteSettings;
  teachers: Teacher[];
  gallery: GalleryItem[];
  onNavigate: (view: RouteView) => void;
}

const GALLERY_FILTERS: ('Semua' | GalleryCategory)[] = [
  'Semua',
  'Kegiatan Belajar',
  'Lomba & Prestasi',
  'Pentas Seni',
  'Lingkungan Sekolah',
];

export function ProfileView({
  settings,
  teachers,
  gallery,
  onNavigate,
}: ProfileViewProps) {
  const { t, tenant, deployMode } = useDemo();
  const [filter, setFilter] = useState<'Semua' | GalleryCategory>('Semua');
  const [selectedImage, setSelectedImage] = useState<GalleryItem | null>(null);

  const visibleGallery =
    filter === 'Semua' ? gallery : gallery.filter((item) => item.category === filter);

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

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 space-y-16">
      {/* Header & Institutional Identity */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start pb-12 border-b border-slate-200 dark:border-slate-800">
        <div className="lg:col-span-7 space-y-4">
          <p className="text-xs uppercase tracking-widest text-[var(--school-accent,#0284C7)] font-semibold">
            {t('Profil Lembaga Pendidikan', 'Institution Profile')} · {t(tenant.levelLabelId, tenant.levelLabelEn)}
          </p>
          <h1 className="font-serif text-3xl sm:text-5xl font-semibold text-slate-900 dark:text-slate-50 leading-tight">
            {settings.schoolName}
          </h1>
          <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
            {t(
              `Institusi pendidikan modern yang beroperasi di atas platform WiyataxLMS (${deployMode === 'saas' ? 'Mode SaaS Multi-Tenant' : 'Node Self-Hosted'}). Berlokasi di ${settings.address} dengan komitmen terhadap pembelajaran kolaboratif dan tata kelola akademik transparan.`,
              `Modern academic institution powered by WiyataxLMS (${deployMode === 'saas' ? 'Multi-Tenant SaaS Cloud' : 'Self-Hosted Node'}). Located at ${settings.address}, committed to collaborative learning and transparent academic governance.`
            )}
          </p>
        </div>

        {/* Institutional Metadata Definition List */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <h2 className="text-xs uppercase tracking-widest text-slate-500 dark:text-slate-400 font-semibold pb-3 border-b border-slate-200 dark:border-slate-800">
            {t('Identitas Resmi Satuan Pendidikan', 'Official Institution Registry')}
          </h2>
          <dl className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-slate-500 dark:text-slate-400">{t('ID Lembaga / NPSN', 'Institution ID')}</dt>
              <dd className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                {settings.npsn}
              </dd>
            </div>
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-slate-500 dark:text-slate-400">{t('Akreditasi', 'Accreditation')}</dt>
              <dd className="font-medium text-slate-900 dark:text-slate-100 text-right">
                {settings.accreditation}
              </dd>
            </div>
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-slate-500 dark:text-slate-400">{t('Kurikulum', 'Curriculum')}</dt>
              <dd className="font-medium text-slate-900 dark:text-slate-100 text-right">
                {settings.curriculum}
              </dd>
            </div>
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-slate-500 dark:text-slate-400">{t('Jam Layanan', 'Service Hours')}</dt>
              <dd className="font-medium text-slate-900 dark:text-slate-100 text-right tabular-nums">
                {settings.operatingHours}
              </dd>
            </div>
          </dl>
        </div>
      </section>

      {/* Visi & Misi */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 pb-12 border-b border-slate-200 dark:border-slate-800">
        <div className="lg:col-span-5 bg-slate-100/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 space-y-4">
          <p className="text-xs uppercase tracking-widest text-[var(--school-accent,#0284C7)] font-semibold">
            {t('Visi Lembaga', 'Institutional Vision')}
          </p>
          <blockquote className="font-serif text-xl sm:text-2xl italic text-slate-900 dark:text-slate-100 leading-relaxed">
            “{settings.vision}”
          </blockquote>
        </div>

        <div className="lg:col-span-7 space-y-4">
          <p className="text-xs uppercase tracking-widest text-[var(--school-accent,#0284C7)] font-semibold">
            {t('Misi Pendidikan', 'Educational Mission')}
          </p>
          <ol className="divide-y divide-slate-200 dark:divide-slate-800 border-y border-slate-200 dark:border-slate-800">
            {settings.mission.map((item, idx) => (
              <li key={idx} className="py-4 flex items-start gap-4">
                <span className="font-mono text-xs font-semibold text-[var(--school-primary,#4F46E5)] tabular-nums pt-0.5 shrink-0">
                  {String(idx + 1).padStart(2, '0')}.
                </span>
                <span className="text-sm sm:text-base text-slate-800 dark:text-slate-200 leading-relaxed">
                  {item}
                </span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Tenaga Pendidik */}
      <section className="space-y-8 pb-12 border-b border-slate-200 dark:border-slate-800">
        <div>
          <p className="text-xs uppercase tracking-widest text-[var(--school-accent,#0284C7)] font-semibold mb-2">
            {t('Pendidik & Tenaga Akademik', 'Faculty & Academic Leadership')}
          </p>
          <h2 className="font-serif text-3xl font-semibold text-slate-900 dark:text-slate-50">
            {t('Profil Pimpinan & Dewan Pengajar', 'Leadership & Faculty Directory')}
          </h2>
        </div>

        {teachers.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {teachers.map((teacher) => {
              const imgUrl = teacher.photoUrl || SCHOOL_ASSETS.crest;
              const isLogo = imgUrl.endsWith('.svg') || imgUrl.includes('wiyatax-logo');
              return (
                <article
                  key={teacher.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col"
                >
                  <div className="aspect-[4/3] bg-slate-100 dark:bg-slate-800 overflow-hidden border-b border-slate-200 dark:border-slate-800 flex items-center justify-center">
                    <ResilientImage
                      src={imgUrl}
                      alt={teacher.name}
                      className={
                        isLogo ? 'w-full h-full object-contain p-8' : 'w-full h-full object-cover'
                      }
                    />
                  </div>
                  <div className="p-6 space-y-2 flex-1">
                    <p className="text-xs text-[var(--school-accent,#0284C7)] font-semibold">
                      {teacher.role}
                    </p>
                    <h3 className="font-serif text-xl font-semibold text-slate-900 dark:text-slate-100">
                      {teacher.name}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {teacher.qualification}
                    </p>
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed pt-2">
                      {teacher.bio}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {t('Data pendidik sedang diperbarui.', 'Faculty directory is being updated.')}
          </p>
        )}
      </section>

      {/* Galeri Lengkap */}
      <section className="space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-widest text-[var(--school-accent,#0284C7)] font-semibold mb-2">
              {t('Arsip Foto Kegiatan', 'Campus Visual Archive')}
            </p>
            <h2 className="font-serif text-3xl font-semibold text-slate-900 dark:text-slate-50">
              {t('Galeri Fasilitas & Aktivitas', 'Spaces & Activity Gallery')}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg">
            {GALLERY_FILTERS.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setFilter(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filter === cat
                    ? 'bg-white dark:bg-slate-900 text-[var(--school-primary,#4F46E5)] font-semibold shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {translateGalleryCat(cat)}
              </button>
            ))}
          </div>
        </div>

        {visibleGallery.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {visibleGallery.map((item, idx) => (
              <figure
                key={item.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setSelectedImage(item)}
                  className="w-full aspect-[4/3] bg-slate-100 dark:bg-slate-800 block overflow-hidden cursor-pointer"
                >
                  <ResilientImage
                    src={item.imageUrl}
                    alt={item.title}
                    className="w-full h-full object-cover hover:scale-[1.03] transition-transform duration-200"
                  />
                </button>
                <figcaption className="p-5 space-y-1.5">
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    Fig. {idx + 1} · {translateGalleryCat(item.category)} · {item.eventDate}
                  </p>
                  <h3 className="font-serif text-lg font-semibold text-slate-900 dark:text-slate-100">
                    {item.title}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {item.caption}
                  </p>
                </figcaption>
              </figure>
            ))}
          </div>
        ) : (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            {t('Belum ada foto pada kategori ini.', 'No photos in this category yet.')}
          </div>
        )}

        <div className="bg-slate-100/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h3 className="font-serif text-xl font-semibold text-slate-900 dark:text-slate-100">
              {t('Ingin mendaftar atau menjadwalkan kunjungan?', 'Ready to apply or book a campus tour?')}
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
              {t(
                `Formulir pendaftaran online Tahun Akademik ${settings.academicYear} tersedia langsung melalui modul Admissions.`,
                `Online admissions for Academic Year ${settings.academicYear} are live and backed by instant tracking codes.`
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('ppdb')}
            className="px-5 py-2.5 bg-[var(--school-primary,#4F46E5)] text-white text-sm font-semibold rounded-lg hover:opacity-95 transition-opacity shrink-0 cursor-pointer"
          >
            {t('Buka Pendaftaran Online', 'Open Online Admissions')}
          </button>
        </div>
      </section>

      {selectedImage && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setSelectedImage(null)}
        >
          <div
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl max-w-3xl w-full overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {translateGalleryCat(selectedImage.category)} · {selectedImage.eventDate}
                </p>
                <h3 className="font-serif text-lg font-semibold text-slate-900 dark:text-slate-100">
                  {selectedImage.title}
                </h3>
              </div>
              <button
                type="button"
                aria-label={t('Tutup foto', 'Close preview')}
                onClick={() => setSelectedImage(null)}
                className="w-10 h-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="aspect-[16/10] bg-slate-100 dark:bg-slate-800">
              <ResilientImage
                src={selectedImage.imageUrl}
                alt={selectedImage.title}
                className="w-full h-full object-cover"
              />
            </div>
            <p className="px-6 py-4 text-sm text-slate-600 dark:text-slate-300">
              {selectedImage.caption}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

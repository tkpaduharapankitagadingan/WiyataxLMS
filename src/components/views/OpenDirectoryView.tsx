import { useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import { ArrowRight, Lock, LogIn, Search, ShieldCheck, Users } from 'lucide-react';
import type {
  DirectoryCategory,
  DirectoryEntry,
  DirectoryVisibility,
  RouteView,
  UserRole,
} from '../../types.ts';
import { formatAuthErrorMessage, signInWithGoogle } from '../../firebase.ts';
import { useDemo } from '../../contexts/DemoContext.tsx';

interface OpenDirectoryViewProps {
  entries: DirectoryEntry[];
  globalMode: DirectoryVisibility;
  user: User | null;
  userRole: UserRole | null;
  onNavigate: (view: RouteView, extra?: { creatorUsername?: string }) => void;
}

export function OpenDirectoryView({
  entries,
  globalMode,
  user,
  userRole,
  onNavigate,
}: OpenDirectoryViewProps) {
  const { t } = useDemo();
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<'all' | DirectoryCategory>('all');
  const [authError, setAuthError] = useState<string | null>(null);

  const isInternal =
    userRole === 'admin' ||
    userRole === 'teacher' ||
    userRole === 'staff' ||
    userRole === 'student' ||
    userRole === 'parent';

  const blockedByGlobalMode =
    (globalMode === 'logged_in_only' && !user) ||
    (globalMode === 'internal_only' && !isInternal);

  const visibleEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((item) => {
      if (!item.published) return false;
      if (item.visibility === 'internal_only' && !isInternal) return false;
      if (item.visibility === 'logged_in_only' && !user) return false;
      const matchesCat = catFilter === 'all' || item.category === catFilter;
      const matchesQ =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.authorOrUnit.toLowerCase().includes(q);
      return matchesCat && matchesQ;
    });
  }, [entries, isInternal, user, search, catFilter]);

  const handleGoogleLogin = async () => {
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(formatAuthErrorMessage(err).message);
    }
  };

  const modeDescription =
    globalMode === 'public'
      ? t('Terbuka untuk Publik (Publik · Login · Internal sesuai item)', 'Public Access Mode')
      : globalMode === 'logged_in_only'
        ? t('Khusus Pengguna Login (Siswa, Kepsek/Admin, Staf, Wali & Public)', 'Authenticated Users Only')
        : t('Terbatas Anggota Internal Institusi', 'Internal School Members Only');

  const visibilityLabel = (v: DirectoryVisibility) => {
    if (v === 'public') return t('Publik', 'Public');
    if (v === 'logged_in_only') return t('Wajib Login', 'Logged-In');
    return t('Internal Kampus', 'Internal Only');
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      <header className="pb-6 border-b border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2">
            <p className="text-xs uppercase tracking-widest text-[var(--school-accent,#0284C7)] font-semibold">
              {t('Open Directory & Direktori Civitas', 'Open Institutional Directory')}
            </p>
            <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-slate-900 dark:text-slate-50">
              {t('Direktori Layanan, Pengajar & Kreator', 'Services, Faculty & Creator Directory')}
            </h1>
          </div>
          <div className="px-3.5 py-2 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 inline-flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[var(--school-primary,#4F46E5)]" />
            <span>{modeDescription}</span>
          </div>
        </div>
        <p className="text-sm text-slate-600 dark:text-slate-300 max-w-3xl">
          {t(
            'Akses direktori mengikuti kebijakan keamanan administrator: entri Publik terbuka untuk semua, entri Login terbuka bagi akun Siswa, Kepsek/Admin, maupun pengunjung Public terautentikasi, dan entri Internal diproteksi dari pengunjung publik.',
            'Directory access enforces institutional visibility tiers across anonymous visitors, authenticated Public accounts, and internal members.'
          )}
        </p>
      </header>

      {blockedByGlobalMode ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 max-w-2xl mx-auto text-center space-y-4">
          <Lock className="w-10 h-10 mx-auto text-[var(--school-primary,#4F46E5)]" />
          <h2 className="font-serif text-2xl font-semibold text-slate-900 dark:text-slate-100">
            {!user
              ? t('Autentikasi Diperlukan untuk Membuka Direktori', 'Sign-In Required to View Directory')
              : t('Direktori Dibatasi Khusus Anggota Internal', 'Restricted to Internal Campus Members')}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {!user
              ? t(
                  'Administrator mengaktifkan mode Logged-In Only. Silakan login dengan akun Google (otomatis terdaftar sebagai Public/Siswa/Staf/Kepsek sesuai hak akses).',
                  'Administrator enabled Logged-In Only mode. Please sign in with Google to continue.'
                )
              : t(
                  'Akun Anda berstatus Public Visitor. Direktori saat ini dikunci khusus untuk peran Siswa, Wali, Guru, Staf, atau Kepala Sekolah.',
                  'Your account currently holds a Public role while this directory is restricted to internal school members.'
                )}
          </p>
          {authError && <p className="text-xs text-rose-600">{authError}</p>}
          {!user && (
            <button
              type="button"
              onClick={() => void handleGoogleLogin()}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[var(--school-primary,#4F46E5)] text-white text-sm font-semibold rounded-lg cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              {t('Login Google Sekarang', 'Sign In with Google')}
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
            <div className="flex flex-wrap gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg self-start">
              {(
                [
                  'all',
                  'Unit & Pengajar',
                  'Silabus & Kurikulum',
                  'Karya Siswa',
                  'Sumber Belajar Terbuka',
                ] as const
              ).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCatFilter(cat)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                    catFilter === cat
                      ? 'bg-white dark:bg-slate-900 text-[var(--school-primary,#4F46E5)] font-semibold shadow-xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {cat === 'all' ? t('Semua Kategori', 'All Categories') : cat}
                </button>
              ))}
            </div>

            <div className="relative w-full md:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('Cari nama, unit, atau jurusan...', 'Search directory...')}
                className="w-full pl-9 pr-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {visibleEntries.map((item) => (
              <article
                key={item.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-semibold text-[var(--school-accent,#0284C7)]">
                      {item.category}
                    </span>
                    <span className="font-mono">{visibilityLabel(item.visibility)}</span>
                  </div>
                  <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    {item.title}
                  </h2>
                  <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    {item.authorOrUnit}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    {item.summary}
                  </p>
                </div>

                {item.resourceUrl && (
                  item.resourceUrl.startsWith('http') ? (
                    <a
                      href={item.resourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--school-primary,#4F46E5)] hover:underline self-start"
                    >
                      {t('Kunjungi Tautan Terkait', 'Open Resource')}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        if (item.resourceUrl?.startsWith('/u/')) {
                          onNavigate('creator', { creatorUsername: item.resourceUrl.slice(3) });
                        } else if (item.resourceUrl === '/profil') {
                          onNavigate('profile');
                        } else if (item.resourceUrl === '/chat') {
                          onNavigate('chat');
                        } else if (item.resourceUrl === '/class') {
                          onNavigate('class');
                        } else if (item.resourceUrl === '/opac') {
                          onNavigate('opac');
                        } else if (item.resourceUrl === '/jurnal') {
                          onNavigate('journal');
                        } else {
                          onNavigate('help');
                        }
                      }}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--school-primary,#4F46E5)] hover:underline cursor-pointer self-start"
                    >
                      {t('Kunjungi Tautan Terkait', 'Open Profile / Service')}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )
                )}
              </article>
            ))}

            {visibleEntries.length === 0 && (
              <div className="col-span-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-2">
                <Users className="w-8 h-8 mx-auto text-slate-400" />
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  {t('Tidak ada entri direktori yang cocok dengan filter atau tingkat akses Anda.', 'No directory entries match your query or permission tier.')}
                </p>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

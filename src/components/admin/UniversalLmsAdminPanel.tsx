import { useEffect, useState, type FormEvent } from 'react';
import {
  Archive,
  BookOpen,
  Check,
  Save,
  Sliders,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type {
  AcademicRepoType,
  AcademicRepositoryItem,
  DirectoryCategory,
  DirectoryEntry,
  DirectoryVisibility,
  FeatureFlagsConfig,
  OpacBook,
  OpacFormat,
  OpacLoanRequest,
  StudentPubPlacement,
  StudentPublication,
} from '../../types.ts';
import {
  deleteAcademicRepoItem,
  deleteDirectoryEntry,
  deleteOpacBook,
  reviewStudentPublication,
  saveAcademicRepoItem,
  saveDirectoryEntry,
  saveFeatureFlags,
  saveOpacBook,
  subscribeAllStudentPublications,
  subscribeOpacLoans,
  updateOpacLoanStatus,
} from '../../services/lmsService.ts';
import { writeAuditLog } from '../../services/ecosystemService.ts';
import { useDemo } from '../../contexts/DemoContext.tsx';

interface UniversalLmsAdminPanelProps {
  actorEmail: string;
  actorRole: 'admin' | 'teacher' | 'staff';
  featureFlags: FeatureFlagsConfig;
  directoryEntries: DirectoryEntry[];
  opacBooks: OpacBook[];
  academicRepos: AcademicRepositoryItem[];
  onToast: (type: 'ok' | 'err', text: string) => void;
}

export function UniversalLmsAdminPanel({
  actorEmail,
  actorRole,
  featureFlags,
  directoryEntries,
  opacBooks,
  academicRepos,
  onToast,
}: UniversalLmsAdminPanelProps) {
  const { t } = useDemo();
  const isAdmin = actorRole === 'admin';
  const [subTab, setSubTab] = useState<'flags' | 'student_blog' | 'opac' | 'directory' | 'journal'>(
    isAdmin ? 'flags' : 'student_blog'
  );

  // Feature Flags Draft
  const [flagsDraft, setFlagsDraft] = useState<FeatureFlagsConfig>(featureFlags);
  const [savingFlags, setSavingFlags] = useState(false);

  // Student Publications moderation
  const [studentPubs, setStudentPubs] = useState<StudentPublication[]>([]);
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [reviewPlacements, setReviewPlacements] = useState<Record<string, StudentPubPlacement>>({});

  // OPAC Form + Loans
  const [loans, setLoans] = useState<OpacLoanRequest[]>([]);
  const [bookTitle, setBookTitle] = useState('');
  const [bookAuthor, setBookAuthor] = useState('');
  const [bookIsbn, setBookIsbn] = useState('');
  const [bookCall, setBookCall] = useState('');
  const [bookPublisher, setBookPublisher] = useState('');
  const [bookCategory, setBookCategory] = useState('Umum & Referensi');
  const [bookFormat, setBookFormat] = useState<OpacFormat>('Fisik');
  const [bookShelf, setBookShelf] = useState('Rak A-01');
  const [bookCopies, setBookCopies] = useState(5);
  const [bookEbookUrl, setBookEbookUrl] = useState('');
  const [bookSynopsis, setBookSynopsis] = useState('');

  // Directory Form
  const [dirName, setDirName] = useState('');
  const [dirCategory, setDirCategory] = useState<DirectoryCategory>('Unit & Pengajar');
  const [dirRoleLabel, setDirRoleLabel] = useState('');
  const [dirDept, setDirDept] = useState('');
  const [dirVisibility, setDirVisibility] = useState<DirectoryVisibility>('public');
  const [dirHint, setDirHint] = useState('');
  const [dirUrl, setDirUrl] = useState('');

  // Academic Repo Form
  const [repoType, setRepoType] = useState<AcademicRepoType>('journal_ojs');
  const [repoTitle, setRepoTitle] = useState('');
  const [repoAuthors, setRepoAuthors] = useState('');
  const [repoDept, setRepoDept] = useState('');
  const [repoHandle, setRepoHandle] = useState('');
  const [repoUrl, setRepoUrl] = useState('');
  const [repoAbstract, setRepoAbstract] = useState('');

  useEffect(() => {
    setFlagsDraft(featureFlags);
  }, [featureFlags]);

  useEffect(() => {
    const u1 = subscribeAllStudentPublications(setStudentPubs, () => {});
    const u2 = subscribeOpacLoans(true, actorEmail, setLoans, () => {});
    return () => {
      u1();
      u2();
    };
  }, [actorEmail]);

  const handleSaveFlags = async (e: FormEvent) => {
    e.preventDefault();
    setSavingFlags(true);
    try {
      await saveFeatureFlags({
        virtualClass: flagsDraft.virtualClass,
        multiRoleChat: flagsDraft.multiRoleChat,
        studentBlog: flagsDraft.studentBlog,
        creatorPages: flagsDraft.creatorPages,
        openDirectory: flagsDraft.openDirectory,
        directoryAccessMode: flagsDraft.directoryAccessMode,
        opacLibrary: flagsDraft.opacLibrary,
        journalRepo: flagsDraft.journalRepo,
        publicComments: flagsDraft.publicComments,
        emailNotifications: flagsDraft.emailNotifications,
        emailWebhookUrl: flagsDraft.emailWebhookUrl || '',
        emailSenderLabel: flagsDraft.emailSenderLabel || 'WiyataxLMS Academic Notification',
        updatedBy: actorEmail,
      });
      await writeAuditLog({
        actorEmail,
        actorRole,
        action: 'update_feature_flags',
        targetCollection: 'feature_flags',
        targetId: 'main',
        summary: `Updated Universal LMS toggles (dir=${flagsDraft.directoryAccessMode})`,
      });
      onToast('ok', t('Konfigurasi modul On/Off berhasil disimpan.', 'Feature flags saved.'));
    } catch (err) {
      onToast('err', err instanceof Error ? err.message : t('Gagal menyimpan modul.', 'Save failed.'));
    } finally {
      setSavingFlags(false);
    }
  };

  const handleReviewStudentPub = async (
    pub: StudentPublication,
    status: 'approved' | 'needs_revision' | 'rejected'
  ) => {
    try {
      const chosenPlacement = reviewPlacements[pub.id] || pub.targetPlacement || 'both';
      const note = reviewNotes[pub.id] ?? pub.reviewerNote ?? '';
      await reviewStudentPublication({
        pubId: pub.id,
        status,
        targetPlacement: chosenPlacement,
        reviewerNote: note,
        reviewerName: actorEmail,
      });
      onToast('ok', `${pub.title} → ${status}`);
    } catch (err) {
      onToast('err', err instanceof Error ? err.message : t('Gagal memoderasi tulisan.', 'Review failed.'));
    }
  };

  const handleAddBook = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await saveOpacBook({
        title: bookTitle,
        author: bookAuthor,
        isbn: bookIsbn,
        ddcCode: bookCall,
        category: bookCategory,
        publisher: bookPublisher || 'Pustaka Sekolah',
        publishYear: '2026',
        shelfLocation: bookShelf,
        format: bookFormat,
        ebookUrl: bookEbookUrl,
        coverUrl: '',
        totalCopies: bookCopies,
        availableCopies: bookCopies,
        synopsis: bookSynopsis,
        published: true,
      });
      setBookTitle('');
      setBookAuthor('');
      setBookIsbn('');
      setBookCall('');
      setBookSynopsis('');
      setBookEbookUrl('');
      onToast('ok', t('Buku ditambahkan ke katalog OPAC.', 'OPAC book added.'));
    } catch (err) {
      onToast('err', err instanceof Error ? err.message : t('Gagal menambah buku.', 'Failed to add book.'));
    }
  };

  const handleAddDirectory = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await saveDirectoryEntry({
        title: dirName,
        category: dirCategory,
        summary: dirHint || dirDept,
        authorOrUnit: dirRoleLabel || dirDept,
        resourceUrl: dirUrl,
        visibility: dirVisibility,
        published: true,
        createdBy: actorEmail,
      });
      setDirName('');
      setDirRoleLabel('');
      setDirDept('');
      setDirHint('');
      setDirUrl('');
      onToast('ok', t('Entri direktori ditambahkan.', 'Directory entry added.'));
    } catch (err) {
      onToast('err', err instanceof Error ? err.message : t('Gagal menambah direktori.', 'Failed to add entry.'));
    }
  };

  const handleAddRepo = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await saveAcademicRepoItem({
        repoType,
        title: repoTitle,
        subtitleOrJournal: repoDept || 'Publikasi Ilmiah Institusi',
        authors: repoAuthors,
        year: '2026',
        facultyOrUnit: repoDept,
        issnOrIdentifier: repoHandle,
        abstract: repoAbstract,
        externalUrl: repoUrl,
        isDummyShowcase: false,
        published: true,
      });
      setRepoTitle('');
      setRepoAuthors('');
      setRepoDept('');
      setRepoHandle('');
      setRepoUrl('');
      setRepoAbstract('');
      onToast('ok', t('Item Jurnal/Repositori ditambahkan.', 'Repository item added.'));
    } catch (err) {
      onToast('err', err instanceof Error ? err.message : t('Gagal menyimpan item repositori.', 'Failed to add repository item.'));
    }
  };

  const cardClass =
    'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6';
  const inputClass =
    'w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg self-start">
        {isAdmin && (
          <button
            type="button"
            onClick={() => setSubTab('flags')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
              subTab === 'flags'
                ? 'bg-white dark:bg-slate-900 text-[var(--school-primary,#4F46E5)] font-semibold shadow-xs'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            {t('Sakelar Fitur (On/Off)', 'Feature Switches')}
          </button>
        )}
        <button
          type="button"
          onClick={() => setSubTab('student_blog')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
            subTab === 'student_blog'
              ? 'bg-white dark:bg-slate-900 text-[var(--school-primary,#4F46E5)] font-semibold shadow-xs'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          {t('Moderasi Blog Siswa', 'Student Blog Review')} ({studentPubs.filter((p) => p.status === 'pending_review').length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('opac')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
            subTab === 'opac'
              ? 'bg-white dark:bg-slate-900 text-[var(--school-primary,#4F46E5)] font-semibold shadow-xs'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5" />
          OPAC ({opacBooks.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('directory')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
            subTab === 'directory'
              ? 'bg-white dark:bg-slate-900 text-[var(--school-primary,#4F46E5)] font-semibold shadow-xs'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          {t('Open Directory', 'Open Directory')} ({directoryEntries.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('journal')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
            subTab === 'journal'
              ? 'bg-white dark:bg-slate-900 text-[var(--school-primary,#4F46E5)] font-semibold shadow-xs'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <Archive className="w-3.5 h-3.5" />
          {t('Jurnal OJS & Skripsi', 'Journal & Repo')} ({academicRepos.length})
        </button>
      </div>

      {/* 1. FEATURE FLAGS ON/OFF */}
      {subTab === 'flags' && isAdmin && (
        <form onSubmit={handleSaveFlags} className={`${cardClass} space-y-5`}>
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              {t('Kontrol On/Off Modul Universal LMS & Email Webhook', 'Universal LMS Module Switches')}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {t(
                'Aktifkan atau nonaktifkan setiap fitur sesuai jenjang sekolah (PAUD, K-12, maupun Universitas). Perubahan berlaku real-time ke seluruh navigasi & pengaman rute.',
                'Toggle Universal LMS modules dynamically for preschool, K-12, or higher-education deployments.'
              )}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            {(
              [
                ['virtualClass', 'Virtual Class (/class) + CBT + Presensi'],
                ['multiRoleChat', 'Chat Lintas Peran (/chat)'],
                ['studentBlog', 'Blog Siswa Terkurasi'],
                ['creatorPages', 'Halaman Kreator Siswa (/u/$user)'],
                ['openDirectory', 'Open Directory (/direktori)'],
                ['opacLibrary', 'Perpustakaan OPAC (/opac)'],
                ['journalRepo', 'Home Jurnal OJS & Repositori (/jurnal)'],
                ['publicComments', 'Komentar Artikel (Role Public)'],
                ['emailNotifications', 'Notifikasi Email + Web'],
              ] as const
            ).map(([key, label]) => (
              <label
                key={key}
                className="flex items-center justify-between gap-3 p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 cursor-pointer"
              >
                <span className="font-medium text-slate-800 dark:text-slate-200">{label}</span>
                <input
                  type="checkbox"
                  checked={Boolean(flagsDraft[key])}
                  onChange={(e) =>
                    setFlagsDraft((prev) => ({ ...prev, [key]: e.target.checked }))
                  }
                />
              </label>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {t('Kebijakan Akses Open Directory', 'Directory Global Access Tier')}
              </label>
              <select
                value={flagsDraft.directoryAccessMode}
                onChange={(e) =>
                  setFlagsDraft((prev) => ({
                    ...prev,
                    directoryAccessMode: e.target.value as DirectoryVisibility,
                  }))
                }
                className={inputClass}
              >
                <option value="public">{t('Public (Sesuai visibilitas per entri)', 'Public')}</option>
                <option value="logged_in_only">
                  {t('Logged-In Only (Siswa, Kepsek, Guru, Public login)', 'Logged-In Only')}
                </option>
                <option value="internal_only">{t('Internal Only (Tanpa Public)', 'Internal Only')}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {t('Webhook Notifikasi Email Opsional (HTTPS)', 'Optional Email Webhook URL')}
              </label>
              <input
                type="url"
                value={flagsDraft.emailWebhookUrl || ''}
                onChange={(e) =>
                  setFlagsDraft((prev) => ({ ...prev, emailWebhookUrl: e.target.value }))
                }
                placeholder="https://hook.make.com/... (kosongkan jika pakai RESEND_API_KEY)"
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {t('Label Pengirim Email', 'Email Sender Label')}
              </label>
              <input
                type="text"
                value={flagsDraft.emailSenderLabel || ''}
                onChange={(e) =>
                  setFlagsDraft((prev) => ({ ...prev, emailSenderLabel: e.target.value }))
                }
                className={inputClass}
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={savingFlags}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[var(--school-primary,#4F46E5)] text-white text-xs font-semibold rounded-lg cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {savingFlags ? t('Menyimpan...', 'Saving...') : t('Simpan Konfigurasi Modul', 'Save Feature Flags')}
          </button>
        </form>
      )}

      {/* 2. STUDENT BLOG MODERATION */}
      {subTab === 'student_blog' && (
        <div className={`${cardClass} space-y-4`}>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            {t('Antrean Review Karya & Blog Siswa', 'Student Blog Moderation Queue')} ({studentPubs.length})
          </h2>
          {studentPubs.length === 0 ? (
            <p className="text-xs text-slate-500">{t('Belum ada artikel siswa.', 'No student articles yet.')}</p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {studentPubs.map((pub) => (
                <div key={pub.id} className="py-4 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-mono text-[var(--school-accent,#0284C7)]">
                        /u/{pub.authorUsername}/{pub.urlSlug} · Status: {pub.status.toUpperCase()}
                      </p>
                      <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                        {pub.title}
                      </h3>
                      <p className="text-xs text-slate-500">
                        {pub.authorName} · {pub.category}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{pub.excerpt}</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                    <select
                      value={reviewPlacements[pub.id] || pub.targetPlacement}
                      onChange={(e) =>
                        setReviewPlacements((prev) => ({
                          ...prev,
                          [pub.id]: e.target.value as StudentPubPlacement,
                        }))
                      }
                      className={inputClass}
                    >
                      <option value="both">Terbit di /u/$user + Berita Utama</option>
                      <option value="creator_page">Hanya di /u/$user</option>
                      <option value="main_blog">Hanya di Berita Utama</option>
                    </select>
                    <input
                      type="text"
                      value={reviewNotes[pub.id] ?? pub.reviewerNote ?? ''}
                      onChange={(e) =>
                        setReviewNotes((prev) => ({ ...prev, [pub.id]: e.target.value }))
                      }
                      placeholder="Catatan reviewer / revisi untuk siswa..."
                      className={`md:col-span-2 ${inputClass}`}
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void handleReviewStudentPub(pub, 'approved')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-emerald-600 text-white rounded-lg cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      {t('Setujui & Terbitkan', 'Approve & Publish')}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleReviewStudentPub(pub, 'needs_revision')}
                      className="px-3 py-1.5 text-xs font-semibold border border-amber-500 text-amber-700 dark:text-amber-300 rounded-lg cursor-pointer"
                    >
                      {t('Minta Revisi', 'Needs Revision')}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleReviewStudentPub(pub, 'rejected')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold border border-rose-500 text-rose-700 dark:text-rose-300 rounded-lg cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      {t('Tolak', 'Reject')}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 3. OPAC MANAGEMENT & LOANS */}
      {subTab === 'opac' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form onSubmit={handleAddBook} className={`lg:col-span-5 ${cardClass} space-y-3`}>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              {t('Tambah Koleksi Buku OPAC', 'Add OPAC Catalog Item')}
            </h2>
            <input
              type="text"
              required
              placeholder="Judul Buku / E-Book"
              value={bookTitle}
              onChange={(e) => setBookTitle(e.target.value)}
              className={inputClass}
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                placeholder="Pengarang"
                value={bookAuthor}
                onChange={(e) => setBookAuthor(e.target.value)}
                className={inputClass}
              />
              <input
                type="text"
                required
                placeholder="Penerbit"
                value={bookPublisher}
                onChange={(e) => setBookPublisher(e.target.value)}
                className={inputClass}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                placeholder="ISBN (978-...)"
                value={bookIsbn}
                onChange={(e) => setBookIsbn(e.target.value)}
                className={inputClass}
              />
              <input
                type="text"
                required
                placeholder="Nomor DDC (005.13 ...)"
                value={bookCall}
                onChange={(e) => setBookCall(e.target.value)}
                className={inputClass}
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <select
                value={bookFormat}
                onChange={(e) => setBookFormat(e.target.value as OpacFormat)}
                className={inputClass}
              >
                <option value="Fisik">Fisik</option>
                <option value="E-Book">E-Book</option>
                <option value="Hybrid">Fisik + E-Book</option>
              </select>
              <input
                type="text"
                value={bookCategory}
                onChange={(e) => setBookCategory(e.target.value)}
                placeholder="Subjek"
                className={inputClass}
              />
              <input
                type="number"
                min={1}
                value={bookCopies}
                onChange={(e) => setBookCopies(Number(e.target.value))}
                className={inputClass}
              />
            </div>
            <input
              type="text"
              value={bookShelf}
              onChange={(e) => setBookShelf(e.target.value)}
              placeholder="Lokasi Rak"
              className={inputClass}
            />
            <input
              type="url"
              value={bookEbookUrl}
              onChange={(e) => setBookEbookUrl(e.target.value)}
              placeholder="URL E-Book (opsional)"
              className={inputClass}
            />
            <textarea
              rows={2}
              required
              value={bookSynopsis}
              onChange={(e) => setBookSynopsis(e.target.value)}
              placeholder="Sinopsis singkat koleksi..."
              className={inputClass}
            />
            <button
              type="submit"
              className="w-full py-2 bg-[var(--school-primary,#4F46E5)] text-white text-xs font-semibold rounded-lg cursor-pointer"
            >
              {t('Simpan ke Katalog OPAC', 'Save OPAC Item')}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-6">
            <div className={`${cardClass} divide-y divide-slate-200 dark:divide-slate-800`}>
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white pb-3">
                {t('Daftar Koleksi OPAC', 'OPAC Catalog')} ({opacBooks.length})
              </h3>
              {opacBooks.map((b) => (
                <div key={b.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">{b.title}</p>
                    <p className="font-mono text-slate-500">
                      DDC {b.ddcCode} · ISBN {b.isbn} · {b.availableCopies}/{b.totalCopies}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void deleteOpacBook(b.id)}
                    className="p-1.5 text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            {loans.length > 0 && (
              <div className={`${cardClass} divide-y divide-slate-200 dark:divide-slate-800`}>
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white pb-3">
                  {t('Antrean Reservasi & Peminjaman OPAC', 'OPAC Loan Requests')} ({loans.length})
                </h3>
                {loans.map((l) => (
                  <div key={l.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <p className="font-semibold text-slate-900 dark:text-white">{l.bookTitle}</p>
                      <p className="text-slate-500">
                        {l.requesterName} ({l.requesterEmail}) · {l.status}
                      </p>
                    </div>
                    <div className="flex gap-1.5">
                      {(['Dipinjam', 'Dikembalikan', 'Ditolak'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => void updateOpacLoanStatus(l.id, st)}
                          className="px-2.5 py-1 border border-slate-300 dark:border-slate-700 rounded cursor-pointer uppercase font-mono text-[11px]"
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 4. OPEN DIRECTORY MANAGEMENT */}
      {subTab === 'directory' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form onSubmit={handleAddDirectory} className={`lg:col-span-5 ${cardClass} space-y-3`}>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              {t('Tambah Entri Open Directory', 'Add Directory Entry')}
            </h2>
            <input
              type="text"
              required
              placeholder="Nama Unit / Pimpinan / Guru / Kreator"
              value={dirName}
              onChange={(e) => setDirName(e.target.value)}
              className={inputClass}
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={dirCategory}
                onChange={(e) => setDirCategory(e.target.value as DirectoryCategory)}
                className={inputClass}
              >
                <option value="Unit & Pengajar">Unit & Pengajar</option>
                <option value="Silabus & Kurikulum">Silabus & Kurikulum</option>
                <option value="Karya Siswa">Karya Siswa</option>
                <option value="Sumber Belajar Terbuka">Sumber Belajar Terbuka</option>
              </select>
              <select
                value={dirVisibility}
                onChange={(e) => setDirVisibility(e.target.value as DirectoryVisibility)}
                className={inputClass}
              >
                <option value="public">Public (Semua Pengunjung)</option>
                <option value="logged_in_only">Logged-In Only (Siswa/Kepsek/Public Login)</option>
                <option value="internal_only">Internal Only (Non-Public)</option>
              </select>
            </div>
            <input
              type="text"
              required
              placeholder="Jabatan / Peran"
              value={dirRoleLabel}
              onChange={(e) => setDirRoleLabel(e.target.value)}
              className={inputClass}
            />
            <input
              type="text"
              required
              placeholder="Departemen / Jurusan / Kelas"
              value={dirDept}
              onChange={(e) => setDirDept(e.target.value)}
              className={inputClass}
            />
            <input
              type="text"
              placeholder="Catatan Kontak Publik / Jadwal"
              value={dirHint}
              onChange={(e) => setDirHint(e.target.value)}
              className={inputClass}
            />
            <input
              type="text"
              placeholder="Tautan Profil (/u/nadia-putri, /profil, /bantuan)"
              value={dirUrl}
              onChange={(e) => setDirUrl(e.target.value)}
              className={inputClass}
            />
            <button
              type="submit"
              className="w-full py-2 bg-[var(--school-primary,#4F46E5)] text-white text-xs font-semibold rounded-lg cursor-pointer"
            >
              {t('Simpan Entri Direktori', 'Save Directory Entry')}
            </button>
          </form>

          <div className={`lg:col-span-7 ${cardClass} divide-y divide-slate-200 dark:divide-slate-800`}>
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white pb-3">
              {t('Entri Open Directory', 'Directory Entries')} ({directoryEntries.length})
            </h3>
            {directoryEntries.map((d) => (
              <div key={d.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">{d.title}</p>
                  <p className="font-mono text-slate-500">
                    {d.category} · {d.visibility} · {d.authorOrUnit}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void deleteDirectoryEntry(d.id)}
                  className="p-1.5 text-rose-600 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5. JOURNAL OJS & REPOSITORY SKRIPSI */}
      {subTab === 'journal' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form onSubmit={handleAddRepo} className={`lg:col-span-5 ${cardClass} space-y-3`}>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              {t('Tambah Tautan Jurnal OJS / Open Repository', 'Add Journal / Thesis Repo Item')}
            </h2>
            <select
              value={repoType}
              onChange={(e) => setRepoType(e.target.value as AcademicRepoType)}
              className={inputClass}
            >
              <option value="journal_ojs">Home Jurnal Ilmiah (OJS)</option>
              <option value="thesis_repository">Open Repository Skripsi / Karya Akhir</option>
            </select>
            <input
              type="text"
              required
              placeholder="Judul Jurnal / Artikel / Repositori Skripsi"
              value={repoTitle}
              onChange={(e) => setRepoTitle(e.target.value)}
              className={inputClass}
            />
            <input
              type="text"
              required
              placeholder="Penulis / Dewan Redaksi"
              value={repoAuthors}
              onChange={(e) => setRepoAuthors(e.target.value)}
              className={inputClass}
            />
            <input
              type="text"
              required
              placeholder="Fakultas / Unit / Program Studi"
              value={repoDept}
              onChange={(e) => setRepoDept(e.target.value)}
              className={inputClass}
            />
            <input
              type="text"
              required
              placeholder="ISSN / DOI / Handle URI"
              value={repoHandle}
              onChange={(e) => setRepoHandle(e.target.value)}
              className={inputClass}
            />
            <input
              type="url"
              required
              placeholder="https://ojs.institusi.ac.id/..."
              value={repoUrl}
              onChange={(e) => setRepoUrl(e.target.value)}
              className={inputClass}
            />
            <textarea
              rows={3}
              required
              placeholder="Abstrak atau ringkasan ruang lingkup..."
              value={repoAbstract}
              onChange={(e) => setRepoAbstract(e.target.value)}
              className={inputClass}
            />
            <button
              type="submit"
              className="w-full py-2 bg-[var(--school-primary,#4F46E5)] text-white text-xs font-semibold rounded-lg cursor-pointer"
            >
              {t('Simpan Tautan Akademik', 'Save Repository Link')}
            </button>
          </form>

          <div className={`lg:col-span-7 ${cardClass} divide-y divide-slate-200 dark:divide-slate-800`}>
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white pb-3">
              {t('Daftar Home Jurnal OJS & Repositori Skripsi', 'Journals & Repositories')} ({academicRepos.length})
            </h3>
            {academicRepos.map((r) => (
              <div key={r.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">{r.title}</p>
                  <p className="font-mono text-slate-500">
                    {r.repoType} · {r.issnOrIdentifier}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void deleteAcademicRepoItem(r.id)}
                  className="p-1.5 text-rose-600 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

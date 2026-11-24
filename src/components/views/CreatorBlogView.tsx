import { useEffect, useMemo, useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import { ArrowLeft, ArrowRight, CheckCircle2, Edit3, Send, User as UserIcon } from 'lucide-react';
import type {
  CreatorProfile,
  RouteView,
  StudentPubPlacement,
  StudentPublication,
  UserRole,
} from '../../types.ts';
import { SCHOOL_ASSETS } from '../../data/seedData.ts';
import {
  normalizeUsername,
  saveCreatorProfile,
  saveStudentPublication,
  subscribeMyStudentPublications,
} from '../../services/lmsService.ts';
import { sanitizeHtmlContent } from '../../utils/themeEngine.ts';
import { ResilientImage } from '../ResilientImage.tsx';
import { CommentSection } from '../CommentSection.tsx';
import { useDemo } from '../../contexts/DemoContext.tsx';

interface CreatorBlogViewProps {
  profiles: CreatorProfile[];
  approvedPublications: StudentPublication[];
  creatorUsername?: string;
  articleSlugDate?: string;
  user: User | null;
  userRole: UserRole | null;
  commentsEnabled: boolean;
  onNavigate: (
    view: RouteView,
    opts?: { creatorUsername?: string; creatorArticleSlug?: string }
  ) => void;
}

export function CreatorBlogView({
  profiles,
  approvedPublications,
  creatorUsername,
  articleSlugDate,
  user,
  userRole,
  commentsEnabled,
  onNavigate,
}: CreatorBlogViewProps) {
  const { t, lang } = useDemo();
  const [myPubs, setMyPubs] = useState<StudentPublication[]>([]);
  const [showStudio, setShowStudio] = useState(false);

  // Username & Profile editor state
  const myProfile = useMemo(
    () => (user ? profiles.find((p) => p.ownerUid === user.uid) || null : null),
    [profiles, user]
  );
  const [usernameInput, setUsernameInput] = useState('');
  const [displayNameInput, setDisplayNameInput] = useState('');
  const [bioInput, setBioInput] = useState('');
  const [classGroupInput, setClassGroupInput] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // Article composer state
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Karya Ilmiah & STEM');
  const [excerpt, setExcerpt] = useState('');
  const [content, setContent] = useState('');
  const [placement, setPlacement] = useState<StudentPubPlacement>('both');
  const [submitting, setSubmitting] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const canWriteStudentBlog =
    user !== null &&
    (userRole === 'student' ||
      userRole === 'teacher' ||
      userRole === 'admin' ||
      userRole === 'staff');

  useEffect(() => {
    if (!user?.uid) {
      setMyPubs([]);
      return;
    }
    const unsub = subscribeMyStudentPublications(user.uid, setMyPubs, () => {});
    return unsub;
  }, [user?.uid]);

  useEffect(() => {
    if (myProfile) {
      setUsernameInput(myProfile.username);
      setDisplayNameInput(myProfile.displayName);
      setBioInput(myProfile.bio || '');
      setClassGroupInput(myProfile.classOrDept || '');
    } else if (user) {
      setDisplayNameInput(user.displayName || user.email?.split('@')[0] || '');
      setUsernameInput(normalizeUsername(user.email?.split('@')[0] || 'kreator'));
    }
  }, [myProfile, user]);

  const activeArticle = useMemo(() => {
    if (!creatorUsername || !articleSlugDate) return null;
    const allAccessible = [...approvedPublications, ...myPubs];
    return (
      allAccessible.find(
        (p) =>
          p.authorUsername.toLowerCase() === creatorUsername.toLowerCase() &&
          p.urlSlug === articleSlugDate
      ) || null
    );
  }, [approvedPublications, myPubs, creatorUsername, articleSlugDate]);

  const activeProfile = useMemo(() => {
    if (!creatorUsername) return null;
    return (
      profiles.find((p) => p.username.toLowerCase() === creatorUsername.toLowerCase()) || null
    );
  }, [profiles, creatorUsername]);

  const profileArticles = useMemo(() => {
    if (!creatorUsername) return approvedPublications;
    const uname = creatorUsername.toLowerCase();
    return approvedPublications.filter((p) => p.authorUsername.toLowerCase() === uname);
  }, [approvedPublications, creatorUsername]);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSavingProfile(true);
    setErrorMsg(null);
    setToastMsg(null);
    try {
      const savedUsername = await saveCreatorProfile({
        username: usernameInput,
        ownerUid: user.uid,
        displayName: displayNameInput,
        headline: classGroupInput || 'Kontributor Publikasi Akademik',
        bio: bioInput,
        role: userRole || 'student',
        classOrDept: classGroupInput,
      });
      setUsernameInput(savedUsername);
      setToastMsg(t(`Profil kreator /u/${savedUsername} aktif!`, `Creator profile /u/${savedUsername} saved!`));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('Gagal menyimpan profil kreator.', 'Failed to save profile.'));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSubmitArticle = async (status: 'draft' | 'pending_review') => {
    if (!user) return;
    const activeUsername = myProfile?.username || normalizeUsername(usernameInput);
    if (!activeUsername) {
      setErrorMsg(t('Simpan username profil terlebih dahulu.', 'Save a creator username first.'));
      return;
    }
    if (!title.trim() || !excerpt.trim() || !content.trim()) {
      setErrorMsg(t('Judul, ringkasan, dan isi tulisan wajib diisi.', 'Title, excerpt, and body are required.'));
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    setToastMsg(null);
    try {
      await saveStudentPublication({
        id: editingId,
        authorUid: user.uid,
        authorName: myProfile?.displayName || displayNameInput || user.displayName || 'Siswa',
        authorUsername: activeUsername,
        classGroup: myProfile?.classOrDept || classGroupInput || 'Siswa Aktif',
        title: title.trim(),
        category: category.trim(),
        excerpt: excerpt.trim(),
        content: content.trim().includes('<') ? content.trim() : `<p>${content.trim().replace(/\n\n+/g, '</p><p>')}</p>`,
        coverImage: SCHOOL_ASSETS.crafts,
        status,
        targetPlacement: placement,
      });
      setEditingId(undefined);
      setTitle('');
      setExcerpt('');
      setContent('');
      setToastMsg(
        status === 'pending_review'
          ? t(
              'Tulisan dikirim ke antrean review Guru/Admin sebelum terbit di /u/$user atau Berita Utama.',
              'Submitted for Teacher/Admin moderation!'
            )
          : t('Draf tersimpan di ruang kreator Anda.', 'Draft saved.')
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('Gagal menyimpan tulisan.', 'Failed to save publication.'));
    } finally {
      setSubmitting(false);
    }
  };

  if (activeArticle) {
    return (
      <article className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
        <button
          type="button"
          onClick={() => onNavigate('creator', { creatorUsername: activeArticle.authorUsername })}
          className="inline-flex items-center gap-2 text-sm font-medium text-[var(--school-primary,#4F46E5)] hover:underline mb-8 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          {t(`Kembali ke /u/${activeArticle.authorUsername}`, `Back to /u/${activeArticle.authorUsername}`)}
        </button>

        <header className="space-y-4 pb-8 border-b border-slate-200 dark:border-slate-800">
          <p className="text-xs font-mono text-[var(--school-accent,#0284C7)]">
            /u/{activeArticle.authorUsername}/{activeArticle.urlSlug} · {activeArticle.category}
          </p>
          <h1 className="font-serif text-3xl sm:text-5xl font-semibold text-slate-900 dark:text-slate-50 leading-tight">
            {activeArticle.title}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {t('Ditulis oleh', 'Written by')}{' '}
            <strong className="text-slate-900 dark:text-slate-100">{activeArticle.authorName}</strong>{' '}
            ·{' '}
            <span className="tabular-nums">
              {activeArticle.updatedAt.toLocaleDateString(
                lang === 'en' ? 'en-US' : 'id-ID'
              )}
            </span>
          </p>
        </header>

        {activeArticle.coverImage && (
          <div className="my-8 aspect-[16/9] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800">
            <ResilientImage
              src={activeArticle.coverImage}
              alt={activeArticle.title}
              className="w-full h-full object-cover"
            />
          </div>
        )}

        <div
          className="max-w-2xl mx-auto space-y-4 text-base sm:text-[17px] text-slate-800 dark:text-slate-200 leading-[1.8]"
          dangerouslySetInnerHTML={{ __html: sanitizeHtmlContent(activeArticle.content) }}
        />

        <CommentSection
          targetType="student_publication"
          targetId={activeArticle.id}
          enabled={commentsEnabled && activeArticle.status === 'approved'}
          user={user}
          userRole={userRole}
        />
      </article>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      <header className="pb-6 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-2">
          <p className="text-xs uppercase tracking-widest text-[var(--school-accent,#0284C7)] font-semibold">
            {t('Ruang Publikasi Karya Siswa (/u/$username)', 'Student Creator Space (/u/$username)')}
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-slate-900 dark:text-slate-50">
            {creatorUsername
              ? activeProfile?.displayName || `@${creatorUsername}`
              : t('Blog & Jurnal Karya Siswa Terkurasi', 'Curated Student Blogs & Publications')}
          </h1>
          {activeProfile?.bio && (
            <p className="text-sm text-slate-600 dark:text-slate-300 max-w-2xl">
              {activeProfile.bio}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {creatorUsername && (
            <button
              type="button"
              onClick={() => onNavigate('creator')}
              className="px-3.5 py-2 text-xs font-semibold border border-slate-300 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200 cursor-pointer"
            >
              {t('Semua Kreator', 'All Creators')}
            </button>
          )}
          {canWriteStudentBlog && (
            <button
              type="button"
              onClick={() => setShowStudio((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[var(--school-primary,#4F46E5)] text-white rounded-lg cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              {showStudio
                ? t('Tutup Studio Menulis', 'Hide Writer Studio')
                : t('Tulis Artikel / Atur @username', 'Write Article / Set @username')}
            </button>
          )}
        </div>
      </header>

      {toastMsg && (
        <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-medium text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs font-medium text-rose-800 dark:text-rose-200">
          {errorMsg}
        </div>
      )}

      {/* Student Writer & Username Studio */}
      {showStudio && canWriteStudentBlog && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSaveProfile}
            className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3"
          >
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white inline-flex items-center gap-2">
              <UserIcon className="w-4 h-4 text-[var(--school-primary,#4F46E5)]" />
              {t('Identitas URL (/u/$user)', 'Creator Handle (/u/$user)')}
            </h2>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Username ($USER)
              </label>
              <input
                type="text"
                required
                value={usernameInput}
                onChange={(e) => setUsernameInput(e.target.value)}
                placeholder="nadia-putri"
                className="w-full px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              />
              <p className="text-[11px] font-mono text-slate-500 mt-1">
                URL: /u/{normalizeUsername(usernameInput || 'username')}
              </p>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {t('Nama Tampilan', 'Display Name')}
              </label>
              <input
                type="text"
                required
                value={displayNameInput}
                onChange={(e) => setDisplayNameInput(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {t('Kelas / Minat', 'Cohort / Track')}
              </label>
              <input
                type="text"
                value={classGroupInput}
                onChange={(e) => setClassGroupInput(e.target.value)}
                placeholder="XII IPA · Riset STEM"
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Bio Singkat
              </label>
              <textarea
                rows={2}
                value={bioInput}
                onChange={(e) => setBioInput(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>
            <button
              type="submit"
              disabled={savingProfile}
              className="w-full py-2 bg-slate-900 dark:bg-indigo-600 text-white text-xs font-semibold rounded-lg cursor-pointer"
            >
              {savingProfile ? t('Menyimpan...', 'Saving...') : t('Simpan Username & Profil', 'Save Creator Handle')}
            </button>
          </form>

          <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              {t('Tulis Artikel Siswa (Review Guru sebelum Terbit)', 'Compose Student Article (Teacher-Moderated)')}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={t('Judul Artikel / Esai / Laporan...', 'Article Title...')}
                className="px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              />
              <select
                value={placement}
                onChange={(e) => setPlacement(e.target.value as StudentPubPlacement)}
                className="px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              >
                <option value="both">{t('Usul Terbit: Halaman /u/$user + Berita Utama', 'Both: /u/$user + Main News')}</option>
                <option value="creator_page">{t('Khusus Halaman /u/$user', 'Only /u/$user Space')}</option>
                <option value="main_blog">{t('Berita Utama Sekolah (/berita)', 'Main School Blog')}</option>
              </select>
            </div>
            <input
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Kategori (Karya Ilmiah, Opini, Resensi Buku...)"
              className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
            />
            <textarea
              rows={2}
              value={excerpt}
              onChange={(e) => setExcerpt(e.target.value)}
              placeholder={t('Ringkasan singkat artikel...', 'Short summary...')}
              className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
            />
            <textarea
              rows={6}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={t('Isi lengkap artikel Anda...', 'Write your article content...')}
              className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
            />
            <div className="flex flex-wrap gap-3 justify-end">
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleSubmitArticle('draft')}
                className="px-4 py-2 text-xs font-semibold border border-slate-300 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200 cursor-pointer"
              >
                {t('Simpan Draf', 'Save Draft')}
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleSubmitArticle('pending_review')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[var(--school-primary,#4F46E5)] text-white rounded-lg cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                {t('Ajukan Review Guru', 'Submit for Teacher Review')}
              </button>
            </div>

            {myPubs.length > 0 && (
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {t('Status Pengajuan Artikel Saya', 'My Submission Status')} ({myPubs.length})
                </p>
                <div className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                  {myPubs.map((mp) => (
                    <div key={mp.id} className="py-2 flex items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-slate-100">{mp.title}</p>
                        <p className="text-slate-500 font-mono">
                          Status: {mp.status} {mp.reviewerNote ? `· Catatan: ${mp.reviewerNote}` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(mp.id);
                          setTitle(mp.title);
                          setCategory(mp.category);
                          setExcerpt(mp.excerpt);
                          setContent(mp.content);
                          setPlacement(mp.targetPlacement);
                        }}
                        className="text-[var(--school-primary,#4F46E5)] hover:underline cursor-pointer"
                      >
                        Edit
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Creator Directory Pills / Strip when browsing /u */}
      {!creatorUsername && profiles.length > 0 && (
        <div className="flex flex-wrap gap-3">
          {profiles.map((prof) => (
            <button
              key={prof.username}
              type="button"
              onClick={() => onNavigate('creator', { creatorUsername: prof.username })}
              className="px-4 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-left hover:border-[var(--school-primary,#4F46E5)] transition-colors cursor-pointer"
            >
              <p className="text-xs font-mono text-[var(--school-accent,#0284C7)]">/u/{prof.username}</p>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{prof.displayName}</p>
            </button>
          ))}
        </div>
      )}

      {/* Published Student Articles Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {profileArticles.map((pub) => (
          <article
            key={pub.id}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col justify-between"
          >
            <div>
              <div className="aspect-[16/10] bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <ResilientImage
                  src={pub.coverImage || SCHOOL_ASSETS.crafts}
                  alt={pub.title}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-5 space-y-2">
                <p className="text-xs font-mono text-[var(--school-accent,#0284C7)]">
                  /u/{pub.authorUsername} · {pub.category}
                </p>
                <h2 className="font-serif text-lg font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                  {pub.title}
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-3">
                  {pub.excerpt}
                </p>
              </div>
            </div>
            <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
              <span className="text-slate-500">{pub.authorName}</span>
              <button
                type="button"
                onClick={() =>
                  onNavigate('creator', {
                    creatorUsername: pub.authorUsername,
                    creatorArticleSlug: pub.urlSlug,
                  })
                }
                className="inline-flex items-center gap-1 font-semibold text-[var(--school-primary,#4F46E5)] hover:underline cursor-pointer"
              >
                {t('Baca', 'Read')}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </article>
        ))}

        {profileArticles.length === 0 && (
          <div className="col-span-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            {t('Belum ada karya siswa yang diterbitkan pada saluran ini.', 'No published student articles here yet.')}
          </div>
        )}
      </div>
    </div>
  );
}

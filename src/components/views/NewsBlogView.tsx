import { useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import { ArrowLeft, ArrowRight, Edit3, FileText, Search } from 'lucide-react';
import type { Post, RouteView, StudentPublication, UserRole } from '../../types.ts';
import { SCHOOL_ASSETS } from '../../data/seedData.ts';
import { sanitizeHtmlContent } from '../../utils/themeEngine.ts';
import { useDemo } from '../../contexts/DemoContext.tsx';
import { ResilientImage } from '../ResilientImage.tsx';
import { CommentSection } from '../CommentSection.tsx';

interface NewsBlogViewProps {
  posts: Post[];
  studentPublications?: StudentPublication[];
  selectedPost: Post | null;
  user?: User | null;
  userRole?: UserRole | null;
  commentsEnabled?: boolean;
  studentBlogEnabled?: boolean;
  onSelectPost: (post: Post | null) => void;
  onNavigate?: (
    view: RouteView,
    opts?: { creatorUsername?: string; creatorArticleSlug?: string }
  ) => void;
}

export function NewsBlogView({
  posts,
  studentPublications = [],
  selectedPost,
  user = null,
  userRole = null,
  commentsEnabled = true,
  studentBlogEnabled = true,
  onSelectPost,
  onNavigate,
}: NewsBlogViewProps) {
  const { lang, t } = useDemo();
  const [typeFilter, setTypeFilter] = useState<'all' | 'news' | 'blog'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const formatDate = (date: Date): string =>
    date.toLocaleDateString(lang === 'en' ? 'en-US' : 'id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });

  const filteredPosts = useMemo(() => {
    return posts.filter((post) => {
      const matchesType = typeFilter === 'all' || post.type === typeFilter;
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        post.title.toLowerCase().includes(q) ||
        post.excerpt.toLowerCase().includes(q) ||
        post.category.toLowerCase().includes(q);
      return matchesType && matchesSearch;
    });
  }, [posts, typeFilter, searchQuery]);

  if (selectedPost) {
    const isHtmlPost =
      selectedPost.format === 'html' || /<\/[a-z][\s\S]*>/i.test(selectedPost.content);
    const paragraphs = selectedPost.content
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean);
    const related = posts.filter((p) => p.id !== selectedPost.id).slice(0, 3);

    return (
      <article className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
        <button
          type="button"
          onClick={() => onSelectPost(null)}
          className="inline-flex items-center gap-2 text-sm font-medium text-[var(--school-primary,#4F46E5)] hover:underline mb-8 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          {t('Kembali ke Portal Berita & Blog', 'Back to News & Blog')}
        </button>

        <header className="space-y-4 pb-8 border-b border-slate-200 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="uppercase tracking-widest font-semibold text-[var(--school-accent,#0284C7)]">
              {selectedPost.type === 'blog' ? t('Blog Edukasi', 'Learning Blog') : t('Berita Kampus', 'Campus News')}
            </span>
            <span aria-hidden="true">·</span>
            <span>{selectedPost.category}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{formatDate(selectedPost.createdAt)}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {selectedPost.readMinutes} {t('menit baca', 'min read')}
            </span>
          </div>

          <h1 className="font-serif text-3xl sm:text-5xl font-semibold text-slate-900 dark:text-slate-50 leading-tight">
            {selectedPost.title}
          </h1>

          <p className="text-sm text-slate-500 dark:text-slate-400">
            {t('Ditulis oleh', 'Written by')}{' '}
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              {selectedPost.authorName}
            </span>
          </p>
        </header>

        {selectedPost.coverImage && (
          <figure className="my-8">
            <div className="aspect-[16/9] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800">
              <ResilientImage
                src={selectedPost.coverImage}
                alt={selectedPost.title}
                className="w-full h-full object-cover"
              />
            </div>
            <figcaption className="text-xs font-serif italic text-slate-500 dark:text-slate-400 mt-2">
              {t('Dokumentasi ilustrasi', 'Editorial illustration')} — {selectedPost.title}
            </figcaption>
          </figure>
        )}

        {/* Editorial Single-Column Reading Measure (65-75ch) */}
        {isHtmlPost ? (
          <div
            className="max-w-2xl mx-auto space-y-4 text-base sm:text-[17px] text-slate-800 dark:text-slate-200 leading-[1.8] [&_h2]:font-serif [&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:pt-3 [&_h3]:font-serif [&_h3]:text-xl [&_h3]:font-semibold [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6 [&_blockquote]:border-l-2 [&_blockquote]:border-[var(--school-accent,#0284C7)] [&_blockquote]:pl-4 [&_blockquote]:italic [&_a]:text-[var(--school-primary,#4F46E5)] [&_a]:underline [&_img]:rounded-xl [&_img]:border [&_img]:border-slate-200 dark:[&_img]:border-slate-700 [&_video]:rounded-xl"
            dangerouslySetInnerHTML={{ __html: sanitizeHtmlContent(selectedPost.content) }}
          />
        ) : (
          <div className="max-w-2xl mx-auto space-y-5 text-base sm:text-[17px] text-slate-800 dark:text-slate-200 leading-[1.8]">
            {paragraphs.map((paragraph, idx) => (
              <p
                key={idx}
                className={
                  idx === 0
                    ? 'first-letter:text-5xl first-letter:font-serif first-letter:font-bold first-letter:float-left first-letter:mr-3 first-letter:mt-1 first-letter:text-[var(--school-primary,#4F46E5)] first-letter:leading-none'
                    : ''
                }
              >
                {paragraph}
              </p>
            ))}
          </div>
        )}

        {selectedPost.attachments && selectedPost.attachments.length > 0 && (
          <div className="max-w-2xl mx-auto mt-8 p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
            <p className="text-xs uppercase tracking-widest font-semibold text-slate-500 dark:text-slate-400">
              {t('Dokumen Lampiran Artikel', 'Article Attachments')}
            </p>
            <ul className="space-y-1.5 text-sm">
              {selectedPost.attachments.map((url, idx) => (
                <li key={idx}>
                  <a
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 text-[var(--school-primary,#4F46E5)] hover:underline font-medium break-all"
                  >
                    <FileText className="w-4 h-4 shrink-0" />
                    {t('Lampiran', 'Attachment')} {idx + 1}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}

        <CommentSection
          targetType="post"
          targetId={selectedPost.id}
          enabled={commentsEnabled}
          user={user}
          userRole={userRole}
        />

        {/* Related Articles */}
        {related.length > 0 && (
          <section className="mt-16 pt-10 border-t border-slate-200 dark:border-slate-800">
            <h2 className="font-serif text-2xl font-semibold text-slate-900 dark:text-slate-100 mb-6">
              {t('Bacaan Terkait Lainnya', 'Related Reading')}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {related.map((item) => (
                <article
                  key={item.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2"
                >
                  <p className="text-xs text-[var(--school-accent,#0284C7)] font-medium">
                    {item.category} · {formatDate(item.createdAt)}
                  </p>
                  <h3 className="font-serif text-lg font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                    <button
                      type="button"
                      onClick={() => onSelectPost(item)}
                      className="text-left hover:text-[var(--school-primary,#4F46E5)] cursor-pointer"
                    >
                      {item.title}
                    </button>
                  </h3>
                </article>
              ))}
            </div>
          </section>
        )}
      </article>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 space-y-10">
      <header className="pb-8 border-b border-slate-200 dark:border-slate-800 space-y-4">
        <p className="text-xs uppercase tracking-widest text-[var(--school-accent,#0284C7)] font-semibold">
          {t('Publikasi & Literasi Akademik', 'Campus Journal & Announcements')}
        </p>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="font-serif text-3xl sm:text-5xl font-semibold text-slate-900 dark:text-slate-50">
            {t('Portal Berita & Blog Komunitas', 'News & Learning Blog Portal')}
          </h1>
          {studentBlogEnabled && onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('creator')}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[var(--school-primary,#4F46E5)] text-white rounded-lg cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              {t('Ruang Karya Siswa (/u)', 'Student Blogs (/u)')}
            </button>
          )}
        </div>
        <p className="text-base text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
          {t(
            'Kumpulan pengumuman resmi institusi, laporan kegiatan pembelajaran, serta artikel edukasi digital untuk siswa, dosen/guru, dan wali.',
            'Official institutional bulletins, learning showcase recaps, and digital education articles for learners, faculty, and families.'
          )}
        </p>

        {/* Filter & Search Bar */}
        <div className="pt-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
          <div
            role="tablist"
            aria-label={t('Filter jenis publikasi', 'Filter publication type')}
            className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg self-start"
          >
            {[
              { id: 'all', label: t('Semua Tulisan', 'All Posts') },
              { id: 'news', label: t('Berita & Pengumuman', 'News & Bulletins') },
              { id: 'blog', label: t('Blog Edukasi', 'Learning Blog') },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={typeFilter === tab.id}
                onClick={() => setTypeFilter(tab.id as 'all' | 'news' | 'blog')}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  typeFilter === tab.id
                    ? 'bg-white dark:bg-slate-900 text-[var(--school-primary,#4F46E5)] font-semibold shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-80">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('Cari berita atau topik artikel...', 'Search articles or announcements...')}
              aria-label={t('Cari berita atau blog', 'Search news or blog')}
              className="w-full pl-10 pr-4 py-2.5 text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[var(--school-primary,#4F46E5)]"
            />
          </div>
        </div>
      </header>

      {filteredPosts.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
          {filteredPosts.map((post) => (
            <article
              key={post.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col"
            >
              <button
                type="button"
                onClick={() => onSelectPost(post)}
                className="aspect-[16/10] bg-slate-100 dark:bg-slate-800 overflow-hidden block cursor-pointer"
              >
                <ResilientImage
                  src={post.coverImage || SCHOOL_ASSETS.classroom}
                  alt={post.title}
                  className="w-full h-full object-cover hover:scale-[1.03] transition-transform duration-200"
                />
              </button>
              <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-semibold text-[var(--school-accent,#0284C7)]">
                      {post.type === 'blog' ? 'Blog' : t('Berita', 'News')}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{post.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{formatDate(post.createdAt)}</span>
                  </div>
                  <h2 className="font-serif text-xl font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                    <button
                      type="button"
                      onClick={() => onSelectPost(post)}
                      className="text-left hover:text-[var(--school-primary,#4F46E5)] transition-colors cursor-pointer"
                    >
                      {post.title}
                    </button>
                  </h2>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {post.excerpt}
                  </p>
                </div>

                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span className="tabular-nums">
                    {post.readMinutes} {t('menit baca', 'min read')}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectPost(post)}
                    className="inline-flex items-center gap-1 font-semibold text-[var(--school-primary,#4F46E5)] hover:underline cursor-pointer"
                  >
                    {t('Baca Selengkapnya', 'Read More')}
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-3">
          <p className="font-serif text-xl text-slate-900 dark:text-slate-100">
            {t('Tidak ada tulisan yang cocok', 'No matching articles found')}
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {t(
              'Coba ubah kata kunci pencarian atau pilih kategori publikasi lainnya.',
              'Try adjusting your search keywords or selecting another filter tab.'
            )}
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setTypeFilter('all');
            }}
            className="px-4 py-2 text-xs font-semibold bg-[var(--school-primary,#4F46E5)] text-white rounded-lg cursor-pointer"
          >
            {t('Reset Filter', 'Reset Filters')}
          </button>
        </div>
      )}

      {/* Curated Student Publications Approved for Main Blog */}
      {studentBlogEnabled &&
        onNavigate &&
        studentPublications.filter((sp) => sp.targetPlacement === 'main_blog' || sp.targetPlacement === 'both')
          .length > 0 && (
          <section className="pt-8 border-t border-slate-200 dark:border-slate-800 space-y-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-widest text-[var(--school-accent,#0284C7)] font-semibold">
                  {t('Karya Siswa Terkurasi Guru', 'Teacher-Approved Student Works')}
                </p>
                <h2 className="font-serif text-2xl font-semibold text-slate-900 dark:text-slate-50">
                  {t('Artikel Pilihan dari Ruang Kreator (/u)', 'Featured Student Publications')}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('creator')}
                className="text-xs font-semibold text-[var(--school-primary,#4F46E5)] hover:underline cursor-pointer"
              >
                {t('Lihat Semua Karya Siswa →', 'Browse All Student Works →')}
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {studentPublications
                .filter((sp) => sp.targetPlacement === 'main_blog' || sp.targetPlacement === 'both')
                .slice(0, 6)
                .map((sp) => (
                  <article
                    key={sp.id}
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between space-y-3"
                  >
                    <div className="space-y-1.5">
                      <p className="text-xs font-mono text-[var(--school-accent,#0284C7)]">
                        /u/{sp.authorUsername} · {sp.category}
                      </p>
                      <h3 className="font-serif text-lg font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                        {sp.title}
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-3">
                        {sp.excerpt}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate('creator', {
                          creatorUsername: sp.authorUsername,
                          creatorArticleSlug: sp.urlSlug,
                        })
                      }
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--school-primary,#4F46E5)] hover:underline cursor-pointer self-start"
                    >
                      {t('Baca Karya Siswa', 'Read Student Article')}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </article>
                ))}
            </div>
          </section>
        )}
    </div>
  );
}

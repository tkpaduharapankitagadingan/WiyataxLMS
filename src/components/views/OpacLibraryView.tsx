import { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import { BookOpen, CheckCircle2, ExternalLink, Library, Search } from 'lucide-react';
import type { OpacBook, OpacFormat, OpacLoanRequest, UserRole } from '../../types.ts';
import { createOpacLoanRequest, subscribeOpacLoans } from '../../services/lmsService.ts';
import { SCHOOL_ASSETS } from '../../data/seedData.ts';
import { ResilientImage } from '../ResilientImage.tsx';
import { useDemo } from '../../contexts/DemoContext.tsx';

interface OpacLibraryViewProps {
  books: OpacBook[];
  user: User | null;
  userRole: UserRole | null;
}

export function OpacLibraryView({ books, user, userRole }: OpacLibraryViewProps) {
  const { t } = useDemo();
  const [search, setSearch] = useState('');
  const [formatFilter, setFormatFilter] = useState<'all' | OpacFormat>('all');
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [myLoans, setMyLoans] = useState<OpacLoanRequest[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [submittingId, setSubmittingId] = useState<string | null>(null);

  useEffect(() => {
    if (!user?.uid) {
      setMyLoans([]);
      return;
    }
    const unsub = subscribeOpacLoans(false, user.uid, setMyLoans, () => {});
    return unsub;
  }, [user?.uid]);

  const filteredBooks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return books.filter((b) => {
      if (!b.published) return false;
      if (formatFilter !== 'all' && b.format !== formatFilter && b.format !== 'Hybrid') return false;
      if (onlyAvailable && b.availableCopies <= 0) return false;
      if (!q) return true;
      return (
        b.title.toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q) ||
        b.isbn.toLowerCase().includes(q) ||
        b.ddcCode.toLowerCase().includes(q) ||
        b.category.toLowerCase().includes(q)
      );
    });
  }, [books, search, formatFilter, onlyAvailable]);

  const handleReserve = async (book: OpacBook) => {
    if (!user?.email) return;
    setSubmittingId(book.id);
    setFeedback(null);
    const due = new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10);
    try {
      await createOpacLoanRequest({
        bookId: book.id,
        bookTitle: book.title,
        requesterUid: user.uid,
        requesterEmail: user.email,
        requesterName: user.displayName || user.email.split('@')[0],
        requesterRole: userRole || 'public',
        dueDate: due,
      });
      setFeedback(
        t(
          `Reservasi "${book.title}" tercatat (estimasi kembali ${due}). Tunjukkan di meja perpustakaan.`,
          `Reservation submitted for "${book.title}".`
        )
      );
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : t('Gagal mereservasi buku.', 'Failed to reserve book.'));
    } finally {
      setSubmittingId(null);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      <header className="pb-6 border-b border-slate-200 dark:border-slate-800 space-y-3">
        <p className="text-xs uppercase tracking-widest text-[var(--school-accent,#0284C7)] font-semibold">
          {t('Online Public Access Catalog (OPAC)', 'Integrated OPAC Library')}
        </p>
        <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-slate-900 dark:text-slate-50">
          {t('Katalog Perpustakaan Terintegrasi', 'Campus Library & E-Book OPAC')}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 max-w-3xl">
          {t(
            'Telusuri koleksi buku fisik dan e-book sekolah berdasarkan judul, pengarang, ISBN, atau nomor panggil DDC, pantau ketersediaan eksemplar, serta ajukan reservasi pinjam.',
            'Search physical and e-book collections by title, author, ISBN, or DDC classification code and submit loan reservations.'
          )}
        </p>
      </header>

      {feedback && (
        <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-medium text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Search & Filters */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-xl">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t(
              'Cari judul buku, pengarang, ISBN, atau kode DDC (misal: 005.13)...',
              'Search title, author, ISBN, or DDC call number...'
            )}
            className="w-full pl-10 pr-4 py-2.5 text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={formatFilter}
            onChange={(e) => setFormatFilter(e.target.value as 'all' | OpacFormat)}
            className="px-3 py-2 text-xs font-medium bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200"
          >
            <option value="all">{t('Semua Format', 'All Formats')}</option>
            <option value="Fisik">{t('Buku Fisik', 'Physical Print')}</option>
            <option value="E-Book">E-Book</option>
            <option value="Hybrid">{t('Fisik + E-Book', 'Hybrid Print & E-Book')}</option>
          </select>

          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={onlyAvailable}
              onChange={(e) => setOnlyAvailable(e.target.checked)}
            />
            {t('Tersedia di Rak', 'Available Only')}
          </label>
        </div>
      </div>

      {/* Catalog Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredBooks.map((book) => {
          const alreadyRequested = myLoans.some(
            (l) => l.bookId === book.id && (l.status === 'Menunggu' || l.status === 'Dipinjam')
          );
          return (
            <article
              key={book.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col justify-between"
            >
              <div>
                <div className="aspect-[16/9] bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <ResilientImage
                    src={book.coverUrl || SCHOOL_ASSETS.playground}
                    alt={book.title}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-5 space-y-2.5">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    <span className="text-[var(--school-accent,#0284C7)] font-semibold">
                      DDC {book.ddcCode}
                    </span>
                    <span>ISBN {book.isbn}</span>
                  </div>
                  <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white leading-snug">
                    {book.title}
                  </h2>
                  <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    {book.author} · {book.publisher} ({book.publishYear})
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-3 leading-relaxed">
                    {book.synopsis}
                  </p>
                </div>
              </div>

              <div className="px-5 py-4 border-t border-slate-100 dark:border-slate-800 space-y-3 bg-slate-50/70 dark:bg-slate-900/60">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-600 dark:text-slate-400">{book.shelfLocation}</span>
                  <span
                    className={`font-semibold tabular-nums ${
                      book.availableCopies > 0
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-amber-700 dark:text-amber-400'
                    }`}
                  >
                    {book.availableCopies}/{book.totalCopies} {t('eksemplar', 'copies')}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {book.ebookUrl && (
                    <a
                      href={book.ebookUrl}
                      target={book.ebookUrl.startsWith('http') ? '_blank' : undefined}
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-slate-300 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200 hover:border-[var(--school-primary,#4F46E5)]"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      {t('Buka E-Book', 'Read E-Book')}
                    </a>
                  )}
                  {user && userRole !== 'public' && book.availableCopies > 0 && (
                    <button
                      type="button"
                      disabled={alreadyRequested || submittingId === book.id}
                      onClick={() => void handleReserve(book)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[var(--school-primary,#4F46E5)] text-white rounded-lg disabled:opacity-50 cursor-pointer"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      {alreadyRequested
                        ? t('Sudah Direservasi', 'Reserved')
                        : submittingId === book.id
                          ? t('Memproses...', 'Processing...')
                          : t('Reservasi Pinjam', 'Reserve Loan')}
                    </button>
                  )}
                </div>
              </div>
            </article>
          );
        })}

        {filteredBooks.length === 0 && (
          <div className="col-span-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-2">
            <Library className="w-8 h-8 mx-auto text-slate-400" />
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {t('Tidak ada koleksi OPAC yang cocok dengan kata kunci pencarian.', 'No OPAC records matched your search.')}
            </p>
          </div>
        )}
      </div>

      {myLoans.length > 0 && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            {t('Riwayat Reservasi & Peminjaman Saya', 'My Library Reservations')} ({myLoans.length})
          </h2>
          <div className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
            {myLoans.map((l) => (
              <div key={l.id} className="py-2.5 flex items-center justify-between gap-3">
                <div>
                  <p className="font-semibold text-slate-900 dark:text-slate-100">{l.bookTitle}</p>
                  <p className="text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    {t('Batas kembali', 'Due')}: {l.dueDate}
                  </p>
                </div>
                <span className="uppercase font-mono font-semibold text-[var(--school-primary,#4F46E5)]">
                  {l.status}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

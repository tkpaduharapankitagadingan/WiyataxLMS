import { useMemo, useState, type FormEvent } from 'react';
import { Bot, CheckCircle2, HelpCircle, MessageCircle, Search, Send, Ticket, X } from 'lucide-react';
import type { HelpArticle, SiteSettings, SupportTicket, TicketCategory } from '../types.ts';
import { createSupportTicket, lookupSupportTicketByCode } from '../services/ecosystemService.ts';
import { SchoolAiAssistant } from './SchoolAiAssistant.tsx';
import { useDemo } from '../contexts/DemoContext.tsx';

interface LiveFaqWidgetProps {
  articles: HelpArticle[];
  settings: SiteSettings;
  onNavigateDocs?: () => void;
}

export function LiveFaqWidget({ articles, settings, onNavigateDocs }: LiveFaqWidgetProps) {
  const { t } = useDemo();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'faq' | 'ai' | 'ticket' | 'track'>('ai');
  const [query, setQuery] = useState('');
  const [selectedFaq, setSelectedFaq] = useState<HelpArticle | null>(null);

  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [category, setCategory] = useState<TicketCategory>('PPDB & Pendaftaran');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [createdCode, setCreatedCode] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [trackCode, setTrackCode] = useState('');
  const [trackedTicket, setTrackedTicket] = useState<SupportTicket | null>(null);
  const [trackingLoading, setTrackingLoading] = useState(false);

  const filteredFaqs = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return articles.slice(0, 5);
    return articles
      .filter(
        (a) =>
          a.question.toLowerCase().includes(q) ||
          a.summary.toLowerCase().includes(q) ||
          a.answer.toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [articles, query]);

  const cleanWa = settings.whatsappNumber.replace(/[^0-9]/g, '');

  const handleSubmitTicket = async (e: FormEvent) => {
    e.preventDefault();
    if (
      name.trim().length < 2 ||
      contact.trim().length < 5 ||
      subject.trim().length < 4 ||
      message.trim().length < 5
    ) {
      setErrorMsg(
        t(
          'Mohon lengkapi nama, kontak WhatsApp/email, subjek, dan pesan.',
          'Please complete your name, WhatsApp/email contact, subject, and message.'
        )
      );
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const code = await createSupportTicket({
        requesterName: name,
        requesterContact: contact,
        requesterEmail: contact.includes('@') ? contact.trim().toLowerCase() : undefined,
        category,
        subject,
        initialMessage: message,
      });
      setCreatedCode(code);
      setName('');
      setContact('');
      setSubject('');
      setMessage('');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : t('Gagal mengirim tiket bantuan.', 'Failed to send ticket.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleLookupTicket = async (e: FormEvent) => {
    e.preventDefault();
    if (!trackCode.trim()) return;
    setTrackingLoading(true);
    setErrorMsg(null);
    const found = await lookupSupportTicketByCode(trackCode);
    setTrackedTicket(found);
    if (!found) {
      setErrorMsg(
        t(
          'Kode tiket tidak ditemukan. Periksa kembali kode TKT-... Anda.',
          'Ticket code not found. Please check your TKT-... reference.'
        )
      );
    }
    setTrackingLoading(false);
  };

  return (
    <div className="no-print fixed bottom-4 right-4 z-40">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={t('Buka Live Chat FAQ & Tiket Bantuan', 'Open Help FAQ & Support Widget')}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--school-primary,#4F46E5)] text-white text-xs font-semibold shadow-lg hover:opacity-95 transition-opacity cursor-pointer"
        >
          <MessageCircle className="w-4 h-4" aria-hidden="true" />
          <span>{t('Tanya AI & Bantuan', 'Ask AI & Help')}</span>
        </button>
      ) : (
        <div
          role="dialog"
          aria-label={t('Live Chat Box FAQ, Asisten AI & Dukungan', 'Help Desk, AI FAQ & Tickets')}
          className="w-[min(94vw,405px)] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[82vh]"
        >
          {/* Header */}
          <div className="bg-[var(--school-primary,#4F46E5)] text-white px-4 py-3 flex items-center justify-between">
            <div>
              <p className="font-display text-sm font-semibold leading-tight">
                {t('Layanan Bantuan', 'Support & Help Desk')}
              </p>
              <p className="text-[11px] text-white/80">
                {t('Asisten AI FAQ, Panduan & Tiket', 'AI FAQ Assistant, Guides & Tickets')}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={t('Tutup widget bantuan', 'Close help widget')}
              className="w-8 h-8 rounded-lg hover:bg-white/15 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Mini Tabs */}
          <div className="grid grid-cols-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-[11px] font-medium">
            <button
              type="button"
              onClick={() => setTab('ai')}
              className={`py-2.5 flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer ${
                tab === 'ai'
                  ? 'bg-white dark:bg-slate-900 text-[var(--school-primary,#4F46E5)] dark:text-indigo-400 font-semibold'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Bot className="w-3.5 h-3.5" />
              {t('Tanya AI', 'Ask AI')}
            </button>
            <button
              type="button"
              onClick={() => setTab('faq')}
              className={`py-2.5 flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer ${
                tab === 'faq'
                  ? 'bg-white dark:bg-slate-900 text-[var(--school-primary,#4F46E5)] dark:text-indigo-400 font-semibold'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <HelpCircle className="w-3.5 h-3.5" />
              FAQ
            </button>
            <button
              type="button"
              onClick={() => setTab('ticket')}
              className={`py-2.5 flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer ${
                tab === 'ticket'
                  ? 'bg-white dark:bg-slate-900 text-[var(--school-primary,#4F46E5)] dark:text-indigo-400 font-semibold'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Send className="w-3.5 h-3.5" />
              {t('Tiket', 'Ticket')}
            </button>
            <button
              type="button"
              onClick={() => setTab('track')}
              className={`py-2.5 flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer ${
                tab === 'track'
                  ? 'bg-white dark:bg-slate-900 text-[var(--school-primary,#4F46E5)] dark:text-indigo-400 font-semibold'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Ticket className="w-3.5 h-3.5" />
              {t('Lacak', 'Track')}
            </button>
          </div>

          {/* Body */}
          <div className="p-3.5 overflow-y-auto space-y-3 text-xs">
            {tab === 'ai' && (
              <SchoolAiAssistant
                variant="widget"
                schoolName={settings.schoolName}
                onSwitchToTicket={() => setTab('ticket')}
                onNavigateDocs={
                  onNavigateDocs
                    ? () => {
                        setOpen(false);
                        onNavigateDocs();
                      }
                    : undefined
                }
              />
            )}

            {tab === 'faq' && (
              <>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setSelectedFaq(null);
                    }}
                    placeholder={t('Cari FAQ (misal: portal, daftar, api)...', 'Search FAQ (portal, admissions, api)...')}
                    className="w-full pl-8 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[var(--school-primary,#4F46E5)]"
                  />
                </div>

                {selectedFaq ? (
                  <div className="bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg p-3.5 space-y-2">
                    <button
                      type="button"
                      onClick={() => setSelectedFaq(null)}
                      className="text-[11px] font-semibold text-[var(--school-primary,#4F46E5)] dark:text-indigo-400 hover:underline cursor-pointer"
                    >
                      &larr; {t('Kembali ke daftar FAQ', 'Back to FAQ list')}
                    </button>
                    <p className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                      {selectedFaq.question}
                    </p>
                    <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                      {selectedFaq.answer}
                    </p>
                    {selectedFaq.steps.length > 0 && (
                      <ol className="list-decimal pl-4 space-y-1 text-slate-800 dark:text-slate-200">
                        {selectedFaq.steps.map((s, i) => (
                          <li key={i}>{s}</li>
                        ))}
                      </ol>
                    )}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {filteredFaqs.map((faq) => (
                      <button
                        key={faq.id}
                        type="button"
                        onClick={() => setSelectedFaq(faq)}
                        className="w-full text-left p-2.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-lg hover:border-[var(--school-primary,#4F46E5)] transition-colors cursor-pointer"
                      >
                        <p className="font-semibold text-slate-900 dark:text-white">{faq.question}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                          {faq.summary}
                        </p>
                      </button>
                    ))}
                  </div>
                )}

                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setTab('ticket')}
                    className="text-[var(--school-primary,#4F46E5)] dark:text-indigo-400 font-semibold hover:underline cursor-pointer"
                  >
                    {t('Buat Tiket Bantuan', 'Submit Help Ticket')} &rarr;
                  </button>
                  <a
                    href={`https://wa.me/${cleanWa}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[var(--school-accent,#0284C7)] font-semibold hover:underline"
                  >
                    WhatsApp
                  </a>
                </div>
              </>
            )}

            {tab === 'ticket' && (
              <>
                {createdCode ? (
                  <div className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-4 space-y-2.5 text-center">
                    <CheckCircle2 className="w-7 h-7 text-emerald-600 mx-auto" />
                    <p className="font-display text-base font-semibold text-slate-900 dark:text-white">
                      {t('Tiket Terkirim', 'Ticket Submitted')}
                    </p>
                    <p className="font-mono text-sm font-bold text-[var(--school-primary,#4F46E5)] dark:text-indigo-300 bg-white dark:bg-slate-900 py-1.5 rounded select-all border border-slate-200 dark:border-slate-700">
                      {createdCode}
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400">
                      {t(
                        'Simpan kode tiket untuk memantau balasan di tab Lacak.',
                        'Save this ticket code to track replies in the Track tab.'
                      )}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setTrackCode(createdCode);
                        setCreatedCode(null);
                        setTab('track');
                      }}
                      className="w-full py-2 bg-[var(--school-primary,#4F46E5)] text-white font-semibold rounded-lg cursor-pointer"
                    >
                      {t('Lacak Tiket Sekarang', 'Track Ticket Now')}
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleSubmitTicket} className="space-y-2.5 text-slate-900 dark:text-white">
                    {errorMsg && (
                      <div className="p-2 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-200 rounded">
                        {errorMsg}
                      </div>
                    )}
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={t('Nama Lengkap', 'Full Name')}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
                    />
                    <input
                      type="text"
                      required
                      value={contact}
                      onChange={(e) => setContact(e.target.value)}
                      placeholder={t('WhatsApp atau Email aktif', 'Active WhatsApp or Email')}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
                    />
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value as TicketCategory)}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
                    >
                      <option value="PPDB & Pendaftaran">{t('Pendaftaran / Admissions', 'Admissions')}</option>
                      <option value="Akademik & Rapor">{t('Akademik & Rapor', 'Academics & Reports')}</option>
                      <option value="Teknis Akun & Portal">{t('Teknis Akun & Portal', 'Account & Portal Tech')}</option>
                      <option value="Administrasi & Umum">{t('Administrasi & Umum', 'General & Billing')}</option>
                    </select>
                    <input
                      type="text"
                      required
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      placeholder={t('Subjek pertanyaan', 'Subject')}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
                    />
                    <textarea
                      rows={3}
                      required
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder={t('Detail pertanyaan...', 'Describe your question...')}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
                    />
                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full py-2.5 bg-[var(--school-primary,#4F46E5)] text-white font-semibold rounded-lg hover:opacity-95 cursor-pointer"
                    >
                      {submitting ? t('Mengirim...', 'Sending...') : t('Kirim Tiket', 'Submit Ticket')}
                    </button>
                  </form>
                )}
              </>
            )}

            {tab === 'track' && (
              <div className="space-y-3 text-slate-900 dark:text-white">
                <form onSubmit={handleLookupTicket} className="flex gap-2">
                  <input
                    type="text"
                    value={trackCode}
                    onChange={(e) => setTrackCode(e.target.value.toUpperCase())}
                    placeholder="TKT-2026-XXXXXX"
                    className="flex-1 px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg font-mono"
                  />
                  <button
                    type="submit"
                    disabled={trackingLoading}
                    className="px-3.5 py-2 bg-[var(--school-primary,#4F46E5)] text-white font-semibold rounded-lg cursor-pointer"
                  >
                    {trackingLoading ? '...' : t('Cek', 'Check')}
                  </button>
                </form>
                {errorMsg && (
                  <p className="p-2 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-200 rounded">
                    {errorMsg}
                  </p>
                )}
                {trackedTicket && (
                  <div className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-[var(--school-primary,#4F46E5)] dark:text-indigo-400">
                        {trackedTicket.ticketCode}
                      </span>
                      <span className="font-mono text-[11px] font-semibold uppercase text-[var(--school-accent,#0284C7)]">
                        {trackedTicket.status}
                      </span>
                    </div>
                    <p className="font-semibold text-slate-900 dark:text-white">{trackedTicket.subject}</p>
                    <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-700 max-h-44 overflow-y-auto">
                      {trackedTicket.messages.map((m, idx) => (
                        <div
                          key={idx}
                          className={`p-2 rounded ${
                            m.role === 'visitor' || m.role === 'parent'
                              ? 'bg-white dark:bg-slate-900'
                              : 'bg-indigo-50/70 dark:bg-indigo-950/60 border border-indigo-100 dark:border-indigo-800'
                          }`}
                        >
                          <p className="text-[11px] font-semibold text-slate-900 dark:text-white">
                            {m.sender} ({m.role})
                          </p>
                          <p className="text-slate-600 dark:text-slate-300 mt-0.5">{m.text}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
